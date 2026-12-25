import { supabase } from './supabaseClient';
import type {
  AccountCredentialsRecord,
  BannerSlide,
  BrandSettings,
  CategoryKey,
  DemoUserProfile,
  HighlightFeature,
  MarketplaceOrder,
  MarketplaceProduct,
  OrderItemRecord,
  OrderStatus,
  ProductCategoryLabel,
  ProductReview,
} from '../types/marketplace';

interface ProductRow {
  id: string;
  category: Exclude<CategoryKey, 'home'>;
  category_tag: ProductCategoryLabel;
  game: string;
  title: string;
  price: number;
  currency: string;
  image_url: string;
  image_position: string | null;
  image_filter: string | null;
  seller_name: string;
  approved: boolean;
  show_rating: boolean;
  allow_random_reviews: boolean;
  rating: number;
  likes: number;
  summary_line: string;
  response_time: string;
  description: string;
  featured_bar_items: HighlightFeature[] | null;
  active_now: boolean;
  is_game_spotlight: boolean;
  is_home_spotlight: boolean;
  whatsapp_url?: string | null;
  telegram_url?: string | null;
  warranty_label?: string | null;
  important_note?: string | null;
  is_sold?: boolean | null;
}

interface ReviewRow {
  id: string;
  product_id: string | null;
  author: string;
  avatar_initials: string;
  avatar_url: string | null;
  rating: number;
  comment: string;
  game: string;
  item_title: string;
  created_at: string;
}

interface BannerRow {
  id: string;
  title: string;
  subtitle: string;
  image_url: string;
  image_position: string | null;
  overlay_gradient: string | null;
  target_category: CategoryKey | null;
  slot?: BannerSlide['slot'] | null;
  target_categories?: CategoryKey[] | null;
  target_games?: string[] | null;
}

interface OrderRow {
  id: string;
  order_number: string;
  user_id: string;
  status: OrderStatus;
  payment_status: string;
  currency: string;
  total_amount: number;
  notes: string;
  created_at: string;
  order_items?: Array<{
    id: string;
    order_id: string;
    product_id: string | null;
    title_snapshot: string;
    category_snapshot: Exclude<CategoryKey, 'home'>;
    game_snapshot: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
}

export type StorageBucketName = 'product-images' | 'banners' | 'avatars';

const ALLOWED_IMAGE_TYPES: Record<StorageBucketName, string[]> = {
  'product-images': ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  banners: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  avatars: ['image/jpeg', 'image/png', 'image/webp'],
};

const MAX_FILE_BYTES: Record<StorageBucketName, number> = {
  'product-images': 5 * 1024 * 1024,
  banners: 8 * 1024 * 1024,
  avatars: 2 * 1024 * 1024,
};

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Agora mesmo';
  if (diffMin < 60) return `${diffMin} min atrás`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} h atrás`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} d atrás`;
}

function mapProductFromRow(row: ProductRow, reviews: ProductReview[]): MarketplaceProduct {
  const isAccount = row.category === 'accounts';
  return {
    id: row.id,
    category: row.category,
    categoryTag: row.category_tag,
    game: row.game,
    title: row.title,
    price: Number(row.price),
    currency: row.currency,
    imageUrl: row.image_url,
    imagePosition: row.image_position || undefined,
    imageFilter: row.image_filter || undefined,
    sellerName: row.seller_name,
    approved: row.approved,
    // Strictly accounts cannot have ratings/comments; every other category allows them!
    showRating: !isAccount,
    allowRandomReviews: !isAccount && row.allow_random_reviews,
    rating: isAccount ? 0 : row.rating || 5,
    likes: row.likes,
    summaryLine: row.summary_line,
    responseTime: row.response_time,
    description: row.description,
    featuredBarItems: Array.isArray(row.featured_bar_items) ? row.featured_bar_items : [],
    reviews: isAccount ? [] : reviews,
    activeNow: row.active_now,
    isGameSpotlight: row.is_game_spotlight,
    isHomeSpotlight: row.is_home_spotlight,
    whatsappUrl: row.whatsapp_url || undefined,
    telegramUrl: row.telegram_url || undefined,
    warrantyLabel: row.warranty_label || undefined,
    importantNote: row.important_note || undefined,
    isSold: Boolean(row.is_sold),
  };
}

function mapProductToBaseRow(p: MarketplaceProduct): Omit<
  ProductRow,
  'whatsapp_url' | 'telegram_url' | 'warranty_label' | 'important_note' | 'is_sold'
> {
  const isAccount = p.category === 'accounts';
  return {
    id: p.id,
    category: p.category,
    category_tag: p.categoryTag,
    game: p.game,
    title: p.title,
    price: p.price,
    currency: p.currency,
    image_url: p.imageUrl,
    image_position: p.imagePosition || 'center 25%',
    image_filter: p.imageFilter || null,
    seller_name: p.sellerName,
    approved: p.approved,
    show_rating: !isAccount,
    allow_random_reviews: isAccount ? false : Boolean(p.allowRandomReviews),
    rating: isAccount ? 0 : p.rating,
    likes: p.likes,
    summary_line: p.summaryLine,
    response_time: p.responseTime,
    description: p.description,
    featured_bar_items: p.featuredBarItems,
    active_now: Boolean(p.activeNow ?? true),
    is_game_spotlight: Boolean(p.isGameSpotlight),
    is_home_spotlight: Boolean(p.isHomeSpotlight),
  };
}

function mapProductToRow(p: MarketplaceProduct): ProductRow {
  return {
    ...mapProductToBaseRow(p),
    whatsapp_url: p.whatsappUrl?.trim() || '',
    telegram_url: p.telegramUrl?.trim() || '',
    warranty_label: p.warrantyLabel?.trim() || 'Garantia verificada',
    important_note: p.importantNote?.trim() || '',
    is_sold: Boolean(p.isSold),
  };
}

function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    msg.includes('column') && msg.includes('does not exist') ||
    msg.includes('could not find the')
  );
}

function mapOrderFromRow(row: OrderRow): MarketplaceOrder {
  const items: OrderItemRecord[] = Array.isArray(row.order_items)
    ? row.order_items.map((item) => ({
        id: item.id,
        orderId: item.order_id,
        productId: item.product_id,
        titleSnapshot: item.title_snapshot,
        categorySnapshot: item.category_snapshot,
        gameSnapshot: item.game_snapshot,
        unitPrice: Number(item.unit_price),
        quantity: Number(item.quantity),
        lineTotal: Number(item.line_total),
      }))
    : [];

  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    status: row.status,
    paymentStatus: row.payment_status,
    currency: row.currency,
    totalAmount: Number(row.total_amount),
    notes: row.notes || '',
    createdAt: row.created_at,
    items,
  };
}

export async function checkIsAdmin(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.rpc('is_admin');
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function fetchMyProfile(userId: string): Promise<DemoUserProfile | null> {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('display_name, avatar_url, level, xp_current, xp_next, purchases, topups')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return {
      name: data.display_name || 'Player',
      avatarUrl: data.avatar_url || null,
      level: Number(data.level || 1),
      xpCurrent: Number(data.xp_current || 0),
      xpNext: Number(data.xp_next || 300),
      purchases: Number(data.purchases || 0),
      topups: Number(data.topups || 0),
    };
  } catch {
    return null;
  }
}

export async function updateMyProfile(
  userId: string,
  updates: { displayName?: string; avatarUrl?: string | null }
): Promise<{ error: string | null }> {
  if (!supabase || !userId) return { error: 'Sessão não iniciada.' };
  const payload: Record<string, unknown> = {};
  if (typeof updates.displayName === 'string') {
    payload.display_name = updates.displayName.trim().slice(0, 60) || 'Player';
  }
  if (updates.avatarUrl !== undefined) {
    payload.avatar_url = updates.avatarUrl;
  }

  const { error } = await supabase.from('profiles').update(payload).eq('id', userId);
  return { error: error ? error.message : null };
}

export async function uploadStoreImage(
  bucket: StorageBucketName,
  file: File,
  folderPrefix?: string
): Promise<{ url: string | null; error: string | null }> {
  if (!supabase) return { url: null, error: 'Supabase não está configurado.' };

  const allowedTypes = ALLOWED_IMAGE_TYPES[bucket];
  if (!allowedTypes.includes(file.type)) {
    return {
      url: null,
      error: `Formato não permitido. Use: ${allowedTypes.map((t) => t.replace('image/', '')).join(', ')}.`,
    };
  }

  if (file.size > MAX_FILE_BYTES[bucket]) {
    const limitMb = Math.round(MAX_FILE_BYTES[bucket] / (1024 * 1024));
    return { url: null, error: `A imagem excede o limite de ${limitMb} MB.` };
  }

  const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${safeExt}`;
  const cleanPrefix = folderPrefix ? folderPrefix.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const storagePath = cleanPrefix ? `${cleanPrefix}/${uniqueName}` : uniqueName;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    return { url: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return { url: data.publicUrl, error: null };
}

export async function fetchSupabaseStoreData(): Promise<{
  products: MarketplaceProduct[] | null;
  banners: BannerSlide[] | null;
  games: string[] | null;
  brand: BrandSettings | null;
  communityReviews: (ProductReview & { game: string; itemTitle: string })[] | null;
}> {
  if (!supabase) {
    return {
      products: null,
      banners: null,
      games: null,
      brand: null,
      communityReviews: null,
    };
  }

  try {
    const [productsRes, reviewsRes, bannersRes, gamesRes, brandRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      supabase.from('banners').select('*').order('sort_order', { ascending: true }),
      supabase.from('games').select('name').order('name', { ascending: true }),
      supabase.from('brand_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    const rawReviews: ReviewRow[] = !reviewsRes.error && reviewsRes.data ? reviewsRes.data : [];
    const reviewsByProduct = new Map<string, ProductReview[]>();
    const communityReviews: (ProductReview & { game: string; itemTitle: string })[] = [];

    for (const r of rawReviews) {
      const mapped = {
        id: r.id,
        author: r.author,
        avatarInitials: r.avatar_initials,
        avatarUrl: r.avatar_url,
        rating: r.rating,
        comment: r.comment,
        createdAt: formatRelativeTime(r.created_at),
        game: r.game,
        itemTitle: r.item_title,
      };
      communityReviews.push(mapped);
      if (r.product_id) {
        const list = reviewsByProduct.get(r.product_id) || [];
        list.push(mapped);
        reviewsByProduct.set(r.product_id, list);
      }
    }

    const products =
      !productsRes.error && productsRes.data && productsRes.data.length > 0
        ? (productsRes.data as ProductRow[]).map((row) =>
            mapProductFromRow(row, reviewsByProduct.get(row.id) || [])
          )
        : null;

    const banners =
      !bannersRes.error && bannersRes.data && bannersRes.data.length > 0
        ? (bannersRes.data as BannerRow[]).map((b) => ({
            id: b.id,
            title: b.title,
            subtitle: b.subtitle,
            imageUrl: b.image_url,
            imagePosition: b.image_position || 'center',
            overlayGradient: b.overlay_gradient || undefined,
            targetCategory: b.target_category || undefined,
            slot: b.slot || undefined,
            targetCategories: Array.isArray(b.target_categories) ? b.target_categories : [],
            targetGames: Array.isArray(b.target_games) ? b.target_games : [],
          }))
        : null;

    const games =
      !gamesRes.error && gamesRes.data && gamesRes.data.length > 0
        ? gamesRes.data.map((g: { name: string }) => g.name)
        : null;

    const brandRow = brandRes.data as
      | {
          site_name: string;
          logo_url: string | null;
          admin_email: string;
          twitter_url?: string | null;
          default_whatsapp_url?: string | null;
          default_telegram_url?: string | null;
          support_note?: string | null;
        }
      | null;

    const brand =
      !brandRes.error && brandRow
        ? {
            siteName: brandRow.site_name,
            logoUrl: brandRow.logo_url,
            adminEmail: brandRow.admin_email,
            twitterUrl: brandRow.twitter_url || undefined,
            defaultWhatsappUrl: brandRow.default_whatsapp_url || undefined,
            defaultTelegramUrl: brandRow.default_telegram_url || undefined,
            supportNote: brandRow.support_note || undefined,
          }
        : null;

    return {
      products,
      banners,
      games,
      brand,
      communityReviews: rawReviews.length > 0 ? communityReviews : null,
    };
  } catch (err) {
    console.error('Supabase fetch failed:', err);
    return {
      products: null,
      banners: null,
      games: null,
      brand: null,
      communityReviews: null,
    };
  }
}

export async function dbUpsertProduct(
  product: MarketplaceProduct
): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  let { error } = await supabase.from('products').upsert(mapProductToRow(product));
  if (isMissingColumnError(error)) {
    const fallback = await supabase.from('products').upsert(mapProductToBaseRow(product));
    error = fallback.error;
  }
  if (error) console.error('Supabase upsert product error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbDeleteProduct(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) console.error('Supabase delete product error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbToggleRandomReviews(
  id: string,
  allow: boolean
): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase
    .from('products')
    .update({ allow_random_reviews: allow })
    .eq('id', id);
  if (error) console.error('Supabase update random reviews error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbInsertBanner(
  banner: BannerSlide,
  sortOrder = 0
): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const basePayload = {
    id: banner.id,
    title: banner.title,
    subtitle: banner.subtitle,
    image_url: banner.imageUrl,
    image_position: banner.imagePosition || 'center',
    overlay_gradient: banner.overlayGradient || null,
    target_category: banner.targetCategory || 'accounts',
    sort_order: sortOrder,
  };
  let { error } = await supabase.from('banners').upsert({
    ...basePayload,
    slot: banner.slot || 'main',
    target_categories: banner.targetCategories || [],
    target_games: banner.targetGames || [],
  });
  if (isMissingColumnError(error)) {
    const fallback = await supabase.from('banners').upsert(basePayload);
    error = fallback.error;
  }
  if (error) console.error('Supabase insert banner error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbDeleteBanner(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('banners').delete().eq('id', id);
  if (error) console.error('Supabase delete banner error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbUpdateBrand(brand: BrandSettings): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const basePayload = {
    site_name: brand.siteName,
    logo_url: brand.logoUrl,
    updated_at: new Date().toISOString(),
  };
  let { error } = await supabase
    .from('brand_settings')
    .update({
      ...basePayload,
      twitter_url: brand.twitterUrl?.trim() || '',
      default_whatsapp_url: brand.defaultWhatsappUrl?.trim() || '',
      default_telegram_url: brand.defaultTelegramUrl?.trim() || '',
      support_note: brand.supportNote?.trim() || '',
    })
    .eq('id', 1);
  if (isMissingColumnError(error)) {
    const fallback = await supabase.from('brand_settings').update(basePayload).eq('id', 1);
    error = fallback.error;
  }
  if (error) console.error('Supabase update brand error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbAddGame(name: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('games').upsert({ name }, { onConflict: 'name' });
  if (error) console.error('Supabase add game error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbRemoveGame(name: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('games').delete().eq('name', name);
  if (error) console.error('Supabase remove game error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbInsertReview(
  review: ProductReview & { game: string; itemTitle: string },
  productId: string | null
): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  if (!productId) {
    return { error: 'Selecione um produto válido para publicar a avaliação.' };
  }
  const { error } = await supabase.from('reviews').insert({
    id: review.id,
    product_id: productId,
    author: review.author,
    avatar_initials: review.avatarInitials,
    avatar_url: review.avatarUrl || null,
    rating: review.rating,
    comment: review.comment,
    game: review.game,
    item_title: review.itemTitle,
  });
  if (error) console.error('Supabase insert review error:', error.message);
  return { error: error ? error.message : null };
}

export async function dbDeleteReview(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) console.error('Supabase delete review error:', error.message);
  return { error: error ? error.message : null };
}

// =============================================================================
// PRIVATE ACCOUNT CREDENTIALS (ADMIN ONLY VIA RLS)
// =============================================================================

export async function fetchAccountCredentialsAdmin(
  productId: string
): Promise<{ data: AccountCredentialsRecord | null; error: string | null }> {
  if (!supabase || !productId) return { data: null, error: null };
  const { data, error } = await supabase
    .from('account_credentials')
    .select('product_id, login_identifier, secret_password, recovery_info, extra_notes')
    .eq('product_id', productId)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: null };

  return {
    data: {
      productId: data.product_id,
      loginIdentifier: data.login_identifier || '',
      secretPassword: data.secret_password || '',
      recoveryInfo: data.recovery_info || '',
      extraNotes: data.extra_notes || '',
    },
    error: null,
  };
}

export async function upsertAccountCredentialsAdmin(
  record: AccountCredentialsRecord
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase não configurado.' };
  const { error } = await supabase.from('account_credentials').upsert({
    product_id: record.productId,
    login_identifier: record.loginIdentifier.trim(),
    secret_password: record.secretPassword,
    recovery_info: record.recoveryInfo.trim(),
    extra_notes: record.extraNotes.trim(),
    updated_at: new Date().toISOString(),
  });
  return { error: error ? error.message : null };
}

// =============================================================================
// ORDERS (CLIENT READ OWN / ADMIN READ & UPDATE STATUS)
// =============================================================================

export async function fetchMyOrders(userId: string): Promise<MarketplaceOrder[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, user_id, status, payment_status, currency, total_amount, notes, created_at, order_items(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return (data as OrderRow[]).map(mapOrderFromRow);
}

export async function fetchAllOrdersAdmin(): Promise<{
  orders: MarketplaceOrder[];
  error: string | null;
}> {
  if (!supabase) return { orders: [], error: 'Supabase não configurado.' };
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, user_id, status, payment_status, currency, total_amount, notes, created_at, order_items(*)')
    .order('created_at', { ascending: false });

  if (error) return { orders: [], error: error.message };
  return { orders: ((data || []) as OrderRow[]).map(mapOrderFromRow), error: null };
}

export async function updateOrderStatusAdmin(
  orderId: string,
  status: OrderStatus
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase não configurado.' };
  const { error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId);
  return { error: error ? error.message : null };
}

export async function dbSeedDemoCatalog(
  products: MarketplaceProduct[],
  banners: BannerSlide[],
  games: string[],
  brand: BrandSettings
): Promise<boolean> {
  if (!supabase) return false;
  try {
    await dbUpdateBrand(brand);
    for (const g of games) await dbAddGame(g);
    for (let i = 0; i < banners.length; i++) await dbInsertBanner(banners[i], i);
    for (const p of products) await dbUpsertProduct(p);
    return true;
  } catch (err) {
    console.error('Supabase seed error:', err);
    return false;
  }
}
