import { supabase } from './supabaseClient';
import type {
  BannerSlide,
  BrandSettings,
  CategoryKey,
  HighlightFeature,
  MarketplaceProduct,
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
}

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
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
    showRating: !isAccount && row.show_rating,
    allowRandomReviews: !isAccount && row.allow_random_reviews,
    rating: isAccount ? 0 : row.rating,
    likes: row.likes,
    summaryLine: row.summary_line,
    responseTime: row.response_time,
    description: row.description,
    featuredBarItems: Array.isArray(row.featured_bar_items) ? row.featured_bar_items : [],
    reviews: isAccount ? [] : reviews,
    activeNow: row.active_now,
    isGameSpotlight: row.is_game_spotlight,
    isHomeSpotlight: row.is_home_spotlight,
  };
}

function mapProductToRow(p: MarketplaceProduct): ProductRow {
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
          }))
        : null;

    const games =
      !gamesRes.error && gamesRes.data && gamesRes.data.length > 0
        ? gamesRes.data.map((g: { name: string }) => g.name)
        : null;

    const brand =
      !brandRes.error && brandRes.data
        ? {
            siteName: brandRes.data.site_name,
            logoUrl: brandRes.data.logo_url,
            adminEmail: brandRes.data.admin_email,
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

export async function dbUpsertProduct(product: MarketplaceProduct): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('products').upsert(mapProductToRow(product));
  if (error) console.error('Supabase upsert product error:', error.message);
}

export async function dbDeleteProduct(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) console.error('Supabase delete product error:', error.message);
}

export async function dbToggleRandomReviews(id: string, allow: boolean): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('products')
    .update({ allow_random_reviews: allow })
    .eq('id', id);
  if (error) console.error('Supabase update random reviews error:', error.message);
}

export async function dbInsertBanner(banner: BannerSlide, sortOrder = 0): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('banners').upsert({
    id: banner.id,
    title: banner.title,
    subtitle: banner.subtitle,
    image_url: banner.imageUrl,
    image_position: banner.imagePosition || 'center',
    overlay_gradient: banner.overlayGradient || null,
    target_category: banner.targetCategory || 'accounts',
    sort_order: sortOrder,
  });
  if (error) console.error('Supabase insert banner error:', error.message);
}

export async function dbDeleteBanner(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('banners').delete().eq('id', id);
  if (error) console.error('Supabase delete banner error:', error.message);
}

export async function dbUpdateBrand(brand: BrandSettings): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('brand_settings').upsert({
    id: 1,
    site_name: brand.siteName,
    logo_url: brand.logoUrl,
    admin_email: brand.adminEmail,
    updated_at: new Date().toISOString(),
  });
  if (error) console.error('Supabase update brand error:', error.message);
}

export async function dbAddGame(name: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('games').upsert({ name }, { onConflict: 'name' });
  if (error) console.error('Supabase add game error:', error.message);
}

export async function dbRemoveGame(name: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('games').delete().eq('name', name);
  if (error) console.error('Supabase remove game error:', error.message);
}

export async function dbInsertReview(
  review: ProductReview & { game: string; itemTitle: string },
  productId: string | null
): Promise<void> {
  if (!supabase) return;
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
}

export async function dbDeleteReview(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) console.error('Supabase delete review error:', error.message);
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
