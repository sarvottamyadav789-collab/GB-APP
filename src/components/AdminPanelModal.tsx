import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  CheckCircle2,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  Save,
  Send,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  bustServerCache,
  db,
  handleFirestoreError,
  isAuthorizedAdminUser,
  migrateLegacyDataIfNeeded,
  OperationType,
  signInAdminWithGoogle,
  signOutAdmin,
  testConnection,
} from '../firebase';
import {
  AppConfig,
  CarouselBannerItem,
  PlatformItem,
  PostItem,
  PrivateCommentItem,
} from '../types';
import { compressImageFile } from '../utils/imageCompress';

type AdminTab = 'platforms' | 'banners' | 'posts' | 'control';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  customPlatforms: PlatformItem[];
  carouselBanners: CarouselBannerItem[];
  cloudPosts: PostItem[];
  appConfig: AppConfig;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  authReady,
  customPlatforms,
  carouselBanners,
  cloudPosts,
  appConfig,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('platforms');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Platform form state
  const [platName, setPlatName] = useState('');
  const [platSubtitle, setPlatSubtitle] = useState('');
  const [platUrl, setPlatUrl] = useState('');
  const [platOrderInput, setPlatOrderInput] = useState('');
  const [platIconUrlInput, setPlatIconUrlInput] = useState('');
  const [platIconPhotoData, setPlatIconPhotoData] = useState('');
  const [platIconMode, setPlatIconMode] = useState<'both' | 'photo' | 'url'>('both');
  const [platSaving, setPlatSaving] = useState(false);

  // Edit existing platform state (URL, Icon, Name, Subtitle, Position # — NO delete)
  const [editingPlatformId, setEditingPlatformId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editOrderInput, setEditOrderInput] = useState('');
  const [editIconCurrent, setEditIconCurrent] = useState('');
  const [editIconUrlInput, setEditIconUrlInput] = useState('');
  const [editIconPhotoData, setEditIconPhotoData] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  // 16:9 Banner form state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerLinkUrl, setBannerLinkUrl] = useState('https://t.me/GBFreestudy');
  const [bannerImageUrlInput, setBannerImageUrlInput] = useState('');
  const [bannerPhotoData, setBannerPhotoData] = useState('');
  const [bannerSaving, setBannerSaving] = useState(false);

  // Post / Poll form state
  const [isPollMode, setIsPollMode] = useState(true);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Haa', 'Naa']);
  const [postSaving, setPostSaving] = useState(false);
  const [sendPushOnPost, setSendPushOnPost] = useState(true);
  const [pushSubscriberCount, setPushSubscriberCount] = useState<number | null>(null);

  // Private Comments inbox (Admin only)
  const [privateComments, setPrivateComments] = useState<PrivateCommentItem[]>([]);

  // Global App Control form
  const [cfgTelegramTitle, setCfgTelegramTitle] = useState(appConfig.telegramTitle);
  const [cfgTelegramDesc, setCfgTelegramDesc] = useState(appConfig.telegramDescription);
  const [cfgTelegramUrl, setCfgTelegramUrl] = useState(appConfig.telegramUrl);
  const [cfgTelegramEnabled, setCfgTelegramEnabled] = useState(appConfig.telegramPopupEnabled);
  const [cfgPinnedText, setCfgPinnedText] = useState(appConfig.pinnedText);
  const [cfgPinnedUrl, setCfgPinnedUrl] = useState(appConfig.pinnedUrl);
  const [cfgHubBadge, setCfgHubBadge] = useState(appConfig.hubBadgeText);
  const [cfgSaving, setCfgSaving] = useState(false);

  useEffect(() => {
    setCfgTelegramTitle(appConfig.telegramTitle);
    setCfgTelegramDesc(appConfig.telegramDescription);
    setCfgTelegramUrl(appConfig.telegramUrl);
    setCfgTelegramEnabled(appConfig.telegramPopupEnabled);
    setCfgPinnedText(appConfig.pinnedText);
    setCfgPinnedUrl(appConfig.pinnedUrl);
    setCfgHubBadge(appConfig.hubBadgeText);
  }, [appConfig]);

  const isAuthorizedAdmin = isAuthorizedAdminUser(firebaseUser);

  // Listen to private comments ONLY when verified admin opens Admin Panel
  useEffect(() => {
    if (!isOpen || !authReady || !isAuthorizedAdmin) return;
    void testConnection();
    if (firebaseUser?.uid) {
      void migrateLegacyDataIfNeeded(firebaseUser.uid);
    }
    const path = 'private_comments';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PrivateCommentItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            postId: String(data.postId || ''),
            postTitle: data.postTitle ? String(data.postTitle) : undefined,
            authorName: String(data.authorName || 'Student'),
            text: String(data.text || ''),
            timeLabel: String(data.timeLabel || ''),
          };
        });
        setPrivateComments(list);
      },
      (err) => {
        console.error('Private comments listener error:', err);
      }
    );
    return unsub;
  }, [isOpen, authReady, isAuthorizedAdmin]);

  // Fetch subscribed phone count when verified Admin opens Posts tab
  useEffect(() => {
    if (!isOpen || !isAuthorizedAdmin || !firebaseUser || activeTab !== 'posts') return;
    let cancelled = false;
    void (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/push/stats', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as { subscriberCount?: number };
        if (!cancelled && typeof data.subscriberCount === 'number') {
          setPushSubscriberCount(data.subscriberCount);
        }
      } catch {
        // ignore stats fetch errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthorizedAdmin, firebaseUser, activeTab]);

  if (!isOpen) return null;

  const flashStatus = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePlatformPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file, 'icon');
      setPlatIconPhotoData(dataUrl);
      flashStatus('ok', `Icon photo ready (${sizeKb} KB)`);
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Photo upload failed');
    }
  };

  const handleBannerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file, 'banner16x9');
      setBannerPhotoData(dataUrl);
      flashStatus('ok', `16:9 Banner ready (${sizeKb} KB)`);
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Banner upload failed');
    }
  };

  const effectivePlatformIcon =
    platIconMode === 'photo'
      ? platIconPhotoData
      : platIconMode === 'url'
        ? platIconUrlInput.trim()
        : platIconPhotoData || platIconUrlInput.trim();

  const handleAddPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAuthorizedAdmin) return;

    const cleanName = platName.trim().slice(0, 80);
    const cleanUrl = platUrl.trim().slice(0, 500);
    const cleanSubtitle = platSubtitle.trim().slice(0, 100);
    const cleanIcon = effectivePlatformIcon.trim();

    if (!cleanName) {
      flashStatus('err', 'Platform name daalein');
      return;
    }
    if (cleanUrl && !/^https?:\/\/.+/i.test(cleanUrl)) {
      flashStatus('err', 'Valid URL daalein (https://...) ya khali chhodein Upcoming ke liye');
      return;
    }
    if (!cleanIcon) {
      flashStatus('err', 'Platform icon photo upload karein ya icon URL daalein');
      return;
    }
    if (cleanIcon.length > 195000) {
      flashStatus('err', 'Icon photo size bahut badi hai, chhoti photo chunein');
      return;
    }

    const parsedOrder = platOrderInput.trim() ? parseInt(platOrderInput.trim(), 10) : NaN;
    const requestedOrder =
      Number.isInteger(parsedOrder) && parsedOrder >= 1 && parsedOrder <= 9999
        ? parsedOrder
        : customPlatforms.length + 1;

    setPlatSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: cleanName,
        url: cleanUrl,
        iconUrl: cleanIcon,
        openMode: 'in_app',
        order: requestedOrder,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      };
      if (cleanSubtitle) {
        payload.subtitle = cleanSubtitle;
      }
      await addDoc(collection(db, 'custom_platforms'), payload);

      // Shift existing platforms at or after requestedOrder so the chosen slot number stays exact
      const shiftedUpdates: Promise<void>[] = [];
      customPlatforms.forEach((existingPlat, idx) => {
        const currentPos = existingPlat.order ?? idx + 1;
        if (currentPos >= requestedOrder) {
          shiftedUpdates.push(
            updateDoc(doc(db, 'custom_platforms', existingPlat.id), {
              order: Math.min(9999, currentPos + 1),
              updatedAt: serverTimestamp(),
            })
          );
        }
      });
      if (shiftedUpdates.length > 0) {
        await Promise.all(shiftedUpdates);
      }

      await bustServerCache('hub');
      setPlatName('');
      setPlatSubtitle('');
      setPlatUrl('');
      setPlatOrderInput('');
      setPlatIconUrlInput('');
      setPlatIconPhotoData('');
      flashStatus(
        'ok',
        cleanUrl
          ? `"${cleanName}" #${requestedOrder} par permanently add ho gaya!`
          : `"${cleanName}" Upcoming tab me #${requestedOrder} par add ho gaya!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'custom_platforms');
    } finally {
      setPlatSaving(false);
    }
  };

  const startEditingPlatform = (p: PlatformItem, displayIndex: number) => {
    setEditingPlatformId(p.id);
    setEditName(p.name);
    setEditSubtitle(p.subtitle || '');
    setEditUrl(p.url || '');
    setEditOrderInput(String(p.order ?? displayIndex + 1));
    setEditIconCurrent(p.iconUrl || '');
    setEditIconUrlInput(p.iconUrl && /^https?:\/\//i.test(p.iconUrl) ? p.iconUrl : '');
    setEditIconPhotoData('');
  };

  const handleEditPlatformPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file, 'icon');
      setEditIconPhotoData(dataUrl);
      flashStatus('ok', `New icon photo ready (${sizeKb} KB)`);
    } catch (err) {
      flashStatus('err', err instanceof Error ? err.message : 'Photo upload failed');
    }
  };

  const effectiveEditIcon =
    editIconPhotoData || editIconUrlInput.trim() || editIconCurrent;

  const handleSavePlatformEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAuthorizedAdmin || !editingPlatformId) return;

    const cleanName = editName.trim().slice(0, 80);
    const cleanUrl = editUrl.trim().slice(0, 500);
    const cleanSubtitle = editSubtitle.trim().slice(0, 100);
    const cleanIcon = effectiveEditIcon.trim();
    const parsedOrder = parseInt(editOrderInput.trim(), 10);

    if (!cleanName) {
      flashStatus('err', 'Platform name khali nahi ho sakta');
      return;
    }
    if (cleanUrl && !/^https?:\/\/.+/i.test(cleanUrl)) {
      flashStatus('err', 'Valid URL daalein (https://...) ya khali chhodein Upcoming ke liye');
      return;
    }
    if (!cleanIcon) {
      flashStatus('err', 'Platform icon zaroori hai');
      return;
    }
    if (cleanIcon.length > 195000) {
      flashStatus('err', 'Icon photo size bahut badi hai, chhoti photo chunein');
      return;
    }
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 9999) {
      flashStatus('err', 'Valid position number daalein (1 se 9999)');
      return;
    }

    setEditSaving(true);
    try {
      // Re-index list cleanly so the edited platform lands at the exact requested number
      const remaining = customPlatforms.filter((item) => item.id !== editingPlatformId);
      const insertIdx = Math.max(0, Math.min(remaining.length, parsedOrder - 1));
      const targetPlatform = customPlatforms.find((item) => item.id === editingPlatformId);
      const reordered = targetPlatform
        ? [...remaining.slice(0, insertIdx), targetPlatform, ...remaining.slice(insertIdx)]
        : customPlatforms;

      const finalOrder = insertIdx + 1;
      const updatePayload: Record<string, unknown> = {
        name: cleanName,
        url: cleanUrl,
        iconUrl: cleanIcon,
        openMode: 'in_app',
        order: finalOrder,
        subtitle: cleanSubtitle ? cleanSubtitle : deleteField(),
        updatedAt: serverTimestamp(),
      };

      const writes: Promise<void>[] = [
        updateDoc(doc(db, 'custom_platforms', editingPlatformId), updatePayload),
      ];

      reordered.forEach((item, idx) => {
        if (item.id === editingPlatformId) return;
        const desiredOrder = idx + 1;
        if (item.order !== desiredOrder) {
          writes.push(
            updateDoc(doc(db, 'custom_platforms', item.id), {
              order: desiredOrder,
              updatedAt: serverTimestamp(),
            })
          );
        }
      });

      await Promise.all(writes);
      await bustServerCache('hub');
      setEditingPlatformId(null);
      flashStatus(
        'ok',
        cleanUrl
          ? `"${cleanName}" live updated (#${finalOrder}) & synced!`
          : `"${cleanName}" Upcoming tab me move ho gaya (#${finalOrder})!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `custom_platforms/${editingPlatformId}`);
    } finally {
      setEditSaving(false);
    }
  };

  const handleMovePlatform = async (index: number, direction: -1 | 1) => {
    if (!isAuthorizedAdmin || reorderingId) return;
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= customPlatforms.length) return;

    const moving = customPlatforms[index];
    setReorderingId(moving.id);
    try {
      const nextList = [...customPlatforms];
      const [picked] = nextList.splice(index, 1);
      nextList.splice(swapIndex, 0, picked);

      const writes: Promise<void>[] = [];
      nextList.forEach((item, idx) => {
        const desiredOrder = idx + 1;
        if (item.order !== desiredOrder) {
          writes.push(
            updateDoc(doc(db, 'custom_platforms', item.id), {
              order: desiredOrder,
              updatedAt: serverTimestamp(),
            })
          );
        }
      });

      if (writes.length > 0) {
        await Promise.all(writes);
        await bustServerCache('hub');
      }
      flashStatus('ok', `"${moving.name}" ab #${swapIndex + 1} par hai`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `custom_platforms/${moving.id}`);
    } finally {
      setReorderingId(null);
    }
  };

  const effectiveBannerImage = bannerPhotoData || bannerImageUrlInput.trim();

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAuthorizedAdmin) return;

    const cleanImg = effectiveBannerImage.trim();
    const cleanTitle = bannerTitle.trim().slice(0, 100);
    const cleanLink = bannerLinkUrl.trim().slice(0, 500);

    if (!cleanImg) {
      flashStatus('err', '16:9 Banner photo upload karein ya image URL daalein');
      return;
    }
    if (cleanImg.length > 340000) {
      flashStatus('err', 'Banner image size too large');
      return;
    }

    setBannerSaving(true);
    try {
      const payload: Record<string, unknown> = {
        imageUrl: cleanImg,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      };
      if (cleanTitle) payload.title = cleanTitle;
      if (cleanLink) payload.linkUrl = cleanLink;
      await addDoc(collection(db, 'carousel_banners'), payload);
      await bustServerCache('hub');
      setBannerTitle('');
      setBannerImageUrlInput('');
      setBannerPhotoData('');
      flashStatus('ok', '16:9 Carousel banner added & live for all users!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'carousel_banners');
    } finally {
      setBannerSaving(false);
    }
  };

  const handleDeleteBanner = async (bannerId: string) => {
    try {
      await deleteDoc(doc(db, 'carousel_banners', bannerId));
      await bustServerCache('hub');
      flashStatus('ok', '16:9 Banner deleted for all users');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `carousel_banners/${bannerId}`);
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAuthorizedAdmin) return;

    const cleanTitle = postTitle.trim().slice(0, 300);
    const cleanBody = postBody.trim().slice(0, 2000);
    if (!cleanTitle) {
      flashStatus('err', 'Post ya Poll ka title daalein');
      return;
    }

    const cleanOptions = isPollMode
      ? pollOptions
          .map((o) => o.trim())
          .filter(Boolean)
          .slice(0, 6)
          .map((label, idx) => ({ id: `opt_${idx + 1}`, label }))
      : [];

    if (isPollMode && cleanOptions.length < 2) {
      flashStatus('err', 'Poll ke liye kam se kam 2 options daalein');
      return;
    }

    const optionVotes: Record<string, number> = {};
    cleanOptions.forEach((o) => {
      optionVotes[o.id] = 0;
    });

    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const dateLabel = now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    setPostSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: cleanTitle,
        isPoll: isPollMode,
        options: cleanOptions,
        optionVotes,
        totalVotes: 0,
        reactionCounts: {
          '❤️': 0,
          '🔥': 0,
          '👏': 0,
          '😢': 0,
          '😮': 0,
          '😁': 0,
        },
        dateLabel,
        timeLabel,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
      };
      if (cleanBody) payload.body = cleanBody;

      const docRef = await addDoc(collection(db, 'posts'), payload);
      await bustServerCache('posts');

      let notifSummary = '';
      if (sendPushOnPost) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const pushResp = await fetch('/api/push/broadcast', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              postId: docRef.id,
              title: cleanTitle,
              body: cleanBody,
              isPoll: isPollMode,
            }),
          });
          if (pushResp.ok) {
            const pushData = (await pushResp.json()) as { sent?: number; total?: number };
            if (typeof pushData.total === 'number') {
              setPushSubscriberCount(pushData.total);
            }
            notifSummary =
              typeof pushData.sent === 'number' && pushData.sent > 0
                ? ` · 🔔 ${pushData.sent} phone(s) notified!`
                : ' · 🔔 Push alert active';
          }
        } catch {
          // Post is already live even if push network hiccups
        }
      }

      setPostTitle('');
      setPostBody('');
      setPollOptions(['Haa', 'Naa']);
      flashStatus(
        'ok',
        `${isPollMode ? 'Poll published live!' : 'Post published live!'}${notifSummary}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    } finally {
      setPostSaving(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
      await bustServerCache('posts');
      flashStatus('ok', 'Post deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteDoc(doc(db, 'private_comments', commentId));
      flashStatus('ok', 'Private comment removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `private_comments/${commentId}`);
    }
  };

  const handleSaveAppConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthorizedAdmin) return;
    setCfgSaving(true);
    try {
      await setDoc(doc(db, 'app_config', 'main'), {
        telegramTitle: cfgTelegramTitle.trim().slice(0, 80) || 'Join @GBFreestudy',
        telegramDescription:
          cfgTelegramDesc.trim().slice(0, 240) ||
          'Get instant batch updates, new platform releases, and direct announcements on Telegram.',
        telegramUrl: cfgTelegramUrl.trim().slice(0, 300) || 'https://t.me/GBFreestudy',
        telegramPopupEnabled: cfgTelegramEnabled,
        pinnedText: cfgPinnedText.trim().slice(0, 120) || 'THANKS FOR 1K ❤️🥰✨',
        pinnedUrl: cfgPinnedUrl.trim().slice(0, 300) || 'https://t.me/GBFreestudy',
        hubBadgeText: cfgHubBadge.trim().slice(0, 60) || 'ULTRA PLATFORM HUB',
        updatedAt: serverTimestamp(),
      });
      await bustServerCache('hub');
      flashStatus('ok', 'App control settings saved & synced to all users!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'app_config/main');
    } finally {
      setCfgSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="GB STUDY Admin Panel"
    >
      <div className="flex h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-[28px] border border-white/12 bg-[#0b111e] text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top Admin Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0e1526] px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 to-indigo-500 text-[#050814]">
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-extrabold text-white">
                GB STUDY Admin Panel
              </h2>
              <p className="truncate text-[11px] text-cyan-300">
                {isAuthorizedAdmin ? 'Verified Admin Access' : 'Full App Control Center'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {firebaseUser && (
              <button
                type="button"
                onClick={signOutAdmin}
                title="Sign out Admin"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status Toast Inside Admin */}
        {statusMsg && (
          <div
            className={`mx-4 mt-3 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/15 text-rose-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Auth Gate OR Full Admin Workspace */}
        {!isAuthorizedAdmin ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/30 bg-[#132238] text-[#38bdf8]">
              <Lock className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-white">
              Admin Verification Required
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Admin Panel open karne ke liye apne authorized Google account se sign in karein.
            </p>

            {firebaseUser && !isAuthorizedAdmin && (
              <div className="mt-4 w-full rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                Ye account Admin nahi hai. Kripya authorized Admin account se login karein.
              </div>
            )}

            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleSignIn}
              className="mt-6 flex h-12 w-full max-w-xs items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8] text-sm font-bold text-[#050814] shadow-lg transition-transform active:scale-[0.98] disabled:opacity-75 cursor-pointer"
            >
              {authLoading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#050814] border-t-transparent" />
              ) : (
                <span>Sign in with Google (Admin)</span>
              )}
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#0d1424] p-2">
              {[
                { id: 'platforms' as const, label: 'Platforms', icon: Layers },
                { id: 'banners' as const, label: '16:9 Slide', icon: ImageIcon },
                { id: 'posts' as const, label: 'Posts/Poll', icon: BarChart3 },
                { id: 'control' as const, label: 'Control', icon: SlidersHorizontal },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex flex-col items-center justify-center rounded-xl py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#172640] text-[#38bdf8]'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="mt-1">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* TAB 1: PERMANENT PLATFORMS */}
              {activeTab === 'platforms' && (
                <>
                  <form
                    onSubmit={handleAddPlatform}
                    className="space-y-3.5 rounded-2xl border border-white/10 bg-[#11192b] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-white">
                        Add New Platform
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                        <Lock className="h-3 w-3" />
                        Permanent (No Delete)
                      </span>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Platform Name *
                      </label>
                      <input
                        type="text"
                        value={platName}
                        onChange={(e) => setPlatName(e.target.value)}
                        placeholder="e.g. Khan Global Studies"
                        className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-300">
                          Subtitle / Tag (Optional)
                        </label>
                        <input
                          type="text"
                          value={platSubtitle}
                          onChange={(e) => setPlatSubtitle(e.target.value)}
                          placeholder="e.g. UPSC, BPSC & Live"
                          className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-300">
                          Position #
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={platOrderInput}
                          onChange={(e) => setPlatOrderInput(e.target.value)}
                          placeholder={String(customPlatforms.length + 1)}
                          className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Platform URL <span className="text-amber-300/90">(Khali = Upcoming)</span>
                      </label>
                      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 focus-within:border-cyan-400">
                        <Link2 className="h-4 w-4 shrink-0 text-cyan-400" />
                        <input
                          type="text"
                          inputMode="url"
                          value={platUrl}
                          onChange={(e) => setPlatUrl(e.target.value)}
                          placeholder="https://example.com (Khali chhodein = Upcoming)"
                          className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                        />
                      </div>
                      <p className="mt-1 text-[10.5px] text-slate-400">
                        {platUrl.trim()
                          ? 'URL set hai — ye platform Platforms tab me live dikhega.'
                          : 'URL khali hai — ye platform Upcoming tab me dikhega (baad me URL daalkar live kar sakte hain).'}
                      </p>
                    </div>

                    {/* Icon Upload via Photo OR URL OR Both */}
                    <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0a0f1c] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">
                          Platform Icon (Photo / URL) *
                        </span>
                        <div className="flex gap-1 rounded-lg bg-white/[0.05] p-0.5 text-[10px]">
                          {(['both', 'photo', 'url'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPlatIconMode(m)}
                              className={`rounded-md px-2 py-1 font-semibold uppercase cursor-pointer ${
                                platIconMode === m
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : 'text-slate-400'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(platIconMode === 'both' || platIconMode === 'photo') && (
                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/35 bg-[#0f172a] px-3 py-3 text-xs font-semibold text-cyan-300 hover:bg-[#142038]">
                          <Upload className="h-4 w-4" />
                          <span>
                            {platIconPhotoData ? 'Change Icon Photo' : 'Upload Icon Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePlatformPhotoUpload}
                            className="hidden"
                          />
                        </label>
                      )}

                      {(platIconMode === 'both' || platIconMode === 'url') && (
                        <input
                          type="url"
                          value={platIconUrlInput}
                          onChange={(e) => setPlatIconUrlInput(e.target.value)}
                          placeholder="Paste Icon Image URL (https://...)"
                          className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      )}

                      {effectivePlatformIcon && (
                        <div className="flex items-center gap-3 pt-1">
                          <img
                            src={effectivePlatformIcon}
                            alt="Icon preview"
                            className="h-12 w-12 rounded-xl border border-white/15 object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <span className="text-[11px] text-emerald-300">
                            Icon Preview Ready
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Hidden URL In-App Mode Notice */}
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-3 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                        <span className="text-[11px] font-semibold text-cyan-100">
                          Smart Hidden URL Active (Auto In-App / WebView compatibility)
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={platSaving}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#818cf8] text-sm font-bold text-[#050814] cursor-pointer disabled:opacity-70"
                    >
                      <Plus className="h-4 w-4" />
                      <span>
                        {platSaving ? 'Adding Permanently...' : 'Add Platform (Permanent)'}
                      </span>
                    </button>
                  </form>

                  {/* Permanent Custom Platforms List (Order & Edit Enabled, NEVER Deletable) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Permanent Added Platforms ({customPlatforms.length})
                      </h4>
                      <span className="text-[10px] font-semibold text-cyan-300">
                        Edit / Position # Allowed · No Delete
                      </span>
                    </div>
                    {customPlatforms.length === 0 ? (
                      <p className="rounded-2xl border border-white/[0.06] bg-[#11192b]/60 p-4 text-center text-xs text-slate-400">
                        Abhi koi custom platform add nahi hua hai.
                      </p>
                    ) : (
                      customPlatforms.map((p, idx) => {
                        const isEditing = editingPlatformId === p.id;
                        const displayNum = idx + 1;
                        return (
                          <div
                            key={p.id}
                            className="rounded-2xl border border-white/[0.08] bg-[#11192b] p-3"
                          >
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-500/10 text-xs font-extrabold tabular-nums text-cyan-300">
                                  #{displayNum}
                                </span>
                                <img
                                  src={p.iconUrl}
                                  alt={p.name}
                                  className="h-10 w-10 shrink-0 rounded-xl border border-white/10 object-cover"
                                  referrerPolicy="no-referrer"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <p className="truncate text-sm font-bold text-white">{p.name}</p>
                                    {!p.url?.trim() && (
                                      <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                                        Upcoming
                                      </span>
                                    )}
                                  </div>
                                  <p
                                    className={`truncate text-[11px] ${
                                      p.url?.trim() ? 'text-cyan-300' : 'text-amber-300/85'
                                    }`}
                                  >
                                    {p.url?.trim()
                                      ? `Hidden URL (In-App) · ${p.url}`
                                      : 'URL khali hai · Upcoming tab me dikh raha hai'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0 || reorderingId !== null}
                                  onClick={() => handleMovePlatform(idx, -1)}
                                  title="Move Up"
                                  aria-label={`Move ${p.name} up`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    idx === customPlatforms.length - 1 || reorderingId !== null
                                  }
                                  onClick={() => handleMovePlatform(idx, 1)}
                                  title="Move Down"
                                  aria-label={`Move ${p.name} down`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing
                                      ? setEditingPlatformId(null)
                                      : startEditingPlatform(p, idx)
                                  }
                                  title="Edit URL, Icon & Position"
                                  aria-label={`Edit ${p.name}`}
                                  className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition cursor-pointer ${
                                    isEditing
                                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                                      : 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                                  }`}
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>{isEditing ? 'Close' : 'Edit'}</span>
                                </button>
                              </div>
                            </div>

                            {/* Inline Edit Form (Position, Name, URL, Icon, Open Mode) */}
                            {isEditing && (
                              <form
                                onSubmit={handleSavePlatformEdit}
                                className="mt-3 space-y-3 border-t border-white/10 pt-3"
                              >
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="col-span-2">
                                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                                      Platform Name *
                                    </label>
                                    <input
                                      type="text"
                                      value={editName}
                                      onChange={(e) => setEditName(e.target.value)}
                                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                                      Position # *
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      max={9999}
                                      value={editOrderInput}
                                      onChange={(e) => setEditOrderInput(e.target.value)}
                                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                                    Subtitle / Tag (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={editSubtitle}
                                    onChange={(e) => setEditSubtitle(e.target.value)}
                                    placeholder="e.g. Live Classes & Notes"
                                    className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                                    Platform URL{' '}
                                    <span className="text-amber-300/90">(Khali = Upcoming)</span>
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="url"
                                    value={editUrl}
                                    onChange={(e) => setEditUrl(e.target.value)}
                                    placeholder="https://example.com (Khali = Upcoming)"
                                    className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                  />
                                </div>

                                {/* Change Icon (Upload Photo OR Paste URL, keeps existing icon safe) */}
                                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0a0f1c] p-2.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold text-slate-200">
                                      Change Platform Icon
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                                      <Lock className="h-2.5 w-2.5" />
                                      Permanent Safe
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2.5">
                                    {effectiveEditIcon && (
                                      <img
                                        src={effectiveEditIcon}
                                        alt="Preview"
                                        className="h-11 w-11 shrink-0 rounded-xl border border-white/15 object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                    )}
                                    <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-cyan-500/35 bg-[#0f172a] px-3 py-2.5 text-[11px] font-semibold text-cyan-300 hover:bg-[#142038]">
                                      <Upload className="h-3.5 w-3.5" />
                                      <span>
                                        {editIconPhotoData
                                          ? 'New Photo Selected'
                                          : 'Upload New Icon Photo'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleEditPlatformPhotoUpload}
                                        className="hidden"
                                      />
                                    </label>
                                  </div>
                                  <input
                                    type="url"
                                    value={editIconUrlInput}
                                    onChange={(e) => {
                                      setEditIconUrlInput(e.target.value);
                                      if (e.target.value.trim()) {
                                        setEditIconPhotoData('');
                                      }
                                    }}
                                    placeholder="Ya naya Icon URL paste karein (https://...)"
                                    className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                  />
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-3 py-2">
                                  <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                                  <span className="text-[11px] font-semibold text-cyan-100">
                                    Smart Hidden URL Active (Auto In-App / WebView mode)
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="submit"
                                    disabled={editSaving}
                                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#5eead4] via-[#38bdf8] to-[#818cf8] text-xs font-bold text-[#050814] cursor-pointer disabled:opacity-70"
                                  >
                                    <Save className="h-3.5 w-3.5" />
                                    <span>{editSaving ? 'Saving...' : 'Save Changes'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPlatformId(null)}
                                    className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.1] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {/* TAB 2: 16:9 CAROUSEL BANNERS (ADD & DELETE) */}
              {activeTab === 'banners' && (
                <>
                  <form
                    onSubmit={handleAddBanner}
                    className="space-y-3.5 rounded-2xl border border-white/10 bg-[#11192b] p-4"
                  >
                    <h3 className="font-display text-sm font-bold text-white">
                      Add 16:9 Carousel Screen
                    </h3>

                    {/* 16:9 Live Preview */}
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-dashed border-white/15 bg-[#070b14] flex items-center justify-center">
                      {effectiveBannerImage ? (
                        <img
                          src={effectiveBannerImage}
                          alt="16:9 Preview"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="text-center text-xs text-slate-500">
                          <ImageIcon className="mx-auto mb-1.5 h-6 w-6 text-slate-600" />
                          <span>16:9 Banner Preview</span>
                        </div>
                      )}
                    </div>

                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/35 bg-[#0f172a] px-3 py-3 text-xs font-semibold text-cyan-300 hover:bg-[#142038]">
                      <Upload className="h-4 w-4" />
                      <span>
                        {bannerPhotoData ? 'Change 16:9 Photo' : 'Upload 16:9 Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBannerPhotoUpload}
                        className="hidden"
                      />
                    </label>

                    <input
                      type="url"
                      value={bannerImageUrlInput}
                      onChange={(e) => setBannerImageUrlInput(e.target.value)}
                      placeholder="Ya 16:9 Image URL paste karein (https://...)"
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />

                    <input
                      type="text"
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="Banner Title (Optional)"
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />

                    <input
                      type="url"
                      value={bannerLinkUrl}
                      onChange={(e) => setBannerLinkUrl(e.target.value)}
                      placeholder="Tap Link URL (Optional, e.g. https://t.me/GBFreestudy)"
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={bannerSaving}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#818cf8] text-sm font-bold text-[#050814] cursor-pointer disabled:opacity-70"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{bannerSaving ? 'Publishing...' : 'Publish 16:9 Banner'}</span>
                    </button>
                  </form>

                  {/* Active 16:9 Banners List with Delete */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Active 16:9 Carousel Banners ({carouselBanners.length})
                    </h4>
                    {carouselBanners.length === 0 ? (
                      <p className="rounded-2xl border border-white/[0.06] bg-[#11192b]/60 p-4 text-center text-xs text-slate-400">
                        Abhi koi custom 16:9 banner nahi hai (Default banner dikh raha hai).
                      </p>
                    ) : (
                      carouselBanners.map((b) => (
                        <div
                          key={b.id}
                          className="overflow-hidden rounded-2xl border border-white/10 bg-[#11192b]"
                        >
                          <div className="aspect-video w-full overflow-hidden bg-black">
                            <img
                              src={b.imageUrl}
                              alt={b.title || 'Carousel banner'}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white">
                                {b.title || '16:9 Banner'}
                              </p>
                              {b.linkUrl && (
                                <p className="truncate text-[10px] text-cyan-300">{b.linkUrl}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteBanner(b.id)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* TAB 3: POSTS, POLLS & REAL REACTIONS */}
              {activeTab === 'posts' && (
                <>
                  <form
                    onSubmit={handlePublishPost}
                    className="space-y-3.5 rounded-2xl border border-white/10 bg-[#11192b] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-white">
                        Publish Post / Poll
                      </h3>
                      <div className="flex rounded-xl bg-[#070b14] p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setIsPollMode(true)}
                          className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                            isPollMode ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                          }`}
                        >
                          Poll
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsPollMode(false)}
                          className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                            !isPollMode ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                          }`}
                        >
                          Post
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder={
                        isPollMode ? 'Poll Question (e.g. Kal konsa batch add kru?)' : 'Post Title'
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />

                    <textarea
                      rows={2}
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      placeholder="Optional description / announcement message..."
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />

                    {isPollMode && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">
                            Poll Options (2–6)
                          </span>
                          {pollOptions.length < 6 && (
                            <button
                              type="button"
                              onClick={() => setPollOptions((prev) => [...prev, ''])}
                              className="text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                            >
                              + Add Option
                            </button>
                          )}
                        </div>
                        {pollOptions.map((opt, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) =>
                                setPollOptions((prev) =>
                                  prev.map((v, i) => (i === idx ? e.target.value : v))
                                )
                              }
                              placeholder={`Option ${idx + 1}`}
                              className="flex-1 rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                            {pollOptions.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Phone Push Notification Broadcast Toggle */}
                    <button
                      type="button"
                      onClick={() => setSendPushOnPost((prev) => !prev)}
                      className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/[0.09] bg-[#080d19] px-3 py-2.5 text-left transition-colors hover:border-cyan-400/35 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Bell
                          className={`h-4 w-4 shrink-0 ${
                            sendPushOnPost ? 'text-cyan-300' : 'text-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            Send Phone Notification
                          </p>
                          <p className="truncate text-[10.5px] text-slate-400">
                            {pushSubscriberCount !== null
                              ? `${pushSubscriberCount} subscribed device${pushSubscriberCount === 1 ? '' : 's'} par turant alert girega`
                              : 'Allowed students ke phone par instant alert girega'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-9.5 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          sendPushOnPost ? 'bg-cyan-400' : 'bg-white/15'
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded-full bg-[#050814] transition-transform ${
                            sendPushOnPost ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>

                    <button
                      type="submit"
                      disabled={postSaving}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#818cf8] text-sm font-bold text-[#050814] cursor-pointer disabled:opacity-70"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {postSaving
                          ? 'Publishing & Notifying...'
                          : isPollMode
                            ? 'Publish Poll & Notify'
                            : 'Publish Post & Notify'}
                      </span>
                    </button>
                  </form>

                  {/* Live Cloud Posts & Real Reactions Stats */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Live Cloud Posts &amp; Real Reactions ({cloudPosts.length})
                    </h4>
                    {cloudPosts.length === 0 ? (
                      <p className="rounded-2xl border border-white/[0.06] bg-[#11192b]/60 p-4 text-center text-xs text-slate-400">
                        Upar se apna pehla live Post ya Poll publish karein.
                      </p>
                    ) : (
                      cloudPosts.map((p) => {
                        const totalReacts = p.reactions.reduce((a, r) => a + r.count, 0);
                        return (
                          <div
                            key={p.id}
                            className="space-y-2 rounded-2xl border border-white/10 bg-[#11192b] p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-semibold text-cyan-300">
                                  {p.dateGroup} · {p.time}
                                </span>
                                <p className="mt-0.5 text-sm font-bold text-white">{p.title}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeletePost(p.id)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 cursor-pointer"
                                aria-label="Delete post"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {p.options && p.options.length > 0 && (
                              <div className="space-y-1 text-[11px] text-slate-300">
                                {p.options.map((o) => (
                                  <div key={o.id} className="flex justify-between rounded-lg bg-[#080d18] px-2.5 py-1.5">
                                    <span>{o.label}</span>
                                    <span className="font-bold tabular-nums text-cyan-300">
                                      {o.votes} votes
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-300">
                              {p.isPoll && (
                                <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 tabular-nums">
                                  Total: {p.totalVotes ?? 0} votes
                                </span>
                              )}
                              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 tabular-nums">
                                Reactions: {totalReacts}
                              </span>
                              {p.reactions
                                .filter((r) => r.count > 0)
                                .map((r) => (
                                  <span key={r.emoji} className="text-xs">
                                    {r.emoji} {r.count}
                                  </span>
                                ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Private Comments Inbox */}
                  <div className="space-y-2.5">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                      <MessageSquare className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Private Comments Inbox ({privateComments.length})</span>
                    </h4>
                    {privateComments.length === 0 ? (
                      <p className="rounded-2xl border border-white/[0.06] bg-[#11192b]/60 p-4 text-center text-xs text-slate-400">
                        Koi private comment abhi nahi aaya hai.
                      </p>
                    ) : (
                      privateComments.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl border border-white/10 bg-[#11192b] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-cyan-300">
                              {c.authorName} · {c.timeLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-rose-400 hover:text-rose-300 cursor-pointer"
                              aria-label="Delete private comment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {c.postTitle && (
                            <p className="mt-0.5 truncate text-[10px] text-slate-400">
                              On: {c.postTitle}
                            </p>
                          )}
                          <p className="mt-1.5 text-xs text-slate-200">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* TAB 4: FULL APP CONTROL */}
              {activeTab === 'control' && (
                <form
                  onSubmit={handleSaveAppConfig}
                  className="space-y-3.5 rounded-2xl border border-white/10 bg-[#11192b] p-4"
                >
                  <div className="flex items-center gap-2">
                    <Settings className="h-4 w-4 text-cyan-400" />
                    <h3 className="font-display text-sm font-bold text-white">
                      Global App Control Settings
                    </h3>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#070b14] px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-200">
                      Show Telegram Popup on Launch
                    </span>
                    <button
                      type="button"
                      onClick={() => setCfgTelegramEnabled((v) => !v)}
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors cursor-pointer ${
                        cfgTelegramEnabled ? 'bg-cyan-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                          cfgTelegramEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Telegram Popup Title
                    </label>
                    <input
                      type="text"
                      value={cfgTelegramTitle}
                      onChange={(e) => setCfgTelegramTitle(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Telegram Popup Description
                    </label>
                    <textarea
                      rows={2}
                      value={cfgTelegramDesc}
                      onChange={(e) => setCfgTelegramDesc(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Telegram Channel URL
                    </label>
                    <input
                      type="url"
                      value={cfgTelegramUrl}
                      onChange={(e) => setCfgTelegramUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Pinned Posts Banner Text
                    </label>
                    <input
                      type="text"
                      value={cfgPinnedText}
                      onChange={(e) => setCfgPinnedText(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Pinned Banner Link URL
                    </label>
                    <input
                      type="url"
                      value={cfgPinnedUrl}
                      onChange={(e) => setCfgPinnedUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Hub Pill Badge Text
                    </label>
                    <input
                      type="text"
                      value={cfgHubBadge}
                      onChange={(e) => setCfgHubBadge(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={cfgSaving}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#818cf8] text-sm font-bold text-[#050814] cursor-pointer disabled:opacity-70"
                  >
                    <span>{cfgSaving ? 'Saving Settings...' : 'Save Global Settings'}</span>
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
