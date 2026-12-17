'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
  BookHeart,
  BookMarked,
  BookOpen,
  BarChart3,
  CalendarHeart,
  Sun,
  Heart,
  Cloud,
  CloudRain,
  CloudSun,
  MapPin,
  Plus,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  X,
  ArrowUpRight,
  ShoppingBag,
  CalendarPlus,
  PenLine,
  RefreshCw,
  RotateCcw,
  Clock,
  BookOpenCheck,
  MessageCircleHeart,
  Target,
  Droplets,
  ChevronRight,
  LayoutGrid,
  Gamepad2,
  Headphones,
  Pin,
  Sparkles,
  Sprout,
  Baby,
  Compass,
  type LucideIcon,
} from 'lucide-react';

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
  icon: LucideIcon;
  bg: string;
  comingSoon?: boolean;
  adaptiveBook?: boolean;
  parentOnly?: boolean;
}

// Kumpulan fitur pelengkap di luar menu utama BottomNav & Sidebar
const ALL_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'sholat',
    label: 'Sholat & Kiblat',
    shortMobile: 'Sholat',
    desc: 'Jadwal adzan & kompas kiblat',
    href: '/sholat',
    icon: Clock,
    bg: 'bg-[#3B665A]',
  },
  {
    id: 'zikir',
    label: 'Zikir Pagi Petang',
    shortMobile: 'Zikir',
    desc: 'Bacaan harian & tasbih digital',
    href: '/zikir',
    icon: BookOpenCheck,
    bg: 'bg-[#4E7A6D]',
  },
  {
    id: 'tracker',
    label: 'Jejak Sakinah',
    shortMobile: 'Tracker',
    desc: 'Ibadah, syukur & lencana keluarga',
    href: '/tracker',
    icon: Sprout,
    bg: 'bg-[#2E594E]',
  },
  {
    id: 'ngaji',
    label: 'Ngaji & Iqro',
    shortMobile: 'Ngaji',
    desc: 'Latihan hijaiyah & bacaan Al-Qur’an',
    href: '/ngaji',
    icon: BookMarked,
    bg: 'bg-[#2F574D]',
  },
  {
    id: 'buku',
    label: 'Buku & Audio',
    shortMobile: 'Buku',
    desc: 'Buku bacaan & cerita audio',
    href: '/buku',
    icon: BookOpen,
    bg: 'bg-[#4D7482]',
    adaptiveBook: true,
  },
  {
    id: 'obrolan',
    label: 'Obrolan Keluarga',
    shortMobile: 'Obrolan',
    desc: 'Diskusi terenkripsi end-to-end',
    href: '/obrolan',
    icon: MessageCircleHeart,
    bg: 'bg-[#5A7D8A]',
  },
  {
    id: 'impian',
    label: 'Target & Impian',
    shortMobile: 'Impian',
    desc: 'Tabungan & progres harapan',
    href: '/impian',
    icon: Target,
    bg: 'bg-[#B08358]',
  },
  {
    id: 'berdua',
    label: 'Ruang Berdua',
    shortMobile: 'Berdua',
    desc: 'Catatan & apresiasi pasangan',
    href: '/berdua',
    icon: Heart,
    bg: 'bg-[#B57B82]',
    parentOnly: true,
  },
  {
    id: 'jurnal',
    label: 'Jurnal Keluarga',
    shortMobile: 'Jurnal',
    desc: 'Catatan syukur & momen berharga',
    href: '/jurnal',
    icon: BookHeart,
    bg: 'bg-[#5B8275]',
  },
  {
    id: 'keluarga',
    label: 'Jadwal & Keluarga',
    shortMobile: 'Keluarga',
    desc: 'Kalender, tugas anak & anggota',
    href: '/keluarga',
    icon: CalendarHeart,
    bg: 'bg-[#467367]',
    parentOnly: true,
  },
  {
    id: 'laporan',
    label: 'Laporan Keuangan',
    shortMobile: 'Laporan',
    desc: 'Grafik arus kas & evaluasi pos',
    href: '/keuangan/laporan',
    icon: BarChart3,
    bg: 'bg-[#7A9478]',
    parentOnly: true,
  },
  {
    id: 'game',
    label: 'Game Edukasi',
    shortMobile: 'Game',
    desc: 'Permainan interaktif keluarga',
    href: '/game',
    icon: Gamepad2,
    bg: 'bg-[#8F6F9E]',
  },
  {
    id: 'tumbuh-kembang',
    label: 'Tumbuh Kembang',
    shortMobile: 'Tumbuh',
    desc: 'Grafik BB/TB/LK, milestone & imunisasi',
    href: '/tumbuh-kembang',
    icon: Baby,
    bg: 'bg-[#3D6E61]',
    parentOnly: true,
  },
  {
    id: 'hobi',
    label: 'Hobi & Aktivitas',
    shortMobile: 'Hobi',
    desc: 'Jejak lari, kebun & hobi keluarga',
    href: '/hobi',
    icon: Compass,
    bg: 'bg-[#6A7F58]',
  },
];

// Default 7 shortcut tersemat untuk Orang Tua (slot ke-8 otomatis "Lainnya")
const DEFAULT_PARENT_SHORTCUT_IDS = [
  'sholat',
  'zikir',
  'obrolan',
  'keluarga',
  'impian',
  'berdua',
  'jurnal',
];

// Default 7 shortcut tersemat untuk Anak (pelengkap di luar BottomNav/Sidebar Anak)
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

function LiveDigitalClock({ variant = 'mobile' }: { variant?: 'mobile' | 'desktop' }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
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
        <div className="text-lg sm:text-xl font-semibold tracking-tight text-white/70 tabular-nums">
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
        title="Ketuk untuk membuka Jadwal Sholat & Arah Kiblat"
        className="group flex items-center justify-between gap-3 rounded-2xl bg-white/14 hover:bg-white/20 backdrop-blur-md border border-white/15 px-4 py-2.5 transition-colors"
      >
        <div className="flex items-center gap-2 text-xs text-white/85">
          <Clock className="h-4 w-4 text-emerald-200 shrink-0" />
          <span className="font-medium">Waktu Lokal</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-baseline gap-0.5 tabular-nums leading-none">
            <span className="text-xl font-semibold tracking-tight text-white">
              {hours}
            </span>
            <span
              className={`text-lg font-semibold text-emerald-200 transition-opacity duration-300 ${
                isEvenSecond ? 'opacity-100' : 'opacity-35'
              }`}
            >
              :
            </span>
            <span className="text-xl font-semibold tracking-tight text-white">
              {minutes}
            </span>
            <span className="ml-1 text-xs font-medium text-white/75">
              {seconds}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 tracking-wider uppercase">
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
      title="Lihat jadwal waktu sholat hari ini"
      className="group inline-flex flex-col items-end rounded-2xl bg-white/14 hover:bg-white/22 backdrop-blur-md border border-white/15 px-3.5 py-2 transition-colors shrink-0"
    >
      <div className="flex items-baseline gap-0.5 tabular-nums leading-none">
        <span className="text-lg font-semibold tracking-tight text-white">
          {hours}
        </span>
        <span
          className={`text-base font-semibold text-emerald-200 transition-opacity duration-300 ${
            isEvenSecond ? 'opacity-100' : 'opacity-35'
          }`}
        >
          :
        </span>
        <span className="text-lg font-semibold tracking-tight text-white">
          {minutes}
        </span>
        <span className="ml-1 text-[11px] font-medium text-white/75">
          {seconds}
        </span>
      </div>

      <div className="mt-1 flex items-center gap-1 text-[10px] font-medium text-emerald-100/90 tracking-wider uppercase">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
        <span>{tzLabel}</span>
      </div>
    </Link>
  );
}

function renderWeatherIcon(code: number, sizeClass = 'h-4 w-4') {
  if (code >= 51)
    return (
      <CloudRain
        className={`${sizeClass} text-current`}
        strokeWidth={1.75}
      />
    );
  if (code >= 2 && code <= 3)
    return (
      <Cloud className={`${sizeClass} text-current`} strokeWidth={1.75} />
    );
  if (code === 1)
    return (
      <CloudSun className={`${sizeClass} text-current`} strokeWidth={1.75} />
    );
  return <Sun className={`${sizeClass} text-current`} strokeWidth={1.75} />;
}

function describeWeatherCode(code: number): string {
  if (code >= 80) return 'Hujan Lebat / Badai';
  if (code >= 61) return 'Hujan';
  if (code >= 51) return 'Gerimis';
  if (code >= 2 && code <= 3) return 'Berawan';
  if (code === 1) return 'Cerah Berawan';
  return 'Cerah';
}

export default function BerandaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Kustomisasi Shortcut Beranda (maksimal 7 item + 1 tombol Lainnya)
  const [pinnedShortcutIds, setPinnedShortcutIds] = useState<string[]>(
    DEFAULT_PARENT_SHORTCUT_IDS
  );
  const [showAllShortcutsModal, setShowAllShortcutsModal] = useState(false);

  // Lokasi & Cuaca Real-Time (GPS + Open-Meteo)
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

  // Muat & sinkronkan preferensi shortcut dari user_metadata Supabase (lintas perangkat)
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
            const storageKey = getShortcutStorageKey(
              profile?.memberId || user.id
            );
            localStorage.setItem(storageKey, JSON.stringify(validIds));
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
          desc: isKidRole ? 'Cerita & dongeng anak' : 'Buku bacaan & cerita',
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

      const primaryKey = getShortcutStorageKey(profile?.memberId);
      localStorage.setItem(primaryKey, JSON.stringify(nextIds));
      localStorage.setItem(getShortcutStorageKey(), JSON.stringify(nextIds));

      // Simpan juga ke Supabase Auth user_metadata agar persisten lintas sesi & perangkat
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        try {
          await supabase.auth.updateUser({
            data: { home_shortcuts: nextIds },
          });
        } catch {
          // Cache lokal sudah tersimpan aman
        }
      }
    },
    [profile?.memberId]
  );

  const handleTogglePinShortcut = async (shortcutId: string) => {
    const exists = pinnedShortcutIds.includes(shortcutId);
    let nextIds: string[];

    if (exists) {
      if (pinnedShortcutIds.length <= 1) {
        showToast('Minimal 1 pintasan harus tampil di beranda');
        return;
      }
      nextIds = pinnedShortcutIds.filter((id) => id !== shortcutId);
      showToast('Pintasan dilepas dari beranda');
    } else {
      if (pinnedShortcutIds.length >= MAX_HOME_SHORTCUTS) {
        showToast(
          `Maksimal ${MAX_HOME_SHORTCUTS} pintasan di beranda. Lepas salah satu dulu.`
        );
        return;
      }
      nextIds = [...pinnedShortcutIds, shortcutId];
      showToast('Pintasan disimpan ke beranda');
    }

    await persistShortcutPreferences(nextIds);
  };

  const handleResetDefaultShortcuts = async () => {
    const defaults = isKidRole
      ? DEFAULT_KID_SHORTCUT_IDS
      : DEFAULT_PARENT_SHORTCUT_IDS;
    await persistShortcutPreferences(defaults);
    showToast('Pintasan beranda dikembalikan ke bawaan');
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
          // Gunakan default koordinat Sleman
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
      // Tetap gunakan fallback slot jika offline
    } finally {
      setLoadingExtendedWeather(false);
    }
  };

  const handleOpenWeatherDetail = (
    initialTab: 'hourly' | 'tomorrow' = 'hourly'
  ) => {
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
    showToast(`"${cleanName}" ditambahkan ke daftar belanja`);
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
    <div className="max-w-6xl mx-auto space-y-6 pb-28 md:pb-10 antialiased">
      {/* Toast Notifikasi Lembut */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO CARD HIJAU SAGE KALEM */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#73998D] text-white p-5 sm:p-7 lg:p-8 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.25)]">
        <div className="flex flex-col md:flex-row md:items-stretch md:justify-between gap-5 lg:gap-7">
          {/* Kolom Kiri Hero */}
          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-left">
                <p className="text-xs font-normal text-white/80 tracking-wide">
                  {formattedToday}
                </p>
                <h1 className="mt-1 text-xl sm:text-2xl lg:text-[26px] font-medium text-white leading-snug">
                  {getGreeting()}, {profile.fullName}
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm font-normal text-white/85 truncate">
                  {profile.familyName}
                </p>

                {/* Baris Lokasi Rata Kiri */}
                <div className="mt-2 flex items-center justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      refreshWeather();
                      setExtendedWeather(null);
                      showToast('Memperbarui lokasi & cuaca...');
                    }}
                    title="Ketuk untuk mendeteksi lokasi GPS & cuaca terkini"
                    className="inline-flex items-center gap-1.5 text-left text-xs text-white/85 hover:text-white transition-colors cursor-pointer max-w-full"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
                    <span className="truncate underline decoration-white/30 underline-offset-2">
                      {weather.locationName}
                    </span>
                    <RefreshCw
                      className={`h-3 w-3 shrink-0 text-white/75 ${
                        weatherLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Jam Digital Khusus Mobile (< md) */}
              <div className="md:hidden">
                <LiveDigitalClock variant="mobile" />
              </div>
            </div>

            {/* Bar Tombol Cepat Khusus Tablet & Desktop */}
            <div className="hidden md:flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowQuickModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2 text-xs font-medium shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {isKidRole ? 'Titip Kebutuhan' : 'Catat Kebutuhan Belanja'}
                </span>
              </button>

              <Link
                href="/keluarga"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/14 hover:bg-white/22 text-white border border-white/15 px-3.5 py-2 text-xs font-medium transition-colors"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>Tambah Jadwal</span>
              </Link>

              <Link
                href="/jurnal"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/14 hover:bg-white/22 text-white border border-white/15 px-3.5 py-2 text-xs font-medium transition-colors"
              >
                <PenLine className="h-3.5 w-3.5" />
                <span>Tulis Jurnal</span>
              </Link>
            </div>
          </div>

          {/* Kolom Kanan Hero: Jam Digital + Prakiraan Cuaca Terintegrasi */}
          <div className="md:w-[320px] lg:w-[375px] xl:w-[400px] shrink-0 flex flex-col justify-between gap-2.5">
            <div className="hidden md:block">
              <LiveDigitalClock variant="desktop" />
            </div>

            {/* Strip Prakiraan Cuaca 4 Waktu */}
            <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 px-4 py-3 space-y-2">
              <div className="grid grid-cols-4 gap-2 text-center text-white/90">
                {weather.slots.map((slot) => (
                  <div
                    key={slot.label}
                    className="flex flex-col items-center justify-center gap-1 py-0.5"
                  >
                    <span className="text-[11px] font-normal text-white/80">
                      {slot.label}
                    </span>
                    {renderWeatherIcon(slot.code)}
                    <span className="text-sm font-medium text-white">
                      {slot.temp}°
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleOpenWeatherDetail('hourly')}
                  className="inline-flex items-center gap-1 text-white/85 hover:text-white font-medium cursor-pointer"
                >
                  <span>Detail per jam</span>
                  <ChevronRight className="h-3 w-3" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenWeatherDetail('tomorrow')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-white font-medium transition-colors cursor-pointer"
                >
                  <span>Prakiraan Besok</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PINTASAN PELENGKAP KUSTOM (7 TERSEMAT + 1 TOMBOL "LAINNYA" = GRID 4x2) */}
      <section aria-label="Pintasan Fitur">
        {/* Tampilan Mobile: Grid 4x2 Ikonik */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-4 px-1 md:hidden">
          {homeShortcuts.map((item) => {
            const Icon = item.icon;
            if (item.comingSoon) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    showToast(
                      `${item.label} sedang disiapkan untuk rilis berikutnya`
                    )
                  }
                  className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
                >
                  <div
                    className={`relative flex h-13 w-13 items-center justify-center rounded-[18px] ${item.bg} text-white shadow-2xs transition-transform duration-200 group-active:scale-95`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                    <span className="absolute -top-1 -right-1 rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.2 text-[8px] font-bold border border-amber-300">
                      Soon
                    </span>
                  </div>
                  <span className="text-xs font-medium text-stone-700 leading-tight">
                    {item.shortMobile}
                  </span>
                </button>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                className="group flex flex-col items-center gap-1.5 text-center"
              >
                <div
                  className={`flex h-13 w-13 items-center justify-center rounded-[18px] ${item.bg} text-white shadow-2xs transition-transform duration-200 group-active:scale-95`}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <span className="text-xs font-medium text-stone-700 leading-tight">
                  {item.shortMobile}
                </span>
              </Link>
            );
          })}

          {/* Slot ke-8: Tombol "Lainnya" */}
          <button
            type="button"
            onClick={() => setShowAllShortcutsModal(true)}
            className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
          >
            <div className="flex h-13 w-13 items-center justify-center rounded-[18px] bg-[#ECE9E1] border border-stone-300/70 text-[#2F5249] shadow-2xs transition-transform duration-200 group-active:scale-95">
              <LayoutGrid className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <span className="text-xs font-medium text-stone-700 leading-tight">
              Lainnya
            </span>
          </button>
        </div>

        {/* Tampilan Tablet & Desktop: Grid 4x2 Kartu Horizontal Rapi */}
        <div className="hidden md:grid md:grid-cols-4 gap-3.5">
          {homeShortcuts.map((item) => {
            const Icon = item.icon;
            if (item.comingSoon) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    showToast(
                      `${item.label} sedang disiapkan untuk rilis berikutnya`
                    )
                  }
                  className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 border border-stone-200/75 hover:border-[#6B9080] text-left transition-all cursor-pointer"
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.bg} text-white shrink-0`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-stone-800 truncate">
                        {item.label}
                      </p>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.2 text-[9px] font-semibold text-amber-800 shrink-0">
                        Segera
                      </span>
                    </div>
                    <p className="text-xs font-normal text-stone-500 truncate">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-center gap-3.5 rounded-2xl bg-white p-3.5 border border-stone-200/75 hover:border-[#6B9080] transition-all"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.bg} text-white shrink-0 transition-transform duration-200 group-hover:scale-105`}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-stone-800 truncate">
                    {item.label}
                  </p>
                  <p className="text-xs font-normal text-stone-500 truncate">
                    {item.desc}
                  </p>
                </div>
              </Link>
            );
          })}

          {/* Slot ke-8 Desktop: Kartu "Lainnya" */}
          <button
            type="button"
            onClick={() => setShowAllShortcutsModal(true)}
            className="group flex items-center gap-3.5 rounded-2xl bg-[#F6F4EE] hover:bg-white p-3.5 border border-dashed border-stone-300 hover:border-[#3B665A] text-left transition-all cursor-pointer"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white border border-stone-200/80 text-[#2F5249] shrink-0 transition-transform duration-200 group-hover:scale-105">
              <LayoutGrid className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-800 truncate">
                Lainnya ({resolvedShortcuts.length})
              </p>
              <p className="text-xs font-normal text-stone-500 truncate">
                Atur pintasan beranda
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 3. BENTO GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Agenda Hari Ini
                </h2>
                <p className="hidden sm:block text-xs font-normal text-stone-500 mt-0.5">
                  Menu masakan, jadwal keluarga & tugas pembiasaan anak
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F3F1EC] px-3 py-1 text-xs font-medium text-stone-600">
                  {completedTodayCount}/{todayActivities.length} selesai
                </span>
                <Link
                  href="/keluarga"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F1EC] hover:bg-[#E7ECE9] text-stone-700 transition-colors"
                  title="Tambah jadwal atau tugas"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.8} />
                </Link>
              </div>
            </div>

            {todayActivities.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-7 px-4 text-center">
                <p className="text-xs font-normal text-stone-500">
                  Belum ada agenda atau menu masakan yang dijadwalkan hari ini.
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  {!isKidRole && (
                    <Link
                      href="/dapur"
                      className="rounded-xl bg-white border border-stone-200/80 px-3.5 py-1.5 text-xs font-medium text-[#3B665A] hover:bg-[#F1F5F3]"
                    >
                      Susun Menu Dapur
                    </Link>
                  )}
                  <Link
                    href="/jurnal"
                    className="rounded-xl bg-white border border-stone-200/80 px-3.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
                  >
                    Tulis Jurnal
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayActivities.slice(0, 6).map((act) => {
                  const categoryTag =
                    act.activity_type === 'meal_plan'
                      ? 'Menu Dapur'
                      : act.activity_type === 'kid_chore'
                      ? `+${act.reward_points} Bintang`
                      : 'Jadwal Keluarga';

                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => handleToggleTodayActivity(act)}
                      className="w-full flex items-center justify-between gap-3 rounded-2xl bg-[#F7F5F0] hover:bg-[#F0EFEA] px-4 py-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {act.is_completed ? (
                          <CheckCircle2
                            className="h-5 w-5 text-[#4D7C72] shrink-0"
                            strokeWidth={1.8}
                          />
                        ) : (
                          <Circle
                            className="h-5 w-5 text-stone-300 shrink-0"
                            strokeWidth={1.8}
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

                      <span className="text-xs font-normal text-stone-500 shrink-0">
                        {categoryTag}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  {isKidRole ? 'Titipan Belanja' : 'Kebutuhan Belanja Terbaru'}
                </h2>
                <p className="hidden sm:block text-xs font-normal text-stone-500 mt-0.5">
                  Daftar titipan dan kebutuhan rumah yang menunggu dibeli
                </p>
              </div>
              {!isKidRole && (
                <Link
                  href="/belanja"
                  className="text-xs font-medium text-[#3B665A] hover:underline"
                >
                  Semua ({activeShoppingItems.length})
                </Link>
              )}
            </div>

            {activeShoppingItems.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-6 px-4 text-center">
                <p className="text-xs font-normal text-stone-500">
                  Daftar belanja sedang kosong.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeShoppingItems.slice(0, 4).map((item) => {
                  const shopeeUrl = buildShopeeAffiliateUrl(
                    item.marketplace_keyword || item.item_name,
                    item.affiliate_url,
                    item.category
                  );

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#F7F5F0] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-stone-800 truncate">
                          {item.item_name}
                        </p>
                        <p className="text-xs font-normal text-stone-500 mt-0.5">
                          {item.quantity} {item.unit} • Pos {item.category}
                        </p>
                      </div>

                      {!isKidRole && (
                        <a
                          href={shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200/90 hover:border-[#4D7C72] px-3 py-1.5 text-xs font-medium text-[#3B665A] transition-colors shrink-0"
                        >
                          <span>Shopee</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* KOLOM KANAN BENTO: JEJAK SAKINAH + RINGKASAN KEUANGAN & BELANJA */}
        <div className="lg:col-span-5 space-y-6">
          {/* Posisi Utama Widget Sakeena Tracker */}
          <SakeenaTrackerWidget />

          {!isKidRole && (
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3.5">
              <Link
                href="/keuangan"
                className="rounded-[24px] bg-white p-5 border border-stone-200/75 hover:border-[#6B9080] transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Pengeluaran Bulan Ini</span>
                  <span className="rounded-full bg-[#EBF3EF] px-2.5 py-0.5 text-[11px] font-medium text-[#3B665A]">
                    {budgetUsagePct}% pagu
                  </span>
                </div>
                <p className="mt-2 text-lg sm:text-xl font-semibold text-stone-800">
                  Rp {monthlyFinance.expense.toLocaleString('id-ID')}
                </p>
                <div className="mt-3 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4F7D70] transition-all"
                    style={{ width: `${budgetUsagePct}%` }}
                  />
                </div>
                {totalMonthlyLimit > 0 && (
                  <p className="hidden sm:block mt-2 text-[11px] font-normal text-stone-400">
                    Dari total pagu Rp{' '}
                    {totalMonthlyLimit.toLocaleString('id-ID')}
                  </p>
                )}
              </Link>

              <Link
                href="/belanja"
                className="rounded-[24px] bg-white p-5 border border-stone-200/75 hover:border-[#6B9080] transition-colors flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Antrean Belanja</span>
                  <ArrowUpRight className="h-4 w-4 text-stone-400" />
                </div>
                <div className="mt-2">
                  <p className="text-lg sm:text-xl font-semibold text-stone-800">
                    {activeShoppingItems.length}{' '}
                    <span className="text-xs font-normal text-stone-500">
                      kebutuhan
                    </span>
                  </p>
                  <p className="text-[11px] font-normal text-stone-400 mt-1">
                    Ketuk untuk kelola daftar & checkout
                  </p>
                </div>
              </Link>
            </div>
          )}

          <div className="hidden lg:block rounded-[26px] bg-white p-6 border border-stone-200/75">
            <h2 className="text-base font-semibold text-stone-800">
              {isKidRole ? 'Titip Kebutuhan ke Ayah & Ibu' : 'Catat Cepat Kebutuhan'}
            </h2>
            <p className="text-xs font-normal text-stone-500 mt-0.5">
              Langsung masuk ke keranjang keluarga & pos anggaran
            </p>

            <form onSubmit={handleQuickAddShopping} className="mt-4 space-y-3">
              <div className="relative">
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder={
                    isKidRole
                      ? 'Misal: Buku tulis, Pensil warna, Susu...'
                      : 'Misal: Beras 5kg, Telur Ayam, Popok...'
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
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                    {suggestions.map((sug) => (
                      <button
                        key={sug.id}
                        type="button"
                        onMouseDown={() => handleSelectSuggestion(sug)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-[#F3F7F5] border-b border-stone-100 last:border-b-0 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-medium text-stone-800">
                            {sug.name}
                          </p>
                          <p className="text-[11px] text-stone-500 capitalize">
                            Pos {sug.category} • {sug.default_unit}
                          </p>
                        </div>
                        {!isKidRole && (
                          <span className="text-xs font-medium text-[#3B665A]">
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
                  className="rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-xs font-medium text-stone-700 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                >
                  {activePockets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isKidRole ? 'Titip Beli' : 'Tambah'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* BACKDROP & MENU QUICK ACTION (+) KHUSUS MOBILE */}
      {showFabMenu && (
        <div
          onClick={() => setShowFabMenu(false)}
          className="md:hidden fixed inset-0 z-30 bg-stone-900/20 backdrop-blur-[1px]"
        />
      )}

      <div className="md:hidden fixed bottom-24 right-5 z-40 flex flex-col items-end gap-2">
        {showFabMenu && (
          <div className="flex flex-col items-end gap-2 mb-1">
            <button
              type="button"
              onClick={() => {
                setShowFabMenu(false);
                setShowQuickModal(true);
              }}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-stone-200/90 px-4 py-2.5 text-xs font-medium text-stone-800 shadow-lg hover:bg-stone-50 cursor-pointer"
            >
              <span>
                {isKidRole ? 'Titip Kebutuhan Belanja' : 'Catat Kebutuhan Belanja'}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                <ShoppingBag className="h-3.5 w-3.5" />
              </span>
            </button>

            <Link
              href="/keluarga"
              onClick={() => setShowFabMenu(false)}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-stone-200/90 px-4 py-2.5 text-xs font-medium text-stone-800 shadow-lg hover:bg-stone-50"
            >
              <span>Tambah Jadwal / Tugas Anak</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <CalendarPlus className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              href="/jurnal"
              onClick={() => setShowFabMenu(false)}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-stone-200/90 px-4 py-2.5 text-xs font-medium text-stone-800 shadow-lg hover:bg-stone-50"
            >
              <span>Tulis Jurnal Keluarga</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                <PenLine className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowFabMenu((prev) => !prev)}
          aria-label="Aksi cepat"
          className={`flex h-13 w-13 items-center justify-center rounded-2xl bg-[#3B665A] hover:bg-[#31554B] text-white shadow-lg shadow-[#3B665A]/25 transition-all duration-200 cursor-pointer ${
            showFabMenu ? 'rotate-45 bg-[#2D4E45]' : ''
          }`}
        >
          <Plus className="h-6 w-6" strokeWidth={2} />
        </button>
      </div>

      {/* MODAL SEMUA PINTASAN & KUSTOMISASI SLOT BERANDA ("LAINNYA") */}
      {showAllShortcutsModal && (
        <div
          onClick={() => setShowAllShortcutsModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[85dvh] overflow-y-auto space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Semua Fitur & Pintasan Beranda
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Pilih hingga {MAX_HOME_SHORTCUTS} pintasan untuk disematkan
                  di Beranda ({pinnedShortcutIds.length}/{MAX_HOME_SHORTCUTS}{' '}
                  terpasang)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllShortcutsModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {resolvedShortcuts.map((item) => {
                const Icon = item.icon;
                const isPinned = pinnedShortcutIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl p-3 border transition-colors ${
                      isPinned
                        ? 'bg-[#F3F8F5] border-[#B6D0C6]'
                        : 'bg-[#F8F7F4] border-stone-200/70'
                    }`}
                  >
                    {item.comingSoon ? (
                      <button
                        type="button"
                        onClick={() =>
                          showToast(
                            `${item.label} sedang dalam tahap pengembangan`
                          )
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.bg} text-white shrink-0`}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold text-stone-800 truncate">
                              {item.label}
                            </p>
                            <span className="rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.2 text-[9px] font-semibold shrink-0">
                              Segera
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500 truncate">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={() => setShowAllShortcutsModal(false)}
                        className="flex items-center gap-3 min-w-0 flex-1"
                      >
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.bg} text-white shrink-0`}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-stone-800 truncate">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {item.desc}
                          </p>
                        </div>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTogglePinShortcut(item.id)}
                      title={
                        isPinned
                          ? 'Lepas dari Beranda'
                          : 'Sematkan ke Beranda'
                      }
                      className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                        isPinned
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-white text-stone-400 border-stone-200 hover:text-[#3B665A]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/75 p-3 flex items-center justify-between gap-2.5 text-[11px] text-stone-600">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-[#3B665A] shrink-0" />
                <span>
                  Pilihan pintasan otomatis tersimpan ke akun Anda.
                </span>
              </div>

              <button
                type="button"
                onClick={handleResetDefaultShortcuts}
                className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200 px-2.5 py-1.5 text-[11px] font-medium text-stone-700 hover:bg-stone-50 cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PRAKIRAAN CUACA PER JAM & BESOK */}
      {showWeatherModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[85dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
              <div className="text-left min-w-0">
                <h3 className="text-base font-semibold text-stone-800">
                  Prakiraan Cuaca
                </h3>
                <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="h-3 w-3 text-[#3B665A] shrink-0" />
                  <span className="truncate">{weather.locationName}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWeatherModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3.5 inline-flex w-full rounded-xl bg-[#F5F3EE] p-1">
              <button
                type="button"
                onClick={() => setWeatherTab('hourly')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  weatherTab === 'hourly'
                    ? 'bg-white text-[#2F5249] shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Per Jam (Hari Ini)
              </button>
              <button
                type="button"
                onClick={() => setWeatherTab('tomorrow')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  weatherTab === 'tomorrow'
                    ? 'bg-white text-[#2F5249] shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Prakiraan Besok
              </button>
            </div>

            {loadingExtendedWeather ? (
              <div className="py-10 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin text-[#3B665A]" />
                <span>Memuat detail prakiraan cuaca...</span>
              </div>
            ) : weatherTab === 'hourly' ? (
              <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
                {extendedWeather?.hourly && extendedWeather.hourly.length > 0 ? (
                  extendedWeather.hourly.map((h, i) => (
                    <div
                      key={`${h.timeLabel}-${i}`}
                      className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 border ${
                        i === 0
                          ? 'bg-[#EBF3EF]/75 border-[#3B665A]/25'
                          : 'bg-[#F8F7F4] border-stone-200/60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-16 text-xs font-semibold text-stone-700">
                          {h.timeLabel}
                        </span>
                        <span className="text-[#3B665A]">
                          {renderWeatherIcon(h.code)}
                        </span>
                        <span className="text-xs text-stone-600">
                          {describeWeatherCode(h.code)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-[11px] text-sky-700">
                          <Droplets className="h-3 w-3" />
                          {h.rainProb}%
                        </span>
                        <span className="text-sm font-semibold text-stone-800 w-9 text-right">
                          {h.temp}°
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-xs text-stone-400">
                    Detail per jam belum tersedia saat offline.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                {extendedWeather?.tomorrow ? (
                  <>
                    <div className="rounded-2xl bg-gradient-to-br from-[#3B665A] to-[#568476] p-4 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-emerald-100">
                            {extendedWeather.tomorrow.dateLabel}
                          </p>
                          <p className="text-base font-semibold mt-0.5">
                            {describeWeatherCode(extendedWeather.tomorrow.code)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold">
                            {extendedWeather.tomorrow.tempMin}° –{' '}
                            {extendedWeather.tomorrow.tempMax}°
                          </p>
                          <p className="text-[11px] text-emerald-100 inline-flex items-center gap-1">
                            <Droplets className="h-3 w-3" />
                            Peluang hujan {extendedWeather.tomorrow.rainProbMax}%
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      {extendedWeather.tomorrow.slots.map((slot) => (
                        <div
                          key={slot.label}
                          className="rounded-2xl bg-[#F8F7F4] border border-stone-200/70 p-3 flex flex-col items-center gap-1.5 text-[#3B665A]"
                        >
                          <span className="text-[11px] text-stone-500">
                            {slot.label}
                          </span>
                          {renderWeatherIcon(slot.code)}
                          <span className="text-sm font-semibold text-stone-800">
                            {slot.temp}°
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="py-6 text-center text-xs text-stone-400">
                    Prakiraan besok belum tersedia saat offline.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL CATAT CEPAT KEBUTUHAN */}
      {showQuickModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  {isKidRole ? 'Titip Kebutuhan Belanja' : 'Catat Kebutuhan Rumah'}
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Otomatis terhubung ke katalog & pos anggaran
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleQuickAddShopping} className="mt-4 space-y-3.5">
              <div className="relative">
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Barang / Kebutuhan
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="off"
                  placeholder={
                    isKidRole
                      ? 'Misal: Buku tulis, Pensil warna, Susu...'
                      : 'Misal: Beras 5kg, Telur Ayam, Popok...'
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
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                    {suggestions.map((sug) => (
                      <button
                        key={sug.id}
                        type="button"
                        onMouseDown={() => handleSelectSuggestion(sug)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-[#F3F7F5] border-b border-stone-100 last:border-b-0 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-medium text-stone-800">
                            {sug.name}
                          </p>
                          <p className="text-[11px] text-stone-500 capitalize">
                            Pos {sug.category} • {sug.default_unit}
                          </p>
                        </div>
                        {!isKidRole && (
                          <span className="text-xs font-medium text-[#3B665A]">
                            ~Rp{' '}
                            {Number(sug.estimated_price).toLocaleString('id-ID')}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Pos Anggaran
                </label>
                <select
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                >
                  {activePockets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#31554B] transition-colors cursor-pointer"
                >
                  {isKidRole ? 'Titip Beli' : 'Simpan ke Daftar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}