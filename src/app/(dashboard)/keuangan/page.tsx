'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from '@/config/budgetPockets';
import {
  FamilyFinanceConfig,
  pullFamilyFinanceConfig,
  readLocalFinanceConfig,
  RecurringFinanceRule,
  resolveActivePocketObjects,
} from '@/lib/finance/familyFinanceSync';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Settings,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  X,
  Repeat,
  Check,
  BarChart3,
  Search,
  Pencil,
  ShoppingBag,
  AlertCircle,
} from 'lucide-react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

interface EditableTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income';
  budget_pocket: string;
  transaction_date: string;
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
  const [sourceFilter, setSourceFilter] = useState<'all' | 'shopping' | 'manual'>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Konfigurasi Pos Anggaran & Jadwal Rutin dari Cloud (selaras dengan /pengaturan)
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});
  const [recurringRules, setRecurringRules] = useState<RecurringFinanceRule[]>([]);
  const [filterPocket, setFilterPocket] = useState<string>('all');

  // Form transaksi baru
  const todayStr = getLocalDateString();
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [budgetPocket, setBudgetPocket] = useState('dapur');
  const [txDate, setTxDate] = useState(todayStr);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Modal Edit Transaksi
  const [editingTx, setEditingTx] = useState<EditableTransaction | null>(null);

  // Status Sinkronisasi Cloud
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncingTx, setIsSyncingTx] = useState<boolean>(false);

  const { prefix: monthPrefix, label: monthLabel } = useMemo(
    () => getMonthPrefix(monthOffset),
    [monthOffset]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Terapkan konfigurasi keuangan keluarga ke state
  const applyFinanceConfig = useCallback((cfg: FamilyFinanceConfig) => {
    const resolvedPockets = resolveActivePocketObjects(cfg.activePocketKeys);
    setActivePockets(resolvedPockets);
    setPocketLimits(cfg.pocketLimits);
    setRecurringRules(cfg.recurringRules);
    setBudgetPocket((prev) =>
      resolvedPockets.some((p) => p.key === prev)
        ? prev
        : resolvedPockets[0]?.key || 'dapur'
    );
  }, []);

  // Memuat dari cache lokal lalu menyinkronkan konfigurasi terbaru dari Supabase
  const loadFamilyFinanceConfig = useCallback(
    async (famId: string) => {
      if (!famId) return;
      const localCfg = readLocalFinanceConfig(famId);
      applyFinanceConfig(localCfg);

      const cloudCfg = await pullFamilyFinanceConfig(famId);
      applyFinanceConfig(cloudCfg);
    },
    [applyFinanceConfig]
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    loadFamilyFinanceConfig(parsed.familyId);

    // Segarkan konfigurasi otomatis saat pengguna kembali dari tab/halaman /pengaturan
    const handleFocus = () => loadFamilyFinanceConfig(parsed.familyId);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadFamilyFinanceConfig]);

  const familyId = profile?.familyId || '';

  // Query Reaktif Transaksi Bulan Terpilih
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
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      });
    },
    [familyId, monthPrefix],
    []
  );

  // Sinkronisasi Push & Pull Transaksi dengan Supabase
  const syncTransactionsWithCloud = useCallback(
    async (targetFamilyId: string, showFeedback = false) => {
      if (!targetFamilyId) return;
      setIsSyncingTx(true);
      try {
        const pendingRows = await localDB.transactions
          .where('family_id')
          .equals(targetFamilyId)
          .filter((tx) => tx.sync_status === 'pending')
          .toArray();

        for (const row of pendingRows) {
          const dbPayload = {
            id: row.id,
            family_id: row.family_id,
            recorded_by: row.recorded_by ?? null,
            title: row.title,
            amount: Number(row.amount || 0),
            type: row.type,
            budget_pocket: row.budget_pocket || row.category || 'dapur',
            transaction_date: row.transaction_date,
            updated_at: row.updated_at || new Date().toISOString(),
            deleted_at: row.deleted_at ?? null,
          };

          let { error } = await supabase
            .from('transactions')
            .upsert(dbPayload, { onConflict: 'id' });

          if (error && error.message.toLowerCase().includes('foreign key')) {
            const retry = await supabase
              .from('transactions')
              .upsert({ ...dbPayload, recorded_by: null }, { onConflict: 'id' });
            error = retry.error;
          }

          if (!error) {
            await localDB.transactions.update(row.id, { sync_status: 'synced' });
          } else {
            console.error('[Keuangan Push Error]:', error.message, dbPayload);
            if (showFeedback) {
              showToast(`Gagal kirim ke cloud: ${error.message}`);
            }
          }
        }

        const { data: remoteRows, error: pullError } = await supabase
          .from('transactions')
          .select('*')
          .eq('family_id', targetFamilyId)
          .order('transaction_date', { ascending: false })
          .limit(300);

        if (!pullError && remoteRows) {
          const deletedSet = getDeletedTxIds(targetFamilyId);
          const mapped = remoteRows
            .filter((r) => !deletedSet.has(r.id))
            .map((r) => ({
              ...r,
              category: r.budget_pocket || 'dapur',
              sync_status: 'synced' as const,
            }));
          await localDB.transactions.bulkPut(mapped);
        }

        const remainingPending = await localDB.transactions
          .where('family_id')
          .equals(targetFamilyId)
          .filter((tx) => !tx.deleted_at && tx.sync_status === 'pending')
          .count();
        setPendingSyncCount(remainingPending);

        if (showFeedback && remainingPending === 0) {
          showToast('Seluruh data keuangan tersinkronisasi ke cloud');
        }
      } finally {
        setIsSyncingTx(false);
      }
    },
    [showToast]
  );

  // Realtime listener untuk transaksi & konfigurasi keuangan keluarga (pagu + rutinitas)
  useEffect(() => {
    if (!profile?.familyId) return;

    syncTransactionsWithCloud(profile.familyId, false);
    syncEngine.syncAll(profile.familyId);

    const txChannel = supabase
      .channel(`keuangan-tx-${profile.familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `family_id=eq.${profile.familyId}`,
        },
        () => {
          syncTransactionsWithCloud(profile.familyId, false);
        }
      )
      .subscribe();

    const settingsChannel = supabase
      .channel(`keuangan-settings-${profile.familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'family_finance_settings',
          filter: `family_id=eq.${profile.familyId}`,
        },
        async () => {
          const latest = await pullFamilyFinanceConfig(profile.familyId);
          applyFinanceConfig(latest);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(txChannel);
      supabase.removeChannel(settingsChannel);
    };
  }, [
    profile?.familyId,
    syncTransactionsWithCloud,
    applyFinanceConfig,
  ]);

  // Query Katalog Master untuk Autocomplete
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

  // Kalkulasi Arus Kas & Realisasi Pagu
  const {
    totalIncome,
    totalExpense,
    netBalance,
    spentByPocket,
    totalAllocatedBudget,
    budgetAbsorptionPct,
  } = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byPocket: Record<string, number> = {};

    for (const tx of monthlyTransactions) {
      const val = Number(tx.amount || 0);
      if (tx.type === 'income') {
        income += val;
      } else {
        expense += val;
        const pocketKey = tx.budget_pocket || tx.category || 'dapur';
        byPocket[pocketKey] = (byPocket[pocketKey] || 0) + val;
      }
    }

    const totalLimit = activePockets.reduce(
      (sum, p) => sum + Number(pocketLimits[p.key] ?? p.defaultLimit ?? 0),
      0
    );
    const absorption =
      totalLimit > 0 ? Math.round((expense / totalLimit) * 100) : 0;

    return {
      totalIncome: income,
      totalExpense: expense,
      netBalance: income - expense,
      spentByPocket: byPocket,
      totalAllocatedBudget: totalLimit,
      budgetAbsorptionPct: absorption,
    };
  }, [monthlyTransactions, activePockets, pocketLimits]);

  const filteredTransactions = useMemo(() => {
    const q = searchTxQuery.trim().toLowerCase();
    return monthlyTransactions.filter((t) => {
      const pocketKey = t.budget_pocket || t.category || 'dapur';
      const isFromShopping = t.title.toLowerCase().startsWith('belanja:');

      if (filterPocket === 'income' && t.type !== 'income') return false;
      if (
        filterPocket !== 'all' &&
        filterPocket !== 'income' &&
        (t.type !== 'expense' || pocketKey !== filterPocket)
      ) {
        return false;
      }

      if (sourceFilter === 'shopping' && !isFromShopping) return false;
      if (sourceFilter === 'manual' && isFromShopping) return false;

      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [monthlyTransactions, filterPocket, sourceFilter, searchTxQuery]);

  // Chip pintasan cepat diambil langsung dari jadwal rutinitas aktif di /pengaturan
  const visibleRoutineChips = useMemo(
    () => recurringRules.filter((r) => r.isActive && r.type === txType),
    [recurringRules, txType]
  );

  const handleApplyRoutineChip = (routine: RecurringFinanceRule) => {
    setTxType(routine.type);
    setTitle(routine.title);
    setAmount(Number(routine.amount || 0));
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

    const resolvedPocket = txType === 'income' ? 'pemasukan' : budgetPocket;

    await localDB.transactions.add({
      id: uuidv4(),
      family_id: profile.familyId,
      recorded_by: profile.memberId,
      title: title.trim(),
      amount,
      type: txType,
      category: resolvedPocket,
      budget_pocket: resolvedPocket,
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

    await syncTransactionsWithCloud(profile.familyId, false);
    syncEngine.syncAll(profile.familyId);
  };

  const handleSaveEditTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx || !profile || !editingTx.title.trim()) return;
    if (editingTx.amount <= 0) {
      showToast('Nominal transaksi harus lebih dari 0');
      return;
    }

    const nowIso = new Date().toISOString();
    const resolvedPocket =
      editingTx.type === 'income' ? 'pemasukan' : editingTx.budget_pocket;

    await localDB.transactions.update(editingTx.id, {
      title: editingTx.title.trim(),
      amount: Number(editingTx.amount),
      type: editingTx.type,
      category: resolvedPocket,
      budget_pocket: resolvedPocket,
      transaction_date: editingTx.transaction_date,
      updated_at: nowIso,
      sync_status: 'pending',
    });

    setEditingTx(null);
    showToast('Perubahan transaksi disimpan');
    await syncTransactionsWithCloud(profile.familyId, false);
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    const nowIso = new Date().toISOString();

    addDeletedTxId(profile.familyId, id);

    await localDB.transactions.update(id, {
      deleted_at: nowIso,
      updated_at: nowIso,
      sync_status: 'pending',
    });

    showToast('Catatan transaksi dihapus');

    try {
      const { error } = await supabase
        .from('transactions')
        .update({ deleted_at: nowIso, updated_at: nowIso })
        .eq('id', id);

      if (!error) {
        await localDB.transactions.update(id, { sync_status: 'synced' });
      }
    } catch {
      // Tetap aman saat offline
    }

    syncEngine.syncAll(profile.familyId);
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
              Keuangan & Tata Kelola Anggaran
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-medium text-white tracking-tight">
              Arus Kas Keluarga
            </h1>
            <p className="mt-0.5 text-xs font-normal text-white/80">
              Terhubung otomatis dengan pencatatan belanja & pengaturan pagu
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
              href="/pengaturan"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/15 text-white px-3.5 py-2 text-xs font-medium transition-colors"
              title="Atur pagu & pintasan rutin di Pengaturan"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Pengaturan</span>
            </Link>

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

      {/* Banner Sinkronisasi Tertunda */}
      {pendingSyncCount > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              Ada <strong>{pendingSyncCount} transaksi</strong> lokal yang belum
              tersinkronisasi ke cloud.
            </span>
          </div>
          <button
            type="button"
            disabled={isSyncingTx}
            onClick={() => syncTransactionsWithCloud(profile.familyId, true)}
            className="shrink-0 rounded-xl bg-amber-800 px-3 py-1.5 text-white font-medium cursor-pointer disabled:opacity-50"
          >
            {isSyncingTx ? 'Mengirim...' : 'Kirim ke Cloud'}
          </button>
        </div>
      )}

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

      {/* 2. GRID UTAMA 2 KOLOM: Form + Tata Kelola Pagu Kiri (5 Kolom) & Riwayat Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* KOLOM KIRI: Form Catat Transaksi + Pengendalian Pagu Pos */}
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

                <Link
                  href="/pengaturan"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] text-stone-700 px-2.5 py-1.5 text-[11px] font-medium transition-colors"
                  title="Kelola pintasan rutin di Pengaturan"
                >
                  <Settings className="h-3 w-3" />
                  <span>Atur Rutinitas</span>
                </Link>
              </div>

              {/* Bar Pintasan Rutin (Tersinkron dari /pengaturan) */}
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
                        ? 'Misal: Token Listrik / Cicilan / Belanja Dapur'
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

          {/* Tata Kelola & Realisasi Pagu Anggaran */}
          <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-stone-800">
                  Realisasi Pagu Anggaran
                </h2>
                <p className="text-[11px] font-normal text-stone-500">
                  Serapan total {budgetAbsorptionPct}% dari pagu Rp{' '}
                  {totalAllocatedBudget.toLocaleString('id-ID')}
                </p>
              </div>
              <Link
                href="/pengaturan"
                className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-2.5 py-1.5 text-[11px] font-medium text-stone-700 transition-colors shrink-0"
              >
                <Settings className="h-3 w-3" />
                <span>Atur Pagu</span>
              </Link>
            </div>

            <div className="space-y-2.5">
              {activePockets.map((pocket) => {
                const spent = spentByPocket[pocket.key] || 0;
                const limit = pocketLimits[pocket.key] ?? pocket.defaultLimit;
                const remaining = limit - spent;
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
                    <div className="flex items-center justify-between text-xs mb-1">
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

                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span
                        className={
                          isOver ? 'text-rose-600 font-medium' : 'text-stone-500'
                        }
                      >
                        {isOver
                          ? `Melebihi pagu Rp ${Math.abs(remaining).toLocaleString('id-ID')}`
                          : `Sisa pagu Rp ${remaining.toLocaleString('id-ID')}`}
                      </span>
                      <span className="text-stone-400">
                        {limit > 0 ? `${Math.round((spent / limit) * 100)}%` : '0%'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: Riwayat & Audit Transaksi */}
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

              {(filterPocket !== 'all' || sourceFilter !== 'all' || searchTxQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterPocket('all');
                    setSourceFilter('all');
                    setSearchTxQuery('');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#EBF3EF] text-[#2F5249] px-2.5 py-1.5 text-xs font-medium hover:bg-[#DFECE6] cursor-pointer shrink-0"
                >
                  <span>Reset</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Filter Cepat Sumber Transaksi */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { key: 'all', label: 'Semua Sumber' },
                { key: 'shopping', label: 'Otomatis Belanja' },
                { key: 'manual', label: 'Catat Manual' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSourceFilter(tab.key)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  sourceFilter === tab.key
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-[#F5F3EE] text-stone-600 hover:bg-[#EAE7DF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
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
                const isFromShopping = tx.title.toLowerCase().startsWith('belanja:');
                const pocketCfg = getPocketConfig(
                  tx.budget_pocket || tx.category || 'dapur'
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
                        ) : isFromShopping ? (
                          <ShoppingBag className="h-4 w-4" />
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

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-sm font-semibold mr-1 ${
                          isIncome ? 'text-[#3B665A]' : 'text-stone-800'
                        }`}
                      >
                        {isIncome ? '+' : '-'}Rp{' '}
                        {Number(tx.amount).toLocaleString('id-ID')}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setEditingTx({
                            id: tx.id,
                            title: tx.title,
                            amount: Number(tx.amount),
                            type: tx.type,
                            budget_pocket:
                              tx.budget_pocket || tx.category || 'dapur',
                            transaction_date: tx.transaction_date,
                          })
                        }
                        title="Ubah transaksi"
                        className="p-1.5 text-stone-400 hover:text-[#3B665A] rounded-xl hover:bg-[#EBF3EF] transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>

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

      {/* MODAL EDIT TRANSAKSI */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Ubah Catatan Transaksi
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Perbarui nominal, pos anggaran, atau tanggal pencatatan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTransaction} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Keterangan Transaksi
                </label>
                <input
                  type="text"
                  required
                  value={editingTx.title}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">
                    Nominal (Rp)
                  </label>
                  <CurrencyInput
                    required
                    value={editingTx.amount}
                    onValueChange={(val) =>
                      setEditingTx({ ...editingTx, amount: val })
                    }
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-sm font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                </div>

                {editingTx.type === 'expense' ? (
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Pos Anggaran
                    </label>
                    <select
                      value={editingTx.budget_pocket}
                      onChange={(e) =>
                        setEditingTx({
                          ...editingTx,
                          budget_pocket: e.target.value,
                        })
                      }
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
                  value={editingTx.transaction_date}
                  onChange={(e) =>
                    setEditingTx({
                      ...editingTx,
                      transaction_date: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}