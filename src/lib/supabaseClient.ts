import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SITE_URL } from '../types/marketplace';

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

/**
 * Returns the OAuth & email-confirmation redirect URL.
 * Uses https://oggames.shop in production and current origin in local/preview environments.
 */
export function getAuthRedirectUrl(): string {
  if (typeof window === 'undefined') return SITE_URL;
  const host = window.location.hostname.toLowerCase();
  if (host === 'oggames.shop' || host === 'www.oggames.shop') {
    return SITE_URL;
  }
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app')) {
    return window.location.origin;
  }
  return SITE_URL;
}
