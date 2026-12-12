import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Flame,
  Home,
  Layers,
  LayoutGrid,
  List,
  MessageCircle,
  Rocket,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import { CosmicBackground } from './components/CosmicBackground';
import { NotificationPermissionModal } from './components/NotificationPermissionModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlatformCard, UpcomingPlatformCard } from './components/PlatformCard';
import { PromoBannerCarousel } from './components/PromoBannerCarousel';
import { SplashScreen } from './components/SplashScreen';
import { TelegramModal } from './components/TelegramModal';
import { WelcomeScreen } from './components/WelcomeScreen';

const AdminPanelModal = lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({ default: m.AdminPanelModal }))
);
const PlatformViewer = lazy(() =>
  import('./components/PlatformViewer').then((m) => ({ default: m.PlatformViewer }))
);
const PostsFeed = lazy(() =>
  import('./components/PostsFeed').then((m) => ({ default: m.PostsFeed }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const StudentChat = lazy(() =>
  import('./components/StudentChat').then((m) => ({ default: m.StudentChat }))
);

const ADMIN_EMAILS = ['sarvottamyadav789@gmail.com', 'gbclasses8@gmail.com'];
const STORAGE_ADMIN_HINT_KEY = 'gb_study_admin_hint_v1';

function checkIsAuthorizedAdmin(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined
): boolean {
  if (!user || user.emailVerified !== true || !user.email) return false;
  const emailLower = user.email.toLowerCase();
  return ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === emailLower);
}

async function bustServerCacheFast(scope: 'hub' | 'posts' | 'all' = 'all'): Promise<void> {
  try {
    await fetch('/api/cache-bust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope }),
    });
  } catch {
    // Best-effort cache bust
  }
}

import {
  AppConfig,
  AppScreen,
  CarouselBannerItem,
  HubTab,
  PlatformItem,
  PostItem,
  UserProfile,
} from './types';
import {
  getLocalDateKey,
  loadUserPrefs,
  playTapSound,
  saveUserPrefs,
  THEME_PRESETS,
  triggerHaptic,
  UserPreferences,
} from './utils/userPrefs';
import {
  disablePushNotifications,
  enablePushNotifications,
  getBrowserNotificationStatus,
  getLastSeenPostId,
  getStoredNotifChoice,
  setLastSeenPostId,
  setStoredNotifChoice,
  showLocalPostNotification,
  syncExistingPushSubscription,
} from './utils/pushNotifications';

const STORAGE_USER_KEY = 'gb_study_user_v1';
const STORAGE_VOTES_KEY = 'gb_study_votes_v1';
const STORAGE_REACTIONS_KEY = 'gb_study_reactions_v1';
const STORAGE_HUB_CACHE_KEY = 'gb_study_hub_cache_v1';
const STORAGE_POSTS_CACHE_KEY = 'gb_study_posts_cache_v1';

const DEFAULT_APP_CONFIG: AppConfig = {
  telegramTitle: 'Join @GBFreestudy',
  telegramDescription:
    'Get instant batch updates, new platform releases, and direct announcements on Telegram.',
  telegramUrl: 'https://t.me/GBFreestudy',
  telegramPopupEnabled: true,
  pinnedText: 'THANKS FOR 1K ❤️🥰✨',
  pinnedUrl: 'https://t.me/GBFreestudy',
  hubBadgeText: 'ULTRA PLATFORM HUB',
};

const REACTION_EMOJIS = ['❤️', '🔥', '👏', '😢', '😮', '😁'];

interface HubLocalCache {
  platforms: PlatformItem[];
  banners: CarouselBannerItem[];
  appConfig: AppConfig;
}

function readLocalHubCache(): HubLocalCache | null {
  try {
    const raw = localStorage.getItem(STORAGE_HUB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HubLocalCache>;
    const normalizedPlatforms: PlatformItem[] = Array.isArray(parsed.platforms)
      ? parsed.platforms.map((p) => {
          const hasUrl = Boolean(p.url && p.url.trim());
          return {
            ...p,
            url:
              hasUrl && p.isPermanentCustom && p.id
                ? `/api/launch/${encodeURIComponent(p.id)}`
                : p.url || '',
            openMode: p.openMode === 'same_tab' ? 'same_tab' : 'in_app',
          };
        })
      : [];
    return {
      platforms: normalizedPlatforms,
      banners: Array.isArray(parsed.banners) ? parsed.banners : [],
      appConfig: parsed.appConfig ? { ...DEFAULT_APP_CONFIG, ...parsed.appConfig } : DEFAULT_APP_CONFIG,
    };
  } catch {
    return null;
  }
}

function readLocalPostsCache(): PostItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_POSTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PostItem[]) : [];
  } catch {
    return [];
  }
}

function mapPlatformDoc(
  id: string,
  data: Record<string, unknown>,
  maskUrl = false
): PlatformItem {
  const rawOrder =
    typeof data.order === 'number' && Number.isFinite(data.order)
      ? Math.floor(data.order)
      : undefined;
  const rawUrl = String(data.url || '').trim();
  return {
    id,
    name: String(data.name || ''),
    subtitle: data.subtitle ? String(data.subtitle) : undefined,
    category: 'Added by Admin',
    logoType: 'custom',
    accentColor: '#38bdf8',
    portalBrand: String(data.name || ''),
    batches: [],
    url: maskUrl && rawUrl ? `/api/launch/${encodeURIComponent(id)}` : rawUrl,
    iconUrl: String(data.iconUrl || ''),
    openMode: data.openMode === 'same_tab' ? 'same_tab' : 'in_app',
    order: rawOrder,
    isPermanentCustom: true,
  };
}

function sortPlatformsByOrder(items: PlatformItem[]): PlatformItem[] {
  return items
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const orderA = a.item.order ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.item.order ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

function mapBannerDoc(id: string, data: Record<string, unknown>): CarouselBannerItem {
  return {
    id,
    imageUrl: String(data.imageUrl || ''),
    title: data.title ? String(data.title) : undefined,
    linkUrl: data.linkUrl ? String(data.linkUrl) : undefined,
  };
}

function mapPostDoc(id: string, data: Record<string, unknown>): PostItem {
  const rawOptions = Array.isArray(data.options) ? data.options : [];
  const optionVotes = (data.optionVotes || {}) as Record<string, number>;
  const reactionCounts = (data.reactionCounts || {}) as Record<string, number>;

  return {
    id,
    time: String(data.timeLabel || ''),
    dateGroup: data.dateLabel ? String(data.dateLabel) : undefined,
    isPoll: Boolean(data.isPoll),
    isCloud: true,
    title: String(data.title || ''),
    body: data.body ? String(data.body) : undefined,
    options: rawOptions.map((opt: { id: string; label: string }) => ({
      id: String(opt.id),
      label: String(opt.label),
      votes: Number(optionVotes[opt.id] ?? 0),
    })),
    totalVotes: Number(data.totalVotes ?? 0),
    reactions: REACTION_EMOJIS.map((emoji) => ({
      emoji,
      count: Number(reactionCounts[emoji] ?? 0),
    })),
    comments: [],
  };
}

function mapAppConfigDoc(data: Record<string, unknown>): AppConfig {
  return {
    telegramTitle: String(data.telegramTitle || DEFAULT_APP_CONFIG.telegramTitle),
    telegramDescription: String(
      data.telegramDescription || DEFAULT_APP_CONFIG.telegramDescription
    ),
    telegramUrl: String(data.telegramUrl || DEFAULT_APP_CONFIG.telegramUrl),
    telegramPopupEnabled:
      typeof data.telegramPopupEnabled === 'boolean'
        ? data.telegramPopupEnabled
        : DEFAULT_APP_CONFIG.telegramPopupEnabled,
    pinnedText: String(data.pinnedText || DEFAULT_APP_CONFIG.pinnedText),
    pinnedUrl: String(data.pinnedUrl || DEFAULT_APP_CONFIG.pinnedUrl),
    hubBadgeText: String(data.hubBadgeText || DEFAULT_APP_CONFIG.hubBadgeText),
  };
}

function generateHandle(name: string): string {
  const clean =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) || 'student';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 0xfffff;
  }
  const hex = (hash + 0x571ef).toString(16).slice(0, 5);
  return `@${clean}_${hex}`;
}

export default function App() {
  const initialHubCache = useMemo(() => readLocalHubCache(), []);

  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_USER_KEY);
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [screen, setScreen] = useState<AppScreen>('splash');
  const [activeTab, setActiveTab] = useState<HubTab>(() => {
    try {
      return new URLSearchParams(window.location.search).get('tab') === 'posts'
        ? 'posts'
        : 'platforms';
    } catch {
      return 'platforms';
    }
  });
  const [platformSearch, setPlatformSearch] = useState('');
  const [showTelegramPopup, setShowTelegramPopup] = useState(false);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    () => getBrowserNotificationStatus() === 'granted' && getStoredNotifChoice() !== 'denied'
  );
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'settings'>('profile');
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadUserPrefs());
  const [showAdminPanel, setShowAdminPanel] = useState(
    () => window.location.hash === '#admin' || window.location.search.includes('admin=1')
  );
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeTheme = THEME_PRESETS[prefs.theme] ?? THEME_PRESETS.cyan;

  const showToast = useCallback((message: string, duration = 2200) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, duration);
  }, []);

  // Instant hydrated + server-cached synced states
  const [customPlatforms, setCustomPlatforms] = useState<PlatformItem[]>(
    () => initialHubCache?.platforms ?? []
  );
  const [carouselBanners, setCarouselBanners] = useState<CarouselBannerItem[]>(
    () => initialHubCache?.banners ?? []
  );
  const [cloudPosts, setCloudPosts] = useState<PostItem[]>(() => readLocalPostsCache());
  const [appConfig, setAppConfig] = useState<AppConfig>(
    () => initialHubCache?.appConfig ?? DEFAULT_APP_CONFIG
  );

  const lastHubSyncRef = useRef<number>(0);
  const lastHubEtagRef = useRef<string>('');
  const lastPostsSyncRef = useRef<number>(0);
  const activeTabRef = useRef<HubTab>(activeTab);
  const postsSourceRef = useRef<'primary' | 'legacy'>('primary');
  const adminTapCountRef = useRef<number>(0);
  const adminTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const handleLogoSecretTap = useCallback(() => {
    if (adminTapTimerRef.current) {
      clearTimeout(adminTapTimerRef.current);
      adminTapTimerRef.current = null;
    }
    adminTapCountRef.current += 1;
    if (adminTapCountRef.current >= 10) {
      adminTapCountRef.current = 0;
      setShowAdminPanel(true);
      return;
    }
    adminTapTimerRef.current = setTimeout(() => {
      adminTapCountRef.current = 0;
      adminTapTimerRef.current = null;
    }, 3000);
  }, []);

  // Clear any legacy built-in local posts cache & cleanup timers
  useEffect(() => {
    localStorage.removeItem('gb_study_posts_v1');
    return () => {
      if (adminTapTimerRef.current) {
        clearTimeout(adminTapTimerRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    saveUserPrefs(prefs);
  }, [prefs]);

  // Clean ?tab=posts deep-link param after opening from a phone notification
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'posts') {
        params.delete('tab');
        const nextUrl = params.toString() ? `/?${params.toString()}` : '/';
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore history errors
    }
  }, []);

  // Open Posts tab immediately if student taps a notification while the app is already open
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'GB_OPEN_POSTS_TAB') {
        setActiveTab('posts');
        setSelectedPlatform(null);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  // Show Allow/Deny notification prompt once on Hub (after Telegram popup closes), or silently sync if already allowed
  useEffect(() => {
    if (screen !== 'hub' || !user) return;
    if (showTelegramPopup) return;

    const browserStatus = getBrowserNotificationStatus();
    const storedChoice = getStoredNotifChoice();

    if (browserStatus === 'granted' && storedChoice !== 'denied') {
      setNotificationsEnabled(true);
      void syncExistingPushSubscription();
      return;
    }

    if (browserStatus === 'default' && storedChoice === 'unset') {
      const timer = setTimeout(() => {
        setShowNotifPrompt(true);
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [screen, Boolean(user), showTelegramPopup]);

  const persistHubCache = useCallback(
    (platforms: PlatformItem[], banners: CarouselBannerItem[], config: AppConfig) => {
      const write = () => {
        try {
          localStorage.setItem(
            STORAGE_HUB_CACHE_KEY,
            JSON.stringify({ platforms, banners, appConfig: config })
          );
        } catch {
          // Ignore storage quota errors cleanly
        }
      };
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(
          write
        );
      } else {
        setTimeout(write, 120);
      }
    },
    []
  );

  const persistPostsCache = useCallback((posts: PostItem[]) => {
    setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_POSTS_CACHE_KEY, JSON.stringify(posts));
      } catch {
        // Ignore storage quota errors cleanly
      }
    }, 80);
  }, []);

  const [votedOptions, setVotedOptions] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VOTES_KEY);
      return saved ? (JSON.parse(saved) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const [userReactions, setUserReactions] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REACTIONS_KEY);
      return saved ? (JSON.parse(saved) as Record<string, string[]>) : {};
    } catch {
      return {};
    }
  });

  const isAuthorizedAdmin = checkIsAuthorizedAdmin(firebaseUser);

  // 1. Lazy Firebase Auth Gate — loads Firebase SDK ONLY when Admin Panel is opened or admin was signed in
  const shouldInitFirebaseAuth =
    showAdminPanel ||
    (() => {
      try {
        return localStorage.getItem(STORAGE_ADMIN_HINT_KEY) === '1';
      } catch {
        return false;
      }
    })();

  useEffect(() => {
    if (!shouldInitFirebaseAuth) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;

    void Promise.all([import('firebase/auth'), import('./firebase')]).then(
      ([{ onAuthStateChanged }, fb]) => {
        if (cancelled) return;
        unsub = onAuthStateChanged(fb.auth, (fbUser) => {
          setFirebaseUser(fbUser);
          setAuthReady(true);
          const isAdmin = fb.isAuthorizedAdminUser(fbUser);
          try {
            if (isAdmin) {
              localStorage.setItem(STORAGE_ADMIN_HINT_KEY, '1');
            } else {
              localStorage.removeItem(STORAGE_ADMIN_HINT_KEY);
            }
          } catch {
            // ignore
          }
          if (fbUser && isAdmin) {
            void fb.migrateLegacyDataIfNeeded(fbUser.uid);
          }
        });
      }
    );

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [shouldInitFirebaseAuth]);

  // 2. Scalable Shared Edge/RAM Cache Fetchers (500K Student Read Protection)
  const loadHubData = useCallback(
    async (force = false) => {
      try {
        const headers: Record<string, string> = {};
        if (!force && lastHubEtagRef.current) {
          headers['If-None-Match'] = lastHubEtagRef.current;
        }
        const res = await fetch(force ? '/api/hub-data?fresh=1' : '/api/hub-data', { headers });
        if (res.status === 304) {
          lastHubSyncRef.current = Date.now();
          return;
        }
        if (res.ok) {
          const etag = res.headers.get('etag') || '';
          const payload = (await res.json()) as {
            platforms?: PlatformItem[];
            banners?: CarouselBannerItem[];
            appConfig?: AppConfig | null;
          };
          const nextPlatforms = Array.isArray(payload.platforms) ? payload.platforms : [];
          const nextBanners = Array.isArray(payload.banners) ? payload.banners : [];
          const nextConfig = payload.appConfig
            ? { ...DEFAULT_APP_CONFIG, ...payload.appConfig }
            : DEFAULT_APP_CONFIG;

          if (!force && etag && etag === lastHubEtagRef.current) {
            lastHubSyncRef.current = Date.now();
            return;
          }
          if (etag) lastHubEtagRef.current = etag;

          setCustomPlatforms(nextPlatforms);
          setCarouselBanners(nextBanners);
          setAppConfig(nextConfig);
          persistHubCache(nextPlatforms, nextBanners, nextConfig);
          lastHubSyncRef.current = Date.now();
          return;
        }
      } catch {
        // Fallback directly to Firestore when offline/unavailable
      }

      try {
        const [{ collection, doc, getDoc, getDocs, limit, orderBy, query }, { db, legacyDb }] =
          await Promise.all([import('firebase/firestore'), import('./firebase')]);
        let [platSnap, bannerSnap, cfgSnap] = await Promise.all([
          getDocs(query(collection(db, 'custom_platforms'), orderBy('createdAt', 'desc'), limit(60))),
          getDocs(query(collection(db, 'carousel_banners'), orderBy('createdAt', 'desc'), limit(20))),
          getDoc(doc(db, 'app_config', 'main')),
        ]);
        if (legacyDb && platSnap.empty && bannerSnap.empty && !cfgSnap.exists()) {
          [platSnap, bannerSnap, cfgSnap] = await Promise.all([
            getDocs(
              query(collection(legacyDb, 'custom_platforms'), orderBy('createdAt', 'desc'), limit(60))
            ),
            getDocs(
              query(collection(legacyDb, 'carousel_banners'), orderBy('createdAt', 'desc'), limit(20))
            ),
            getDoc(doc(legacyDb, 'app_config', 'main')),
          ]);
        }
        const nextPlatforms = sortPlatformsByOrder(
          platSnap.docs.map((d) => mapPlatformDoc(d.id, d.data(), true))
        );
        const nextBanners = bannerSnap.docs.map((d) => mapBannerDoc(d.id, d.data()));
        const nextConfig = cfgSnap.exists()
          ? mapAppConfigDoc(cfgSnap.data())
          : DEFAULT_APP_CONFIG;

        setCustomPlatforms(nextPlatforms);
        setCarouselBanners(nextBanners);
        setAppConfig(nextConfig);
        persistHubCache(nextPlatforms, nextBanners, nextConfig);
        lastHubSyncRef.current = Date.now();
      } catch (err) {
        console.error('Hub fallback sync error:', err);
      }
    },
    [persistHubCache]
  );

  const notifyIfNewerPostArrived = useCallback((posts: PostItem[]) => {
    const newest = posts[0];
    if (!newest?.id) return;
    const prevSeenId = getLastSeenPostId();
    if (!prevSeenId) {
      setLastSeenPostId(newest.id);
      return;
    }
    if (prevSeenId !== newest.id) {
      setLastSeenPostId(newest.id);
      void showLocalPostNotification({
        id: newest.id,
        title: newest.title,
        body: newest.body,
        isPoll: newest.isPoll,
      });
    }
  }, []);

  const loadPostsData = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(force ? '/api/posts?fresh=1' : '/api/posts');
        if (res.ok) {
          const payload = (await res.json()) as {
            posts?: PostItem[];
            sourceDb?: 'primary' | 'legacy';
          };
          const nextPosts = Array.isArray(payload.posts) ? payload.posts : [];
          postsSourceRef.current = payload.sourceDb === 'legacy' ? 'legacy' : 'primary';
          setCloudPosts(nextPosts);
          persistPostsCache(nextPosts);
          notifyIfNewerPostArrived(nextPosts);
          lastPostsSyncRef.current = Date.now();
          return;
        }
      } catch {
        // Fallback directly to Firestore
      }

      try {
        const [{ collection, doc, getDoc, getDocs, limit, orderBy, query }, { db, legacyDb }] =
          await Promise.all([import('firebase/firestore'), import('./firebase')]);
        let source: 'primary' | 'legacy' = 'primary';
        let snap = await getDocs(
          query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30))
        );
        if (legacyDb && snap.empty) {
          const cfgSnap = await getDoc(doc(db, 'app_config', 'main'));
          if (!cfgSnap.exists()) {
            source = 'legacy';
            snap = await getDocs(
              query(collection(legacyDb, 'posts'), orderBy('createdAt', 'desc'), limit(30))
            );
          }
        }
        postsSourceRef.current = source;
        const nextPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
        setCloudPosts(nextPosts);
        persistPostsCache(nextPosts);
        lastPostsSyncRef.current = Date.now();
      } catch (err) {
        console.error('Posts fallback sync error:', err);
      }
    },
    [persistPostsCache]
  );

  // Initial Hub load + foreground revalidation (never re-fetches on tab switching!)
  useEffect(() => {
    if (isAuthorizedAdmin) return;
    void loadHubData(false);

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastHubSyncRef.current > 45_000) {
        void loadHubData(false);
      }
      if (activeTabRef.current === 'posts' && now - lastPostsSyncRef.current > 20_000) {
        void loadPostsData(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isAuthorizedAdmin, loadHubData, loadPostsData]);

  // Lazy-load Posts ONLY when student opens Posts tab or Admin opens panel
  useEffect(() => {
    if (isAuthorizedAdmin) return;
    if (activeTab === 'posts' || showAdminPanel) {
      if (Date.now() - lastPostsSyncRef.current > 8_000) {
        void loadPostsData(false);
      }
    }
  }, [activeTab, showAdminPanel, isAuthorizedAdmin, loadPostsData]);

  // 3. Live Real-Time Listeners ONLY for Verified Admin Session (zero read amplification for 500K students)
  const adminUid = isAuthorizedAdmin ? firebaseUser?.uid : undefined;
  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin || !adminUid) return;

    let cancelled = false;
    let unsubPlatforms: (() => void) | undefined;
    let unsubBanners: (() => void) | undefined;
    let unsubPosts: (() => void) | undefined;
    let unsubConfig: (() => void) | undefined;

    void Promise.all([import('firebase/firestore'), import('./firebase')]).then(
      async ([{ collection, doc, limit, onSnapshot, orderBy, query }, fb]) => {
        await fb.migrateLegacyDataIfNeeded(adminUid);
        if (cancelled) return;

        unsubPlatforms = onSnapshot(
          query(collection(fb.db, 'custom_platforms'), orderBy('createdAt', 'desc'), limit(60)),
          (snap) => {
            const items = sortPlatformsByOrder(
              snap.docs.map((d) => mapPlatformDoc(d.id, d.data()))
            );
            setCustomPlatforms(items);
          },
          (err) => {
            fb.handleFirestoreError(err, fb.OperationType.LIST, 'custom_platforms');
          }
        );

        unsubBanners = onSnapshot(
          query(collection(fb.db, 'carousel_banners'), orderBy('createdAt', 'desc'), limit(20)),
          (snap) => {
            const items = snap.docs.map((d) => mapBannerDoc(d.id, d.data()));
            setCarouselBanners(items);
          },
          (err) => {
            fb.handleFirestoreError(err, fb.OperationType.LIST, 'carousel_banners');
          }
        );

        unsubPosts = onSnapshot(
          query(collection(fb.db, 'posts'), orderBy('createdAt', 'desc'), limit(30)),
          (snap) => {
            postsSourceRef.current = 'primary';
            const items = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
            setCloudPosts(items);
          },
          (err) => {
            fb.handleFirestoreError(err, fb.OperationType.LIST, 'posts');
          }
        );

        unsubConfig = onSnapshot(
          doc(fb.db, 'app_config', 'main'),
          (snap) => {
            if (!snap.exists()) return;
            setAppConfig(mapAppConfigDoc(snap.data()));
          },
          (err) => {
            fb.handleFirestoreError(err, fb.OperationType.GET, 'app_config/main');
          }
        );
      }
    );

    return () => {
      cancelled = true;
      unsubPlatforms?.();
      unsubBanners?.();
      unsubPosts?.();
      unsubConfig?.();
    };
  }, [authReady, isAuthorizedAdmin, adminUid]);

  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_USER_KEY);
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_VOTES_KEY, JSON.stringify(votedOptions));
  }, [votedOptions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_REACTIONS_KEY, JSON.stringify(userReactions));
  }, [userReactions]);

  useEffect(() => {
    if (screen !== 'hub' || !user) return;
    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setUser((prev) => (prev ? { ...prev, studySeconds: prev.studySeconds + 60 } : prev));
      setPrefs((prev) => {
        const today = getLocalDateKey();
        if (prev.lastStudyDate !== today) {
          return {
            ...prev,
            lastStudyDate: today,
            todayStudySeconds: 60,
            streakDays: prev.streakDays + 1,
          };
        }
        return { ...prev, todayStudySeconds: prev.todayStudySeconds + 60 };
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [screen, Boolean(user)]);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleRenameUser = useCallback(
    (newName: string) => {
      setUser((prev) =>
        prev ? { ...prev, name: newName, handle: generateHandle(newName) } : prev
      );
      showToast(`Display name updated to ${newName}`);
    },
    [showToast]
  );

  const handleToggleFavorite = useCallback(
    (platformId: string, platformName: string) => {
      const isCurrentlyFav = prefs.favoritePlatformIds.includes(platformId);
      triggerHaptic(prefs.hapticsEnabled, isCurrentlyFav ? 8 : [10, 28, 12]);
      playTapSound(prefs.soundEnabled, isCurrentlyFav ? 'tap' : 'pop');
      setPrefs((prev) => {
        const exists = prev.favoritePlatformIds.includes(platformId);
        return {
          ...prev,
          favoritePlatformIds: exists
            ? prev.favoritePlatformIds.filter((id) => id !== platformId)
            : [platformId, ...prev.favoritePlatformIds],
        };
      });
      showToast(
        isCurrentlyFav ? `Removed ${platformName} from favorites` : `★ ${platformName} pinned to top`,
        1900
      );
    },
    [prefs.favoritePlatformIds, prefs.hapticsEnabled, prefs.soundEnabled, showToast]
  );

  const handleSwitchTab = useCallback(
    (tab: HubTab) => {
      if (tab !== activeTab) {
        triggerHaptic(prefs.hapticsEnabled, 8);
        playTapSound(prefs.soundEnabled, 'tap');
        setActiveTab(tab);
      }
    },
    [activeTab, prefs.hapticsEnabled, prefs.soundEnabled]
  );

  const openProfileAtTab = useCallback(
    (tab: 'profile' | 'settings') => {
      triggerHaptic(prefs.hapticsEnabled, 9);
      playTapSound(prefs.soundEnabled, 'tap');
      setProfileModalTab(tab);
      setShowProfileModal(true);
    },
    [prefs.hapticsEnabled, prefs.soundEnabled]
  );

  const handleAllowNotifications = useCallback(async () => {
    setNotifLoading(true);
    triggerHaptic(prefs.hapticsEnabled, 12);
    playTapSound(prefs.soundEnabled, 'chime');
    try {
      const result = await enablePushNotifications();
      setShowNotifPrompt(false);
      if (result.ok) {
        setNotificationsEnabled(true);
        showToast('🔔 Notifications Allowed! Naye post par alert aayega', 2600);
      } else {
        setNotificationsEnabled(false);
        showToast(result.reason || 'Notifications allow nahi ho paye', 2800);
      }
    } finally {
      setNotifLoading(false);
    }
  }, [prefs.hapticsEnabled, prefs.soundEnabled, showToast]);

  const handleDenyNotifications = useCallback(() => {
    triggerHaptic(prefs.hapticsEnabled, 8);
    playTapSound(prefs.soundEnabled, 'tap');
    setStoredNotifChoice('denied');
    setNotificationsEnabled(false);
    setShowNotifPrompt(false);
    showToast('Notifications off — App Settings se kabhi bhi on kar sakte hain', 2500);
  }, [prefs.hapticsEnabled, prefs.soundEnabled, showToast]);

  const handleToggleNotificationsInSettings = useCallback(async () => {
    setNotifLoading(true);
    try {
      if (notificationsEnabled) {
        triggerHaptic(prefs.hapticsEnabled, 8);
        playTapSound(prefs.soundEnabled, 'tap');
        await disablePushNotifications();
        setNotificationsEnabled(false);
        showToast('Post notifications off kar diye gaye', 2200);
      } else {
        triggerHaptic(prefs.hapticsEnabled, 12);
        playTapSound(prefs.soundEnabled, 'chime');
        const result = await enablePushNotifications();
        if (result.ok) {
          setNotificationsEnabled(true);
          showToast('🔔 Post notifications ON ho gaye!', 2400);
        } else {
          setNotificationsEnabled(false);
          showToast(result.reason || 'Browser settings me notifications allow karein', 3000);
        }
      }
    } finally {
      setNotifLoading(false);
    }
  }, [notificationsEnabled, prefs.hapticsEnabled, prefs.soundEnabled, showToast]);

  const handleSplashComplete = useCallback(() => {
    if (user) {
      setScreen('hub');
      if (appConfig.telegramPopupEnabled) {
        setShowTelegramPopup(true);
      }
    } else {
      setScreen('welcome');
    }
  }, [user, appConfig.telegramPopupEnabled]);

  const handleWelcomeContinue = (name: string) => {
    const newUser: UserProfile = {
      name,
      handle: generateHandle(name),
      appsOpened: 0,
      studySeconds: 60,
    };
    setUser(newUser);
    setScreen('hub');
    if (appConfig.telegramPopupEnabled) {
      setShowTelegramPopup(true);
    }
  };

  const handleOpenPlatform = useCallback(
    (platform: PlatformItem) => {
      triggerHaptic(prefs.hapticsEnabled, 11);
      playTapSound(prefs.soundEnabled, 'tap');
      if (!platform.url || !platform.url.trim()) {
        showToast(`${platform.name} jald hi launch hone wala hai!`, 2400);
        return;
      }
      setUser((prev) => (prev ? { ...prev, appsOpened: prev.appsOpened + 1 } : prev));
      setSelectedPlatform(platform);
    },
    [prefs.hapticsEnabled, prefs.soundEnabled, showToast]
  );

  const handleClosePlatform = useCallback(() => {
    setSelectedPlatform(null);
  }, []);

  const handleRefresh = async () => {
    setShowProfileModal(false);
    await Promise.all([loadHubData(true), loadPostsData(true)]);
    showToast('Platforms & Banners synced');
  };

  const handleLogout = () => {
    setShowProfileModal(false);
    setUser(null);
    setScreen('welcome');
  };

  const allPosts = cloudPosts;

  // Concurrent-safe atomic poll voting (no lost writes under 500K simultaneous users)
  const handleVote = async (postId: string, optionId: string) => {
    const prevVote = votedOptions[postId];
    if (prevVote === optionId) return;

    const targetPost = allPosts.find((p) => p.id === postId);
    if (!targetPost || !targetPost.options) return;

    const prevOptionCount = prevVote
      ? targetPost.options.find((o) => o.id === prevVote)?.votes ?? 0
      : 0;

    // Optimistic UI update + local cache
    setVotedOptions((prev) => ({ ...prev, [postId]: optionId }));
    setCloudPosts((prev) => {
      const updated = prev.map((post) => {
        if (post.id !== postId || !post.options) return post;
        return {
          ...post,
          totalVotes: prevVote ? post.totalVotes ?? 0 : (post.totalVotes ?? 0) + 1,
          options: post.options.map((opt) => {
            if (opt.id === optionId) return { ...opt, votes: opt.votes + 1 };
            if (prevVote && opt.id === prevVote) {
              return { ...opt, votes: Math.max(0, opt.votes - 1) };
            }
            return opt;
          }),
        };
      });
      persistPostsCache(updated);
      return updated;
    });

    try {
      const [{ doc, increment, updateDoc }, fb] = await Promise.all([
        import('firebase/firestore'),
        import('./firebase'),
      ]);
      const updates: Record<string, unknown> = {
        [`optionVotes.${optionId}`]: increment(1),
      };
      if (prevVote) {
        if (prevOptionCount > 0) {
          updates[`optionVotes.${prevVote}`] = increment(-1);
        }
      } else {
        updates.totalVotes = increment(1);
      }

      const targetDb = postsSourceRef.current === 'legacy' && fb.legacyDb ? fb.legacyDb : fb.db;
      await updateDoc(doc(targetDb, 'posts', postId), updates);
      void bustServerCacheFast('posts');
    } catch (err) {
      const fb = await import('./firebase');
      fb.handleFirestoreError(err, fb.OperationType.UPDATE, `posts/${postId}`);
    }
  };

  // Concurrent-safe atomic emoji reactions
  const handleReact = async (postId: string, emoji: string) => {
    const current = userReactions[postId] ?? [];
    const alreadyReacted = current.includes(emoji);
    const delta = alreadyReacted ? -1 : 1;

    const targetPost = allPosts.find((p) => p.id === postId);
    if (!targetPost) return;

    const existingCount = targetPost.reactions.find((r) => r.emoji === emoji)?.count ?? 0;

    setUserReactions((prev) => ({
      ...prev,
      [postId]: alreadyReacted ? current.filter((e) => e !== emoji) : [...current, emoji],
    }));

    setCloudPosts((prev) => {
      const updated = prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          reactions: post.reactions.map((r) =>
            r.emoji === emoji ? { ...r, count: Math.max(0, r.count + delta) } : r
          ),
        };
      });
      persistPostsCache(updated);
      return updated;
    });

    if (delta < 0 && existingCount <= 0) return;

    try {
      const [{ doc, FieldPath, increment, updateDoc }, fb] = await Promise.all([
        import('firebase/firestore'),
        import('./firebase'),
      ]);
      const targetDb = postsSourceRef.current === 'legacy' && fb.legacyDb ? fb.legacyDb : fb.db;
      await updateDoc(
        doc(targetDb, 'posts', postId),
        new FieldPath('reactionCounts', emoji),
        increment(delta)
      );
      void bustServerCacheFast('posts');
    } catch (err) {
      const fb = await import('./firebase');
      fb.handleFirestoreError(err, fb.OperationType.UPDATE, `posts/${postId}`);
    }
  };

  const handleAddComment = async (postId: string, text: string) => {
    if (!user) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetPost = allPosts.find((p) => p.id === postId);
    if (!targetPost) return;

    try {
      const [{ addDoc, collection, serverTimestamp }, fb] = await Promise.all([
        import('firebase/firestore'),
        import('./firebase'),
      ]);
      const targetDb = postsSourceRef.current === 'legacy' && fb.legacyDb ? fb.legacyDb : fb.db;
      await addDoc(collection(targetDb, 'private_comments'), {
        postId,
        postTitle: targetPost.title.slice(0, 300),
        authorName: user.name.slice(0, 80),
        text: text.slice(0, 800),
        timeLabel: timeStr,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      const fb = await import('./firebase');
      fb.handleFirestoreError(err, fb.OperationType.CREATE, 'private_comments');
    }
  };

  const favoriteIdSet = useMemo(
    () => new Set(prefs.favoritePlatformIds),
    [prefs.favoritePlatformIds]
  );

  const livePlatforms = useMemo(() => {
    const live = customPlatforms.filter((p) => Boolean(p.url && p.url.trim()));
    if (favoriteIdSet.size === 0) return live;
    const pinned = live.filter((p) => favoriteIdSet.has(p.id));
    const rest = live.filter((p) => !favoriteIdSet.has(p.id));
    return [...pinned, ...rest];
  }, [customPlatforms, favoriteIdSet]);

  const upcomingPlatforms = useMemo(
    () => customPlatforms.filter((p) => !p.url || !p.url.trim()),
    [customPlatforms]
  );

  const filteredPlatforms = useMemo(() => {
    const q = platformSearch.trim().toLowerCase();
    if (!q) return livePlatforms;
    return livePlatforms.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.subtitle?.toLowerCase().includes(q) ?? false)
    );
  }, [livePlatforms, platformSearch]);

  const todayStudyMins = Math.floor(prefs.todayStudySeconds / 60);
  const goalProgressPct = Math.min(100, Math.round((todayStudyMins / Math.max(1, prefs.dailyGoalMinutes)) * 100));
  const goalRingCircumference = 2 * Math.PI * 10;
  const goalRingOffset = goalRingCircumference * (1 - goalProgressPct / 100);
  const activeTabIndex =
    activeTab === 'platforms' ? 0 : activeTab === 'upcoming' ? 1 : activeTab === 'chat' ? 2 : 3;

  return (
    <div
      data-theme={prefs.theme}
      className="relative min-h-dvh w-full bg-[#060913] text-white"
    >
      <CosmicBackground
        intenseGlow={screen !== 'hub'}
        theme={prefs.theme}
        ultraEffects={prefs.ultraEffects}
      />
      <OfflineIndicator
        onBackOnline={() => {
          showToast('Internet connected! Loading latest data...');
          if (!isAuthorizedAdmin) {
            void loadHubData(true);
            if (activeTabRef.current === 'posts') {
              void loadPostsData(true);
            }
          }
        }}
      />

      {/* Mobile App Shell */}
      <div className="relative z-10 mx-auto min-h-dvh w-full max-w-[440px] sm:border-x sm:border-white/[0.06]">
        {screen === 'splash' && <SplashScreen onComplete={handleSplashComplete} />}

        {screen === 'welcome' && <WelcomeScreen onContinue={handleWelcomeContinue} />}

        {screen === 'hub' && user && (
          <div className="flex min-h-dvh flex-col">
            {/* Top Sticky Header Bar — Shown on Platforms & Upcoming tabs (zero backdrop-blur for 60fps scroll) */}
            {(activeTab === 'platforms' || activeTab === 'upcoming') && (
              <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#070c1a]/95 px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={handleLogoSecretTap}
                      aria-label="GB STUDY"
                      className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-cyan-400/40 bg-[#060913] p-0 shadow-[0_0_16px_var(--accent-glow)] select-none touch-manipulation transition-transform duration-150 active:scale-90 focus:outline-none"
                    >
                      <img
                        src="/pwa-192x192.png"
                        alt="GB STUDY"
                        draggable={false}
                        decoding="async"
                        className="h-full w-full object-cover pointer-events-none"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                    <div className="min-w-0 leading-tight">
                      <div className="font-display text-[17.5px] font-extrabold tracking-tight truncate">
                        <span className="text-white">GB </span>
                        <span
                          className={`animate-gradient-text bg-gradient-to-r ${activeTheme.textGradient} bg-clip-text text-transparent`}
                        >
                          STUDY
                        </span>
                      </div>
                      <p className="text-[10px] font-bold tracking-[0.22em] text-slate-400/90 uppercase truncate">
                        GB FREE STUDY
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openProfileAtTab('settings')}
                      aria-label="Open app settings"
                      className="group flex h-9.5 w-9.5 items-center justify-center rounded-full border border-white/[0.11] bg-white/[0.06] text-slate-300 transition-all duration-150 active:scale-90 hover:border-cyan-400/40 hover:bg-white/[0.1] hover:text-white cursor-pointer"
                    >
                      <Settings className="h-4.5 w-4.5 transition-transform duration-300 group-hover:rotate-45" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openProfileAtTab('profile')}
                      aria-label="Open student profile"
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full p-[1.5px] bg-gradient-to-tr ${activeTheme.avatarRing} shadow-[0_0_16px_var(--accent-glow)] transition-transform duration-150 active:scale-90 hover:scale-105 cursor-pointer`}
                    >
                      <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0d1528] text-cyan-100">
                        {user.name?.trim() ? (
                          <span
                            className={`font-display text-sm font-extrabold uppercase ${activeTheme.primaryText}`}
                          >
                            {user.name.trim().charAt(0)}
                          </span>
                        ) : (
                          <User className="h-4.5 w-4.5" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              </header>
            )}

            {/* Main Content — Platforms tab stays mounted (hidden via CSS) so returning to it is 0ms instant */}
            <main className="flex-1">
              <div
                className={
                  activeTab === 'platforms' ? 'space-y-4.5 px-4 pb-28 pt-3.5' : 'hidden'
                }
              >
                {/* Personalized Welcome Line + Animated Daily Goal Progress Ring & Streak */}
                <div className="animate-card-reveal flex items-center justify-between gap-2 px-0.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-400">Welcome back,</p>
                    <p className="truncate font-display text-[17px] font-extrabold tracking-tight text-white">
                      {user.name.split(' ')[0]}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openProfileAtTab('profile')}
                    aria-label="View daily study goal and streak"
                    className="group flex shrink-0 items-center gap-2.5 rounded-2xl border border-white/[0.11] bg-gradient-to-r from-[#111a30] to-[#0c1426] px-3 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all duration-150 active:scale-95 hover:border-cyan-400/35 cursor-pointer"
                  >
                    <span className="flex items-center gap-1 text-[11.5px] font-extrabold text-amber-300 tabular-nums">
                      <Flame className="animate-flame h-3.5 w-3.5 fill-amber-400/30 text-amber-400" />
                      {prefs.streakDays}d
                    </span>
                    <span className="h-3.5 w-px bg-white/12" />
                    <span className="flex items-center gap-1.5">
                      <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
                        <circle
                          cx="12"
                          cy="12"
                          r="10"
                          fill="none"
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth="2.5"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="10"
                          fill="none"
                          stroke="var(--accent-ring)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={goalRingCircumference}
                          strokeDashoffset={goalRingOffset}
                          className="transition-[stroke-dashoffset] duration-500 ease-out"
                        />
                      </svg>
                      <span className={`text-[11px] font-bold tabular-nums ${activeTheme.primaryText}`}>
                        {todayStudyMins}/{prefs.dailyGoalMinutes}m
                      </span>
                    </span>
                  </button>
                </div>

                {/* Promotional / 16:9 Admin Banner Carousel */}
                <div className="animate-card-reveal" style={{ animationDelay: '45ms' }}>
                  <PromoBannerCarousel
                    banners={carouselBanners}
                    telegramUrl={appConfig.telegramUrl}
                  />
                </div>

                {/* Ultra Platform Hub Heading */}
                <div className="animate-card-reveal pt-1 text-center" style={{ animationDelay: '85ms' }}>
                  <p
                    className={`text-[10.5px] font-bold tracking-[0.24em] uppercase opacity-95 ${activeTheme.primaryText}`}
                  >
                    {appConfig.hubBadgeText}
                  </p>

                  <h1 className="mt-1.5 font-display text-[29px] font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
                    Choose Your{' '}
                    <span
                      className={`animate-gradient-text bg-gradient-to-r ${activeTheme.textGradient} bg-clip-text text-transparent`}
                    >
                      Platform
                    </span>
                  </h1>

                  <div
                    className={`mx-auto mt-2.5 h-[2.5px] w-22 rounded-full bg-gradient-to-r ${activeTheme.textGradient} opacity-85 shadow-[0_0_12px_var(--accent-glow)]`}
                  />
                </div>

                {/* Search Input + Instant 1-Tap List / Grid Layout Switcher */}
                <div className="flex items-center gap-2">
                  <div className="group flex flex-1 items-center gap-3 rounded-2xl border border-white/[0.11] bg-[#0b1222] px-4 py-3.5 transition-all duration-200 focus-within:border-cyan-400/60 focus-within:bg-[#0e172c] focus-within:shadow-[0_0_0_3px_var(--accent-glow)]">
                    <Search className="h-4.5 w-4.5 shrink-0 text-slate-400 transition-colors duration-150 group-focus-within:text-cyan-400" />
                    <input
                      type="text"
                      value={platformSearch}
                      onChange={(e) => setPlatformSearch(e.target.value)}
                      placeholder="Search platforms, notes, features..."
                      className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    {platformSearch && (
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
                          {filteredPlatforms.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPlatformSearch('')}
                          aria-label="Clear search"
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleUpdatePrefs({
                        cardLayout: prefs.cardLayout === 'grid' ? 'list' : 'grid',
                      })
                    }
                    aria-label={
                      prefs.cardLayout === 'grid'
                        ? 'Switch to list view'
                        : 'Switch to grid view'
                    }
                    title={prefs.cardLayout === 'grid' ? 'List View' : 'Grid View'}
                    className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl border border-white/[0.11] bg-[#0b1222] text-slate-300 transition-all duration-150 active:scale-92 hover:border-cyan-400/45 hover:text-cyan-300 cursor-pointer"
                  >
                    {prefs.cardLayout === 'grid' ? (
                      <List className="h-4.5 w-4.5" />
                    ) : (
                      <LayoutGrid className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>

                {/* Platform Cards (Memoized List or 2-Col Grid Mode + Pinned Favorites) */}
                <div
                  className={
                    filteredPlatforms.length > 0 && prefs.cardLayout === 'grid'
                      ? 'grid grid-cols-2 gap-3'
                      : 'space-y-3'
                  }
                >
                  {filteredPlatforms.length === 0 ? (
                    <div className="rounded-3xl border border-white/10 bg-[#0e131e] p-8 text-center">
                      <p className="text-sm font-medium text-slate-400">
                        {platformSearch.trim()
                          ? `No platforms match "${platformSearch}"`
                          : 'Abhi koi platform add nahi hua hai. Admin Panel se naye platforms add karein.'}
                      </p>
                    </div>
                  ) : (
                    filteredPlatforms.map((platform, idx) => (
                      <PlatformCard
                        key={platform.id}
                        platform={platform}
                        index={idx}
                        layout={prefs.cardLayout}
                        isPinned={favoriteIdSet.has(platform.id)}
                        onOpen={handleOpenPlatform}
                        onToggleFavorite={handleToggleFavorite}
                      />
                    ))
                  )}
                </div>
              </div>

              {activeTab === 'upcoming' && (
                <div className="space-y-5 px-4 pb-28 pt-4">
                  {/* Upcoming Hero Heading */}
                  <div className="animate-card-reveal text-center">
                    <p className="text-[10.5px] font-bold tracking-[0.26em] text-amber-300/95 uppercase">
                      LAUNCHING SOON
                    </p>

                    <h1 className="mt-1.5 font-display text-[29px] font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
                      Upcoming{' '}
                      <span className="animate-gradient-text bg-gradient-to-r from-[#fcd34d] via-[#38bdf8] to-[#a78bfa] bg-clip-text text-transparent">
                        Platforms
                      </span>
                    </h1>

                    <p className="mx-auto mt-1.5 max-w-[290px] text-xs leading-relaxed text-slate-400">
                      Ye sabhi platforms jald hi live hone wale hain. URL aate hi direct open honge.
                    </p>

                    <div className="mx-auto mt-3 h-[2.5px] w-24 rounded-full bg-gradient-to-r from-transparent via-amber-400/90 to-transparent" />
                  </div>

                  {/* Upcoming Platforms Cards */}
                  <div className="space-y-3">
                    {upcomingPlatforms.length === 0 ? (
                      <div className="animate-card-reveal border-beam-frame rounded-[26px]">
                        <div className="rounded-[24.5px] bg-[#0e1526] px-6 py-10 text-center">
                          <div className="animate-float-slow mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/14 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.22)]">
                            <Rocket className="h-6.5 w-6.5" />
                          </div>
                          <h2 className="mt-4 font-display text-lg font-bold text-white">
                            Sabhi Platforms Live Hain
                          </h2>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                            Abhi koi upcoming platform pending nahi hai. Naye platforms add hote hi yahan dikhenge.
                          </p>
                        </div>
                      </div>
                    ) : (
                      upcomingPlatforms.map((platform, idx) => (
                        <UpcomingPlatformCard
                          key={platform.id}
                          platform={platform}
                          index={idx}
                          onOpen={handleOpenPlatform}
                        />
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'chat' && (
                <Suspense
                  fallback={
                    <div className="flex min-h-[60vh] items-center justify-center">
                      <span className="h-6 w-6 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                    </div>
                  }
                >
                  <StudentChat
                    defaultStudentName={user.name}
                    isCurrentUserAdmin={isAuthorizedAdmin}
                    theme={prefs.theme}
                    hapticsEnabled={prefs.hapticsEnabled}
                    soundEnabled={prefs.soundEnabled}
                    onShowToast={showToast}
                  />
                </Suspense>
              )}

              {activeTab === 'posts' && (
                <Suspense
                  fallback={
                    <div className="flex min-h-[60vh] items-center justify-center">
                      <span className="h-6 w-6 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                    </div>
                  }
                >
                  <PostsFeed
                    posts={allPosts}
                    user={user}
                    appConfig={appConfig}
                    votedOptions={votedOptions}
                    userReactions={userReactions}
                    onVote={handleVote}
                    onReact={handleReact}
                    onAddComment={handleAddComment}
                    onRefresh={() => loadPostsData(true)}
                  />
                </Suspense>
              )}
            </main>

            {/* Floating Pill Dock — 4-Tab GPU-Sliding Spring Indicator (Platforms | Upcoming | Chat | Posts) */}
            <nav
              aria-label="Primary Navigation"
              className="fixed bottom-3.5 left-3.5 right-3.5 z-30 mx-auto max-w-[412px] overflow-hidden rounded-full border border-white/[0.15] bg-[#090f20]/98 p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.85),0_0_24px_var(--accent-glow)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
              />
              <div className="relative grid grid-cols-4 items-center">
                {/* Smooth GPU-Sliding Active Pill */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/4 p-0.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{ transform: `translate3d(${activeTabIndex * 100}%, 0, 0)` }}
                >
                  <div
                    className={`relative h-full w-full rounded-full border bg-gradient-to-b ${
                      activeTab === 'upcoming'
                        ? 'border-amber-400/45 from-[#382917] via-[#261e16] to-[#17151c] shadow-[0_0_22px_rgba(251,191,36,0.28)]'
                        : `${activeTheme.dockActiveBg} ${activeTheme.dockActiveBorder} ${activeTheme.dockShadow}`
                    }`}
                  >
                    <span
                      className={`pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent ${
                        activeTab === 'upcoming' ? 'via-amber-300/80' : 'via-cyan-200/80'
                      } to-transparent`}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSwitchTab('platforms')}
                  className={`relative z-10 mx-auto flex min-h-[48px] w-full flex-col items-center justify-center rounded-full py-1.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                    activeTab === 'platforms'
                      ? activeTheme.primaryText
                      : 'text-[#8a94a6] hover:text-slate-200'
                  }`}
                >
                  <Home
                    className={`h-[18px] w-[18px] transition-transform duration-200 ${
                      activeTab === 'platforms' ? '-translate-y-0.5 scale-110' : ''
                    }`}
                  />
                  <span className="mt-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    Platforms
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchTab('upcoming')}
                  className={`relative z-10 mx-auto flex min-h-[48px] w-full flex-col items-center justify-center rounded-full py-1.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                    activeTab === 'upcoming'
                      ? 'text-amber-200'
                      : 'text-[#8a94a6] hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`flex items-center transition-transform duration-200 ${
                      activeTab === 'upcoming' ? '-translate-y-0.5 scale-110' : ''
                    }`}
                  >
                    <Rocket className="h-[18px] w-[18px]" />
                    {upcomingPlatforms.length > 0 && (
                      <span className="ml-0.5 text-[9.5px] font-extrabold tabular-nums text-amber-300">
                        {upcomingPlatforms.length}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    Upcoming
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchTab('chat')}
                  className={`relative z-10 mx-auto flex min-h-[48px] w-full flex-col items-center justify-center rounded-full py-1.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                    activeTab === 'chat'
                      ? activeTheme.primaryText
                      : 'text-[#8a94a6] hover:text-slate-200'
                  }`}
                >
                  <MessageCircle
                    className={`h-[18px] w-[18px] transition-transform duration-200 ${
                      activeTab === 'chat' ? '-translate-y-0.5 scale-110' : ''
                    }`}
                  />
                  <span className="mt-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    Chat
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchTab('posts')}
                  className={`relative z-10 mx-auto flex min-h-[48px] w-full flex-col items-center justify-center rounded-full py-1.5 transition-colors duration-200 active:scale-95 cursor-pointer ${
                    activeTab === 'posts'
                      ? activeTheme.primaryText
                      : 'text-[#8a94a6] hover:text-slate-200'
                  }`}
                >
                  <Layers
                    className={`h-[18px] w-[18px] transition-transform duration-200 ${
                      activeTab === 'posts' ? '-translate-y-0.5 scale-110' : ''
                    }`}
                  />
                  <span className="mt-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    Posts
                  </span>
                </button>
              </div>
            </nav>

            {/* Modals & In-App Platform Viewer (Lazy-mounted only when open) */}
            <TelegramModal
              isOpen={showTelegramPopup}
              onClose={() => setShowTelegramPopup(false)}
              appConfig={appConfig}
            />

            <NotificationPermissionModal
              isOpen={showNotifPrompt}
              loading={notifLoading}
              theme={prefs.theme}
              onAllow={handleAllowNotifications}
              onDeny={handleDenyNotifications}
            />

            {showProfileModal && (
              <Suspense fallback={null}>
                <ProfileModal
                  isOpen={showProfileModal}
                  initialTab={profileModalTab}
                  user={user}
                  prefs={prefs}
                  telegramUrl={appConfig.telegramUrl}
                  notificationsEnabled={notificationsEnabled}
                  notificationsBusy={notifLoading}
                  onToggleNotifications={handleToggleNotificationsInSettings}
                  onClose={() => setShowProfileModal(false)}
                  onRefresh={handleRefresh}
                  onLogout={handleLogout}
                  onUpdatePrefs={handleUpdatePrefs}
                  onRenameUser={handleRenameUser}
                />
              </Suspense>
            )}

            {selectedPlatform && (
              <Suspense fallback={null}>
                <PlatformViewer
                  platform={selectedPlatform}
                  onClose={handleClosePlatform}
                />
              </Suspense>
            )}

            {/* Lightweight Animated Toast Notification */}
            {toastMessage && (
              <div className="animate-toast-in fixed top-20 left-1/2 z-50 whitespace-nowrap rounded-full border border-cyan-400/45 bg-[#0e1b35] px-4.5 py-2 text-xs font-semibold text-cyan-100 shadow-[0_12px_30px_rgba(0,0,0,0.65),0_0_20px_var(--accent-glow)]">
                {toastMessage}
              </div>
            )}
          </div>
        )}

        {/* Admin Panel Modal — Lazy-loaded & mounted ONLY when triggered (10-tap logo or #admin) */}
        {showAdminPanel && (
          <Suspense fallback={null}>
            <AdminPanelModal
              isOpen={showAdminPanel}
              onClose={() => setShowAdminPanel(false)}
              firebaseUser={firebaseUser}
              authReady={authReady}
              customPlatforms={customPlatforms}
              carouselBanners={carouselBanners}
              cloudPosts={cloudPosts}
              appConfig={appConfig}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
