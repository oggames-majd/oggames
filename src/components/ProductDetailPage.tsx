import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Clock,
  Heart,
  Loader2,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Star,
  Zap,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import type { FeatureBarTone, MarketplaceProduct, ProductReview } from '../types/marketplace';

interface ProductDetailPageProps {
  product: MarketplaceProduct;
  isFavorited: boolean;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onBack: () => void;
  onToggleFavorite: (id: string) => void;
  onAddReview: (productId: string, review: Omit<ProductReview, 'id' | 'createdAt'>) => void;
  currentUserName: string;
  currentUserAvatar: string | null;
}

const BAR_STYLES: Record<FeatureBarTone, string> = {
  gold: 'bg-gradient-to-r from-[#f39b08] to-[#f9b92f] text-white',
  silver: 'bg-gradient-to-r from-[#8b8a99] to-[#aaa9b7] text-white',
  violet: 'bg-gradient-to-r from-[#623ae6] to-[#7c53f5] text-white',
  teal: 'bg-gradient-to-r from-[#21ab91] to-[#2bcba9] text-white',
};

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  isFavorited,
  isAuthenticated,
  onRequireAuth,
  onBack,
  onToggleFavorite,
  onAddReview,
  currentUserName,
  currentUserAvatar,
}) => {
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5);
  const [quantity, setQuantity] = useState(1);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Strict rule: unique Accounts NEVER display ratings or comments and are single-unit
  const isAccount = product.category === 'accounts';
  const showReviews = !isAccount && product.showRating;
  const effectiveQty = isAccount ? 1 : quantity;
  const totalAmount = Number((product.price * effectiveQty).toFixed(2));

  const handleCheckout = async () => {
    setCheckoutError(null);

    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setCheckoutError('Ligação ao Supabase indisponível neste ambiente.');
      return;
    }

    setCheckoutLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        url?: string;
        error?: string;
      }>('criar-checkout', {
        body: {
          productId: product.id,
          quantity: effectiveQty,
          returnOrigin: window.location.origin,
        },
      });

      if (error) {
        let serverMessage = 'Não foi possível iniciar o pagamento.';
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === 'function') {
          const payload = (await ctx.json().catch(() => null)) as { error?: string } | null;
          if (payload?.error) serverMessage = payload.error;
        } else if (error.message) {
          serverMessage = error.message;
        }
        setCheckoutError(serverMessage);
        return;
      }

      if (data?.error) {
        setCheckoutError(data.error);
        return;
      }

      const hostedUrl = data?.url;
      if (typeof hostedUrl !== 'string' || !hostedUrl.startsWith('https://')) {
        setCheckoutError('A Railbed não devolveu um endereço de pagamento seguro.');
        return;
      }

      window.location.assign(hostedUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro inesperado ao iniciar o checkout.';
      setCheckoutError(msg);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = comment.trim();
    if (!trimmed) return;
    const initials = currentUserName
      .split(' ')
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    onAddReview(product.id, {
      author: currentUserName,
      avatarInitials: initials || 'PO',
      avatarUrl: currentUserAvatar,
      rating,
      comment: trimmed,
    });
    setComment('');
  };

  return (
    <div className="w-full max-w-[1040px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-5 pb-28 sm:pb-12 animate-reconstruct">
      {/* Top breadcrumb bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-3.5 rounded-[9px] bg-[#1e1747] hover:bg-[#2d236b] border border-[#5239c4] text-[12.5px] font-semibold text-white flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#f5a623]" />
          <span>Back to Listings</span>
        </button>

        <div className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-wider">
          <span className="px-2.5 py-1 rounded-[6px] bg-[#623be6] text-white">
            {product.categoryTag}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#151130] border border-[#f5a623] text-white">
            {product.game}
          </span>
        </div>
      </div>

      {/* Main sales card container */}
      <div className="rounded-[16px] bg-[#161233] border-[1.5px] border-[#573cd4] overflow-hidden shadow-[0_18px_48px_rgba(6,3,20,0.75)]">
        {/* Hero image showcase */}
        <div className="relative h-[220px] sm:h-[300px] lg:h-[340px] w-full overflow-hidden bg-[#21184c]">
          <img
            src={product.imageUrl}
            alt={product.title}
            referrerPolicy="no-referrer"
            style={{
              objectPosition: product.imagePosition || 'center 22%',
              filter: product.imageFilter || undefined,
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161233] via-[#161233]/25 to-transparent" />

          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
            className={`absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg ${
              isFavorited
                ? 'bg-[#e84a7f] text-white'
                : 'bg-[#f5a623] hover:bg-[#ffba3c] text-white'
            }`}
          >
            <Heart className="w-5 h-5 fill-white" />
          </button>
        </div>

        {/* Content body */}
        <div className="px-4 sm:px-7 pb-7 -mt-6 relative z-10">
          {/* Header title + seller + price summary */}
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[#2f2563]">
            <div className="flex-1 min-w-0">
              <h1 className="text-[20px] sm:text-[24px] font-bold text-white leading-snug">
                {product.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-[12.5px]">
                <span className="flex items-center gap-1.5 text-[#f5a623] font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  {product.sellerName}
                </span>
                <span className="flex items-center gap-1 text-[#28c79c] font-semibold">
                  <BadgeCheck className="w-4 h-4" />
                  Approved
                </span>
                <span className="flex items-center gap-1.5 text-[#cbc3f4] tabular-nums">
                  <Clock className="w-4 h-4 text-[#f5a623]" />
                  Avg. Response: <strong className="text-[#f5a623]">{product.responseTime}</strong>
                </span>
                <span className="flex items-center gap-1 text-[#9e8ef5] tabular-nums">
                  <Heart className="w-3.5 h-3.5 fill-[#7b5cff] text-[#7b5cff]" />
                  {product.likes + (isFavorited ? 1 : 0)}
                </span>
              </div>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-1 shrink-0 bg-[#1f184a] border border-[#4a36a3] rounded-[12px] px-4 py-2.5">
              <span className="text-[11px] uppercase tracking-wider text-[#b5addf] font-semibold">
                Price
              </span>
              <span className="text-[24px] font-extrabold text-white tabular-nums leading-none">
                {product.price} {product.currency}
              </span>
            </div>
          </div>

          {/* Highlighted Characteristics Bars */}
          <section className="mt-5">
            <h2 className="text-[15px] font-bold text-white mb-3 flex items-center gap-1.5">
              <span>Highlighted Characteristics</span>
              <span aria-hidden="true" className="text-[#f5a623]">»</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.featuredBarItems.map((item, idx) => (
                <div
                  key={`${product.id}-detail-${item.label}-${idx}`}
                  style={{ animationDelay: `${idx * 40}ms` }}
                  className={`animate-bar-in h-[42px] px-4 rounded-full flex items-center justify-between text-[13.5px] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ${
                    BAR_STYLES[item.tone]
                  }`}
                >
                  <span className="truncate pr-2">{item.label}</span>
                  <span className="font-bold tabular-nums whitespace-nowrap">{item.value}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Full Description */}
          <section className="mt-6">
            <h2 className="text-[15px] font-bold text-white mb-2 flex items-center gap-1.5">
              <span>Product Description</span>
              <span aria-hidden="true" className="text-[#f5a623]">»</span>
            </h2>
            <p className="text-[13.5px] text-[#c2bbee] leading-[1.68] whitespace-pre-line">
              {product.description}
            </p>
          </section>

          {/* Reviews & Comments ONLY for non-Account listings */}
          {showReviews ? (
            <section className="mt-7 pt-5 border-t border-[#2f2563]">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-[15px] font-bold text-white flex items-center gap-1.5">
                  <span>Customer Reviews & Comments</span>
                  <span aria-hidden="true" className="text-[#f5a623]">»</span>
                </h2>
                <span className="text-[12px] text-[#9f96d4] tabular-nums">
                  {product.reviews.length} review{product.reviews.length === 1 ? '' : 's'}
                </span>
              </div>

              <form
                onSubmit={handleSubmitReview}
                className="mb-4 p-3.5 rounded-[12px] bg-[#1e1747] border border-[#3e2f87] space-y-2.5"
              >
                <div className="flex items-center gap-1">
                  <span className="text-[12px] text-[#c4bceb] mr-2">Rate this product:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          n <= rating ? 'text-[#f5a623] fill-[#f5a623]' : 'text-[#433487]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Write your comment about this product..."
                    className="flex-1 h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#3e2e87] focus:border-[#f5a623] text-[12.5px] text-white placeholder-[#7f76b3] outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-[8px] bg-[#623be6] hover:bg-[#734df5] text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {product.reviews.length > 0 ? (
                  product.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-[10px] bg-[#1f1847] border border-[#352778]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#5b35e0] overflow-hidden text-white text-[10.5px] font-bold flex items-center justify-center shrink-0">
                            {rev.avatarUrl ? (
                              <img
                                src={rev.avatarUrl}
                                alt={rev.author}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              rev.avatarInitials
                            )}
                          </div>
                          <span className="text-[12.5px] font-semibold text-white">
                            {rev.author}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3 h-3 ${
                                  s <= rev.rating
                                    ? 'text-[#f5a623] fill-[#f5a623]'
                                    : 'text-[#392d73]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-[#9b92cf]">{rev.createdAt}</span>
                      </div>
                      <p className="text-[12.5px] text-[#d2cbf5] mt-1.5 leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-[12.5px] text-[#9a91cc] py-3">
                    No comments yet. Be the first to review this product.
                  </p>
                )}
              </div>
            </section>
          ) : (
            <section className="mt-6 pt-4 border-t border-[#2f2563]">
              <p className="text-[12.5px] text-[#9f96d4]">
                Unique single-unit account listing — ratings and comments are disabled for Accounts.
              </p>
            </section>
          )}

          {/* Trust & Buyer Assurance Strip */}
          <section
            aria-label="Garantias da compra"
            className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#1c1542] border border-[#4a36a3]/80">
              <div className="w-9 h-9 rounded-[9px] bg-[#f5a623]/15 border border-[#f5a623]/40 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#f5a623]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-white leading-snug">
                  Compre com segurança
                </p>
                <p className="text-[11.5px] text-[#b4addb] leading-relaxed mt-0.5">
                  Pedido protegido com acompanhamento seguro do início ao fim.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#1c1542] border border-[#4a36a3]/80">
              <div className="w-9 h-9 rounded-[9px] bg-[#6d45f5]/20 border border-[#8f70ff]/45 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-[#a78bfa]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-white leading-snug">
                  Entrega rápida
                </p>
                <p className="text-[11.5px] text-[#b4addb] leading-relaxed mt-0.5">
                  Envio ágil após confirmação, média de {product.responseTime}.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#1c1542] border border-[#4a36a3]/80">
              <div className="w-9 h-9 rounded-[9px] bg-[#28c79c]/15 border border-[#28c79c]/40 flex items-center justify-center shrink-0">
                <BadgeCheck className="w-5 h-5 text-[#28c79c]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-white leading-snug">
                  Conta verificada e sua assistência
                </p>
                <p className="text-[11.5px] text-[#b4addb] leading-relaxed mt-0.5">
                  Anúncio aprovado com suporte dedicado após a compra.
                </p>
              </div>
            </div>
          </section>

          {/* Bottom Purchase Action Bar — Railbed Hosted Checkout */}
          <div className="mt-5 pt-5 border-t border-[#3b2c82]">
            {checkoutError && (
              <div
                role="alert"
                className="mb-4 px-4 py-3 rounded-[10px] bg-[#3b152a] border border-[#e84a7f]/60 text-[12.5px] text-[#ffd4e3] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-[#ff6f9e] shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <p className="text-[12px] text-[#b4addb]">
                    Pagamento seguro via Railbed (USD) · Resposta média: {product.responseTime}
                  </p>
                  <p className="text-[22px] font-extrabold text-white tabular-nums mt-0.5">
                    {totalAmount.toFixed(2)} USD
                  </p>
                </div>

                {!isAccount && (
                  <div className="flex items-center gap-1.5 rounded-full bg-[#1f184a] border border-[#4a36a3] p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={checkoutLoading || quantity <= 1}
                      aria-label="Diminuir quantidade"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white hover:bg-[#312673] disabled:opacity-40 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="min-w-[26px] text-center text-[13px] font-bold text-white tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                      disabled={checkoutLoading || quantity >= 100}
                      aria-label="Aumentar quantidade"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white hover:bg-[#312673] disabled:opacity-40 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCheckout()}
                disabled={checkoutLoading}
                className="h-12 px-8 rounded-full text-[15px] font-bold flex items-center justify-center gap-2 shrink-0 bg-gradient-to-r from-[#f39b08] to-[#f9b92f] hover:from-[#ffa81a] hover:to-[#ffc648] text-white cursor-pointer shadow-[0_10px_24px_rgba(245,166,35,0.28)] active:scale-[0.98] disabled:opacity-70 disabled:cursor-wait transition-all"
              >
                {checkoutLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>A abrir checkout...</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-5 h-5" />
                    <span>{isAuthenticated ? 'Comprar agora' : 'Entrar para comprar'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
