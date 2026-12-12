import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import { initializeApp } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import * as webpush from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const appletConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const legacyConfigPath = path.resolve(__dirname, 'firebase.config.json');

const firebaseConfig = JSON.parse(
  fs.readFileSync(fs.existsSync(appletConfigPath) ? appletConfigPath : legacyConfigPath, 'utf8')
);
const legacyFirebaseConfig = fs.existsSync(legacyConfigPath)
  ? JSON.parse(fs.readFileSync(legacyConfigPath, 'utf8'))
  : firebaseConfig;

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

const legacyApp =
  legacyFirebaseConfig.projectId !== firebaseConfig.projectId
    ? initializeApp(legacyFirebaseConfig, 'server-legacy')
    : firebaseApp;
const legacyDb =
  legacyFirebaseConfig.firestoreDatabaseId !== firebaseConfig.firestoreDatabaseId
    ? getFirestore(legacyApp, legacyFirebaseConfig.firestoreDatabaseId)
    : null;

const PORT = 3000;
const HUB_TTL_MS = 25_000;
const POSTS_TTL_MS = 10_000;
const REACTION_EMOJIS = ['❤️', '🔥', '👏', '😢', '😮', '😁'];
const ADMIN_EMAILS = ['sarvottamyadav789@gmail.com', 'gbclasses8@gmail.com'];

// Web Push VAPID Configuration (reads process.env secrets or generates ephemeral in-memory keys)
const vapidSubject =
  process.env.VAPID_SUBJECT && /^(mailto:|https:\/\/)/i.test(process.env.VAPID_SUBJECT.trim())
    ? process.env.VAPID_SUBJECT.trim()
    : 'mailto:sarvottamyadav789@gmail.com';
const envVapidPublic = process.env.VAPID_PUBLIC_KEY?.trim() || '';
const envVapidPrivate = process.env.VAPID_PRIVATE_KEY?.trim() || '';
const vapidKeys =
  envVapidPublic && envVapidPrivate
    ? { publicKey: envVapidPublic, privateKey: envVapidPrivate }
    : webpush.generateVAPIDKeys();

webpush.setVapidDetails(vapidSubject, vapidKeys.publicKey, vapidKeys.privateKey);

interface StoredPushSubscription {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent: string;
}

const memoryPushSubscriptions = new Map<string, StoredPushSubscription>();

function makeSubscriptionId(endpoint: string): string {
  return 'sub_' + crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

// Strict SSRF protection: allow ONLY verified browser push service hosts over HTTPS
function isAllowedPushEndpoint(endpoint: string): boolean {
  if (typeof endpoint !== 'string' || endpoint.length < 20 || endpoint.length > 1000) {
    return false;
  }
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'fcm.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host === 'android.googleapis.com' ||
      /^[a-z0-9-]+\.notify\.windows\.com$/.test(host) ||
      /^[a-z0-9-]+\.push\.apple\.com$/.test(host)
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isValidPushKey(val: unknown, minLen: number, maxLen: number): val is string {
  return (
    typeof val === 'string' &&
    val.length >= minLen &&
    val.length <= maxLen &&
    /^[A-Za-z0-9_\-+=/]+$/.test(val)
  );
}

async function verifyAdminBearerToken(req: Request): Promise<{ idToken: string; email: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`;
    const resp = await fetch(lookupUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = json.users?.[0];
    if (!user || user.emailVerified !== true || !user.email) return null;
    const emailLower = user.email.toLowerCase();
    if (!ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === emailLower)) {
      return null;
    }
    return { idToken, email: emailLower };
  } catch {
    return null;
  }
}

async function fetchFirestoreSubscriptionsAsAdmin(idToken: string): Promise<StoredPushSubscription[]> {
  const results: StoredPushSubscription[] = [];
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/push_subscriptions`;

  let pageToken = '';
  let pages = 0;

  while (pages < 10) {
    pages += 1;
    const url = pageToken
      ? `${baseUrl}?pageSize=200&pageToken=${encodeURIComponent(pageToken)}`
      : `${baseUrl}?pageSize=200`;

    try {
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!resp.ok) break;
      const data = (await resp.json()) as {
        documents?: Array<{
          name?: string;
          fields?: {
            endpoint?: { stringValue?: string };
            p256dh?: { stringValue?: string };
            auth?: { stringValue?: string };
            userAgent?: { stringValue?: string };
          };
        }>;
        nextPageToken?: string;
      };
      for (const d of data.documents ?? []) {
        const endpoint = d.fields?.endpoint?.stringValue || '';
        const p256dh = d.fields?.p256dh?.stringValue || '';
        const authKey = d.fields?.auth?.stringValue || '';
        const userAgent = d.fields?.userAgent?.stringValue || '';
        const docId = d.name ? d.name.split('/').pop() || makeSubscriptionId(endpoint) : makeSubscriptionId(endpoint);
        if (isAllowedPushEndpoint(endpoint) && isValidPushKey(p256dh, 16, 200) && isValidPushKey(authKey, 12, 120)) {
          results.push({
            id: docId,
            endpoint,
            keys: { p256dh, auth: authKey },
            userAgent,
          });
        }
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    } catch {
      break;
    }
  }
  return results;
}

async function deleteExpiredSubscriptionAsAdmin(idToken: string, subId: string): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(subId)) return;
  try {
    const deleteUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/push_subscriptions/${encodeURIComponent(subId)}`;
    await fetch(deleteUrl, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    // Best-effort cleanup
  }
}

interface CachedEntry<T> {
  data: T;
  etag: string;
  updatedAt: number;
}

let hubCache: CachedEntry<unknown> | null = null;
let hubInFlight: Promise<CachedEntry<unknown>> | null = null;
const platformRealUrlMap = new Map<string, string>();
const platformEmbedCache = new Map<
  string,
  { url: string; mode: 'in_app' | 'same_tab'; checkedAt: number }
>();
const EMBED_PROBE_TTL_MS = 30 * 60_000;

let postsCache: CachedEntry<unknown> | null = null;
let postsInFlight: Promise<CachedEntry<unknown>> | null = null;

function isSafeExternalPlatformUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function detectPlatformEmbedMode(
  platformId: string,
  rawUrl: string,
  fallbackMode: 'in_app' | 'same_tab'
): Promise<'in_app' | 'same_tab'> {
  const now = Date.now();
  const cached = platformEmbedCache.get(platformId);
  if (cached && cached.url === rawUrl && now - cached.checkedAt < EMBED_PROBE_TTL_MS) {
    return cached.mode;
  }

  const probe = async (method: 'HEAD' | 'GET') => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
      const resp = await fetch(rawUrl, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });
      clearTimeout(timer);
      return resp;
    } catch {
      clearTimeout(timer);
      return null;
    }
  };

  try {
    let resp = await probe('HEAD');
    if (!resp || resp.status === 405 || resp.status === 501) {
      resp = await probe('GET');
    }
    if (!resp) {
      return fallbackMode;
    }

    // Drain body cleanly if GET was used so sockets aren't held open
    try {
      await resp.body?.cancel();
    } catch {
      // ignore
    }

    const xfo = (resp.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (resp.headers.get('content-security-policy') || '').toLowerCase();
    const cfMitigated = (resp.headers.get('cf-mitigated') || '').toLowerCase();

    const blockedByXfo = xfo.includes('deny') || xfo.includes('sameorigin');
    const frameAncestorsMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
    const blockedByCsp = Boolean(
      frameAncestorsMatch && !frameAncestorsMatch[1].trim().split(/\s+/).includes('*')
    );
    const blockedByChallenge = cfMitigated.includes('challenge') || resp.status === 403;

    const detected: 'in_app' | 'same_tab' =
      blockedByXfo || blockedByCsp || blockedByChallenge ? 'same_tab' : 'in_app';

    platformEmbedCache.set(platformId, { url: rawUrl, mode: detected, checkedAt: now });
    return detected;
  } catch {
    return fallbackMode;
  }
}

function makeEtag(payload: unknown): string {
  const str = JSON.stringify(payload);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `"gb-${(hash >>> 0).toString(36)}-${str.length}"`;
}

async function fetchHubFromFirestore(): Promise<CachedEntry<unknown>> {
  let [platSnap, bannerSnap, configSnap] = await Promise.all([
    getDocs(query(collection(db, 'custom_platforms'), orderBy('createdAt', 'desc'), limit(60))),
    getDocs(query(collection(db, 'carousel_banners'), orderBy('createdAt', 'desc'), limit(20))),
    getDoc(doc(db, 'app_config', 'main')),
  ]);

  if (legacyDb && platSnap.empty && bannerSnap.empty && !configSnap.exists()) {
    [platSnap, bannerSnap, configSnap] = await Promise.all([
      getDocs(
        query(collection(legacyDb, 'custom_platforms'), orderBy('createdAt', 'desc'), limit(60))
      ),
      getDocs(
        query(collection(legacyDb, 'carousel_banners'), orderBy('createdAt', 'desc'), limit(20))
      ),
      getDoc(doc(legacyDb, 'app_config', 'main')),
    ]);
  }

  const nextRealUrlMap = new Map<string, string>();

  const probedEntries = await Promise.all(
    platSnap.docs.map(async (d, idx) => {
      const data = d.data();
      const rawOrder =
        typeof data.order === 'number' && Number.isFinite(data.order)
          ? Math.floor(data.order)
          : undefined;
      const rawUrl = String(data.url || '').trim();
      const hasSafeUrl = rawUrl.length > 0 && isSafeExternalPlatformUrl(rawUrl);
      const fallbackMode: 'in_app' | 'same_tab' =
        data.openMode === 'same_tab' ? 'same_tab' : 'in_app';

      let resolvedMode: 'in_app' | 'same_tab' = 'in_app';
      if (hasSafeUrl) {
        nextRealUrlMap.set(d.id, rawUrl);
        resolvedMode = await detectPlatformEmbedMode(d.id, rawUrl, fallbackMode);
      }

      return {
        idx,
        item: {
          id: d.id,
          name: String(data.name || ''),
          subtitle: data.subtitle ? String(data.subtitle) : undefined,
          category: 'Added by Admin',
          logoType: 'custom',
          accentColor: '#38bdf8',
          portalBrand: String(data.name || ''),
          batches: [],
          // Mask real platform URLs behind server-side /api/launch/:id so students never see external domains
          url: hasSafeUrl ? `/api/launch/${encodeURIComponent(d.id)}` : '',
          iconUrl: String(data.iconUrl || ''),
          openMode: resolvedMode,
          order: rawOrder,
          isPermanentCustom: true,
        },
      };
    })
  );

  const platforms = probedEntries
    .sort((a, b) => {
      const orderA = a.item.order ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.item.order ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);

  platformRealUrlMap.clear();
  nextRealUrlMap.forEach((val, key) => platformRealUrlMap.set(key, val));

  const banners = bannerSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      imageUrl: String(data.imageUrl || ''),
      title: data.title ? String(data.title) : undefined,
      linkUrl: data.linkUrl ? String(data.linkUrl) : undefined,
    };
  });

  const cfgData = configSnap.exists() ? configSnap.data() : null;
  const appConfig = cfgData
    ? {
        telegramTitle: String(cfgData.telegramTitle || 'Join @GBFreestudy'),
        telegramDescription: String(
          cfgData.telegramDescription ||
            'Get instant batch updates, new platform releases, and direct announcements on Telegram.'
        ),
        telegramUrl: String(cfgData.telegramUrl || 'https://t.me/GBFreestudy'),
        telegramPopupEnabled:
          typeof cfgData.telegramPopupEnabled === 'boolean' ? cfgData.telegramPopupEnabled : true,
        pinnedText: String(cfgData.pinnedText || 'THANKS FOR 1K ❤️🥰✨'),
        pinnedUrl: String(cfgData.pinnedUrl || 'https://t.me/GBFreestudy'),
        hubBadgeText: String(cfgData.hubBadgeText || 'ULTRA PLATFORM HUB'),
      }
    : null;

  const data = { platforms, banners, appConfig, syncedAt: Date.now() };
  return { data, etag: makeEtag(data), updatedAt: Date.now() };
}

async function fetchPostsFromFirestore(): Promise<CachedEntry<unknown>> {
  let sourceDb: 'primary' | 'legacy' = 'primary';
  let postsSnap = await getDocs(
    query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30))
  );

  if (legacyDb && postsSnap.empty) {
    const cfgSnap = await getDoc(doc(db, 'app_config', 'main'));
    if (!cfgSnap.exists()) {
      sourceDb = 'legacy';
      postsSnap = await getDocs(
        query(collection(legacyDb, 'posts'), orderBy('createdAt', 'desc'), limit(30))
      );
    }
  }

  const posts = postsSnap.docs.map((d) => {
    const data = d.data();
    const rawOptions = Array.isArray(data.options) ? data.options : [];
    const optionVotes = (data.optionVotes || {}) as Record<string, number>;
    const reactionCounts = (data.reactionCounts || {}) as Record<string, number>;

    return {
      id: d.id,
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
  });

  const data = { posts, sourceDb, syncedAt: Date.now() };
  return { data, etag: makeEtag(data), updatedAt: Date.now() };
}

async function getHubCached(forceRefresh = false): Promise<CachedEntry<unknown>> {
  const now = Date.now();
  if (!forceRefresh && hubCache && now - hubCache.updatedAt < HUB_TTL_MS) {
    return hubCache;
  }
  if (!hubInFlight) {
    hubInFlight = fetchHubFromFirestore()
      .then((entry) => {
        hubCache = entry;
        return entry;
      })
      .finally(() => {
        hubInFlight = null;
      });
  }
  return hubInFlight;
}

async function getPostsCached(forceRefresh = false): Promise<CachedEntry<unknown>> {
  const now = Date.now();
  if (!forceRefresh && postsCache && now - postsCache.updatedAt < POSTS_TTL_MS) {
    return postsCache;
  }
  if (!postsInFlight) {
    postsInFlight = fetchPostsFromFirestore()
      .then((entry) => {
        postsCache = entry;
        return entry;
      })
      .finally(() => {
        postsInFlight = null;
      });
  }
  return postsInFlight;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.all('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).end();
  });

  // High-scale shared RAM cache endpoint for 500K concurrent students
  app.get('/api/hub-data', async (req: Request, res: Response) => {
    try {
      const force = req.query.fresh === '1';
      const entry = await getHubCached(force);
      res.setHeader('ETag', entry.etag);
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
      if (req.headers['if-none-match'] === entry.etag) {
        res.status(304).end();
        return;
      }
      res.json(entry.data);
    } catch (err) {
      console.error('Failed /api/hub-data:', err);
      res.status(503).json({ error: 'Hub cache unavailable' });
    }
  });

  app.get('/api/posts', async (req: Request, res: Response) => {
    try {
      const force = req.query.fresh === '1';
      const entry = await getPostsCached(force);
      res.setHeader('ETag', entry.etag);
      res.setHeader('Cache-Control', 'public, max-age=8, stale-while-revalidate=30');
      if (req.headers['if-none-match'] === entry.etag) {
        res.status(304).end();
        return;
      }
      res.json(entry.data);
    } catch (err) {
      console.error('Failed /api/posts:', err);
      res.status(503).json({ error: 'Posts cache unavailable' });
    }
  });

  // Masked platform launcher — resolves real external URL server-side inside the in-app viewer
  app.get('/api/launch/:platformId', async (req: Request, res: Response) => {
    const platformId = typeof req.params.platformId === 'string' ? req.params.platformId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(platformId)) {
      res.status(400).send('Invalid platform');
      return;
    }

    let targetUrl = platformRealUrlMap.get(platformId);
    if (!targetUrl) {
      try {
        await getHubCached(false);
        targetUrl = platformRealUrlMap.get(platformId);
        if (!targetUrl) {
          await getHubCached(true);
          targetUrl = platformRealUrlMap.get(platformId);
        }
      } catch {
        // handled below
      }
    }

    if (!targetUrl || !isSafeExternalPlatformUrl(targetUrl)) {
      res.status(404).send('Platform not available');
      return;
    }

    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.redirect(302, targetUrl);
  });

  // Immediate cache invalidation triggered after Admin edits or student interactions
  app.post('/api/cache-bust', (req: Request, res: Response) => {
    const scope = typeof req.body?.scope === 'string' ? req.body.scope : 'all';
    if (scope === 'hub' || scope === 'all') {
      hubCache = null;
      platformRealUrlMap.clear();
      platformEmbedCache.clear();
    }
    if (scope === 'posts' || scope === 'all') {
      postsCache = null;
    }
    res.json({ ok: true, scope });
  });

  // Public VAPID key for student Web Push registration (never exposes private key)
  app.get('/api/push/vapid-public-key', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ publicKey: vapidKeys.publicKey });
  });

  // Student opt-in Web Push subscription registration (strict SSRF allowlist + input bounds)
  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    const body = req.body as {
      subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
      userAgent?: unknown;
    };
    const endpoint = typeof body?.subscription?.endpoint === 'string' ? body.subscription.endpoint.trim() : '';
    const p256dh = body?.subscription?.keys?.p256dh;
    const authKey = body?.subscription?.keys?.auth;

    if (!isAllowedPushEndpoint(endpoint) || !isValidPushKey(p256dh, 16, 200) || !isValidPushKey(authKey, 12, 120)) {
      res.status(400).json({ error: 'Invalid push subscription payload' });
      return;
    }

    const userAgent =
      typeof body?.userAgent === 'string' ? body.userAgent.trim().slice(0, 120) : 'Mobile Browser';
    const subId = makeSubscriptionId(endpoint);

    const record: StoredPushSubscription = {
      id: subId,
      endpoint,
      keys: { p256dh, auth: authKey },
      userAgent,
    };
    memoryPushSubscriptions.set(subId, record);

    // Persist in Firestore so subscriptions survive server restarts (Admin-only readable)
    try {
      await setDoc(doc(db, 'push_subscriptions', subId), {
        endpoint,
        p256dh,
        auth: authKey,
        userAgent,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Firestore push subscription save notice:', err);
    }

    res.json({ ok: true, id: subId });
  });

  // Student opt-out from Web Push notifications
  app.post('/api/push/unsubscribe', (req: Request, res: Response) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    if (isAllowedPushEndpoint(endpoint)) {
      memoryPushSubscriptions.delete(makeSubscriptionId(endpoint));
    }
    res.json({ ok: true });
  });

  // Admin-only subscriber count check
  app.get('/api/push/stats', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const cloudSubs = await fetchFirestoreSubscriptionsAsAdmin(admin.idToken);
    const merged = new Map<string, StoredPushSubscription>(memoryPushSubscriptions);
    for (const s of cloudSubs) {
      merged.set(s.id, s);
      memoryPushSubscriptions.set(s.id, s);
    }
    res.json({ ok: true, subscriberCount: merged.size });
  });

  // Admin-only Web Push broadcast when publishing a new Post or Poll
  app.post('/api/push/broadcast', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Admin verification required' });
      return;
    }

    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawBody = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const isPoll = Boolean(req.body?.isPoll);
    const rawPostId = typeof req.body?.postId === 'string' ? req.body.postId.trim() : '';
    const postId = /^[a-zA-Z0-9_-]{1,128}$/.test(rawPostId) ? rawPostId : `post_${Date.now()}`;

    if (!rawTitle) {
      res.status(400).json({ error: 'Notification title required' });
      return;
    }

    const notifTitle = (isPoll ? `📊 New Poll: ${rawTitle}` : `📢 GB STUDY: ${rawTitle}`).slice(0, 140);
    const notifBody = (
      rawBody || (isPoll ? 'Tap karke apna vote zaroor dein!' : 'Naya update aaya hai — abhi open karke padhein!')
    ).slice(0, 240);

    // Merge server RAM cache + Firestore saved subscriptions
    const cloudSubs = await fetchFirestoreSubscriptionsAsAdmin(admin.idToken);
    const targets = new Map<string, StoredPushSubscription>(memoryPushSubscriptions);
    for (const s of cloudSubs) {
      targets.set(s.id, s);
      memoryPushSubscriptions.set(s.id, s);
    }

    const payloadJson = JSON.stringify({
      title: notifTitle,
      body: notifBody,
      url: '/?tab=posts',
      tag: `gb-post-${postId}`,
    });

    const subList = Array.from(targets.values());
    let sent = 0;
    let failed = 0;
    const expiredIds: string[] = [];

    // Send in bounded concurrent batches of 40 so high device counts never overwhelm memory
    const BATCH_SIZE = 40;
    for (let i = 0; i < subList.length; i += BATCH_SIZE) {
      const batch = subList.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((sub) =>
          webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            payloadJson,
            { TTL: 60 * 60 * 12, urgency: 'high' }
          )
        )
      );

      results.forEach((result, idx) => {
        const sub = batch[idx];
        if (result.status === 'fulfilled') {
          sent += 1;
        } else {
          failed += 1;
          const statusCode = (result.reason as { statusCode?: number } | undefined)?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            memoryPushSubscriptions.delete(sub.id);
            expiredIds.push(sub.id);
          }
        }
      });
    }

    if (expiredIds.length > 0) {
      await Promise.allSettled(
        expiredIds.map((id) => deleteExpiredSubscriptionAsAdmin(admin.idToken, id))
      );
    }

    res.json({ ok: true, sent, failed, total: subList.length });
  });


  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));

  if (!isProd) {
    // Serve lightweight dev client without HMR WebSocket in Express middleware mode.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('sw-push.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            // Allow Android WebView & PWA caches to retain shell for offline popup while revalidating online
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.use((_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GB STUDY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
