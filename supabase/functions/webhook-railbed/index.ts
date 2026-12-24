// Supabase Edge Function: webhook-railbed
// ATENÇÃO: Desactiva "Verify JWT" ao publicar esta função no painel do Supabase!
// Segredo necessário no Supabase (Project Settings -> Edge Functions -> Secrets):
//   - RAILBED_WEBHOOK_SECRET (ex.: whsec_...)
//   (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injectados automaticamente pelo Supabase)

import { createClient } from 'npm:@supabase/supabase-js@2';

const WEBHOOK_TOLERANCE_SECONDS = 300; // 5 minutos contra replay attacks
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RailbedWebhookEvent {
  id?: string;
  type?: string;
  livemode?: boolean;
  data?: {
    payment?: {
      id?: string;
      mode?: string;
      status?: string;
      amount?: string | number;
      currency?: string;
      reference?: string;
      metadata?: Record<string, unknown>;
    };
  };
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[a-fA-F0-9]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

const SIGNATURE_HEADER_PATTERN = /^t=(\d{1,12})((?:,v1=[0-9a-f]{64})+)$/;

async function verifyRailbedSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string
): Promise<boolean> {
  if (!signatureHeader || !secret) return false;

  const match = SIGNATURE_HEADER_PATTERN.exec(signatureHeader.trim());
  if (!match) return false;

  const [, timestampStr, signatures] = match;
  const timestamp = Number(timestampStr);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signedPayload = encoder.encode(`${timestampStr}.${rawBody}`);

  // Suporta múltiplos valores v1 durante rotação de segredo; crypto.subtle.verify usa comparação em tempo constante
  for (const part of signatures.slice(1).split(',')) {
    const hex = part.slice(3);
    const bytes = hexToBytes(hex);
    if (bytes && (await crypto.subtle.verify('HMAC', key, bytes, signedPayload))) {
      return true;
    }
  }

  return false;
}

function resolveOrderUuid(
  reference: string | undefined,
  metadata: Record<string, unknown> | undefined
): string | null {
  if (typeof reference === 'string' && UUID_PATTERN.test(reference.trim())) {
    return reference.trim();
  }
  const metaOrderId = metadata?.order_id;
  if (typeof metaOrderId === 'string' && UUID_PATTERN.test(metaOrderId.trim())) {
    return metaOrderId.trim();
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const webhookSecret = (Deno.env.get('RAILBED_WEBHOOK_SECRET') ?? '').trim();
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!webhookSecret) {
    return new Response(
      JSON.stringify({ error: 'RAILBED_WEBHOOK_SECRET não está configurado.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Configuração interna do Supabase em falta.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 1. Ler corpo bruto (raw text) ANTES de fazer parse de JSON
  const rawBody = await req.text();
  const signatureHeader = req.headers.get('railbed-signature') ?? '';

  const isValid = await verifyRailbedSignature(rawBody, signatureHeader, webhookSecret);
  if (!isValid) {
    return new Response(
      JSON.stringify({ error: 'Assinatura Railbed inválida ou expirada.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 2. Parse seguro do evento assinado
  let event: RailbedWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RailbedWebhookEvent;
  } catch {
    return new Response(JSON.stringify({ error: 'JSON inválido.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventId = typeof event.id === 'string' ? event.id.trim() : '';
  const eventType = typeof event.type === 'string' ? event.type.trim() : '';

  if (!eventId || !eventType) {
    return new Response(JSON.stringify({ error: 'Campos id e type são obrigatórios.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Evento de teste "ping" do painel da Railbed (valida URL + assinatura)
  if (eventType === 'ping') {
    return new Response(JSON.stringify({ ok: true, pong: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Modo real obrigatório: rejeita eventos de modo Test para nunca marcar pedidos reais como pagos
  if (event.livemode !== true) {
    return new Response(
      JSON.stringify({ error: 'Apenas eventos de modo Live são aceites em produção.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let mappedStatus: 'succeeded' | 'failed' | null = null;
  if (eventType === 'payment.paid') {
    mappedStatus = 'succeeded';
  } else if (
    eventType === 'payment.failed' ||
    eventType === 'payment.expired' ||
    eventType === 'payment.canceled'
  ) {
    mappedStatus = 'failed';
  }

  if (!mappedStatus) {
    return new Response(JSON.stringify({ ok: true, ignored: true, type: eventType }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const payment = event.data?.payment;
  const paymentId = typeof payment?.id === 'string' ? payment.id.trim() : '';
  const amountNum = Number(payment?.amount);
  const currency = typeof payment?.currency === 'string' ? payment.currency.trim().toUpperCase() : '';
  const orderId = resolveOrderUuid(payment?.reference, payment?.metadata);

  if (
    !paymentId ||
    !orderId ||
    !Number.isFinite(amountNum) ||
    amountNum <= 0 ||
    !currency ||
    (payment?.mode && payment.mode !== 'live') ||
    (eventType === 'payment.paid' && payment?.status !== 'paid')
  ) {
    return new Response(
      JSON.stringify({ error: 'Dados do pagamento incompletos ou inválidos no webhook.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 3. Validar valor e moeda atomicamente no PostgreSQL e só então marcar "paid"
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabaseAdmin.rpc('confirm_railbed_payment', {
    p_event_id: eventId,
    p_event_type: eventType,
    p_order_id: orderId,
    p_provider_reference: paymentId,
    p_amount: amountNum,
    p_currency: currency,
    p_status: mappedStatus,
    p_payload: event,
  });

  if (error) {
    console.error('Erro RPC confirm_railbed_payment:', error.message);
    return new Response(
      JSON.stringify({ error: 'Falha ao actualizar estado do pedido.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ ok: true, result: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
