export type CategoryKey =
  | 'home'
  | 'accounts'
  | 'items'
  | 'topups'
  | 'coins'
  | 'giftcards';

export type ProductCategoryLabel =
  | 'ACCOUNTS'
  | 'IN-GAME ITEMS'
  | 'TOP-UPS'
  | 'GAME COINS'
  | 'GIFT CARDS';

export type FeatureBarTone = 'gold' | 'silver' | 'violet' | 'teal';

export interface HighlightFeature {
  label: string;
  value: string;
  tone: FeatureBarTone;
}

export interface ProductReview {
  id: string;
  author: string;
  avatarInitials: string;
  /** Optional photo; some reviewers intentionally have no avatar photo. */
  avatarUrl?: string | null;
  rating: number;
  comment: string;
  createdAt: string;
  game?: string;
  itemTitle?: string;
}

export interface MarketplaceProduct {
  id: string;
  category: Exclude<CategoryKey, 'home'>;
  categoryTag: ProductCategoryLabel;
  game: string;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  imagePosition?: string;
  imageFilter?: string;
  sellerName: string;
  approved: boolean;
  /** Accounts strictly omit star ratings per marketplace rules. */
  showRating: boolean;
  /** Controls whether automatic random reviews may be posted to this product (never true for accounts). */
  allowRandomReviews: boolean;
  rating: number;
  likes: number;
  summaryLine: string;
  responseTime: string;
  description: string;
  featuredBarItems: HighlightFeature[];
  reviews: ProductReview[];
  activeNow?: boolean;
  /** Marks this listing as the default best/spotlight item for its game/category. */
  isGameSpotlight?: boolean;
  /** Marks this listing as the global Home spotlight when nothing else is selected. */
  isHomeSpotlight?: boolean;
  isDemo?: boolean;
}

export interface BannerSlide {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imagePosition?: string;
  overlayGradient?: string;
  targetCategory?: CategoryKey;
}

export interface DemoUserProfile {
  name: string;
  level: number;
  xpCurrent: number;
  xpNext: number;
  purchases: number;
  topups: number;
  avatarUrl: string | null;
}

export interface BrandSettings {
  siteName: string;
  logoUrl: string | null;
  adminEmail: string;
}

export interface ReviewScheduleSettings {
  enabled: boolean;
  intervalMinutes: 5 | 20 | 30;
  targetProductId: string; // 'all' or specific product ID
  lastRunAt: number | null;
}

export interface PersistedStoreState {
  products: MarketplaceProduct[];
  banners: BannerSlide[];
  games: string[];
  brand: BrandSettings;
  userProfile: DemoUserProfile;
  communityReviews: (ProductReview & { game: string; itemTitle: string })[];
  favoriteIds: string[];
  reviewSchedule: ReviewScheduleSettings;
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string | null;
  titleSnapshot: string;
  categorySnapshot: Exclude<CategoryKey, 'home'>;
  gameSnapshot: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: string;
  currency: string;
  totalAmount: number;
  notes: string;
  createdAt: string;
  items: OrderItemRecord[];
}

export interface AccountCredentialsRecord {
  productId: string;
  loginIdentifier: string;
  secretPassword: string;
  recoveryInfo: string;
  extraNotes: string;
}

export const SITE_URL = 'https://oggames.shop';

export const ADMIN_EMAILS = [
  'soueupa008@gmail.com',
  'colorfulcreations086@gmail.com',
] as const;

