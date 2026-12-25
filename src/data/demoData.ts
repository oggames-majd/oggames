import type {
  BannerSlide,
  BrandSettings,
  CategoryKey,
  DemoUserProfile,
  MarketplaceProduct,
  ProductCategoryLabel,
  ProductReview,
  ReviewScheduleSettings,
} from '../types/marketplace';

export const STORAGE_KEY = 'oggames_marketplace_state_v2';

// Exact generated original artwork paths
export const ASSETS = {
  heroCrimson: '/src/assets/images/hero_crimson_striker_1797844978455.jpg',
  featuredFox: '/src/assets/images/featured_fox_rogue_1797844979315.jpg',
  tacticalSquad: '/src/assets/images/card_tactical_squad_1797844979623.jpg',
  spectralCitadel: '/src/assets/images/card_spectral_citadel_1797844980011.jpg',
  skyObelisk: '/src/assets/images/card_sky_obelisk_1797844978990.jpg',
  astralPortal: '/src/assets/images/card_astral_portal_1797844982121.jpg',
};

export const CATEGORY_TAG_MAP: Record<Exclude<CategoryKey, 'home'>, ProductCategoryLabel> = {
  accounts: 'ACCOUNTS',
  items: 'IN-GAME ITEMS',
  topups: 'TOP-UPS',
  coins: 'GAME COINS',
  giftcards: 'GIFT CARDS',
};

export const INITIAL_BRAND_SETTINGS: BrandSettings = {
  siteName: 'OGGAMES',
  logoUrl: null,
  adminEmail: 'soueupa008@gmail.com',
  twitterUrl: '',
  defaultWhatsappUrl: '',
  defaultTelegramUrl: '',
  supportNote: '',
};

export const INITIAL_REVIEW_SCHEDULE: ReviewScheduleSettings = {
  enabled: false,
  intervalMinutes: 20,
  targetProductId: 'all',
  lastRunAt: null,
};

export const NAV_CATEGORIES: {
  key: CategoryKey;
  label: string;
  hasDropdown: boolean;
  games?: string[];
}[] = [
  { key: 'home', label: 'Início', hasDropdown: false },
  {
    key: 'accounts',
    label: 'Contas',
    hasDropdown: true,
    games: ['Fortnite', 'Genshin Impact', 'Wuthering Waves', 'Valorant'],
  },
  {
    key: 'items',
    label: 'Itens',
    hasDropdown: true,
    games: ['Fortnite', 'Valorant', 'Genshin Impact'],
  },
  {
    key: 'topups',
    label: 'Recargas',
    hasDropdown: true,
    games: ['Fortnite', 'Genshin Impact', 'Wuthering Waves'],
  },
  {
    key: 'coins',
    label: 'Moedas',
    hasDropdown: true,
    games: ['Fortnite', 'Wuthering Waves', 'Genshin Impact'],
  },
];

export const INITIAL_BANNER_SLIDES: BannerSlide[] = [
  {
    id: 'slide-1',
    title: 'Featured Season Drop',
    subtitle: 'Entrega rápida em contas verificadas e pacotes exclusivos',
    imageUrl: ASSETS.heroCrimson,
    imagePosition: 'center 28%',
    overlayGradient:
      'linear-gradient(90deg, rgba(64,6,18,0.68) 0%, rgba(16,8,34,0.22) 55%, rgba(45,4,14,0.48) 100%)',
    targetCategory: 'accounts',
    slot: 'main',
    targetCategories: [],
    targetGames: [],
  },
  {
    id: 'slide-2',
    title: 'Astral Vault Event',
    subtitle: 'Skins míticas, recargas e pacotes com suporte imediato',
    imageUrl: ASSETS.astralPortal,
    imagePosition: 'center 35%',
    overlayGradient:
      'linear-gradient(90deg, rgba(16,10,40,0.72) 0%, rgba(16,10,40,0.18) 55%, rgba(16,10,40,0.6) 100%)',
    targetCategory: 'items',
    slot: 'main',
    targetCategories: [],
    targetGames: [],
  },
  {
    id: 'slide-3',
    title: 'Recargas Rápidas',
    subtitle: 'Créditos e cristais em minutos',
    imageUrl: ASSETS.skyObelisk,
    imagePosition: 'center 36%',
    overlayGradient:
      'linear-gradient(90deg, rgba(20,14,52,0.78) 0%, rgba(20,14,52,0.25) 60%, rgba(20,14,52,0.6) 100%)',
    targetCategory: 'topups',
    slot: 'aux_top',
    targetCategories: [],
    targetGames: [],
  },
  {
    id: 'slide-4',
    title: 'Moedas e Pacotes',
    subtitle: 'Ofertas verificadas todos os dias',
    imageUrl: ASSETS.spectralCitadel,
    imagePosition: 'center 30%',
    overlayGradient:
      'linear-gradient(90deg, rgba(32,12,68,0.78) 0%, rgba(32,12,68,0.25) 60%, rgba(32,12,68,0.58) 100%)',
    targetCategory: 'coins',
    slot: 'aux_bottom',
    targetCategories: [],
    targetGames: [],
  },
];

const DEMO_REVIEWS_DEFAULT: ProductReview[] = [
  {
    id: 'rev-1',
    author: 'Lucas M.',
    avatarInitials: 'LM',
    rating: 5,
    comment: 'Fast delivery in under 10 minutes. Everything matched the listed specs.',
    createdAt: '12 min ago',
  },
  {
    id: 'rev-2',
    author: 'Sofia R.',
    avatarInitials: 'SR',
    avatarUrl: ASSETS.tacticalSquad,
    rating: 5,
    comment: 'Smooth top-up process and clear instructions right after confirmation.',
    createdAt: '1 hour ago',
  },
  {
    id: 'rev-3',
    author: 'Rafael K.',
    avatarInitials: 'RK',
    rating: 5,
    comment: 'Best value bundle I found this week. Verified and ready to play.',
    createdAt: '3 hours ago',
  },
];

export const INITIAL_FEATURED_HIGHLIGHT: MarketplaceProduct = {
  id: 'feat-fortnite-demo',
  category: 'accounts',
  categoryTag: 'ACCOUNTS',
  game: 'FORTNITE',
  title: 'Kitsune Elite | 142 Skins | Rare Emotes | Max Battle Pass',
  price: 195,
  currency: '$',
  imageUrl: ASSETS.featuredFox,
  imagePosition: 'center 15%',
  sellerName: 'Premium Seller',
  approved: true,
  showRating: false,
  allowRandomReviews: false,
  rating: 0,
  likes: 3000,
  summaryLine: '142 Skins · 12,400 V-Bucks · Lv. 840',
  responseTime: '9 Min',
  description:
    'Verified showcase account with full email access, OG season collectibles, completed Battle Pass tiers, and dedicated transfer support. Every listing is approved before appearing on OGGAMES.',
  featuredBarItems: [
    { label: 'V-Bucks Balance', value: '12,400', tone: 'gold' },
    { label: 'Battle Pass', value: 'Max Tier', tone: 'silver' },
    { label: 'Total Skins', value: '142', tone: 'violet' },
    { label: 'Account Level', value: '840', tone: 'teal' },
  ],
  reviews: [],
  activeNow: true,
  isGameSpotlight: true,
  isHomeSpotlight: true,
  isDemo: true,
};

export const INITIAL_PRODUCTS: MarketplaceProduct[] = [
  INITIAL_FEATURED_HIGHLIGHT,
  {
    id: 'prod-1',
    category: 'items',
    categoryTag: 'IN-GAME ITEMS',
    game: 'FORTNITE',
    title: '112 Skins | Rare Pack | Spectral Guard | Bonus Emote',
    price: 165,
    currency: '$',
    imageUrl: ASSETS.tacticalSquad,
    imagePosition: 'center 20%',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 3000,
    summaryLine: 'Instant Item Bundle · Verified',
    responseTime: '12 Min',
    description:
      'In-game item bundle featuring curated outfits, harvesting gear, and bonus emote pack delivered directly through verified transfer.',
    featuredBarItems: [
      { label: 'Seller Tier', value: 'Gold', tone: 'gold' },
      { label: 'Rarity Class', value: 'Mythic', tone: 'silver' },
      { label: 'Items Included', value: '112', tone: 'violet' },
      { label: 'Delivered Orders', value: '1000', tone: 'teal' },
    ],
    reviews: [...DEMO_REVIEWS_DEFAULT],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-2',
    category: 'topups',
    categoryTag: 'TOP-UPS',
    game: 'FORTNITE',
    title: '13,500 V-Bucks Direct Top-Up | Global Fast Recharge',
    price: 165,
    currency: '$',
    imageUrl: ASSETS.spectralCitadel,
    imagePosition: 'center 25%',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 3000,
    summaryLine: 'Global Region · 15m Delivery',
    responseTime: '10 Min',
    description:
      'Currency top-up with instant order confirmation and support response inside 15 minutes across all supported platforms.',
    featuredBarItems: [
      { label: 'Top-Up Amount', value: '13,500', tone: 'gold' },
      { label: 'Region Access', value: 'Global', tone: 'silver' },
      { label: 'Bonus Credits', value: '+1,500', tone: 'violet' },
      { label: 'Success Rate', value: '99.8%', tone: 'teal' },
    ],
    reviews: [...DEMO_REVIEWS_DEFAULT.slice(0, 2)],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-3',
    category: 'topups',
    categoryTag: 'TOP-UPS',
    game: 'GENSHIN IMPACT',
    title: '6,480 + 1,600 Genesis Crystals | Instant UID Top-Up',
    price: 100,
    currency: '$',
    imageUrl: ASSETS.skyObelisk,
    imagePosition: 'center 30%',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 2450,
    summaryLine: 'UID Only · No Login Required',
    responseTime: '8 Min',
    description:
      'Genesis Crystal top-up pack. Enter only your UID and server region; crystals arrive automatically within minutes.',
    featuredBarItems: [
      { label: 'Primogems', value: '8,080', tone: 'gold' },
      { label: 'Server', value: 'All Regions', tone: 'silver' },
      { label: 'First Bonus', value: 'Active', tone: 'violet' },
      { label: 'Delivery SLA', value: '8 Min', tone: 'teal' },
    ],
    reviews: [...DEMO_REVIEWS_DEFAULT],
    isDemo: true,
  },
  {
    id: 'prod-4',
    category: 'accounts',
    categoryTag: 'ACCOUNTS',
    game: 'VALORANT',
    title: 'Radiant Ready | 68 Skins | Vandal Collection | Full Access',
    price: 185,
    currency: '$',
    imageUrl: ASSETS.spectralCitadel,
    imagePosition: 'center 40%',
    imageFilter: 'hue-rotate(42deg) saturate(1.2)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: false,
    allowRandomReviews: false,
    rating: 0,
    likes: 1890,
    summaryLine: '68 Skins · 4,200 VP · Lv. 210',
    responseTime: '15 Min',
    description:
      'Tactical shooter account featuring curated melee skins, rifle bundles, and clean match history with full recovery details.',
    featuredBarItems: [
      { label: 'Rank Tier', value: 'Immortal', tone: 'gold' },
      { label: 'Battle Pass', value: 'Completed', tone: 'silver' },
      { label: 'Total Skins', value: '68', tone: 'violet' },
      { label: 'VP Balance', value: '4,200', tone: 'teal' },
    ],
    reviews: [],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-5',
    category: 'coins',
    categoryTag: 'GAME COINS',
    game: 'WUTHERING WAVES',
    title: '12,000 Astrite Vault Pack | Instant Bonus Bundle',
    price: 120,
    currency: '$',
    imageUrl: ASSETS.skyObelisk,
    imagePosition: 'left 35%',
    imageFilter: 'hue-rotate(-28deg) saturate(1.15)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 2140,
    summaryLine: 'Fast Delivery · Verified Pack',
    responseTime: '11 Min',
    description:
      'Game coins package for Wuthering Waves players looking to pull featured banners without delays.',
    featuredBarItems: [
      { label: 'Coin Amount', value: '12,000', tone: 'gold' },
      { label: 'Bonus Pack', value: '+1,200', tone: 'silver' },
      { label: 'Total Orders', value: '860', tone: 'violet' },
      { label: 'Verified Status', value: 'Approved', tone: 'teal' },
    ],
    reviews: [DEMO_REVIEWS_DEFAULT[1], DEMO_REVIEWS_DEFAULT[2]],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-6',
    category: 'giftcards',
    categoryTag: 'GIFT CARDS',
    game: 'PLAYSTATION',
    title: '100 USD Digital Gift Card | Instant Redeem Code',
    price: 96,
    currency: '$',
    imageUrl: ASSETS.astralPortal,
    imagePosition: 'center 25%',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 3420,
    summaryLine: 'Global Key · Instant Code',
    responseTime: '5 Min',
    description:
      'Digital gift card code delivered instantly after confirmation. Valid for store games, add-ons, and subscriptions.',
    featuredBarItems: [
      { label: 'Face Value', value: '$100', tone: 'gold' },
      { label: 'Region', value: 'US / Global', tone: 'silver' },
      { label: 'Code Stock', value: 'In Stock', tone: 'violet' },
      { label: 'Delivery Time', value: 'Instant', tone: 'teal' },
    ],
    reviews: [...DEMO_REVIEWS_DEFAULT],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-7',
    category: 'accounts',
    categoryTag: 'ACCOUNTS',
    game: 'GENSHIN IMPACT',
    title: 'AR 60 Whale Account | 24 Five-Star | 38k Primogems',
    price: 290,
    currency: '$',
    imageUrl: ASSETS.featuredFox,
    imagePosition: 'center 20%',
    imageFilter: 'hue-rotate(25deg) contrast(1.06)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: false,
    allowRandomReviews: false,
    rating: 0,
    likes: 2780,
    summaryLine: '38,000 Primogems · 24 5★ · AR60',
    responseTime: '20 Min',
    description:
      'Endgame RPG account loaded with saved Primogems, crowned weapons, explored regions, and verified ownership transfer.',
    featuredBarItems: [
      { label: 'Primogems', value: '38,400', tone: 'gold' },
      { label: 'Wishes Saved', value: '140', tone: 'silver' },
      { label: '5★ Characters', value: '24', tone: 'violet' },
      { label: 'Adventure Rank', value: 'AR 60', tone: 'teal' },
    ],
    reviews: [],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-10',
    category: 'accounts',
    categoryTag: 'ACCOUNTS',
    game: 'WUTHERING WAVES',
    title: 'UL 72 Collector | 9 Limited 5★ | 22,500 Astrite',
    price: 215,
    currency: '$',
    imageUrl: ASSETS.astralPortal,
    imagePosition: 'center 30%',
    imageFilter: 'hue-rotate(-35deg) saturate(1.15)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: false,
    allowRandomReviews: false,
    rating: 0,
    likes: 1620,
    summaryLine: '22,500 Astrite · UL 72 · 9 Limited',
    responseTime: '18 Min',
    description:
      'High-tier Wuthering Waves collector account with signature weapons, maxed echoes, and clean email handover.',
    featuredBarItems: [
      { label: 'Astrite', value: '22,500', tone: 'gold' },
      { label: 'Union Level', value: 'UL 72', tone: 'silver' },
      { label: 'Limited 5★', value: '9', tone: 'violet' },
      { label: 'Radiant Tides', value: '64', tone: 'teal' },
    ],
    reviews: [],
    isGameSpotlight: true,
    isDemo: true,
  },
  {
    id: 'prod-8',
    category: 'items',
    categoryTag: 'IN-GAME ITEMS',
    game: 'VALORANT',
    title: 'Chrono Katana Knife + Phantom Bundle | Demo Edition',
    price: 89,
    currency: '$',
    imageUrl: ASSETS.tacticalSquad,
    imagePosition: 'right 20%',
    imageFilter: 'hue-rotate(-40deg) saturate(1.15)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: true,
    rating: 5,
    likes: 1640,
    summaryLine: 'Limited Skin Pack · Verified',
    responseTime: '14 Min',
    description:
      'Weapon skin showcase bundle with matching radianite upgrades and instant delivery confirmation.',
    featuredBarItems: [
      { label: 'Edition', value: 'Limited', tone: 'gold' },
      { label: 'VFX Level', value: 'Maxed', tone: 'silver' },
      { label: 'Variants', value: '4 Colors', tone: 'violet' },
      { label: 'Stock Left', value: '14', tone: 'teal' },
    ],
    reviews: [DEMO_REVIEWS_DEFAULT[0]],
    isDemo: true,
  },
  {
    id: 'prod-9',
    category: 'coins',
    categoryTag: 'GAME COINS',
    game: 'FORTNITE',
    title: '5,000 V-Bucks Gift Card Code | Bonus Pack Ready',
    price: 42,
    currency: '$',
    imageUrl: ASSETS.astralPortal,
    imagePosition: 'center 50%',
    imageFilter: 'hue-rotate(170deg) saturate(1.15)',
    sellerName: 'Premium Seller',
    approved: true,
    showRating: true,
    allowRandomReviews: false,
    rating: 5,
    likes: 2890,
    summaryLine: 'Redeem Code · Global Stock',
    responseTime: '6 Min',
    description:
      'Game coin card code usable directly on PC, console, or mobile storefront accounts.',
    featuredBarItems: [
      { label: 'Coin Value', value: '5,000', tone: 'gold' },
      { label: 'Format', value: 'Digital Code', tone: 'silver' },
      { label: 'Orders Sold', value: '1,420', tone: 'violet' },
      { label: 'Verification', value: 'Approved', tone: 'teal' },
    ],
    reviews: [DEMO_REVIEWS_DEFAULT[0], DEMO_REVIEWS_DEFAULT[2]],
    isDemo: true,
  },
];

export const INITIAL_GAMES = [
  'FORTNITE',
  'GENSHIN IMPACT',
  'WUTHERING WAVES',
  'VALORANT',
  'PLAYSTATION',
  'XBOX',
  'STEAM',
];

export const INITIAL_COMMUNITY_REVIEWS: (ProductReview & { game: string; itemTitle: string })[] = [
  {
    id: 'crev-1',
    author: 'Mateus Silva',
    avatarInitials: 'MS',
    avatarUrl: ASSETS.featuredFox,
    rating: 5,
    game: 'FORTNITE',
    itemTitle: '13,500 V-Bucks Direct Top-Up',
    comment: 'Super fast service, received my top-up in 9 minutes. Interface looks super clean too.',
    createdAt: '5 min ago',
  },
  {
    id: 'crev-2',
    author: 'Ana Beatriz',
    avatarInitials: 'AB',
    avatarUrl: null,
    rating: 5,
    game: 'GENSHIN IMPACT',
    itemTitle: '6,480 + 1,600 Genesis Crystals',
    comment: 'Only needed my UID and the bonus applied automatically. Will definitely buy again.',
    createdAt: '28 min ago',
  },
  {
    id: 'crev-3',
    author: 'Diego Santos',
    avatarInitials: 'DS',
    avatarUrl: ASSETS.spectralCitadel,
    rating: 5,
    game: 'PLAYSTATION',
    itemTitle: '100 USD Digital Gift Card',
    comment: 'Code redeemed on the first try. Response time was even quicker than listed.',
    createdAt: '1 hour ago',
  },
  {
    id: 'crev-4',
    author: 'Camila Rocha',
    avatarInitials: 'CR',
    avatarUrl: null,
    rating: 4,
    game: 'WUTHERING WAVES',
    itemTitle: '12,000 Astrite Vault Pack',
    comment: 'Everything worked as promised and seller answered my region question right away.',
    createdAt: '2 hours ago',
  },
];

export const INITIAL_USER_PROFILE: DemoUserProfile = {
  name: 'Player One',
  level: 6,
  xpCurrent: 420,
  xpNext: 600,
  purchases: 12,
  topups: 8,
  avatarUrl: null,
};

export const DEMO_NOTIFICATIONS = [
  { id: 'n1', title: 'Featured Fortnite bundle approved', time: '5m ago' },
  { id: 'n2', title: 'New top-up discount active on Genshin', time: '42m ago' },
  { id: 'n3', title: 'ADM Studio is enabled for preview', time: '2h ago' },
];

export const DEMO_MESSAGES = [
  {
    id: 'm1',
    sender: 'OGGAMES Support',
    snippet: 'Typical response time is between 8 and 20 minutes.',
    time: '12m ago',
  },
  {
    id: 'm2',
    sender: 'Premium Seller',
    snippet: 'All featured showcase items are verified & Approved.',
    time: '1h ago',
  },
];

// Pools for the automatic/manual review generator (mix of photo & no-photo users)
const REVIEWER_POOL: { name: string; avatarUrl: string | null }[] = [
  { name: 'Gabriel Costa', avatarUrl: ASSETS.tacticalSquad },
  { name: 'Mariana Alves', avatarUrl: null },
  { name: 'Bruno Ferreira', avatarUrl: ASSETS.spectralCitadel },
  { name: 'Beatriz Lima', avatarUrl: null },
  { name: 'Pedro Oliveira', avatarUrl: ASSETS.featuredFox },
  { name: 'Larissa Souza', avatarUrl: null },
  { name: 'Thiago Mendes', avatarUrl: ASSETS.skyObelisk },
  { name: 'Juliana Dias', avatarUrl: null },
  { name: 'Henrique Gomes', avatarUrl: ASSETS.astralPortal },
  { name: 'Carla Martins', avatarUrl: null },
  { name: 'Daniel Ribeiro', avatarUrl: null },
  { name: 'Aline Castro', avatarUrl: ASSETS.heroCrimson },
];

const REVIEW_COMMENTS = [
  'Chegou em menos de 10 minutos, exatamente como anunciado. Recomendo demais!',
  'Entrega rápida e atendimento muito atencioso. Vou comprar novamente.',
  'Everything worked smoothly on the first try. Very reliable seller!',
  'Recarga caiu na hora sem complicação, preço excelente.',
  'Código válido e suporte super ágil. Nota máxima!',
  'Super fast confirmation and clear step-by-step instructions.',
  'Ótima experiência de compra, tudo aprovado e seguro.',
  'Received the exact bundle shown in the spotlight panel. Loved it!',
  'Rápido, seguro e sem dor de cabeça. Recomendo a loja.',
];

export function generateRandomReview(
  game: string,
  itemTitle: string
): ProductReview & { game: string; itemTitle: string } {
  const reviewer = REVIEWER_POOL[Math.floor(Math.random() * REVIEWER_POOL.length)];
  const comment = REVIEW_COMMENTS[Math.floor(Math.random() * REVIEW_COMMENTS.length)];
  const rating = Math.random() > 0.2 ? 5 : 4;
  const initials = reviewer.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return {
    id: `rev-auto-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    author: reviewer.name,
    avatarInitials: initials,
    avatarUrl: reviewer.avatarUrl,
    rating,
    comment,
    createdAt: 'Just now',
    game,
    itemTitle,
  };
}
