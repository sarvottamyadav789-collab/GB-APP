import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

const FLOATING_SPARKS = [
  { left: '16%', top: '70%', size: 4, delay: '0s', duration: '2.3s', color: 'bg-cyan-300' },
  { left: '82%', top: '66%', size: 3.5, delay: '0.45s', duration: '2.6s', color: 'bg-indigo-300' },
  { left: '28%', top: '82%', size: 3, delay: '0.9s', duration: '2.4s', color: 'bg-teal-300' },
  { left: '72%', top: '80%', size: 4.5, delay: '0.25s', duration: '2.7s', color: 'bg-sky-200' },
  { left: '10%', top: '44%', size: 3, delay: '1.15s', duration: '2.5s', color: 'bg-violet-300' },
  { left: '90%', top: '42%', size: 3.5, delay: '0.65s', duration: '2.2s', color: 'bg-cyan-200' },
  { left: '46%', top: '88%', size: 3, delay: '0.35s', duration: '2.8s', color: 'bg-teal-200' },
  { left: '58%', top: '18%', size: 3.5, delay: '0.8s', duration: '2.5s', color: 'bg-cyan-300' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(14);
  const [statusLabel, setStatusLabel] = useState('Initializing study space...');
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setProgress(48);
      setStatusLabel('Loading study platforms...');
    }, 260);

    const t2 = setTimeout(() => {
      setProgress(84);
      setStatusLabel('Syncing free batches & posts...');
    }, 760);

    const t3 = setTimeout(() => {
      setProgress(100);
      setStatusLabel('Ready to study!');
    }, 1220);

    const t4 = setTimeout(() => {
      setExiting(true);
    }, 1520);

    const t5 = setTimeout(() => {
      onComplete();
    }, 1840);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [onComplete]);

  return (
    <div
      className={`relative z-10 flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center select-none transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.04]' : 'opacity-100 scale-100'
      }`}
    >
      {/* Center Radial Spotlight Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(129,140,248,0.12) 38%, transparent 70%)',
        }}
      />

      {/* Cinematic Orbital Crest Stage */}
      <div className="relative mb-10 flex h-64 w-64 items-center justify-center">
        {/* Rising Luminous Micro-Sparks */}
        {FLOATING_SPARKS.map((spark, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className={`animate-spark-rise pointer-events-none absolute rounded-full ${spark.color} shadow-[0_0_10px_rgba(56,189,248,0.9)]`}
            style={{
              left: spark.left,
              top: spark.top,
              width: `${spark.size}px`,
              height: `${spark.size}px`,
              animationDelay: spark.delay,
              animationDuration: spark.duration,
            }}
          />
        ))}

        {/* Dual Staggered Sonar Shockwave Rings */}
        <div className="animate-pulse-ring pointer-events-none absolute h-40 w-40 rounded-full border border-cyan-400/55" />
        <div
          className="animate-pulse-ring pointer-events-none absolute h-40 w-40 rounded-full border border-indigo-400/45"
          style={{ animationDelay: '1.25s' }}
        />

        {/* Outermost Constellation Orbit Ring with Dual Glowing Satellites */}
        <div className="animate-spin-orbit pointer-events-none absolute h-60 w-60 rounded-full border border-dashed border-cyan-400/20">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_16px_rgba(56,189,248,1)]" />
          <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-violet-300 shadow-[0_0_12px_rgba(167,139,250,0.95)]" />
        </div>

        {/* Middle Counter-Rotating Energy Arc */}
        <div className="animate-spin-reverse-slow pointer-events-none absolute h-48 w-48 rounded-full border-2 border-transparent border-t-cyan-300/85 border-r-teal-300/45 border-b-indigo-400/50">
          <span className="absolute right-4 top-5 h-2 w-2 rounded-full bg-teal-200 shadow-[0_0_12px_rgba(94,234,212,0.95)]" />
        </div>

        {/* Inner Crisp Luminous Halo */}
        <div className="animate-spin-orbit-slow pointer-events-none absolute h-40 w-40 rounded-full border border-white/10 border-l-sky-300/70" />

        {/* Spring-Revealed Floating App Crest with Rotating Prism Rim + Gloss Sheen */}
        <div className="animate-splash-crest relative">
          <div className="animate-float-slow relative rounded-[36px] p-[2.5px] shadow-[0_28px_68px_rgba(0,0,0,0.88),0_0_48px_rgba(56,189,248,0.34)] overflow-hidden">
            {/* Rotating Conic Prism Border */}
            <div
              aria-hidden="true"
              className="animate-spin-reverse pointer-events-none absolute -inset-10"
              style={{
                background:
                  'conic-gradient(from 0deg, #5eead4, #38bdf8, #818cf8, #c084fc, #38bdf8, #5eead4)',
              }}
            />

            {/* Crest Surface with Light-Beam Sweep */}
            <div className="btn-shimmer relative h-32 w-32 overflow-hidden rounded-[33.5px] bg-[#060913]">
              <img
                src="/pwa-192x192.png"
                alt="GB STUDY"
                decoding="async"
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Kinetic Brand Typography Reveal */}
      <div className="animate-card-reveal flex flex-col items-center" style={{ animationDelay: '140ms' }}>
        <h1 className="font-display text-[42px] font-black tracking-tight leading-none drop-shadow-[0_6px_24px_rgba(56,189,248,0.28)]">
          <span className="text-white">GB </span>
          <span className="animate-gradient-text bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#a78bfa] bg-clip-text text-transparent">
            STUDY
          </span>
        </h1>

        {/* Expanding Luminous Accent Beam */}
        <div
          className="animate-line-expand mt-3 h-[2.5px] w-28 rounded-full bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_14px_rgba(56,189,248,0.8)]"
          style={{ animationDelay: '240ms' }}
        />

        <p
          className="animate-card-reveal mt-3 text-[11px] font-extrabold tracking-[0.32em] text-slate-300/95 uppercase"
          style={{ animationDelay: '260ms' }}
        >
          GB <span className="text-[#38bdf8]">FREE STUDY</span>
        </p>

        {/* Sleek Animated Launch Progress Track */}
        <div
          className="animate-card-reveal mt-8 w-60"
          style={{ animationDelay: '320ms' }}
        >
          <div className="relative h-[7px] w-full overflow-hidden rounded-full border border-white/[0.08] bg-white/[0.06] p-[1px]">
            <div
              className="btn-shimmer relative h-full rounded-full bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8] transition-[width] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[0_0_16px_rgba(56,189,248,0.8)]"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-400 transition-opacity duration-200">{statusLabel}</span>
            <span className="font-bold text-cyan-300 tabular-nums">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
