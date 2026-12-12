import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CornerUpLeft,
  GraduationCap,
  LogOut,
  MessageCircle,
  Pencil,
  Send,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ChatMessageItem, StudentChatProfile } from '../types';
import { AppThemeId, playTapSound, THEME_PRESETS, triggerHaptic } from '../utils/userPrefs';

interface StudentChatProps {
  defaultStudentName: string;
  isCurrentUserAdmin: boolean;
  theme: AppThemeId;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  onShowToast: (msg: string, durationMs?: number) => void;
}

const STORAGE_CHAT_PROFILE_KEY = 'gb_study_chat_profile_v1';
const MAX_MESSAGE_LENGTH = 500;
const SEND_COOLDOWN_MS = 1200;
const QUICK_EMOJIS = ['🔥', '👍', '❤️', '🙏', '😂', '🎯', '📚'];

const PRESET_CLASSES = [
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'JEE',
  'NEET',
  'SSC',
  'UPSC / BPSC',
  'Railway',
  'College',
];

interface AvatarPreset {
  id: string;
  emoji: string;
  label: string;
  gradient: string;
}

const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'avatar:scholar', emoji: '🎓', label: 'Scholar', gradient: 'from-cyan-400 to-blue-600' },
  { id: 'avatar:astronaut', emoji: '🧑‍🚀', label: 'Space', gradient: 'from-indigo-400 to-violet-600' },
  { id: 'avatar:doctor', emoji: '🩺', label: 'NEET', gradient: 'from-emerald-400 to-teal-600' },
  { id: 'avatar:coder', emoji: '💻', label: 'Tech', gradient: 'from-sky-400 to-indigo-600' },
  { id: 'avatar:rocket', emoji: '🚀', label: 'Topper', gradient: 'from-amber-400 to-orange-600' },
  { id: 'avatar:crown', emoji: '👑', label: 'King', gradient: 'from-yellow-400 to-amber-600' },
  { id: 'avatar:atom', emoji: '⚛️', label: 'Science', gradient: 'from-teal-400 to-cyan-600' },
  { id: 'avatar:trophy', emoji: '🏆', label: 'Winner', gradient: 'from-amber-300 to-rose-500' },
  { id: 'avatar:owl', emoji: '🦉', label: 'Night Owl', gradient: 'from-purple-400 to-fuchsia-600' },
  { id: 'avatar:tiger', emoji: '🐯', label: 'Focus', gradient: 'from-orange-400 to-red-600' },
  { id: 'avatar:book', emoji: '📚', label: 'Reader', gradient: 'from-blue-400 to-cyan-600' },
  { id: 'avatar:bolt', emoji: '⚡', label: 'Fast', gradient: 'from-pink-400 to-violet-600' },
];

const AVATAR_MAP = new Map<string, AvatarPreset>(AVATAR_PRESETS.map((a) => [a.id, a]));

const NAME_COLORS = [
  'text-cyan-300',
  'text-emerald-300',
  'text-amber-300',
  'text-violet-300',
  'text-sky-300',
  'text-rose-300',
  'text-teal-300',
  'text-fuchsia-300',
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function generateStudentId(): string {
  return `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadSavedChatProfile(): StudentChatProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_CHAT_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentChatProfile>;
    if (
      typeof parsed.id === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(parsed.id) &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length >= 1 &&
      typeof parsed.avatar === 'string' &&
      parsed.avatar.length >= 1 &&
      typeof parsed.age === 'number' &&
      Number.isInteger(parsed.age) &&
      parsed.age >= 8 &&
      parsed.age <= 60 &&
      typeof parsed.studentClass === 'string' &&
      parsed.studentClass.trim().length >= 1
    ) {
      return {
        id: parsed.id,
        name: parsed.name.trim().slice(0, 50),
        avatar: parsed.avatar,
        age: parsed.age,
        studentClass: parsed.studentClass.trim().slice(0, 30),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveChatProfile(profile: StudentChatProfile | null): void {
  try {
    if (profile) {
      localStorage.setItem(STORAGE_CHAT_PROFILE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(STORAGE_CHAT_PROFILE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function formatMessageTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateDivider(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfMsgDay) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

async function compressProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 38000) {
          resolve(canvas.toDataURL('image/jpeg', 0.52));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const ProfileAvatarBadge: React.FC<{
  avatar: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}> = React.memo(({ avatar, name, size = 'sm' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  const sizeClasses =
    size === 'lg'
      ? 'h-16 w-16 text-3xl'
      : size === 'md'
        ? 'h-9 w-9 text-base'
        : 'h-7.5 w-7.5 text-sm';

  const preset = AVATAR_MAP.get(avatar);
  if (preset) {
    return (
      <span
        className={`${sizeClasses} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${preset.gradient} shadow-[0_4px_12px_rgba(0,0,0,0.4)] select-none`}
      >
        <span className="leading-none">{preset.emoji}</span>
      </span>
    );
  }

  if ((avatar.startsWith('data:image/') || avatar.startsWith('https://')) && !imgFailed) {
    return (
      <img
        src={avatar}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClasses} shrink-0 rounded-full border border-white/20 bg-[#0e1526] object-cover`}
      />
    );
  }

  const initial = (name.trim().charAt(0) || 'S').toUpperCase();
  return (
    <span
      className={`${sizeClasses} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 font-display font-extrabold text-white`}
    >
      {initial}
    </span>
  );
});
ProfileAvatarBadge.displayName = 'ProfileAvatarBadge';

export const StudentChat: React.FC<StudentChatProps> = ({
  defaultStudentName,
  isCurrentUserAdmin,
  theme,
  hapticsEnabled,
  soundEnabled,
  onShowToast,
}) => {
  const palette = THEME_PRESETS[theme] ?? THEME_PRESETS.cyan;

  const [profile, setProfile] = useState<StudentChatProfile | null>(() => loadSavedChatProfile());
  const [showProfileForm, setShowProfileForm] = useState<boolean>(() => !loadSavedChatProfile());
  const [inspectStudent, setInspectStudent] = useState<ChatMessageItem | null>(null);

  // Registration / Edit Form State
  const [formName, setFormName] = useState(() => profile?.name || defaultStudentName || '');
  const [formAvatar, setFormAvatar] = useState(() => profile?.avatar || AVATAR_PRESETS[0].id);
  const [formAge, setFormAge] = useState(() => (profile?.age ? String(profile.age) : ''));
  const [formClass, setFormClass] = useState(() => profile?.studentClass || '');
  const [formError, setFormError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Live Chat State
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showJumpButton, setShowJumpButton] = useState(false);

  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const lastSentAtRef = useRef<number>(0);
  const prevMsgCountRef = useRef<number>(0);

  // Bounded Real-Time Firestore Listener (unsubscribes cleanly when leaving Chat tab)
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;

    void Promise.all([import('firebase/firestore'), import('../firebase')]).then(
      ([{ collection, limit, onSnapshot, orderBy, query }, fb]) => {
        if (cancelled) return;
        const chatQuery = query(
          collection(fb.db, 'chat_messages'),
          orderBy('createdAt', 'desc'),
          limit(60)
        );
        unsub = onSnapshot(
          chatQuery,
          (snap) => {
            const list: ChatMessageItem[] = snap.docs
              .map((docSnap) => {
                const d = docSnap.data();
                const ts = d.createdAt as { toMillis?: () => number } | null | undefined;
                const createdAtMs =
                  ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
                const senderId = String(d.senderId || d.senderUid || '');
                const senderAvatar = String(
                  d.senderAvatar || d.senderPhoto || AVATAR_PRESETS[hashString(senderId) % AVATAR_PRESETS.length].id
                );
                const senderAge =
                  typeof d.senderAge === 'number' && Number.isFinite(d.senderAge)
                    ? d.senderAge
                    : 0;
                const senderClass = String(d.senderClass || 'Student');
                return {
                  id: docSnap.id,
                  senderId,
                  senderName: String(d.senderName || 'Student'),
                  senderAvatar,
                  senderAge,
                  senderClass,
                  isAdmin: Boolean(d.isAdmin),
                  text: String(d.text || ''),
                  replyToId: typeof d.replyToId === 'string' ? d.replyToId : undefined,
                  replyToName: typeof d.replyToName === 'string' ? d.replyToName : undefined,
                  replyToText: typeof d.replyToText === 'string' ? d.replyToText : undefined,
                  createdAtMs,
                };
              })
              .reverse();
            setMessages(list);
            setLoading(false);
          },
          (err) => {
            setLoading(false);
            try {
              fb.handleFirestoreError(err, fb.OperationType.LIST, 'chat_messages');
            } catch {
              // Logged cleanly by handleFirestoreError
            }
          }
        );
      }
    );

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const distanceFromBottom =
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      setShowJumpButton(distanceFromBottom > 240);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToLatest = useCallback((smooth = true) => {
    bottomSentinelRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'end',
    });
  }, []);

  useEffect(() => {
    if (messages.length === 0 || showProfileForm) return;
    const isInitialLoad = prevMsgCountRef.current === 0;
    const hasNewMessage = messages.length > prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;

    if (isInitialLoad) {
      requestAnimationFrame(() => scrollToLatest(false));
      return;
    }

    if (hasNewMessage) {
      const distanceFromBottom =
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      const lastMsg = messages[messages.length - 1];
      const sentByMe = Boolean(profile && lastMsg?.senderId === profile.id);
      if (sentByMe || distanceFromBottom < 260) {
        requestAnimationFrame(() => scrollToLatest(true));
      }
    }
  }, [messages, profile, showProfileForm, scrollToLatest]);

  const openEditProfile = useCallback(() => {
    triggerHaptic(hapticsEnabled, 8);
    setFormName(profile?.name || defaultStudentName || '');
    setFormAvatar(profile?.avatar || AVATAR_PRESETS[0].id);
    setFormAge(profile?.age ? String(profile.age) : '');
    setFormClass(profile?.studentClass || '');
    setFormError('');
    setShowProfileForm(true);
  }, [profile, defaultStudentName, hapticsEnabled]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Sirf image photo select karein');
      return;
    }
    setUploadingPhoto(true);
    setFormError('');
    try {
      const compressed = await compressProfilePhoto(file);
      if (compressed.length > 39500) {
        setFormError('Photo thodi badi hai, koi aur photo ya icon choose karein');
      } else {
        setFormAvatar(compressed);
        triggerHaptic(hapticsEnabled, 8);
      }
    } catch {
      setFormError('Photo load nahi ho payi, koi preset icon choose karein');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim().slice(0, 50);
    const parsedAge = Number.parseInt(formAge.trim(), 10);
    const cleanClass = formClass.trim().slice(0, 30);

    if (!cleanName || cleanName.length < 2) {
      setFormError('Apna sahi naam likhein (kam se kam 2 akshar)');
      return;
    }
    if (!Number.isInteger(parsedAge) || parsedAge < 8 || parsedAge > 60) {
      setFormError('Apni sahi age daalein (8 se 60 ke beech)');
      return;
    }
    if (!cleanClass) {
      setFormError('Apna class ya exam choose ya type karein');
      return;
    }

    const nextProfile: StudentChatProfile = {
      id: profile?.id || generateStudentId(),
      name: cleanName,
      avatar: formAvatar || AVATAR_PRESETS[0].id,
      age: parsedAge,
      studentClass: cleanClass,
    };

    saveChatProfile(nextProfile);
    setProfile(nextProfile);
    setShowProfileForm(false);
    setFormError('');
    triggerHaptic(hapticsEnabled, 12);
    playTapSound(soundEnabled, 'chime');
    onShowToast(
      profile ? 'Chat profile update ho gayi!' : `Welcome ${cleanName}! Ab live chat karein`,
      2400
    );
    setTimeout(() => {
      scrollToLatest(false);
      inputRef.current?.focus();
    }, 120);
  };

  const handleResetProfile = () => {
    triggerHaptic(hapticsEnabled, 8);
    saveChatProfile(null);
    setProfile(null);
    setReplyTo(null);
    setFormName(defaultStudentName || '');
    setFormAvatar(AVATAR_PRESETS[0].id);
    setFormAge('');
    setFormClass('');
    setFormError('');
    setShowProfileForm(true);
    onShowToast('Chat profile log out ho gayi', 2000);
  };

  const handleSendMessage = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!profile || sending) return;

      const cleanText = draft.trim().slice(0, MAX_MESSAGE_LENGTH);
      if (!cleanText) return;

      const now = Date.now();
      if (now - lastSentAtRef.current < SEND_COOLDOWN_MS) {
        onShowToast('Thoda ruk kar agla message bhejein', 1500);
        return;
      }

      setSending(true);
      lastSentAtRef.current = now;
      triggerHaptic(hapticsEnabled, 10);
      playTapSound(soundEnabled, 'pop');

      const replySnapshot = replyTo;
      setDraft('');
      setReplyTo(null);

      try {
        const [{ doc, serverTimestamp, setDoc }, fb] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);

        const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const payload: Record<string, unknown> = {
          senderId: profile.id,
          senderName: profile.name.slice(0, 50),
          senderAvatar: profile.avatar,
          senderAge: profile.age,
          senderClass: profile.studentClass.slice(0, 30),
          isAdmin: isCurrentUserAdmin,
          text: cleanText,
          createdAt: serverTimestamp(),
        };

        if (replySnapshot && /^[a-zA-Z0-9_-]{1,128}$/.test(replySnapshot.id)) {
          payload.replyToId = replySnapshot.id;
          payload.replyToName = replySnapshot.senderName.slice(0, 50);
          payload.replyToText = replySnapshot.text.slice(0, 140);
        }

        await setDoc(doc(fb.db, 'chat_messages', msgId), payload);
      } catch (err) {
        setDraft(cleanText);
        if (replySnapshot) setReplyTo(replySnapshot);
        onShowToast('Message send nahi ho paya, internet check karein', 2600);
        try {
          const fb = await import('../firebase');
          fb.handleFirestoreError(err, fb.OperationType.CREATE, 'chat_messages');
        } catch {
          // Already logged
        }
      } finally {
        setSending(false);
      }
    },
    [profile, sending, draft, replyTo, isCurrentUserAdmin, hapticsEnabled, soundEnabled, onShowToast]
  );

  const handleDeleteMessage = useCallback(
    async (msg: ChatMessageItem) => {
      if (!isCurrentUserAdmin || deletingId) return;
      setDeletingId(msg.id);
      triggerHaptic(hapticsEnabled, 9);
      try {
        const [{ deleteDoc, doc }, fb] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        await deleteDoc(doc(fb.db, 'chat_messages', msg.id));
        onShowToast('Message delete ho gaya', 1800);
      } catch (err) {
        onShowToast('Message delete nahi ho paya', 2200);
        try {
          const fb = await import('../firebase');
          fb.handleFirestoreError(err, fb.OperationType.DELETE, `chat_messages/${msg.id}`);
        } catch {
          // Already logged
        }
      } finally {
        setDeletingId(null);
      }
    },
    [isCurrentUserAdmin, deletingId, hapticsEnabled, onShowToast]
  );

  const uniqueStudentsCount = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) {
      if (m.senderId) ids.add(m.senderId);
    }
    return ids.size;
  }, [messages]);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Compact Sticky Chat Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#070c1a]/96 px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
        />

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${palette.swatch} text-[#050814] shadow-[0_0_18px_var(--accent-glow)]`}
            >
              <MessageCircle className="h-5 w-5" strokeWidth={2.4} />
            </div>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate font-display text-[17px] font-extrabold tracking-tight text-white">
                Student{' '}
                <span
                  className={`animate-gradient-text bg-gradient-to-r ${palette.textGradient} bg-clip-text text-transparent`}
                >
                  Chat
                </span>
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <span>Live Room</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{messages.length} msgs</span>
                {uniqueStudentsCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{uniqueStudentsCount} students</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Student Profile Pill (Edit anytime) or Register Button */}
          {profile ? (
            <button
              type="button"
              onClick={openEditProfile}
              aria-label="Edit chat profile"
              className="flex min-h-[40px] max-w-[164px] shrink-0 items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.06] pl-1.5 pr-3 py-1 transition-all duration-150 active:scale-95 hover:border-cyan-400/45 cursor-pointer"
            >
              <ProfileAvatarBadge avatar={profile.avatar} name={profile.name} size="sm" />
              <div className="min-w-0 text-left leading-tight">
                <p className="truncate text-[11.5px] font-extrabold text-white">
                  {profile.name.split(' ')[0]}
                </p>
                <p className="truncate text-[9.5px] font-medium text-slate-400">
                  {profile.studentClass} · {profile.age}y
                </p>
              </div>
              <Pencil className="h-3 w-3 shrink-0 text-cyan-300/80" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowProfileForm(true)}
              className={`btn-shimmer flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r ${palette.swatch} px-3.5 text-xs font-extrabold text-[#050814] transition-transform active:scale-95 cursor-pointer whitespace-nowrap`}
            >
              <span>Register</span>
            </button>
          )}
        </div>
      </header>

      {/* Either Registration / Edit Screen OR Live Chat Stream */}
      {showProfileForm ? (
        <div className="flex-1 px-4 pb-28 pt-5">
          <div className="animate-modal-in border-beam-frame mx-auto w-full max-w-[404px] rounded-[28px] shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
            <div className="relative overflow-hidden rounded-[26.5px] bg-gradient-to-b from-[#101930] via-[#0c1324] to-[#080d1a] p-5">
              {/* Top Heading */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-white">
                    {profile ? 'Edit Chat Profile' : 'Student Chat Registration'}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Apna Name, Profile Icon, Age aur Class fill karein — bina Google login ke direct chat shuru karein!
                  </p>
                </div>
                {profile && (
                  <button
                    type="button"
                    onClick={() => setShowProfileForm(false)}
                    aria-label="Back to chat"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-300 hover:bg-white/12 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4.5">
                {/* 1. Profile Icon & Custom Photo Picker */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-200">
                      Choose Profile Icon
                    </label>
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300 transition-colors hover:text-cyan-200 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingPhoto ? 'Processing...' : 'Upload Photo'}</span>
                    </button>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </div>

                  {/* Live Preview */}
                  <div className="mt-3 flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#070c18] p-3">
                    <ProfileAvatarBadge
                      avatar={formAvatar}
                      name={formName || 'Student'}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-extrabold text-white">
                        {formName.trim() || 'Your Name'}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {formClass.trim() || 'Class / Exam'} ·{' '}
                        {formAge.trim() ? `${formAge.trim()} years` : 'Age'}
                      </p>
                    </div>
                  </div>

                  {/* 12 Preset Avatar Grid */}
                  <div className="mt-3 grid grid-cols-6 gap-2">
                    {AVATAR_PRESETS.map((preset) => {
                      const selected = formAvatar === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic(hapticsEnabled, 6);
                            setFormAvatar(preset.id);
                          }}
                          title={preset.label}
                          aria-label={preset.label}
                          className={`relative flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br ${preset.gradient} text-xl transition-transform duration-150 active:scale-90 cursor-pointer ${
                            selected
                              ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0c1324] scale-105'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        >
                          <span className="leading-none">{preset.emoji}</span>
                          {selected && (
                            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-[#050814] shadow">
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Name & Age Row */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label
                      htmlFor="chat-reg-name"
                      className="mb-1.5 block text-xs font-bold text-slate-300"
                    >
                      Student Name
                    </label>
                    <div className="flex items-center gap-2 rounded-2xl border border-white/12 bg-[#060a14] px-3 py-3 focus-within:border-cyan-400/70">
                      <User className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        id="chat-reg-name"
                        type="text"
                        maxLength={50}
                        value={formName}
                        onChange={(e) => {
                          setFormName(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="e.g. Rohit Kumar"
                        className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="chat-reg-age"
                      className="mb-1.5 block text-xs font-bold text-slate-300"
                    >
                      Age
                    </label>
                    <div className="flex items-center gap-1.5 rounded-2xl border border-white/12 bg-[#060a14] px-3 py-3 focus-within:border-cyan-400/70">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        id="chat-reg-age"
                        type="number"
                        min={8}
                        max={60}
                        inputMode="numeric"
                        value={formAge}
                        onChange={(e) => {
                          setFormAge(e.target.value.slice(0, 2));
                          if (formError) setFormError('');
                        }}
                        placeholder="17"
                        className="w-full bg-transparent text-sm font-bold text-white tabular-nums placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Class / Exam Picker + Custom Input */}
                <div>
                  <label
                    htmlFor="chat-reg-class"
                    className="mb-1.5 block text-xs font-bold text-slate-300"
                  >
                    Class / Exam
                  </label>
                  <div className="flex items-center gap-2 rounded-2xl border border-white/12 bg-[#060a14] px-3.5 py-3 focus-within:border-cyan-400/70">
                    <GraduationCap className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      id="chat-reg-class"
                      type="text"
                      maxLength={30}
                      value={formClass}
                      onChange={(e) => {
                        setFormClass(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="e.g. Class 12, JEE, NEET, SSC..."
                      className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>

                  {/* Quick-select Class buttons */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {PRESET_CLASSES.map((cls) => {
                      const active = formClass.trim().toLowerCase() === cls.toLowerCase();
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => {
                            triggerHaptic(hapticsEnabled, 5);
                            setFormClass(cls);
                            if (formError) setFormError('');
                          }}
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all duration-150 active:scale-95 cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-cyan-400/70 bg-cyan-400/20 text-cyan-200'
                              : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {cls}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {formError && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-300">
                    {formError}
                  </p>
                )}

                {/* Submit CTA */}
                <button
                  type="submit"
                  className={`btn-shimmer flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${palette.swatch} text-sm font-extrabold text-[#050814] shadow-[0_12px_28px_var(--accent-glow)] transition-transform duration-150 active:scale-[0.97] cursor-pointer`}
                >
                  <MessageCircle className="h-4.5 w-4.5" strokeWidth={2.5} />
                  <span>{profile ? 'Save Profile & Open Chat' : 'Register & Join Live Chat'}</span>
                </button>

                {/* Optional Log Out / Reset Profile */}
                {profile && (
                  <button
                    type="button"
                    onClick={handleResetProfile}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-xs font-bold text-rose-300 transition-colors hover:bg-rose-500/18 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out / Create New Profile</span>
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Scrollable Live Message Stream */}
          <div className="flex-1 px-3.5 pb-48 pt-4">
            {loading ? (
              <div className="flex min-h-[52vh] flex-col items-center justify-center gap-3 text-center">
                <span className="h-7 w-7 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                <p className="text-xs font-medium text-slate-400">Connecting to live student chat...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="animate-card-reveal mx-auto mt-10 max-w-[330px] text-center">
                <div className="border-beam-frame rounded-[28px]">
                  <div className="rounded-[26.5px] bg-[#0e1526] px-6 py-8">
                    <div
                      className={`animate-float-slow mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${palette.swatch} text-[#050814] shadow-[0_10px_24px_var(--accent-glow)]`}
                    >
                      <MessageCircle className="h-7 w-7" />
                    </div>
                    <h2 className="mt-4 font-display text-lg font-extrabold text-white">
                      Start the Conversation
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      Pehla message bhejein aur apne classmates aur dosto ke saath doubts, notes aur tips discuss karein!
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((msg, idx) => {
                  const prevMsg = idx > 0 ? messages[idx - 1] : null;
                  const dateLabel = formatDateDivider(msg.createdAtMs);
                  const prevDateLabel = prevMsg ? formatDateDivider(prevMsg.createdAtMs) : null;
                  const showDateDivider = dateLabel !== prevDateLabel;
                  const isMine = Boolean(profile && msg.senderId === profile.id);
                  const senderColor = msg.isAdmin
                    ? 'text-amber-300'
                    : NAME_COLORS[hashString(msg.senderId || msg.senderName) % NAME_COLORS.length];

                  return (
                    <React.Fragment key={msg.id}>
                      {showDateDivider && (
                        <div className="flex items-center justify-center py-2">
                          <span className="text-[11px] font-semibold tracking-wide text-slate-500">
                            {dateLabel}
                          </span>
                        </div>
                      )}

                      <div
                        className={`animate-card-reveal flex items-end gap-2 ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {!isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(hapticsEnabled, 6);
                              setInspectStudent(msg);
                            }}
                            aria-label={`View ${msg.senderName}'s profile`}
                            className="mb-1 shrink-0 transition-transform active:scale-90 cursor-pointer"
                          >
                            <ProfileAvatarBadge
                              avatar={msg.senderAvatar}
                              name={msg.senderName}
                              size="sm"
                            />
                          </button>
                        )}

                        <div
                          className={`group relative max-w-[82%] rounded-[22px] border px-3.5 py-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.34)] ${
                            isMine
                              ? 'rounded-br-md border-cyan-400/35 bg-gradient-to-br from-[#163659] via-[#122947] to-[#0e1f38] text-white'
                              : msg.isAdmin
                                ? 'rounded-bl-md border-amber-400/35 bg-gradient-to-br from-[#231d14] via-[#171622] to-[#0f1526] text-slate-100'
                                : 'rounded-bl-md border-white/[0.09] bg-[#0f172b] text-slate-100'
                          }`}
                        >
                          {/* Sender Identity Line (Name · Class · Age) */}
                          <div className="mb-1 flex items-center justify-between gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isMine) {
                                  triggerHaptic(hapticsEnabled, 6);
                                  setInspectStudent(msg);
                                }
                              }}
                              className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-left cursor-pointer"
                            >
                              <span
                                className={`truncate text-[11.5px] font-extrabold ${
                                  isMine ? palette.primaryText : senderColor
                                }`}
                              >
                                {isMine ? `${msg.senderName} (You)` : msg.senderName}
                              </span>
                              {msg.isAdmin && (
                                <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-extrabold text-amber-300">
                                  <ShieldCheck className="h-3 w-3" />
                                  Admin
                                </span>
                              )}
                              {msg.senderClass && (
                                <span className="text-[10px] font-medium text-slate-400">
                                  · {msg.senderClass}
                                  {msg.senderAge > 0 ? ` · ${msg.senderAge}y` : ''}
                                </span>
                              )}
                            </button>

                            {/* Reply & Admin Delete Controls */}
                            <div className="flex shrink-0 items-center gap-0.5">
                              {profile && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic(hapticsEnabled, 6);
                                    setReplyTo(msg);
                                    inputRef.current?.focus();
                                  }}
                                  aria-label={`Reply to ${msg.senderName}`}
                                  className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-cyan-200 cursor-pointer"
                                >
                                  <CornerUpLeft className="h-3 w-3" />
                                </button>
                              )}
                              {isCurrentUserAdmin && (
                                <button
                                  type="button"
                                  disabled={deletingId === msg.id}
                                  onClick={() => handleDeleteMessage(msg)}
                                  aria-label="Delete message"
                                  className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Quoted Reply Reference */}
                          {msg.replyToText && (
                            <div className="mb-1.5 rounded-xl bg-black/30 px-2.5 py-1.5 text-[11px]">
                              <p className="truncate font-bold text-cyan-300">
                                {msg.replyToName || 'Student'}
                              </p>
                              <p className="line-clamp-1 text-slate-300/85">{msg.replyToText}</p>
                            </div>
                          )}

                          {/* Message Body + Timestamp */}
                          <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-white/95">
                            {msg.text}
                          </p>
                          <div className="mt-1 flex justify-end">
                            <span className="text-[10px] font-medium text-slate-400/90 tabular-nums">
                              {formatMessageTime(msg.createdAtMs)}
                            </span>
                          </div>
                        </div>

                        {isMine && (
                          <div className="mb-1 shrink-0">
                            <ProfileAvatarBadge
                              avatar={msg.senderAvatar}
                              name={msg.senderName}
                              size="sm"
                            />
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
                <div ref={bottomSentinelRef} className="h-2" />
              </div>
            )}
          </div>

          {/* Floating Jump-to-Latest Button */}
          {showJumpButton && (
            <button
              type="button"
              onClick={() => scrollToLatest(true)}
              aria-label="Jump to latest messages"
              className="animate-modal-in fixed bottom-[168px] right-5 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-cyan-400/45 bg-[#0e1a33] text-cyan-200 shadow-[0_8px_22px_rgba(0,0,0,0.75)] transition-transform active:scale-90 cursor-pointer"
            >
              <ArrowDown className="h-4.5 w-4.5" />
            </button>
          )}

          {/* Sticky Composer Bar above the bottom dock */}
          <div className="fixed bottom-[76px] left-0 right-0 z-30 mx-auto w-full max-w-[440px] px-3">
            {profile ? (
              <div className="overflow-hidden rounded-[24px] border border-white/[0.13] bg-[#0a1224]/98 p-2 shadow-[0_14px_34px_rgba(0,0,0,0.8)]">
                {/* Active Reply Preview */}
                {replyTo && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5">
                    <div className="min-w-0 text-[11px]">
                      <p className="truncate font-bold text-cyan-300">
                        Replying to {replyTo.senderName}
                      </p>
                      <p className="truncate text-slate-300">{replyTo.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      aria-label="Cancel reply"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Quick Study Emoji Strip */}
                <div className="mb-1.5 flex items-center justify-between gap-1 px-1">
                  <div className="flex items-center gap-1">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          triggerHaptic(hapticsEnabled, 5);
                          setDraft((prev) => `${prev}${emoji}`.slice(0, MAX_MESSAGE_LENGTH));
                          inputRef.current?.focus();
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-transform active:scale-125 hover:bg-white/[0.08] cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  {draft.length > 380 && (
                    <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                      {draft.length}/{MAX_MESSAGE_LENGTH}
                    </span>
                  )}
                </div>

                {/* Input & Send Button */}
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={draft}
                    maxLength={MAX_MESSAGE_LENGTH}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type your message..."
                    className="h-11 flex-1 rounded-2xl border border-white/[0.08] bg-[#060a16] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/55 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className={`btn-shimmer flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-r ${palette.swatch} text-[#050814] shadow-[0_6px_18px_var(--accent-glow)] transition-transform duration-150 active:scale-90 disabled:opacity-45 cursor-pointer`}
                  >
                    {sending ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#050814] border-t-transparent" />
                    ) : (
                      <Send
                        className="h-4.5 w-4.5 -translate-x-[0.5px] translate-y-[0.5px]"
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <div className="border-beam-frame rounded-[24px] shadow-[0_14px_34px_rgba(0,0,0,0.82)]">
                <div className="flex items-center justify-between gap-3 rounded-[22.5px] bg-[#0a1224] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-extrabold text-white">
                      Register Profile to Chat
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      Name, Icon, Age &amp; Class daalkar chat karein
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProfileForm(true)}
                    className={`btn-shimmer flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r ${palette.swatch} px-4 text-xs font-extrabold text-[#050814] shadow-[0_8px_20px_var(--accent-glow)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap`}
                  >
                    <span>Register</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Mini Student Profile Inspector Popover when tapping another student's avatar/name */}
      {inspectStudent && (
        <div
          onClick={() => setInspectStudent(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/80 px-5"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in border-beam-frame w-full max-w-[310px] rounded-[28px] shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <div className="rounded-[26.5px] bg-[#0d1528] p-5 text-center">
              <div className="flex justify-center">
                <ProfileAvatarBadge
                  avatar={inspectStudent.senderAvatar}
                  name={inspectStudent.senderName}
                  size="lg"
                />
              </div>

              <h3 className="mt-3 font-display text-lg font-extrabold text-white">
                {inspectStudent.senderName}
              </h3>

              {inspectStudent.isAdmin && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>GB STUDY Admin</span>
                </p>
              )}

              <div className="mt-3 flex items-center justify-center gap-3 text-xs font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
                  {inspectStudent.senderClass}
                </span>
                {inspectStudent.senderAge > 0 && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="tabular-nums">{inspectStudent.senderAge} yrs</span>
                  </>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInspectStudent(null)}
                  className="h-10 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-bold text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo(inspectStudent);
                    setInspectStudent(null);
                    if (!profile) {
                      setShowProfileForm(true);
                    } else {
                      setTimeout(() => inputRef.current?.focus(), 80);
                    }
                  }}
                  className={`btn-shimmer flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r ${palette.swatch} text-xs font-extrabold text-[#050814] cursor-pointer`}
                >
                  <CornerUpLeft className="h-3.5 w-3.5" />
                  <span>Reply</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
