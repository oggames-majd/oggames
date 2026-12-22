import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export type SortOption = 'lowest' | 'highest' | 'popular' | 'newest';

interface ProductFiltersProps {
  games: string[];
  selectedGame: string;
  onSelectGame: (game: string) => void;
  sortBy: SortOption;
  onChangeSort: (sort: SortOption) => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  lowest: 'Lowest Price',
  highest: 'Highest Price',
  popular: 'Most Popular',
  newest: 'Newest',
};

/** Lightweight fuzzy matcher so typos like "fortnte" or "genshn" still match. */
function fuzzyMatch(query: string, target: string): boolean {
  const q = query.trim().toLowerCase();
  const t = target.toLowerCase();
  if (!q) return true;
  if (t.includes(q)) return true;

  // Subsequence check
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  if (qi === q.length) return true;

  // Simple Levenshtein tolerance for single/double character typos on tokens
  const tokens = t.split(/\s+/);
  for (const token of tokens) {
    if (Math.abs(token.length - q.length) > 2) continue;
    let mismatches = 0;
    const minLen = Math.min(token.length, q.length);
    for (let i = 0; i < minLen; i++) {
      if (token[i] !== q[i]) mismatches++;
    }
    mismatches += Math.abs(token.length - q.length);
    if (mismatches <= 2) return true;
  }

  return false;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  games,
  selectedGame,
  onSelectGame,
  sortBy,
  onChangeSort,
}) => {
  const [gameOpen, setGameOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setGameOpen(false);
        setSortOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filteredGames = useMemo(() => {
    return games.filter((g) => g === 'All Games' || fuzzyMatch(searchQuery, g));
  }, [games, searchQuery]);

  return (
    <div ref={wrapperRef} className="flex items-center gap-2.5 shrink-0">
      {/* All Games smart fuzzy dropdown */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setGameOpen((prev) => !prev);
            setSortOpen(false);
          }}
          className="h-[34px] px-3.5 rounded-[8px] bg-[#2c225d] hover:bg-[#372b73] border border-[#4e3aa8] text-[#eeeaff] text-[12.5px] font-medium flex items-center gap-2 whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
        >
          <span>{selectedGame}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#c7bff5] transition-transform duration-150 ${
              gameOpen ? 'rotate-180 text-[#f5a623]' : ''
            }`}
          />
        </button>

        {gameOpen && (
          <div className="absolute right-0 sm:left-0 sm:right-auto top-[calc(100%+6px)] w-56 rounded-[10px] bg-[#1b1540] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.88)] p-2 z-50 animate-reconstruct">
            <div className="relative mb-1.5">
              <Search className="w-3.5 h-3.5 text-[#9c93ce] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search game..."
                autoFocus
                className="w-full h-8 pl-8 pr-2.5 rounded-[7px] bg-[#120d2e] border border-[#3e2f87] focus:border-[#f5a623] text-[12px] text-white placeholder-[#7f76b3] outline-none"
              />
            </div>
            <div className="max-h-48 overflow-y-auto flex flex-col gap-0.5">
              {filteredGames.length > 0 ? (
                filteredGames.map((game) => (
                  <button
                    key={game}
                    type="button"
                    onClick={() => {
                      onSelectGame(game);
                      setGameOpen(false);
                      setSearchQuery('');
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12.5px] transition-colors ${
                      selectedGame === game
                        ? 'bg-[#623be6] text-white font-semibold'
                        : 'text-[#ded8ff] hover:bg-[#2a2060]'
                    }`}
                  >
                    {game}
                  </button>
                ))
              ) : (
                <p className="px-2.5 py-2 text-[12px] text-[#9b93cc]">
                  No matching game found.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lowest Price sort dropdown */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setSortOpen((prev) => !prev);
            setGameOpen(false);
          }}
          className="h-[34px] px-3.5 rounded-[8px] bg-[#2c225d] hover:bg-[#372b73] border border-[#4e3aa8] text-[#eeeaff] text-[12.5px] font-medium flex items-center gap-2 whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
        >
          <span>{SORT_LABELS[sortBy]}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#c7bff5] transition-transform duration-150 ${
              sortOpen ? 'rotate-180 text-[#f5a623]' : ''
            }`}
          />
        </button>

        {sortOpen && (
          <div className="absolute right-0 top-[calc(100%+6px)] w-44 rounded-[10px] bg-[#1b1540] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.88)] py-1 z-50 animate-reconstruct">
            {(Object.keys(SORT_LABELS) as SortOption[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  onChangeSort(option);
                  setSortOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 text-[12.5px] transition-colors ${
                  sortBy === option
                    ? 'text-[#f5a623] font-semibold bg-[#291f5c]'
                    : 'text-[#ded8ff] hover:bg-[#2a2060]'
                }`}
              >
                {SORT_LABELS[option]}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
