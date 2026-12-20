'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
import { localDB, LocalCatalogItem, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { useAutoWeather } from '@/hooks/useAutoWeather';
import {
  buildShopeeAffiliateUrl,
  sanitizeShopeeKeyword,
} from '@/lib/affiliate/shopeeBuilder';
import {
  getLocalDateString,
  getLocalHourPrefix,
} from '@/lib/utils/localDate';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import SakeenaTrackerWidget from '@/components/tracker/SakeenaTrackerWidget';
import {
  BookOpen,
  BookmarkSimple,
  BookOpenText,
  ChartBar,
  CalendarHeart,
  Sun,
  Heart,
  Cloud,
  CloudRain,
  CloudSun,
  MapPin,
  Plus,
  Check,
  CheckCircle,
  Circle,
  ArrowSquareOut,
  X,
  ArrowUpRight,
  ShoppingBag,
  CalendarPlus,
  PencilSimple,
  ArrowsClockwise,
  ArrowCounterClockwise,
  Clock,
  ChatCircleText,
  Target,
  Drop,
  CaretRight,
  SquaresFour,
  GameController,
  Headphones,
  PushPin,
  Sparkle,
  Plant,
  Baby,
  Compass,
  UsersThree,
  Copy,
  WhatsappLogo,
  type Icon,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  fullName: string;
  role: string;
}

interface HourlyForecastItem {
  timeLabel: string;
  temp: number;
  code: number;
  rainProb: number;
}

interface TomorrowForecast {
  dateLabel: string;
  tempMin: number;
  tempMax: number;
  code: number;
  rainProbMax: number;
  slots: Array<{ label: string; temp: number; code: number }>;
}

interface ExtendedWeatherDetail {
  humidity?: number;
  hourly: HourlyForecastItem[];
  tomorrow: TomorrowForecast | null;
}

interface ShortcutDefinition {
  id: string;
  label: string;
  shortMobile: string;
  desc: string;
  href: string;
  icon: Icon;
  bg: string;
  comingSoon?: boolean;
  adaptiveBook?: boolean;
  parentOnly?: boolean;
}

const ALL_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'sholat',
    label: 'Sholat & Kiblat',
    shortMobile: 'Sholat',
    desc: 'Jadwal & arah kiblat',
    href: '/sholat',
    icon: Clock,
    bg: 'bg-[#3B665A]',
  },
  {
    id: 'zikir',
    label: 'Zikir Pagi Petang',
    shortMobile: 'Zikir',
    desc: 'Bacaan & tasbih digital',
    href: '/zikir',
    icon: BookOpenText,
    bg: 'bg-[#4E7A6D]',
  },
  {
    id: 'tracker',
    label: 'Jejak Sakinah',
    shortMobile: 'Tracker',
    desc: 'Ibadah & lencana keluarga',
    href: '/tracker',
    icon: Plant,
    bg: 'bg-[#2E594E]',
  },
  {
    id: 'ngaji',
    label: 'Ngaji & Iqro',
    shortMobile: 'Ngaji',
    desc: 'Al-Qur’an & hijaiyah',
    href: '/ngaji',
    icon: BookmarkSimple,
    bg: 'bg-[#2F574D]',
  },
  {
    id: 'buku',
    label: 'Buku & Audio',
    shortMobile: 'Buku',
    desc: 'Bacaan & cerita audio',
    href: '/buku',
    icon: BookOpen,
    bg: 'bg-[#4D7482]',
    adaptiveBook: true,
  },
  {
    id: 'obrolan',
    label: 'Obrolan Keluarga',
    shortMobile: 'Obrolan',
    desc: 'Diskusi privat keluarga',
    href: '/obrolan',
    icon: ChatCircleText,
    bg: 'bg-[#5A7D8A]',
  },
  {
    id: 'impian',
    label: 'Target & Impian',
    shortMobile: 'Impian',
    desc: 'Tabungan & progres',
    href: '/impian',
    icon: Target,
    bg: 'bg-[#B08358]',
  },
  {
    id: 'berdua',
    label: 'Ruang Berdua',
    shortMobile: 'Berdua',
    desc: 'Apresiasi pasangan',
    href: '/berdua',
    icon: Heart,
    bg: 'bg-[#B57B82]',
    parentOnly: true,
  },
  {
    id: 'jurnal',
    label: 'Jurnal Keluarga',
    shortMobile: 'Jurnal',
    desc: 'Catatan syukur & momen',
    href: '/jurnal',
    icon: BookOpenText,
    bg: 'bg-[#5B8275]',
  },
  {
    id: 'keluarga',
    label: 'Jadwal & Keluarga',
    shortMobile: 'Keluarga',
    desc: 'Kalender & tugas anak',
    href: '/keluarga',
    icon: CalendarHeart,
    bg: 'bg-[#467367]',
    parentOnly: true,
  },
  {
    id: 'laporan',
    label: 'Laporan Keuangan',
    shortMobile: 'Laporan',
    desc: 'Grafik arus kas & pos',
    href: '/keuangan/laporan',
    icon: ChartBar,
    bg: 'bg-[#7A9478]',
    parentOnly: true,
  },
  {
    id: 'game',
    label: 'Game Edukasi',
    shortMobile: 'Game',
    desc: 'Permainan interaktif',
    href: '/game',
    icon: GameController,
    bg: 'bg-[#8F6F9E]',
  },
  {
    id: 'tumbuh-kembang',
    label: 'Tumbuh Kembang',
    shortMobile: 'Tumbuh',
    desc: 'BB/TB, milestone & imun',
    href: '/tumbuh-kembang',
    icon: Baby,
    bg: 'bg-[#3D6E61]',
    parentOnly: true,
  },
  {
    id: 'hobi',
    label: 'Hobi & Aktivitas',
    shortMobile: 'Hobi',
    desc: 'Lari, kebun & catatan',
    href: '/hobi',
    icon: Compass,
    bg: 'bg-[#6A7F58]',
  },
];

const DEFAULT_PARENT_SHORTCUT_IDS = [
  'sholat',
  'zikir',
  'obrolan',
  'keluarga',
  'impian',
  'berdua',
  'jurnal',
];

const DEFAULT_KID_SHORTCUT_IDS = [
  'sholat',
  'zikir',
  'tracker',
  'ngaji',
  'buku',
  'impian',
  'game',
];

const MAX_HOME_SHORTCUTS = 7;

function triggerHaptic(ms = 12) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function getShortcutStorageKey(memberId?: string): string {
  return memberId
    ? `sakeena_home_shortcuts_${memberId}`
    : 'sakeena_home_shortcuts_default';
}

function getIndonesianTimezoneAbbr(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  if (offsetMinutes === 420) return 'WIB';
  if (offsetMinutes === 480) return 'WITA';
  if (offsetMinutes === 540) return 'WIT';
  return 'Lokal';
}

function LiveDigitalClock({
  variant = 'mobile',
}: {
  variant?: 'mobile' | 'desktop';
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!now) {
    return (
      <div
        className={`rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 px-3.5 py-2 shrink-0 ${
          variant === 'desktop'
            ? 'w-full flex items-center justify-between'
            : 'text-right'
        }`}
      >
        <div className="text-lg sm:text-xl font-semibold text-white/70 tabular-nums">
          --:--
        </div>
        <div className="text-[10px] text-white/60">WIB</div>
      </div>
    );
  }

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const isEvenSecond = now.getSeconds() % 2 === 0;
  const tzLabel = getIndonesianTimezoneAbbr(now);

  if (variant === 'desktop') {
    return (
      <Link
        href="/sholat"
        title="Buka Jadwal Sholat & Kiblat"
        className="flex items-center justify-between gap-3 rounded-2xl bg-white/14 hover:bg-white/20 backdrop-blur-md border border-white/15 px-4 py-2.5 transition-colors active:scale-[0.98]"
      >
        <div className="flex items-center gap-2 text-xs text-white/85">
          <Clock size={16} weight="duotone" className="text-emerald-200 shrink-0" />
          <span className="font-medium">Waktu Lokal</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-baseline gap-0.5 tabular-nums leading-none">
            <span className="text-xl font-semibold text-white">{hours}</span>
            <span
              className={`text-lg font-semibold text-emerald-200 transition-opacity duration-300 ${
                isEvenSecond ? 'opacity-100' : 'opacity-35'
              }`}
            >
              :
            </span>
            <span className="text-xl font-semibold text-white">{minutes}</span>
            <span className="ml-1 text-xs font-medium text-white/75">
              {seconds}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-emerald-100 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
            {tzLabel}
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href="/sholat"
      className="inline-flex flex-col items-end rounded-2xl bg-white/14 hover:bg-white/22 backdrop-blur-md border border-white/15 px-3 py-2 transition-all active:scale-95 shrink-0"
    >
      <div className="flex items-baseline gap-0.5 tabular-nums leading-none">
        <span className="text-lg font-bold text-white">{hours}</span>
        <span
          className={`text-base font-bold text-emerald-200 transition-opacity duration-300 ${
            isEvenSecond ? 'opacity-100' : 'opacity-35'
          }`}
        >
          :
        </span>
        <span className="text-lg font-bold text-white">{minutes}</span>
      </div>

      <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-emerald-100/90 uppercase">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
        <span>{tzLabel}</span>
      </div>
    </Link>
  );
}

function renderWeatherIcon(code: number, size = 18) {
  if (code >= 51)
    return <CloudRain size={size} weight="duotone" className="text-current" />;
  if (code >= 2 && code <= 3)
    return <Cloud size={size} weight="duotone" className="text-current" />;
  if (code === 1)
    return <CloudSun size={size} weight="duotone" className="text-current" />;
  return <Sun size={size} weight="duotone" className="text-current" />;
}

function describeWeatherCode(code: number): string {
  if (code >= 80) return 'Hujan Lebat';
  if (code >= 61) return 'Hujan';
  if (code >= 51) return 'Gerimis';
  if (code >= 2 && code <= 3) return 'Berawan';
  if (code === 1) return 'Cerah Berawan';
  return 'Cerah';
}

/**
 * Komponen Bottom Sheet dengan Gesture Swipe-Down untuk menutup di Mobile
 */
function SwipeableSheet({
  open,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) setDragY(0);
  }, [open]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const diff = e.touches[0].clientY - startYRef.current;
    if (diff > 0) setDragY(diff);
  };

  const handleTouchEnd = () => {
    if (dragY > 95) {
      triggerHaptic(10);
      onClose();
    }
    setDragY(0);
    startYRef.current = null;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-[2px] p-0 sm:p-4 transition-opacity"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY > 0 ? 'none' : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className={`w-full ${maxWidthClass} rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[86dvh] overflow-y-auto`}
      >
        {/* Drag Handle (Swipe area di mobile) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex justify-center py-2 -mt-1 mb-2 touch-none cursor-grab active:cursor-grabbing"
        >
          <div className="h-1.5 w-11 rounded-full bg-stone-300" />
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Item Agenda dengan Gesture Swipe-to-Complete (Geser ke kanan = Selesai/Batal)
 */
function SwipeableActivityRow({
  act,
  onToggle,
}: {
  act: LocalFamilyActivity;
  onToggle: (act: LocalFamilyActivity) => void;
}) {
  const startXRef = useRef<number | null>(null);
  const [offsetX, setOffsetX] = useState(0);

  const categoryTag =
    act.activity_type === 'meal_plan'
      ? 'Menu'
      : act.activity_type === 'kid_chore'
      ? `+${act.reward_points} ⭐`
      : 'Jadwal';

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null) return;
    const diff = e.touches[0].clientX - startXRef.current;
    if (diff > 0 && diff < 110) setOffsetX(diff);
  };

  const handleTouchEnd = () => {
    if (offsetX > 65) {
      triggerHaptic(14);
      onToggle(act);
    }
    setOffsetX(0);
    startXRef.current = null;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#EBF3EF]">
      {/* Latar indikator saat digeser */}
      <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-[#2F5249] text-xs font-bold gap-1.5">
        <Check size={16} weight="bold" />
        <span>{act.is_completed ? 'Batal' : 'Selesai'}</span>
      </div>

      <button
        type="button"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => {
          triggerHaptic(10);
          onToggle(act);
        }}
        style={{
          transform: offsetX > 0 ? `translateX(${offsetX}px)` : undefined,
          transition:
            offsetX > 0 ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className="relative w-full flex items-center justify-between gap-3 rounded-2xl bg-[#F6F5F1] hover:bg-[#EEEDE8] px-4 py-3 text-left transition-colors cursor-pointer active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          {act.is_completed ? (
            <CheckCircle
              size={22}
              weight="fill"
              className="text-[#3B665A] shrink-0"
            />
          ) : (
            <Circle
              size={22}
              weight="regular"
              className="text-stone-300 shrink-0"
            />
          )}
          <span
            className={`text-sm font-medium truncate ${
              act.is_completed
                ? 'line-through text-stone-400'
                : 'text-stone-800'
            }`}
          >
            {act.title}
          </span>
        </div>

        <span className="text-[11px] font-medium text-stone-500 shrink-0">
          {categoryTag}
        </span>
      </button>
    </div>
  );
}

export default function BerandaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Pull-to-refresh state
  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);

  // Popup Ajak Anggota Keluarga (jika masih 1 orang)
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Kustomisasi Shortcut Beranda
  const [pinnedShortcutIds, setPinnedShortcutIds] = useState<string[]>(
    DEFAULT_PARENT_SHORTCUT_IDS
  );
  const [showAllShortcutsModal, setShowAllShortcutsModal] = useState(false);

  // Lokasi & Cuaca Real-Time
  const { weather, loading: weatherLoading, refreshWeather } = useAutoWeather();

  // Detail Cuaca Per Jam & Besok
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  const [weatherTab, setWeatherTab] = useState<'hourly' | 'tomorrow'>('hourly');
  const [extendedWeather, setExtendedWeather] =
    useState<ExtendedWeatherDetail | null>(null);
  const [loadingExtendedWeather, setLoadingExtendedWeather] = useState(false);

  // Pos anggaran
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );
  const [totalMonthlyLimit, setTotalMonthlyLimit] = useState<number>(0);

  // Quick Action Menu & Modal Tambah Cepat
  const [showFabMenu, setShowFabMenu] = useState(false);
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [quickItem, setQuickItem] = useState('');
  const [quickCategory, setQuickCategory] = useState('dapur');
  const [quickPrice, setQuickPrice] = useState<number>(0);
  const [quickUnit, setQuickUnit] = useState<string>('pcs');
  const [quickAffiliateUrl, setQuickAffiliateUrl] = useState<string | undefined>(
    undefined
  );
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    let activeMemberId = '';
    let isKid = false;

    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) {
      try {
        const parsed: MemberProfile = JSON.parse(raw);
        setProfile(parsed);
        activeMemberId = parsed.memberId || '';
        const normalizedRole = (parsed.role || '').trim().toLowerCase();
        isKid = normalizedRole === 'kid' || normalizedRole === 'anak';

        const pockets = getFamilyActivePockets(parsed.familyId);
        setActivePockets(pockets);
        if (pockets.length > 0) setQuickCategory(pockets[0].key);

        const savedLimits = localStorage.getItem(
          `sakeena_pocket_limits_${parsed.familyId}`
        );
        const limitsMap: Record<string, number> = savedLimits
          ? JSON.parse(savedLimits)
          : {};
        const totalLimit = pockets.reduce(
          (sum, p) => sum + (limitsMap[p.key] ?? p.defaultLimit),
          0
        );
        setTotalMonthlyLimit(totalLimit);
      } catch {
        // Abaikan jika JSON rusak
      }
    }

    const defaultForRole = isKid
      ? DEFAULT_KID_SHORTCUT_IDS
      : DEFAULT_PARENT_SHORTCUT_IDS;

    const primaryKey = getShortcutStorageKey(activeMemberId);
    const fallbackKey = getShortcutStorageKey();
    const savedShortcuts =
      localStorage.getItem(primaryKey) || localStorage.getItem(fallbackKey);

    if (savedShortcuts) {
      try {
        const parsedIds: string[] = JSON.parse(savedShortcuts);
        const validIds = parsedIds
          .filter((id) => {
            const found = ALL_SHORTCUTS.find((s) => s.id === id);
            if (!found) return false;
            if (isKid && found.parentOnly) return false;
            return true;
          })
          .slice(0, MAX_HOME_SHORTCUTS);

        if (validIds.length > 0) {
          setPinnedShortcutIds(validIds);
          return;
        }
      } catch {
        // Gunakan default jika JSON rusak
      }
    }

    setPinnedShortcutIds(defaultForRole);
  }, []);

  // Cek apakah anggota keluarga masih 1 orang → tampilkan popup undang
  useEffect(() => {
    if (!profile?.familyId || !profile?.inviteCode) return;

    const normalizedRole = (profile.role || '').trim().toLowerCase();
    if (normalizedRole === 'kid' || normalizedRole === 'anak') return;

    const dismissKey = `sakeena_invite_nudge_dismissed_${profile.familyId}`;
    if (sessionStorage.getItem(dismissKey) === '1') return;

    let cancelled = false;
    const checkSoloFamily = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      try {
        const { count, error } = await supabase
          .from('family_members')
          .select('id', { count: 'exact', head: true })
          .eq('family_id', profile.familyId);

        if (!cancelled && !error && count === 1) {
          setShowInviteModal(true);
        }
      } catch {
        // Abaikan jika gagal memuat jumlah anggota
      }
    };

    checkSoloFamily();
    return () => {
      cancelled = true;
    };
  }, [profile?.familyId, profile?.inviteCode, profile?.role]);

  useEffect(() => {
    let cancelled = false;
    const loadCloudShortcutPrefs = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        const cloudShortcuts = user.user_metadata?.home_shortcuts;
        if (Array.isArray(cloudShortcuts) && cloudShortcuts.length > 0) {
          const normalizedRole = (profile?.role || '').trim().toLowerCase();
          const isKid = normalizedRole === 'kid' || normalizedRole === 'anak';

          const validIds = cloudShortcuts
            .filter((id: unknown): id is string => {
              if (typeof id !== 'string') return false;
              const found = ALL_SHORTCUTS.find((s) => s.id === id);
              if (!found) return false;
              if (isKid && found.parentOnly) return false;
              return true;
            })
            .slice(0, MAX_HOME_SHORTCUTS);

          if (validIds.length > 0 && !cancelled) {
            setPinnedShortcutIds(validIds);
            localStorage.setItem(
              getShortcutStorageKey(profile?.memberId || user.id),
              JSON.stringify(validIds)
            );
            localStorage.setItem(
              getShortcutStorageKey(),
              JSON.stringify(validIds)
            );
          }
        }
      } catch {
        // Tetap gunakan localStorage jika offline
      }
    };

    loadCloudShortcutPrefs();
    return () => {
      cancelled = true;
    };
  }, [profile?.memberId, profile?.role]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const handleCloseInviteModal = () => {
    if (profile?.familyId) {
      sessionStorage.setItem(
        `sakeena_invite_nudge_dismissed_${profile.familyId}`,
        '1'
      );
    }
    setShowInviteModal(false);
  };

  const handleCopyInviteCode = async () => {
    if (!profile?.inviteCode) return;
    triggerHaptic(10);
    try {
      await navigator.clipboard.writeText(profile.inviteCode);
      setCopiedInvite(true);
      showToast('Kode undangan disalin');
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      showToast(`Kode: ${profile.inviteCode}`);
    }
  };

  const handleShareWhatsApp = () => {
    if (!profile?.inviteCode) return;
    triggerHaptic(10);
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const text = `Assalamu'alaikum, yuk gabung ke ruang keluarga *${profile.familyName}* di Sakeena!\n\nKode Undangan: *${profile.inviteCode}*\nDaftar di: ${origin}/register`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  // Handler Pull-to-Refresh
  const handlePullTouchStart = (e: React.TouchEvent) => {
    if (typeof window !== 'undefined' && window.scrollY <= 2) {
      pullStartYRef.current = e.touches[0].clientY;
    }
  };

  const handlePullTouchMove = (e: React.TouchEvent) => {
    if (pullStartYRef.current === null || isRefreshingAll) return;
    const diff = e.touches[0].clientY - pullStartYRef.current;
    if (diff > 0) {
      setPullDistance(Math.min(72, diff * 0.45));
    }
  };

  const handlePullTouchEnd = async () => {
    if (pullDistance >= 52 && !isRefreshingAll) {
      triggerHaptic(15);
      setIsRefreshingAll(true);
      setPullDistance(0);
      pullStartYRef.current = null;
      refreshWeather();
      setExtendedWeather(null);
      if (profile?.familyId) {
        await syncEngine.syncAll(profile.familyId);
      }
      showToast('Data & cuaca diperbarui');
      setTimeout(() => setIsRefreshingAll(false), 600);
      return;
    }
    setPullDistance(0);
    pullStartYRef.current = null;
  };

  const isKidRole = useMemo(() => {
    const normalized = (profile?.role || '').trim().toLowerCase();
    return normalized === 'kid' || normalized === 'anak';
  }, [profile?.role]);

  const resolvedShortcuts = useMemo(() => {
    return ALL_SHORTCUTS.filter((item) => !(isKidRole && item.parentOnly)).map(
      (item) => {
        if (!item.adaptiveBook) return item;
        return {
          ...item,
          label: isKidRole ? 'Cerita & Audio' : 'Buku & Audio',
          shortMobile: isKidRole ? 'Cerita' : 'Buku',
          desc: isKidRole ? 'Cerita & dongeng anak' : 'Bacaan & cerita',
          icon: isKidRole ? Headphones : BookOpen,
        };
      }
    );
  }, [isKidRole]);

  const homeShortcuts = useMemo(() => {
    return pinnedShortcutIds
      .map((id) => resolvedShortcuts.find((s) => s.id === id))
      .filter((s): s is ShortcutDefinition => Boolean(s))
      .slice(0, MAX_HOME_SHORTCUTS);
  }, [pinnedShortcutIds, resolvedShortcuts]);

  const persistShortcutPreferences = useCallback(
    async (nextIds: string[]) => {
      setPinnedShortcutIds(nextIds);
      localStorage.setItem(
        getShortcutStorageKey(profile?.memberId),
        JSON.stringify(nextIds)
      );
      localStorage.setItem(getShortcutStorageKey(), JSON.stringify(nextIds));

      if (typeof navigator !== 'undefined' && navigator.onLine) {
        try {
          await supabase.auth.updateUser({
            data: { home_shortcuts: nextIds },
          });
        } catch {
          // Cache lokal sudah tersimpan
        }
      }
    },
    [profile?.memberId]
  );

  const handleTogglePinShortcut = async (shortcutId: string) => {
    triggerHaptic(10);
    const exists = pinnedShortcutIds.includes(shortcutId);
    let nextIds: string[];

    if (exists) {
      if (pinnedShortcutIds.length <= 1) {
        showToast('Minimal 1 pintasan harus tampil');
        return;
      }
      nextIds = pinnedShortcutIds.filter((id) => id !== shortcutId);
      showToast('Pintasan dilepas');
    } else {
      if (pinnedShortcutIds.length >= MAX_HOME_SHORTCUTS) {
        showToast(`Maksimal ${MAX_HOME_SHORTCUTS} pintasan`);
        return;
      }
      nextIds = [...pinnedShortcutIds, shortcutId];
      showToast('Pintasan disematkan');
    }

    await persistShortcutPreferences(nextIds);
  };

  const handleResetDefaultShortcuts = async () => {
    triggerHaptic(10);
    const defaults = isKidRole
      ? DEFAULT_KID_SHORTCUT_IDS
      : DEFAULT_PARENT_SHORTCUT_IDS;
    await persistShortcutPreferences(defaults);
    showToast('Pintasan direset ke bawaan');
  };

  const loadExtendedWeather = async () => {
    if (loadingExtendedWeather) return;
    setLoadingExtendedWeather(true);

    try {
      let lat = -7.7325;
      let lon = 110.3822;

      const rawWeatherCache = localStorage.getItem('sakeena_weather_cache');
      if (rawWeatherCache) {
        try {
          const parsedCache = JSON.parse(rawWeatherCache);
          if (typeof parsedCache.lat === 'number') lat = parsedCache.lat;
          if (typeof parsedCache.lon === 'number') lon = parsedCache.lon;
        } catch {
          // Default Sleman
        }
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal memuat detail cuaca');
      const data = await res.json();

      const nowLocalHour = getLocalHourPrefix();
      const times: string[] = data?.hourly?.time || [];
      const temps: number[] = data?.hourly?.temperature_2m || [];
      const codes: number[] = data?.hourly?.weather_code || [];
      const probs: number[] = data?.hourly?.precipitation_probability || [];
      const humidities: number[] = data?.hourly?.relative_humidity_2m || [];

      let startIdx = times.findIndex((t) => t.slice(0, 13) >= nowLocalHour);
      if (startIdx < 0) startIdx = 0;

      const hourlySlice: HourlyForecastItem[] = [];
      for (let i = startIdx; i < Math.min(times.length, startIdx + 18); i++) {
        const hourStr = times[i]?.split('T')[1]?.slice(0, 5) || '--:--';
        hourlySlice.push({
          timeLabel: i === startIdx ? 'Sekarang' : hourStr,
          temp: Math.round(temps[i] ?? 27),
          code: codes[i] ?? 1,
          rainProb: Math.round(probs[i] ?? 0),
        });
      }

      const tomorrowDateStr: string | undefined = data?.daily?.time?.[1];
      let tomorrowData: TomorrowForecast | null = null;

      if (tomorrowDateStr) {
        const dObj = new Date(`${tomorrowDateStr}T00:00:00`);
        const dateLabel = dObj.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        });

        const pickHourSlot = (targetHour: string, label: string) => {
          const idx = times.findIndex(
            (t) => t === `${tomorrowDateStr}T${targetHour}`
          );
          return {
            label,
            temp: Math.round(idx >= 0 ? temps[idx] : 27),
            code: idx >= 0 ? codes[idx] : 1,
          };
        };

        tomorrowData = {
          dateLabel,
          tempMin: Math.round(data?.daily?.temperature_2m_min?.[1] ?? 23),
          tempMax: Math.round(data?.daily?.temperature_2m_max?.[1] ?? 31),
          code: data?.daily?.weather_code?.[1] ?? 1,
          rainProbMax: Math.round(
            data?.daily?.precipitation_probability_max?.[1] ?? 20
          ),
          slots: [
            pickHourSlot('07:00', 'Pagi'),
            pickHourSlot('13:00', 'Siang'),
            pickHourSlot('17:00', 'Sore'),
            pickHourSlot('21:00', 'Malam'),
          ],
        };
      }

      setExtendedWeather({
        humidity: humidities[startIdx],
        hourly: hourlySlice,
        tomorrow: tomorrowData,
      });
    } catch {
      // Fallback jika offline
    } finally {
      setLoadingExtendedWeather(false);
    }
  };

  const handleOpenWeatherDetail = (
    initialTab: 'hourly' | 'tomorrow' = 'hourly'
  ) => {
    triggerHaptic(8);
    setWeatherTab(initialTab);
    setShowWeatherModal(true);
    if (!extendedWeather) {
      loadExtendedWeather();
    }
  };

  const familyId = profile?.familyId || '';
  const todayStr = getLocalDateString();
  const currentMonthPrefix = todayStr.slice(0, 7);

  const activeShoppingItems = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const items = await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter((item) => !item.deleted_at && item.status !== 'purchased')
        .toArray();
      return items.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    },
    [familyId],
    []
  );

  const catalogProducts = useLiveQuery(
    async () =>
      await localDB.catalog_items
        .filter((c) => c.item_type === 'product')
        .toArray(),
    [],
    []
  );

  const monthlyFinance = useLiveQuery(
    async () => {
      if (!familyId) return { expense: 0, income: 0 };
      const txs = await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter(
          (tx) =>
            !tx.deleted_at && tx.transaction_date.startsWith(currentMonthPrefix)
        )
        .toArray();

      let expense = 0;
      let income = 0;
      for (const tx of txs) {
        const val = Number(tx.amount || 0);
        if (tx.type === 'income') income += val;
        else expense += val;
      }
      return { expense, income };
    },
    [familyId, currentMonthPrefix],
    { expense: 0, income: 0 }
  );

  const todayActivities = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter((act) => !act.deleted_at && act.scheduled_date === todayStr)
        .toArray();
    },
    [familyId, todayStr],
    []
  );

  const suggestions = useMemo(() => {
    const q = quickItem.trim().toLowerCase();
    if (q.length < 2) return [];
    return catalogProducts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shopee_keyword.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [quickItem, catalogProducts]);

  const handleSelectSuggestion = (item: LocalCatalogItem) => {
    setQuickItem(item.name);
    const validPocket = activePockets.some((p) => p.key === item.category)
      ? item.category
      : activePockets[0]?.key || 'dapur';
    setQuickCategory(validPocket);
    setQuickPrice(Number(item.estimated_price || 0));
    setQuickUnit(item.default_unit || 'pcs');
    setQuickAffiliateUrl(item.shopee_affiliate_url || undefined);
    setShowSuggestions(false);
  };

  const handleQuickAddShopping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickItem.trim() || !profile) return;

    triggerHaptic(12);
    const cleanName = quickItem.trim();
    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: cleanName,
      category: quickCategory,
      quantity: 1,
      unit: quickUnit,
      estimated_price: quickPrice,
      status: isKidRole ? 'requested' : 'approved',
      marketplace_keyword: sanitizeShopeeKeyword(cleanName),
      affiliate_url: quickAffiliateUrl,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setQuickItem('');
    setQuickPrice(0);
    setQuickUnit('pcs');
    setQuickAffiliateUrl(undefined);
    setShowSuggestions(false);
    setShowQuickModal(false);
    showToast(`"${cleanName}" ditambahkan`);
    syncEngine.syncAll(profile.familyId);
  };

  const handleToggleTodayActivity = async (act: LocalFamilyActivity) => {
    if (!profile) return;
    await localDB.family_activities.update(act.id, {
      is_completed: !act.is_completed,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  };

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, []);

  if (!profile) return null;

  const completedTodayCount = todayActivities.filter(
    (a) => a.is_completed
  ).length;
  const budgetUsagePct =
    totalMonthlyLimit > 0
      ? Math.min(
          100,
          Math.round((monthlyFinance.expense / totalMonthlyLimit) * 100)
        )
      : 0;

  return (
    <div
      onTouchStart={handlePullTouchStart}
      onTouchMove={handlePullTouchMove}
      onTouchEnd={handlePullTouchEnd}
      className="max-w-6xl mx-auto space-y-5 md:space-y-6 pb-8 antialiased"
    >
      {/* Indikator Pull-to-Refresh Mobile */}
      {(pullDistance > 12 || isRefreshingAll) && (
        <div
          className="md:hidden flex items-center justify-center overflow-hidden transition-all"
          style={{ height: isRefreshingAll ? 36 : pullDistance * 0.55 }}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#3B665A] shadow-sm border border-stone-200/80">
            <ArrowsClockwise
              size={13}
              weight="bold"
              className={
                isRefreshingAll || pullDistance >= 52 ? 'animate-spin' : ''
              }
            />
            <span>
              {isRefreshingAll
                ? 'Menyegarkan...'
                : pullDistance >= 52
                ? 'Lepas untuk segarkan'
                : 'Tarik ke bawah'}
            </span>
          </div>
        </div>
      )}

      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO CARD */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 lg:p-8 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col md:flex-row md:items-stretch md:justify-between gap-4 lg:gap-7">
          {/* Kolom Kiri Hero */}
          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-left">
                <p className="text-xs font-medium text-emerald-100/85">
                  {formattedToday}
                </p>
                <h1 className="mt-1 text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-snug">
                  {getGreeting()}, {profile.fullName}
                </h1>

                <div className="mt-2 flex items-center justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      refreshWeather();
                      setExtendedWeather(null);
                      showToast('Memperbarui cuaca...');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-white transition-colors cursor-pointer max-w-full"
                  >
                    <MapPin size={14} weight="fill" className="shrink-0 text-emerald-200" />
                    <span className="truncate">{weather.locationName}</span>
                    <ArrowsClockwise
                      size={12}
                      weight="bold"
                      className={`shrink-0 text-white/75 ${
                        weatherLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="md:hidden">
                <LiveDigitalClock variant="mobile" />
              </div>
            </div>

            {/* Quick Actions Tablet & Desktop */}
            <div className="hidden md:flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowQuickModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2 text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <Plus size={14} weight="bold" />
                <span>{isKidRole ? 'Titip Beli' : 'Catat Belanja'}</span>
              </button>

              <Link
                href="/keluarga"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 text-white border border-white/15 px-4 py-2 text-xs font-semibold transition-all active:scale-95"
              >
                <CalendarPlus size={14} weight="bold" />
                <span>Jadwal</span>
              </Link>

              <Link
                href="/jurnal"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 text-white border border-white/15 px-4 py-2 text-xs font-semibold transition-all active:scale-95"
              >
                <PencilSimple size={14} weight="bold" />
                <span>Jurnal</span>
              </Link>
            </div>
          </div>

          {/* Kolom Kanan Hero: Jam + Cuaca */}
          <div className="md:w-[320px] lg:w-[375px] xl:w-[400px] shrink-0 flex flex-col justify-between gap-2.5">
            <div className="hidden md:block">
              <LiveDigitalClock variant="desktop" />
            </div>

            <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 px-4 py-3 space-y-2">
              <div className="grid grid-cols-4 gap-2 text-center text-white/95">
                {weather.slots.map((slot) => (
                  <div
                    key={slot.label}
                    className="flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-[11px] text-white/80">
                      {slot.label}
                    </span>
                    {renderWeatherIcon(slot.code, 18)}
                    <span className="text-sm font-bold text-white tabular-nums">
                      {slot.temp}°
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleOpenWeatherDetail('hourly')}
                  className="inline-flex items-center gap-1 text-white/85 hover:text-white font-semibold cursor-pointer"
                >
                  <span>Per jam</span>
                  <CaretRight size={12} weight="bold" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenWeatherDetail('tomorrow')}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-0.5 text-white font-semibold transition-colors cursor-pointer"
                >
                  <span>Besok</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PINTASAN FITUR (GRID 4x2) */}
      <section aria-label="Pintasan Fitur">
        {/* Mobile */}
        <div className="grid grid-cols-4 gap-x-2 gap-y-3.5 px-0.5 md:hidden">
          {homeShortcuts.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => triggerHaptic(6)}
                className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition-transform"
              >
                <div
                  className={`flex h-13 w-13 items-center justify-center rounded-[18px] ${item.bg} text-white shadow-xs`}
                >
                  <IconComp size={24} weight="duotone" />
                </div>
                <span className="text-[11px] font-semibold text-stone-700 leading-tight">
                  {item.shortMobile}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setShowAllShortcutsModal(true);
            }}
            className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition-transform cursor-pointer"
          >
            <div className="flex h-13 w-13 items-center justify-center rounded-[18px] bg-white border border-stone-200/80 text-[#2F5249] shadow-xs">
              <SquaresFour size={24} weight="duotone" />
            </div>
            <span className="text-[11px] font-semibold text-stone-700 leading-tight">
              Lainnya
            </span>
          </button>
        </div>

        {/* Desktop */}
        <div className="hidden md:grid md:grid-cols-4 gap-3.5">
          {homeShortcuts.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 border border-stone-200/70 hover:border-[#3B665A]/40 transition-all active:scale-[0.98]"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.bg} text-white shrink-0`}
                >
                  <IconComp size={22} weight="duotone" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-800 truncate">
                    {item.label}
                  </p>
                  <p className="text-xs text-stone-500 truncate">{item.desc}</p>
                </div>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setShowAllShortcutsModal(true)}
            className="group flex items-center gap-3.5 rounded-2xl bg-white/60 hover:bg-white p-3.5 border border-dashed border-stone-300 hover:border-[#3B665A] text-left transition-all cursor-pointer active:scale-[0.98]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6F5F1] text-[#2F5249] shrink-0">
              <SquaresFour size={22} weight="duotone" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-stone-800 truncate">
                Lainnya ({resolvedShortcuts.length})
              </p>
              <p className="text-xs text-stone-500 truncate">Atur pintasan</p>
            </div>
          </button>
        </div>
      </section>

      {/* 3. BENTO GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        <div className="lg:col-span-7 space-y-5 lg:space-y-6">
          {/* Agenda Hari Ini */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/70">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900">
                Agenda Hari Ini
              </h2>

              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F6F5F1] px-3 py-1 text-[11px] font-semibold text-stone-600">
                  {completedTodayCount}/{todayActivities.length}
                </span>
                <Link
                  href="/keluarga"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F5F1] hover:bg-[#EBF3EF] text-[#2F5249] transition-colors active:scale-95"
                  title="Tambah jadwal"
                >
                  <Plus size={16} weight="bold" />
                </Link>
              </div>
            </div>

            {todayActivities.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F5F1] py-7 px-4 text-center">
                <p className="text-xs text-stone-500">
                  Belum ada agenda hari ini.
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  {!isKidRole && (
                    <Link
                      href="/dapur"
                      className="rounded-full bg-white border border-stone-200/80 px-4 py-1.5 text-xs font-semibold text-[#3B665A] hover:bg-[#EBF3EF]"
                    >
                      Menu Dapur
                    </Link>
                  )}
                  <Link
                    href="/jurnal"
                    className="rounded-full bg-white border border-stone-200/80 px-4 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                  >
                    Tulis Jurnal
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {todayActivities.slice(0, 6).map((act) => (
                  <SwipeableActivityRow
                    key={act.id}
                    act={act}
                    onToggle={handleToggleTodayActivity}
                  />
                ))}
                <p className="md:hidden text-[10px] text-stone-400 text-center pt-1">
                  Geser kanan item untuk menandai selesai
                </p>
              </div>
            )}
          </section>

          {/* Kebutuhan Belanja */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/70">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-base font-bold text-stone-900">
                {isKidRole ? 'Titipan Belanja' : 'Daftar Belanja'}
              </h2>
              {!isKidRole && (
                <Link
                  href="/belanja"
                  className="text-xs font-semibold text-[#3B665A] hover:underline"
                >
                  Semua ({activeShoppingItems.length})
                </Link>
              )}
            </div>

            {activeShoppingItems.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F5F1] py-6 px-4 text-center">
                <p className="text-xs text-stone-500">Keranjang kosong.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeShoppingItems.slice(0, 4).map((item) => {
                  const shopeeUrl = buildShopeeAffiliateUrl(
                    item.marketplace_keyword || item.item_name,
                    item.affiliate_url,
                    item.category
                  );

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F5F1] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-800 truncate">
                          {item.item_name}
                        </p>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {item.quantity} {item.unit} • {item.category}
                        </p>
                      </div>

                      {!isKidRole && (
                        <a
                          href={shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A] px-3 py-1.5 text-xs font-semibold text-[#3B665A] transition-colors shrink-0 active:scale-95"
                        >
                          <span>Beli</span>
                          <ArrowSquareOut size={13} weight="bold" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Kolom Kanan Bento */}
        <div className="lg:col-span-5 space-y-5 lg:space-y-6">
          <SakeenaTrackerWidget />

          {!isKidRole && (
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
              <Link
                href="/keuangan"
                className="rounded-[24px] bg-white p-5 border border-stone-200/70 hover:border-[#3B665A]/40 transition-colors active:scale-[0.98]"
              >
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Bulan Ini</span>
                  <span className="rounded-full bg-[#EBF3EF] px-2.5 py-0.5 text-[11px] font-bold text-[#3B665A]">
                    {budgetUsagePct}%
                  </span>
                </div>
                <p className="mt-2 text-lg sm:text-xl font-bold text-stone-900 tabular-nums">
                  Rp {monthlyFinance.expense.toLocaleString('id-ID')}
                </p>
                <div className="mt-3 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#3B665A] transition-all"
                    style={{ width: `${budgetUsagePct}%` }}
                  />
                </div>
              </Link>

              <Link
                href="/belanja"
                className="rounded-[24px] bg-white p-5 border border-stone-200/70 hover:border-[#3B665A]/40 transition-colors flex flex-col justify-between active:scale-[0.98]"
              >
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Antrean Belanja</span>
                  <ArrowUpRight size={16} weight="bold" className="text-stone-400" />
                </div>
                <p className="mt-2 text-lg sm:text-xl font-bold text-stone-900">
                  {activeShoppingItems.length}{' '}
                  <span className="text-xs font-medium text-stone-500">
                    item
                  </span>
                </p>
              </Link>
            </div>
          )}

          {/* Quick Add Desktop */}
          <div className="hidden lg:block rounded-[26px] bg-white p-6 border border-stone-200/70">
            <h2 className="text-base font-bold text-stone-900">
              {isKidRole ? 'Titip Kebutuhan' : 'Catat Cepat'}
            </h2>

            <form onSubmit={handleQuickAddShopping} className="mt-3.5 space-y-3">
              <div className="relative">
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder={
                    isKidRole ? 'Buku tulis, susu...' : 'Beras 5kg, telur...'
                  }
                  value={quickItem}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  onChange={(e) => {
                    setQuickItem(e.target.value);
                    setQuickPrice(0);
                    setQuickAffiliateUrl(undefined);
                    setShowSuggestions(true);
                  }}
                  className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                    {suggestions.map((sug) => (
                      <button
                        key={sug.id}
                        type="button"
                        onMouseDown={() => handleSelectSuggestion(sug)}
                        className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-[#F6F5F1] border-b border-stone-100 last:border-b-0 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-semibold text-stone-800">
                            {sug.name}
                          </p>
                          <p className="text-[11px] text-stone-500 capitalize">
                            {sug.category} • {sug.default_unit}
                          </p>
                        </div>
                        {!isKidRole && (
                          <span className="text-xs font-bold text-[#3B665A]">
                            ~Rp{' '}
                            {Number(sug.estimated_price).toLocaleString('id-ID')}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-700 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                >
                  {activePockets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 text-xs font-bold text-white transition-all active:scale-95 cursor-pointer"
                >
                  <Plus size={14} weight="bold" />
                  <span>{isKidRole ? 'Titip' : 'Tambah'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* BACKDROP & FAB MOBILE */}
      {showFabMenu && (
        <div
          onClick={() => setShowFabMenu(false)}
          className="md:hidden fixed inset-0 z-30 bg-stone-900/20 backdrop-blur-[1px]"
        />
      )}

      <div className="md:hidden fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2">
        {showFabMenu && (
          <div className="flex flex-col items-end gap-2 mb-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowFabMenu(false);
                setShowQuickModal(true);
              }}
              className="inline-flex items-center gap-2.5 rounded-full bg-white border border-stone-200/80 pl-4 pr-2 py-1.5 text-xs font-semibold text-stone-800 shadow-lg active:scale-95 cursor-pointer"
            >
              <span>{isKidRole ? 'Titip Beli' : 'Catat Belanja'}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF3EF] text-[#3B665A]">
                <ShoppingBag size={16} weight="duotone" />
              </span>
            </button>

            <Link
              href="/keluarga"
              onClick={() => setShowFabMenu(false)}
              className="inline-flex items-center gap-2.5 rounded-full bg-white border border-stone-200/80 pl-4 pr-2 py-1.5 text-xs font-semibold text-stone-800 shadow-lg active:scale-95"
            >
              <span>Tambah Jadwal</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <CalendarPlus size={16} weight="duotone" />
              </span>
            </Link>

            <Link
              href="/jurnal"
              onClick={() => setShowFabMenu(false)}
              className="inline-flex items-center gap-2.5 rounded-full bg-white border border-stone-200/80 pl-4 pr-2 py-1.5 text-xs font-semibold text-stone-800 shadow-lg active:scale-95"
            >
              <span>Tulis Jurnal</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-700">
                <PencilSimple size={16} weight="duotone" />
              </span>
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            setShowFabMenu((prev) => !prev);
          }}
          aria-label="Aksi cepat"
          className={`flex h-13 w-13 items-center justify-center rounded-full bg-[#3B665A] hover:bg-[#31554B] text-white shadow-lg shadow-[#3B665A]/30 transition-all duration-200 active:scale-95 cursor-pointer ${
            showFabMenu ? 'rotate-45 bg-[#2D4E45]' : ''
          }`}
        >
          <Plus size={24} weight="bold" />
        </button>
      </div>

      {/* POPUP: AJAK ANGGOTA KELUARGA (Jika member masih 1 orang) */}
      <SwipeableSheet
        open={showInviteModal}
        onClose={handleCloseInviteModal}
        maxWidthClass="max-w-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A]">
            <UsersThree size={24} weight="duotone" />
          </div>
          <button
            type="button"
            onClick={handleCloseInviteModal}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <div className="mt-4">
          <h3 className="text-lg font-bold text-stone-900 leading-snug">
            Undang Pasangan & Keluarga
          </h3>
          <p className="mt-1.5 text-xs text-stone-500 leading-relaxed">
            Saat ini baru Anda yang tergabung di{' '}
            <span className="font-semibold text-stone-700">
              {profile.familyName}
            </span>
            . Bagikan kode ini agar jadwal, belanja, dan catatan tersinkron bersama.
          </p>
        </div>

        <div className="mt-4 rounded-2xl bg-[#F6F5F1] border border-stone-200/80 px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              Kode Undangan
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tracking-[0.22em] text-[#2F5249]">
              {profile.inviteCode}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyInviteCode}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200 hover:border-[#3B665A] px-3.5 py-2 text-xs font-bold text-[#2F5249] shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
          >
            {copiedInvite ? (
              <Check size={14} weight="bold" className="text-[#3B665A]" />
            ) : (
              <Copy size={14} weight="bold" />
            )}
            <span>{copiedInvite ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <WhatsappLogo size={18} weight="fill" />
            <span>Bagikan ke WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleCloseInviteModal}
            className="w-full min-h-[42px] rounded-full text-xs font-semibold text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            Nanti Saja
          </button>
        </div>
      </SwipeableSheet>

      {/* BOTTOM SHEET: SEMUA PINTASAN */}
      <SwipeableSheet
        open={showAllShortcutsModal}
        onClose={() => setShowAllShortcutsModal(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <h3 className="text-base font-bold text-stone-900">Semua Fitur</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Tersemat {pinnedShortcutIds.length}/{MAX_HOME_SHORTCUTS} di beranda
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllShortcutsModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer shrink-0"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {resolvedShortcuts.map((item) => {
            const IconComp = item.icon;
            const isPinned = pinnedShortcutIds.includes(item.id);

            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl p-3 border transition-colors ${
                  isPinned
                    ? 'bg-[#EBF3EF]/60 border-[#3B665A]/25'
                    : 'bg-[#F6F5F1] border-transparent'
                }`}
              >
                <Link
                  href={item.href}
                  onClick={() => setShowAllShortcutsModal(false)}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.bg} text-white shrink-0`}
                  >
                    <IconComp size={20} weight="duotone" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-800 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">
                      {item.desc}
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => handleTogglePinShortcut(item.id)}
                  title={isPinned ? 'Lepas' : 'Sematkan'}
                  className={`p-2 rounded-full border transition-colors cursor-pointer shrink-0 active:scale-95 ${
                    isPinned
                      ? 'bg-[#3B665A] text-white border-[#3B665A]'
                      : 'bg-white text-stone-400 border-stone-200 hover:text-[#3B665A]'
                  }`}
                >
                  <PushPin size={14} weight={isPinned ? 'fill' : 'regular'} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl bg-[#F6F5F1] p-3 flex items-center justify-between gap-2.5 text-[11px] text-stone-600">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkle size={15} weight="fill" className="text-[#3B665A] shrink-0" />
            <span>Tersimpan otomatis ke akun.</span>
          </div>

          <button
            type="button"
            onClick={handleResetDefaultShortcuts}
            className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 px-3 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer shrink-0 active:scale-95"
          >
            <ArrowCounterClockwise size={12} weight="bold" />
            <span>Reset</span>
          </button>
        </div>
      </SwipeableSheet>

      {/* BOTTOM SHEET: DETAIL CUACA */}
      <SwipeableSheet
        open={showWeatherModal}
        onClose={() => setShowWeatherModal(false)}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-stone-900">
              Prakiraan Cuaca
            </h3>
            <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin size={13} weight="fill" className="text-[#3B665A] shrink-0" />
              <span className="truncate">{weather.locationName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowWeatherModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer shrink-0"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <div className="mt-3.5 inline-flex w-full rounded-full bg-[#F6F5F1] p-1">
          <button
            type="button"
            onClick={() => setWeatherTab('hourly')}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              weatherTab === 'hourly'
                ? 'bg-white text-[#2F5249] shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Per Jam
          </button>
          <button
            type="button"
            onClick={() => setWeatherTab('tomorrow')}
            className={`flex-1 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              weatherTab === 'tomorrow'
                ? 'bg-white text-[#2F5249] shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Besok
          </button>
        </div>

        {loadingExtendedWeather ? (
          <div className="py-10 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
            <ArrowsClockwise size={16} weight="bold" className="animate-spin text-[#3B665A]" />
            <span>Memuat cuaca...</span>
          </div>
        ) : weatherTab === 'hourly' ? (
          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
            {extendedWeather?.hourly && extendedWeather.hourly.length > 0 ? (
              extendedWeather.hourly.map((h, i) => (
                <div
                  key={`${h.timeLabel}-${i}`}
                  className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 ${
                    i === 0 ? 'bg-[#EBF3EF]' : 'bg-[#F6F5F1]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-16 text-xs font-bold text-stone-700">
                      {h.timeLabel}
                    </span>
                    <span className="text-[#3B665A]">
                      {renderWeatherIcon(h.code, 18)}
                    </span>
                    <span className="text-xs text-stone-600">
                      {describeWeatherCode(h.code)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-sky-700 font-medium">
                      <Drop size={12} weight="fill" />
                      {h.rainProb}%
                    </span>
                    <span className="text-sm font-bold text-stone-900 w-9 text-right tabular-nums">
                      {h.temp}°
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-stone-400">
                Belum tersedia saat offline.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            {extendedWeather?.tomorrow ? (
              <>
                <div className="rounded-2xl bg-gradient-to-br from-[#2F5249] to-[#4F7D70] p-4 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-emerald-100">
                        {extendedWeather.tomorrow.dateLabel}
                      </p>
                      <p className="text-base font-bold mt-0.5">
                        {describeWeatherCode(extendedWeather.tomorrow.code)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold tabular-nums">
                        {extendedWeather.tomorrow.tempMin}° –{' '}
                        {extendedWeather.tomorrow.tempMax}°
                      </p>
                      <p className="text-[11px] text-emerald-100 inline-flex items-center gap-1">
                        <Drop size={12} weight="fill" />
                        {extendedWeather.tomorrow.rainProbMax}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  {extendedWeather.tomorrow.slots.map((slot) => (
                    <div
                      key={slot.label}
                      className="rounded-2xl bg-[#F6F5F1] p-3 flex flex-col items-center gap-1.5 text-[#3B665A]"
                    >
                      <span className="text-[11px] text-stone-500 font-medium">
                        {slot.label}
                      </span>
                      {renderWeatherIcon(slot.code, 20)}
                      <span className="text-sm font-bold text-stone-900 tabular-nums">
                        {slot.temp}°
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-xs text-stone-400">
                Belum tersedia saat offline.
              </p>
            )}
          </div>
        )}
      </SwipeableSheet>

      {/* BOTTOM SHEET: CATAT CEPAT KEBUTUHAN */}
      <SwipeableSheet
        open={showQuickModal}
        onClose={() => setShowQuickModal(false)}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <h3 className="text-base font-bold text-stone-900">
            {isKidRole ? 'Titip Kebutuhan' : 'Catat Kebutuhan'}
          </h3>
          <button
            type="button"
            onClick={() => setShowQuickModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleQuickAddShopping} className="mt-4 space-y-3.5">
          <div className="relative">
            <input
              type="text"
              required
              autoFocus
              autoComplete="off"
              placeholder={
                isKidRole ? 'Buku tulis, susu...' : 'Beras 5kg, telur ayam...'
              }
              aria-label="Nama Barang"
              value={quickItem}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => {
                setQuickItem(e.target.value);
                setQuickPrice(0);
                setQuickAffiliateUrl(undefined);
                setShowSuggestions(true);
              }}
              className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                {suggestions.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onMouseDown={() => handleSelectSuggestion(sug)}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-[#F6F5F1] border-b border-stone-100 last:border-b-0 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-semibold text-stone-800">
                        {sug.name}
                      </p>
                      <p className="text-[11px] text-stone-500 capitalize">
                        {sug.category} • {sug.default_unit}
                      </p>
                    </div>
                    {!isKidRole && (
                      <span className="text-xs font-bold text-[#3B665A]">
                        ~Rp{' '}
                        {Number(sug.estimated_price).toLocaleString('id-ID')}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            aria-label="Pos Anggaran"
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
          >
            {activePockets.map((p) => (
              <option key={p.key} value={p.key}>
                {p.shortLabel}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-full bg-[#3B665A] text-sm font-bold text-white hover:bg-[#31554B] transition-all active:scale-[0.98] cursor-pointer"
          >
            {isKidRole ? 'Titip Beli' : 'Simpan'}
          </button>
        </form>
      </SwipeableSheet>
    </div>
  );
}