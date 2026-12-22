-- OGGAMES — Supabase PostgreSQL Schema (Final Audited Version)
-- Seguro para execução num projecto Supabase completamente vazio ou existente.
-- Mantém compatibilidade com src/lib/supabaseService.ts.
-- NÃO execute sem rever as notas de auditoria.

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. FUNÇÕES AUXILIARES GERAIS
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Verifica se o caller é serviço confiável / proprietário da base de dados
create or replace function public.is_privileged_db_role()
returns boolean
language sql
stable
set search_path = public
as $$
  select
    coalesce(auth.role(), '') = 'service_role'
    or current_user in ('postgres', 'supabase_admin');
$$;

-- =============================================================================
-- 2. CONFIGURAÇÕES DA MARCA & ADMIN (linha única id = 1)
-- =============================================================================

create table if not exists public.brand_settings (
  id integer primary key default 1 check (id = 1),
  site_name text not null default 'OGGAMES' check (char_length(btrim(site_name)) > 0),
  logo_url text,
  admin_email text not null default 'soueupa008@gmail.com' check (position('@' in admin_email) > 1),
  updated_at timestamptz not null default now()
);

insert into public.brand_settings (id, site_name, admin_email)
values (1, 'OGGAMES', 'soueupa008@gmail.com')
on conflict (id) do nothing;

-- Impede alteração de admin_email por clientes, MAS permite upsert legítimo
-- do administrador via supabaseService.dbUpdateBrand() quando admin_email não muda.
create or replace function public.protect_brand_admin_email()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.admin_email := lower(btrim(new.admin_email));

  if not public.is_privileged_db_role() then
    if tg_op = 'INSERT' then
      -- No PostgreSQL, INSERT ... ON CONFLICT DO UPDATE dispara BEFORE INSERT primeiro.
      -- Só permitimos seguir se a linha já existir com exactamente o mesmo admin_email.
      if not exists (
        select 1
        from public.brand_settings b
        where b.id = new.id
          and lower(b.admin_email) = new.admin_email
      ) then
        raise exception 'Apenas o proprietário da base de dados (SQL Editor / service_role) pode criar ou alterar admin_email.';
      end if;
    elsif tg_op = 'UPDATE' and new.admin_email is distinct from lower(old.admin_email) then
      raise exception 'Apenas o proprietário da base de dados (SQL Editor / service_role) pode alterar admin_email.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_brand_settings_protect_admin on public.brand_settings;
create trigger trg_brand_settings_protect_admin
  before insert or update on public.brand_settings
  for each row execute function public.protect_brand_admin_email();

drop trigger if exists trg_brand_settings_updated_at on public.brand_settings;
create trigger trg_brand_settings_updated_at
  before update on public.brand_settings
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 3. PERFIS DE UTILIZADOR & CRIAÇÃO AUTOMÁTICA (EMAIL / GOOGLE OAUTH)
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player' check (char_length(btrim(display_name)) between 1 and 60),
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  level integer not null default 1 check (level >= 1),
  xp_current integer not null default 0 check (xp_current >= 0),
  xp_next integer not null default 300 check (xp_next > 0),
  purchases integer not null default 0 check (purchases >= 0),
  topups integer not null default 0 check (topups >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Compatibilidade caso a tabela já exista de uma versão anterior
alter table public.profiles
  add column if not exists role text not null default 'user';
alter table public.profiles
  add column if not exists created_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user', 'admin'));
  end if;
end;
$$;

-- Verifica se o utilizador autenticado é o administrador configurado.
-- Funciona com Email/Password confirmado e com Login Google OAuth (que confirma o email).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    auth.uid() is not null
    and (
      exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'admin'
      )
      or exists (
        select 1
        from auth.users u
        join public.brand_settings b on b.id = 1
        where u.id = auth.uid()
          and u.email_confirmed_at is not null
          and lower(u.email) = lower(b.admin_email)
          and lower(coalesce(auth.jwt() ->> 'email', '')) = lower(b.admin_email)
      )
    );
$$;

-- Impede alteração direta de role, level, xp_current, xp_next, purchases e topups por clientes.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not public.is_privileged_db_role() then
    if new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.level is distinct from old.level
       or new.xp_current is distinct from old.xp_current
       or new.xp_next is distinct from old.xp_next
       or new.purchases is distinct from old.purchases
       or new.topups is distinct from old.topups
       or new.created_at is distinct from old.created_at then
      raise exception 'Acesso negado: nível, XP, compras, carregamentos e papel só podem ser alterados pelo sistema.';
    end if;
  end if;

  new.display_name := coalesce(
    nullif(btrim(left(coalesce(nullif(btrim(new.display_name), ''), old.display_name, 'Player'), 60)), ''),
    'Player'
  );
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_fields on public.profiles;
create trigger trg_profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria automaticamente o perfil após registo (Email/Password ou Google OAuth).
-- Google OAuth pode enviar 'name' em vez de 'full_name' e 'picture' em vez de 'avatar_url'.
-- O papel é SEMPRE 'user' (nunca aceita 'role' vindo dos metadados do registo).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_display_name text;
  v_raw_avatar text;
  v_avatar_url text;
begin
  v_display_name := coalesce(
    nullif(
      btrim(
        left(
          coalesce(
            nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
            nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
            nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
            nullif(btrim(split_part(coalesce(new.email, ''), '@', 1)), ''),
            'Player'
          ),
          60
        )
      ),
      ''
    ),
    'Player'
  );

  v_raw_avatar := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'picture'), '')
  );

  v_avatar_url := case
    when v_raw_avatar is not null and v_raw_avatar ~* '^https?://'
      then v_raw_avatar
    else null
  end;

  insert into public.profiles (
    id,
    display_name,
    avatar_url,
    role,
    level,
    xp_current,
    xp_next,
    purchases,
    topups
  )
  values (
    new.id,
    v_display_name,
    v_avatar_url,
    'user',
    1,
    0,
    300,
    0,
    0
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 4. CATÁLOGO DE JOGOS
-- =============================================================================

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);

insert into public.games (name)
values
  ('FORTNITE'),
  ('GENSHIN IMPACT'),
  ('WUTHERING WAVES'),
  ('VALORANT'),
  ('PLAYSTATION'),
  ('XBOX'),
  ('STEAM')
on conflict (name) do nothing;

-- =============================================================================
-- 5. BANNERS DO HERO CAROUSEL
-- =============================================================================

create table if not exists public.banners (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  image_position text default 'center',
  overlay_gradient text,
  target_category text default 'accounts',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 6. PRODUTOS & CONTAS
-- =============================================================================

create table if not exists public.products (
  id text primary key,
  category text not null check (category in ('accounts', 'items', 'topups', 'coins', 'giftcards')),
  category_tag text not null,
  game text not null,
  title text not null check (char_length(btrim(title)) > 0),
  price numeric(10, 2) not null check (price >= 0),
  currency text not null default '$',
  image_url text not null,
  image_position text default 'center 25%',
  image_filter text,
  seller_name text not null default 'Premium Seller',
  approved boolean not null default true,
  show_rating boolean not null default true,
  allow_random_reviews boolean not null default true,
  rating integer not null default 5 check (rating >= 0 and rating <= 5),
  likes integer not null default 0 check (likes >= 0),
  summary_line text not null default '',
  response_time text not null default '15 Min',
  description text not null default '',
  featured_bar_items jsonb not null default '[]'::jsonb check (jsonb_typeof(featured_bar_items) = 'array'),
  active_now boolean not null default true,
  is_game_spotlight boolean not null default false,
  is_home_spotlight boolean not null default false,
  created_at timestamptz not null default now(),
  constraint accounts_no_rating check (
    (category <> 'accounts') or (
      show_rating = false
      and allow_random_reviews = false
      and rating = 0
    )
  )
);

-- Garante constraint actualizada caso a tabela já exista
alter table public.products drop constraint if exists accounts_no_rating;
alter table public.products
  add constraint accounts_no_rating check (
    (category <> 'accounts') or (
      show_rating = false
      and allow_random_reviews = false
      and rating = 0
    )
  );

-- Garante que produtos 'accounts' nunca têm avaliações/classificação
-- e impede converter para 'accounts' um produto que já possua avaliações.
create or replace function public.enforce_accounts_no_ratings()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.category = 'accounts' then
    if tg_op = 'UPDATE' and exists (
      select 1 from public.reviews r where r.product_id = new.id
    ) then
      raise exception 'Produtos que já possuem avaliações não podem ser alterados para a categoria accounts.';
    end if;

    new.show_rating := false;
    new.allow_random_reviews := false;
    new.rating := 0;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_products_accounts_no_ratings on public.products;
create trigger trg_products_accounts_no_ratings
  before insert or update on public.products
  for each row execute function public.enforce_accounts_no_ratings();

-- =============================================================================
-- 7. AVALIAÇÕES DE PRODUTOS (OBRIGATÓRIO PRODUTO VÁLIDO E FORA DE 'accounts')
-- =============================================================================

create table if not exists public.reviews (
  id text primary key,
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  author text not null check (char_length(btrim(author)) > 0),
  avatar_initials text not null,
  avatar_url text,
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(btrim(comment)) > 0),
  game text not null,
  item_title text not null,
  created_at timestamptz not null default now()
);

alter table public.reviews
  add column if not exists user_id uuid references auth.users(id) on delete set null default auth.uid();

-- Se já existirem registos antigos com product_id NULL, limpe/associe-os antes de executar.
alter table public.reviews
  alter column product_id set not null;

create or replace function public.validate_review_product()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_category text;
begin
  if new.product_id is null or btrim(new.product_id) = '' then
    raise exception 'Toda avaliação deve estar associada a um produto válido.';
  end if;

  select p.category
    into v_category
  from public.products p
  where p.id = new.product_id;

  if v_category is null then
    raise exception 'Produto inválido para avaliação: %', new.product_id;
  end if;

  if v_category = 'accounts' then
    raise exception 'Contas de jogos (categoria accounts) não permitem avaliações ou classificações.';
  end if;

  if tg_op = 'INSERT' and not public.is_privileged_db_role() then
    new.user_id := auth.uid();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_reviews_validate_product on public.reviews;
create trigger trg_reviews_validate_product
  before insert or update on public.reviews
  for each row execute function public.validate_review_product();

-- =============================================================================
-- 8. CARRINHO, ENCOMENDAS, ITENS DE ENCOMENDA, PAGAMENTOS & WEBHOOKS
-- =============================================================================

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  product_id text not null references public.products(id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- Contas são únicas: quantidade no carrinho nunca pode ser diferente de 1
create or replace function public.enforce_account_cart_quantity()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_category text;
begin
  select p.category
    into v_category
  from public.products p
  where p.id = new.product_id;

  if v_category is null then
    raise exception 'Produto inválido no carrinho.';
  end if;

  if v_category = 'accounts' and new.quantity <> 1 then
    raise exception 'Produtos da categoria accounts são únicos e só permitem quantidade igual a 1.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_cart_items_account_qty on public.cart_items;
create trigger trg_cart_items_account_qty
  before insert or update on public.cart_items
  for each row execute function public.enforce_account_cart_quantity();

drop trigger if exists trg_cart_items_updated_at on public.cart_items;
create trigger trg_cart_items_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('OG-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'paid', 'processing', 'delivered', 'cancelled', 'refunded')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'authorized', 'paid', 'failed', 'refunded')),
  currency text not null default '$',
  subtotal_amount numeric(10, 2) not null default 0 check (subtotal_amount >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(10, 2) not null default 0 check (total_amount >= 0),
  rewards_applied boolean not null default false,
  notes text not null default '',
  paid_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_total_consistent check (total_amount = greatest(0, subtotal_amount - discount_amount))
);

create or replace function public.sync_order_total()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.total_amount := greatest(0, coalesce(new.subtotal_amount, 0) - coalesce(new.discount_amount, 0));
  return new;
end;
$$;

drop trigger if exists trg_orders_sync_total on public.orders;
create trigger trg_orders_sync_total
  before insert or update of subtotal_amount, discount_amount on public.orders
  for each row execute function public.sync_order_total();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  title_snapshot text not null,
  category_snapshot text not null check (category_snapshot in ('accounts', 'items', 'topups', 'coins', 'giftcards')),
  game_snapshot text not null,
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null default 1 check (quantity > 0),
  line_total numeric(10, 2) generated always as (unit_price * quantity) stored,
  created_at timestamptz not null default now(),
  constraint order_items_accounts_single_qty check (category_snapshot <> 'accounts' or quantity = 1)
);

create or replace function public.recalculate_order_totals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subtotal numeric(10, 2);
begin
  if tg_op = 'UPDATE' and old.order_id is distinct from new.order_id then
    select coalesce(sum(line_total), 0)
      into v_subtotal
    from public.order_items
    where order_id = old.order_id;

    update public.orders
    set subtotal_amount = v_subtotal
    where id = old.order_id;
  end if;

  if tg_op = 'DELETE' then
    select coalesce(sum(line_total), 0)
      into v_subtotal
    from public.order_items
    where order_id = old.order_id;

    update public.orders
    set subtotal_amount = v_subtotal
    where id = old.order_id;
    return old;
  else
    select coalesce(sum(line_total), 0)
      into v_subtotal
    from public.order_items
    where order_id = new.order_id;

    update public.orders
    set subtotal_amount = v_subtotal
    where id = new.order_id;
    return new;
  end if;
end;
$$;

drop trigger if exists trg_order_items_recalc on public.order_items;
create trigger trg_order_items_recalc
  after insert or update or delete on public.order_items
  for each row execute function public.recalculate_order_totals();

-- Credita compras, carregamentos, XP e nível uma única vez quando a encomenda
-- transita de pendente para paga ou entregue (após os itens existirem).
create or replace function public.apply_order_rewards()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_topup_qty integer := 0;
  v_xp_gain integer := 0;
  v_level integer;
  v_xp_current integer;
  v_xp_next integer;
begin
  if new.paid_at is null and (new.payment_status = 'paid' or new.status = 'paid') then
    new.paid_at := now();
  end if;

  if new.delivered_at is null and new.status = 'delivered' then
    new.delivered_at := now();
  end if;

  if not old.rewards_applied
     and (new.payment_status = 'paid' or new.status in ('paid', 'delivered')) then
    new.rewards_applied := true;

    select coalesce(sum(oi.quantity), 0)
      into v_topup_qty
    from public.order_items oi
    where oi.order_id = new.id
      and oi.category_snapshot = 'topups';

    v_xp_gain := greatest(50, round(coalesce(new.total_amount, 0) * 2)::integer);

    select p.level, p.xp_current, p.xp_next
      into v_level, v_xp_current, v_xp_next
    from public.profiles p
    where p.id = new.user_id
    for update;

    if found then
      v_xp_current := v_xp_current + v_xp_gain;

      while v_xp_current >= v_xp_next loop
        v_xp_current := v_xp_current - v_xp_next;
        v_level := v_level + 1;
        v_xp_next := v_xp_next + 150;
      end loop;

      update public.profiles
      set level = v_level,
          xp_current = v_xp_current,
          xp_next = v_xp_next,
          purchases = purchases + 1,
          topups = topups + v_topup_qty,
          updated_at = now()
      where id = new.user_id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_apply_rewards on public.orders;
create trigger trg_orders_apply_rewards
  before update of status, payment_status on public.orders
  for each row execute function public.apply_order_rewards();

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (char_length(btrim(provider)) > 0),
  provider_reference text unique,
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null default '$',
  status text not null default 'pending' check (status in ('pending', 'authorized', 'succeeded', 'failed', 'refunded')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Garante que o titular do pagamento coincide sempre com o dono da encomenda
create or replace function public.validate_payment_owner()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_order_user_id uuid;
begin
  select o.user_id
    into v_order_user_id
  from public.orders o
  where o.id = new.order_id;

  if v_order_user_id is null then
    raise exception 'Encomenda inválida para pagamento.';
  end if;

  if new.user_id is distinct from v_order_user_id then
    raise exception 'O utilizador do pagamento não corresponde ao titular da encomenda.';
  end if;

  if new.status = 'succeeded' and new.paid_at is null then
    new.paid_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_payments_validate_owner on public.payments;
create trigger trg_payments_validate_owner
  before insert or update on public.payments
  for each row execute function public.validate_payment_owner();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- Registo idempotente de eventos de webhook (ex.: Stripe, PayPal, Multicaixa)
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (char_length(btrim(provider)) > 0),
  event_id text not null check (char_length(btrim(event_id)) > 0),
  event_type text not null check (char_length(btrim(event_type)) > 0),
  order_id uuid references public.orders(id) on delete set null,
  provider_reference text,
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'failed')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  error_message text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);

-- RPC exclusiva para Edge Functions / backend (service_role) após verificar a assinatura do webhook.
-- Garante deduplicação, validação de moeda/valor, atualização atómica de payment + order
-- e disparo único de XP/compras/carregamentos.
create or replace function public.confirm_payment_webhook(
  p_provider text,
  p_event_id text,
  p_event_type text,
  p_order_id uuid,
  p_provider_reference text,
  p_amount numeric,
  p_currency text,
  p_status text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_provider text := lower(btrim(coalesce(p_provider, '')));
  v_event_id text := btrim(coalesce(p_event_id, ''));
  v_event_type text := btrim(coalesce(p_event_type, ''));
  v_ref text := nullif(btrim(coalesce(p_provider_reference, '')), '');
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_event_row_id uuid;
  v_order public.orders%rowtype;
  v_order_currency text;
begin
  if v_provider = '' or v_event_id = '' or v_event_type = '' then
    raise exception 'provider, event_id e event_type são obrigatórios.';
  end if;

  if v_ref is null then
    raise exception 'provider_reference é obrigatório para confirmação de pagamento.';
  end if;

  if v_status not in ('pending', 'authorized', 'succeeded', 'failed', 'refunded') then
    raise exception 'Estado de pagamento inválido: %', v_status;
  end if;

  if p_amount is null or p_amount < 0 then
    raise exception 'Valor de pagamento inválido.';
  end if;

  -- Deduplicação atómica por (provider, event_id)
  insert into public.payment_webhook_events (
    provider, event_id, event_type, order_id, provider_reference, status, payload
  )
  values (
    v_provider,
    v_event_id,
    v_event_type,
    p_order_id,
    v_ref,
    'received',
    case when jsonb_typeof(coalesce(p_payload, '{}'::jsonb)) = 'object' then coalesce(p_payload, '{}'::jsonb) else '{}'::jsonb end
  )
  on conflict (provider, event_id) do nothing
  returning id into v_event_row_id;

  if v_event_row_id is null then
    return jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'provider', v_provider,
      'event_id', v_event_id
    );
  end if;

  select *
    into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    update public.payment_webhook_events
    set status = 'ignored',
        error_message = 'Encomenda não encontrada.',
        processed_at = now()
    where id = v_event_row_id;

    return jsonb_build_object(
      'ok', false,
      'ignored', true,
      'reason', 'order_not_found'
    );
  end if;

  v_order_currency := upper(btrim(v_order.currency));
  -- Considera '$' e 'USD' equivalentes para evitar rejeições por formatação do gateway
  if not (
    v_currency = v_order_currency
    or (v_currency = 'USD' and v_order_currency = '$')
    or (v_currency = '$' and v_order_currency = 'USD')
  ) then
    update public.payment_webhook_events
    set status = 'ignored',
        error_message = format('Moeda divergente: esperado %s, recebido %s', v_order.currency, p_currency),
        processed_at = now()
    where id = v_event_row_id;

    return jsonb_build_object(
      'ok', false,
      'ignored', true,
      'reason', 'currency_mismatch'
    );
  end if;

  if v_status = 'succeeded' and p_amount < v_order.total_amount then
    update public.payment_webhook_events
    set status = 'ignored',
        error_message = format('Valor insuficiente: esperado %s, recebido %s', v_order.total_amount, p_amount),
        processed_at = now()
    where id = v_event_row_id;

    return jsonb_build_object(
      'ok', false,
      'ignored', true,
      'reason', 'amount_mismatch'
    );
  end if;

  -- Upsert do pagamento
  insert into public.payments (
    order_id, user_id, provider, provider_reference, amount, currency, status, metadata, paid_at
  )
  values (
    v_order.id,
    v_order.user_id,
    v_provider,
    v_ref,
    p_amount,
    v_order.currency,
    v_status,
    jsonb_build_object('event_id', v_event_id, 'event_type', v_event_type),
    case when v_status = 'succeeded' then now() else null end
  )
  on conflict (provider_reference) do update
  set
    status = excluded.status,
    amount = excluded.amount,
    metadata = public.payments.metadata || excluded.metadata,
    paid_at = coalesce(public.payments.paid_at, excluded.paid_at),
    updated_at = now();

  -- Atualiza estado da encomenda de forma segura (sem regredir 'delivered')
  if v_status = 'succeeded' and v_order.status not in ('cancelled', 'refunded') then
    update public.orders
    set
      payment_status = 'paid',
      status = case when status = 'delivered' then 'delivered' else 'paid' end
    where id = v_order.id;
  elsif v_status = 'authorized' and v_order.payment_status = 'pending' then
    update public.orders
    set payment_status = 'authorized'
    where id = v_order.id;
  elsif v_status = 'failed' and v_order.payment_status in ('pending', 'authorized') then
    update public.orders
    set payment_status = 'failed'
    where id = v_order.id;
  elsif v_status = 'refunded' then
    update public.orders
    set
      payment_status = 'refunded',
      status = 'refunded'
    where id = v_order.id;
  end if;

  update public.payment_webhook_events
  set status = 'processed',
      processed_at = now()
  where id = v_event_row_id;

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'order_id', v_order.id,
    'payment_status', v_status
  );
end;
$$;

-- =============================================================================
-- 9. ÍNDICES DE PERFORMANCE
-- =============================================================================

create index if not exists idx_banners_sort_order on public.banners (sort_order);
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_game on public.products (game);
create index if not exists idx_products_created_at on public.products (created_at desc);
create index if not exists idx_reviews_product_id on public.reviews (product_id);
create index if not exists idx_reviews_user_id on public.reviews (user_id);
create index if not exists idx_reviews_created_at on public.reviews (created_at desc);
create index if not exists idx_cart_items_user_id on public.cart_items (user_id);
create index if not exists idx_cart_items_product_id on public.cart_items (product_id);
create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_payments_user_id on public.payments (user_id);
create index if not exists idx_webhook_events_order_id on public.payment_webhook_events (order_id);
create index if not exists idx_webhook_events_status on public.payment_webhook_events (status);

-- =============================================================================
-- 10. PRIVILÉGIOS & ROW LEVEL SECURITY (RLS)
-- =============================================================================

alter table public.brand_settings enable row level security;
alter table public.games enable row level security;
alter table public.banners enable row level security;
alter table public.products enable row level security;
alter table public.reviews enable row level security;
alter table public.profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_webhook_events enable row level security;

-- Privilégios mínimos em funções internas
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.protect_brand_admin_email() from public, anon, authenticated;
revoke execute on function public.protect_profile_fields() from public, anon, authenticated;
revoke execute on function public.enforce_accounts_no_ratings() from public, anon, authenticated;
revoke execute on function public.validate_review_product() from public, anon, authenticated;
revoke execute on function public.enforce_account_cart_quantity() from public, anon, authenticated;
revoke execute on function public.sync_order_total() from public, anon, authenticated;
revoke execute on function public.recalculate_order_totals() from public, anon, authenticated;
revoke execute on function public.apply_order_rewards() from public, anon, authenticated;
revoke execute on function public.validate_payment_owner() from public, anon, authenticated;

revoke execute on function public.confirm_payment_webhook(text, text, text, uuid, text, numeric, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.confirm_payment_webhook(text, text, text, uuid, text, numeric, text, text, jsonb) to service_role;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Privilégios explícitos nas tabelas do catálogo (compatível com projecto Supabase vazio)
grant select on public.brand_settings, public.games, public.banners, public.products, public.reviews to anon;
grant select, insert, update, delete on public.brand_settings, public.games, public.banners, public.products, public.reviews to authenticated;

-- Privilégios mínimos nas tabelas de utilizador e comércio
revoke all on public.profiles from anon;
revoke insert, delete, truncate on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant select, update (display_name, avatar_url) on public.profiles to authenticated;

revoke all on public.cart_items from anon;
grant select, insert, update, delete on public.cart_items to authenticated;

revoke all on public.orders from anon;
grant select, insert, update, delete on public.orders to authenticated;

revoke all on public.order_items from anon;
grant select, insert, update, delete on public.order_items to authenticated;

revoke all on public.payments from anon;
grant select, insert, update, delete on public.payments to authenticated;

revoke all on public.payment_webhook_events from public, anon, authenticated;
grant select on public.payment_webhook_events to authenticated;

-- Leitura pública do catálogo da loja
drop policy if exists "Public read brand" on public.brand_settings;
create policy "Public read brand" on public.brand_settings
  for select using (true);

drop policy if exists "Public read games" on public.games;
create policy "Public read games" on public.games
  for select using (true);

drop policy if exists "Public read banners" on public.banners;
create policy "Public read banners" on public.banners
  for select using (true);

drop policy if exists "Public read products" on public.products;
create policy "Public read products" on public.products
  for select using (true);

drop policy if exists "Public read reviews" on public.reviews;
create policy "Public read reviews" on public.reviews
  for select using (true);

-- Escrita exclusiva do administrador configurado
drop policy if exists "Admin write brand" on public.brand_settings;
create policy "Admin write brand" on public.brand_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write games" on public.games;
create policy "Admin write games" on public.games
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write banners" on public.banners;
create policy "Admin write banners" on public.banners
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write products" on public.products;
create policy "Admin write products" on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Avaliações: utilizadores autenticados só podem avaliar produtos válidos fora de 'accounts'
drop policy if exists "Authenticated insert reviews" on public.reviews;
create policy "Authenticated insert reviews" on public.reviews
  for insert to authenticated
  with check (
    auth.uid() is not null
    and user_id = auth.uid()
    and product_id is not null
    and exists (
      select 1
      from public.products p
      where p.id = product_id
        and p.category <> 'accounts'
    )
  );

drop policy if exists "Admin update reviews" on public.reviews;
create policy "Admin update reviews" on public.reviews
  for update to authenticated
  using (public.is_admin())
  with check (
    public.is_admin()
    and product_id is not null
    and exists (
      select 1
      from public.products p
      where p.id = product_id
        and p.category <> 'accounts'
    )
  );

drop policy if exists "Admin delete reviews" on public.reviews;
drop policy if exists "Admin or owner delete reviews" on public.reviews;
create policy "Admin or owner delete reviews" on public.reviews
  for delete to authenticated
  using (public.is_admin() or (user_id is not null and user_id = auth.uid()));

-- Perfis: leitura própria ou admin; atualização limitada a display_name e avatar_url;
-- criação feita exclusivamente pelo trigger handle_new_user() em auth.users
drop policy if exists "Users insert own profile" on public.profiles;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Carrinho: cada utilizador gere apenas os seus próprios itens (admin pode consultar)
drop policy if exists "Users read own cart" on public.cart_items;
create policy "Users read own cart" on public.cart_items
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users insert own cart" on public.cart_items;
create policy "Users insert own cart" on public.cart_items
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own cart" on public.cart_items;
create policy "Users update own cart" on public.cart_items
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own cart" on public.cart_items;
create policy "Users delete own cart" on public.cart_items
  for delete to authenticated
  using (auth.uid() = user_id);

-- Encomendas: cliente vê apenas as suas; gestão apenas pelo admin ou backend (service_role)
drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders" on public.orders
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admin manage orders" on public.orders;
create policy "Admin manage orders" on public.orders
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Itens de encomenda: cliente vê apenas os das suas encomendas; gestão apenas pelo admin ou backend
drop policy if exists "Users read own order items" on public.order_items;
create policy "Users read own order items" on public.order_items
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.user_id = auth.uid()
    )
  );

drop policy if exists "Admin manage order items" on public.order_items;
create policy "Admin manage order items" on public.order_items
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Pagamentos: cliente vê apenas os seus; gestão apenas pelo admin ou backend/webhooks (service_role)
drop policy if exists "Users read own payments" on public.payments;
create policy "Users read own payments" on public.payments
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admin manage payments" on public.payments;
create policy "Admin manage payments" on public.payments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Eventos de webhook: leitura apenas para o admin; escrita apenas via service_role / confirm_payment_webhook
drop policy if exists "Admin read webhook events" on public.payment_webhook_events;
create policy "Admin read webhook events" on public.payment_webhook_events
  for select to authenticated
  using (public.is_admin());

-- =============================================================================
-- 11. SUPABASE STORAGE (IMAGENS DE PRODUTOS, BANNERS & AVATARES)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'product-images',
    'product-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'banners',
    'banners',
    true,
    8388608,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'avatars',
    'avatars',
    true,
    2097152,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read storefront images" on storage.objects;
create policy "Public read storefront images" on storage.objects
  for select
  using (bucket_id in ('product-images', 'banners', 'avatars'));

drop policy if exists "Admin upload product images and banners" on storage.objects;
create policy "Admin upload product images and banners" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('product-images', 'banners')
    and public.is_admin()
  );

drop policy if exists "Admin update product images and banners" on storage.objects;
create policy "Admin update product images and banners" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('product-images', 'banners')
    and public.is_admin()
  )
  with check (
    bucket_id in ('product-images', 'banners')
    and public.is_admin()
  );

drop policy if exists "Admin delete product images and banners" on storage.objects;
create policy "Admin delete product images and banners" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('product-images', 'banners')
    and public.is_admin()
  );

drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own avatar" on storage.objects;
create policy "Users delete own avatar" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- OPCIONAL (apenas se já existirem utilizadores criados antes deste script):
-- insert into public.profiles (id, display_name, avatar_url, role)
-- select
--   u.id,
--   coalesce(nullif(btrim(left(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', split_part(coalesce(u.email, ''), '@', 1), 'Player'), 60)), ''), 'Player'),
--   case when coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', '') ~* '^https?://'
--        then coalesce(nullif(btrim(u.raw_user_meta_data ->> 'avatar_url'), ''), nullif(btrim(u.raw_user_meta_data ->> 'picture'), ''))
--        else null end,
--   'user'
-- from auth.users u
-- on conflict (id) do nothing;
--
-- OPCIONAL (promover explicitamente a conta admin confirmada):
-- update public.profiles
-- set role = 'admin'
-- where id = (
--   select id from auth.users
--   where lower(email) = lower('soueupa008@gmail.com')
--     and email_confirmed_at is not null
-- );
-- =============================================================================
