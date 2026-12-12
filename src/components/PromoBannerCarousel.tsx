import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CarouselBannerItem } from '../types';

interface PromoBannerCarouselProps {
  banners?: CarouselBannerItem[];
  telegramUrl?: string;
}

const SLIDE_DURATION_MS = 4800;

export const PromoBannerCarousel: React.FC<PromoBannerCarouselProps> = React.memo(
  ({ banners = [], telegramUrl = 'https://t.me/GBFreestudy' }) => {
    const [activeSlide, setActiveSlide] = useState(0);
    const touchStartXRef = useRef<number | null>(null);
    const hasCustomBanners = banners.length > 0;
    const totalSlides = hasCustomBanners ? banners.length : 2;

    useEffect(() => {
      setActiveSlide((prev) => (prev >= totalSlides ? 0 : prev));
    }, [totalSlides]);

    useEffect(() => {
      if (totalSlides <= 1) return;
      const timer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          setActiveSlide((prev) => (prev + 1) % totalSlides);
        }
      }, SLIDE_DURATION_MS);
      return () => clearInterval(timer);
    }, [totalSlides]);

    const handleTouchStart = (e: React.TouchEvent) => {
      touchStartXRef.current = e.touches[0]?.clientX ?? null;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
      if (touchStartXRef.current === null || totalSlides <= 1) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
      const delta = endX - touchStartXRef.current;
      touchStartXRef.current = null;
      if (Math.abs(delta) < 36) return;
      if (delta < 0) {
        setActiveSlide((prev) => (prev + 1) % totalSlides);
      } else {
        setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
      }
    };

    return (
      <div className="w-full">
        <div className="border-beam-frame rounded-[26px] shadow-[0_18px_42px_rgba(0,0,0,0.62),0_0_28px_var(--accent-glow)]">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="banner-sheen relative overflow-hidden rounded-[24.5px] bg-[#080d19]"
          >
            {/* Top Specular Edge */}
            <div className="pointer-events-none absolute inset-x-8 top-0 z-20 h-px bg-gradient-to-r from-transparent via-cyan-200/70 to-transparent" />

            <div
              className="flex transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ transform: `translate3d(-${activeSlide * 100}%, 0, 0)` }}
            >
              {hasCustomBanners ? (
                banners.map((banner) => {
                  const content = (
                    <div className="relative aspect-video w-full overflow-hidden bg-[#090d18]">
                      <img
                        src={banner.imageUrl}
                        alt={banner.title || 'GB STUDY Banner'}
                        loading={banner.imageUrl.startsWith('data:') ? 'eager' : 'lazy'}
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                        referrerPolicy="no-referrer"
                      />
                      {banner.title && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pb-3 pt-10">
                          <p className="truncate font-display text-xs font-bold tracking-wide text-white">
                            {banner.title}
                          </p>
                        </div>
                      )}
                    </div>
                  );

                  return banner.linkUrl ? (
                    <a
                      key={banner.id}
                      href={banner.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block min-w-full"
                    >
                      {content}
                    </a>
                  ) : (
                    <div key={banner.id} className="min-w-full">
                      {content}
                    </div>
                  );
                })
              ) : (
                <>
                  {/* Slide 1: 1000 Subscribers Celebration Showcase */}
                  <a
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative flex min-w-full items-center justify-between gap-3.5 bg-[#090c18] px-4 py-4.5"
                  >
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(circle at 72% 45%, rgba(245,158,11,0.34), transparent 58%), radial-gradient(circle at 18% 50%, rgba(56,189,248,0.22), transparent 52%)',
                      }}
                    />

                    <div className="relative z-10 flex shrink-0 flex-col items-center">
                      <div className="animate-float-slow h-[70px] w-[70px] overflow-hidden rounded-2xl border-2 border-cyan-400/65 bg-[#060913] shadow-[0_10px_24px_rgba(56,189,248,0.28)]">
                        <img
                          src="/pwa-192x192.png"
                          alt="GB STUDY"
                          decoding="async"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <span className="mt-1.5 text-[9px] font-extrabold tracking-[0.2em] text-cyan-200 uppercase">
                        GB STUDY
                      </span>
                    </div>

                    <div className="relative z-10 flex-1 text-center">
                      <p className="text-[10px] font-extrabold tracking-[0.22em] text-amber-300 uppercase">
                        Community Milestone
                      </p>

                      <div className="mt-0.5 flex items-baseline justify-center gap-1.5 leading-none">
                        <span className="animate-gradient-text bg-gradient-to-r from-white via-amber-200 to-amber-400 bg-clip-text font-display text-[38px] font-black tracking-tight text-transparent tabular-nums">
                          1000+
                        </span>
                      </div>
                      <p className="font-display text-sm font-black tracking-wide text-amber-300 uppercase leading-none">
                        SUBSCRIBERS
                      </p>
                      <p className="mt-1.5 text-[11px] font-bold text-slate-200">
                        Thank you for your love &amp; support ❤️
                      </p>
                    </div>
                  </a>

                  {/* Slide 2: Official Telegram Channel Showcase */}
                  <a
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative flex min-w-full items-center justify-between gap-3.5 bg-gradient-to-r from-[#071022] via-[#0e2140] to-[#0a1328] px-4 py-4.5"
                  >
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(circle at 75% 50%, rgba(56,189,248,0.32), transparent 60%), radial-gradient(circle at 12% 30%, rgba(129,140,248,0.2), transparent 50%)',
                      }}
                    />

                    <div className="relative z-10 flex shrink-0 flex-col items-center">
                      <div className="animate-float-slow h-[70px] w-[70px] overflow-hidden rounded-2xl border-2 border-cyan-400/65 bg-[#060913] shadow-[0_10px_24px_rgba(56,189,248,0.28)]">
                        <img
                          src="/pwa-192x192.png"
                          alt="GB STUDY"
                          decoding="async"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <span className="mt-1.5 text-[9px] font-extrabold tracking-[0.2em] text-cyan-300 uppercase">
                        @GBFreestudy
                      </span>
                    </div>

                    <div className="relative z-10 flex-1 text-center">
                      <h3 className="font-display text-[22px] font-black tracking-tight text-white leading-tight">
                        <span className="animate-gradient-text bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#a78bfa] bg-clip-text text-transparent">
                          200+ FREE
                        </span>{' '}
                        BATCHES
                      </h3>
                      <p className="mt-1 text-[11px] font-semibold text-slate-300">
                        PW · Careerwill · RWA · Disha · ALLEN
                      </p>
                      <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-cyan-300 transition-transform duration-150 group-hover:translate-x-0.5">
                        <span>Join Official Telegram</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Animated Slide Progress Dots */}
        {totalSlides > 1 && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5">
            {Array.from({ length: totalSlides }).map((_, idx) => {
              const isActive = activeSlide === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Show banner ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 cursor-pointer ${
                    isActive ? 'w-7 bg-white/15' : 'w-1.5 bg-slate-600/80 hover:bg-slate-400'
                  }`}
                >
                  {isActive && (
                    <span
                      key={`fill-${activeSlide}`}
                      className="animate-slide-progress absolute inset-0 rounded-full bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);
PromoBannerCarousel.displayName = 'PromoBannerCarousel';
