import React from 'react';
import { Bell, BellOff, Check, Sparkles } from 'lucide-react';
import { AppThemeId, THEME_PRESETS } from '../utils/userPrefs';

interface NotificationPermissionModalProps {
  isOpen: boolean;
  loading?: boolean;
  theme?: AppThemeId;
  onAllow: () => void;
  onDeny: () => void;
}

export const NotificationPermissionModal: React.FC<NotificationPermissionModalProps> = React.memo(
  ({ isOpen, loading = false, theme = 'cyan', onAllow, onDeny }) => {
    if (!isOpen) return null;
    const palette = THEME_PRESETS[theme] ?? THEME_PRESETS.cyan;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-modal-title"
      >
        <div className="animate-modal-in border-beam-frame w-full max-w-[356px] rounded-[30px] shadow-[0_24px_60px_rgba(0,0,0,0.88),0_0_32px_rgba(56,189,248,0.16)]">
          <div className="relative overflow-hidden rounded-[28.5px] bg-[#0e1527] px-6 pb-6 pt-7 text-center">
            {/* Bell Hero */}
            <div className="relative mx-auto flex h-18 w-18 items-center justify-center">
              <div
                className={`animate-float-slow relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr ${palette.swatch} text-[#050814] shadow-[0_10px_28px_rgba(56,189,248,0.32)]`}
              >
                <Bell className="h-8 w-8" strokeWidth={2.3} />
              </div>
              <span className="absolute right-0.5 top-0.5 flex h-4 w-4">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-[#11192e] bg-rose-500" />
              </span>
            </div>

            {/* Badge & Title */}
            <div className="mt-5">
              <p
                className={`inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-[0.22em] ${palette.primaryText}`}
              >
                <Sparkles className="h-3 w-3" />
                Instant Post Alerts
              </p>

              <h2
                id="notif-modal-title"
                className="mt-2 font-display text-[22px] font-extrabold tracking-tight text-white leading-snug"
              >
                Allow Notifications?
              </h2>

              <p className="mt-2 text-[13px] leading-relaxed text-slate-300/90">
                Jab bhi koi naya <span className="font-semibold text-white">Post, Poll ya Batch Update</span>{' '}
                aaye, seedha aapke phone par notification girega!
              </p>
            </div>

            {/* Mini Phone Notification Preview Card */}
            <div className="mt-4.5 rounded-2xl border border-white/[0.09] bg-white/[0.04] p-3 text-left">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="GB STUDY"
                  decoding="async"
                  className="h-9 w-9 shrink-0 rounded-xl border border-white/15 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11.5px] font-extrabold text-white">
                      GB STUDY · New Post 📢
                    </p>
                    <span className="shrink-0 text-[10px] text-slate-400">now</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-300">
                    Naya update aur poll publish hua hai!
                  </p>
                </div>
              </div>
            </div>

            {/* Allow & Deny Action Buttons */}
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={onDeny}
                className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-white/[0.12] bg-white/[0.05] text-sm font-bold text-slate-300 transition-transform active:scale-95 hover:bg-white/[0.1] hover:text-white disabled:opacity-60 cursor-pointer"
              >
                <BellOff className="h-4 w-4" />
                <span>Deny</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={onAllow}
                className={`btn-shimmer flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r ${palette.swatch} text-sm font-extrabold text-[#050814] transition-transform active:scale-95 disabled:opacity-75 cursor-pointer`}
              >
                {loading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#050814] border-t-transparent" />
                ) : (
                  <>
                    <Check className="h-4.5 w-4.5" strokeWidth={2.8} />
                    <span>Allow</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-[10.5px] text-slate-500">
              Aap kabhi bhi App Settings se notifications ON ya OFF kar sakte hain.
            </p>
          </div>
        </div>
      </div>
    );
  }
);
NotificationPermissionModal.displayName = 'NotificationPermissionModal';
