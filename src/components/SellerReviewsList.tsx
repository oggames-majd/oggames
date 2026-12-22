import React, { useEffect, useState } from 'react';
import { BadgeCheck, Send, Star } from 'lucide-react';
import type { MarketplaceProduct, ProductReview } from '../types/marketplace';

interface CommunityReviewItem extends ProductReview {
  game: string;
  itemTitle: string;
}

interface SellerReviewsListProps {
  reviews: CommunityReviewItem[];
  eligibleProducts: MarketplaceProduct[];
  onAddCommunityReview: (
    productId: string,
    review: Omit<CommunityReviewItem, 'id' | 'createdAt'>
  ) => void;
  currentUserName: string;
  currentUserAvatar: string | null;
}

export const SellerReviewsList: React.FC<SellerReviewsListProps> = ({
  reviews,
  eligibleProducts,
  onAddCommunityReview,
  currentUserName,
  currentUserAvatar,
}) => {
  const [text, setText] = useState('');
  const [rating, setRating] = useState(5);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    eligibleProducts[0]?.id || ''
  );

  useEffect(() => {
    if (!eligibleProducts.length) {
      setSelectedProductId('');
      return;
    }
    if (!eligibleProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(eligibleProducts[0].id);
    }
  }, [eligibleProducts, selectedProductId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    const targetProduct =
      eligibleProducts.find((p) => p.id === selectedProductId) || eligibleProducts[0];
    if (!cleaned || !targetProduct) return;

    const initials = currentUserName
      .split(' ')
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    onAddCommunityReview(targetProduct.id, {
      author: currentUserName,
      avatarInitials: initials || 'PO',
      avatarUrl: currentUserAvatar,
      rating,
      game: targetProduct.game,
      itemTitle: targetProduct.title,
      comment: cleaned,
    });
    setText('');
  };

  return (
    <div className="space-y-3 animate-reconstruct">
      {/* Compact review composer */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[12px] bg-[#161233] border-[1.5px] border-[#4e36bd] p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-semibold text-white">
            Leave a Review <span className="text-[#f5a623]">»</span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              aria-label="Selecionar produto"
              disabled={!eligibleProducts.length}
              className="h-7 max-w-[240px] px-2 rounded-[6px] bg-[#241b54] border border-[#4a36a3] text-[11.5px] text-white outline-none disabled:opacity-50"
            >
              {eligibleProducts.length ? (
                eligibleProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.game} — {p.title.slice(0, 32)}
                  </option>
                ))
              ) : (
                <option value="">Sem produtos elegíveis</option>
              )}
            </select>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`Set rating ${n}`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      n <= rating ? 'text-[#f5a623] fill-[#f5a623]' : 'text-[#3c2f7a]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!eligibleProducts.length}
            placeholder={
              eligibleProducts.length
                ? 'Share your feedback on top-ups, items, coins, or gift cards...'
                : 'Avaliações disponíveis apenas para itens, recargas, moedas e gift cards.'
            }
            className="flex-1 h-9 px-3 rounded-[8px] bg-[#100c28] border border-[#3e2e87] focus:border-[#f5a623] text-[12.5px] text-white placeholder-[#7f76b3] outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!eligibleProducts.length}
            className="h-9 px-4 rounded-[8px] bg-gradient-to-r from-[#6c44f5] to-[#5630d6] hover:brightness-110 disabled:opacity-50 text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-all shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </div>
      </form>

      {/* Review cards supporting both photo & no-photo avatars */}
      <div className="space-y-2.5">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-[12px] bg-[#161233] border border-[#4531a6] p-3.5 transition-colors hover:border-[#6c4ef0]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6b44f2] to-[#4124a8] border border-[#8f75ff] overflow-hidden text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {rev.avatarUrl ? (
                    <img
                      src={rev.avatarUrl}
                      alt={rev.author}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{rev.avatarInitials}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12.5px] font-semibold text-white truncate">
                      {rev.author}
                    </span>
                    <BadgeCheck className="w-3.5 h-3.5 text-[#28c79c] shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#9b92cf] truncate">
                    {rev.game} · {rev.itemTitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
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
                <span className="text-[10.5px] text-[#8f86c2] mt-0.5">{rev.createdAt}</span>
              </div>
            </div>

            <p className="text-[12.5px] text-[#cec7f2] leading-relaxed mt-2.5">
              {rev.comment}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
