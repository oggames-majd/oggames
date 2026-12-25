import { SITE_URL, type BannerSlide, type CategoryKey } from '../types/marketplace';

/**
 * Allows only safe http/https URLs (blocks javascript:, data:, vbscript:, etc.).
 */
export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getProductPath(productId: string): string {
  return `/produto/${encodeURIComponent(productId)}`;
}

export function getProductShareUrl(productId: string): string {
  const base =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin.replace(/\/+$/, '')
      : SITE_URL;
  // On production always generate clean oggames.shop URL
  const origin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'oggames.shop' ||
      window.location.hostname === 'www.oggames.shop')
      ? SITE_URL
      : base;
  return `${origin}${getProductPath(productId)}`;
}

export function parseProductIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = /^\/produto\/([^/?#]+)/i.exec(window.location.pathname);
  if (pathMatch?.[1]) {
    try {
      return decodeURIComponent(pathMatch[1]).trim() || null;
    } catch {
      return pathMatch[1].trim() || null;
    }
  }
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('produto')?.trim();
  return queryId || null;
}

const AUTH_RETURN_STORAGE_KEY = 'oggames_auth_return_v1';
const AUTH_RETURN_TTL_MS = 20 * 60 * 1000; // 20 minutes

export interface AuthReturnState {
  productId: string;
  resumeCheckout: boolean;
  savedAt: number;
}

export function saveAuthReturnState(productId: string, resumeCheckout: boolean): void {
  try {
    const payload: AuthReturnState = {
      productId,
      resumeCheckout,
      savedAt: Date.now(),
    };
    localStorage.setItem(AUTH_RETURN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function peekAuthReturnState(): AuthReturnState | null {
  try {
    const raw = localStorage.getItem(AUTH_RETURN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthReturnState;
    if (!parsed?.productId || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > AUTH_RETURN_TTL_MS) {
      localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearAuthReturnState(): void {
  try {
    localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Resolves whether a banner should appear on the current category + selected game view.
 */
export function matchesBannerContext(
  banner: BannerSlide,
  activeCategory: CategoryKey,
  selectedGame: string
): boolean {
  const cats = banner.targetCategories && banner.targetCategories.length > 0
    ? banner.targetCategories
    : [];
  const games = banner.targetGames && banner.targetGames.length > 0
    ? banner.targetGames
    : [];

  // No explicit targeting means global banner (shown everywhere)
  if (cats.length === 0 && games.length === 0) return true;

  const isGameFiltered = Boolean(selectedGame && selectedGame !== 'All Games');
  const normGame = selectedGame.trim().toLowerCase();

  if (isGameFiltered && games.length > 0) {
    if (games.some((g) => g.trim().toLowerCase() === normGame)) return true;
  }

  if (cats.includes('home') && activeCategory === 'home') return true;
  if (cats.includes(activeCategory)) return true;

  // If banner targets specific games only and user is on Home/All Games, don't show it
  if (games.length > 0 && cats.length === 0) {
    return isGameFiltered && games.some((g) => g.trim().toLowerCase() === normGame);
  }

  return false;
}

export function normalizeSlot(slot: BannerSlide['slot']): 'main' | 'aux_top' | 'aux_bottom' {
  if (slot === 'aux_top' || slot === 'aux_bottom') return slot;
  return 'main';
}
