'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  DAILY_CATEGORY_LABELS,
  DailyCategory,
  ZIKIR_24_JAM_DATA,
  ZikirItem,
  ZikirSection,
} from '@/data/zikir24JamData';
import {
  ArrowCounterClockwise,
  ArrowLeft,
  Bell,
  BookOpenText,
  Check,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  Moon,
  SlidersHorizontal,
  Sparkle,
  Sun,
  SunHorizon,
  X,
} from '@phosphor-icons/react';

interface ZikirReminderConfig {
  pagiEnabled: boolean;
  pagiTime: string;
  petangEnabled: boolean;
  petangTime: string;
  tidurEnabled: boolean;
  tidurTime: string;
}

interface ZikirDisplayPrefs {
  showLatin: boolean;
  showTranslation: boolean;
  arabicSize: 'md' | 'lg' | 'xl';
}

const REMINDER_KEY = 'sakeena_zikir_reminders_v1';
const DISPLAY_KEY = 'sakeena_zikir_display_v1';
const TRACKER_LOGS_CACHE_KEY = 'sakeena_tracker_logs_v1';
const ZIKIR_HABIT_ID = '11111111-1111-4111-8111-000000000002';

const DEFAULT_REMINDERS: ZikirReminderConfig = {
  pagiEnabled: true,
  pagiTime: '05:30',
  petangEnabled: true,
  petangTime: '16:15',
  tidurEnabled: false,
  tidurTime: '21:30',
};

const DEFAULT_DISPLAY: ZikirDisplayPrefs = {
  showLatin: true,
  showTranslation: true,
  arabicSize: 'lg',
};

function triggerHaptic(ms: number | number[] = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function getLocalDateStr(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getInitialSectionByHour(): ZikirSection {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return 'pagi';
  if (hour >= 15 && hour < 20) return 'petang';
  return 'harian';
}

export default function ZikirPagiPetangPage() {
  const [activeSection, setActiveSection] = useState<ZikirSection>('pagi');
  const [selectedDailyCat, setSelectedDailyCat] = useState<
    DailyCategory | 'all'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // State progress hitungan bacaan (key: item.id -> count)
  const [counts, setCounts] = useState<Record<string, number>>({});

  // Pengaturan tampilan & pengingat
  const [displayPrefs, setDisplayPrefs] =
    useState<ZikirDisplayPrefs>(DEFAULT_DISPLAY);
  const [reminders, setReminders] =
    useState<ZikirReminderConfig>(DEFAULT_REMINDERS);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [showDisplayBar, setShowDisplayBar] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Penanda agar sinkronisasi ke Sakeena Tracker tidak dipanggil berulang kali
  const syncedTrackerSectionsRef = useRef<Set<string>>(new Set());

  const todayDateStr = useMemo(() => getLocalDateStr(), []);
  const todayKey = useMemo(
    () => `sakeena_zikir_progress_${todayDateStr}`,
    [todayDateStr]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }, []);

  // Fungsi sinkronisasi otomatis ke Sakeena Tracker saat Zikir Pagi/Petang selesai
  const syncZikirCompletionToTracker = useCallback(
    async (section: 'pagi' | 'petang') => {
      const syncKey = `${todayDateStr}_${section}`;
      if (syncedTrackerSectionsRef.current.has(syncKey)) return;
      syncedTrackerSectionsRef.current.add(syncKey);

      const sectionLabel = section === 'pagi' ? 'Zikir Pagi' : 'Zikir Petang';

      try {
        const cachedRaw = localStorage.getItem(TRACKER_LOGS_CACHE_KEY);
        const existingLogs: Array<{
          id: string;
          family_id: string;
          member_id: string;
          habit_id: string;
          log_date: string;
        }> = cachedRaw ? JSON.parse(cachedRaw) : [];

        const profileRaw = localStorage.getItem('sakeena_member_profile');
        const parsedProfile = profileRaw ? JSON.parse(profileRaw) : null;
        const localMemberId = parsedProfile?.memberId || 'local-user';
        const localFamilyId = parsedProfile?.familyId || 'local-family';

        const alreadyLoggedLocal = existingLogs.some(
          (l) =>
            l.member_id === localMemberId &&
            l.habit_id === ZIKIR_HABIT_ID &&
            l.log_date === todayDateStr
        );

        if (!alreadyLoggedLocal) {
          const updatedLogs = [
            ...existingLogs,
            {
              id: crypto.randomUUID(),
              family_id: localFamilyId,
              member_id: localMemberId,
              habit_id: ZIKIR_HABIT_ID,
              log_date: todayDateStr,
            },
          ];
          localStorage.setItem(
            TRACKER_LOGS_CACHE_KEY,
            JSON.stringify(updatedLogs)
          );
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: member } = await supabase
            .from('family_members')
            .select('family_id')
            .eq('id', user.id)
            .maybeSingle();

          if (member?.family_id) {
            await supabase.from('sakeena_habit_logs').upsert(
              {
                family_id: member.family_id,
                member_id: user.id,
                habit_id: ZIKIR_HABIT_ID,
                log_date: todayDateStr,
                note: `Selesai membaca ${sectionLabel}`,
              },
              { onConflict: 'member_id,habit_id,log_date' }
            );
          }
        }

        showToast(
          `MasyaAllah, ${sectionLabel} selesai & tercatat di Sakeena Tracker!`
        );
      } catch {
        showToast(`${sectionLabel} selesai & tersimpan secara lokal`);
      }
    },
    [todayDateStr, showToast]
  );

  useEffect(() => {
    setActiveSection(getInitialSectionByHour());

    const savedCounts = localStorage.getItem(todayKey);
    if (savedCounts) {
      try {
        setCounts(JSON.parse(savedCounts));
      } catch {
        // Abaikan jika rusak
      }
    }

    const savedDisplay = localStorage.getItem(DISPLAY_KEY);
    if (savedDisplay) {
      try {
        setDisplayPrefs({ ...DEFAULT_DISPLAY, ...JSON.parse(savedDisplay) });
      } catch {
        // Abaikan
      }
    }

    const savedReminders = localStorage.getItem(REMINDER_KEY);
    if (savedReminders) {
      try {
        setReminders({ ...DEFAULT_REMINDERS, ...JSON.parse(savedReminders) });
      } catch {
        // Abaikan
      }
    }
  }, [todayKey]);

  // Pengecek otomatis pengingat Zikir Pagi / Petang / Tidur saat jam tiba
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      const now = new Date();
      if (now.getSeconds() !== 0) return;

      const hhmm = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const dateStr = getLocalDateStr(now);

      const triggers: Array<{
        enabled: boolean;
        time: string;
        key: string;
        title: string;
        body: string;
      }> = [
        {
          enabled: reminders.pagiEnabled,
          time: reminders.pagiTime,
          key: 'pagi',
          title: 'Waktunya Zikir Pagi • Sakeena',
          body: 'Awali pagi dengan mengingat Allah agar hati tenteram dan hari penuh berkah.',
        },
        {
          enabled: reminders.petangEnabled,
          time: reminders.petangTime,
          key: 'petang',
          title: 'Waktunya Zikir Petang • Sakeena',
          body: 'Luangkan sejenak membaca zikir petang sebagai penjagaan di sore & malam hari.',
        },
        {
          enabled: reminders.tidurEnabled,
          time: reminders.tidurTime,
          key: 'tidur',
          title: 'Doa & Zikir Sebelum Tidur • Sakeena',
          body: 'Baca Ayat Kursi, Al-Muawwidzat, dan doa sebelum tidur sebelum beristirahat.',
        },
      ];

      for (const t of triggers) {
        if (t.enabled && t.time === hhmm) {
          const sentFlag = `sakeena_zikir_notified_${dateStr}_${t.key}`;
          if (localStorage.getItem(sentFlag)) continue;
          localStorage.setItem(sentFlag, '1');

          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready
              .then((reg) =>
                reg.showNotification(t.title, {
                  body: t.body,
                  icon: '/icons/icon-192x192.png',
                  tag: sentFlag,
                  data: { url: '/zikir' },
                })
              )
              .catch(() => new Notification(t.title, { body: t.body }));
          } else {
            new Notification(t.title, { body: t.body });
          }
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [reminders]);

  const updateCount = (item: ZikirItem, nextVal: number) => {
    const clamped = Math.max(0, Math.min(item.repeatCount, nextVal));
    triggerHaptic(clamped === item.repeatCount ? [20, 40, 20] : 12);

    const updated = { ...counts, [item.id]: clamped };
    setCounts(updated);
    localStorage.setItem(todayKey, JSON.stringify(updated));

    if (
      clamped >= item.repeatCount &&
      (item.section === 'pagi' || item.section === 'petang')
    ) {
      const sectionItems = ZIKIR_24_JAM_DATA.filter(
        (z) => z.section === item.section
      );
      const isAllSectionCompleted =
        sectionItems.length > 0 &&
        sectionItems.every((z) => (updated[z.id] || 0) >= z.repeatCount);

      if (isAllSectionCompleted) {
        syncZikirCompletionToTracker(item.section);
      }
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) {
      return ZIKIR_24_JAM_DATA.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.translation.toLowerCase().includes(q) ||
          item.latin.toLowerCase().includes(q)
      );
    }

    return ZIKIR_24_JAM_DATA.filter((item) => {
      if (item.section !== activeSection) return false;
      if (
        activeSection === 'harian' &&
        selectedDailyCat !== 'all' &&
        item.dailyCategory !== selectedDailyCat
      ) {
        return false;
      }
      return true;
    });
  }, [activeSection, selectedDailyCat, searchQuery]);

  const handleResetSectionProgress = () => {
    triggerHaptic(10);
    const updated = { ...counts };
    for (const item of filteredItems) {
      delete updated[item.id];
    }
    setCounts(updated);
    localStorage.setItem(todayKey, JSON.stringify(updated));
    showToast('Hitungan bacaan di tab ini direset');
  };

  const updateDisplayPref = <K extends keyof ZikirDisplayPrefs>(
    key: K,
    val: ZikirDisplayPrefs[K]
  ) => {
    triggerHaptic(5);
    const next = { ...displayPrefs, [key]: val };
    setDisplayPrefs(next);
    localStorage.setItem(DISPLAY_KEY, JSON.stringify(next));
  };

  const handleSaveReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(12);
    if (
      (reminders.pagiEnabled ||
        reminders.petangEnabled ||
        reminders.tidurEnabled) &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      await Notification.requestPermission();
    }

    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminders));
    setShowReminderModal(false);
    showToast('Jadwal pengingat zikir disimpan');
  };

  const completedInView = useMemo(() => {
    return filteredItems.filter(
      (item) => (counts[item.id] || 0) >= item.repeatCount
    ).length;
  }, [filteredItems, counts]);

  const arabicTextClass =
    displayPrefs.arabicSize === 'xl'
      ? 'text-[30px] sm:text-[36px] leading-[2.45]'
      : displayPrefs.arabicSize === 'lg'
      ? 'text-[25px] sm:text-[30px] leading-[2.3]'
      : 'text-[21px] sm:text-[25px] leading-[2.15]';

  const activeReminderSummary = useMemo(() => {
    const parts: string[] = [];
    if (reminders.pagiEnabled) parts.push(`Pagi ${reminders.pagiTime}`);
    if (reminders.petangEnabled) parts.push(`Petang ${reminders.petangTime}`);
    if (reminders.tidurEnabled) parts.push(`Tidur ${reminders.tidurTime}`);
    return parts.length > 0 ? parts.join(' • ') : 'Pengingat nonaktif';
  }, [reminders]);

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors shrink-0"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft size={16} weight="bold" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-stone-800">
              Zikir & Doa 24 Jam
            </h1>
            <p className="text-xs font-normal text-stone-500">
              Intisari Hishnul Muslim
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(5);
              setShowDisplayBar((prev) => !prev);
            }}
            title="Atur tampilan tulisan"
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              showDisplayBar
                ? 'bg-[#3B665A] text-white border-[#3B665A]'
                : 'bg-white text-stone-600 border-stone-200/80 hover:bg-stone-50'
            }`}
          >
            <SlidersHorizontal size={16} weight="bold" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(5);
              setShowReminderModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A] px-3.5 py-2 text-xs font-semibold text-[#3B665A] transition-colors cursor-pointer active:scale-95"
          >
            <Bell size={14} weight="duotone" />
            <span>Pengingat</span>
          </button>
        </div>
      </div>

      {/* Bar Pengaturan Tampilan Tulisan (Collapsible) */}
      {showDisplayBar && (
        <div className="rounded-[24px] bg-white p-4 border border-stone-200/75 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateDisplayPref('showLatin', !displayPrefs.showLatin)
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                displayPrefs.showLatin
                  ? 'bg-[#EBF3EF] text-[#2F5249] border-[#3B665A]/30'
                  : 'bg-stone-50 text-stone-500 border-stone-200'
              }`}
            >
              Transliterasi Latin: {displayPrefs.showLatin ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() =>
                updateDisplayPref(
                  'showTranslation',
                  !displayPrefs.showTranslation
                )
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                displayPrefs.showTranslation
                  ? 'bg-[#EBF3EF] text-[#2F5249] border-[#3B665A]/30'
                  : 'bg-stone-50 text-stone-500 border-stone-200'
              }`}
            >
              Arti & Dalil: {displayPrefs.showTranslation ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-stone-500 mr-1">Huruf Arab:</span>
            {(['md', 'lg', 'xl'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateDisplayPref('arabicSize', sz)}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  displayPrefs.arabicSize === sz
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                }`}
              >
                {sz === 'md' ? 'Sedang' : sz === 'lg' ? 'Besar' : 'Ekstra'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hero Ringkas + Progres Bacaan & Status Pengingat */}
      <section className="rounded-[26px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#73998D] text-white p-5 sm:p-6 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.25)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-emerald-100/90 italic">
              “Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.”
              (QS. Ar-Ra&apos;d: 28)
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setShowReminderModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-medium text-white border border-white/15 transition-colors cursor-pointer tabular-nums"
              >
                <Clock size={12} weight="bold" />
                <span>{activeReminderSummary}</span>
              </button>

              <Link
                href="/tracker"
                className="inline-flex items-center gap-1 rounded-full bg-emerald-200/20 hover:bg-emerald-200/30 px-3 py-1 text-[11px] font-medium text-emerald-50 border border-emerald-200/25 transition-colors"
              >
                <Sparkle size={12} weight="fill" />
                <span>Terhubung ke Sakeena Tracker</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 px-4 py-3 shrink-0">
            <div>
              <p className="text-[11px] text-white/80">Progres Bacaan</p>
              <p className="text-lg font-bold tabular-nums">
                {completedInView} / {filteredItems.length}{' '}
                <span className="text-xs font-normal text-white/80">selesai</span>
              </p>
            </div>
            {completedInView > 0 && (
              <button
                type="button"
                onClick={handleResetSectionProgress}
                title="Ulangi hitungan dari 0"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer active:scale-95"
              >
                <ArrowCounterClockwise size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Tab Navigasi Utama: Zikir Pagi | Zikir Petang | Doa 24 Jam */}
      <div className="grid grid-cols-3 gap-2 rounded-full bg-white p-1.5 border border-stone-200/75 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(5);
            setActiveSection('pagi');
            setSearchQuery('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeSection === 'pagi' && !searchQuery
              ? 'bg-[#3B665A] text-white shadow-2xs'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          <SunHorizon size={16} weight="duotone" />
          <span>Zikir Pagi</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(5);
            setActiveSection('petang');
            setSearchQuery('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeSection === 'petang' && !searchQuery
              ? 'bg-[#3B665A] text-white shadow-2xs'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          <Moon size={16} weight="duotone" />
          <span>Zikir Petang</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(5);
            setActiveSection('harian');
            setSearchQuery('');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeSection === 'harian' && !searchQuery
              ? 'bg-[#3B665A] text-white shadow-2xs'
              : 'text-stone-600 hover:bg-stone-50'
          }`}
        >
          <BookOpenText size={16} weight="duotone" />
          <span>Doa 24 Jam</span>
        </button>
      </div>

      {/* Kotak Pencarian Cepat & Filter Kategori Doa 24 Jam */}
      <div className="space-y-2.5">
        <div className="relative">
          <MagnifyingGlass
            size={16}
            weight="bold"
            className="text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari doa (misal: tidur, makan, kendaraan, utang, sakit, marah)..."
            className="w-full rounded-full border border-stone-200/80 bg-white pl-10 pr-9 py-2.5 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#4D7C72] focus:outline-none shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
            >
              <X size={15} weight="bold" />
            </button>
          )}
        </div>

        {activeSection === 'harian' && !searchQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(5);
                setSelectedDailyCat('all');
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedDailyCat === 'all'
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
              }`}
            >
              Semua Momen
            </button>
            {(Object.keys(DAILY_CATEGORY_LABELS) as DailyCategory[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setSelectedDailyCat(cat);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedDailyCat === cat
                      ? 'bg-[#3B665A] text-white'
                      : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {DAILY_CATEGORY_LABELS[cat]}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Daftar Kartu Bacaan Zikir & Doa */}
      <div className="space-y-4">
        {filteredItems.map((item, idx) => {
          const currentCount = counts[item.id] || 0;
          const isDone = currentCount >= item.repeatCount;

          return (
            <article
              key={item.id}
              className={`rounded-[26px] bg-white p-5 sm:p-6 border shadow-2xs transition-all ${
                isDone
                  ? 'border-[#5B8275]/45 bg-[#FAFDFB]'
                  : 'border-stone-200/75'
              }`}
            >
              {/* Header Kartu */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shrink-0 tabular-nums ${
                      isDone
                        ? 'bg-[#3B665A] text-white'
                        : 'bg-[#F3F1EC] text-stone-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <h2 className="text-sm sm:text-base font-bold text-stone-800">
                    {item.title}
                  </h2>
                </div>

                <span className="rounded-full bg-[#EBF3EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F5249] shrink-0 tabular-nums">
                  Dibaca {item.repeatCount}×
                </span>
              </div>

              {/* Teks Arab */}
              <p
                dir="rtl"
                lang="ar"
                className={`font-arabic mt-4 text-right font-normal text-stone-900 select-text ${arabicTextClass}`}
              >
                {item.arabic}
              </p>

              {/* Transliterasi Latin */}
              {displayPrefs.showLatin && (
                <p className="mt-4 text-xs sm:text-sm font-medium text-[#3B665A] leading-relaxed">
                  {item.latin}
                </p>
              )}

              {/* Terjemahan & Referensi Hadits */}
              {displayPrefs.showTranslation && (
                <div className="mt-3 rounded-2xl bg-[#F8F7F4] p-3.5 space-y-1.5">
                  <p className="text-xs sm:text-sm font-normal text-stone-700 leading-relaxed">
                    “{item.translation}”
                  </p>
                  {item.note && (
                    <p className="text-xs text-amber-800 bg-amber-50/80 rounded-xl px-3 py-1.5">
                      Catatan: {item.note}
                    </p>
                  )}
                  <p className="text-[11px] font-medium text-stone-400">
                    {item.source}
                  </p>
                </div>
              )}

              {/* Kontrol Tasbih Ketuk (Tap Counter) */}
              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => updateCount(item, 0)}
                  disabled={currentCount === 0}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-stone-400 hover:text-stone-600 hover:bg-stone-100 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <ArrowCounterClockwise size={13} weight="bold" />
                  <span>Ulang</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateCount(item, isDone ? item.repeatCount : currentCount + 1)
                  }
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer tabular-nums ${
                    isDone
                      ? 'bg-[#EBF3EF] text-[#2F5249] border border-[#3B665A]/30'
                      : 'bg-[#3B665A] hover:bg-[#31554B] text-white shadow-xs'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle
                        size={17}
                        weight="fill"
                        className="text-[#3B665A]"
                      />
                      <span>
                        Selesai ({currentCount}/{item.repeatCount})
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkle size={16} weight="fill" />
                      <span>
                        Ketuk Hitung ({currentCount}/{item.repeatCount})
                      </span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal Pengaturan Pengingat Harian */}
      {showReminderModal && (
        <div
          onClick={() => setShowReminderModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-800">
                  Pengingat Zikir & Doa Harian
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Pilih waktu notifikasi pengingat sesuai rutinitas keluarga
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveReminders} className="mt-4 space-y-3.5">
              {/* Opsi Zikir Pagi */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] p-3.5">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminders.pagiEnabled}
                    onChange={(e) =>
                      setReminders({
                        ...reminders,
                        pagiEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-[#3B665A]"
                  />
                  <div>
                    <p className="text-xs font-bold text-stone-800 flex items-center gap-1">
                      <Sun size={14} weight="fill" className="text-amber-500" />
                      <span>Zikir Pagi</span>
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Setelah Subuh / pagi hari
                    </p>
                  </div>
                </label>
                <input
                  type="time"
                  value={reminders.pagiTime}
                  disabled={!reminders.pagiEnabled}
                  onChange={(e) =>
                    setReminders({ ...reminders, pagiTime: e.target.value })
                  }
                  className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 disabled:opacity-50 tabular-nums"
                />
              </div>

              {/* Opsi Zikir Petang */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] p-3.5">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminders.petangEnabled}
                    onChange={(e) =>
                      setReminders({
                        ...reminders,
                        petangEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-[#3B665A]"
                  />
                  <div>
                    <p className="text-xs font-bold text-stone-800 flex items-center gap-1">
                      <Moon
                        size={14}
                        weight="fill"
                        className="text-[#3B665A]"
                      />
                      <span>Zikir Petang</span>
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Setelah Ashar / menjelang maghrib
                    </p>
                  </div>
                </label>
                <input
                  type="time"
                  value={reminders.petangTime}
                  disabled={!reminders.petangEnabled}
                  onChange={(e) =>
                    setReminders({ ...reminders, petangTime: e.target.value })
                  }
                  className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 disabled:opacity-50 tabular-nums"
                />
              </div>

              {/* Opsi Doa Sebelum Tidur */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] p-3.5">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminders.tidurEnabled}
                    onChange={(e) =>
                      setReminders({
                        ...reminders,
                        tidurEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded accent-[#3B665A]"
                  />
                  <div>
                    <p className="text-xs font-bold text-stone-800">
                      Doa Sebelum Tidur
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Ayat Kursi & Al-Muawwidzat
                    </p>
                  </div>
                </label>
                <input
                  type="time"
                  value={reminders.tidurTime}
                  disabled={!reminders.tidurEnabled}
                  onChange={(e) =>
                    setReminders({ ...reminders, tidurTime: e.target.value })
                  }
                  className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 disabled:opacity-50 tabular-nums"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReminderModal(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#3B665A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#31554B] transition-all cursor-pointer active:scale-95"
                >
                  Simpan Pengingat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}