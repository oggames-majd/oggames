// Supabase Edge Function: criar-checkout (MODO REAL / LIVE)
// Segredos necessários no Supabase (Project Settings -> Edge Functions -> Secrets):
//   - RAILBED_SECRET_KEY (obrigatório; chave LIVE da Railbed: rb_live_...)
//   (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injectados automaticamente pelo Supabase)

import { createClient } from 'npm:@supabase/supabase-js@2';

const RAILBED_API_BASE = 'https://pay.railbed.io/v1';
const PRODUCTION_SITE_URL = 'https://oggames.shop';
const PAYMENT_ID_PATTERN = /^pay_[a-zA-Z0-9_-]{6,80}$/;

function isPublicLiveOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.lan') ||
      host.endsWith('.test')
    ) {
      return false;
    }
    if (host === 'oggames.shop' || host === 'www.oggames.shop') return true;
    if (host.endsWith('.run.app') || host.endsWith('.pages.dev')) return true;
    return false;
  } catch {
    return false;
  }
}

function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigin = isAllowedCorsOrigin(origin) ? origin! : PRODUCTION_SITE_URL;
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function isAllowedCorsOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'oggames.shop' || host === 'www.oggames.shop') {
      return parsed.protocol === 'https:';
    }
    if (host === 'localhost' || host === '127.0.0.1') {
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    if (host.endsWith('.run.app') || host.endsWith('.pages.dev')) {
      return parsed.protocol === 'https:';
    }
    return false;
  } catch {
    return false;
  }
}

function isSafeHostedCheckoutUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractRailbedError(payload: Record<string, unknown>): string {
  const err = payload.error;
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    if (code === 'no_payout_wallet') {
      return 'Adiciona primeiro uma carteira de recebimento (payout wallet) no painel da Railbed em modo Live.';
    }
    if (code === 'commerce_paused') {
      return 'Os pagamentos estão temporariamente pausados na conta Railbed.';
    }
    if (code === 'merchant_read_only') {
      return 'A conta Railbed está em modo de leitura e não pode aceitar pagamentos.';
    }
    if (code === 'below_minimum') {
      return 'O valor do produto está abaixo do mínimo aceite pelos processadores de cartão.';
    }
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim();
  }
  return 'Erro ao criar sessão de pagamento na Railbed.';
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const railbedSecretKey = (Deno.env.get('RAILBED_SECRET_KEY') ?? '').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Configuração interna do Supabase em falta.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!railbedSecretKey) {
    return new Response(
      JSON.stringify({
        error: 'O segredo RAILBED_SECRET_KEY ainda não foi configurado no Supabase.',
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Modo real obrigatório: aceita apenas chaves Live (rb_live_...)
  if (!railbedSecretKey.startsWith('rb_live_')) {
    return new Response(
      JSON.stringify({
        error: 'Configuração inválida: RAILBED_SECRET_KEY tem de ser uma chave LIVE (rb_live_...).',
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // 1. O utilizador TEM de estar autenticado (JWT validado no servidor)
  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    return new Response(
      JSON.stringify({ error: 'Inicie sessão para finalizar a compra.' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) {
    return new Response(
      JSON.stringify({ error: 'Sessão inválida ou expirada. Volte a iniciar sessão.' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // 2. Ler apenas productId e quantity do pedido (NUNCA confiar em preço do navegador)
  let body: { productId?: unknown; quantity?: unknown; returnOrigin?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Corpo JSON inválido.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
  if (!productId || productId.length > 128) {
    return new Response(JSON.stringify({ error: 'Produto inválido.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // 3. Ler o preço real directamente da base de dados
  const { data: product, error: prodError } = await supabaseAdmin
    .from('products')
    .select('id, title, price, category, game')
    .eq('id', productId)
    .maybeSingle();

  if (prodError || !product) {
    return new Response(
      JSON.stringify({ error: 'Produto não encontrado no catálogo.' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const unitPrice = Number(product.price);
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return new Response(
      JSON.stringify({ error: 'Preço do produto inválido para checkout.' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const rawQty = Number(body.quantity);
  const quantity =
    product.category === 'accounts'
      ? 1
      : Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 100
        ? rawQty
        : 1;

  const totalAmount = Number((unitPrice * quantity).toFixed(2));
  if (totalAmount < 1 || totalAmount > 100000) {
    return new Response(
      JSON.stringify({
        error: 'O valor total do pedido tem de estar entre 1.00 USD e 100000.00 USD.',
      }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
  const amountStr = totalAmount.toFixed(2);
  const customerEmail = (user.email ?? '').trim().toLowerCase();

  if (!customerEmail) {
    return new Response(
      JSON.stringify({ error: 'A sua conta não tem um e-mail associado.' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // 4. Criar pedido SEMPRE como "pending" na base de dados
  const idempotencyKey = `og_${crypto.randomUUID().replace(/-/g, '')}`;

  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .insert({
      user_id: user.id,
      status: 'pending',
      payment_status: 'pending',
      currency: 'USD',
      subtotal_amount: totalAmount,
      discount_amount: 0,
      total_amount: totalAmount,
      idempotency_key: idempotencyKey,
      notes: `Checkout Railbed — ${product.game}`,
    })
    .select('id, order_number')
    .single();

  if (orderError || !order) {
    console.error('Erro ao criar pedido:', orderError?.message);
    return new Response(
      JSON.stringify({ error: 'Não foi possível criar o pedido pendente.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { error: itemError } = await supabaseAdmin.from('order_items').insert({
    order_id: order.id,
    product_id: product.id,
    title_snapshot: product.title,
    category_snapshot: product.category,
    game_snapshot: product.game,
    unit_price: unitPrice,
    quantity,
  });

  if (itemError) {
    console.error('Erro ao criar item do pedido:', itemError.message);
    await supabaseAdmin.from('orders').delete().eq('id', order.id);
    return new Response(
      JSON.stringify({ error: 'Não foi possível registar os itens do pedido.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Em modo Live a Railbed exige URLs públicos https:// (nunca localhost/http)
  const requestedOrigin =
    typeof body.returnOrigin === 'string' ? body.returnOrigin.trim() : '';
  const returnOrigin = isPublicLiveOrigin(requestedOrigin)
    ? requestedOrigin.replace(/\/+$/, '')
    : isPublicLiveOrigin(origin)
      ? origin!.replace(/\/+$/, '')
      : PRODUCTION_SITE_URL;

  const successUrl = `${returnOrigin}/?pedido=${encodeURIComponent(order.id)}&payment={PAYMENT_ID}`;
  const cancelUrl = `${returnOrigin}/?pedido=${encodeURIComponent(order.id)}`;
  const rawDescription =
    quantity > 1
      ? `OGGAMES — ${product.title} (x${quantity})`
      : `OGGAMES — ${product.title}`;
  // Railbed limita description a 120 pontos de código Unicode
  const description = Array.from(rawDescription).slice(0, 120).join('');

  // 5. Criar sessão de checkout na Railbed
  let railbedResponse: Response;
  let railbedPayload: Record<string, unknown>;
  try {
    railbedResponse = await fetch(`${RAILBED_API_BASE}/checkout_sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${railbedSecretKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        amount: amountStr,
        currency: 'USD',
        description,
        reference: order.id,
        customer_email: customerEmail,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          order_id: String(order.id),
          order_number: String(order.order_number),
          product_id: String(product.id),
          quantity: String(quantity),
          user_id: String(user.id),
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    railbedPayload = (await railbedResponse.json().catch(() => ({}))) as Record<string, unknown>;
  } catch (err) {
    console.error('Excepção ao contactar Railbed:', err);
    await supabaseAdmin
      .from('orders')
      .update({ status: 'cancelled', payment_status: 'failed' })
      .eq('id', order.id);
    return new Response(
      JSON.stringify({ error: 'Não foi possível contactar a Railbed. Tente novamente.' }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const paymentId = typeof railbedPayload.id === 'string' ? railbedPayload.id.trim() : '';
  const checkoutUrl = railbedPayload.url;

  if (!railbedResponse.ok) {
    await supabaseAdmin
      .from('orders')
      .update({ status: 'cancelled', payment_status: 'failed' })
      .eq('id', order.id);
    return new Response(JSON.stringify({ error: extractRailbedError(railbedPayload) }), {
      status: railbedResponse.status >= 400 && railbedResponse.status < 600
        ? railbedResponse.status
        : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (
    !PAYMENT_ID_PATTERN.test(paymentId) ||
    !isSafeHostedCheckoutUrl(checkoutUrl) ||
    railbedPayload.livemode !== true
  ) {
    await supabaseAdmin
      .from('orders')
      .update({ status: 'cancelled', payment_status: 'failed' })
      .eq('id', order.id);
    return new Response(
      JSON.stringify({ error: 'Resposta inválida da Railbed ao gerar o link de pagamento real.' }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Guarda referência do pagamento Railbed (o pedido permanece SEMPRE "pending")
  await Promise.all([
    supabaseAdmin
      .from('orders')
      .update({ railbed_payment_id: paymentId })
      .eq('id', order.id),
    supabaseAdmin.from('payments').insert({
      order_id: order.id,
      user_id: user.id,
      provider: 'railbed',
      provider_reference: paymentId,
      amount: totalAmount,
      currency: 'USD',
      status: 'pending',
      metadata: {
        idempotency_key: idempotencyKey,
        livemode: Boolean(railbedPayload.livemode),
      },
    }),
  ]);

  return new Response(
    JSON.stringify({
      url: checkoutUrl,
      paymentId,
      orderId: order.id,
      orderNumber: order.order_number,
      amount: amountStr,
      currency: 'USD',
      livemode: Boolean(railbedPayload.livemode),
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
});
