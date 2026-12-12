import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Flame,
  LayoutGrid,
  LayoutList,
  LogOut,
  Palette,
  Pencil,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Target,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  AppThemeId,
  playTapSound,
  THEME_PRESETS,
  triggerHaptic,
  UserPreferences,
} from '../utils/userPrefs';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileModalProps {
  isOpen: boolean;
  initialTab?: 'profile' | 'settings';
  user: UserProfile;
  prefs: UserPreferences;
  telegramUrl: string;
  notificationsEnabled: boolean;
  notificationsBusy?: boolean;
  onToggleNotifications: () => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onRenameUser: (newName: string) => void;
  onClose: () => void;
  onRefresh: () => void;
  onLogout: () => void;
}

const GOAL_OPTIONS = [
  { minutes: 30, label: '30m' },
  { minutes: 60, label: '1 hr' },
  { minutes: 120, label: '2 hr' },
  { minutes: 180, label: '3 hr' },
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  initialTab = 'profile',
  user,
  prefs,
  telegramUrl,
  notificationsEnabled,
  notificationsBusy = false,
  onToggleNotifications,
  onUpdatePrefs,
  onRenameUser,
  onClose,
  onRefresh,
  onLogout,
}) => {
  const [modalTab, setModalTab] = useState<'profile' | 'settings'>(initialTab);
  const [nameInput, setNameInput] = useState(user.name);
  const [nameSaved, setNameSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setModalTab(initialTab);
      setNameInput(user.name);
      setNameSaved(false);
    }
  }, [isOpen, initialTab, user.name]);

  const totalStudyMinutes = Math.max(1, Math.floor(user.studySeconds / 60));
  const todayMinutes = Math.floor(prefs.todayStudySeconds / 60);
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, prefs.dailyGoalMinutes)) * 100));
  const activePalette = THEME_PRESETS[prefs.theme] ?? THEME_PRESETS.cyan;

  const handleThemeSelect = (id: AppThemeId) => {
    triggerHaptic(prefs.hapticsEnabled, 14);
    playTapSound(prefs.soundEnabled, 'chime');
    onUpdatePrefs({ theme: id });
  };

  const handleToggle = (key: 'hapticsEnabled' | 'soundEnabled' | 'ultraEffects') => {
    const nextVal = !prefs[key];
    onUpdatePrefs({ [key]: nextVal });
    if (key === 'hapticsEnabled') {
      if (nextVal) triggerHaptic(true, [12, 30, 14]);
    } else {
      triggerHaptic(prefs.hapticsEnabled, 10);
    }
    if (key === 'soundEnabled') {
      if (nextVal) playTapSound(true, 'chime');
    } else {
      playTapSound(prefs.soundEnabled, 'pop');
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onRenameUser(trimmed);
    triggerHaptic(prefs.hapticsEnabled, 14);
    playTapSound(prefs.soundEnabled, 'chime');
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-name"
      onClick={onClose}
    >
      <div
        className="animate-modal-in border-beam-frame w-full max-w-[380px] rounded-[30px] shadow-[0_24px_64px_rgba(0,0,0,0.88),0_0_32px_rgba(56,189,248,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex max-h-[86dvh] flex-col overflow-hidden rounded-[28.5px] bg-[#0e1526]">

              {/* Top Header */}
              <div className="relative z-10 flex items-center justify-between gap-3 px-5 pt-5 pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`h-12 w-12 shrink-0 rounded-full bg-gradient-to-tr ${activePalette.avatarRing} p-[2px] shadow-[0_0_22px_rgba(56,189,248,0.3)]`}
                  >
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#0e1628]">
                      {user.name?.trim() ? (
                        <span className="font-display text-lg font-extrabold uppercase text-white">
                          {user.name.trim().charAt(0)}
                        </span>
                      ) : (
                        <User className="h-5 w-5 text-cyan-200" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3
                        id="profile-modal-name"
                        className="truncate font-display text-lg font-bold text-white"
                      >
                        {user.name}
                      </h3>
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 tabular-nums">
                        <Flame className="h-3 w-3 text-amber-400" />
                        {prefs.streakDays}d
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-400">{user.handle}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-transform active:scale-90 hover:bg-white/[0.08] hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Sliding Tab Switcher: Profile | Settings */}
              <div className="relative z-10 px-5 pb-3">
                <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.08] bg-[#080d19]/90 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(prefs.hapticsEnabled, 8);
                      playTapSound(prefs.soundEnabled, 'tap');
                      setModalTab('profile');
                    }}
                    className={`relative flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      modalTab === 'profile'
                        ? 'border border-white/12 bg-white/[0.1] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(prefs.hapticsEnabled, 8);
                      playTapSound(prefs.soundEnabled, 'tap');
                      setModalTab('settings');
                    }}
                    className={`relative flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      modalTab === 'settings'
                        ? 'border border-white/12 bg-white/[0.1] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>App Settings</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Modal Body */}
              <div className="relative z-10 flex-1 overflow-y-auto px-5 pb-5">
                {modalTab === 'profile' ? (
                  <div className="space-y-4">
                    {/* Daily Study Goal Progress Card */}
                    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-bold text-slate-200">
                          <Target className={`h-3.5 w-3.5 ${activePalette.primaryText}`} />
                          Today&apos;s Study Goal
                        </span>
                        <span className="font-bold tabular-nums text-slate-300">
                          {todayMinutes}m / {prefs.dailyGoalMinutes}m
                        </span>
                      </div>
                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          style={{ width: `${Math.max(goalPct, 3)}%` }}
                          className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-300 ${activePalette.swatch}`}
                        />
                      </div>
                        <p className="mt-2 text-[11px] text-slate-400">
                          {goalPct >= 100
                            ? 'Shabaash! Aaj ka study goal complete ho gaya!'
                            : `${goalPct}% complete · ${prefs.streakDays} day streak chal rahi hai`}
                        </p>
                      </div>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-3.5">
                          <LayoutGrid className={`h-4 w-4 ${activePalette.primaryText}`} />
                          <p className="mt-2 font-display text-2xl font-extrabold tabular-nums text-white">
                            {user.appsOpened}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">Apps Opened</p>
                        </div>

                        <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-3.5">
                          <Clock className="h-4 w-4 text-indigo-300" />
                          <p className="mt-2 font-display text-2xl font-extrabold tabular-nums text-white">
                            {totalStudyMinutes}m
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">Total Study</p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="space-y-2.5 pt-0.5">
                        <button
                          type="button"
                          onClick={onRefresh}
                          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-white/[0.09] bg-[#172034] text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:border-cyan-400/30 hover:bg-[#1e2a42] cursor-pointer"
                        >
                          <RefreshCw className={`h-4 w-4 ${activePalette.primaryText}`} />
                          <span>Refresh Platforms &amp; Banners</span>
                        </button>

                        <PWAInstallButton />

                        <a
                          href={telegramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`btn-shimmer flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${activePalette.swatch} text-sm font-bold text-[#050814] transition-transform active:scale-[0.98]`}
                        >
                          <Send className="h-4 w-4" />
                          <span>Join Official Telegram</span>
                        </a>

                        <button
                          type="button"
                          onClick={onLogout}
                          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-[#28131d] text-sm font-semibold text-rose-400 transition-transform active:scale-[0.98] hover:bg-[#351826] cursor-pointer"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Switch Name / Logout</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* 1. Live Accent Theme Picker */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                          <Palette className={`h-3.5 w-3.5 ${activePalette.primaryText}`} />
                          <span>App Theme Color</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {(Object.keys(THEME_PRESETS) as AppThemeId[]).map((id) => {
                            const preset = THEME_PRESETS[id];
                            const selected = prefs.theme === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => handleThemeSelect(id)}
                                className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-transform active:scale-95 cursor-pointer ${
                                  selected
                                    ? 'border-white/30 bg-white/[0.1]'
                                    : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                                }`}
                              >
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr ${preset.swatch}`}
                                >
                                  {selected && <Check className="h-3.5 w-3.5 text-[#050814]" strokeWidth={3} />}
                                </span>
                                <span className="truncate text-xs font-bold text-white">
                                  {preset.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 2. Platform Card View Style */}
                      <div className="space-y-2">
                        <span className="block text-xs font-bold text-slate-200">
                          Platform View Style
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(prefs.hapticsEnabled, 10);
                              playTapSound(prefs.soundEnabled, 'pop');
                              onUpdatePrefs({ cardLayout: 'list' });
                            }}
                            className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-bold transition-all cursor-pointer ${
                              prefs.cardLayout === 'list'
                                ? 'border-white/30 bg-white/[0.11] text-white'
                                : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <LayoutList className="h-4 w-4" />
                            <span>List Cards</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(prefs.hapticsEnabled, 10);
                              playTapSound(prefs.soundEnabled, 'pop');
                              onUpdatePrefs({ cardLayout: 'grid' });
                            }}
                            className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-bold transition-all cursor-pointer ${
                              prefs.cardLayout === 'grid'
                                ? 'border-white/30 bg-white/[0.11] text-white'
                                : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <LayoutGrid className="h-4 w-4" />
                            <span>2-Col Grid</span>
                          </button>
                        </div>
                      </div>

                      {/* 3. Daily Study Goal Selector */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                          <Target className={`h-3.5 w-3.5 ${activePalette.primaryText}`} />
                          <span>Daily Study Goal</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {GOAL_OPTIONS.map((opt) => {
                            const active = prefs.dailyGoalMinutes === opt.minutes;
                            return (
                              <button
                                key={opt.minutes}
                                type="button"
                                onClick={() => {
                                  triggerHaptic(prefs.hapticsEnabled, 10);
                                  playTapSound(prefs.soundEnabled, 'pop');
                                  onUpdatePrefs({ dailyGoalMinutes: opt.minutes });
                                }}
                                className={`rounded-xl border py-2 text-xs font-bold tabular-nums transition-all cursor-pointer ${
                                  active
                                    ? 'border-white/30 bg-white/[0.12] text-white'
                                    : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 4. Interactive Experience Toggles + Post Notifications */}
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={notificationsBusy}
                          onClick={onToggleNotifications}
                          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-3 text-left transition-colors hover:bg-white/[0.07] disabled:opacity-65 cursor-pointer"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {notificationsEnabled ? (
                              <Bell className={`h-4 w-4 shrink-0 ${activePalette.primaryText}`} />
                            ) : (
                              <BellOff className="h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white">Post Notifications</p>
                              <p className="truncate text-[10.5px] text-slate-400">
                                {notificationsEnabled
                                  ? 'Allowed · Naye post par phone par alert aayega'
                                  : 'Denied / Off · Tap karke Allow karein'}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                              notificationsEnabled
                                ? `bg-gradient-to-r ${activePalette.swatch}`
                                : 'bg-white/15'
                            }`}
                          >
                            <span
                              className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                                notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>

                        {[
                          {
                            key: 'hapticsEnabled' as const,
                            label: 'Haptic Vibration',
                            desc: 'Taps & switches par halka touch feel',
                            icon: Smartphone,
                          },
                          {
                            key: 'soundEnabled' as const,
                            label: 'UI Tap Sounds',
                            desc: 'Crisp modern click & chime sound',
                            icon: Volume2,
                          },
                          {
                            key: 'ultraEffects' as const,
                            label: 'Ultra Cosmic Effects',
                            desc: 'Shooting stars & aurora (Off = Battery Saver)',
                            icon: Sparkles,
                          },
                        ].map((item) => {
                          const Icon = item.icon;
                          const isOn = prefs[item.key];
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => handleToggle(item.key)}
                              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-left transition-colors hover:bg-white/[0.05] cursor-pointer"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Icon className={`h-4 w-4 shrink-0 ${activePalette.primaryText}`} />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-white">{item.label}</p>
                                  <p className="truncate text-[10.5px] text-slate-400">
                                    {item.desc}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                  isOn
                                    ? `bg-gradient-to-r ${activePalette.swatch}`
                                    : 'bg-white/15'
                                }`}
                              >
                                <span
                                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                                    isOn ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* 5. Quick Rename Student */}
                      <form
                        onSubmit={handleSaveName}
                        className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3"
                      >
                        <label
                          htmlFor="quick-rename-student"
                          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-300"
                        >
                          <Pencil className="h-3 w-3 text-slate-400" />
                          <span>Display Name Change Karein</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            id="quick-rename-student"
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            maxLength={40}
                            className="w-full rounded-xl border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className={`shrink-0 rounded-xl bg-gradient-to-r ${activePalette.swatch} px-3.5 py-2 text-xs font-extrabold text-[#050814] cursor-pointer`}
                          >
                            {nameSaved ? 'Saved!' : 'Save'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
  );
};
