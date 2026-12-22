import React from 'react';
import type { CategoryKey } from '../types/marketplace';

interface FeaturedProductsHeaderProps {
  activeCategory: CategoryKey;
  activeTab: 'products' | 'reviews';
  onTabChange: (tab: 'products' | 'reviews') => void;
  filtersSlot: React.ReactNode;
}

const CATEGORY_HEADINGS: Record<CategoryKey, { lead: string; accent: string }> = {
  home: { lead: 'Featured', accent: 'Products' },
  accounts: { lead: 'Game', accent: 'Accounts' },
  items: { lead: 'In-Game', accent: 'Items' },
  topups: { lead: 'Direct', accent: 'Top-ups' },
  coins: { lead: 'Game', accent: 'Coins' },
  giftcards: { lead: 'Gift', accent: 'Cards' },
};

export const FeaturedProductsHeader: React.FC<FeaturedProductsHeaderProps> = ({
  activeCategory,
  activeTab,
  onTabChange,
  filtersSlot,
}) => {
  const heading = CATEGORY_HEADINGS[activeCategory];

  return (
    <div className="w-full">
      {/* Main row: Title left, Filter controls right */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] sm:text-[24px] font-bold tracking-[-0.01em] text-white leading-tight flex items-center gap-1.5">
          <span>{heading.lead}</span>
          <span className="text-[#f5a623]">{heading.accent}</span>
          <span aria-hidden="true" className="text-[#f5a623] text-[20px] leading-none ml-0.5">
            »
          </span>
        </h1>

        {filtersSlot}
      </div>

      {/* Category tabs row + signature hairline divider with gold end tick */}
      <div className="mt-3 relative">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => onTabChange('products')}
            className={`relative pb-2 text-[13px] font-semibold whitespace-nowrap transition-colors focus:outline-none ${
              activeTab === 'products'
                ? 'text-[#f5a623]'
                : 'text-[#b5aedb] hover:text-white'
            }`}
          >
            All Products
            {activeTab === 'products' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#f5a623]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('reviews')}
            className={`relative pb-2 text-[13px] font-semibold whitespace-nowrap transition-colors focus:outline-none ${
              activeTab === 'reviews'
                ? 'text-[#f5a623]'
                : 'text-[#b5aedb] hover:text-white'
            }`}
          >
            Seller Reviews
            {activeTab === 'reviews' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#f5a623]" />
            )}
          </button>
        </div>

        {/* Full-width hairline with signature gold tick on the far right */}
        <div className="w-full h-px bg-[#2f2563] relative">
          <span className="absolute right-0 top-[-0.5px] w-4 h-[2px] rounded-full bg-[#f5a623]" />
        </div>
      </div>
    </div>
  );
};
