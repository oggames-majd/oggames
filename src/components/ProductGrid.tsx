import React from 'react';
import type { MarketplaceProduct } from '../types/marketplace';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: MarketplaceProduct[];
  spotlightProductId: string;
  favoriteIds: Set<string>;
  onToggleFavorite: (id: string) => void;
  onOpenDetails: (product: MarketplaceProduct) => void;
  onResetFilters: () => void;
  columnsClassName?: string;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  spotlightProductId,
  favoriteIds,
  onToggleFavorite,
  onOpenDetails,
  onResetFilters,
  columnsClassName = 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
}) => {
  if (products.length === 0) {
    return (
      <div className="rounded-[12px] bg-[#161233] border border-[#4531a6] py-14 px-6 text-center">
        <p className="text-[15px] font-semibold text-white">
          Nenhum produto corresponde ao filtro atual.
        </p>
        <p className="text-[13px] text-[#a79fd1] mt-1">
          Limpe a pesquisa ou escolha outra categoria ou jogo.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 px-5 py-2 rounded-full bg-[#623be6] hover:bg-[#734df5] text-white text-[12.5px] font-semibold transition-colors"
        >
          Mostrar todos os produtos
        </button>
      </div>
    );
  }

  return (
    <div className={`grid ${columnsClassName} gap-3.5 animate-reconstruct`}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isSpotlight={product.id === spotlightProductId}
          isFavorited={favoriteIds.has(product.id)}
          onToggleFavorite={onToggleFavorite}
          onOpenDetails={onOpenDetails}
        />
      ))}
    </div>
  );
};
