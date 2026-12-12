import React, { useState } from 'react';
import { ArrowRight, Lock, User } from 'lucide-react';

interface WelcomeScreenProps {
  onContinue: (name: string) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onContinue }) => {
  const [name, setName] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const previewFirstName = name.trim().split(' ')[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter your full name');
      return;
    }
    setError('');
    setIsSubmitting(true);
    setTimeout(() => {
      onContinue(trimmed);
    }, 180);
  };

  return (
    <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-8">
      <div className="animate-modal-in border-beam-frame w-full max-w-[388px] rounded-[32px] shadow-[0_28px_72px_rgba(0,0,0,0.88),0_0_44px_rgba(56,189,248,0.18)]">
        <div className="relative overflow-hidden rounded-[30.5px] bg-gradient-to-b from-[#101930] via-[#0c1324] to-[#080d1a] p-6 sm:p-7">
          {/* Ambient Top Dome Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(129,140,248,0.08) 50%, transparent 72%)',
            }}
          />

          {/* Top Icon + Brand */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="relative flex items-center justify-center">
              <div className="animate-spin-orbit-slow pointer-events-none absolute h-[98px] w-[98px] rounded-full border border-cyan-400/25 border-t-cyan-300/75" />
              <div className="animate-float-slow border-beam-frame rounded-[24px] shadow-[0_14px_32px_rgba(0,0,0,0.65)]">
                <div className="relative h-[74px] w-[74px] overflow-hidden rounded-[22.5px] bg-[#060913]">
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

            <h1 className="mt-5 font-display text-[34px] font-extrabold tracking-tight leading-none">
              <span className="text-white">GB </span>
              <span className="animate-gradient-text bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#a78bfa] bg-clip-text text-transparent">
                STUDY
              </span>
            </h1>

            <p className="mt-2 text-[10px] font-bold tracking-[0.28em] text-slate-400 uppercase">
              GB <span className="text-[#38bdf8]">FREE STUDY</span>
            </p>

            <h2 className="mt-5 font-display text-[22px] font-bold tracking-tight text-white">
              {previewFirstName ? `Welcome, ${previewFirstName}` : 'Welcome Student'}
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
              {previewFirstName
                ? 'Your personalized study hub, batches, and updates are ready.'
                : 'Enter your name to unlock all study platforms, live posts, and updates.'}
            </p>
          </div>

          {/* Student Name Form */}
          <form onSubmit={handleSubmit} className="relative z-10 mt-6 space-y-4">
            <div className="relative pt-1">
              <label
                htmlFor="student-name"
                className={`absolute left-3.5 -top-1.5 z-10 rounded bg-[#0d1528] px-1.5 text-[11px] font-semibold transition-colors duration-150 ${
                  isFocused ? 'text-[#38bdf8]' : 'text-slate-400'
                }`}
              >
                Enter Your Full Name
              </label>
              <div
                className={`flex items-center gap-3 rounded-2xl border bg-[#060a14] px-4 py-3.5 transition-all duration-200 ${
                  isFocused
                    ? 'border-[#38bdf8] shadow-[0_0_0_3px_rgba(56,189,248,0.16),0_8px_24px_rgba(56,189,248,0.12)]'
                    : 'border-white/14 hover:border-white/25'
                }`}
              >
                <User
                  className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                    isFocused ? 'text-[#38bdf8]' : 'text-slate-400'
                  }`}
                />
                <input
                  id="student-name"
                  type="text"
                  value={name}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={isFocused ? 'e.g. Aarav Sharma' : 'Enter Your Full Name'}
                  autoComplete="name"
                  className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-400/80 focus:outline-none"
                />
              </div>
              {error && <p className="mt-1.5 ml-1 text-xs font-medium text-rose-400">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-shimmer group flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8] px-5 text-sm font-extrabold text-[#050814] shadow-[0_12px_30px_rgba(56,189,248,0.34)] transition-transform duration-150 active:scale-[0.97] disabled:opacity-90 cursor-pointer"
            >
              {isSubmitting ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#050814] border-t-transparent" />
              ) : (
                <>
                  <span>Continue to Platform Hub</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          {/* Security Note */}
          <div className="relative z-10 mt-5 flex items-center justify-center gap-2 px-2 text-center text-[11px] leading-snug text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-400/65" />
            <span>Local private profile · Direct secure access</span>
          </div>
        </div>
      </div>
    </div>
  );
};
