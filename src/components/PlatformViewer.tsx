import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, WifiOff, X } from 'lucide-react';
import { PlatformItem } from '../types';
import { PlatformLogo } from './PlatformLogo';

interface PlatformViewerProps {
  platform: PlatformItem | null;
  onClose: () => void;
}

export const PlatformViewer: React.FC<PlatformViewerProps> = ({ platform, onClose }) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  const wasOfflineRef = useRef(false);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const platformId = platform?.id;
  const platformUrl = platform?.url;
  const platformOpenMode = platform?.openMode;
  const isPermanentCustom = platform?.isPermanentCustom;

  // Always resolve custom platforms through the masked server-side /api/launch/:id route
  // so no real external URL is ever exposed in student payloads, localStorage, or iframe DOM.
  const maskedLaunchUrl = useMemo(() => {
    if (!platformId || !platformUrl?.trim()) return '';
    if (isPermanentCustom && /^[a-zA-Z0-9_-]{1,128}$/.test(platformId)) {
      return `/api/launch/${encodeURIComponent(platformId)}`;
    }
    const trimmed = platformUrl.trim();
    if (trimmed.startsWith('/api/launch/') || /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }, [platformId, platformUrl, isPermanentCustom]);

  const clearActionTimers = useCallback(() => {
    if (loadingTimerRef.current) {
      clearTimeout(loadingTimerRef.current);
      loadingTimerRef.current = null;
    }
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
  }, []);

  const startBriefLoader = useCallback(() => {
    clearActionTimers();
    setIsLoading(true);
    loadingTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      loadingTimerRef.current = null;
    }, 750);
  }, [clearActionTimers]);

  // For sites that enforce X-Frame-Options / Cloudflare Challenge (e.g. Disha, PW Pi),
  // launch via masked /api/launch/:id inside the current WebView/tab so they open cleanly
  // without "refused to connect" while still keeping the real URL out of app data & APK UI.
  const launchMaskedTopLevel = useCallback(
    (url: string) => {
      clearActionTimers();
      setIsLoading(true);
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null;
        window.location.assign(url);
      }, 320);
    },
    [clearActionTimers]
  );

  const showStillOfflineNotice = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setRetryFeedback('Still offline. Please turn on mobile data or Wi-Fi.');
    feedbackTimerRef.current = setTimeout(() => {
      setRetryFeedback(null);
      feedbackTimerRef.current = null;
    }, 2400);
  }, []);

  const triggerReloadOnline = useCallback(() => {
    wasOfflineRef.current = false;
    setRetryFeedback(null);
    setIsOnline(true);

    if (platformOpenMode === 'same_tab' && maskedLaunchUrl) {
      launchMaskedTopLevel(maskedLaunchUrl);
      return;
    }

    setReloadKey((prev) => prev + 1);
    startBriefLoader();
  }, [platformOpenMode, maskedLaunchUrl, launchMaskedTopLevel, startBriefLoader]);

  const handleRetry = useCallback(async () => {
    if (isChecking) return;
    setIsChecking(true);
    setRetryFeedback(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    try {
      await fetch(`/api/ping?t=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      setIsChecking(false);
      triggerReloadOnline();
    } catch {
      clearTimeout(timeoutId);
      setIsChecking(false);
      setIsOnline(false);
      wasOfflineRef.current = true;
      showStillOfflineNotice();
    }
  }, [isChecking, showStillOfflineNotice, triggerReloadOnline]);

  useEffect(() => {
    if (!platformId) return;

    const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
    setIsOnline(onlineNow);
    setRetryFeedback(null);
    setIsChecking(false);

    if (onlineNow) {
      wasOfflineRef.current = false;
      if (platformOpenMode === 'same_tab' && maskedLaunchUrl) {
        launchMaskedTopLevel(maskedLaunchUrl);
      } else {
        startBriefLoader();
      }
    } else {
      wasOfflineRef.current = true;
      setIsLoading(false);
    }

    // Push a history entry so device Back button exits fullscreen in-app iframe viewer cleanly
    if (platformOpenMode !== 'same_tab') {
      window.history.pushState({ gbPlatformOpen: true }, '');
    }

    const handlePopState = () => {
      clearActionTimers();
      onCloseRef.current();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearActionTimers();
        onCloseRef.current();
      }
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted && platformOpenMode === 'same_tab') {
        clearActionTimers();
        onCloseRef.current();
      }
    };
    const handleOffline = () => {
      clearActionTimers();
      wasOfflineRef.current = true;
      setIsOnline(false);
      setIsLoading(false);
    };
    const handleOnline = () => {
      if (wasOfflineRef.current) {
        triggerReloadOnline();
      } else {
        setIsOnline(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      clearActionTimers();
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [
    platformId,
    platformOpenMode,
    maskedLaunchUrl,
    clearActionTimers,
    launchMaskedTopLevel,
    startBriefLoader,
    triggerReloadOnline,
  ]);

  if (!platform) return null;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#060913]">
      {!isOnline ? (
        <div className="flex h-full w-full flex-col bg-[#060913]">
          {/* Top Bar */}
          <header className="flex items-center justify-between border-b border-white/[0.08] bg-[#0a0f1d] px-3.5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => onCloseRef.current()}
                aria-label="Go back"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="shrink-0 overflow-hidden rounded-full ring-2 ring-cyan-400/25">
                <PlatformLogo
                  logoType={platform.logoType}
                  name={platform.name}
                  iconUrl={platform.iconUrl}
                  size="sm"
                />
              </div>
              <h1 className="truncate text-[16px] font-bold tracking-tight text-white">
                {platform.name}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleRetry}
                disabled={isChecking}
                aria-label="Retry connection"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 active:scale-95 disabled:opacity-60"
              >
                <RefreshCw className={`h-[19px] w-[19px] ${isChecking ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onCloseRef.current()}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>

          {/* Centered Offline Popup Card */}
          <div className="flex flex-1 items-center justify-center px-6 py-8">
            <div className="relative w-full max-w-[340px] overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#111829] px-7 py-8 text-center shadow-2xl">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/35 to-transparent"
              />
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/10 ring-1 ring-cyan-400/20">
                <WifiOff className="h-9 w-9 text-[#38bdf8]" strokeWidth={2.2} />
              </div>

              <h2 className="mt-4 text-[20px] font-bold leading-snug tracking-tight text-white">
                Internet Needed for {platform.name}
              </h2>

              <p className="mt-3 text-[14px] leading-relaxed text-slate-400">
                Turn on mobile data or Wi-Fi. This platform will auto-reload as soon as you&apos;re
                back online.
              </p>

              <button
                type="button"
                onClick={handleRetry}
                disabled={isChecking}
                className="btn-shimmer mt-6 flex w-full items-center justify-center gap-2 rounded-[16px] bg-gradient-to-r from-[#5eead4] via-[#47c8ff] to-[#7b8dff] px-5 py-3.5 text-[15px] font-bold text-[#050814] transition-transform active:scale-[0.97] disabled:opacity-75 cursor-pointer"
              >
                {isChecking ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Checking...</span>
                  </>
                ) : (
                  'Retry Now'
                )}
              </button>

              {retryFeedback && (
                <p className="mt-3 text-xs font-medium text-amber-300/90">{retryFeedback}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {(isLoading || platformOpenMode === 'same_tab') && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#060913] px-6">
              <div className="relative flex h-36 w-36 items-center justify-center">
                <div className="animate-spin-reverse absolute inset-0 rounded-full border border-indigo-400/20 border-b-indigo-400/55" />
                <div className="animate-spin-loader absolute inset-1.5 rounded-full border-[2.5px] border-cyan-400/15 border-t-[#38bdf8] border-r-[#38bdf8]" />
                <PlatformLogo
                  logoType={platform.logoType}
                  name={platform.name}
                  iconUrl={platform.iconUrl}
                  size="lg"
                />
              </div>
              <p className="mt-5 text-sm font-medium tracking-wide text-slate-400">Loading...</p>
            </div>
          )}
          {platformOpenMode !== 'same_tab' && maskedLaunchUrl && (
            <iframe
              key={`${platform.id}-${reloadKey}`}
              src={maskedLaunchUrl}
              title={platform.name}
              referrerPolicy="no-referrer"
              onLoad={() => {
                clearActionTimers();
                setIsLoading(false);
              }}
              className="h-full w-full flex-1 border-0 bg-white"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            />
          )}
        </>
      )}
    </div>
  );
};
