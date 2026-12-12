import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  onBackOnline?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ onBackOnline }) => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isChecking, setIsChecking] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const wasOfflineRef = useRef<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const onBackOnlineRef = useRef(onBackOnline);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onBackOnlineRef.current = onBackOnline;
  }, [onBackOnline]);

  // Hand off smoothly from pre-React boot offline shell once React is mounted
  useEffect(() => {
    const bootOverlay = document.getElementById('gb-boot-offline');
    if (bootOverlay && bootOverlay.parentNode) {
      bootOverlay.parentNode.removeChild(bootOverlay);
    }
  }, []);

  const showStillOfflineNotice = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setRetryFeedback('Abhi bhi internet band hai. Mobile Data ya Wi-Fi on karein.');
    feedbackTimerRef.current = setTimeout(() => {
      setRetryFeedback(null);
      feedbackTimerRef.current = null;
    }, 2800);
  }, []);

  // Directly probe /api/ping (does NOT trust stale navigator.onLine in Android URL-to-APK WebViews)
  const checkLiveConnectivity = useCallback(async (timeoutMs = 2800): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`/api/ping?t=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timer);
      return res.ok || res.status === 204;
    } catch {
      clearTimeout(timer);
      return false;
    }
  }, []);

  const markOnline = useCallback(() => {
    const cameFromOffline = wasOfflineRef.current;
    wasOfflineRef.current = false;
    setIsOffline(false);
    setRetryFeedback(null);
    if (cameFromOffline) {
      onBackOnlineRef.current?.();
    }
  }, []);

  const markOffline = useCallback(() => {
    wasOfflineRef.current = true;
    setIsOffline(true);
  }, []);

  // Immediate cold-launch check + WebView event listeners (online/offline/focus/visibility/pageshow)
  useEffect(() => {
    let cancelled = false;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      markOffline();
    } else {
      void checkLiveConnectivity(3000).then((reachable) => {
        if (cancelled) return;
        if (!reachable) {
          markOffline();
        }
      });
    }

    const recheckIfNeeded = () => {
      if (wasOfflineRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        void checkLiveConnectivity(2500).then((reachable) => {
          if (cancelled) return;
          if (reachable) {
            markOnline();
          } else {
            markOffline();
          }
        });
      }
    };

    const handleOffline = () => {
      markOffline();
    };

    const handleOnline = () => {
      void checkLiveConnectivity(2500).then((reachable) => {
        if (cancelled) return;
        if (reachable) {
          markOnline();
        }
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        recheckIfNeeded();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', recheckIfNeeded);
    window.addEventListener('pageshow', recheckIfNeeded);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', recheckIfNeeded);
      window.removeEventListener('pageshow', recheckIfNeeded);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkLiveConnectivity, markOffline, markOnline]);

  // Android WebView fallback polling while offline: auto-recovers within ~3s even if WebView skips 'online' event
  useEffect(() => {
    if (!isOffline) return;
    let cancelled = false;

    const intervalId = setInterval(() => {
      void checkLiveConnectivity(2200).then((reachable) => {
        if (!cancelled && reachable) {
          markOnline();
        }
      });
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isOffline, checkLiveConnectivity, markOnline]);

  const handleRetry = useCallback(async () => {
    if (isChecking) return;
    setIsChecking(true);
    setRetryFeedback(null);

    const reachable = await checkLiveConnectivity(2500);
    setIsChecking(false);

    if (reachable) {
      markOnline();
    } else {
      markOffline();
      showStillOfflineNotice();
    }
  }, [isChecking, checkLiveConnectivity, markOffline, markOnline, showStillOfflineNotice]);

  if (!isOffline) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="offline-popup-title"
      aria-describedby="offline-popup-desc"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#040711]/92 px-5 py-6"
    >
      <div className="animate-modal-pop relative w-full max-w-[356px] overflow-hidden rounded-[28px] border border-cyan-400/25 bg-gradient-to-b from-[#121c34] via-[#0c1324] to-[#080d1a] px-6 py-7 text-center shadow-[0_28px_72px_rgba(0,0,0,0.85),0_0_38px_rgba(56,189,248,0.16)]">
        {/* Top Luminous Accent Line */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/75 to-transparent"
        />

        {/* Animated Offline Icon Crest */}
        <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-full border border-cyan-400/45"
          />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/20 via-indigo-500/15 to-rose-500/15 shadow-[0_0_26px_rgba(56,189,248,0.22)]">
            <WifiOff className="h-8 w-8 text-[#38bdf8]" strokeWidth={2.2} />
          </div>
        </div>

        <h2
          id="offline-popup-title"
          className="font-display text-[22px] font-extrabold leading-tight tracking-tight text-white"
        >
          No Internet Connection
        </h2>

        <p
          id="offline-popup-desc"
          className="mt-2.5 text-[13.5px] leading-relaxed text-slate-300"
        >
          GB STUDY chalane ke liye apna{' '}
          <span className="font-semibold text-cyan-200">Mobile Data</span> ya{' '}
          <span className="font-semibold text-cyan-200">Wi-Fi</span> on karein. Network aate hi app
          apne aap chalu ho jayega.
        </p>

        {/* Quick Check Hint */}
        <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-[11.5px] font-medium text-slate-300">
          <Wifi className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
          <span>Data / Wi-Fi ON karke Retry dabayein</span>
        </div>

        <button
          type="button"
          onClick={handleRetry}
          disabled={isChecking}
          className="btn-shimmer mt-5 flex w-full items-center justify-center gap-2 rounded-[16px] bg-gradient-to-r from-[#5eead4] via-[#47c8ff] to-[#7b8dff] px-5 py-3.5 text-[15px] font-bold text-[#050814] shadow-[0_12px_28px_rgba(56,189,248,0.3)] transition-transform active:scale-[0.97] disabled:opacity-75 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
          <span>{isChecking ? 'Checking Network...' : 'Retry Connection'}</span>
        </button>

        {retryFeedback && (
          <p className="mt-3 text-xs font-semibold text-amber-300">{retryFeedback}</p>
        )}
      </div>
    </div>
  );
};
