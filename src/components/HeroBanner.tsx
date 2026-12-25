import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BannerSlide, CategoryKey } from '../types/marketplace';
import { matchesBannerContext } from '../lib/safeUrl';

interface HeroBannerProps {
  slides: BannerSlide[];
  activeCategory: CategoryKey;
  selectedGame: string;
  onSlideAction?: (category?: CategoryKey) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  slides,
  activeCategory,
  selectedGame,
  onSlideAction,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Always resolve the 3-banner layout (1 giant rotating main + 2 static right aux slots).
  // Banners without an explicit slot assigned yet are automatically distributed so all 3 slots stay visible.
  const { mainSlides, auxTop, auxBottom } = useMemo(() => {
    const matched = slides.filter((b) => matchesBannerContext(b, activeCategory, selectedGame));
    const pool = matched.length > 0 ? matched : slides;

    const explicitMainPool = pool.filter((b) => b.slot === 'main');
    const explicitMainGlobal = slides.filter((b) => b.slot === 'main');

    const explicitTop =
      pool.find((b) => b.slot === 'aux_top') ??
      slides.find((b) => b.slot === 'aux_top') ??
      null;

    const explicitBottom =
      pool.find((b) => b.slot === 'aux_bottom') ??
      slides.find((b) => b.slot === 'aux_bottom') ??
      null;

    const unassignedPool = pool.filter((b) => !b.slot);
    const unassignedGlobal = slides.filter((b) => !b.slot);
    const fallbackQueue = unassignedPool.length > 0 ? unassignedPool : unassignedGlobal;

    let mainList: BannerSlide[] =
      explicitMainPool.length > 0
        ? explicitMainPool
        : explicitMainGlobal.length > 0
          ? explicitMainGlobal
          : [];

    const reservedIds = new Set<string>();
    if (explicitTop) reservedIds.add(explicitTop.id);
    if (explicitBottom) reservedIds.add(explicitBottom.id);

    // If no explicit main banners exist, take unassigned banners for main first (leaving room for aux if possible)
    if (mainList.length === 0 && fallbackQueue.length > 0) {
      const reserveForTop = explicitTop ? 0 : 1;
      const reserveForBottom = explicitBottom ? 0 : 1;
      const mainCount = Math.max(1, fallbackQueue.length - reserveForTop - reserveForBottom);
      mainList = fallbackQueue.slice(0, mainCount);
    }

    if (mainList.length === 0 && slides.length > 0) {
      mainList = [slides[0]];
    }

    const usedInMain = new Set(mainList.map((b) => b.id));
    const remainingCandidates = [
      ...pool.filter((b) => !reservedIds.has(b.id) && !usedInMain.has(b.id)),
      ...slides.filter((b) => !reservedIds.has(b.id) && !usedInMain.has(b.id)),
      ...mainList.slice(1),
    ];

    const seenCandidate = new Set<string>();
    const uniqueCandidates = remainingCandidates.filter((b) => {
      if (seenCandidate.has(b.id)) return false;
      seenCandidate.add(b.id);
      return true;
    });

    let topBanner = explicitTop;
    let bottomBanner = explicitBottom;
    let cursor = 0;

    if (!topBanner && cursor < uniqueCandidates.length) {
      topBanner = uniqueCandidates[cursor++];
    }
    if (!bottomBanner && cursor < uniqueCandidates.length) {
      bottomBanner = uniqueCandidates[cursor++];
    }

    // Remove banners promoted into aux slots from the main carousel so they don't duplicate visibly
    const auxIds = new Set<string>();
    if (topBanner && !explicitMainPool.some((b) => b.id === topBanner!.id && b.slot === 'main')) {
      auxIds.add(topBanner.id);
    }
    if (
      bottomBanner &&
      !explicitMainPool.some((b) => b.id === bottomBanner!.id && b.slot === 'main')
    ) {
      auxIds.add(bottomBanner.id);
    }
    if (mainList.length > 1) {
      const filteredMain = mainList.filter((b) => !auxIds.has(b.id));
      if (filteredMain.length > 0) mainList = filteredMain;
    }

    return {
      mainSlides: mainList,
      auxTop: topBanner,
      auxBottom: bottomBanner,
    };
  }, [slides, activeCategory, selectedGame]);

  useEffect(() => {
    setActiveIndex(0);
  }, [activeCategory, selectedGame, mainSlides.length]);

  useEffect(() => {
    if (isPaused || mainSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % mainSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, mainSlides.length]);

  if (slides.length === 0) return null;

  const safeIndex = activeIndex % Math.max(1, mainSlides.length);
  const goPrev = () =>
    setActiveIndex((prev) => (prev - 1 + mainSlides.length) % mainSlides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % mainSlides.length);

  return (
    <section
      aria-label="Banners em destaque"
      className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,68.5%)_minmax(0,31.5%)] gap-3 sm:gap-3.5"
    >
      {/* 1. GIANT ROTATING MAIN BANNER — pure artwork, zero text overlays */}
      <div
        className="relative group w-full h-[185px] sm:h-[236px] lg:h-[272px] rounded-[14px] overflow-hidden bg-[#161233]"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          className="flex w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {mainSlides.map((slide) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSlideAction?.(slide.targetCategory)}
              className="relative w-full h-full shrink-0 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f5a623]"
              aria-label={slide.title || 'Abrir banner em destaque'}
            >
              <img
                src={slide.imageUrl}
                alt={slide.title || 'Banner principal'}
                referrerPolicy="no-referrer"
                style={{ objectPosition: slide.imagePosition || 'center' }}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
              />
            </button>
          ))}
        </div>

        {/* Left / Right circular arrows */}
        {mainSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Banner anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors z-10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Próximo banner"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors z-10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Bottom thin horizontal segment indicators matching reference */}
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
              {mainSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Ir para banner ${idx + 1}`}
                  className={`h-[3px] rounded-full transition-all duration-300 ${
                    idx === safeIndex ? 'w-7 bg-white' : 'w-4 bg-white/45 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 2 & 3. TWO STACKED STATIC AUXILIARY BANNERS — pure artwork, never rotate, zero text */}
      <div className="grid grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 gap-2.5 sm:gap-3.5 lg:h-[272px]">
        {auxTop ? (
          <button
            type="button"
            onClick={() => onSlideAction?.(auxTop.targetCategory)}
            aria-label={auxTop.title || 'Banner auxiliar superior'}
            className="group relative w-full h-[106px] sm:h-[126px] lg:h-full rounded-[14px] overflow-hidden bg-[#161233] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
          >
            <img
              src={auxTop.imageUrl}
              alt={auxTop.title || 'Banner auxiliar superior'}
              referrerPolicy="no-referrer"
              style={{ objectPosition: auxTop.imagePosition || 'center' }}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-[106px] sm:h-[126px] lg:h-full rounded-[14px] bg-[#161233] border border-[#3d2e87]/50"
          />
        )}

        {auxBottom ? (
          <button
            type="button"
            onClick={() => onSlideAction?.(auxBottom.targetCategory)}
            aria-label={auxBottom.title || 'Banner auxiliar inferior'}
            className="group relative w-full h-[106px] sm:h-[126px] lg:h-full rounded-[14px] overflow-hidden bg-[#161233] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
          >
            <img
              src={auxBottom.imageUrl}
              alt={auxBottom.title || 'Banner auxiliar inferior'}
              referrerPolicy="no-referrer"
              style={{ objectPosition: auxBottom.imagePosition || 'center' }}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-[106px] sm:h-[126px] lg:h-full rounded-[14px] bg-[#161233] border border-[#3d2e87]/50"
          />
        )}
      </div>
    </section>
  );
};
