import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BannerSlide, CategoryKey } from '../types/marketplace';

interface HeroBannerProps {
  slides: BannerSlide[];
  onSlideAction?: (category?: CategoryKey) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ slides, onSlideAction }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <section
      aria-label="Promotional banner carousel"
      className="relative group w-full h-[155px] sm:h-[188px] lg:h-[212px] rounded-[14px] overflow-hidden border border-[#5c3ce0]/45 bg-[#2a0612] shadow-[0_10px_30px_rgba(6,3,20,0.65)]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Horizontal sliding track */}
      <div
        className="flex w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => onSlideAction?.(slide.targetCategory)}
            className="relative w-full h-full shrink-0 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f5a623]"
            aria-label={slide.title}
          >
            <img
              src={slide.imageUrl}
              alt={slide.title}
              referrerPolicy="no-referrer"
              style={{ objectPosition: slide.imagePosition || 'center' }}
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: slide.overlayGradient }}
            />
            {/* Subtle edge vignette matching reference crimson hero frame */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                boxShadow: 'inset 0 0 38px rgba(10, 4, 24, 0.5)',
              }}
            />
          </button>
        ))}
      </div>

      {/* Hover-revealed prev / next arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous banner"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#120d2d]/70 hover:bg-[#623be6] border border-white/20 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#120d2d]/70 hover:bg-[#623be6] border border-white/20 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Compact carousel indicators */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Go to banner ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === activeIndex
                    ? 'w-5 bg-[#f5a623]'
                    : 'w-1.5 bg-white/45 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};
