import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 active:scale-[0.98] cursor-pointer"
      >
        <Download className="h-4 w-4" />
        <span>Install GB STUDY App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 active:scale-[0.98] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Install on iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-xs rounded-[24px] border border-white/15 bg-[#121622] p-5 text-left shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h4 className="font-display text-base font-bold text-white">
                Install GB STUDY on iOS
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                1. Safari mein neeche <strong>Share</strong> icon par tap karein.
                <br />
                2. Neeche scroll karke <strong>Add to Home Screen</strong> chunein.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 h-10 w-full rounded-xl bg-white/[0.1] text-xs font-semibold text-white hover:bg-white/[0.15] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
