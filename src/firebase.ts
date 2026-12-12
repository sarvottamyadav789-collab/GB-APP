import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import legacyFirebaseConfig from '../firebase.config.json';

const app = initializeApp(firebaseConfig);
const legacyApp =
  legacyFirebaseConfig.projectId !== firebaseConfig.projectId
    ? initializeApp(legacyFirebaseConfig, 'gb-study-legacy')
    : app;

// Lightweight Firestore instance (hub & posts offline caching is handled by localStorage + Workbox PWA)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const legacyDb =
  legacyFirebaseConfig.firestoreDatabaseId !== firebaseConfig.firestoreDatabaseId
    ? getFirestore(legacyApp, legacyFirebaseConfig.firestoreDatabaseId)
    : null;

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const ADMIN_EMAILS = ['sarvottamyadav789@gmail.com', 'gbclasses8@gmail.com'];
export const ADMIN_EMAIL = ADMIN_EMAILS[0];

export function isAuthorizedAdminUser(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined
): boolean {
  if (!user || user.emailVerified !== true || !user.email) return false;
  const emailLower = user.email.toLowerCase();
  return ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === emailLower);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function bustServerCache(scope: 'hub' | 'posts' | 'all' = 'all'): Promise<void> {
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

let legacyMigrationPromise: Promise<void> | null = null;

export async function migrateLegacyDataIfNeeded(adminUid: string): Promise<void> {
  if (!legacyDb || !adminUid) return;
  if (legacyMigrationPromise) return legacyMigrationPromise;

  legacyMigrationPromise = (async () => {
    try {
      const currentCfgSnap = await getDoc(doc(db, 'app_config', 'main'));
      if (currentCfgSnap.exists()) {
        return;
      }

      const [legacyPlats, legacyBanners, legacyPosts, legacyCfg] = await Promise.all([
        getDocs(query(collection(legacyDb, 'custom_platforms'), limit(60))),
        getDocs(query(collection(legacyDb, 'carousel_banners'), limit(20))),
        getDocs(query(collection(legacyDb, 'posts'), limit(30))),
        getDoc(doc(legacyDb, 'app_config', 'main')),
      ]);

      for (const d of legacyPlats.docs) {
        const existingSnap = await getDoc(doc(db, 'custom_platforms', d.id));
        if (existingSnap.exists()) continue;
        const data = d.data();
        const name = String(data.name || '').trim().slice(0, 80);
        const url = String(data.url || '').trim().slice(0, 500);
        const iconUrl = String(data.iconUrl || '').trim();
        if (!name || !/^https?:\/\/.+/i.test(url) || !iconUrl || iconUrl.length > 200000) continue;

        const payload: Record<string, unknown> = {
          name,
          url,
          iconUrl,
          openMode: data.openMode === 'same_tab' ? 'same_tab' : 'in_app',
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        };
        if (data.subtitle) {
          payload.subtitle = String(data.subtitle).slice(0, 100);
        }
        if (typeof data.order === 'number' && Number.isInteger(data.order) && data.order >= 1 && data.order <= 9999) {
          payload.order = data.order;
        }
        await setDoc(doc(db, 'custom_platforms', d.id), payload);
      }

      for (const d of legacyBanners.docs) {
        const existingSnap = await getDoc(doc(db, 'carousel_banners', d.id));
        if (existingSnap.exists()) continue;
        const data = d.data();
        const imageUrl = String(data.imageUrl || '').trim();
        if (!imageUrl || imageUrl.length > 350000) continue;

        const payload: Record<string, unknown> = {
          imageUrl,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        };
        if (data.title) {
          payload.title = String(data.title).slice(0, 100);
        }
        if (data.linkUrl) {
          payload.linkUrl = String(data.linkUrl).slice(0, 500);
        }
        await setDoc(doc(db, 'carousel_banners', d.id), payload);
      }

      for (const d of legacyPosts.docs) {
        const existingSnap = await getDoc(doc(db, 'posts', d.id));
        if (existingSnap.exists()) continue;
        const data = d.data();
        const title = String(data.title || '').trim().slice(0, 300);
        if (!title) continue;

        const rawOptions = Array.isArray(data.options) ? data.options.slice(0, 6) : [];
        const rawVotes = (data.optionVotes || {}) as Record<string, number>;
        const rawReactions = (data.reactionCounts || {}) as Record<string, number>;
        const reactionCounts: Record<string, number> = {
          '❤️': Number(rawReactions['❤️'] || 0),
          '🔥': Number(rawReactions['🔥'] || 0),
          '👏': Number(rawReactions['👏'] || 0),
          '😢': Number(rawReactions['😢'] || 0),
          '😮': Number(rawReactions['😮'] || 0),
          '😁': Number(rawReactions['😁'] || 0),
        };

        const payload: Record<string, unknown> = {
          title,
          isPoll: Boolean(data.isPoll),
          options: rawOptions,
          optionVotes: rawVotes,
          totalVotes: Math.max(0, Number(data.totalVotes || 0)),
          reactionCounts,
          dateLabel: String(data.dateLabel || 'Today').slice(0, 40),
          timeLabel: String(data.timeLabel || 'Just now').slice(0, 20),
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        };
        if (data.body) {
          payload.body = String(data.body).slice(0, 2000);
        }
        await setDoc(doc(db, 'posts', d.id), payload);
      }

      const cfgData = legacyCfg.exists() ? legacyCfg.data() : {};
      await setDoc(doc(db, 'app_config', 'main'), {
        telegramTitle: String(cfgData.telegramTitle || 'Join @GBFreestudy').slice(0, 80),
        telegramDescription: String(
          cfgData.telegramDescription ||
            'Get instant batch updates, new platform releases, and direct announcements on Telegram.'
        ).slice(0, 240),
        telegramUrl: String(cfgData.telegramUrl || 'https://t.me/GBFreestudy').slice(0, 300),
        telegramPopupEnabled:
          typeof cfgData.telegramPopupEnabled === 'boolean' ? cfgData.telegramPopupEnabled : true,
        pinnedText: String(cfgData.pinnedText || 'THANKS FOR 1K ❤️🥰✨').slice(0, 120),
        pinnedUrl: String(cfgData.pinnedUrl || 'https://t.me/GBFreestudy').slice(0, 300),
        hubBadgeText: String(cfgData.hubBadgeText || 'ULTRA PLATFORM HUB').slice(0, 60),
        updatedAt: serverTimestamp(),
      });

      await bustServerCache('all');
    } catch (err) {
      console.warn('Legacy migration notice:', err);
    }
  })();

  return legacyMigrationPromise;
}

export async function signInAdminWithGoogle() {
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, googleProvider);
}

export async function signInStudentWithGoogle() {
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAdmin() {
  return signOut(auth);
}

export async function signOutAccount() {
  return signOut(auth);
}
