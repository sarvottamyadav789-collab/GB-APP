import React from 'react';
import { AppThemeId, THEME_PRESETS } from '../utils/userPrefs';

interface CosmicBackgroundProps {
  intenseGlow?: boolean;
  theme?: AppThemeId;
  ultraEffects?: boolean;
}

const STARS = [
  { top: '7%', left: '14%', size: 2, delay: '0s', duration: '3.6s' },
  { top: '12%', left: '82%', size: 2.5, delay: '0.7s', duration: '4.2s' },
  { top: '21%', left: '44%', size: 1.5, delay: '1.2s', duration: '3.4s' },
  { top: '29%', left: '9%', size: 2, delay: '1.5s', duration: '4.1s' },
  { top: '36%', left: '72%', size: 2, delay: '2.1s', duration: '3.9s' },
  { top: '48%', left: '89%', size: 2.5, delay: '0.4s', duration: '4.5s' },
  { top: '57%', left: '18%', size: 1.5, delay: '1.8s', duration: '3.7s' },
  { top: '67%', left: '80%', size: 2, delay: '0.9s', duration: '4.3s' },
  { top: '76%', left: '26%', size: 2.5, delay: '2.4s', duration: '4.0s' },
  { top: '86%', left: '68%', size: 2, delay: '1.1s', duration: '4.6s' },
];

const THEME_BACKDROPS: Record<AppThemeId, string> = {
  cyan:
    'radial-gradient(ellipse 90% 48% at 50% -8%, rgba(56,189,248,0.24), transparent 72%), ' +
    'radial-gradient(circle at 92% 12%, rgba(20,184,166,0.16), transparent 46%), ' +
    'radial-gradient(circle at 6% 52%, rgba(139,92,246,0.14), transparent 45%), ' +
    'radial-gradient(circle at 86% 92%, rgba(99,102,241,0.18), transparent 48%)',
  emerald:
    'radial-gradient(ellipse 90% 48% at 50% -8%, rgba(16,185,129,0.24), transparent 72%), ' +
    'radial-gradient(circle at 92% 12%, rgba(45,212,191,0.16), transparent 46%), ' +
    'radial-gradient(circle at 6% 52%, rgba(6,182,212,0.13), transparent 45%), ' +
    'radial-gradient(circle at 86% 92%, rgba(20,184,166,0.18), transparent 48%)',
  violet:
    'radial-gradient(ellipse 90% 48% at 50% -8%, rgba(168,85,247,0.26), transparent 72%), ' +
    'radial-gradient(circle at 92% 12%, rgba(236,72,153,0.16), transparent 46%), ' +
    'radial-gradient(circle at 6% 52%, rgba(99,102,241,0.15), transparent 45%), ' +
    'radial-gradient(circle at 86% 92%, rgba(217,70,239,0.17), transparent 48%)',
  gold:
    'radial-gradient(ellipse 90% 48% at 50% -8%, rgba(245,158,11,0.25), transparent 72%), ' +
    'radial-gradient(circle at 92% 12%, rgba(251,113,133,0.16), transparent 46%), ' +
    'radial-gradient(circle at 6% 52%, rgba(234,88,12,0.13), transparent 45%), ' +
    'radial-gradient(circle at 86% 92%, rgba(251,146,60,0.17), transparent 48%)',
};

export const CosmicBackground: React.FC<CosmicBackgroundProps> = React.memo(
  ({ intenseGlow = false, theme = 'cyan', ultraEffects = true }) => {
    const palette = THEME_PRESETS[theme] ?? THEME_PRESETS.cyan;
    const baseGradient = THEME_BACKDROPS[theme] ?? THEME_BACKDROPS.cyan;
    const centerGlow = intenseGlow
      ? ', radial-gradient(circle at 50% 34%, rgba(56,189,248,0.22), transparent 52%)'
      : '';

    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040711]"
        style={{ backgroundImage: `${baseGradient}${centerGlow}` }}
        aria-hidden="true"
      >
        {/* Subtle constellation micro-grid near top horizon (pure CSS radial dots, zero repaint cost) */}
        <div
          className="absolute inset-x-0 top-0 h-72 opacity-[0.14]"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.65) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage: 'linear-gradient(to bottom, black 0%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 100%)',
          }}
        />

        {/* Living Aurora Orbs (pure radial-gradient + GPU translate3d, NO CSS filter:blur for 60fps mobile) */}
        {ultraEffects && (
          <>
            <div
              className="animate-aurora-a absolute -top-24 -left-24 h-80 w-80 rounded-full"
              style={{ backgroundImage: palette.orbTop }}
            />
            <div
              className="animate-aurora-b absolute bottom-12 -right-24 h-80 w-80 rounded-full"
              style={{ backgroundImage: palette.orbBottom }}
            />
          </>
        )}

        {/* Dual Staggered Shooting Stars */}
        {ultraEffects && (
          <>
            <span
              className="animate-shooting-star absolute h-[1.5px] w-28 rounded-full"
              style={{
                top: '12%',
                left: '90%',
                animationDelay: '1.6s',
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.5) 45%, transparent 100%)',
              }}
            />
            <span
              className="animate-shooting-star absolute h-[1.5px] w-20 rounded-full"
              style={{
                top: '38%',
                left: '94%',
                animationDelay: '5.9s',
                animationDuration: '10.2s',
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.85) 0%, rgba(196,181,253,0.45) 45%, transparent 100%)',
              }}
            />
          </>
        )}

        {/* Depth-layered twinkling starfield */}
        {ultraEffects &&
          STARS.map((star, idx) => (
            <span
              key={idx}
              className={`animate-twinkle absolute rounded-full ${palette.starColor}`}
              style={{
                top: star.top,
                left: star.left,
                width: `${star.size}px`,
                height: `${star.size}px`,
                boxShadow: star.size >= 2.5 ? palette.starGlow : undefined,
                animationDelay: star.delay,
                animationDuration: star.duration,
              }}
            />
          ))}
      </div>
    );
  }
);
CosmicBackground.displayName = 'CosmicBackground';
