export type AppThemeId = 'cyan' | 'emerald' | 'violet' | 'gold';
export type CardLayoutMode = 'list' | 'grid';

export interface UserPreferences {
  theme: AppThemeId;
  cardLayout: CardLayoutMode;
  dailyGoalMinutes: number;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  ultraEffects: boolean;
  favoritePlatformIds: string[];
  streakDays: number;
  lastStudyDate: string;
  todayStudySeconds: number;
}

export interface ThemePreset {
  id: AppThemeId;
  name: string;
  swatch: string;
  textGradient: string;
  primaryText: string;
  dockActiveBg: string;
  dockActiveBorder: string;
  dockShadow: string;
  orbTop: string;
  orbMid: string;
  orbBottom: string;
  horizon: string;
  starColor: string;
  starGlow: string;
  avatarRing: string;
}

export const THEME_PRESETS: Record<AppThemeId, ThemePreset> = {
  cyan: {
    id: 'cyan',
    name: 'Cosmic Cyan',
    swatch: 'from-[#5eead4] via-[#38bdf8] to-[#818cf8]',
    textGradient: 'from-[#5eead4] via-[#38bdf8] to-[#a78bfa]',
    primaryText: 'text-cyan-300',
    dockActiveBg: 'from-[#1a3052] via-[#14233e] to-[#0f1a30]',
    dockActiveBorder: 'border-cyan-400/35',
    dockShadow: 'shadow-[0_0_24px_rgba(56,189,248,0.28),inset_0_1px_0_rgba(255,255,255,0.14)]',
    orbTop: 'radial-gradient(circle, rgba(56,189,248,0.24) 0%, rgba(20,184,166,0.11) 46%, transparent 74%)',
    orbMid: 'radial-gradient(circle, rgba(139,92,246,0.16) 0%, rgba(56,189,248,0.06) 52%, transparent 76%)',
    orbBottom: 'radial-gradient(circle, rgba(99,102,241,0.2) 0%, rgba(56,189,248,0.08) 55%, transparent 74%)',
    horizon: 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(56,189,248,0.16) 0%, rgba(99,102,241,0.08) 45%, transparent 80%)',
    starColor: 'bg-cyan-100/85',
    starGlow: '0 0 8px rgba(56,189,248,0.7)',
    avatarRing: 'from-[#5eead4] via-[#38bdf8] to-[#818cf8]',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Focus',
    swatch: 'from-[#6ee7b7] via-[#10b981] to-[#14b8a6]',
    textGradient: 'from-[#6ee7b7] via-[#10b981] to-[#2dd4bf]',
    primaryText: 'text-emerald-300',
    dockActiveBg: 'from-[#12382c] via-[#0e2a23] to-[#0a1e1b]',
    dockActiveBorder: 'border-emerald-400/35',
    dockShadow: 'shadow-[0_0_24px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.14)]',
    orbTop: 'radial-gradient(circle, rgba(16,185,129,0.25) 0%, rgba(45,212,191,0.12) 46%, transparent 74%)',
    orbMid: 'radial-gradient(circle, rgba(6,182,212,0.15) 0%, rgba(16,185,129,0.06) 52%, transparent 76%)',
    orbBottom: 'radial-gradient(circle, rgba(20,184,166,0.2) 0%, rgba(5,150,105,0.08) 55%, transparent 74%)',
    horizon: 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(16,185,129,0.17) 0%, rgba(20,184,166,0.08) 45%, transparent 80%)',
    starColor: 'bg-emerald-100/85',
    starGlow: '0 0 8px rgba(16,185,129,0.75)',
    avatarRing: 'from-[#6ee7b7] via-[#10b981] to-[#2dd4bf]',
  },
  violet: {
    id: 'violet',
    name: 'Royal Galaxy',
    swatch: 'from-[#c4b5fd] via-[#a855f7] to-[#ec4899]',
    textGradient: 'from-[#c4b5fd] via-[#a855f7] to-[#f472b6]',
    primaryText: 'text-violet-300',
    dockActiveBg: 'from-[#2d1a4c] via-[#21153a] to-[#161029]',
    dockActiveBorder: 'border-violet-400/35',
    dockShadow: 'shadow-[0_0_24px_rgba(168,85,247,0.3),inset_0_1px_0_rgba(255,255,255,0.14)]',
    orbTop: 'radial-gradient(circle, rgba(168,85,247,0.26) 0%, rgba(236,72,153,0.11) 46%, transparent 74%)',
    orbMid: 'radial-gradient(circle, rgba(99,102,241,0.18) 0%, rgba(168,85,247,0.07) 52%, transparent 76%)',
    orbBottom: 'radial-gradient(circle, rgba(217,70,239,0.18) 0%, rgba(99,102,241,0.08) 55%, transparent 74%)',
    horizon: 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(168,85,247,0.18) 0%, rgba(236,72,153,0.08) 45%, transparent 80%)',
    starColor: 'bg-fuchsia-100/85',
    starGlow: '0 0 8px rgba(192,132,252,0.75)',
    avatarRing: 'from-[#c4b5fd] via-[#a855f7] to-[#f472b6]',
  },
  gold: {
    id: 'gold',
    name: 'Champion Gold',
    swatch: 'from-[#fde68a] via-[#f59e0b] to-[#fb7185]',
    textGradient: 'from-[#fde68a] via-[#fbbf24] to-[#fb7185]',
    primaryText: 'text-amber-300',
    dockActiveBg: 'from-[#3a2812] via-[#2b1f13] to-[#1c1512]',
    dockActiveBorder: 'border-amber-400/35',
    dockShadow: 'shadow-[0_0_24px_rgba(245,158,11,0.28),inset_0_1px_0_rgba(255,255,255,0.14)]',
    orbTop: 'radial-gradient(circle, rgba(245,158,11,0.24) 0%, rgba(251,113,133,0.11) 46%, transparent 74%)',
    orbMid: 'radial-gradient(circle, rgba(234,88,12,0.15) 0%, rgba(245,158,11,0.06) 52%, transparent 76%)',
    orbBottom: 'radial-gradient(circle, rgba(251,146,60,0.18) 0%, rgba(244,63,94,0.08) 55%, transparent 74%)',
    horizon: 'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(245,158,11,0.18) 0%, rgba(251,113,133,0.08) 45%, transparent 80%)',
    starColor: 'bg-amber-100/85',
    starGlow: '0 0 8px rgba(251,191,36,0.75)',
    avatarRing: 'from-[#fde68a] via-[#f59e0b] to-[#fb7185]',
  },
};

const PREFS_KEY = 'gb_study_prefs_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export const DEFAULT_USER_PREFS: UserPreferences = {
  theme: 'cyan',
  cardLayout: 'list',
  dailyGoalMinutes: 60,
  hapticsEnabled: true,
  soundEnabled: false,
  ultraEffects: true,
  favoritePlatformIds: [],
  streakDays: 1,
  lastStudyDate: getLocalDateKey(),
  todayStudySeconds: 0,
};

export function loadUserPrefs(): UserPreferences {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFS, lastStudyDate: today };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const theme: AppThemeId =
      parsed.theme && parsed.theme in THEME_PRESETS ? parsed.theme : 'cyan';
    const cardLayout: CardLayoutMode = parsed.cardLayout === 'grid' ? 'grid' : 'list';
    const dailyGoalMinutes =
      typeof parsed.dailyGoalMinutes === 'number' &&
      [30, 60, 120, 180].includes(parsed.dailyGoalMinutes)
        ? parsed.dailyGoalMinutes
        : 60;

    let streakDays =
      typeof parsed.streakDays === 'number' && parsed.streakDays >= 1 ? parsed.streakDays : 1;
    let todayStudySeconds =
      typeof parsed.todayStudySeconds === 'number' && parsed.todayStudySeconds >= 0
        ? parsed.todayStudySeconds
        : 0;

    if (parsed.lastStudyDate !== today) {
      todayStudySeconds = 0;
      if (parsed.lastStudyDate === getYesterdayKey()) {
        streakDays += 1;
      } else if (parsed.lastStudyDate) {
        streakDays = 1;
      }
    }

    return {
      theme,
      cardLayout,
      dailyGoalMinutes,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : false,
      ultraEffects: typeof parsed.ultraEffects === 'boolean' ? parsed.ultraEffects : true,
      favoritePlatformIds: Array.isArray(parsed.favoritePlatformIds)
        ? parsed.favoritePlatformIds.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [],
      streakDays,
      lastStudyDate: today,
      todayStudySeconds,
    };
  } catch {
    return { ...DEFAULT_USER_PREFS, lastStudyDate: today };
  }
}

export function saveUserPrefs(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota issues
  }
}

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 10): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported browsers
  }
}

let sharedAudioCtx: AudioContext | null = null;

export function playTapSound(enabled: boolean, kind: 'tap' | 'pop' | 'chime' = 'tap'): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    if (kind === 'chime') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'pop') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}
