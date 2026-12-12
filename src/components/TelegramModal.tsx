import React from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { AppConfig } from '../types';

interface TelegramModalProps {
  isOpen: boolean;
  onClose: () => void;
  appConfig: AppConfig;
}

export const TelegramModal: React.FC<TelegramModalProps> = React.memo(
  ({ isOpen, onClose, appConfig }) => {
    if (!isOpen) return null;

    return (
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/88 px-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="telegram-modal-title"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-modal-in border-beam-frame w-full max-w-[356px] rounded-[30px] shadow-[0_26px_68px_rgba(0,0,0,0.92),0_0_40px_rgba(56,189,248,0.22)]"
        >
          <div className="relative overflow-hidden rounded-[28.5px] bg-gradient-to-b from-[#111b33] via-[#0e1526] to-[#0a1020] p-6 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 h-36 w-52 -translate-x-1/2 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(56,189,248,0.24) 0%, transparent 72%)',
              }}
            />

            {/* Top Animated Telegram Icon */}
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
              <span className="animate-pulse-ring pointer-events-none absolute h-16 w-16 rounded-full border border-cyan-400/50" />
              <div className="animate-float-slow relative flex h-16 w-16 items-center justify-center rounded-full border border-cyan-300/45 bg-gradient-to-br from-[#193b5e] to-[#0e1c33] shadow-[0_0_28px_rgba(56,189,248,0.34)]">
                <Send className="h-6.5 w-6.5 -translate-x-0.5 translate-y-0.5 text-[#38bdf8]" />
              </div>
            </div>

            {/* Title */}
            <h3
              id="telegram-modal-title"
              className="mt-4 font-display text-xl font-extrabold tracking-tight text-white"
            >
              {appConfig.telegramTitle}
            </h3>

            {/* Description */}
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              {appConfig.telegramDescription}
            </p>

            {/* Actions */}
            <div className="mt-6 space-y-2.5">
              <a
                href={appConfig.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="btn-shimmer flex h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8] text-sm font-extrabold text-[#050814] shadow-[0_12px_28px_rgba(56,189,248,0.35)] transition-transform duration-150 active:scale-[0.97]"
              >
                <Send className="h-4 w-4" />
                <span>Join Telegram</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>

              <button
                type="button"
                onClick={onClose}
                className="flex h-[46px] w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-300 transition-all duration-150 active:scale-[0.98] hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
TelegramModal.displayName = 'TelegramModal';
