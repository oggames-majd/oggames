import React, { useState } from 'react';
import { BadgeCheck, Heart, ShieldCheck, Star } from 'lucide-react';
import type { MarketplaceProduct } from '../types/marketplace';

interface ProductCardProps {
  product: MarketplaceProduct;
  isSpotlight: boolean;
  isFavorited: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenDetails: (product: MarketplaceProduct) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isSpotlight,
  isFavorited,
  onToggleFavorite,
  onOpenDetails,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <article
      onClick={() => onOpenDetails(product)}
      className={`card-shine group relative flex flex-col rounded-[14px] bg-[#151133] border-[1.5px] transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
        isSpotlight
          ? 'border-[#f5a623] shadow-[0_0_0_1px_rgba(245,166,35,0.35),0_10px_28px_rgba(98,59,230,0.3)]'
          : 'border-[#573cd4] hover:border-[#8567ff] hover:shadow-[0_10px_26px_rgba(95,55,232,0.28)]'
      }`}
    >
      {/* Top artwork inset slightly with rounded bottom corners matching reference card */}
      <div className="relative p-[2px] pb-0">
        <div className="relative aspect-[16/10.3] w-full overflow-hidden rounded-t-[11px] rounded-b-[14px] bg-[#21184c] border-b border-[#5e42db]/60">
          {!imgError ? (
            <img
              src={product.imageUrl}
              alt={`${product.game} - ${product.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              style={{
                objectPosition: product.imagePosition || 'center 25%',
                filter: product.imageFilter || undefined,
              }}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2d1e70] via-[#1c134a] to-[#0f0a29] flex flex-col items-center justify-center p-3 text-center">
              <ShieldCheck className="w-7 h-7 text-[#f5a623] mb-1 opacity-90" />
              <span className="text-[11px] font-semibold text-[#e6e0ff]">{product.game}</span>
            </div>
          )}

          {/* Subtle bottom scrim framing curved transition */}
          <div
            className="absolute inset-x-0 bottom-0 h-8 pointer-events-none"
            style={{
              background: 'linear-gradient(to top, rgba(16,12,38,0.5), transparent)',
            }}
          />
        </div>

        {/* Top-left flush violet category tab integrated cleanly into outer frame */}
        <span className="absolute top-0 left-0 z-10 px-2.5 py-[5px] rounded-br-[11px] rounded-tl-[12px] bg-gradient-to-r from-[#6d45f5] to-[#5a34e0] text-white text-[9.5px] font-bold uppercase tracking-[0.04em] leading-none shadow-sm">
          {product.categoryTag}
        </span>

        {/* Top-right circular heart button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
          className={`absolute top-2 right-2 z-10 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-150 active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623] ${
            isFavorited
              ? 'bg-[#f5a623] text-white shadow-[0_2px_10px_rgba(245,166,35,0.45)]'
              : 'bg-[#5c35e0]/90 hover:bg-[#734df5] text-white'
          }`}
        >
          <Heart className="w-3.5 h-3.5 fill-white" />
        </button>
      </div>

      {/* Curved seam badge bridging image & info body */}
      <div className="relative z-20 -mt-[11px] flex justify-center px-3">
        <div
          className={`relative px-3.5 py-[2.5px] rounded-full bg-[#151133] border-[1.5px] text-white text-[9.5px] font-bold uppercase tracking-[0.06em] whitespace-nowrap leading-tight shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            isSpotlight ? 'border-[#f5a623]' : 'border-[#5f43db]'
          }`}
        >
          {product.game}
        </div>
      </div>

      {/* Card info body */}
      <div className="px-3 pt-2 pb-2.5 flex-1 flex flex-col">
        <h2 className="text-[11.5px] font-semibold text-white/95 leading-[1.35] line-clamp-2 min-h-[31px] group-hover:text-[#f5a623] transition-colors">
          {product.title}
        </h2>

        {/* Hairline divider */}
        <div className="my-2 border-t border-[#2d235e]" />

        {/* Seller + Conditional Rating Row (NO stars on Accounts!) */}
        <div className="flex items-center justify-between gap-1.5 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-[22px] h-[22px] rotate-45 rounded-[4px] bg-gradient-to-br from-[#6f48f5] to-[#4124a8] border border-[#967aff] flex items-center justify-center shrink-0 ml-0.5 overflow-hidden">
              <ShieldCheck className="-rotate-45 w-3 h-3 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-white leading-tight truncate">
                {product.sellerName}
              </p>
              <p className="text-[9.5px] text-[#afa8d8] flex items-center gap-1 leading-tight mt-[1px]">
                <span>Approved</span>
                {product.approved && (
                  <BadgeCheck className="w-2.5 h-2.5 text-[#28c79c] shrink-0" />
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            {product.category !== 'accounts' && product.showRating ? (
              <>
                <div
                  className="flex items-center gap-[1px]"
                  aria-label={`${product.rating} out of 5 stars`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-[9.5px] h-[9.5px] ${
                        star <= product.rating
                          ? 'text-[#7f60f5] fill-[#7f60f5]'
                          : 'text-[#392d73]'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[9.5px] font-medium text-[#8a7ce0] flex items-center gap-0.5 tabular-nums mt-[2px]">
                  <span>{product.likes + (isFavorited ? 1 : 0)}</span>
                  <Heart className="w-2.5 h-2.5 fill-[#7b5cff] text-[#7b5cff]" />
                </span>
              </>
            ) : (
              <>
                <span className="text-[9.5px] font-semibold text-[#f5a623] whitespace-nowrap">
                  Verified Acc
                </span>
                <span className="text-[9.5px] font-medium text-[#8a7ce0] flex items-center gap-0.5 tabular-nums mt-[2px]">
                  <span>{product.likes + (isFavorited ? 1 : 0)}</span>
                  <Heart className="w-2.5 h-2.5 fill-[#7b5cff] text-[#7b5cff]" />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Bottom full-width rounded violet price bar */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetails(product);
          }}
          className="mt-auto w-full h-[27px] rounded-full bg-gradient-to-r from-[#6d45f5] via-[#633ce8] to-[#5630d6] hover:from-[#7c57ff] hover:to-[#6641ea] text-white text-[12px] font-bold tracking-wide tabular-nums flex items-center justify-center transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
        >
          {product.price} {product.currency}
        </button>
      </div>
    </article>
  );
};
