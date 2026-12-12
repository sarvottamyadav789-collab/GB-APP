export type NotificationChoice = 'allowed' | 'denied' | 'unset';
export type NotificationStatus = 'granted' | 'denied' | 'default' | 'unsupported';

const NOTIF_CHOICE_KEY = 'gb_study_notif_choice_v1';
const NOTIF_SYNCED_VAPID_KEY = 'gb_study_notif_synced_vapid_v1';
const LAST_SEEN_POST_KEY = 'gb_study_last_seen_post_id_v1';

export function getBrowserNotificationStatus(): NotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotificationStatus;
}

export function getStoredNotifChoice(): NotificationChoice {
  try {
    const val = localStorage.getItem(NOTIF_CHOICE_KEY);
    if (val === 'allowed' || val === 'denied') return val;
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function setStoredNotifChoice(choice: NotificationChoice): void {
  try {
    if (choice === 'unset') {
      localStorage.removeItem(NOTIF_CHOICE_KEY);
    } else {
      localStorage.setItem(NOTIF_CHOICE_KEY, choice);
    }
  } catch {
    // ignore storage issues
  }
}

export function getLastSeenPostId(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_POST_KEY);
  } catch {
    return null;
  }
}

export function setLastSeenPostId(postId: string): void {
  try {
    localStorage.setItem(LAST_SEEN_POST_KEY, postId);
  } catch {
    // ignore
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/android/i.test(ua)) return 'Android Device';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS Device';
  if (/windows/i.test(ua)) return 'Windows Browser';
  if (/mac/i.test(ua)) return 'Mac Browser';
  return 'Web Browser';
}

async function waitForServiceWorkerReady(timeoutMs = 5000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

async function registerPushSubscriptionWithServer(
  reg: ServiceWorkerRegistration,
  forceRefresh = false
): Promise<boolean> {
  if (!('pushManager' in reg)) return false;

  const keyResp = await fetch('/api/push/vapid-public-key', { cache: 'no-store' });
  if (!keyResp.ok) return false;
  const { publicKey } = (await keyResp.json()) as { publicKey?: string };
  if (!publicKey) return false;

  const existingSub = await reg.pushManager.getSubscription();
  const lastSyncedVapid = (() => {
    try {
      return localStorage.getItem(NOTIF_SYNCED_VAPID_KEY) || '';
    } catch {
      return '';
    }
  })();

  let sub = existingSub;

  if (!forceRefresh && sub && lastSyncedVapid === publicKey) {
    return true;
  }

  // If server VAPID key rotated or changed, cleanly re-subscribe with the current key
  if (sub && lastSyncedVapid && lastSyncedVapid !== publicKey) {
    try {
      await sub.unsubscribe();
    } catch {
      // ignore
    }
    sub = null;
  }

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const subJson = sub.toJSON();
  if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
    return false;
  }

  const saveResp = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription: {
        endpoint: subJson.endpoint,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
      },
      userAgent: getDeviceLabel(),
    }),
  });

  if (saveResp.ok) {
    try {
      localStorage.setItem(NOTIF_SYNCED_VAPID_KEY, publicKey);
    } catch {
      // ignore
    }
    return true;
  }
  return false;
}

export async function enablePushNotifications(): Promise<{
  ok: boolean;
  status: NotificationStatus;
  reason?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      status: 'unsupported',
      reason: 'Is browser me notifications support nahi hai. Chrome ya installed app me try karein.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission === 'denied') {
    setStoredNotifChoice('denied');
    return {
      ok: false,
      status: 'denied',
      reason: 'Browser settings me notifications blocked hain. Site Settings se Allow karein.',
    };
  }

  if (permission !== 'granted') {
    return { ok: false, status: 'default', reason: 'Permission confirm nahi hui.' };
  }

  setStoredNotifChoice('allowed');

  const reg = await waitForServiceWorkerReady(4500);
  if (reg) {
    try {
      await registerPushSubscriptionWithServer(reg, true);
    } catch (err) {
      console.warn('Web Push subscription notice:', err);
    }

    // Immediate welcome notification on phone so the student sees it works right away
    try {
      await reg.showNotification('GB STUDY Notifications On! 🔔', {
        body: 'Ab jab bhi koi naya post ya poll aayega, turant aapke phone par notification girega.',
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'gb-study-welcome-notif',
        data: { url: '/?tab=posts' },
      });
    } catch {
      // Fallback if showNotification restricted
    }
  }

  return { ok: true, status: 'granted' };
}

export async function disablePushNotifications(): Promise<void> {
  setStoredNotifChoice('denied');
  try {
    localStorage.removeItem(NOTIF_SYNCED_VAPID_KEY);
  } catch {
    // ignore
  }
  const reg = await waitForServiceWorkerReady(2500);
  if (reg && 'pushManager' in reg) {
    try {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        });
      }
    } catch {
      // ignore
    }
  }
}

export async function syncExistingPushSubscription(): Promise<void> {
  if (getBrowserNotificationStatus() !== 'granted') return;
  if (getStoredNotifChoice() === 'denied') return;
  const reg = await waitForServiceWorkerReady(4500);
  if (!reg) return;
  try {
    await registerPushSubscriptionWithServer(reg, false);
  } catch {
    // Silent background sync
  }
}

export async function showLocalPostNotification(post: {
  id: string;
  title: string;
  body?: string;
  isPoll?: boolean;
}): Promise<void> {
  if (getBrowserNotificationStatus() !== 'granted') return;
  if (getStoredNotifChoice() === 'denied') return;

  const title = post.isPoll ? `📊 New Poll: ${post.title}` : `📢 GB STUDY: ${post.title}`;
  const body =
    post.body?.trim() ||
    (post.isPoll ? 'Tap karke apna vote zaroor dein!' : 'Naya update aaya hai — abhi open karke padhein!');
  const tag = `gb-post-${post.id}`;

  const reg = await waitForServiceWorkerReady(2000);
  if (reg) {
    try {
      await reg.showNotification(title.slice(0, 140), {
        body: body.slice(0, 240),
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        data: { url: '/?tab=posts' },
      });
      return;
    } catch {
      // fallback below
    }
  }

  try {
    new Notification(title.slice(0, 140), {
      body: body.slice(0, 240),
      icon: '/pwa-192x192.png',
      tag,
    });
  } catch {
    // ignore in browsers that require SW showNotification
  }
}
