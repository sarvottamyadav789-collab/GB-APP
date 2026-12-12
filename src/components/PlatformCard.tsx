import React, { useState } from 'react';
import { ArrowRight, Clock, Star } from 'lucide-react';
import { PlatformItem } from '../types';
import { PlatformLogo } from './PlatformLogo';

const ACCENT_STYLES = [
  {
    topRim: 'via-cyan-300/65',
    hoverBorder: 'hover:border-cyan-400/55',
    ambientGlow: 'radial-gradient(circle at 12% 20%, rgba(56,189,248,0.16), transparent 56%)',
    arrowBg:
      'border-cyan-400/30 bg-cyan-500/14 text-[#38bdf8] group-hover:border-cyan-300/75 group-hover:bg-cyan-400/25 group-hover:shadow-[0_0_16px_rgba(56,189,248,0.4)]',
  },
  {
    topRim: 'via-indigo-300/65',
    hoverBorder: 'hover:border-indigo-400/55',
    ambientGlow: 'radial-gradient(circle at 12% 20%, rgba(129,140,248,0.16), transparent 56%)',
    arrowBg:
      'border-indigo-400/30 bg-indigo-500/14 text-indigo-300 group-hover:border-indigo-300/75 group-hover:bg-indigo-400/25 group-hover:shadow-[0_0_16px_rgba(129,140,248,0.4)]',
  },
  {
    topRim: 'via-teal-300/65',
    hoverBorder: 'hover:border-teal-400/55',
    ambientGlow: 'radial-gradient(circle at 12% 20%, rgba(45,212,191,0.16), transparent 56%)',
    arrowBg:
      'border-teal-400/30 bg-teal-500/14 text-teal-300 group-hover:border-teal-300/75 group-hover:bg-teal-400/25 group-hover:shadow-[0_0_16px_rgba(45,212,191,0.4)]',
  },
  {
    topRim: 'via-sky-300/65',
    hoverBorder: 'hover:border-sky-400/55',
    ambientGlow: 'radial-gradient(circle at 12% 20%, rgba(56,189,248,0.16), transparent 56%)',
    arrowBg:
      'border-sky-400/30 bg-sky-500/14 text-sky-300 group-hover:border-sky-300/75 group-hover:bg-sky-400/25 group-hover:shadow-[0_0_16px_rgba(56,189,248,0.4)]',
  },
] as const;

interface PlatformCardProps {
  platform: PlatformItem;
  index: number;
  layout: 'list' | 'grid';
  isPinned: boolean;
  onOpen: (platform: PlatformItem) => void;
  onToggleFavorite: (platformId: string, platformName: string) => void;
}

export const PlatformCard: React.FC<PlatformCardProps> = React.memo(
  ({ platform, index, layout, isPinned, onOpen, onToggleFavorite }) => {
    const accent = ACCENT_STYLES[index % 4];
    const [justPopped, setJustPopped] = useState(false);

    // Cap entrance delay to first 10 visible items so long lists stay instant
    const revealDelay = index < 10 ? `${index * 36}ms` : '0ms';

    const handlePinClick = () => {
      setJustPopped(true);
      onToggleFavorite(platform.id, platform.name);
      setTimeout(() => setJustPopped(false), 400);
    };

    if (layout === 'grid') {
      return (
        <div
          className="animate-card-reveal relative"
          style={{ animationDelay: revealDelay }}
        >
          <button
            type="button"
            onClick={() => onOpen(platform)}
            className={`group relative flex min-h-[162px] w-full flex-col items-center justify-center overflow-hidden rounded-[24px] border bg-gradient-to-br from-[#142038] via-[#0e1628] to-[#090f1e] px-3 pb-4 pt-6 text-center shadow-[0_10px_26px_rgba(0,0,0,0.42)] transition-all duration-200 active:scale-[0.96] hover:-translate-y-0.5 cursor-pointer ${
              isPinned
                ? 'border-amber-400/50 shadow-[0_10px_28px_rgba(245,158,11,0.14)]'
                : 'border-white/[0.11]'
            } ${accent.hoverBorder}`}
          >
            {/* Ambient Corner Glow (pure radial gradient — zero blur lag) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-200 group-hover:opacity-100"
              style={{
                backgroundImage: isPinned
                  ? 'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.2), transparent 62%)'
                  : accent.ambientGlow,
              }}
            />

            {/* Top Specular Edge */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent ${
                isPinned ? 'via-amber-300/80' : accent.topRim
              } to-transparent`}
            />

            <div className="relative z-10 shrink-0 transition-transform duration-200 group-hover:scale-105">
              <PlatformLogo
                logoType={platform.logoType}
                name={platform.name}
                iconUrl={platform.iconUrl}
                size="md"
              />
            </div>

            <h2 className="relative z-10 mt-3 w-full truncate font-display text-[14.5px] font-bold tracking-tight text-white">
              {platform.name}
            </h2>
            {platform.subtitle && (
              <p className="relative z-10 mt-0.5 w-full truncate text-[11px] text-slate-400">
                {platform.subtitle}
              </p>
            )}
          </button>

          <button
            type="button"
            onClick={handlePinClick}
            aria-label={isPinned ? `Unpin ${platform.name}` : `Pin ${platform.name} to top`}
            className={`absolute right-2.5 top-2.5 z-10 flex h-7.5 w-7.5 items-center justify-center rounded-full border transition-all duration-150 active:scale-90 cursor-pointer ${
              isPinned
                ? 'border-amber-400/55 bg-amber-400/20 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                : 'border-white/10 bg-[#0b1222]/90 text-slate-400 hover:border-white/25 hover:text-amber-200'
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${isPinned ? 'fill-amber-300' : ''} ${
                justPopped ? 'animate-star-pop' : ''
              }`}
            />
          </button>
        </div>
      );
    }

    return (
      <div
        className="animate-card-reveal relative"
        style={{ animationDelay: revealDelay }}
      >
        <button
          type="button"
          onClick={() => onOpen(platform)}
          className={`group relative flex min-h-[100px] w-full items-center justify-between gap-3.5 overflow-hidden rounded-[24px] border bg-gradient-to-br from-[#142038] via-[#0e1628] to-[#090f1e] px-4 py-4 text-left shadow-[0_10px_26px_rgba(0,0,0,0.42)] transition-all duration-200 active:scale-[0.98] hover:-translate-y-0.5 cursor-pointer ${
            isPinned
              ? 'border-amber-400/50 shadow-[0_10px_28px_rgba(245,158,11,0.14)]'
              : 'border-white/[0.11]'
          } ${accent.hoverBorder}`}
        >
          {/* Ambient Corner Glow (pure radial gradient — zero blur lag) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-200 group-hover:opacity-100"
            style={{
              backgroundImage: isPinned
                ? 'radial-gradient(circle at 12% 25%, rgba(245,158,11,0.18), transparent 58%)'
                : accent.ambientGlow,
            }}
          />

          {/* Top Specular Edge */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent ${
              isPinned ? 'via-amber-300/80' : accent.topRim
            } to-transparent`}
          />

          <div className="relative z-10 flex min-w-0 items-center gap-4 pr-10">
            <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
              <PlatformLogo
                logoType={platform.logoType}
                name={platform.name}
                iconUrl={platform.iconUrl}
                size="md"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-[16.5px] font-bold tracking-tight text-white">
                  {platform.name}
                </h2>
              </div>
              {platform.subtitle && (
                <p className="mt-1 truncate text-xs text-slate-400">{platform.subtitle}</p>
              )}
            </div>
          </div>

          <div
            className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${accent.arrowBg}`}
          >
            <ArrowRight className="h-4.5 w-4.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={handlePinClick}
          aria-label={isPinned ? `Unpin ${platform.name}` : `Pin ${platform.name} to top`}
          className={`absolute right-16 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border transition-all duration-150 active:scale-90 cursor-pointer ${
            isPinned
              ? 'border-amber-400/55 bg-amber-400/20 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
              : 'border-white/[0.09] bg-[#0b1222]/90 text-slate-500 hover:border-white/25 hover:text-amber-200'
          }`}
        >
          <Star
            className={`h-3.5 w-3.5 ${isPinned ? 'fill-amber-300' : ''} ${
              justPopped ? 'animate-star-pop' : ''
            }`}
          />
        </button>
      </div>
    );
  }
);
PlatformCard.displayName = 'PlatformCard';

interface UpcomingPlatformCardProps {
  platform: PlatformItem;
  index?: number;
  onOpen: (platform: PlatformItem) => void;
}

export const UpcomingPlatformCard: React.FC<UpcomingPlatformCardProps> = React.memo(
  ({ platform, index = 0, onOpen }) => {
    const revealDelay = index < 10 ? `${index * 40}ms` : '0ms';
    return (
      <button
        type="button"
        onClick={() => onOpen(platform)}
        style={{ animationDelay: revealDelay }}
        className="animate-card-reveal group relative flex min-h-[100px] w-full items-center justify-between gap-3.5 overflow-hidden rounded-[24px] border border-amber-400/30 bg-gradient-to-br from-[#191b31] via-[#101526] to-[#0a0f1d] px-4 py-4 text-left shadow-[0_10px_26px_rgba(0,0,0,0.42)] transition-all duration-200 active:scale-[0.98] hover:-translate-y-0.5 hover:border-amber-300/55 cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 20%, rgba(245,158,11,0.16), transparent 58%)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/75 to-transparent"
        />

        <div className="relative z-10 flex min-w-0 items-center gap-4">
          <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
            <PlatformLogo
              logoType={platform.logoType}
              name={platform.name}
              iconUrl={platform.iconUrl}
              size="md"
            />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-[16.5px] font-bold tracking-tight text-white">
              {platform.name}
            </h2>
            <p className="mt-1 truncate text-xs text-amber-200/80">
              {platform.subtitle || 'Launching soon on GB STUDY'}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 items-center gap-1.5 text-xs font-bold text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          <span>Soon</span>
        </div>
      </button>
    );
  }
);
UpcomingPlatformCard.displayName = 'UpcomingPlatformCard';
