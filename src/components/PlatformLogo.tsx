import React from 'react';
import { PlatformItem } from '../types';

interface PlatformLogoProps {
  logoType: PlatformItem['logoType'];
  name: string;
  size?: 'sm' | 'md' | 'lg';
  iconUrl?: string;
}

export const PlatformLogo: React.FC<PlatformLogoProps> = React.memo(({
  logoType,
  name,
  size = 'md',
  iconUrl,
}) => {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg text-[10px]'
      : size === 'lg'
        ? 'w-24 h-24 rounded-[22px] text-xl'
        : 'w-14 h-14 rounded-2xl text-sm';

  if (logoType === 'custom' && iconUrl) {
    const isDataUri = iconUrl.startsWith('data:');
    return (
      <div
        className={`${sizeClass} overflow-hidden bg-[#0e1526] border border-white/15 shrink-0 flex items-center justify-center`}
      >
        <img
          src={iconUrl}
          alt={name}
          loading={isDataUri ? 'eager' : 'lazy'}
          decoding="async"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  if (logoType === 'gb-study') {
    return (
      <div className={`${sizeClass} overflow-hidden bg-[#060913] border border-cyan-500/30 shrink-0`}>
        <img
          src="/pwa-192x192.png"
          alt={name}
          decoding="async"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  switch (logoType) {
    case 'career-will':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <svg viewBox="0 0 64 64" className="w-full h-full">
            <rect x="6" y="6" width="52" height="52" rx="12" fill="none" stroke="#111827" strokeWidth="3.5" />
            <path d="M16 12 L48 12" stroke="#10b981" strokeWidth="4" strokeLinecap="round" />
            <path d="M16 52 L48 52" stroke="#3b82f6" strokeWidth="4" strokeLinecap="round" />
            <text x="24" y="42" textAnchor="middle" fill="#ef4444" fontSize="24" fontWeight="900" fontFamily="sans-serif">
              C
            </text>
            <text x="41" y="42" textAnchor="middle" fill="#111827" fontSize="22" fontWeight="900" fontFamily="sans-serif">
              W
            </text>
          </svg>
        </div>
      );

    case 'pw':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#07090e] border border-white/15 flex items-center justify-center shrink-0 p-1`}>
          <svg viewBox="0 0 64 64" className="w-full h-full">
            <circle cx="32" cy="32" r="27" fill="none" stroke="#ffffff" strokeWidth="2.2" />
            <circle cx="32" cy="32" r="22" fill="none" stroke="#ffffff" strokeWidth="2" />
            <text x="24" y="37" textAnchor="middle" fill="#ffffff" fontSize="21" fontWeight="800" fontFamily="serif">
              P
            </text>
            <text x="39" y="42" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="800" fontFamily="serif">
              W
            </text>
          </svg>
        </div>
      );

    case 'mission-jeet':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#131824] border border-white/[0.06] flex items-center justify-center shrink-0`} />
      );

    case 'pw-pi':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#06080c] border border-white/12 flex items-center justify-center shrink-0`}>
          <span className="font-display font-extrabold text-white tracking-tight text-2xl leading-none">pi</span>
        </div>
      );

    case 'pw-book':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#080a10] border border-white/15 flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-2 border-white flex flex-col items-center justify-center bg-[#06080f]">
            <span className="text-[11px] font-black text-white leading-none">PW</span>
            <span className="text-[6px] font-bold text-slate-200 tracking-wider mt-0.5">BOOKS</span>
          </div>
        </div>
      );

    case 'pw-infinity':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#131824] border border-white/[0.08] flex items-center justify-center shrink-0`}>
          <div className="w-full h-full bg-gradient-to-br from-[#1b1f38] to-[#2e1b46] flex flex-col items-center justify-center">
            <span className="text-lg font-black text-white leading-none">∞</span>
            <span className="text-[6.5px] font-bold text-indigo-200 tracking-wider mt-0.5">INFINITY</span>
          </div>
        </div>
      );

    case 'rwa':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-[3px] border-red-600 bg-white flex flex-col items-center justify-center">
            <span className="text-[11px] font-black text-slate-900 leading-none">RWA</span>
            <span className="text-[5px] font-extrabold text-blue-700 tracking-tight mt-0.5">ANKIT</span>
          </div>
        </div>
      );

    case 'topper-wisdom':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#0b1328] border border-amber-400/40 flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-2 border-amber-400 bg-[#0b132b] flex flex-col items-center justify-center">
            <span className="text-[7.5px] font-extrabold text-amber-300 text-center leading-tight">TOPPER</span>
            <span className="text-[6px] font-bold text-white/90 text-center leading-tight">WISDOM</span>
          </div>
        </div>
      );

    case 'unacademy':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#0a1826] border border-emerald-400/25 flex items-center justify-center shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-9 h-9">
            <path d="M18 19 v14 a14 14 0 0 0 28 0 V19" fill="none" stroke="#10b981" strokeWidth="7" strokeLinecap="round" />
            <path d="M23 44 a11 11 0 0 0 18 0" fill="none" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'gs-vision':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-2`}>
          <div className="grid grid-cols-2 gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-red-500 block" />
            <span className="w-3.5 h-3.5 rounded-full bg-blue-600 block" />
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 block" />
            <span className="w-3.5 h-3.5 rounded-full bg-amber-400 block" />
          </div>
        </div>
      );

    case 'future-kul':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#161922] border border-white/15 flex items-center justify-center shrink-0 p-1`}>
          <div className="text-center leading-tight">
            <span className="block text-[7.5px] font-black text-white tracking-tight">FUTUREKUL</span>
            <span className="block text-[5.5px] font-semibold text-rose-400">COACHING</span>
          </div>
        </div>
      );

    case 'apna-college':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#070a10] border border-white/15 flex items-center justify-center shrink-0 p-1`}>
          <div className="text-center leading-none">
            <span className="block text-[8px] font-black text-orange-400">APNA</span>
            <span className="block text-[7.5px] font-bold text-white mt-0.5">COLLEGE</span>
          </div>
        </div>
      );

    case 'testbook':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#1e293b] border border-cyan-400/20 flex items-center justify-center shrink-0 p-2`}>
          <svg viewBox="0 0 64 64" className="w-full h-full">
            <polygon points="32,8 56,22 32,36 8,22" fill="#06b6d4" />
            <polygon points="8,22 32,36 32,56 8,42" fill="#0284c7" />
            <polygon points="56,22 32,36 32,56 56,42" fill="#38bdf8" />
          </svg>
        </div>
      );

    case 'eduteria':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#f8fafc] flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-xl border border-emerald-600/30 flex flex-col items-center justify-center">
            <span className="text-base leading-none">🌳</span>
            <span className="text-[7px] font-black text-emerald-800 tracking-tight mt-0.5">EDUTERIA</span>
          </div>
        </div>
      );

    case 'career-wala':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <div className="w-[88%] h-[88%] rounded-full border-2 border-slate-900 flex flex-col items-center justify-center bg-sky-50">
            <span className="text-[7px] font-black text-sky-700 leading-none">CAREER</span>
            <span className="text-[8px] font-black text-slate-900 leading-none mt-0.5">WALA</span>
          </div>
        </div>
      );

    case 'disha':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-2 border-red-600 bg-sky-50 flex flex-col items-center justify-center">
            <span className="text-[7px] font-black text-red-600 leading-none">DISHA</span>
            <span className="text-[6px] font-bold text-blue-800 leading-none mt-0.5">ONLINE</span>
          </div>
        </div>
      );

    case 'allen':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#007a3d] flex items-center justify-center shrink-0`}>
          <span className="font-display font-black text-white tracking-wider text-xs">ALLEN</span>
        </div>
      );

    case 'target-board':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#fff1f2] flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-2 border-rose-600 flex flex-col items-center justify-center">
            <span className="text-[7px] font-black text-rose-700 leading-none">TARGET</span>
            <span className="text-[7px] font-black text-slate-900 leading-none mt-0.5">BOARD</span>
          </div>
        </div>
      );

    case 'science-fun':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#facc15] flex items-center justify-center shrink-0`}>
          <span className="font-display font-black text-[#111827] text-xl tracking-tighter">S F</span>
        </div>
      );

    case 'just-padhle':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#1e1035] border border-purple-400/30 flex items-center justify-center shrink-0`}>
          <svg viewBox="0 0 64 64" className="w-9 h-9">
            <circle cx="32" cy="26" r="14" fill="none" stroke="#c084fc" strokeWidth="4" />
            <path d="M25 44 h14 M27 50 h10" stroke="#e9d5ff" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'pramar':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#131824] border border-white/[0.06] flex items-center justify-center shrink-0`} />
      );

    case 'md-classes':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <div className="text-center">
            <span className="block text-sm font-black text-orange-600 leading-none">MD</span>
            <span className="block text-[6px] font-bold text-slate-800 tracking-tight">CLASSES</span>
          </div>
        </div>
      );

    case 'pw-book-2':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#080a10] border border-white/15 flex items-center justify-center shrink-0 p-1`}>
          <div className="w-full h-full rounded-full border-2 border-white flex flex-col items-center justify-center bg-[#06080f]">
            <span className="text-[10px] font-black text-white leading-none">PW</span>
            <span className="text-[5.5px] font-bold text-slate-200 mt-0.5">BOOKS</span>
          </div>
        </div>
      );

    case 'kd-live':
      return (
        <div className={`${sizeClass} overflow-hidden bg-white flex items-center justify-center shrink-0 p-1`}>
          <div className="text-center">
            <span className="block text-sm font-black text-red-600 leading-none">KD</span>
            <span className="block text-[7px] font-extrabold text-blue-900 tracking-wider">LIVE</span>
          </div>
        </div>
      );

    case 'utkarsh':
      return (
        <div className={`${sizeClass} overflow-hidden bg-[#181614] border border-amber-400/30 flex items-center justify-center shrink-0 p-1`}>
          <div className="text-center">
            <span className="block text-[11px] font-black text-amber-400 leading-none">卐</span>
            <span className="block text-[5.5px] font-extrabold text-white tracking-wider mt-0.5">UTKARSH</span>
          </div>
        </div>
      );
  }
});
PlatformLogo.displayName = 'PlatformLogo';
