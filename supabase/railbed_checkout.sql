-- =============================================================================
-- OGGAMES — Extensão SQL para Checkout Railbed (Hosted Checkout + Webhooks)
-- Execute este ficheiro no SQL Editor do Supabase (DEPOIS de schema.sql).
-- É idempotente (pode ser executado mais de uma vez sem erro).
-- =============================================================================

-- 1. Colunas de rastreamento Railbed na tabela orders
alter table public.orders
  add column if not exists railbed_payment_id text unique,
  add column if not exists idempotency_key text unique;

create index if not exists idx_orders_railbed_payment_id
  on public.orders (railbed_payment_id);

-- 2. Função auxiliar para normalizar moeda ('$' -> 'USD')
create or replace function public.normalize_iso_currency(p_raw text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when upper(btrim(coalesce(p_raw, ''))) in ('$', 'US$', 'USD', '') then 'USD'
    when upper(btrim(p_raw)) in ('€', 'EUR') then 'EUR'
    when upper(btrim(p_raw)) in ('£', 'GBP') then 'GBP'
    when upper(btrim(p_raw)) in ('R$', 'BRL') then 'BRL'
    when upper(btrim(p_raw)) in ('KZ', 'AOA') then 'AOA'
    else upper(btrim(p_raw))
  end;
$$;

-- 3. Confirmação atómica e idempotente do webhook Railbed
--    • Apenas service_role (Edge Function webhook-railbed) pode executar.
--    • Deduplica por (provider, event_id) em payment_webhook_events.
--    • Compara EXACTAMENTE valor (total_amount) e moeda antes de marcar "paid".
create or replace function public.confirm_railbed_payment(
  p_event_id text,
  p_event_type text,
  p_order_id uuid,
  p_provider_reference text,
  p_amount numeric,
  p_currency text,
  p_status text, -- 'succeeded' | 'failed'
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_row_id uuid;
  v_order public.orders%rowtype;
  v_order_currency text;
  v_webhook_currency text;
  v_order_amount numeric(10, 2);
  v_webhook_amount numeric(10, 2);
begin
  if p_status not in ('succeeded', 'failed') then
    return jsonb_build_object('ok', false, 'status', 'invalid_status');
  end if;

  -- Idempotência: evita processar o mesmo evento duas vezes
  insert into public.payment_webhook_events (
    provider,
    event_id,
    event_type,
    order_id,
    provider_reference,
    status,
    payload
  )
  values (
    'railbed',
    p_event_id,
    p_event_type,
    p_order_id,
    p_provider_reference,
    'received',
    coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (provider, event_id) do nothing
  returning id into v_event_row_id;

  if v_event_row_id is null then
    return jsonb_build_object('ok', true, 'status', 'duplicate');
  end if;

  -- Bloqueia a linha do pedido para evitar corridas entre retries
  select *
    into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    update public.payment_webhook_events
    set status = 'failed',
        error_message = 'Pedido não encontrado.',
        processed_at = now()
    where id = v_event_row_id;

    return jsonb_build_object('ok', false, 'status', 'order_not_found');
  end if;

  v_order_currency := public.normalize_iso_currency(v_order.currency);
  v_webhook_currency := public.normalize_iso_currency(p_currency);
  v_order_amount := round(coalesce(v_order.total_amount, 0), 2);
  v_webhook_amount := round(coalesce(p_amount, -1), 2);

  if p_status = 'succeeded' then
    -- Protecção extra: impede confirmar pedido com outro payment_id diferente
    if v_order.railbed_payment_id is not null
       and v_order.railbed_payment_id <> p_provider_reference then
      update public.payment_webhook_events
      set status = 'failed',
          error_message = format(
            'Referência Railbed divergente. Esperado: %s, recebido: %s.',
            v_order.railbed_payment_id, p_provider_reference
          ),
          processed_at = now()
      where id = v_event_row_id;

      return jsonb_build_object(
        'ok', false,
        'status', 'payment_reference_mismatch'
      );
    end if;

    -- Protecção obrigatória: verifica valor e moeda EXACTOS
    if v_webhook_currency <> v_order_currency or v_webhook_amount <> v_order_amount then
      update public.payment_webhook_events
      set status = 'failed',
          error_message = format(
            'Divergência valor/moeda. Esperado: %s %s, recebido: %s %s.',
            v_order_amount, v_order_currency, v_webhook_amount, v_webhook_currency
          ),
          processed_at = now()
      where id = v_event_row_id;

      return jsonb_build_object(
        'ok', false,
        'status', 'mismatch',
        'expected_amount', v_order_amount,
        'expected_currency', v_order_currency,
        'received_amount', v_webhook_amount,
        'received_currency', v_webhook_currency
      );
    end if;

    -- Actualiza/regista o pagamento como concluído
    insert into public.payments (
      order_id,
      user_id,
      provider,
      provider_reference,
      amount,
      currency,
      status,
      metadata,
      paid_at
    )
    values (
      v_order.id,
      v_order.user_id,
      'railbed',
      p_provider_reference,
      v_order_amount,
      v_order_currency,
      'succeeded',
      jsonb_build_object('event_id', p_event_id, 'event_type', p_event_type),
      now()
    )
    on conflict (provider_reference) do update
    set status = 'succeeded',
        paid_at = coalesce(public.payments.paid_at, now()),
        metadata = public.payments.metadata || jsonb_build_object('event_id', p_event_id, 'event_type', p_event_type),
        updated_at = now();

    -- Nunca rebaixa um pedido já entregue ou reembolsado
    if v_order.status not in ('delivered', 'refunded') then
      update public.orders
      set status = 'paid',
          payment_status = 'paid',
          railbed_payment_id = coalesce(railbed_payment_id, p_provider_reference),
          paid_at = coalesce(paid_at, now())
      where id = v_order.id;
    end if;
  else
    -- Evento de falha / expiração / cancelamento
    insert into public.payments (
      order_id,
      user_id,
      provider,
      provider_reference,
      amount,
      currency,
      status,
      metadata
    )
    values (
      v_order.id,
      v_order.user_id,
      'railbed',
      p_provider_reference,
      v_order_amount,
      v_order_currency,
      'failed',
      jsonb_build_object('event_id', p_event_id, 'event_type', p_event_type)
    )
    on conflict (provider_reference) do update
    set status = case
          when public.payments.status = 'succeeded' then 'succeeded'
          else 'failed'
        end,
        updated_at = now();

    if v_order.status = 'pending' then
      update public.orders
      set status = case
            when p_event_type in ('payment.expired', 'payment.canceled') then 'cancelled'
            else 'pending'
          end,
          payment_status = 'failed',
          railbed_payment_id = coalesce(railbed_payment_id, p_provider_reference)
      where id = v_order.id;
    end if;
  end if;

  update public.payment_webhook_events
  set status = 'processed',
      processed_at = now()
  where id = v_event_row_id;

  return jsonb_build_object(
    'ok', true,
    'status', case when p_status = 'succeeded' then 'paid' else 'failed' end,
    'order_id', v_order.id
  );
end;
$$;

-- Restringe execução estritamente ao service_role (Edge Functions)
revoke execute on function public.normalize_iso_currency(text) from public, anon;
grant execute on function public.normalize_iso_currency(text) to authenticated, service_role;

revoke execute on function public.confirm_railbed_payment(
  text, text, uuid, text, numeric, text, text, jsonb
) from public, anon, authenticated;
grant execute on function public.confirm_railbed_payment(
  text, text, uuid, text, numeric, text, text, jsonb
) to service_role;
