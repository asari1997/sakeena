'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
import { localDB, LocalCatalogItem } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { getLocalDateString } from '@/lib/utils/localDate';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
  RoutinePresetItem,
  SYSTEM_ROUTINE_PRESETS,
} from '@/config/budgetPockets';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  X,
  Repeat,
  Check,
  BarChart3,
  Search,
} from 'lucide-react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

const DELETED_TX_STORAGE_PREFIX = 'sakeena_deleted_tx_ids_';

function getDeletedTxIds(familyId: string): Set<string> {
  if (typeof window === 'undefined' || !familyId) return new Set();
  try {
    const raw = localStorage.getItem(`${DELETED_TX_STORAGE_PREFIX}${familyId}`);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function addDeletedTxId(familyId: string, id: string) {
  if (typeof window === 'undefined' || !familyId) return;
  const set = getDeletedTxIds(familyId);
  set.add(id);
  // Simpan maksimal 300 ID terakhir agar localStorage tetap ringan
  const trimmed = Array.from(set).slice(-300);
  localStorage.setItem(
    `${DELETED_TX_STORAGE_PREFIX}${familyId}`,
    JSON.stringify(trimmed)
  );
}

function getMonthPrefix(monthOffset: number): {
  prefix: string;
  label: string;
} {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const label = target.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  return { prefix: `${yyyy}-${mm}`, label };
}

export default function KeuanganPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [monthOffset, setMonthOffset] = useState<number>(0);
  const [mobileFormOpen, setMobileFormOpen] = useState<boolean>(false);
  const [searchTxQuery, setSearchTxQuery] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State Pos Anggaran Aktif & Pagu
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );
  const [disabledPocketKeys, setDisabledPocketKeys] = useState<string[]>([]);
  const [customPockets, setCustomPockets] = useState<BudgetPocketConfig[]>([]);
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});
  const [isEditingPockets, setIsEditingPockets] = useState(false);

  // Form tambah pos kustom di dalam modal
  const [newPocketName, setNewPocketName] = useState('');
  const [newPocketLimit, setNewPocketLimit] = useState<number>(500000);

  // State Pintasan Pemasukan & Pengeluaran Rutin
  const [selectedRoutines, setSelectedRoutines] = useState<RoutinePresetItem[]>([]);
  const [isEditingRoutines, setIsEditingRoutines] = useState(false);
  const [customRoutineTitle, setCustomRoutineTitle] = useState('');
  const [customRoutineType, setCustomRoutineType] = useState<'expense' | 'income'>('expense');
  const [customRoutinePocket, setCustomRoutinePocket] = useState('dapur');
  const [customRoutineAmount, setCustomRoutineAmount] = useState<number>(0);

  const [filterPocket, setFilterPocket] = useState<string>('all');

  // Form transaksi baru (menggunakan tanggal lokal WIB)
  const todayStr = getLocalDateString();
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [budgetPocket, setBudgetPocket] = useState('dapur');
  const [txDate, setTxDate] = useState(todayStr);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { prefix: monthPrefix, label: monthLabel } = useMemo(
    () => getMonthPrefix(monthOffset),
    [monthOffset]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    // 1. Muat konfigurasi pos anggaran keluarga
    const rawCustom = localStorage.getItem(`sakeena_custom_pockets_${parsed.familyId}`);
    const rawDisabled = localStorage.getItem(`sakeena_disabled_pockets_${parsed.familyId}`);
    const parsedCustom: BudgetPocketConfig[] = rawCustom ? JSON.parse(rawCustom) : [];
    const parsedDisabled: string[] = rawDisabled ? JSON.parse(rawDisabled) : [];

    setCustomPockets(parsedCustom);
    setDisabledPocketKeys(parsedDisabled);

    const resolvedPockets = getFamilyActivePockets(parsed.familyId);
    setActivePockets(resolvedPockets);
    if (resolvedPockets.length > 0) {
      setBudgetPocket(resolvedPockets[0].key);
    }

    // 2. Muat batas pagu
    const savedLimits = localStorage.getItem(`sakeena_pocket_limits_${parsed.familyId}`);
    if (savedLimits) {
      setPocketLimits(JSON.parse(savedLimits));
    } else {
      const defaults: Record<string, number> = {};
      [...DEFAULT_BUDGET_POCKETS, ...parsedCustom].forEach((p) => {
        defaults[p.key] = p.defaultLimit;
      });
      setPocketLimits(defaults);
    }

    // 3. Muat pintasan rutin keluarga
    const savedRoutines = localStorage.getItem(`sakeena_routines_${parsed.familyId}`);
    if (savedRoutines) {
      setSelectedRoutines(JSON.parse(savedRoutines));
    } else {
      const initialDefaults = SYSTEM_ROUTINE_PRESETS.filter((r) =>
        ['inc-gaji', 'exp-pln', 'exp-pdam', 'exp-wifi', 'exp-darurat'].includes(r.id)
      );
      setSelectedRoutines(initialDefaults);
    }
  }, []);

  const familyId = profile?.familyId || '';

  // Query Reaktif Transaksi Bulan Terpilih (mengabaikan ID yang sudah dihapus)
  const monthlyTransactions = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const deletedSet = getDeletedTxIds(familyId);
      const rows = await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter(
          (tx) =>
            !tx.deleted_at &&
            !deletedSet.has(tx.id) &&
            tx.transaction_date.startsWith(monthPrefix)
        )
        .toArray();
      return rows.sort((a, b) => {
        const dateCmp = b.transaction_date.localeCompare(a.transaction_date);
        if (dateCmp !== 0) return dateCmp;
        return (
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        );
      });
    },
    [familyId, monthPrefix],
    []
  );

  // Query Reaktif Katalog Master dari Dexie.js
  const allCatalog = useLiveQuery(
    async () => await localDB.catalog_items.toArray(),
    [],
    []
  );

  const expenseSuggestions = useMemo(() => {
    if (txType !== 'expense') return [];
    const q = title.trim().toLowerCase();
    if (q.length < 2) return [];
    return allCatalog
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [title, txType, allCatalog]);

  const { totalIncome, totalExpense, netBalance, spentByPocket } = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byPocket: Record<string, number> = {};

    for (const tx of monthlyTransactions) {
      const val = Number(tx.amount || 0);
      if (tx.type === 'income') {
        income += val;
      } else {
        expense += val;
        const pocketKey = tx.category || tx.budget_pocket || 'dapur';
        byPocket[pocketKey] = (byPocket[pocketKey] || 0) + val;
      }
    }

    return {
      totalIncome: income,
      totalExpense: expense,
      netBalance: income - expense,
      spentByPocket: byPocket,
    };
  }, [monthlyTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchTxQuery.trim().toLowerCase();
    return monthlyTransactions.filter((t) => {
      const pocketKey = t.category || t.budget_pocket || 'dapur';
      if (filterPocket === 'income' && t.type !== 'income') return false;
      if (
        filterPocket !== 'all' &&
        filterPocket !== 'income' &&
        (t.type !== 'expense' || pocketKey !== filterPocket)
      ) {
        return false;
      }
      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [monthlyTransactions, filterPocket, searchTxQuery]);

  // Pintasan rutin sesuai tab tipe transaksi aktif (Pemasukan vs Pengeluaran)
  const visibleRoutineChips = useMemo(
    () => selectedRoutines.filter((r) => r.type === txType),
    [selectedRoutines, txType]
  );

  const handleApplyRoutineChip = (routine: RoutinePresetItem) => {
    setTxType(routine.type);
    setTitle(routine.title);
    setAmount(Number(routine.defaultAmount || 0));
    if (routine.type === 'expense') {
      const validPocket = activePockets.some((p) => p.key === routine.pocketKey)
        ? routine.pocketKey
        : activePockets[0]?.key || 'dapur';
      setBudgetPocket(validPocket);
    }
  };

  const handleSelectCatalogExpense = (item: LocalCatalogItem) => {
    setTxType('expense');
    setTitle(item.name);
    setAmount(Number(item.estimated_price || 0));
    const validPocket = activePockets.some((p) => p.key === item.category)
      ? item.category
      : activePockets[0]?.key || 'dapur';
    setBudgetPocket(validPocket);
    setShowSuggestions(false);
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !profile) return;

    if (!amount || amount <= 0) {
      showToast('Masukkan nominal transaksi terlebih dahulu');
      return;
    }

    const resolvedCategory = txType === 'income' ? 'pemasukan' : budgetPocket;

    await localDB.transactions.add({
      id: uuidv4(),
      family_id: profile.familyId,
      recorded_by: profile.memberId,
      title: title.trim(),
      amount,
      type: txType,
      category: resolvedCategory,
      budget_pocket: resolvedCategory,
      transaction_date: txDate || todayStr,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setTitle('');
    setAmount(0);
    setShowSuggestions(false);
    setMobileFormOpen(false);
    showToast(
      txType === 'income'
        ? 'Pemasukan tercatat ke kas keluarga'
        : 'Pengeluaran tercatat ke pos anggaran'
    );
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    const nowIso = new Date().toISOString();

    // 1. Catat ke tombstone lokal agar tidak pernah muncul kembali saat sync pull
    addDeletedTxId(profile.familyId, id);

    // 2. Tandai soft-delete di IndexedDB lokal agar UI langsung responsif
    await localDB.transactions.update(id, {
      deleted_at: nowIso,
      updated_at: nowIso,
      sync_status: 'pending',
    });

    showToast('Catatan transaksi dihapus');

    // 3. Sinkronkan langsung penghapusan ke Supabase sebelum memicu syncAll
    try {
      const { error } = await supabase
        .from('transactions')
        .update({ deleted_at: nowIso, updated_at: nowIso })
        .eq('id', id);

      if (!error) {
        await localDB.transactions.update(id, { sync_status: 'synced' });
      }
    } catch {
      // Tetap aman saat offline; akan terkirim saat online kembali
    }

    syncEngine.syncAll(profile.familyId);
  };

  // --- HANDLER KUSTOMISASI POS ANGGARAN ---
  const handleToggleSystemPocket = (key: string) => {
    setDisabledPocketKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCreateCustomPocket = () => {
    const clean = newPocketName.trim();
    if (!clean) return;
    const slug =
      clean
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `pos_${Date.now()}`;

    if (
      DEFAULT_BUDGET_POCKETS.some((p) => p.key === slug) ||
      customPockets.some((p) => p.key === slug)
    ) {
      return;
    }

    const limitNum = newPocketLimit > 0 ? newPocketLimit : 500000;
    const newItem: BudgetPocketConfig = {
      key: slug,
      label: clean.startsWith('Pos ') ? clean : `Pos ${clean}`,
      shortLabel: clean.replace(/^Pos\s+/i, ''),
      color: 'bg-[#3B665A]',
      bgLight: 'bg-[#EBF3EF]',
      textColor: 'text-[#2F5249]',
      defaultLimit: limitNum,
      allowInShopping: true,
      isSystemDefault: false,
    };

    setCustomPockets((prev) => [...prev, newItem]);
    setPocketLimits((prev) => ({ ...prev, [slug]: limitNum }));
    setNewPocketName('');
    setNewPocketLimit(500000);
  };

  const handleRemoveCustomPocket = (key: string) => {
    setCustomPockets((prev) => prev.filter((p) => p.key !== key));
  };

  const handleSavePocketSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    localStorage.setItem(
      `sakeena_disabled_pockets_${profile.familyId}`,
      JSON.stringify(disabledPocketKeys)
    );
    localStorage.setItem(
      `sakeena_custom_pockets_${profile.familyId}`,
      JSON.stringify(customPockets)
    );
    localStorage.setItem(
      `sakeena_pocket_limits_${profile.familyId}`,
      JSON.stringify(pocketLimits)
    );

    const updatedActive = getFamilyActivePockets(profile.familyId);
    setActivePockets(updatedActive);
    if (
      updatedActive.length > 0 &&
      !updatedActive.some((p) => p.key === budgetPocket)
    ) {
      setBudgetPocket(updatedActive[0].key);
    }
    setIsEditingPockets(false);
    showToast('Pengaturan pos anggaran disimpan');
  };

  // --- HANDLER KUSTOMISASI PINTASAN RUTIN ---
  const handleToggleRoutinePreset = (preset: RoutinePresetItem) => {
    setSelectedRoutines((prev) => {
      const exists = prev.some((r) => r.id === preset.id);
      if (exists) {
        return prev.filter((r) => r.id !== preset.id);
      }
      return [...prev, preset];
    });
  };

  const handleUpdateRoutineAmount = (id: string, val: number) => {
    setSelectedRoutines((prev) =>
      prev.map((r) => (r.id === id ? { ...r, defaultAmount: val } : r))
    );
  };

  const handleAddCustomRoutine = () => {
    const clean = customRoutineTitle.trim();
    if (!clean) return;
    const newItem: RoutinePresetItem = {
      id: `custom-${uuidv4()}`,
      title: clean,
      type: customRoutineType,
      pocketKey: customRoutineType === 'income' ? 'pemasukan' : customRoutinePocket,
      defaultAmount: customRoutineAmount || 0,
    };
    setSelectedRoutines((prev) => [...prev, newItem]);
    setCustomRoutineTitle('');
    setCustomRoutineAmount(0);
  };

  const handleSaveRoutines = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    localStorage.setItem(
      `sakeena_routines_${profile.familyId}`,
      JSON.stringify(selectedRoutines)
    );
    setIsEditingRoutines(false);
    showToast('Pintasan transaksi rutin diperbarui');
  };

  const getPocketConfig = (key: string) => {
    return (
      activePockets.find((p) => p.key === key) ||
      DEFAULT_BUDGET_POCKETS.find((p) => p.key === key) || {
        key,
        label: key,
        shortLabel: key,
        color: 'bg-[#3B665A]',
        bgLight: 'bg-stone-100',
        textColor: 'text-stone-700',
        defaultLimit: 1000000,
        allowInShopping: true,
      }
    );
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER HIJAU SAGE + RINGKASAN ARUS KAS */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-normal text-white/80">
              Keuangan & Pos Anggaran
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-medium text-white tracking-tight">
              Arus Kas Keluarga
            </h1>
            <p className="mt-0.5 text-xs font-normal text-white/80">
              Terhubung otomatis dengan pencatatan belanja rumah tangga
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {/* Navigasi Bulan */}
            <div className="flex items-center gap-1 rounded-2xl bg-white/15 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
                title="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setMonthOffset(0)}
                className="px-2.5 py-1 rounded-xl text-xs font-medium text-white min-w-[116px] text-center capitalize cursor-pointer"
              >
                {monthLabel}
              </button>

              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
                title="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Link
              href="/keuangan/laporan"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-3.5 py-2 text-xs font-medium transition-colors"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Laporan</span>
            </Link>
          </div>
        </div>

        {/* 3 Metrik Ringkasan dalam Kartu Sage */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-1">
          <div
            onClick={() =>
              setFilterPocket((prev) => (prev === 'income' ? 'all' : 'income'))
            }
            className="rounded-2xl bg-white/12 hover:bg-white/18 border border-white/10 p-3 sm:p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-white/80">
              <span>Pemasukan</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-200 hidden sm:block" />
            </div>
            <p className="mt-1 text-sm sm:text-lg font-semibold text-white truncate">
              Rp {totalIncome.toLocaleString('id-ID')}
            </p>
          </div>

          <div
            onClick={() => setFilterPocket('all')}
            className="rounded-2xl bg-white/12 hover:bg-white/18 border border-white/10 p-3 sm:p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-white/80">
              <span>Pengeluaran</span>
              <TrendingDown className="h-3.5 w-3.5 text-amber-200 hidden sm:block" />
            </div>
            <p className="mt-1 text-sm sm:text-lg font-semibold text-white truncate">
              Rp {totalExpense.toLocaleString('id-ID')}
            </p>
          </div>

          <div className="rounded-2xl bg-white/18 border border-white/15 p-3 sm:p-4">
            <div className="flex items-center justify-between text-[11px] text-white/85">
              <span>Sisa Kas</span>
            </div>
            <p className="mt-1 text-sm sm:text-lg font-semibold text-white truncate">
              {netBalance < 0 ? '-' : ''}Rp{' '}
              {Math.abs(netBalance).toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </section>

      {/* Tombol Buka Form Catat Transaksi di Mobile */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileFormOpen((prev) => !prev)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] text-white py-3 px-4 text-xs font-medium shadow-2xs cursor-pointer"
        >
          {mobileFormOpen ? (
            <>
              <X className="h-4 w-4" />
              <span>Tutup Form Transaksi</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Catat Pemasukan / Pengeluaran</span>
            </>
          )}
        </button>
      </div>

      {/* 2. GRID UTAMA 2 KOLOM: Form + Pos Anggaran Kiri (5 Kolom) & Riwayat Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* KOLOM KIRI: Form Catat Transaksi + Alokasi Pos Anggaran */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          {/* Form Catat Transaksi Baru */}
          <div className={mobileFormOpen ? 'block' : 'hidden lg:block'}>
            <form
              onSubmit={handleAddTransaction}
              className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-[#F5F3EE] p-1">
                  <button
                    type="button"
                    onClick={() => setTxType('expense')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      txType === 'expense'
                        ? 'bg-white text-stone-800 shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />
                    <span>Pengeluaran</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTxType('income')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      txType === 'income'
                        ? 'bg-white text-stone-800 shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#3B665A]" />
                    <span>Pemasukan</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingRoutines(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] text-stone-700 px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>Atur Rutin</span>
                </button>
              </div>

              {/* Bar Pintasan Rutin */}
              {visibleRoutineChips.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="text-[11px] font-normal text-stone-400 inline-flex items-center gap-1 shrink-0">
                    <Repeat className="h-3 w-3" /> Cepat:
                  </span>
                  {visibleRoutineChips.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleApplyRoutineChip(item)}
                      className="shrink-0 rounded-full bg-[#F8F7F4] hover:bg-[#EBF3EF] border border-stone-200/80 hover:border-[#8AB0A2] px-2.5 py-1 text-[11px] font-medium text-stone-700 transition-colors cursor-pointer"
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <div className="relative">
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">
                    Keterangan Transaksi
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    placeholder={
                      txType === 'expense'
                        ? 'Misal: Token Listrik / Belanja Dapur'
                        : 'Misal: Gaji bulanan / Rezeki tambahan'
                    }
                    value={title}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setShowSuggestions(true);
                    }}
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />

                  {showSuggestions && expenseSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                      {expenseSuggestions.map((sug) => (
                        <button
                          key={sug.id}
                          type="button"
                          onMouseDown={() => handleSelectCatalogExpense(sug)}
                          className="w-full flex items-center justify-between px-3.5 py-2 text-left hover:bg-[#F3F7F5] border-b border-stone-100 last:border-b-0 cursor-pointer"
                        >
                          <div>
                            <p className="text-xs font-medium text-stone-800">
                              {sug.name}
                            </p>
                            <p className="text-[10px] font-normal text-stone-500 capitalize">
                              Pos {sug.category}
                            </p>
                          </div>
                          <span className="text-xs font-medium text-[#3B665A]">
                            Rp {Number(sug.estimated_price).toLocaleString('id-ID')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Nominal (Rp)
                    </label>
                    <CurrencyInput
                      required
                      allowEmpty
                      placeholder="50.000"
                      value={amount}
                      onValueChange={(val) => setAmount(val)}
                      className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-sm font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                    />
                  </div>

                  {txType === 'expense' ? (
                    <div>
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">
                        Pos Anggaran
                      </label>
                      <select
                        value={budgetPocket}
                        onChange={(e) => setBudgetPocket(e.target.value)}
                        className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-2.5 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                      >
                        {activePockets.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">
                        Kategori
                      </label>
                      <div className="w-full rounded-xl border border-[#CFE2DB] bg-[#EBF3EF] px-3 py-2 text-xs font-medium text-[#2F5249]">
                        Pemasukan
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">
                    Tanggal Transaksi
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] py-2.5 px-4 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Transaksi</span>
              </button>
            </form>
          </div>

          {/* Alokasi Pos Anggaran */}
          <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-stone-800">
                  Alokasi Pos Anggaran
                </h2>
                <p className="text-[11px] font-normal text-stone-500">
                  Ketuk pos untuk menyaring riwayat transaksi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingPockets(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-2.5 py-1.5 text-[11px] font-medium text-stone-700 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Atur Pagu</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {activePockets.map((pocket) => {
                const spent = spentByPocket[pocket.key] || 0;
                const limit = pocketLimits[pocket.key] ?? pocket.defaultLimit;
                const pct =
                  limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
                const isOver = limit > 0 && spent > limit;
                const isSelected = filterPocket === pocket.key;

                return (
                  <div
                    key={pocket.key}
                    onClick={() =>
                      setFilterPocket((prev) =>
                        prev === pocket.key ? 'all' : pocket.key
                      )
                    }
                    className={`p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F3F7F5] border-[#4D7C72]'
                        : 'bg-[#F8F7F4] border-stone-200/70 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-stone-800">
                        {pocket.shortLabel}
                      </span>
                      <span
                        className={`font-semibold ${
                          isOver ? 'text-rose-600' : 'text-stone-700'
                        }`}
                      >
                        Rp {spent.toLocaleString('id-ID')}{' '}
                        <span className="text-stone-400 font-normal">
                          / Rp {limit.toLocaleString('id-ID')}
                        </span>
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-stone-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver ? 'bg-rose-500' : 'bg-[#4D7C72]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: Riwayat Transaksi */}
        <div className="lg:col-span-7 rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-stone-800">
                Riwayat Transaksi ({filteredTransactions.length})
              </h2>
              <p className="text-xs font-normal text-stone-500">
                Catatan arus kas bulan {monthLabel}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-44">
                <Search
                  className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={searchTxQuery}
                  onChange={(e) => setSearchTxQuery(e.target.value)}
                  placeholder="Cari transaksi..."
                  className="w-full rounded-xl bg-[#F8F7F4] pl-8 pr-3 py-1.5 text-xs font-normal text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-stone-200"
                />
              </div>

              {filterPocket !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterPocket('all')}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#EBF3EF] text-[#2F5249] px-2.5 py-1.5 text-xs font-medium hover:bg-[#DFECE6] cursor-pointer shrink-0"
                >
                  <span>Reset</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F7F4] border border-dashed border-stone-200 p-10 text-center space-y-1.5">
              <Wallet
                className="h-8 w-8 text-stone-300 mx-auto"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-stone-700">
                Belum ada catatan transaksi di tampilan ini
              </p>
              <p className="text-xs font-normal text-stone-500">
                Pilih pintasan rutin atau catat transaksi baru melalui formulir.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => {
                const isIncome = tx.type === 'income';
                const pocketCfg = getPocketConfig(
                  tx.category || tx.budget_pocket || 'dapur'
                );

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] px-4 py-3 border border-stone-200/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isIncome
                            ? 'bg-[#EBF3EF] text-[#3B665A]'
                            : `${pocketCfg.bgLight} ${pocketCfg.textColor}`
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-medium text-stone-800 truncate">
                          {tx.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] font-normal text-stone-500 mt-0.5">
                          <span className="capitalize">
                            {isIncome ? 'Pemasukan' : pocketCfg.shortLabel}
                          </span>
                          <span>•</span>
                          <span>
                            {new Date(
                              tx.transaction_date + 'T00:00:00'
                            ).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-semibold ${
                          isIncome ? 'text-[#3B665A]' : 'text-stone-800'
                        }`}
                      >
                        {isIncome ? '+' : '-'}Rp{' '}
                        {Number(tx.amount).toLocaleString('id-ID')}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(tx.id)}
                        title="Hapus transaksi"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ATUR POS ANGGARAN & PAGU BULANAN */}
      {isEditingPockets && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Atur Pos Anggaran & Pagu
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Otomatis tersinkronisasi dengan kategori di halaman Belanja
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingPockets(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePocketSettings} className="mt-4 space-y-4">
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-stone-500">
                  Pos Anggaran Bawaan
                </p>
                {DEFAULT_BUDGET_POCKETS.map((p) => {
                  const isEnabled = !disabledPocketKeys.includes(p.key);
                  return (
                    <div
                      key={p.key}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] px-3.5 py-2.5 border border-stone-200/70"
                    >
                      <label className="inline-flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => handleToggleSystemPocket(p.key)}
                          className="rounded border-stone-300 accent-[#3B665A]"
                        />
                        <span>{p.label}</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-stone-400">Rp</span>
                        <CurrencyInput
                          disabled={!isEnabled}
                          value={pocketLimits[p.key] ?? p.defaultLimit}
                          onValueChange={(val) =>
                            setPocketLimits((prev) => ({
                              ...prev,
                              [p.key]: val,
                            }))
                          }
                          className="w-32 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-right text-xs font-semibold text-stone-800 disabled:opacity-40 focus:border-[#4D7C72] focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {customPockets.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-stone-500">
                    Pos Kustom Keluarga Anda
                  </p>
                  {customPockets.map((cp) => (
                    <div
                      key={cp.key}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#F3F7F5] px-3.5 py-2.5 border border-[#CFE2DB]"
                    >
                      <span className="text-xs font-medium text-[#2F5249]">
                        {cp.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-stone-400">Rp</span>
                        <CurrencyInput
                          value={pocketLimits[cp.key] ?? cp.defaultLimit}
                          onValueChange={(val) =>
                            setPocketLimits((prev) => ({
                              ...prev,
                              [cp.key]: val,
                            }))
                          }
                          className="w-28 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-stone-800 focus:border-[#4D7C72] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomPocket(cp.key)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-stone-100">
                <p className="text-[11px] font-medium text-stone-500 mb-2">
                  Tambah Pos Anggaran Baru
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nama pos (misal: Cicilan / Orang Tua)"
                    value={newPocketName}
                    onChange={(e) => setNewPocketName(e.target.value)}
                    className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                  <CurrencyInput
                    allowEmpty
                    placeholder="Pagu (Rp)"
                    value={newPocketLimit}
                    onValueChange={(val) => setNewPocketLimit(val)}
                    className="w-28 rounded-xl border border-stone-200 bg-[#F8F7F4] px-2.5 py-2 text-right text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomPocket}
                    className="rounded-xl bg-stone-800 px-3 py-2 text-xs font-medium text-white hover:bg-stone-900 cursor-pointer shrink-0"
                  >
                    + Pos
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEditingPockets(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Simpan Pengaturan Pos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: KUSTOMISASI PINTASAN PEMASUKAN & PENGELUARAN RUTIN */}
      {isEditingRoutines && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Atur Pintasan Rutin
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Pilih dari daftar bawaan atau buat pintasan transaksi rutin Anda sendiri
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingRoutines(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoutines} className="mt-4 space-y-4">
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-stone-500">
                  Pilihan Rutin Bawaan
                </p>
                {SYSTEM_ROUTINE_PRESETS.map((preset) => {
                  const activeItem = selectedRoutines.find((r) => r.id === preset.id);
                  const isChecked = Boolean(activeItem);

                  return (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8F7F4] px-3.5 py-2 border border-stone-200/70"
                    >
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-800 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleRoutinePreset(preset)}
                          className="rounded border-stone-300 accent-[#3B665A] shrink-0"
                        />
                        <span className="truncate">{preset.title}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                            preset.type === 'income'
                              ? 'bg-[#EBF3EF] text-[#2F5249]'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {preset.type === 'income' ? 'Masuk' : 'Keluar'}
                        </span>
                      </label>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs text-stone-400">Rp</span>
                        <CurrencyInput
                          disabled={!isChecked}
                          value={activeItem ? activeItem.defaultAmount : preset.defaultAmount}
                          onValueChange={(val) =>
                            handleUpdateRoutineAmount(preset.id, val)
                          }
                          className="w-28 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-stone-800 disabled:opacity-40 focus:border-[#4D7C72] focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedRoutines.filter((r) => r.id.startsWith('custom-')).length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-stone-500">
                    Pintasan Rutin Kustom Anda
                  </p>
                  {selectedRoutines
                    .filter((r) => r.id.startsWith('custom-'))
                    .map((cr) => (
                      <div
                        key={cr.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#F3F7F5] px-3.5 py-2 border border-[#CFE2DB]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Check className="h-3.5 w-3.5 text-[#3B665A] shrink-0" />
                          <span className="text-xs font-medium text-stone-800 truncate">
                            {cr.title}
                          </span>
                          <span className="text-[10px] font-normal text-[#2F5249]">
                            (Rp {cr.defaultAmount.toLocaleString('id-ID')})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRoutines((prev) =>
                              prev.filter((item) => item.id !== cr.id)
                            )
                          }
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              )}

              <div className="pt-2 border-t border-stone-100 space-y-2">
                <p className="text-[11px] font-medium text-stone-500">
                  Tambah Pintasan Rutin Baru
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Nama rutin (misal: Gaji / Arisan)"
                    value={customRoutineTitle}
                    onChange={(e) => setCustomRoutineTitle(e.target.value)}
                    className="sm:col-span-5 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                  <select
                    value={customRoutineType}
                    onChange={(e) =>
                      setCustomRoutineType(e.target.value as 'expense' | 'income')
                    }
                    className="sm:col-span-3 rounded-xl border border-stone-200 bg-[#F8F7F4] px-2 py-2 text-xs font-medium text-stone-800"
                  >
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                  </select>
                  {customRoutineType === 'expense' ? (
                    <select
                      value={customRoutinePocket}
                      onChange={(e) => setCustomRoutinePocket(e.target.value)}
                      className="sm:col-span-4 rounded-xl border border-stone-200 bg-[#F8F7F4] px-2 py-2 text-xs font-medium text-stone-800"
                    >
                      {activePockets.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.shortLabel}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="sm:col-span-4 rounded-xl border border-[#CFE2DB] bg-[#EBF3EF] px-2.5 py-2 text-xs font-medium text-[#2F5249]">
                      Pemasukan
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <CurrencyInput
                    allowEmpty
                    placeholder="Nominal default (Rp)"
                    value={customRoutineAmount}
                    onValueChange={(val) => setCustomRoutineAmount(val)}
                    className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomRoutine}
                    className="rounded-xl bg-stone-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-900 cursor-pointer shrink-0"
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEditingRoutines(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Simpan Pintasan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}