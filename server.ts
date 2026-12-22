import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { INITIAL_PRODUCTS } from './src/data/demoData.ts';

dotenv.config({ path: ['.env.local', '.env'] });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RAILBED_API_BASE = 'https://pay.railbed.io/v1';
const WEBHOOK_TOLERANCE_SECONDS = 300;
const PAYMENT_ID_PATTERN = /^pay_[a-zA-Z0-9_-]{6,80}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_HOST_PATTERN = /^[a-zA-Z0-9.:-]+$/;

interface AuthoritativeProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  category: string;
  game: string;
}

interface RailbedSessionResponse {
  id?: string;
  object?: string;
  url?: string;
  status?: string;
  amount?: string;
  currency?: string;
  livemode?: boolean;
  error?: { message?: string } | string;
  message?: string;
}

interface RailbedPaymentResponse {
  id?: string;
  object?: string;
  status?: string;
  amount?: string;
  currency?: string;
  livemode?: boolean;
  reference?: string;
  metadata?: Record<string, unknown>;
  error?: { message?: string } | string;
  message?: string;
}

interface RailbedWebhookEvent {
  id?: string;
  type?: string;
  created?: number;
  data?: {
    payment?: {
      id?: string;
      status?: string;
      amount?: string | number;
      currency?: string;
      reference?: string;
      metadata?: Record<string, unknown>;
    };
  };
}

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const supabaseUrl = normalizeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
);
const supabaseAnonKey = (
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
).trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const supabaseAdmin: SupabaseClient | null =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const supabaseCatalogClient: SupabaseClient | null =
  supabaseAdmin ||
  (supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null);

// Bounded in-memory deduplication fallback when SUPABASE_SERVICE_ROLE_KEY is not configured yet
const processedWebhookEvents = new Map<string, { status: string; updatedAt: number }>();

function rememberWebhookEvent(eventId: string, status: string): void {
  if (processedWebhookEvents.size >= 1000) {
    const oldestKey = processedWebhookEvents.keys().next().value;
    if (oldestKey) processedWebhookEvents.delete(oldestKey);
  }
  processedWebhookEvents.set(eventId, { status, updatedAt: Date.now() });
}

function normalizeCurrencyCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned === '$' || cleaned === 'US$' || cleaned === 'USD') return 'USD';
  if (cleaned === '€' || cleaned === 'EUR') return 'EUR';
  if (cleaned === '£' || cleaned === 'GBP') return 'GBP';
  if (cleaned === 'R$' || cleaned === 'BRL') return 'BRL';
  if (cleaned === 'KZ' || cleaned === 'AOA') return 'AOA';
  if (/^[A-Z]{3}$/.test(cleaned)) return cleaned;
  return 'USD';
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

function getAppBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // fall through to request origin
    }
  }

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const host = SAFE_HOST_PATTERN.test(rawHost) ? rawHost : 'localhost:3000';
  return `${proto}://${host}`;
}

function extractRailbedErrorMessage(payload: {
  error?: { message?: string } | string;
  message?: string;
}): string {
  if (typeof payload.error === 'string' && payload.error.trim()) return payload.error.trim();
  if (
    payload.error &&
    typeof payload.error === 'object' &&
    typeof payload.error.message === 'string' &&
    payload.error.message.trim()
  ) {
    return payload.error.message.trim();
  }
  if (typeof payload.message === 'string' && payload.message.trim()) return payload.message.trim();
  return 'Não foi possível comunicar com a Railbed.';
}

function verifyRailbedSignature(rawBody: Buffer, signatureHeader: string, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const parts = signatureHeader.split(',').map((p) => p.trim());
  let timestampStr = '';
  const v1Signatures: string[] = [];

  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key === 't' && !timestampStr) timestampStr = val;
    if (key === 'v1' && val) v1Signatures.push(val);
  }

  if (!timestampStr || v1Signatures.length === 0 || !/^\d+$/.test(timestampStr)) {
    return false;
  }

  const timestamp = Number(timestampStr);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
    return false;
  }

  const signedPayload = `${timestampStr}.${rawBody.toString('utf8')}`;
  const expectedHex = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  for (const candidate of v1Signatures) {
    if (!/^[a-fA-F0-9]+$/.test(candidate) || candidate.length !== expectedHex.length) {
      continue;
    }
    const candidateBuf = Buffer.from(candidate, 'hex');
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return true;
    }
  }

  return false;
}

async function lookupAuthoritativeProduct(productId: string): Promise<AuthoritativeProduct | null> {
  const cleaned = productId.trim();
  if (!cleaned || cleaned.length > 128) return null;

  if (supabaseCatalogClient) {
    try {
      const { data, error } = await supabaseCatalogClient
        .from('products')
        .select('id, title, price, currency, category, game')
        .eq('id', cleaned)
        .maybeSingle();

      if (!error && data && Number.isFinite(Number(data.price)) && Number(data.price) >= 0) {
        return {
          id: String(data.id),
          title: String(data.title),
          price: Number(data.price),
          currency: String(data.currency || '$'),
          category: String(data.category),
          game: String(data.game),
        };
      }
    } catch {
      // fall through to bundled catalog fallback below
    }
  }

  const fallback = INITIAL_PRODUCTS.find((p) => p.id === cleaned);
  if (!fallback) return null;
  return {
    id: fallback.id,
    title: fallback.title,
    price: Number(fallback.price),
    currency: fallback.currency,
    category: fallback.category,
    game: fallback.game,
  };
}

function resolveOrderUuid(
  reference: string | undefined,
  metadata: Record<string, unknown> | undefined
): string | null {
  const metaOrderId = metadata?.supabase_order_id;
  if (typeof metaOrderId === 'string' && UUID_PATTERN.test(metaOrderId.trim())) {
    return metaOrderId.trim();
  }
  if (typeof reference === 'string' && UUID_PATTERN.test(reference.trim())) {
    return reference.trim();
  }
  return null;
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Webhook route MUST receive unmodified raw bytes before express.json()
  app.post(
    '/api/webhooks/railbed',
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req: Request, res: Response) => {
      const webhookSecret = (process.env.RAILBED_WEBHOOK_SECRET || '').trim();
      if (!webhookSecret) {
        res.status(503).json({ error: 'RAILBED_WEBHOOK_SECRET não está configurado.' });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const signatureHeader = String(req.headers['railbed-signature'] || '');
      if (!verifyRailbedSignature(rawBody, signatureHeader, webhookSecret)) {
        res.status(400).json({ error: 'Assinatura de webhook inválida ou expirada.' });
        return;
      }

      let event: RailbedWebhookEvent;
      try {
        event = JSON.parse(rawBody.toString('utf8')) as RailbedWebhookEvent;
      } catch {
        res.status(400).json({ error: 'JSON inválido no webhook.' });
        return;
      }

      const eventId = typeof event.id === 'string' ? event.id.trim() : '';
      const eventType = typeof event.type === 'string' ? event.type.trim() : '';
      if (!eventId || !eventType) {
        res.status(400).json({ error: 'Campos id e type são obrigatórios.' });
        return;
      }

      let mappedStatus: 'succeeded' | 'failed' | null = null;
      if (eventType === 'payment.paid') {
        mappedStatus = 'succeeded';
      } else if (eventType === 'payment.failed' || eventType === 'payment.expired') {
        mappedStatus = 'failed';
      }

      if (!mappedStatus) {
        res.status(200).json({ ok: true, received: true, ignored: true });
        return;
      }

      const payment = event.data?.payment;
      const paymentId = typeof payment?.id === 'string' ? payment.id.trim() : '';
      const amountNum = Number(payment?.amount);
      const currency =
        typeof payment?.currency === 'string' && payment.currency.trim()
          ? payment.currency.trim().toUpperCase()
          : 'USD';

      if (!paymentId || !Number.isFinite(amountNum) || amountNum < 0) {
        res.status(400).json({ error: 'Dados do pagamento incompletos no webhook.' });
        return;
      }

      const orderUuid = resolveOrderUuid(payment?.reference, payment?.metadata);

      if (supabaseAdmin && orderUuid) {
        try {
          const { data, error } = await supabaseAdmin.rpc('confirm_payment_webhook', {
            p_provider: 'railbed',
            p_event_id: eventId,
            p_event_type: eventType,
            p_order_id: orderUuid,
            p_provider_reference: paymentId,
            p_amount: amountNum,
            p_currency: currency,
            p_status: mappedStatus,
            p_payload: event,
          });

          if (error) {
            console.error('Supabase confirm_payment_webhook error:', error.message);
            res.status(500).json({ error: 'Falha ao registar confirmação do pagamento.' });
            return;
          }

          res.status(200).json({ ok: true, result: data });
          return;
        } catch (err) {
          console.error('Webhook Supabase RPC exception:', err);
          res.status(500).json({ error: 'Erro interno ao processar webhook.' });
          return;
        }
      }

      if (processedWebhookEvents.has(eventId)) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }
      rememberWebhookEvent(eventId, mappedStatus);
      res.status(200).json({ ok: true, received: true });
    }
  );

  app.use(express.json({ limit: '100kb' }));

  // Public integration readiness check (never reveals secret values)
  app.get('/api/checkout/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean((process.env.RAILBED_SECRET_KEY || '').trim()),
      webhookConfigured: Boolean((process.env.RAILBED_WEBHOOK_SECRET || '').trim()),
      supabaseOrderSync: Boolean(supabaseAdmin),
    });
  });

  // Create a hosted Railbed checkout session using authoritative server-side pricing
  app.post('/api/checkout/railbed', async (req: Request, res: Response) => {
    const railbedKey = (process.env.RAILBED_SECRET_KEY || '').trim();
    if (!railbedKey) {
      res.status(503).json({
        code: 'RAILBED_NOT_CONFIGURED',
        error:
          'A chave RAILBED_SECRET_KEY ainda não está configurada nos Secrets do servidor.',
      });
      return;
    }

    const body = (req.body || {}) as {
      productId?: unknown;
      quantity?: unknown;
      customerEmail?: unknown;
    };

    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    if (!productId) {
      res.status(400).json({ error: 'Produto inválido.' });
      return;
    }

    const product = await lookupAuthoritativeProduct(productId);
    if (!product) {
      res.status(404).json({ error: 'Produto não encontrado no catálogo.' });
      return;
    }

    const rawQty = Number(body.quantity);
    const quantity =
      product.category === 'accounts'
        ? 1
        : Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 100
          ? rawQty
          : 1;

    const rawEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    if (rawEmail && (rawEmail.length > 254 || !EMAIL_PATTERN.test(rawEmail))) {
      res.status(400).json({ error: 'Endereço de email inválido.' });
      return;
    }

    const totalNumeric = Number((product.price * quantity).toFixed(2));
    if (!Number.isFinite(totalNumeric) || totalNumeric <= 0) {
      res.status(400).json({ error: 'Valor do produto inválido para checkout.' });
      return;
    }

    const amountStr = totalNumeric.toFixed(2);
    const isoCurrency = normalizeCurrencyCode(product.currency);

    let supabaseOrderId: string | null = null;
    let orderOwnerId: string | null = null;
    const authHeader = String(req.headers.authorization || '');
    if (supabaseAdmin && authHeader.startsWith('Bearer ')) {
      const accessToken = authHeader.slice(7).trim();
      if (accessToken) {
        try {
          const { data: userRes, error: authErr } = await supabaseAdmin.auth.getUser(accessToken);
          if (!authErr && userRes?.user?.id) {
            orderOwnerId = userRes.user.id;
            const { data: orderData, error: orderErr } = await supabaseAdmin
              .from('orders')
              .insert({
                user_id: orderOwnerId,
                status: 'pending',
                payment_status: 'pending',
                currency: product.currency,
                notes: `Railbed checkout (${product.game})`,
              })
              .select('id')
              .single();

            if (!orderErr && orderData?.id) {
              const { error: itemErr } = await supabaseAdmin.from('order_items').insert({
                order_id: orderData.id,
                product_id: product.id,
                title_snapshot: product.title,
                category_snapshot: product.category,
                game_snapshot: product.game,
                unit_price: product.price,
                quantity,
              });

              if (!itemErr) {
                supabaseOrderId = String(orderData.id);
              } else {
                await supabaseAdmin.from('orders').delete().eq('id', orderData.id);
              }
            }
          }
        } catch (err) {
          console.error('Supabase order creation skipped:', err);
        }
      }
    }

    const safeSlug = product.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'item';
    const reference =
      supabaseOrderId || `og_${safeSlug}_${crypto.randomBytes(6).toString('hex')}`;
    const appBaseUrl = getAppBaseUrl(req);
    const successUrl = `${appBaseUrl}/?payment={PAYMENT_ID}&product=${encodeURIComponent(
      product.id
    )}`;

    const description =
      quantity > 1
        ? `OGGAMES — ${product.title} (x${quantity})`
        : `OGGAMES — ${product.title}`;

    const requestBody: Record<string, unknown> = {
      amount: amountStr,
      currency: isoCurrency,
      description: description.slice(0, 200),
      reference,
      success_url: successUrl,
      metadata: {
        product_id: product.id,
        product_category: product.category,
        quantity,
        ...(supabaseOrderId ? { supabase_order_id: supabaseOrderId } : {}),
      },
    };
    if (rawEmail) {
      requestBody.customer_email = rawEmail;
    }

    try {
      const upstream = await fetch(`${RAILBED_API_BASE}/checkout_sessions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${railbedKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await upstream.json().catch(() => ({}))) as RailbedSessionResponse;
      if (!upstream.ok) {
        if (supabaseAdmin && supabaseOrderId) {
          await supabaseAdmin
            .from('orders')
            .update({ status: 'cancelled', payment_status: 'failed' })
            .eq('id', supabaseOrderId);
        }
        res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
          error: extractRailbedErrorMessage(data),
        });
        return;
      }

      if (!data.id || !PAYMENT_ID_PATTERN.test(data.id) || !isSafeHostedCheckoutUrl(data.url)) {
        res.status(502).json({
          error: 'Resposta inesperada da Railbed ao criar a sessão de checkout.',
        });
        return;
      }

      if (supabaseAdmin && supabaseOrderId && orderOwnerId) {
        await supabaseAdmin.from('payments').upsert(
          {
            order_id: supabaseOrderId,
            user_id: orderOwnerId,
            provider: 'railbed',
            provider_reference: data.id,
            amount: totalNumeric,
            currency: product.currency,
            status: 'pending',
            metadata: {
              reference,
              livemode: Boolean(data.livemode),
            },
          },
          { onConflict: 'provider_reference' }
        );
      }

      res.status(201).json({
        paymentId: data.id,
        url: data.url,
        status: data.status || 'open',
        amount: data.amount || amountStr,
        currency: data.currency || isoCurrency,
        livemode: Boolean(data.livemode),
        reference,
        orderId: supabaseOrderId,
      });
    } catch (err) {
      console.error('Railbed checkout session error:', err);
      res.status(502).json({
        error: 'Erro ao contactar o serviço de checkout da Railbed. Tente novamente.',
      });
    }
  });

  // Authoritative server-side payment verification (never trust success_url alone)
  app.get('/api/checkout/verify/:paymentId', async (req: Request, res: Response) => {
    const railbedKey = (process.env.RAILBED_SECRET_KEY || '').trim();
    if (!railbedKey) {
      res.status(503).json({
        code: 'RAILBED_NOT_CONFIGURED',
        error: 'A chave RAILBED_SECRET_KEY não está configurada nos Secrets do servidor.',
      });
      return;
    }

    const paymentId = String(req.params.paymentId || '').trim();
    if (!PAYMENT_ID_PATTERN.test(paymentId)) {
      res.status(400).json({ error: 'Identificador de pagamento inválido.' });
      return;
    }

    try {
      const upstream = await fetch(
        `${RAILBED_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${railbedKey}`,
          },
          signal: AbortSignal.timeout(12000),
        }
      );

      const data = (await upstream.json().catch(() => ({}))) as RailbedPaymentResponse;
      if (!upstream.ok) {
        res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({
          error: extractRailbedErrorMessage(data),
        });
        return;
      }

      const status = typeof data.status === 'string' ? data.status.toLowerCase() : 'open';
      const isPaid = status === 'paid';
      let orderUuid = resolveOrderUuid(data.reference, data.metadata);

      if (isPaid && supabaseAdmin && !orderUuid) {
        const { data: existingPayment } = await supabaseAdmin
          .from('payments')
          .select('order_id')
          .eq('provider_reference', paymentId)
          .maybeSingle();
        if (existingPayment?.order_id && UUID_PATTERN.test(String(existingPayment.order_id))) {
          orderUuid = String(existingPayment.order_id);
        }
      }

      if (isPaid && supabaseAdmin && orderUuid) {
        await supabaseAdmin.rpc('confirm_payment_webhook', {
          p_provider: 'railbed',
          p_event_id: `verify:${paymentId}`,
          p_event_type: 'payment.paid',
          p_order_id: orderUuid,
          p_provider_reference: paymentId,
          p_amount: Number(data.amount) || 0,
          p_currency: typeof data.currency === 'string' ? data.currency : 'USD',
          p_status: 'succeeded',
          p_payload: { source: 'verify_endpoint', payment_id: paymentId },
        });
      }

      res.json({
        id: data.id || paymentId,
        status,
        paid: isPaid,
        amount: data.amount || null,
        currency: data.currency || null,
        reference: data.reference || null,
        livemode: Boolean(data.livemode),
      });
    } catch (err) {
      console.error('Railbed verify error:', err);
      res.status(502).json({
        error: 'Não foi possível verificar o estado do pagamento na Railbed.',
      });
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota de API não encontrada.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`OGGAMES server listening on http://localhost:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start OGGAMES server:', err);
  process.exit(1);
});
