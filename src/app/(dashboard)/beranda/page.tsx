'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalCatalogItem, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { useAutoWeather } from '@/hooks/useAutoWeather';
import {
  buildShopeeAffiliateUrl,
  sanitizeShopeeKeyword,
} from '@/lib/affiliate/shopeeBuilder';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  BookHeart,
  BarChart3,
  Settings,
  Sun,
  Heart,
  Cloud,
  CloudRain,
  CloudSun,
  MapPin,
  Plus,
  Check,
  Copy,
  CheckCircle2,
  Circle,
  ExternalLink,
  X,
  ArrowUpRight,
  ShoppingBag,
  CalendarPlus,
  PenLine,
  RefreshCw,
  Clock,
  BookOpenCheck,
  MessageCircleHeart,
  Target,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  fullName: string;
  role: string;
}

const COMPLEMENTARY_SHORTCUTS = [
  {
    label: 'Sholat',
    shortMobile: 'Sholat',
    desc: 'Adzan & pengingat',
    href: '/sholat',
    icon: Clock,
    bg: 'bg-[#3B665A]',
  },
  {
    label: 'Zikir Pagi Petang',
    shortMobile: 'Zikir',
    desc: 'Bacaan & tasbih',
    href: '/zikir',
    icon: BookOpenCheck,
    bg: 'bg-[#4E7A6D]',
  },
  {
    label: 'Obrolan Keluarga',
    shortMobile: 'Obrolan',
    desc: 'Diskusi bersama',
    href: '/obrolan',
    icon: MessageCircleHeart,
    bg: 'bg-[#5A7D8A]',
  },
  {
    label: 'Target & Impian',
    shortMobile: 'Impian',
    desc: 'Progres harapan',
    href: '/impian',
    icon: Target,
    bg: 'bg-[#B08358]',
  },
  {
    label: 'Jurnal',
    shortMobile: 'Jurnal',
    desc: 'Catatan & momen',
    href: '/jurnal',
    icon: BookHeart,
    bg: 'bg-[#5B8275]',
  },
  {
    label: 'Berdua',
    shortMobile: 'Berdua',
    desc: 'Ruang pasangan',
    href: '/berdua',
    icon: Heart,
    bg: 'bg-[#B57B82]',
  },
  {
    label: 'Laporan',
    shortMobile: 'Laporan',
    desc: 'Grafik pos dana',
    href: '/keuangan/laporan',
    icon: BarChart3,
    bg: 'bg-[#7A9478]',
  },
  {
    label: 'Pengaturan',
    shortMobile: 'Pengaturan',
    desc: 'Ruang & pos',
    href: '/pengaturan',
    icon: Settings,
    bg: 'bg-[#647D82]',
  },
];

function renderWeatherIcon(code: number) {
  if (code >= 51)
    return <CloudRain className="h-4 w-4 text-white/90" strokeWidth={1.75} />;
  if (code >= 2 && code <= 3)
    return <Cloud className="h-4 w-4 text-white/90" strokeWidth={1.75} />;
  if (code === 1)
    return <CloudSun className="h-4 w-4 text-white/90" strokeWidth={1.75} />;
  return <Sun className="h-4 w-4 text-white/90" strokeWidth={1.75} />;
}

export default function BerandaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Lokasi & Cuaca Real-Time (GPS + Open-Meteo)
  const { weather, loading: weatherLoading, refreshWeather } = useAutoWeather();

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
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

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
  }, []);

  const familyId = profile?.familyId || '';
  const todayStr = new Date().toISOString().split('T')[0];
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  const handleCopyInviteCode = () => {
    if (!profile?.inviteCode) return;
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    showToast('Kode undangan tersalin');
    setTimeout(() => setCopiedCode(false), 2000);
  };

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
      status: profile.role === 'kid' ? 'requested' : 'approved',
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

  const completedTodayCount = todayActivities.filter((a) => a.is_completed).length;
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

      {/* 1. HERO CARD HIJAU SAGE KALEM (RESPONSIF MOBILE & DESKTOP) */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#73998D] text-white p-5 sm:p-7 lg:p-8 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.25)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Sisi Kiri Hero: Sapaan, Tanggal & Aksi Cepat Desktop */}
          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-normal text-white/80 tracking-wide">
                  {formattedToday}
                </p>
                <h1 className="mt-1 text-xl sm:text-2xl font-medium text-white leading-snug">
                  {getGreeting()}, {profile.fullName}
                </h1>
                <div className="mt-0.5 text-xs sm:text-sm font-normal text-white/80 flex items-center gap-1.5 flex-wrap">
                  <span>{profile.familyName}</span>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => {
                      refreshWeather();
                      showToast('Memperbarui lokasi & cuaca...');
                    }}
                    title="Ketuk untuk mendeteksi lokasi GPS & cuaca terkini"
                    className="inline-flex items-center gap-1 hover:text-white underline decoration-white/30 underline-offset-2 cursor-pointer"
                  >
                    <MapPin className="h-3 w-3 inline" />
                    <span>{weather.locationName}</span>
                    <RefreshCw
                      className={`h-2.5 w-2.5 text-white/75 ${
                        weatherLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Pil Kode Undangan */}
              {profile.inviteCode && (
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  title="Salin kode ruang keluarga"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer shrink-0"
                >
                  <span className="tracking-wider">{profile.inviteCode}</span>
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-200" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-white/80" />
                  )}
                </button>
              )}
            </div>

            {/* Bar Tombol Cepat Khusus Desktop */}
            <div className="hidden md:flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowQuickModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2 text-xs font-medium shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Catat Kebutuhan Belanja</span>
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

          {/* Sisi Kanan Hero: Strip Prakiraan Cuaca 4 Waktu */}
          <div className="lg:w-[360px] xl:w-[400px] shrink-0 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 px-4 py-3.5">
            <div className="grid grid-cols-4 gap-2 text-center">
              {weather.slots.map((slot) => (
                <div
                  key={slot.label}
                  className="flex flex-col items-center justify-center gap-1.5 py-0.5"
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
          </div>
        </div>
      </section>

      {/* 2. PINTASAN PELENGKAP (8 ITEM: GRID 4x2 DI MOBILE & 4x2 DI DESKTOP) */}
      <section aria-label="Pintasan Fitur">
        {/* Tampilan Mobile: Grid 4x2 Ikonik */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-4 px-1 md:hidden">
          {COMPLEMENTARY_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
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
        </div>

        {/* Tampilan Desktop: Grid 4x2 Kartu Horizontal Rapi */}
        <div className="hidden md:grid md:grid-cols-4 gap-3.5">
          {COMPLEMENTARY_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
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
                  <Link
                    href="/dapur"
                    className="rounded-xl bg-white border border-stone-200/80 px-3.5 py-1.5 text-xs font-medium text-[#3B665A] hover:bg-[#F1F5F3]"
                  >
                    Susun Menu Dapur
                  </Link>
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
                  Kebutuhan Belanja Terbaru
                </h2>
                <p className="hidden sm:block text-xs font-normal text-stone-500 mt-0.5">
                  Daftar titipan dan kebutuhan rumah yang menunggu dibeli
                </p>
              </div>
              <Link
                href="/belanja"
                className="text-xs font-medium text-[#3B665A] hover:underline"
              >
                Semua ({activeShoppingItems.length})
              </Link>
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

                      <a
                        href={shopeeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200/90 hover:border-[#4D7C72] px-3 py-1.5 text-xs font-medium text-[#3B665A] transition-colors shrink-0"
                      >
                        <span>Shopee</span>
                        <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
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
                  Dari total pagu Rp {totalMonthlyLimit.toLocaleString('id-ID')}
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

          <div className="hidden lg:block rounded-[26px] bg-white p-6 border border-stone-200/75">
            <h2 className="text-base font-semibold text-stone-800">
              Catat Cepat Kebutuhan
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
                  placeholder="Misal: Beras 5kg, Telur Ayam, Popok..."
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
                        <span className="text-xs font-medium text-[#3B665A]">
                          ~Rp {Number(sug.estimated_price).toLocaleString('id-ID')}
                        </span>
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
                  <span>{profile.role === 'kid' ? 'Titip Beli' : 'Tambah'}</span>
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
              <span>Catat Kebutuhan Belanja</span>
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

      {/* MODAL CATAT CEPAT KEBUTUHAN */}
      {showQuickModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Catat Kebutuhan Rumah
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
                  placeholder="Misal: Beras 5kg, Telur Ayam, Popok..."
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
                        <span className="text-xs font-medium text-[#3B665A]">
                          ~Rp {Number(sug.estimated_price).toLocaleString('id-ID')}
                        </span>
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
                  {profile.role === 'kid' ? 'Titip Beli' : 'Simpan ke Daftar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}