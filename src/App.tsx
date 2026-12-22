import { useEffect, useMemo, useState } from 'react';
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
import { isSupabaseConfigured } from './lib/supabaseClient';
import {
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
  fetchSupabaseStoreData,
} from './lib/supabaseService';
import type {
  BannerSlide,
  BrandSettings,
  CategoryKey,
  DemoUserProfile,
  MarketplaceProduct,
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
        userProfile: parsed.userProfile
          ? { ...INITIAL_USER_PROFILE, ...parsed.userProfile }
          : INITIAL_USER_PROFILE,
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
  const [userProfile, setUserProfile] = useState<DemoUserProfile>(initial.userProfile);
  const [communityReviews, setCommunityReviews] = useState(initial.communityReviews);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(
    () => new Set(initial.favoriteIds)
  );
  const [reviewSchedule, setReviewSchedule] = useState<ReviewScheduleSettings>(
    initial.reviewSchedule
  );

  // Clicking any listing opens its dedicated sales page (never mutates spotlight!)
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const [confirmedPaymentIds, setConfirmedPaymentIds] = useState<Set<string>>(() => new Set());
  const [profileOpen, setProfileOpen] = useState(false);

  // Detect return from Railbed hosted checkout (?payment=pay_...&product=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment')?.trim() || '';
    const product = params.get('product')?.trim() || '';
    if (payment && /^pay_[a-zA-Z0-9_-]{6,80}$/.test(payment)) {
      setPendingPaymentId(payment);
      if (product) setDetailProductId(product);
    }
  }, []);

  // Persist changes locally so ADM edits survive page refresh
  useEffect(() => {
    try {
      const payload: PersistedStoreState = {
        products,
        banners,
        games,
        brand,
        userProfile,
        communityReviews,
        favoriteIds: Array.from(favoriteIds),
        reviewSchedule,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [
    products,
    banners,
    games,
    brand,
    userProfile,
    communityReviews,
    favoriteIds,
    reviewSchedule,
  ]);

  // Hydrate live catalog from the user's Supabase project when env vars are present
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    fetchSupabaseStoreData().then((data) => {
      if (!active) return;
      if (data.products) setProducts(normalizeProducts(data.products));
      if (data.banners) setBanners(data.banners);
      if (data.games) setGames(data.games);
      if (data.brand) setBrand(data.brand);
      if (data.communityReviews) setCommunityReviews(data.communityReviews);
    });
    return () => {
      active = false;
    };
  }, []);

  // Review generator strictly respects per-product allowRandomReviews AND skips Accounts
  const triggerGeneratedReview = (targetId: string) => {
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

  // Automatic scheduled review generator inside ADM
  useEffect(() => {
    if (!reviewSchedule.enabled) return;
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
  ]);

  const handleSelectCategory = (cat: CategoryKey, game?: string) => {
    setIsAdminOpen(false);
    setDetailProductId(null);
    setActiveCategory(cat);
    setActiveTab('products');
    setCategorySearch('');
    setSelectedGame(game ? game.toUpperCase() : 'All Games');
  };

  const handleSelectGame = (game: string) => {
    setDetailProductId(null);
    setSelectedGame(game);
  };

  const availableGamesByCategory = useMemo(() => {
    const map: Record<Exclude<CategoryKey, 'home'>, string[]> = {
      accounts: [],
      items: [],
      topups: [],
      coins: [],
      giftcards: [],
    };
    for (const p of products) {
      if (!map[p.category].includes(p.game)) {
        map[p.category].push(p.game);
      }
    }
    return map;
  }, [products]);

  const dropdownGames = useMemo(() => {
    const base =
      activeCategory === 'home'
        ? games
        : Array.from(new Set([...availableGamesByCategory[activeCategory], ...games]));
    return ['All Games', ...Array.from(new Set(base))];
  }, [activeCategory, games, availableGamesByCategory]);

  // STRICTLY admin-configured spotlight for current view (Home, Category, or Game).
  // Clicking a card NEVER changes this panel!
  const activeSpotlightProduct = useMemo(() => {
    if (selectedGame !== 'All Games') {
      const gameBest =
        products.find(
          (p) =>
            p.isGameSpotlight &&
            p.game.toUpperCase() === selectedGame.toUpperCase() &&
            (activeCategory === 'home' || p.category === activeCategory)
        ) ||
        products.find(
          (p) =>
            p.game.toUpperCase() === selectedGame.toUpperCase() &&
            (activeCategory === 'home' || p.category === activeCategory)
        ) ||
        products.find(
          (p) => p.isGameSpotlight && p.game.toUpperCase() === selectedGame.toUpperCase()
        ) ||
        products.find((p) => p.game.toUpperCase() === selectedGame.toUpperCase());
      if (gameBest) return gameBest;
    }

    if (activeCategory !== 'home') {
      const catBest =
        products.find((p) => p.category === activeCategory && p.isGameSpotlight) ||
        products.find((p) => p.category === activeCategory);
      if (catBest) return catBest;
    }

    return (
      products.find((p) => p.isHomeSpotlight) ||
      products[0] ||
      INITIAL_FEATURED_HIGHLIGHT
    );
  }, [products, activeCategory, selectedGame]);

  // Filtered products ALWAYS keep the active featured/spotlight product pinned FIRST!
  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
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
  }, [products, activeCategory, selectedGame, categorySearch, sortBy, activeSpotlightProduct.id]);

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
    const target = products.find((p) => p.id === productId);
    if (!target || target.category === 'accounts') return;
    const created: ProductReview = {
      ...review,
      id: `rev-${Date.now()}`,
      createdAt: 'Just now',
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

  const handleToggleProductRandomReviews = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target || target.category === 'accounts') return;
    const nextVal = !target.allowRandomReviews;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, allowRandomReviews: nextVal } : p
      )
    );
    void dbToggleRandomReviews(productId, nextVal);
  };

  const handlePaymentConfirmed = (product: MarketplaceProduct, paymentId: string) => {
    if (confirmedPaymentIds.has(paymentId)) return;
    setConfirmedPaymentIds((prev) => {
      const next = new Set(prev);
      next.add(paymentId);
      return next;
    });
    setUserProfile((prev) => {
      const gainXp = 120;
      let nextXp = prev.xpCurrent + gainXp;
      let nextLevel = prev.level;
      let nextThreshold = prev.xpNext;
      while (nextXp >= nextThreshold) {
        nextXp -= nextThreshold;
        nextLevel += 1;
        nextThreshold = Math.round(nextThreshold * 1.15);
      }
      return {
        ...prev,
        level: nextLevel,
        xpCurrent: nextXp,
        xpNext: nextThreshold,
        purchases: product.category === 'topups' ? prev.purchases : prev.purchases + 1,
        topups: product.category === 'topups' ? prev.topups + 1 : prev.topups,
      };
    });
  };

  const handleSaveProduct = (saved: MarketplaceProduct) => {
    setProducts((prev) => {
      let next = prev.map((p) => {
        if (saved.isHomeSpotlight && p.id !== saved.id) {
          return { ...p, isHomeSpotlight: false };
        }
        // Keep a single Game Best spotlight per category + game pair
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
    void dbUpsertProduct(saved);
  };

  const handleOpenProductPage = (product: MarketplaceProduct) => {
    setIsAdminOpen(false);
    setDetailProductId(product.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetAll = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setProducts(INITIAL_PRODUCTS);
    setBanners(INITIAL_BANNER_SLIDES);
    setGames(INITIAL_GAMES);
    setBrand(INITIAL_BRAND_SETTINGS);
    setUserProfile(INITIAL_USER_PROFILE);
    setCommunityReviews(INITIAL_COMMUNITY_REVIEWS);
    setFavoriteIds(new Set());
    setReviewSchedule(INITIAL_REVIEW_SCHEDULE);
    setActiveCategory('home');
    setSelectedGame('All Games');
    setDetailProductId(null);
  };

  const activeDetailProduct = useMemo(() => {
    if (!detailProductId) return null;
    return products.find((p) => p.id === detailProductId) || null;
  }, [detailProductId, products]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0e0a24] text-white">
      {/* Narrow Horizontal Top Navigation */}
      <TopNavigation
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
        language={language}
        onChangeLanguage={setLanguage}
        userProfile={userProfile}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenAdmin={() => {
          setDetailProductId(null);
          setIsAdminOpen((v) => !v);
        }}
        isAdminOpen={isAdminOpen}
        brand={brand}
        availableGamesByCategory={availableGamesByCategory}
      />

      {isAdminOpen ? (
        <main className="flex-1">
          <AdminPanel
            products={products}
            banners={banners}
            games={games}
            brand={brand}
            communityReviews={communityReviews}
            reviewSchedule={reviewSchedule}
            onClose={() => setIsAdminOpen(false)}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={(id) => {
              setProducts((prev) => prev.filter((p) => p.id !== id));
              void dbDeleteProduct(id);
            }}
            onSaveBanner={(banner) => {
              setBanners((prev) => [...prev, banner]);
              void dbInsertBanner(banner, banners.length);
            }}
            onDeleteBanner={(id) => {
              setBanners((prev) => prev.filter((b) => b.id !== id));
              void dbDeleteBanner(id);
            }}
            onUpdateBrand={(next) => {
              setBrand((prev) => {
                const updated = { ...prev, ...next };
                void dbUpdateBrand(updated);
                return updated;
              });
            }}
            onAddGame={(g) => {
              setGames((prev) => (prev.includes(g) ? prev : [...prev, g]));
              void dbAddGame(g);
            }}
            onRemoveGame={(g) => {
              setGames((prev) => prev.filter((item) => item !== g));
              void dbRemoveGame(g);
            }}
            onUpdateSchedule={(next) =>
              setReviewSchedule((prev) => ({ ...prev, ...next }))
            }
            onGenerateReviewNow={triggerGeneratedReview}
            onToggleProductRandomReviews={handleToggleProductRandomReviews}
            onDeleteCommunityReview={(id) => {
              setCommunityReviews((prev) => prev.filter((r) => r.id !== id));
              void dbDeleteReview(id);
            }}
            onResetAll={handleResetAll}
          />
        </main>
      ) : activeDetailProduct ? (
        <main className="flex-1">
          <ProductDetailPage
            product={activeDetailProduct}
            isFavorited={favoriteIds.has(activeDetailProduct.id)}
            onBack={() => {
              setDetailProductId(null);
              setPendingPaymentId(null);
            }}
            onToggleFavorite={handleToggleFavorite}
            onAddReview={handleAddProductReview}
            onPaymentConfirmed={handlePaymentConfirmed}
            initialPaymentId={pendingPaymentId}
            currentUserName={userProfile.name}
            currentUserAvatar={userProfile.avatarUrl}
          />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-[1220px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-5 pb-10">
          {/* Horizontal Hero Banner Carousel */}
          <HeroBanner
            slides={banners}
            onSlideAction={(cat) => {
              if (cat) handleSelectCategory(cat);
            }}
          />

          {/* Mandatory Two-Column Split: ~65.5% Left Grid | ~34.5% Right Spotlight Panel.
              On mobile/tablet (< lg), spotlight appears FIRST so featured product is always at the top when scrolling. */}
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,65.5%)_minmax(0,34.5%)] gap-4 lg:gap-5 items-start">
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
                  key={`${activeCategory}-${selectedGame}-${sortBy}-${categorySearch}`}
                  products={filteredProducts}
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
                  games={games}
                  onAddCommunityReview={(rev) => {
                    const created = {
                      ...rev,
                      id: `crev-${Date.now()}`,
                      createdAt: 'Just now',
                    };
                    setCommunityReviews((prev) => [created, ...prev]);
                    void dbInsertReview(created, null);
                  }}
                  currentUserName={userProfile.name}
                  currentUserAvatar={userProfile.avatarUrl}
                />
              )}
            </div>

            {/* RIGHT COLUMN — Tall Vertical Featured Spotlight Panel (always first when stacked on mobile/tablet) */}
            <div className="w-full min-w-0 order-1 lg:order-2 lg:sticky lg:top-[70px]">
              <FeaturedProductPanel
                product={activeSpotlightProduct}
                isFavorited={favoriteIds.has(activeSpotlightProduct.id)}
                onToggleFavorite={handleToggleFavorite}
                onOpenDetails={handleOpenProductPage}
              />
            </div>
          </div>
        </main>
      )}

      {/* Quiet minimal footer */}
      <footer className="w-full border-t border-[#251c52] bg-[#0c0820]/80 mt-auto">
        <div className="max-w-[1220px] mx-auto px-4 lg:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#8d84c0]">
          <p>{brand.siteName} Marketplace</p>
          <p className="text-[#7870ab]">
            Accounts · In-Game Items · Top-ups · Game Coins · Gift Cards
          </p>
        </div>
      </footer>

      {/* Editable profile modal with level progress & ADM Studio link */}
      <ProfileModal
        isOpen={profileOpen}
        profile={userProfile}
        favoriteCount={favoriteIds.size}
        onClose={() => setProfileOpen(false)}
        onUpdateProfile={(next) => setUserProfile((prev) => ({ ...prev, ...next }))}
        onOpenAdmin={() => {
          setDetailProductId(null);
          setIsAdminOpen(true);
        }}
      />
    </div>
  );
}
