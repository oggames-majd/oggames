import { supabase } from './supabaseClient';

export interface CheckoutStatusResponse {
  configured: boolean;
  webhookConfigured: boolean;
  supabaseOrderSync: boolean;
}

export interface RailbedCheckoutSession {
  paymentId: string;
  url: string;
  status: string;
  amount: string;
  currency: string;
  livemode: boolean;
  reference: string;
  orderId: string | null;
}

export interface RailbedPaymentVerification {
  id: string;
  status: string;
  paid: boolean;
  amount: string | null;
  currency: string | null;
  reference: string | null;
  livemode: boolean;
}

export function isSafeCheckoutUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // proceed without session token if unavailable
    }
  }
  return headers;
}

export async function getCheckoutStatus(): Promise<CheckoutStatusResponse | null> {
  try {
    const res = await fetch('/api/checkout/status');
    if (!res.ok) return null;
    return (await res.json()) as CheckoutStatusResponse;
  } catch {
    return null;
  }
}

export async function createRailbedCheckout(params: {
  productId: string;
  quantity?: number;
  customerEmail?: string;
}): Promise<RailbedCheckoutSession> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/checkout/railbed', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      productId: params.productId,
      quantity: params.quantity ?? 1,
      customerEmail: params.customerEmail?.trim() || undefined,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<RailbedCheckoutSession> & {
    error?: string;
    code?: string;
  };

  if (!res.ok || !data.url || !data.paymentId) {
    const err = new Error(data.error || 'Não foi possível iniciar o checkout com a Railbed.');
    if (data.code) {
      (err as Error & { code?: string }).code = data.code;
    }
    throw err;
  }

  if (!isSafeCheckoutUrl(data.url)) {
    throw new Error('URL de checkout inválida recebida do servidor.');
  }

  return data as RailbedCheckoutSession;
}

export async function verifyRailbedPayment(
  paymentId: string
): Promise<RailbedPaymentVerification> {
  const res = await fetch(`/api/checkout/verify/${encodeURIComponent(paymentId)}`);
  const data = (await res.json().catch(() => ({}))) as Partial<RailbedPaymentVerification> & {
    error?: string;
  };
  if (!res.ok || !data.id) {
    throw new Error(data.error || 'Não foi possível verificar o estado do pagamento.');
  }
  return data as RailbedPaymentVerification;
}
