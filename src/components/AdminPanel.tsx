import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Clock,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  MessageSquarePlus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ADMIN_EMAILS,
  type AccountCredentialsRecord,
  type BannerSlide,
  type BrandSettings,
  type CategoryKey,
  type FeatureBarTone,
  type HighlightFeature,
  type MarketplaceOrder,
  type MarketplaceProduct,
  type OrderStatus,
  type ProductReview,
  type ReviewScheduleSettings,
} from '../types/marketplace';
import type { StorageBucketName } from '../lib/supabaseService';
import { ASSETS, CATEGORY_TAG_MAP } from '../data/demoData';

interface AdminPanelProps {
  products: MarketplaceProduct[];
  banners: BannerSlide[];
  games: string[];
  brand: BrandSettings;
  orders: MarketplaceOrder[];
  ordersLoading: boolean;
  adminEmailActive: string | null;
  communityReviews: (ProductReview & { game: string; itemTitle: string })[];
  reviewSchedule: ReviewScheduleSettings;
  onClose: () => void;
  onSaveProduct: (
    product: MarketplaceProduct,
    credentials?: Omit<AccountCredentialsRecord, 'productId'>
  ) => Promise<{ error: string | null }>;
  onLoadAccountCredentials: (
    productId: string
  ) => Promise<{ data: AccountCredentialsRecord | null; error: string | null }>;
  onDeleteProduct: (id: string) => Promise<{ error: string | null }>;
  onSaveBanner: (banner: BannerSlide) => Promise<{ error: string | null }>;
  onDeleteBanner: (id: string) => Promise<{ error: string | null }>;
  onUpdateBrand: (next: Partial<BrandSettings>) => Promise<{ error: string | null }>;
  onAddGame: (game: string) => Promise<{ error: string | null }>;
  onRemoveGame: (game: string) => Promise<{ error: string | null }>;
  onUpdateSchedule: (next: Partial<ReviewScheduleSettings>) => void;
  onGenerateReviewNow: (targetProductId: string) => void;
  onToggleProductRandomReviews: (productId: string) => Promise<{ error: string | null }>;
  onDeleteCommunityReview: (id: string) => Promise<{ error: string | null }>;
  onUploadImage: (
    bucket: StorageBucketName,
    file: File
  ) => Promise<{ url: string | null; error: string | null }>;
  onRefreshOrders: () => Promise<void>;
  onUpdateOrderStatus: (
    orderId: string,
    status: OrderStatus
  ) => Promise<{ error: string | null }>;
  onResetAll: () => void;
}

type AdminTab = 'listings' | 'orders' | 'banners' | 'brand' | 'reviews' | 'games';

const EMPTY_BARS: HighlightFeature[] = [
  { label: 'V-Bucks', value: '5,000', tone: 'gold' },
  { label: 'Battle Pass', value: 'Max Tier', tone: 'silver' },
  { label: 'Total Skins', value: '85', tone: 'violet' },
  { label: 'Level', value: '420', tone: 'teal' },
];

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'pending', label: 'Pendente' },
  { value: 'processing', label: 'Em processamento' },
  { value: 'paid', label: 'Pago' },
  { value: 'delivered', label: 'Entregue' },
  { value: 'cancelled', label: 'Cancelado' },
  { value: 'refunded', label: 'Reembolsado' },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  products,
  banners,
  games,
  brand,
  orders,
  ordersLoading,
  adminEmailActive,
  communityReviews,
  reviewSchedule,
  onClose,
  onSaveProduct,
  onLoadAccountCredentials,
  onDeleteProduct,
  onSaveBanner,
  onDeleteBanner,
  onUpdateBrand,
  onAddGame,
  onRemoveGame,
  onUpdateSchedule,
  onGenerateReviewNow,
  onToggleProductRandomReviews,
  onDeleteCommunityReview,
  onUploadImage,
  onRefreshOrders,
  onUpdateOrderStatus,
  onResetAll,
}) => {
  const [tab, setTab] = useState<AdminTab>('listings');

  // Listing editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<Exclude<CategoryKey, 'home'>>('accounts');
  const [game, setGame] = useState<string>(games[0] || 'FORTNITE');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('120');
  const [currency, setCurrency] = useState('$');
  const [imageUrl, setImageUrl] = useState(ASSETS.featuredFox);
  const [sellerName, setSellerName] = useState('Premium Seller');
  const [approved, setApproved] = useState(true);
  const [isGameSpotlight, setIsGameSpotlight] = useState(true);
  const [isHomeSpotlight, setIsHomeSpotlight] = useState(false);
  const [allowRandomReviews, setAllowRandomReviews] = useState(false);
  const [likes, setLikes] = useState('1200');
  const [responseTime, setResponseTime] = useState('15 Min');
  const [description, setDescription] = useState('');
  const [bars, setBars] = useState<HighlightFeature[]>(EMPTY_BARS);

  // Private credentials (NEVER stored in products table; saved in account_credentials)
  const [credLogin, setCredLogin] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credRecovery, setCredRecovery] = useState('');
  const [credNotes, setCredNotes] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [loadingCreds, setLoadingCreds] = useState(false);

  // Banner editor state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [bannerCategory, setBannerCategory] = useState<CategoryKey>('accounts');

  // Game catalog input
  const [newGameInput, setNewGameInput] = useState('');

  // Upload & save status
  const [uploadingField, setUploadingField] = useState<'product' | 'banner' | 'logo' | null>(null);
  const [savingListing, setSavingListing] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setErrorNotice(null);
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const flashError = (msg: string) => {
    setSavedNotice(null);
    setErrorNotice(msg);
    window.setTimeout(() => setErrorNotice(null), 4500);
  };

  const resetCredentialsForm = () => {
    setCredLogin('');
    setCredPassword('');
    setCredRecovery('');
    setCredNotes('');
    setShowCredPassword(false);
  };

  const resetProductForm = () => {
    setEditingId(null);
    setCategory('accounts');
    setGame(games[0] || 'FORTNITE');
    setTitle('');
    setPrice('120');
    setCurrency('$');
    setImageUrl(ASSETS.featuredFox);
    setSellerName('Premium Seller');
    setApproved(true);
    setIsGameSpotlight(true);
    setIsHomeSpotlight(false);
    setAllowRandomReviews(false);
    setLikes('1200');
    setResponseTime('15 Min');
    setDescription('');
    setBars([...EMPTY_BARS]);
    resetCredentialsForm();
  };

  const loadProductForEdit = async (p: MarketplaceProduct) => {
    setEditingId(p.id);
    setCategory(p.category);
    setGame(p.game);
    setTitle(p.title);
    setPrice(String(p.price));
    setCurrency(p.currency);
    setImageUrl(p.imageUrl);
    setSellerName(p.sellerName);
    setApproved(p.approved);
    setIsGameSpotlight(Boolean(p.isGameSpotlight));
    setIsHomeSpotlight(Boolean(p.isHomeSpotlight));
    setAllowRandomReviews(p.category !== 'accounts' && Boolean(p.allowRandomReviews));
    setLikes(String(p.likes));
    setResponseTime(p.responseTime);
    setDescription(p.description);
    setBars(p.featuredBarItems.length ? [...p.featuredBarItems] : [...EMPTY_BARS]);
    resetCredentialsForm();
    setTab('listings');

    if (p.category === 'accounts') {
      setLoadingCreds(true);
      try {
        const res = await onLoadAccountCredentials(p.id);
        if (res.error) {
          flashError(`Não foi possível carregar dados privados: ${res.error}`);
        } else if (res.data) {
          setCredLogin(res.data.loginIdentifier);
          setCredPassword(res.data.secretPassword);
          setCredRecovery(res.data.recoveryInfo);
          setCredNotes(res.data.extraNotes);
        }
      } finally {
        setLoadingCreds(false);
      }
    }
  };

  const handleStorageUpload = async (
    bucket: StorageBucketName,
    field: 'product' | 'banner' | 'logo',
    file: File,
    onUrl: (url: string) => void
  ) => {
    setUploadingField(field);
    try {
      const { url, error } = await onUploadImage(bucket, file);
      if (error || !url) {
        flashError(error || 'Falha ao enviar imagem para o Storage.');
        return;
      }
      onUrl(url);
      flashNotice('Imagem carregada no Supabase Storage!');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const cleanGame = game.trim().toUpperCase() || 'FORTNITE';
    const isAccount = category === 'accounts';
    const validBars = bars.filter((b) => b.label.trim() && b.value.trim());

    const existing = editingId ? products.find((p) => p.id === editingId) : undefined;

    const nextProduct: MarketplaceProduct = {
      id: editingId || `prod-${Date.now()}`,
      category,
      categoryTag: CATEGORY_TAG_MAP[category],
      game: cleanGame,
      title: trimmedTitle,
      price: Math.max(0, Number(price) || 0),
      currency: currency.trim() || '$',
      imageUrl: imageUrl.trim() || ASSETS.featuredFox,
      imagePosition: existing?.imagePosition || 'center 25%',
      sellerName: sellerName.trim() || 'Premium Seller',
      approved,
      // Strict marketplace rule: Accounts NEVER show star ratings or random comments
      showRating: !isAccount,
      allowRandomReviews: isAccount ? false : allowRandomReviews,
      rating: isAccount ? 0 : existing?.rating || 5,
      likes: Math.max(0, Number(likes) || 0),
      summaryLine: validBars.slice(0, 3).map((b) => `${b.value} ${b.label}`).join(' · '),
      responseTime: responseTime.trim() || '15 Min',
      description:
        description.trim() ||
        'Verified OGGAMES listing with fast delivery and manual approval.',
      featuredBarItems: validBars.length ? validBars : EMPTY_BARS,
      reviews: isAccount ? [] : existing?.reviews || [],
      activeNow: true,
      isGameSpotlight,
      isHomeSpotlight,
      isDemo: false,
    };

    const credentialsPayload =
      isAccount &&
      (credLogin.trim() || credPassword || credRecovery.trim() || credNotes.trim())
        ? {
            loginIdentifier: credLogin.trim(),
            secretPassword: credPassword,
            recoveryInfo: credRecovery.trim(),
            extraNotes: credNotes.trim(),
          }
        : undefined;

    setSavingListing(true);
    try {
      const res = await onSaveProduct(nextProduct, credentialsPayload);
      if (res.error) {
        flashError(`Erro ao guardar anúncio: ${res.error}`);
        return;
      }
      if (!games.includes(cleanGame)) {
        await onAddGame(cleanGame);
      }
      flashNotice(editingId ? 'Anúncio actualizado no Supabase!' : 'Novo anúncio publicado!');
      resetProductForm();
    } finally {
      setSavingListing(false);
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerUrl.trim()) return;
    setSavingBanner(true);
    try {
      const res = await onSaveBanner({
        id: `banner-${Date.now()}`,
        title: bannerTitle.trim() || 'Promotional Banner',
        subtitle: bannerSubtitle.trim() || 'OGGAMES Marketplace',
        imageUrl: bannerUrl.trim(),
        imagePosition: 'center',
        overlayGradient:
          'linear-gradient(90deg, rgba(16,10,40,0.45) 0%, rgba(16,10,40,0) 35%, rgba(16,10,40,0) 65%, rgba(16,10,40,0.45) 100%)',
        targetCategory: bannerCategory,
      });
      if (res.error) {
        flashError(`Erro ao guardar banner: ${res.error}`);
        return;
      }
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerUrl('');
      flashNotice('Banner adicionado ao carrossel!');
    } finally {
      setSavingBanner(false);
    }
  };

  const eligibleForReviews = products.filter((p) => p.category !== 'accounts');

  return (
    <div className="w-full max-w-[1220px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-5 pb-12 animate-reconstruct">
      {/* Top ADM header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#342675]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-[9px] bg-[#241b54] hover:bg-[#332775] border border-[#5239c4] text-[12.5px] font-semibold text-white flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Store</span>
          </button>
          <div>
            <h1 className="text-[20px] font-bold text-white flex items-center gap-2 leading-tight">
              <Shield className="w-5 h-5 text-[#f5a623]" />
              <span>
                OGGAMES <span className="text-[#f5a623]">ADM Studio</span>
              </span>
            </h1>
            <p className="text-[11.5px] text-[#a59cd2]">
              Acesso protegido por RLS · Sessão admin: {adminEmailActive || brand.adminEmail}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-full bg-[#28c79c]/20 border border-[#28c79c] text-[#5ce8c0] text-[12px] font-semibold animate-reconstruct">
              {savedNotice}
            </span>
          )}
          {errorNotice && (
            <span className="px-3 py-1.5 rounded-full bg-red-500/20 border border-red-400/60 text-red-100 text-[12px] font-semibold flex items-center gap-1.5 animate-reconstruct">
              <AlertCircle className="w-3.5 h-3.5" />
              {errorNotice}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onResetAll();
              flashNotice('Visual local restaurado.');
            }}
            className="h-9 px-3.5 rounded-[9px] bg-[#2a1936] hover:bg-[#3d214f] border border-[#8e427e] text-[12px] font-semibold text-[#ffd1ec] flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar mb-5">
        {(
          [
            { key: 'listings', label: `Listings (${products.length})` },
            { key: 'orders', label: `Pedidos (${orders.length})` },
            { key: 'banners', label: `Hero Banners (${banners.length})` },
            { key: 'brand', label: 'Brand & Logo' },
            { key: 'reviews', label: 'Reviews & Auto-Schedule' },
            { key: 'games', label: `Games (${games.length})` },
          ] as { key: AdminTab; label: string }[]
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-[9px] text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
              tab === item.key
                ? 'bg-[#623be6] border-[#967aff] text-white'
                : 'bg-[#171238] border-[#382a7d] text-[#c7bff5] hover:bg-[#221a4f]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LISTINGS & SPOTLIGHT BUILDER */}
      {tab === 'listings' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,48%)_minmax(0,52%)] gap-5 items-start">
          {/* Form */}
          <form
            onSubmit={handleSaveListing}
            className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-white">
                {editingId ? 'Edit Listing' : 'Create New Listing'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-[12px] text-[#f5a623] hover:underline"
                >
                  + New
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Exclude<CategoryKey, 'home'>)}
                  className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
                >
                  <option value="accounts">Accounts (No stars)</option>
                  <option value="items">In-Game Items (With ratings)</option>
                  <option value="topups">Top-ups (With ratings)</option>
                  <option value="coins">Game Coins (With ratings)</option>
                  <option value="giftcards">Gift Cards (With ratings)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                  Game Name
                </label>
                <input
                  type="text"
                  list="og-games-datalist"
                  value={game}
                  onChange={(e) => setGame(e.target.value)}
                  placeholder="FORTNITE"
                  className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white uppercase outline-none focus:border-[#f5a623]"
                />
                <datalist id="og-games-datalist">
                  {games.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                Listing Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="140 Skins | Rare Pack | Max Battle Pass"
                className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                  Price
                </label>
                <input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                  Response
                </label>
                <input
                  type="text"
                  value={responseTime}
                  onChange={(e) => setResponseTime(e.target.value)}
                  placeholder="20 Min"
                  className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                  Likes
                </label>
                <input
                  type="number"
                  min={0}
                  value={likes}
                  onChange={(e) => setLikes(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623] tabular-nums"
                />
              </div>
            </div>

            {/* Image via URL OR Supabase Storage Upload */}
            <div>
              <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                Product Image (Link URL or Upload Supabase Storage)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or upload image"
                  className="flex-1 h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12px] text-white outline-none focus:border-[#f5a623]"
                />
                <label className="h-9 px-3 rounded-[8px] bg-[#2c225d] hover:bg-[#3a2d7c] border border-[#5a42cc] text-[12px] font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                  {uploadingField === 'product' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingField === 'product' ? 'Enviando...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploadingField !== null}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) {
                        void handleStorageUpload('product-images', 'product', f, setImageUrl);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[#b9b1e3] mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe skins, currencies, platform, email access..."
                className="w-full p-2.5 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12px] text-white outline-none focus:border-[#f5a623] resize-none"
              />
            </div>

            {/* Dynamic Colored Highlight Bars Editor */}
            <div className="pt-2 border-t border-[#2f2563]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-[12px] font-semibold text-[#f5a623]">
                  Spotlight Feature Bars (Dynamic)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setBars((prev) => [
                      ...prev,
                      {
                        label: '',
                        value: '',
                        tone: (['gold', 'silver', 'violet', 'teal'] as FeatureBarTone[])[
                          prev.length % 4
                        ],
                      },
                    ])
                  }
                  className="text-[11.5px] font-semibold text-[#90e4cb] hover:text-white flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Bar
                </button>
              </div>
              <div className="space-y-2">
                {bars.map((bar, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_82px_28px] gap-1.5 items-center">
                    <input
                      type="text"
                      value={bar.label}
                      onChange={(e) =>
                        setBars((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, label: e.target.value } : b))
                        )
                      }
                      placeholder="Label (e.g. V-Bucks)"
                      className="h-8 px-2.5 rounded-[6px] bg-[#0f0b27] border border-[#3e2f87] text-[11.5px] text-white outline-none"
                    />
                    <input
                      type="text"
                      value={bar.value}
                      onChange={(e) =>
                        setBars((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, value: e.target.value } : b))
                        )
                      }
                      placeholder="Value (e.g. 14,500)"
                      className="h-8 px-2.5 rounded-[6px] bg-[#0f0b27] border border-[#3e2f87] text-[11.5px] text-white outline-none"
                    />
                    <select
                      value={bar.tone}
                      onChange={(e) =>
                        setBars((prev) =>
                          prev.map((b, i) =>
                            i === idx ? { ...b, tone: e.target.value as FeatureBarTone } : b
                          )
                        )
                      }
                      className="h-8 px-1.5 rounded-[6px] bg-[#0f0b27] border border-[#3e2f87] text-[11px] text-white outline-none"
                    >
                      <option value="gold">Gold</option>
                      <option value="silver">Silver</option>
                      <option value="violet">Violet</option>
                      <option value="teal">Teal</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setBars((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-7 h-7 rounded-[6px] hover:bg-red-500/20 text-[#9c93ce] hover:text-red-300 flex items-center justify-center"
                      aria-label="Remove bar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Flags */}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] text-[#ded8ff]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                  className="accent-[#28c79c]"
                />
                <span>Approved</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isGameSpotlight}
                  onChange={(e) => setIsGameSpotlight(e.target.checked)}
                  className="accent-[#f5a623]"
                />
                <span>Best for this Game</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHomeSpotlight}
                  onChange={(e) => setIsHomeSpotlight(e.target.checked)}
                  className="accent-[#623be6]"
                />
                <span>Home Spotlight</span>
              </label>
            </div>

            {category !== 'accounts' ? (
              <label className="flex items-center justify-between p-2.5 rounded-[8px] bg-[#1e1747] border border-[#3e2f87] cursor-pointer text-[12px]">
                <span className="text-[#ded8ff] font-medium">
                  Allow random automatic comments on this product
                </span>
                <input
                  type="checkbox"
                  checked={allowRandomReviews}
                  onChange={(e) => setAllowRandomReviews(e.target.checked)}
                  className="w-4 h-4 accent-[#28c79c]"
                />
              </label>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-[#2f2563]">
                <p className="text-[11.5px] text-[#9f96d4] bg-[#1b1440] border border-[#32266b] rounded-[8px] px-3 py-2">
                  Accounts are unique single-unit listings — ratings and random comments are strictly disabled.
                </p>

                {/* Private admin-only credentials stored in account_credentials table */}
                <div className="p-3 rounded-[10px] bg-[#120d2c] border border-[#f5a623]/45 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-[#f5a623] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Dados de Acesso (Privado — Só Admin)</span>
                    </p>
                    {loadingCreds && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f5a623]" />}
                  </div>
                  <p className="text-[11px] text-[#a59cd2]">
                    Guardados numa tabela separada protegida por RLS. Nunca são visíveis ao público nem a clientes.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={credLogin}
                      onChange={(e) => setCredLogin(e.target.value)}
                      placeholder="E-mail / Login da conta"
                      className="h-8 px-2.5 rounded-[7px] bg-[#0b0820] border border-[#3e2f87] text-[12px] text-white outline-none focus:border-[#f5a623]"
                    />
                    <div className="relative">
                      <input
                        type={showCredPassword ? 'text' : 'password'}
                        value={credPassword}
                        onChange={(e) => setCredPassword(e.target.value)}
                        placeholder="Palavra-passe da conta"
                        className="w-full h-8 pl-2.5 pr-8 rounded-[7px] bg-[#0b0820] border border-[#3e2f87] text-[12px] text-white outline-none focus:border-[#f5a623]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCredPassword((v) => !v)}
                        aria-label={showCredPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9b93cc] hover:text-white"
                      >
                        {showCredPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={credRecovery}
                    onChange={(e) => setCredRecovery(e.target.value)}
                    placeholder="E-mail de recuperação / código 2FA (opcional)"
                    className="w-full h-8 px-2.5 rounded-[7px] bg-[#0b0820] border border-[#3e2f87] text-[12px] text-white outline-none focus:border-[#f5a623]"
                  />
                  <textarea
                    rows={2}
                    value={credNotes}
                    onChange={(e) => setCredNotes(e.target.value)}
                    placeholder="Notas internas de entrega (só visíveis ao admin)"
                    className="w-full p-2 rounded-[7px] bg-[#0b0820] border border-[#3e2f87] text-[12px] text-white outline-none focus:border-[#f5a623] resize-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingListing || uploadingField !== null}
              className="w-full h-10 rounded-full bg-gradient-to-r from-[#6c44f5] to-[#5630d6] hover:brightness-110 disabled:opacity-60 text-white text-[13px] font-bold transition-all flex items-center justify-center gap-2"
            >
              {savingListing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingId ? 'Save Changes' : 'Publish Listing'}</span>
            </button>
          </form>

          {/* Existing listings list */}
          <div className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4531a6] p-4 max-h-[760px] overflow-y-auto space-y-2.5">
            <h2 className="text-[14px] font-bold text-white mb-2">
              Published Listings ({products.length})
            </h2>
            {products.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 p-2.5 rounded-[10px] bg-[#1f1848] border border-[#3a2b82] hover:border-[#6f50f5] transition-colors"
              >
                <img
                  src={p.imageUrl}
                  alt={p.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-12 rounded-[7px] object-cover shrink-0 bg-[#120d2e]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#623be6] text-white">
                      {p.categoryTag}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-[#f5a623]">
                      {p.game}
                    </span>
                    {p.isHomeSpotlight && (
                      <span className="text-[10px] font-semibold text-[#28c79c]">
                        Home Spotlight
                      </span>
                    )}
                    {p.isGameSpotlight && !p.isHomeSpotlight && (
                      <span className="text-[10px] font-semibold text-[#91d8ff]">
                        Game Best
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] font-semibold text-white truncate mt-0.5">
                    {p.title}
                  </p>
                  <p className="text-[11px] text-[#a69ed1] tabular-nums">
                    {p.price} {p.currency} · {p.featuredBarItems.length} bars · {p.responseTime}
                    {p.category !== 'accounts' && (
                      <span
                        className={`ml-1.5 font-semibold ${
                          p.allowRandomReviews ? 'text-[#28c79c]' : 'text-[#8c84bd]'
                        }`}
                      >
                        · {p.allowRandomReviews ? 'Auto-reviews ON' : 'Auto-reviews OFF'}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void loadProductForEdit(p)}
                    className="w-8 h-8 rounded-[7px] bg-[#2a2060] hover:bg-[#623be6] text-white flex items-center justify-center transition-colors"
                    aria-label="Edit listing"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await onDeleteProduct(p.id);
                      if (res.error) flashError(`Erro ao remover: ${res.error}`);
                      else flashNotice('Listing removed.');
                    }}
                    className="w-8 h-8 rounded-[7px] bg-[#2f1a36] hover:bg-red-600/80 text-red-200 flex items-center justify-center transition-colors"
                    aria-label="Delete listing"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ORDERS MANAGEMENT (ADMIN ONLY) */}
      {tab === 'orders' && (
        <div className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-[#f5a623]" />
                <span>Gestão de Pedidos ({orders.length})</span>
              </h2>
              <p className="text-[12px] text-[#a59cd2]">
                Todos os pedidos novos entram como <strong>pending</strong>. Apenas admins podem alterar o estado.
              </p>
            </div>
            <button
              type="button"
              disabled={ordersLoading}
              onClick={() => void onRefreshOrders()}
              className="h-9 px-3.5 rounded-[8px] bg-[#241b54] hover:bg-[#312573] border border-[#5239c4] text-[12px] font-semibold text-white flex items-center gap-1.5 disabled:opacity-60"
            >
              {ordersLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Actualizar</span>
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-[10px] bg-[#100c29] border border-[#2f2563] px-4 py-8 text-center text-[13px] text-[#9b93cc]">
              Ainda não existem pedidos registados na base de dados.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="p-3.5 rounded-[12px] bg-[#1f1848] border border-[#3a2b82] flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-bold text-white">
                        {order.orderNumber}
                      </span>
                      <span className="text-[11px] text-[#f5a623] font-semibold tabular-nums">
                        {order.totalAmount} {order.currency}
                      </span>
                      <span className="text-[11px] text-[#9b93cc]">
                        {new Date(order.createdAt).toLocaleString('pt-PT')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9b93cc] truncate">
                      Cliente ID: {order.userId}
                    </p>
                    {order.items.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {order.items.map((item) => (
                          <span
                            key={item.id}
                            className="text-[11px] px-2 py-0.5 rounded bg-[#140f32] border border-[#352778] text-[#ded8ff]"
                          >
                            {item.quantity}x {item.gameSnapshot} · {item.titleSnapshot}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as OrderStatus;
                        setUpdatingOrderId(order.id);
                        try {
                          const res = await onUpdateOrderStatus(order.id, nextStatus);
                          if (res.error) flashError(`Erro ao actualizar pedido: ${res.error}`);
                          else flashNotice(`Pedido ${order.orderNumber} actualizado.`);
                        } finally {
                          setUpdatingOrderId(null);
                        }
                      }}
                      className="h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#5239c4] text-[12px] font-semibold text-white outline-none focus:border-[#f5a623] disabled:opacity-60"
                    >
                      {ORDER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HERO BANNERS MANAGER */}
      {tab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5 items-start">
          <form
            onSubmit={handleAddBanner}
            className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-4 space-y-3"
          >
            <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#f5a623]" />
              Add Carousel Banner
            </h2>
            <div>
              <label className="block text-[11.5px] text-[#b9b1e3] mb-1">
                Banner Image (Link URL or Upload)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  required
                  placeholder="https://..."
                  className="flex-1 h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12px] text-white outline-none focus:border-[#f5a623]"
                />
                <label className="h-9 px-3 rounded-[8px] bg-[#2c225d] hover:bg-[#3a2d7c] border border-[#5a42cc] text-[12px] font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                  {uploadingField === 'banner' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingField === 'banner' ? 'Enviando...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploadingField !== null}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleStorageUpload('banners', 'banner', f, setBannerUrl);
                    }}
                  />
                </label>
              </div>
            </div>
            <input
              type="text"
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              placeholder="Banner Title"
              className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
            />
            <select
              value={bannerCategory}
              onChange={(e) => setBannerCategory(e.target.value as CategoryKey)}
              className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
            >
              <option value="accounts">Opens Accounts</option>
              <option value="items">Opens In-Game Items</option>
              <option value="topups">Opens Top-ups</option>
              <option value="coins">Opens Game Coins</option>
              <option value="giftcards">Opens Gift Cards</option>
            </select>
            <button
              type="submit"
              disabled={savingBanner || uploadingField !== null}
              className="w-full h-10 rounded-full bg-gradient-to-r from-[#6c44f5] to-[#5630d6] hover:brightness-110 disabled:opacity-60 text-white text-[13px] font-bold flex items-center justify-center gap-2"
            >
              {savingBanner && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Add Banner Slide</span>
            </button>
          </form>

          <div className="space-y-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="relative rounded-[12px] overflow-hidden border border-[#5239c4] bg-[#161233]"
              >
                <img
                  src={b.imageUrl}
                  alt={b.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover"
                />
                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-white">{b.title}</p>
                    <p className="text-[11.5px] text-[#a59cd2]">{b.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    disabled={banners.length <= 1}
                    onClick={async () => {
                      const res = await onDeleteBanner(b.id);
                      if (res.error) flashError(`Erro ao apagar banner: ${res.error}`);
                      else flashNotice('Banner removed.');
                    }}
                    className="px-3 py-1.5 rounded-[7px] bg-[#301936] hover:bg-red-600/80 disabled:opacity-40 text-red-100 text-[12px] font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: BRAND & LOGO */}
      {tab === 'brand' && (
        <div className="max-w-xl rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-5 space-y-4">
          <h2 className="text-[15px] font-bold text-white">Storefront Identity</h2>
          <div>
            <label className="block text-[12px] text-[#c7bff5] mb-1">Site Name</label>
            <input
              type="text"
              value={brand.siteName}
              onChange={(e) => onUpdateBrand({ siteName: e.target.value.toUpperCase() })}
              className="w-full h-10 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[14px] font-bold text-white outline-none focus:border-[#f5a623]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#c7bff5] mb-1">
              Header Logo (URL Link or Upload)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={brand.logoUrl || ''}
                onChange={(e) => onUpdateBrand({ logoUrl: e.target.value || null })}
                placeholder="Paste logo URL or leave empty for default emblem"
                className="flex-1 h-10 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12.5px] text-white outline-none focus:border-[#f5a623]"
              />
              <label className="h-10 px-3.5 rounded-[8px] bg-[#2c225d] hover:bg-[#3a2d7c] border border-[#5a42cc] text-[12px] font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                {uploadingField === 'logo' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingField === 'logo' ? 'Enviando...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploadingField !== null}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) {
                      void handleStorageUpload('product-images', 'logo', f, (url) => {
                        void onUpdateBrand({ logoUrl: url });
                      });
                    }
                  }}
                />
              </label>
            </div>
            {brand.logoUrl && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={brand.logoUrl}
                  alt="Custom Logo Preview"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 object-contain rounded bg-[#231954] p-1 border border-[#5a42cc]"
                />
                <button
                  type="button"
                  onClick={() => void onUpdateBrand({ logoUrl: null })}
                  className="text-[12px] text-[#f5a623] hover:underline"
                >
                  Restore default shield logo
                </button>
              </div>
            )}
          </div>
          <div>
            <p className="block text-[12px] text-[#c7bff5] mb-1.5">
              E-mails de Administrador Autorizados (só leitura)
            </p>
            <div className="space-y-1.5">
              {ADMIN_EMAILS.map((email) => (
                <div
                  key={email}
                  className="h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#3a2b82] text-[12.5px] text-[#f5a623] font-semibold flex items-center justify-between"
                >
                  <span>{email}</span>
                  <span className="text-[10.5px] text-[#28c79c] font-semibold">Admin</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#968dc9] mt-1.5">
              Protegidos directamente na base de dados (tabela <code>admin_emails</code> e políticas RLS).
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: SMART REVIEWS & AUTO-SCHEDULE */}
      {tab === 'reviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-5 items-start">
          <div className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-5 space-y-4">
            <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f5a623]" />
              Review Generator & Schedule
            </h2>
            <p className="text-[12px] text-[#a9a0d6] leading-relaxed">
              Automatically posts varied buyer reviews (mix of photo & initials-only profiles) exclusively to non-Account items (In-Game Items, Top-ups, Game Coins, Gift Cards).
            </p>

            <div>
              <label className="block text-[11.5px] text-[#c5bdeb] mb-1">
                Target Listing
              </label>
              <select
                value={reviewSchedule.targetProductId}
                onChange={(e) => onUpdateSchedule({ targetProductId: e.target.value })}
                className="w-full h-9 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[12px] text-white outline-none"
              >
                <option value="all">All Enabled Non-Account Products</option>
                {eligibleForReviews
                  .filter((p) => p.allowRandomReviews)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.game} — {p.title.slice(0, 32)}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-[11.5px] text-[#c5bdeb] mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#f5a623]" />
                Auto-Generation Interval
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([5, 20, 30] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdateSchedule({ intervalMinutes: mins })}
                    className={`h-9 rounded-[8px] text-[12px] font-semibold border transition-colors ${
                      reviewSchedule.intervalMinutes === mins
                        ? 'bg-[#623be6] border-[#9b82ff] text-white'
                        : 'bg-[#21184c] border-[#3d2e87] text-[#c7bff5]'
                    }`}
                  >
                    Every {mins}m
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-[10px] bg-[#1e1747] border border-[#3d2e87] cursor-pointer">
              <span className="text-[12.5px] font-semibold text-white">
                Auto-Scheduler Active
              </span>
              <input
                type="checkbox"
                checked={reviewSchedule.enabled}
                onChange={(e) => {
                  onUpdateSchedule({ enabled: e.target.checked });
                  flashNotice(
                    e.target.checked
                      ? `Scheduler enabled (${reviewSchedule.intervalMinutes}m).`
                      : 'Scheduler paused.'
                  );
                }}
                className="w-4 h-4 accent-[#28c79c]"
              />
            </label>

            {/* Per-product random comment switches */}
            <div className="pt-2 border-t border-[#2f2563]">
              <p className="text-[12px] font-semibold text-[#f5a623] mb-2">
                Allow Random Comments Per Product
              </p>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {eligibleForReviews.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-[8px] bg-[#1d1645] border border-[#382a7d] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#c7bff5] uppercase">
                        {p.game} · {p.categoryTag}
                      </p>
                      <p className="text-[11.5px] text-white truncate">{p.title}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(p.allowRandomReviews)}
                      onChange={async () => {
                        const res = await onToggleProductRandomReviews(p.id);
                        if (res.error) flashError(res.error);
                        else
                          flashNotice(
                            p.allowRandomReviews
                              ? `Random comments disabled for ${p.game}.`
                              : `Random comments enabled for ${p.game}.`
                          );
                      }}
                      className="w-4 h-4 accent-[#28c79c] shrink-0"
                    />
                  </label>
                ))}
              </div>
              <p className="text-[10.5px] text-[#8d84bf] mt-2">
                Accounts are excluded automatically (single unique item, no comments).
              </p>
            </div>

            <button
              type="button"
              disabled={!eligibleForReviews.some((p) => p.allowRandomReviews)}
              onClick={() => {
                onGenerateReviewNow(reviewSchedule.targetProductId);
                flashNotice('New realistic review posted!');
              }}
              className="w-full h-10 rounded-full bg-gradient-to-r from-[#f5a623] to-[#f7bc45] hover:brightness-105 disabled:opacity-45 text-[#140f30] text-[13px] font-bold flex items-center justify-center gap-2"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Generate Review Now
            </button>
          </div>

          <div className="rounded-[14px] bg-[#161233] border-[1.5px] border-[#4531a6] p-4 max-h-[600px] overflow-y-auto space-y-2.5">
            <h2 className="text-[14px] font-bold text-white mb-2">
              Community Reviews ({communityReviews.length})
            </h2>
            {communityReviews.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-[10px] bg-[#1f1848] border border-[#3a2b82] flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#623be6] border border-[#8f75ff] overflow-hidden flex items-center justify-center shrink-0">
                    {r.avatarUrl ? (
                      <img
                        src={r.avatarUrl}
                        alt={r.author}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] font-bold text-white">
                        {r.avatarInitials}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[12.5px] font-semibold text-white">
                        {r.author}
                      </span>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#28c79c]" />
                      <span className="text-[10.5px] text-[#f5a623] font-semibold">
                        {r.game}
                      </span>
                      <span className="flex items-center gap-0.5 ml-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-2.5 h-2.5 ${
                              s <= r.rating
                                ? 'text-[#f5a623] fill-[#f5a623]'
                                : 'text-[#392d73]'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#cbc3f4] mt-1">{r.comment}</p>
                    <p className="text-[10.5px] text-[#8f86c2] mt-0.5">
                      {r.itemTitle} · {r.createdAt}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onDeleteCommunityReview(r.id);
                    if (res.error) flashError(res.error);
                  }}
                  className="p-1.5 rounded hover:bg-red-500/20 text-[#9c93ce] hover:text-red-300 shrink-0"
                  aria-label="Delete review"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: GAMES CATALOG */}
      {tab === 'games' && (
        <div className="max-w-xl rounded-[14px] bg-[#161233] border-[1.5px] border-[#4f36c2] p-5 space-y-4">
          <h2 className="text-[15px] font-bold text-white">Games Catalog</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const g = newGameInput.trim().toUpperCase();
              if (!g) return;
              const res = await onAddGame(g);
              if (res.error) {
                flashError(`Erro ao adicionar jogo: ${res.error}`);
                return;
              }
              setNewGameInput('');
              flashNotice(`Added ${g}`);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newGameInput}
              onChange={(e) => setNewGameInput(e.target.value)}
              placeholder="e.g. ROBLOX, FREE FIRE, CS2"
              className="flex-1 h-10 px-3 rounded-[8px] bg-[#0f0b27] border border-[#423292] text-[13px] text-white uppercase outline-none focus:border-[#f5a623]"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-[8px] bg-[#623be6] hover:bg-[#734df5] text-white text-[12.5px] font-bold"
            >
              Add Game
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {games.map((g) => (
              <div
                key={g}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#22194f] border border-[#5239c4] text-[12px] font-semibold text-white"
              >
                <span>{g}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onRemoveGame(g);
                    if (res.error) flashError(`Erro ao remover jogo: ${res.error}`);
                  }}
                  className="text-[#a89fd9] hover:text-red-300"
                  aria-label={`Remove ${g}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
