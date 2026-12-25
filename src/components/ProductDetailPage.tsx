import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  Heart,
  Info,
  Loader2,
  Minus,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Zap,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { getProductShareUrl } from '../lib/safeUrl';
import type { FeatureBarTone, MarketplaceProduct, ProductReview } from '../types/marketplace';

interface ProductDetailPageProps {
  product: MarketplaceProduct;
  isFavorited: boolean;
  isAuthenticated: boolean;
  onRequireAuth: (resumeCheckout?: boolean) => void;
  onBack: () => void;
  onToggleFavorite: (id: string) => void;
  onAddReview: (productId: string, review: Omit<ProductReview, 'id' | 'createdAt'>) => void;
  currentUserName: string;
  currentUserAvatar: string | null;
  storeSupportNote?: string;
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
  storeSupportNote,
}) => {
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5);
  const [quantity, setQuantity] = useState(1);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  // Strict rule: ONLY accounts disable ratings & comments; all other categories allow them!
  const isAccount = product.category === 'accounts';
  const showReviews = !isAccount;
  const effectiveQty = isAccount ? 1 : quantity;
  const totalAmount = Number((product.price * effectiveQty).toFixed(2));
  const isSoldOut = Boolean(product.isSold && isAccount);
  const warrantyText = product.warrantyLabel?.trim() || 'Garantia verificada';
  const importantNoteText =
    product.importantNote?.trim() ||
    storeSupportNote?.trim() ||
    'Para sua segurança: após a confirmação do pagamento, utilize o botão de WhatsApp ou Telegram para receber o produto com o nosso suporte verificado.';

  const handleShare = async () => {
    const shareUrl = getProductShareUrl(product.id);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.title} — OGGAMES`,
          text: `${product.game} • ${product.price} USD`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fallback to clipboard if user cancels native share sheet or browser blocks it
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2600);
  };

  const handleCheckout = async () => {
    setCheckoutError(null);
    if (isSoldOut) return;

    if (!isAuthenticated) {
      onRequireAuth(true);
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
    <div className="w-full max-w-[1220px] mx-auto px-3.5 sm:px-5 lg:px-6 pt-5 pb-14 animate-reconstruct">
      {/* Top breadcrumb + Share bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-3.5 rounded-[9px] bg-[#1e1747] hover:bg-[#2d236b] border border-[#5239c4] text-[12.5px] font-semibold text-white flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#f5a623]" />
          <span>Voltar para todas as ofertas</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="h-9 px-3.5 rounded-[9px] bg-[#1e1747] hover:bg-[#2d236b] border border-[#5a42cc] text-[12.5px] font-semibold text-white flex items-center gap-1.5 transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-4 h-4 text-[#28c79c]" />
                <span className="text-[#8df0d2]">Link copiado!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[#f5a623]" />
                <span>Partilhar</span>
              </>
            )}
          </button>
          <span className="px-2.5 py-1.5 rounded-[7px] bg-[#623be6] text-white text-[11px] font-bold uppercase tracking-wider">
            {product.categoryTag}
          </span>
          <span className="px-3 py-1.5 rounded-full bg-[#151130] border border-[#f5a623] text-white text-[11px] font-bold uppercase tracking-wider">
            {product.game}
          </span>
        </div>
      </div>

      {/* Product Sales Page Title */}
      <h1 className="text-[21px] sm:text-[26px] lg:text-[28px] font-extrabold text-white leading-snug mb-4">
        {product.title}
      </h1>

      {/* 2-Column Layout matching reference screenshot: Image+Details LEFT | Sticky Purchase Box RIGHT */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,66%)_minmax(0,34%)] gap-5 items-start">
        {/* LEFT COLUMN: Product Showcase Image + Specs Bars + Description + Reviews */}
        <div className="min-w-0 space-y-5">
          {/* Framed product image card */}
          <div className="rounded-[16px] bg-[#161233] border-[1.5px] border-[#573cd4] p-3 sm:p-4 shadow-[0_14px_40px_rgba(6,3,20,0.72)]">
            <div className="relative w-full h-[260px] sm:h-[360px] lg:h-[420px] rounded-[12px] overflow-hidden bg-[#100c29] flex items-center justify-center">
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#100c29]/45 via-transparent to-transparent pointer-events-none" />

              {isSoldOut && (
                <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                  <span className="px-6 py-2 rounded-full bg-red-600/90 border border-red-300/60 text-white text-[15px] font-extrabold uppercase tracking-wider shadow-xl">
                    Conta vendida
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorite(product.id)}
                aria-label={isFavorited ? 'Remover dos favoritos' : 'Guardar nos favoritos'}
                title="Guardar nos favoritos"
                className={`absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg ${
                  isFavorited
                    ? 'bg-[#e84a7f] text-white'
                    : 'bg-[#f5a623] hover:bg-[#ffba3c] text-white'
                }`}
              >
                <Heart className="w-5 h-5 fill-white" />
              </button>
            </div>
          </div>

          {/* Specs FIRST, then Description directly BELOW */}
          <section className="rounded-[16px] bg-[#161233] border border-[#4934a8] p-5 sm:p-6 shadow-[0_10px_28px_rgba(6,3,20,0.55)]">
            {product.featuredBarItems.length > 0 && (
              <div className="mb-6 pb-5 border-b border-[#2f2563]">
                <h2 className="text-[16px] font-bold text-white mb-3 flex items-center gap-1.5">
                  <span>Especificações em Destaque</span>
                  <span aria-hidden="true" className="text-[#f5a623]">»</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {product.featuredBarItems.map((item, idx) => (
                    <div
                      key={`${product.id}-detail-${item.label}-${idx}`}
                      style={{ animationDelay: `${idx * 40}ms` }}
                      className={`animate-bar-in h-[40px] px-4 rounded-full flex items-center justify-between text-[13px] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ${
                        BAR_STYLES[item.tone]
                      }`}
                    >
                      <span className="truncate pr-2">{item.label}</span>
                      <span className="font-bold tabular-nums whitespace-nowrap">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h3 className="text-[16px] font-bold text-white mb-2.5 flex items-center gap-1.5">
              <span>Descrição do Produto</span>
              <span aria-hidden="true" className="text-[#f5a623]">»</span>
            </h3>
            <p className="text-[13.5px] text-[#ccc6f0] leading-[1.7] whitespace-pre-line">
              {product.description}
            </p>
          </section>

          {/* Reviews & Comments: ONLY disabled for Accounts (no banner notice shown) */}
          {showReviews && (
            <section className="rounded-[16px] bg-[#161233] border border-[#4934a8] p-5 sm:p-6 shadow-[0_10px_28px_rgba(6,3,20,0.55)]">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-[16px] font-bold text-white flex items-center gap-1.5">
                  <span>Avaliações e Comentários</span>
                  <span aria-hidden="true" className="text-[#f5a623]">»</span>
                </h2>
                <span className="text-[12px] text-[#9f96d4] tabular-nums">
                  {product.reviews.length}{' '}
                  {product.reviews.length === 1 ? 'avaliação' : 'avaliações'}
                </span>
              </div>

              <form
                onSubmit={handleSubmitReview}
                className="mb-4 p-3.5 rounded-[12px] bg-[#1e1747] border border-[#3e2f87] space-y-2.5"
              >
                <div className="flex items-center gap-1">
                  <span className="text-[12px] text-[#c4bceb] mr-2">Classificar:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Classificar ${n} estrelas`}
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
                    placeholder="Escreva o seu comentário sobre este produto..."
                    className="flex-1 h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#3e2e87] focus:border-[#f5a623] text-[12.5px] text-white placeholder-[#7f76b3] outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-[8px] bg-[#623be6] hover:bg-[#734df5] text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publicar</span>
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
                    Ainda não há comentários. Seja o primeiro a avaliar este produto.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Purchase Card RIGHT BESIDE the product image */}
        <aside className="w-full lg:sticky lg:top-[72px] space-y-4">
          <div className="rounded-[16px] bg-[#161233] border-[1.5px] border-[#573cd4] p-5 shadow-[0_14px_40px_rgba(6,3,20,0.75)]">
            {/* Key delivery & warranty specs ABOVE the price/button */}
            <div className="space-y-3 pb-4 border-b border-[#2f2563] text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#b5addf]">Prazo de entrega</span>
                <span className="flex items-center gap-1.5 font-bold text-[#28c79c] tabular-nums">
                  <Clock className="w-4 h-4" />
                  {product.responseTime}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#b5addf]">Garantia</span>
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  <ShieldCheck className="w-4 h-4 text-[#f5a623]" />
                  {warrantyText}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#b5addf]">Vendedor</span>
                <span className="flex items-center gap-1 font-semibold text-[#f5a623]">
                  {product.sellerName}
                  <BadgeCheck className="w-4 h-4 text-[#28c79c]" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#b5addf]">Interesse</span>
                <span className="flex items-center gap-1 text-[#c9c0ff] tabular-nums font-medium">
                  <Heart className="w-3.5 h-3.5 fill-[#7b5cff] text-[#7b5cff]" />
                  {product.likes + (isFavorited ? 1 : 0)}
                </span>
              </div>
            </div>

            {/* Price & Quantity */}
            <div className="py-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-medium text-[#c5bdeb]">Total:</span>
                <span className="text-[28px] font-extrabold text-[#f5a623] tabular-nums leading-none">
                  ${totalAmount.toFixed(2)}{' '}
                  <span className="text-[13px] font-bold text-[#d5cdfa]">USD</span>
                </span>
              </div>

              {!isAccount && (
                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-[#b5addf]">Quantidade</span>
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
                    <span className="min-w-[28px] text-center text-[13px] font-bold text-white tabular-nums">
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
                </div>
              )}
            </div>

            {checkoutError && (
              <div
                role="alert"
                className="mb-3 px-3.5 py-2.5 rounded-[10px] bg-[#3b152a] border border-[#e84a7f]/60 text-[12px] text-[#ffd4e3] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-[#ff6f9e] shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            {/* Primary Purchase Button */}
            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={checkoutLoading || isSoldOut}
              className={`w-full h-12 rounded-full text-[15px] font-extrabold flex items-center justify-center gap-2 transition-all ${
                isSoldOut
                  ? 'bg-[#2a214a] border border-[#4e3f80] text-[#b9b0d8] cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#f39b08] to-[#f9b92f] hover:from-[#ffa81a] hover:to-[#ffc648] text-[#140f30] shadow-[0_10px_24px_rgba(245,166,35,0.3)] active:scale-[0.98] disabled:opacity-70 disabled:cursor-wait'
              }`}
            >
              {isSoldOut ? (
                <span>Conta já vendida</span>
              ) : checkoutLoading ? (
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

            {/* Security & Trust Phrases DIRECTLY UNDER the Buy button */}
            <div className="mt-4 pt-4 border-t border-[#2f2563] space-y-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#28c79c] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] font-bold text-white leading-tight">
                    Compre com segurança
                  </p>
                  <p className="text-[11px] text-[#aea6d6] leading-snug">
                    Pagamento seguro via Railbed com verificação do servidor.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-[#a78bfa] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] font-bold text-white leading-tight">
                    Entrega rápida
                  </p>
                  <p className="text-[11px] text-[#aea6d6] leading-snug">
                    Contacto imediato por WhatsApp ou Telegram após confirmação.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="w-4 h-4 text-[#f5a623] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] font-bold text-white leading-tight">
                    Conta verificada e assistência
                  </p>
                  <p className="text-[11px] text-[#aea6d6] leading-snug">
                    Anúncio aprovado com suporte dedicado antes e depois da compra.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Important Notice box underneath the purchase card (matching reference layout) */}
          <div className="rounded-[14px] bg-[#1a2248] border border-[#4f6ee0]/50 p-4 flex items-start gap-2.5 shadow-[0_8px_22px_rgba(6,3,20,0.5)]">
            <Info className="w-4 h-4 text-[#7ea6ff] shrink-0 mt-0.5" />
            <div className="text-[12px] text-[#d6e2ff] leading-relaxed">
              <p className="font-bold text-[#9bbaff] mb-0.5">Aviso importante</p>
              <p>{importantNoteText}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
