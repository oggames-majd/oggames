import React, { useState } from 'react';
import { BadgeCheck, Heart, ShieldCheck, Star } from 'lucide-react';
import type { FeatureBarTone, MarketplaceProduct } from '../types/marketplace';

interface FeaturedProductPanelProps {
  product: MarketplaceProduct;
  isFavorited: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenDetails: (product: MarketplaceProduct) => void;
}

const BAR_STYLES: Record<FeatureBarTone, string> = {
  gold: 'bg-gradient-to-r from-[#f39b08] to-[#f9b92f] text-white',
  silver: 'bg-gradient-to-r from-[#8b8a99] to-[#aaa9b7] text-white',
  violet: 'bg-gradient-to-r from-[#623ae6] to-[#7c53f5] text-white',
  teal: 'bg-gradient-to-r from-[#21ab91] to-[#2bcba9] text-white',
};

export const FeaturedProductPanel: React.FC<FeaturedProductPanelProps> = ({
  product,
  isFavorited,
  onToggleFavorite,
  onOpenDetails,
}) => {
  const [imgError, setImgError] = useState(false);

  const showStars = product.category !== 'accounts' && product.showRating;

  return (
    <aside
      key={product.id}
      aria-label="Featured listing spotlight"
      className="animate-reconstruct relative w-full rounded-[14px] bg-[#151133] border-[1.5px] border-[#5339c9] overflow-hidden shadow-[0_14px_36px_rgba(6,3,20,0.65)] flex flex-col"
    >
      {/* Signature inward geometric violet chevrons on both side edges matching reference */}
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute left-0 top-[31%] z-20 w-[9px] h-[20px] bg-[#5137c4] [clip-path:polygon(0_0,100%_50%,0_100%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute right-0 top-[31%] z-20 w-[9px] h-[20px] bg-[#5137c4] [clip-path:polygon(100%_0,0_50%,100%_100%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute left-0 top-[63%] z-20 w-[9px] h-[20px] bg-[#5137c4] [clip-path:polygon(0_0,100%_50%,0_100%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute right-0 top-[63%] z-20 w-[9px] h-[20px] bg-[#5137c4] [clip-path:polygon(100%_0,0_50%,100%_100%)]"
      />

      {/* Top large featured artwork with subtle angled bottom chevron cut */}
      <div
        onClick={() => onOpenDetails(product)}
        className="relative aspect-[4/3.05] w-full overflow-hidden bg-[#f0ac22] cursor-pointer group"
        style={{
          clipPath: 'polygon(0 0, 100% 0, 100% 90%, 50% 100%, 0 90%)',
        }}
      >
        {!imgError ? (
          <img
            src={product.imageUrl}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            style={{
              objectPosition: product.imagePosition || 'center 15%',
              filter: product.imageFilter || undefined,
            }}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#623be6] via-[#2c1e6e] to-[#151033] flex flex-col items-center justify-center p-6 text-center">
            <ShieldCheck className="w-10 h-10 text-[#f5a623] mb-2" />
            <p className="text-[16px] font-bold text-white">{product.game}</p>
          </div>
        )}

        {/* Top-left flush ACTIVE NOW tag */}
        <div className="absolute top-0 left-0 z-10 px-3.5 py-1.5 rounded-br-[12px] bg-[#2a2066]/95 border-b border-r border-[#6347dc] flex items-center gap-2">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-white leading-none">
            ACTIVE NOW
          </span>
          <span className="w-2 h-2 rounded-full bg-[#38b6ff] shadow-[0_0_8px_#38b6ff]" />
        </div>

        {/* Top-right golden circular favorite button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          aria-label={isFavorited ? 'Remove from favorites' : 'Save featured listing'}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center transition-transform duration-150 active:scale-90 shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            isFavorited
              ? 'bg-[#e84a7f] text-white'
              : 'bg-[#f5a623] hover:bg-[#ffba3c] text-white'
          }`}
        >
          <Heart className="w-4 h-4 fill-white" />
        </button>

        {/* Subtle bottom gradient for clean seam */}
        <div
          className="absolute inset-x-0 bottom-0 h-12 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(16,12,38,0.55), transparent)',
          }}
        />
      </div>

      {/* Centered gold-bordered Game Name pill sitting directly in chevron dip */}
      <div className="relative z-20 -mt-[19px] flex justify-center px-3">
        <button
          type="button"
          onClick={() => onOpenDetails(product)}
          className="px-5 py-[5px] rounded-full bg-[#151130] border-2 border-[#f5a623] text-white text-[12.5px] font-bold tracking-[0.06em] uppercase flex items-center gap-1.5 shadow-[0_4px_18px_rgba(245,166,35,0.3)] hover:brightness-110 transition-all"
        >
          <span>{product.game}</span>
          <BadgeCheck className="w-3.5 h-3.5 text-[#28c79c] shrink-0" />
        </button>
      </div>

      {/* Body content */}
      <div className="px-4 pt-3 pb-4 flex flex-col">
        {/* Seller status + conditional stars OR Account price */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[13.5px] font-semibold text-[#f5a623] leading-snug">
              {product.sellerName}
            </p>
            <p className="text-[12px] font-semibold text-[#28c79c] flex items-center gap-1.5 mt-0.5 leading-snug">
              <span>Approved</span>
              <span className="w-2 h-2 rounded-full bg-[#28c79c]" />
            </p>
          </div>

          <div className="flex flex-col items-end">
            {showStars ? (
              <div
                className="flex items-center gap-0.5 mb-0.5"
                aria-label={`${product.rating} out of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-3.5 h-3.5 ${
                      star <= product.rating
                        ? 'text-[#f5a623] fill-[#f5a623]'
                        : 'text-[#392d73]'
                    }`}
                  />
                ))}
              </div>
            ) : (
              <span className="text-[15px] font-bold text-white tabular-nums leading-tight">
                {product.price} {product.currency}
              </span>
            )}
            <div className="flex items-center gap-2 text-[11.5px] font-semibold">
              {showStars && (
                <span className="text-white tabular-nums">
                  {product.price} {product.currency}
                </span>
              )}
              <span className="text-[#8a7ce0] flex items-center gap-0.5 tabular-nums">
                <span>{product.likes + (isFavorited ? 1 : 0)}</span>
                <Heart className="w-3 h-3 fill-[#7b5cff] text-[#7b5cff]" />
              </span>
            </div>
          </div>
        </div>

        {/* Gold-tipped divider */}
        <div className="my-3 flex items-center gap-1.5">
          <span className="w-3 h-[2px] rounded-full bg-[#f5a623]" />
          <span className="flex-1 h-px bg-[#2f2563]" />
          <span className="w-3 h-[2px] rounded-full bg-[#f5a623]" />
        </div>

        {/* Dynamic horizontal colored feature bars (count & values controlled by ADM) */}
        <div className="space-y-2.5">
          {product.featuredBarItems.map((item, idx) => (
            <div
              key={`${product.id}-${item.label}-${idx}`}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`animate-bar-in h-[36px] px-4 rounded-full flex items-center justify-between text-[13px] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ${
                BAR_STYLES[item.tone]
              }`}
            >
              <span className="truncate pr-2">{item.label}</span>
              <span className="font-bold tabular-nums whitespace-nowrap">{item.value}</span>
            </div>
          ))}
        </div>

        {/* Gold-tipped divider */}
        <div className="my-3.5 flex items-center gap-1.5">
          <span className="w-3 h-[2px] rounded-full bg-[#f5a623]" />
          <span className="flex-1 h-px bg-[#2f2563]" />
          <span className="w-3 h-[2px] rounded-full bg-[#f5a623]" />
        </div>

        {/* Average Response Time */}
        <div>
          <h3 className="text-[13px] font-bold text-white flex items-center gap-1">
            <span>Average Response Time</span>
            <span aria-hidden="true" className="text-[#f5a623]">
              »
            </span>
          </h3>
          <p className="text-[12.5px] font-bold text-[#f5a623] mt-0.5 tabular-nums">
            {product.responseTime}
          </p>
        </div>

        {/* Description */}
        <div className="mt-3.5">
          <h3 className="text-[13px] font-bold text-white flex items-center gap-1">
            <span>Description</span>
            <span aria-hidden="true" className="text-[#f5a623]">
              »
            </span>
          </h3>
          <p className="text-[12.5px] text-[#afa8d8] leading-[1.52] mt-1">
            {product.description}
          </p>
        </div>

        {/* Subtle interactive button to open full details / simulate purchase */}
        <button
          type="button"
          onClick={() => onOpenDetails(product)}
          className="mt-4 w-full h-[32px] rounded-full bg-[#241c56] hover:bg-[#623be6] border border-[#5239c4] text-[12px] font-semibold text-white transition-all"
        >
          View Listing Details
        </button>
      </div>
    </aside>
  );
};
