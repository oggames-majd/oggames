import React from 'react';
import { Search } from 'lucide-react';
import type { CategoryKey } from '../types/marketplace';

interface CategoryStripProps {
  activeCategory: CategoryKey;
  games: string[];
  selectedGame: string;
  searchQuery: string;
  onSelectGame: (game: string) => void;
  onSearchChange: (q: string) => void;
}

export const CategoryStrip: React.FC<CategoryStripProps> = ({
  activeCategory,
  games,
  selectedGame,
  searchQuery,
  onSelectGame,
  onSearchChange,
}) => {
  if (activeCategory === 'home') return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-[12px] bg-[#161233] border border-[#3e2e8c] animate-reconstruct">
      {/* Scrollable quick game selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onSelectGame('All Games')}
          className={`px-3 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            selectedGame === 'All Games'
              ? 'bg-[#f5a623] text-[#140f30]'
              : 'bg-[#241b54] text-[#d5cff7] hover:bg-[#332773]'
          }`}
        >
          All
        </button>
        {games.map((game) => {
          const active = selectedGame.toUpperCase() === game.toUpperCase();
          return (
            <button
              key={game}
              type="button"
              onClick={() => onSelectGame(game)}
              className={`px-3 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#623be6] text-white border border-[#967aff]'
                  : 'bg-[#21184c] text-[#cbc3f4] hover:bg-[#2f246b] border border-transparent'
              }`}
            >
              {game}
            </button>
          );
        })}
      </div>

      {/* Inline smart fuzzy search bar (detects typos automatically) */}
      <div className="relative w-full sm:w-48 shrink-0">
        <Search className="w-3.5 h-3.5 text-[#9c93ce] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search game or item..."
          className="w-full h-8 pl-8 pr-3 rounded-full bg-[#0f0b27] border border-[#423292] focus:border-[#f5a623] text-[12px] text-white placeholder-[#7f76b3] outline-none transition-colors"
        />
      </div>
    </div>
  );
};
