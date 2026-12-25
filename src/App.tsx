import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, MessageCircle, X, XCircle } from 'lucide-react';
import { TopNavigation } from './components/TopNavigation';
import { HeroBanner } from './components/HeroBanner';
import { FeaturedProductsHeader } from './components/FeaturedProductsHeader';
import { ProductFilters, type SortOption } from './components/ProductFilters';
import { ProductGrid } from './components/ProductGrid';
import { FeaturedProductPanel } from './components/FeaturedProductPanel';
import { SellerReviewsList } from './components/SellerReviewsList';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ProfileModal } from './components/ProfileModal';
import { CategoryStrip } from './components/CategoryStrip';
import { AdminPanel } from './components/AdminPanel';
import { AuthModal } from './components/AuthModal';
import { PostPurchaseModal } from './components/PostPurchaseModal';
import {
  clearAuthReturnState,
  getProductPath,
  parseProductIdFromLocation,
  peekAuthReturnState,
  saveAuthReturnState,
} from './lib/safeUrl';
import {
  INITIAL_BANNER_SLIDES,
  INITIAL_BRAND_SETTINGS,
  INITIAL_COMMUNITY_REVIEWS,
  INITIAL_FEATURED_HIGHLIGHT,
  INITIAL_GAMES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEW_SCHEDULE,
  INITIAL_USER_PROFILE,
  STORAGE_KEY,
  generateRandomReview,
} from './data/demoData';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import {
  checkIsAdmin,
  dbAddGame,
  dbDeleteBanner,
  dbDeleteProduct,
  dbDeleteReview,
  dbInsertBanner,
  dbInsertReview,
  dbRemoveGame,
  dbToggleRandomReviews,
  dbUpdateBrand,
  dbUpsertProduct,
  fetchAccountCredentialsAdmin,
  fetchAllOrdersAdmin,
  fetchMyOrders,
  fetchMyProfile,
  fetchSupabaseStoreData,
  updateMyProfile,
  updateOrderStatusAdmin,
  uploadStoreImage,
  upsertAccountCredentialsAdmin,
  type StorageBucketName,
} from './lib/supabaseService';
import type {
  AccountCredentialsRecord,
  BannerSlide,
  BrandSettings,
  CategoryKey,
  DemoUserProfile,
  MarketplaceOrder,
  MarketplaceProduct,
  OrderStatus,
  PersistedStoreState,
  ProductReview,
  ReviewScheduleSettings,
} from './types/marketplace';

function fuzzyMatches(query: string, text: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const t = text.toLowerCase();
  if (t.includes(q)) return true;

  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  if (qi === q.length) return true;

  const words = t.split(/\s+/);
  for (const w of words) {
    if (Math.abs(w.length - q.length) > 2) continue;
    let diff = 0;
    const len = Math.min(w.length, q.length);
    for (let i = 0; i < len; i++) {
      if (w[i] !== q[i]) diff++;
    }
    diff += Math.abs(w.length - q.length);
    if (diff <= 2) return true;
  }
  return false;
}

const EXTRAS_STORAGE_KEY = 'oggames_ui_extras_v1';

interface UiExtrasCache {
  brand?: Partial<Pick<BrandSettings, 'twitterUrl' | 'defaultWhatsappUrl' | 'defaultTelegramUrl' | 'supportNote'>>;
  banners?: Record<string, Pick<BannerSlide, 'slot' | 'targetCategories' | 'targetGames'>>;
  products?: Record<string, Pick<MarketplaceProduct, 'whatsappUrl' | 'telegramUrl' | 'warrantyLabel' | 'importantNote' | 'isSold'>>;
}

function loadUiExtras(): UiExtrasCache {
  try {
    const raw = window.localStorage.getItem(EXTRAS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as UiExtrasCache;
  } catch {
    return {};
  }
}

function saveUiExtras(next: UiExtrasCache): void {
  try {
    window.localStorage.setItem(EXTRAS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function mergeProductExtras(list: MarketplaceProduct[], extras?: UiExtrasCache['products']): MarketplaceProduct[] {
  if (!extras) return list;
  return list.map((p) => {
    const e = extras[p.id];
    if (!e) return p;
    return {
      ...p,
      whatsappUrl: p.whatsappUrl || e.whatsappUrl,
      telegramUrl: p.telegramUrl || e.telegramUrl,
      warrantyLabel: p.warrantyLabel || e.warrantyLabel,
      importantNote: p.importantNote || e.importantNote,
      isSold: typeof p.isSold === 'boolean' && p.isSold ? true : Boolean(e.isSold),
    };
  });
}

function mergeBannerExtras(list: BannerSlide[], extras?: UiExtrasCache['banners']): BannerSlide[] {
  if (!extras) return list;
  return list.map((b) => {
    const e = extras[b.id];
    if (!e) return b;
    return {
      ...b,
      slot: b.slot || e.slot,
      targetCategories:
        b.targetCategories && b.targetCategories.length > 0
          ? b.targetCategories
          : e.targetCategories,
      targetGames:
        b.targetGames && b.targetGames.length > 0 ? b.targetGames : e.targetGames,
    };
  });
}

function normalizeProducts(list: MarketplaceProduct[]): MarketplaceProduct[] {
  return list.map((p) => {
    const isAccount = p.category === 'accounts';
    return {
      ...p,
      showRating: !isAccount,
      allowRandomReviews: isAccount
        ? false
        : typeof p.allowRandomReviews === 'boolean'
        ? p.allowRandomReviews
        : true,
      reviews: isAccount ? [] : p.reviews || [],
    };
  });
}

function loadInitialState(): PersistedStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedStoreState>;
      const rawProducts =
        Array.isArray(parsed.products) && parsed.products.length
          ? parsed.products
          : INITIAL_PRODUCTS;
      return {
        products: normalizeProducts(rawProducts),
        banners:
          Array.isArray(parsed.banners) && parsed.banners.length
            ? parsed.banners
            : INITIAL_BANNER_SLIDES,
        games:
          Array.isArray(parsed.games) && parsed.games.length
            ? parsed.games
            : INITIAL_GAMES,
        brand: parsed.brand
          ? { ...INITIAL_BRAND_SETTINGS, ...parsed.brand }
          : INITIAL_BRAND_SETTINGS,
        userProfile: INITIAL_USER_PROFILE,
        communityReviews: Array.isArray(parsed.communityReviews)
          ? parsed.communityReviews
          : INITIAL_COMMUNITY_REVIEWS,
        favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
        reviewSchedule: parsed.reviewSchedule
          ? { ...INITIAL_REVIEW_SCHEDULE, ...parsed.reviewSchedule }
          : INITIAL_REVIEW_SCHEDULE,
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    products: INITIAL_PRODUCTS,
    banners: INITIAL_BANNER_SLIDES,
    games: INITIAL_GAMES,
    brand: INITIAL_BRAND_SETTINGS,
    userProfile: INITIAL_USER_PROFILE,
    communityReviews: INITIAL_COMMUNITY_REVIEWS,
    favoriteIds: [],
    reviewSchedule: INITIAL_REVIEW_SCHEDULE,
  };
}

export default function App() {
  const [initial] = useState<PersistedStoreState>(() => loadInitialState());

  const [activeCategory, setActiveCategory] = useState<CategoryKey>('home');
  const [activeTab, setActiveTab] = useState<'products' | 'reviews'>('products');
  const [selectedGame, setSelectedGame] = useState<string>('All Games');
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('lowest');
  const [language, setLanguage] = useState<'EN' | 'PT' | 'ES'>('EN');
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const [products, setProducts] = useState<MarketplaceProduct[]>(initial.products);
  const [banners, setBanners] = useState<BannerSlide[]>(initial.banners);
  const [games, setGames] = useState<string[]>(initial.games);
  const [brand, setBrand] = useState<BrandSettings>(initial.brand);
  const [userProfile, setUserProfile] = useState<DemoUserProfile>({
    ...INITIAL_USER_PROFILE,
    name: 'Visitante',
    level: 1,
    xpCurrent: 0,
    xpNext: 300,
    purchases: 0,
    topups: 0,
    avatarUrl: null,
  });
  const [communityReviews, setCommunityReviews] = useState(initial.communityReviews);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(
    () => new Set(initial.favoriteIds)
  );
  const [reviewSchedule, setReviewSchedule] = useState<ReviewScheduleSettings>(
    initial.reviewSchedule
  );

  // Supabase Auth state
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Orders state (client owns myOrders; admin sees allOrders)
  const [myOrders, setMyOrders] = useState<MarketplaceOrder[]>([]);
  const [adminOrders, setAdminOrders] = useState<MarketplaceOrder[]>([]);
  const [adminOrdersLoading, setAdminOrdersLoading] = useState(false);

  // Clicking any listing opens its dedicated sales page (/produto/<id>)
  const [detailProductId, setDetailProductId] = useState<string | null>(() =>
    parseProductIdFromLocation()
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [postPurchaseOrder, setPostPurchaseOrder] = useState<MarketplaceOrder | null>(null);
  const shownPostPurchaseIdsRef = useRef<Set<string>>(new Set());

  const navigateToProduct = useCallback((productId: string | null, replace = false) => {
    setDetailProductId(productId);
    if (typeof window === 'undefined') return;
    const targetPath = productId ? getProductPath(productId) : '/';
    const currentPath = window.location.pathname;
    if (currentPath === targetPath && (!productId || !window.location.search.includes('produto='))) {
      return;
    }
    const url = new URL(window.location.href);
    url.pathname = targetPath;
    if (productId) {
      url.searchParams.delete('produto');
    }
    const nextHref = `${url.pathname}${url.search}${url.hash}`;
    if (replace) {
      window.history.replaceState({ productId }, '', nextHref);
    } else {
      window.history.pushState({ productId }, '', nextHref);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setDetailProductId(parseProductIdFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Return notice after Railbed hosted checkout (?pedido=<uuid>&payment=pay_...)
  // NEVER marks an order as paid from URL parameters — always reads real status from DB.
  const [checkoutReturnOrderId, setCheckoutReturnOrderId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const pedido = params.get('pedido')?.trim() ?? '';
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pedido)
      ? pedido
      : null;
  });

  const isAuthenticated = Boolean(authUserId);

  const returnedOrder = useMemo(() => {
    if (!checkoutReturnOrderId) return null;
    return myOrders.find((o) => o.id === checkoutReturnOrderId) ?? null;
  }, [checkoutReturnOrderId, myOrders]);

  // Automatically open WhatsApp / Telegram delivery pop-up once per confirmed paid/delivered return order
  useEffect(() => {
    if (!returnedOrder) return;
    if (returnedOrder.status !== 'paid' && returnedOrder.status !== 'delivered') return;
    if (shownPostPurchaseIdsRef.current.has(returnedOrder.id)) return;
    shownPostPurchaseIdsRef.current.add(returnedOrder.id);
    setPostPurchaseOrder(returnedOrder);
  }, [returnedOrder]);

  const dismissCheckoutReturn = useCallback(() => {
    setCheckoutReturnOrderId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('pedido');
      url.searchParams.delete('payment');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const refreshMyOrdersNow = useCallback(async () => {
    if (!authUserId || !isSupabaseConfigured) return;
    const refreshed = await fetchMyOrders(authUserId);
    setMyOrders(refreshed);
  }, [authUserId]);

  const refreshAdminOrders = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setAdminOrdersLoading(true);
    try {
      const res = await fetchAllOrdersAdmin();
      if (!res.error) setAdminOrders(res.orders);
    } finally {
      setAdminOrdersLoading(false);
    }
  }, []);

  const syncUserSession = useCallback(
    async (userId: string | null, email: string | null, fallbackName?: string | null) => {
      if (!userId) {
        setAuthUserId(null);
        setAuthUserEmail(null);
        setIsAdmin(false);
        setIsAdminOpen(false);
        setMyOrders([]);
        setAdminOrders([]);
        setUserProfile({
          name: 'Visitante',
          level: 1,
          xpCurrent: 0,
          xpNext: 300,
          purchases: 0,
          topups: 0,
          avatarUrl: null,
        });
        return;
      }

      setAuthUserId(userId);
      setAuthUserEmail(email);

      const [adminFlag, fetchedProfile, fetchedOrders] = await Promise.all([
        checkIsAdmin(),
        fetchMyProfile(userId),
        fetchMyOrders(userId),
      ]);

      setIsAdmin(adminFlag);
      if (!adminFlag) {
        setIsAdminOpen(false);
        setAdminOrders([]);
      }

      setMyOrders(fetchedOrders);
      if (fetchedProfile) {
        setUserProfile(fetchedProfile);
      } else {
        setUserProfile({
          name: fallbackName || (email ? email.split('@')[0] : 'Player'),
          level: 1,
          xpCurrent: 0,
          xpNext: 300,
          purchases: 0,
          topups: 0,
          avatarUrl: null,
        });
      }

      if (adminFlag) {
        void refreshAdminOrders();
      }

      // Resume product page after login / Google OAuth redirect
      const pendingReturn = peekAuthReturnState();
      if (pendingReturn?.productId) {
        setAuthModalOpen(false);
        navigateToProduct(pendingReturn.productId, true);
        clearAuthReturnState();
      }
    },
    [refreshAdminOrders, navigateToProduct]
  );

  // Listen to Supabase Auth session & OAuth redirects
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      const u = session?.user;
      const metaName =
        (u?.user_metadata?.display_name as string | undefined) ||
        (u?.user_metadata?.full_name as string | undefined) ||
        (u?.user_metadata?.name as string | undefined) ||
        null;
      void syncUserSession(u?.id ?? null, u?.email ?? null, metaName);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const u = session?.user;
      const metaName =
        (u?.user_metadata?.display_name as string | undefined) ||
        (u?.user_metadata?.full_name as string | undefined) ||
        (u?.user_metadata?.name as string | undefined) ||
        null;
      void syncUserSession(u?.id ?? null, u?.email ?? null, metaName);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncUserSession]);

  // Persist lightweight UI cache (catalog preview, favorites, review scheduler)
  useEffect(() => {
    try {
      const payload: PersistedStoreState = {
        products,
        banners,
        games,
        brand,
        userProfile: INITIAL_USER_PROFILE,
        communityReviews,
        favoriteIds: Array.from(favoriteIds),
        reviewSchedule,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [products, banners, games, brand, communityReviews, favoriteIds, reviewSchedule]);

  // Hydrate live public catalog from Supabase (safely merging local optional UI extras if SQL migration wasn't run yet)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    fetchSupabaseStoreData().then((data) => {
      if (!active) return;
      const extras = loadUiExtras();
      if (data.products) {
        setProducts(normalizeProducts(mergeProductExtras(data.products, extras.products)));
      }
      if (data.banners) {
        setBanners(mergeBannerExtras(data.banners, extras.banners));
      }
      if (data.games) setGames(data.games);
      if (data.brand) {
        setBrand({
          ...data.brand,
          twitterUrl: data.brand.twitterUrl || extras.brand?.twitterUrl,
          defaultWhatsappUrl: data.brand.defaultWhatsappUrl || extras.brand?.defaultWhatsappUrl,
          defaultTelegramUrl: data.brand.defaultTelegramUrl || extras.brand?.defaultTelegramUrl,
          supportNote: data.brand.supportNote || extras.brand?.supportNote,
        });
      }
      if (data.communityReviews) setCommunityReviews(data.communityReviews);
    });
    return () => {
      active = false;
    };
  }, []);

  // Review generator strictly respects per-product allowRandomReviews AND skips Accounts
  const triggerGeneratedReview = (targetId: string) => {
    if (!isAdmin) return;
    const eligible = products.filter(
      (p) => p.category !== 'accounts' && p.allowRandomReviews
    );
    if (!eligible.length) return;
    const chosen =
      targetId === 'all'
        ? eligible[Math.floor(Math.random() * eligible.length)]
        : eligible.find((p) => p.id === targetId) || eligible[0];

    const newRev = generateRandomReview(chosen.game, chosen.title);

    setProducts((prev) =>
      prev.map((p) =>
        p.id === chosen.id ? { ...p, reviews: [newRev, ...p.reviews] } : p
      )
    );
    setCommunityReviews((prev) => [newRev, ...prev]);
    setReviewSchedule((prev) => ({ ...prev, lastRunAt: Date.now() }));
    void dbInsertReview(newRev, chosen.id);
  };

  // Automatic scheduled review generator inside ADM (only active when signed in as admin)
  useEffect(() => {
    if (!reviewSchedule.enabled || !isAdmin) return;
    const intervalMs = reviewSchedule.intervalMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      triggerGeneratedReview(reviewSchedule.targetProductId);
    }, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    reviewSchedule.enabled,
    reviewSchedule.intervalMinutes,
    reviewSchedule.targetProductId,
    products,
    isAdmin,
  ]);

  const handleSelectCategory = (cat: CategoryKey, game?: string) => {
    setIsAdminOpen(false);
    navigateToProduct(null);
    setActiveCategory(cat);
    setActiveTab('products');
    setCategorySearch('');
    setSelectedGame(game ? game.toUpperCase() : 'All Games');
  };

  const handleSelectGame = (game: string) => {
    navigateToProduct(null);
    setSelectedGame(game);
  };

  // Auto-hide sold accounts from the storefront shelf (they stay visible inside Admin Studio)
  const soldAccountIds = useMemo(() => {
    const ids = new Set<string>();
    const combined = [...myOrders, ...adminOrders];
    for (const order of combined) {
      if (order.status !== 'paid' && order.status !== 'delivered') continue;
      for (const item of order.items) {
        if (item.categorySnapshot === 'accounts' && item.productId) {
          ids.add(item.productId);
        }
      }
    }
    return ids;
  }, [myOrders, adminOrders]);

  const availableProducts = useMemo(
    () =>
      products.filter(
        (p) => !(p.category === 'accounts' && (Boolean(p.isSold) || soldAccountIds.has(p.id)))
      ),
    [products, soldAccountIds]
  );

  const availableGamesByCategory = useMemo(() => {
    const map: Record<Exclude<CategoryKey, 'home'>, string[]> = {
      accounts: [],
      items: [],
      topups: [],
      coins: [],
      giftcards: [],
    };
    for (const p of availableProducts) {
      if (!map[p.category].includes(p.game)) {
        map[p.category].push(p.game);
      }
    }
    return map;
  }, [availableProducts]);

  const dropdownGames = useMemo(() => {
    const base =
      activeCategory === 'home'
        ? games
        : Array.from(new Set([...availableGamesByCategory[activeCategory], ...games]));
    return ['All Games', ...Array.from(new Set(base))];
  }, [activeCategory, games, availableGamesByCategory]);

  const eligibleReviewProducts = useMemo(
    () => products.filter((p) => p.category !== 'accounts'),
    [products]
  );

  // STRICTLY admin-configured spotlight for current view (Home, Category, or Game).
  const activeSpotlightProduct = useMemo(() => {
    if (selectedGame !== 'All Games') {
      const gameBest =
        availableProducts.find(
          (p) =>
            p.isGameSpotlight &&
            p.game.toUpperCase() === selectedGame.toUpperCase() &&
            (activeCategory === 'home' || p.category === activeCategory)
        ) ||
        availableProducts.find(
          (p) =>
            p.game.toUpperCase() === selectedGame.toUpperCase() &&
            (activeCategory === 'home' || p.category === activeCategory)
        ) ||
        availableProducts.find(
          (p) => p.isGameSpotlight && p.game.toUpperCase() === selectedGame.toUpperCase()
        ) ||
        availableProducts.find((p) => p.game.toUpperCase() === selectedGame.toUpperCase());
      if (gameBest) return gameBest;
    }

    if (activeCategory !== 'home') {
      const catBest =
        availableProducts.find((p) => p.category === activeCategory && p.isGameSpotlight) ||
        availableProducts.find((p) => p.category === activeCategory);
      if (catBest) return catBest;
    }

    return (
      availableProducts.find((p) => p.isHomeSpotlight) ||
      availableProducts[0] ||
      INITIAL_FEATURED_HIGHLIGHT
    );
  }, [availableProducts, activeCategory, selectedGame]);

  // Filtered products ALWAYS keep the active featured/spotlight product pinned FIRST!
  const filteredProducts = useMemo(() => {
    const list = availableProducts.filter((p) => {
      const catOk = activeCategory === 'home' || p.category === activeCategory;
      const gameOk =
        selectedGame === 'All Games' ||
        p.game.toUpperCase() === selectedGame.toUpperCase();
      const searchOk =
        !categorySearch.trim() ||
        fuzzyMatches(categorySearch, `${p.game} ${p.title} ${p.categoryTag}`);
      return catOk && gameOk && searchOk;
    });

    return [...list].sort((a, b) => {
      const aIsSpot = a.id === activeSpotlightProduct.id;
      const bIsSpot = b.id === activeSpotlightProduct.id;
      if (aIsSpot && !bIsSpot) return -1;
      if (bIsSpot && !aIsSpot) return 1;

      if (sortBy === 'lowest') return a.price - b.price;
      if (sortBy === 'highest') return b.price - a.price;
      if (sortBy === 'popular') return b.likes - a.likes;
      return b.id.localeCompare(a.id);
    });
  }, [availableProducts, activeCategory, selectedGame, categorySearch, sortBy, activeSpotlightProduct.id]);

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddProductReview = (
    productId: string,
    review: Omit<ProductReview, 'id' | 'createdAt'>
  ) => {
    if (!isAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    const target = products.find((p) => p.id === productId);
    if (!target || target.category === 'accounts') return;
    const created: ProductReview = {
      ...review,
      id: `rev-${Date.now()}`,
      createdAt: 'Agora mesmo',
    };
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, reviews: [created, ...p.reviews] } : p
      )
    );
    const fullReview = { ...created, game: target.game, itemTitle: target.title };
    setCommunityReviews((prev) => [fullReview, ...prev]);
    void dbInsertReview(fullReview, productId);
  };

  const handleToggleProductRandomReviews = async (
    productId: string
  ): Promise<{ error: string | null }> => {
    const target = products.find((p) => p.id === productId);
    if (!target || target.category === 'accounts') return { error: null };
    const nextVal = !target.allowRandomReviews;
    const res = await dbToggleRandomReviews(productId, nextVal);
    if (res.error) return res;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, allowRandomReviews: nextVal } : p
      )
    );
    return { error: null };
  };

  const handleSaveProduct = async (
    saved: MarketplaceProduct,
    credentials?: Omit<AccountCredentialsRecord, 'productId'>
  ): Promise<{ error: string | null }> => {
    const saveRes = await dbUpsertProduct(saved);
    if (saveRes.error) return saveRes;

    // Persist cleared spotlight flags on other listings in Supabase
    const clearedSpotlights: MarketplaceProduct[] = [];
    for (const p of products) {
      if (p.id === saved.id) continue;
      let changed = false;
      const updated = { ...p };
      if (saved.isHomeSpotlight && p.isHomeSpotlight) {
        updated.isHomeSpotlight = false;
        changed = true;
      }
      if (
        saved.isGameSpotlight &&
        p.isGameSpotlight &&
        p.category === saved.category &&
        p.game.toUpperCase() === saved.game.toUpperCase()
      ) {
        updated.isGameSpotlight = false;
        changed = true;
      }
      if (changed) clearedSpotlights.push(updated);
    }

    if (clearedSpotlights.length > 0) {
      await Promise.all(clearedSpotlights.map((item) => dbUpsertProduct(item)));
    }

    if (saved.category === 'accounts' && credentials) {
      const credRes = await upsertAccountCredentialsAdmin({
        productId: saved.id,
        ...credentials,
      });
      if (credRes.error) return credRes;
    }

    const extras = loadUiExtras();
    saveUiExtras({
      ...extras,
      products: {
        ...(extras.products || {}),
        [saved.id]: {
          whatsappUrl: saved.whatsappUrl,
          telegramUrl: saved.telegramUrl,
          warrantyLabel: saved.warrantyLabel,
          importantNote: saved.importantNote,
          isSold: saved.isSold,
        },
      },
    });

    setProducts((prev) => {
      let next = prev.map((p) => {
        if (saved.isHomeSpotlight && p.id !== saved.id) {
          return { ...p, isHomeSpotlight: false };
        }
        if (
          saved.isGameSpotlight &&
          p.id !== saved.id &&
          p.category === saved.category &&
          p.game.toUpperCase() === saved.game.toUpperCase()
        ) {
          return { ...p, isGameSpotlight: false };
        }
        return p;
      });
      const exists = next.some((p) => p.id === saved.id);
      if (exists) {
        next = next.map((p) => (p.id === saved.id ? saved : p));
      } else {
        next = [saved, ...next];
      }
      return next;
    });

    return { error: null };
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setProfileOpen(false);
    setIsAdminOpen(false);
  };

  const handleUpdateProfile = async (next: {
    displayName?: string;
    avatarUrl?: string | null;
  }): Promise<{ error: string | null }> => {
    if (!authUserId) return { error: 'Inicie sessão para editar o perfil.' };
    const res = await updateMyProfile(authUserId, next);
    if (res.error) return res;
    setUserProfile((prev) => ({
      ...prev,
      name: next.displayName ?? prev.name,
      avatarUrl: next.avatarUrl !== undefined ? next.avatarUrl : prev.avatarUrl,
    }));
    return { error: null };
  };

  const handleUploadAvatar = async (
    file: File
  ): Promise<{ url: string | null; error: string | null }> => {
    if (!authUserId) return { url: null, error: 'Inicie sessão para enviar a foto.' };
    return uploadStoreImage('avatars', file, authUserId);
  };

  const handleUploadAdminImage = async (
    bucket: StorageBucketName,
    file: File
  ): Promise<{ url: string | null; error: string | null }> => {
    if (!isAdmin) return { url: null, error: 'Acesso reservado a administradores.' };
    return uploadStoreImage(bucket, file);
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus
  ): Promise<{ error: string | null }> => {
    if (!isAdmin) return { error: 'Acesso reservado a administradores.' };
    const res = await updateOrderStatusAdmin(orderId, status);
    if (res.error) return res;
    setAdminOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
    setMyOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
    return { error: null };
  };

  const handleOpenProductPage = (product: MarketplaceProduct) => {
    setIsAdminOpen(false);
    navigateToProduct(product.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetAll = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(EXTRAS_STORAGE_KEY);
    setProducts(INITIAL_PRODUCTS);
    setBanners(INITIAL_BANNER_SLIDES);
    setGames(INITIAL_GAMES);
    setBrand(INITIAL_BRAND_SETTINGS);
    setCommunityReviews(INITIAL_COMMUNITY_REVIEWS);
    setFavoriteIds(new Set());
    setReviewSchedule(INITIAL_REVIEW_SCHEDULE);
    setActiveCategory('home');
    setSelectedGame('All Games');
    navigateToProduct(null, true);
  };

  const activeDetailProduct = useMemo(() => {
    if (!detailProductId) return null;
    const found = products.find((p) => p.id === detailProductId) || null;
    if (!found) return null;
    if (found.category === 'accounts' && soldAccountIds.has(found.id) && !found.isSold) {
      return { ...found, isSold: true };
    }
    return found;
  }, [detailProductId, products, soldAccountIds]);

  const postPurchaseProduct = useMemo(() => {
    if (!postPurchaseOrder) return null;
    const firstItem = postPurchaseOrder.items[0];
    if (!firstItem?.productId) return null;
    return products.find((p) => p.id === firstItem.productId) || null;
  }, [postPurchaseOrder, products]);

  const topGridProducts = useMemo(() => filteredProducts.slice(0, 6), [filteredProducts]);
  const overflowGridProducts = useMemo(() => filteredProducts.slice(6), [filteredProducts]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0e0a24] text-white">
      {/* Narrow Horizontal Top Navigation */}
      <TopNavigation
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
        language={language}
        onChangeLanguage={setLanguage}
        userProfile={userProfile}
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        userEmail={authUserEmail}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenProfile={() => {
          if (!isAuthenticated) {
            setAuthModalOpen(true);
            return;
          }
          setProfileOpen(true);
        }}
        onOpenAdmin={() => {
          if (!isAdmin) return;
          navigateToProduct(null);
          setIsAdminOpen((v) => !v);
          void refreshAdminOrders();
        }}
        onSignOut={() => void handleSignOut()}
        isAdminOpen={isAdminOpen && isAdmin}
        brand={brand}
        availableGamesByCategory={availableGamesByCategory}
        searchableProducts={availableProducts}
        searchQuery={categorySearch}
        onSearchChange={setCategorySearch}
        onSelectProduct={handleOpenProductPage}
      />

      {checkoutReturnOrderId && (
        <div className="w-full max-w-[1220px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-4">
          <div
            role="status"
            className={`rounded-[12px] border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
              returnedOrder?.status === 'paid' || returnedOrder?.status === 'delivered'
                ? 'bg-[#102d2a] border-[#28c79c]/60 text-[#d4fff2]'
                : returnedOrder?.status === 'cancelled' || returnedOrder?.status === 'refunded'
                  ? 'bg-[#361528] border-[#e84a7f]/60 text-[#ffd6e4]'
                  : 'bg-[#1f184a] border-[#f5a623]/60 text-[#f5ecd7]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {returnedOrder?.status === 'paid' || returnedOrder?.status === 'delivered' ? (
                <CheckCircle2 className="w-5 h-5 text-[#28c79c] shrink-0 mt-0.5" />
              ) : returnedOrder?.status === 'cancelled' || returnedOrder?.status === 'refunded' ? (
                <XCircle className="w-5 h-5 text-[#ff6f9e] shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-5 h-5 text-[#f5a623] shrink-0 mt-0.5" />
              )}
              <div className="text-[13px] leading-snug">
                {returnedOrder?.status === 'paid' || returnedOrder?.status === 'delivered' ? (
                  <p>
                    <strong className="font-bold">Pagamento confirmado!</strong> Pedido{' '}
                    <span className="font-semibold">{returnedOrder.orderNumber}</span> está pago e
                    em preparação.
                  </p>
                ) : returnedOrder?.status === 'cancelled' || returnedOrder?.status === 'refunded' ? (
                  <p>
                    <strong className="font-bold">Pagamento não concluído.</strong> O pedido{' '}
                    <span className="font-semibold">{returnedOrder.orderNumber}</span> está como{' '}
                    {returnedOrder.status}.
                  </p>
                ) : (
                  <p>
                    <strong className="font-bold">Pedido recebido!</strong>{' '}
                    {returnedOrder ? (
                      <>
                        O pedido <span className="font-semibold">{returnedOrder.orderNumber}</span>{' '}
                        está <strong>pendente</strong> enquanto aguardamos a confirmação segura do
                        pagamento.
                      </>
                    ) : isAuthenticated ? (
                      'Aguardando confirmação segura do pagamento pela Railbed.'
                    ) : (
                      'Inicie sessão para acompanhar o estado do seu pedido.'
                    )}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {returnedOrder &&
                (returnedOrder.status === 'paid' || returnedOrder.status === 'delivered') && (
                  <button
                    type="button"
                    onClick={() => setPostPurchaseOrder(returnedOrder)}
                    className="h-8 px-3 rounded-[8px] bg-[#1faf57] hover:bg-[#25c463] text-[12px] font-bold text-white flex items-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp / Telegram</span>
                  </button>
                )}
              {isAuthenticated && (!returnedOrder || returnedOrder.status === 'pending') && (
                <button
                  type="button"
                  onClick={() => void refreshMyOrdersNow()}
                  className="h-8 px-3 rounded-[8px] bg-white/10 hover:bg-white/20 text-[12px] font-semibold text-white transition-colors"
                >
                  Actualizar estado
                </button>
              )}
              <button
                type="button"
                onClick={dismissCheckoutReturn}
                aria-label="Fechar aviso do pedido"
                className="w-8 h-8 rounded-[8px] hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdminOpen && isAdmin ? (
        <main className="flex-1">
          <AdminPanel
            products={products}
            banners={banners}
            games={games}
            brand={brand}
            orders={adminOrders}
            ordersLoading={adminOrdersLoading}
            adminEmailActive={authUserEmail}
            communityReviews={communityReviews}
            reviewSchedule={reviewSchedule}
            onClose={() => setIsAdminOpen(false)}
            onSaveProduct={handleSaveProduct}
            onLoadAccountCredentials={fetchAccountCredentialsAdmin}
            onDeleteProduct={async (id) => {
              const res = await dbDeleteProduct(id);
              if (res.error) return res;
              setProducts((prev) => prev.filter((p) => p.id !== id));
              return { error: null };
            }}
            onSaveBanner={async (banner) => {
              const existingIndex = banners.findIndex((b) => b.id === banner.id);
              const sortOrder = existingIndex >= 0 ? existingIndex : banners.length;
              const res = await dbInsertBanner(banner, sortOrder);
              if (res.error) return res;
              const extras = loadUiExtras();
              saveUiExtras({
                ...extras,
                banners: {
                  ...(extras.banners || {}),
                  [banner.id]: {
                    slot: banner.slot,
                    targetCategories: banner.targetCategories,
                    targetGames: banner.targetGames,
                  },
                },
              });
              setBanners((prev) =>
                existingIndex >= 0
                  ? prev.map((b) => (b.id === banner.id ? banner : b))
                  : [...prev, banner]
              );
              return { error: null };
            }}
            onDeleteBanner={async (id) => {
              const res = await dbDeleteBanner(id);
              if (res.error) return res;
              const extras = loadUiExtras();
              if (extras.banners && id in extras.banners) {
                const nextBanners = { ...extras.banners };
                delete nextBanners[id];
                saveUiExtras({ ...extras, banners: nextBanners });
              }
              setBanners((prev) => prev.filter((b) => b.id !== id));
              return { error: null };
            }}
            onUpdateBrand={async (next) => {
              const updated = { ...brand, ...next };
              const res = await dbUpdateBrand(updated);
              if (res.error) return res;
              const extras = loadUiExtras();
              saveUiExtras({
                ...extras,
                brand: {
                  twitterUrl: updated.twitterUrl,
                  defaultWhatsappUrl: updated.defaultWhatsappUrl,
                  defaultTelegramUrl: updated.defaultTelegramUrl,
                  supportNote: updated.supportNote,
                },
              });
              setBrand(updated);
              return { error: null };
            }}
            onAddGame={async (g) => {
              const res = await dbAddGame(g);
              if (res.error) return res;
              setGames((prev) => (prev.includes(g) ? prev : [...prev, g]));
              return { error: null };
            }}
            onRemoveGame={async (g) => {
              const res = await dbRemoveGame(g);
              if (res.error) return res;
              setGames((prev) => prev.filter((item) => item !== g));
              return { error: null };
            }}
            onUpdateSchedule={(next) =>
              setReviewSchedule((prev) => ({ ...prev, ...next }))
            }
            onGenerateReviewNow={triggerGeneratedReview}
            onToggleProductRandomReviews={handleToggleProductRandomReviews}
            onDeleteCommunityReview={async (id) => {
              const res = await dbDeleteReview(id);
              if (res.error) return res;
              setCommunityReviews((prev) => prev.filter((r) => r.id !== id));
              return { error: null };
            }}
            onUploadImage={handleUploadAdminImage}
            onRefreshOrders={refreshAdminOrders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onResetAll={handleResetAll}
          />
        </main>
      ) : activeDetailProduct ? (
        <main className="flex-1">
          <ProductDetailPage
            product={activeDetailProduct}
            isFavorited={favoriteIds.has(activeDetailProduct.id)}
            isAuthenticated={isAuthenticated}
            onRequireAuth={(resumeCheckout) => {
              saveAuthReturnState(activeDetailProduct.id, Boolean(resumeCheckout));
              setAuthModalOpen(true);
            }}
            onBack={() => navigateToProduct(null)}
            onToggleFavorite={handleToggleFavorite}
            onAddReview={handleAddProductReview}
            currentUserName={userProfile.name}
            currentUserAvatar={userProfile.avatarUrl}
            storeSupportNote={brand.supportNote}
          />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-[1220px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-5 pb-10">
          {/* 3-Slot Hero Banner: Giant Rotating Main + 2 Static Aux Banners */}
          <HeroBanner
            slides={banners}
            activeCategory={activeCategory}
            selectedGame={selectedGame}
            onSlideAction={(cat) => {
              if (cat) handleSelectCategory(cat);
            }}
          />

          {/* Top Split: ~65.5% Left Grid (first 6 products) | ~34.5% Right Capped Spotlight Panel */}
          <div className="mt-10 sm:mt-12 grid grid-cols-1 lg:grid-cols-[minmax(0,65.5%)_minmax(0,34.5%)] gap-4 lg:gap-5 items-start">
            {/* LEFT COLUMN */}
            <div className="min-w-0 flex flex-col gap-3.5 order-2 lg:order-1">
              <FeaturedProductsHeader
                activeCategory={activeCategory}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                filtersSlot={
                  <ProductFilters
                    games={dropdownGames}
                    selectedGame={selectedGame}
                    onSelectGame={handleSelectGame}
                    sortBy={sortBy}
                    onChangeSort={setSortBy}
                  />
                }
              />

              {/* Quick game switcher + inline fuzzy search on category views */}
              <CategoryStrip
                activeCategory={activeCategory}
                games={
                  activeCategory === 'home'
                    ? games
                    : Array.from(
                        new Set([...availableGamesByCategory[activeCategory], ...games])
                      )
                }
                selectedGame={selectedGame}
                searchQuery={categorySearch}
                onSelectGame={handleSelectGame}
                onSearchChange={setCategorySearch}
              />

              {activeTab === 'products' ? (
                <ProductGrid
                  key={`top-${activeCategory}-${selectedGame}-${sortBy}-${categorySearch}`}
                  products={topGridProducts}
                  spotlightProductId={activeSpotlightProduct.id}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenDetails={handleOpenProductPage}
                  onResetFilters={() => {
                    setActiveCategory('home');
                    setSelectedGame('All Games');
                    setCategorySearch('');
                  }}
                />
              ) : (
                <SellerReviewsList
                  reviews={communityReviews}
                  eligibleProducts={eligibleReviewProducts}
                  onAddCommunityReview={(productId, rev) => {
                    handleAddProductReview(productId, rev);
                  }}
                  currentUserName={userProfile.name}
                  currentUserAvatar={userProfile.avatarUrl}
                />
              )}
            </div>

            {/* RIGHT COLUMN — Height-capped Spotlight Panel (products flow full-width underneath) */}
            <div className="w-full min-w-0 order-1 lg:order-2">
              <FeaturedProductPanel
                product={activeSpotlightProduct}
                isFavorited={favoriteIds.has(activeSpotlightProduct.id)}
                onToggleFavorite={handleToggleFavorite}
                onOpenDetails={handleOpenProductPage}
              />
            </div>
          </div>

          {/* Overflow products cover the full width underneath the capped Spotlight */}
          {activeTab === 'products' && overflowGridProducts.length > 0 && (
            <div className="mt-4">
              <ProductGrid
                key={`overflow-${activeCategory}-${selectedGame}-${sortBy}-${categorySearch}`}
                products={overflowGridProducts}
                spotlightProductId={activeSpotlightProduct.id}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
                onOpenDetails={handleOpenProductPage}
                onResetFilters={() => {
                  setActiveCategory('home');
                  setSelectedGame('All Games');
                  setCategorySearch('');
                }}
                columnsClassName="grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
              />
            </div>
          )}
        </main>
      )}

      {/* Quiet minimal footer */}
      <footer className="w-full border-t border-[#251c52] bg-[#0c0820]/80 mt-auto">
        <div className="max-w-[1220px] mx-auto px-4 lg:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#8d84c0]">
          <p>{brand.siteName} Marketplace</p>
          <p className="text-[#7870ab]">Contas · Itens · Recargas · Moedas</p>
        </div>
      </footer>

      {/* Auth Modal (Email + Confirmation + Google OAuth) */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      {/* Post-Purchase WhatsApp & Telegram Delivery Modal */}
      <PostPurchaseModal
        isOpen={Boolean(postPurchaseOrder)}
        order={postPurchaseOrder}
        product={postPurchaseProduct}
        fallbackWhatsappUrl={brand.defaultWhatsappUrl}
        fallbackTelegramUrl={brand.defaultTelegramUrl}
        onClose={() => setPostPurchaseOrder(null)}
      />

      {/* Editable profile modal with Meus Pedidos, Storage Avatar Upload & Admin-only ADM link */}
      <ProfileModal
        isOpen={profileOpen && isAuthenticated}
        profile={userProfile}
        userEmail={authUserEmail}
        isAdmin={isAdmin}
        orders={myOrders}
        favoriteCount={favoriteIds.size}
        onClose={() => setProfileOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onUploadAvatar={handleUploadAvatar}
        onOpenAdmin={() => {
          if (!isAdmin) return;
          navigateToProduct(null);
          setIsAdminOpen(true);
          void refreshAdminOrders();
        }}
        onOpenDeliveryLinks={(order) => setPostPurchaseOrder(order)}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}

