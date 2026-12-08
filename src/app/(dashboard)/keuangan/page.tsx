'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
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
  PiggyBank,
  X,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

interface BudgetPocketConfig {
  key: string;
  label: string;
  color: string;
  bgLight: string;
  textColor: string;
  defaultLimit: number;
}

const BUDGET_POCKETS: BudgetPocketConfig[] = [
  {
    key: 'dapur',
    label: 'Pos Dapur & Makan',
    color: 'bg-teal-600',
    bgLight: 'bg-teal-50',
    textColor: 'text-teal-800',
    defaultLimit: 2500000,
  },
  {
    key: 'anak',
    label: 'Pos Kebutuhan Anak',
    color: 'bg-amber-500',
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-800',
    defaultLimit: 1500000,
  },
  {
    key: 'rumah',
    label: 'Pos Kebutuhan Rumah',
    color: 'bg-emerald-600',
    bgLight: 'bg-emerald-50',
    textColor: 'text-emerald-800',
    defaultLimit: 1000000,
  },
  {
    key: 'tagihan',
    label: 'Listrik, Air & Internet',
    color: 'bg-indigo-600',
    bgLight: 'bg-indigo-50',
    textColor: 'text-indigo-800',
    defaultLimit: 1200000,
  },
  {
    key: 'kesehatan',
    label: 'Pos Kesehatan',
    color: 'bg-rose-500',
    bgLight: 'bg-rose-50',
    textColor: 'text-rose-800',
    defaultLimit: 500000,
  },
  {
    key: 'tabungan',
    label: 'Tabungan & Dana Darurat',
    color: 'bg-stone-700',
    bgLight: 'bg-stone-100',
    textColor: 'text-stone-800',
    defaultLimit: 2000000,
  },
];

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

  // Batas anggaran per pos (tersimpan di localStorage per keluarga)
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});
  const [isEditingLimits, setIsEditingLimits] = useState(false);

  // Filter daftar transaksi
  const [filterPocket, setFilterPocket] = useState<string>('all');

  // Form transaksi baru
  const todayStr = new Date().toISOString().split('T')[0];
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetPocket, setBudgetPocket] = useState('dapur');
  const [txDate, setTxDate] = useState(todayStr);

  const { prefix: monthPrefix, label: monthLabel } = useMemo(
    () => getMonthPrefix(monthOffset),
    [monthOffset]
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) {
      const parsed: MemberProfile = JSON.parse(raw);
      setProfile(parsed);

      const savedLimits = localStorage.getItem(
        `sakeena_pocket_limits_${parsed.familyId}`
      );
      if (savedLimits) {
        setPocketLimits(JSON.parse(savedLimits));
      } else {
        const defaults: Record<string, number> = {};
        BUDGET_POCKETS.forEach((p) => {
          defaults[p.key] = p.defaultLimit;
        });
        setPocketLimits(defaults);
      }
    }
  }, []);

  const familyId = profile?.familyId || '';

  // Query Reaktif Transaksi Bulan Terpilih dari IndexedDB Lokal
  const monthlyTransactions = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const rows = await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter(
          (tx) =>
            !tx.deleted_at && tx.transaction_date.startsWith(monthPrefix)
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

  // Kalkulasi Total Pemasukan, Pengeluaran, dan Sisa Saldo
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
        const pocketKey = tx.budget_pocket || 'dapur';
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
    if (filterPocket === 'all') return monthlyTransactions;
    if (filterPocket === 'income') {
      return monthlyTransactions.filter((t) => t.type === 'income');
    }
    return monthlyTransactions.filter(
      (t) => t.type === 'expense' && t.budget_pocket === filterPocket
    );
  }, [monthlyTransactions, filterPocket]);

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || !profile) return;

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) return;

    await localDB.transactions.add({
      id: uuidv4(),
      family_id: profile.familyId,
      recorded_by: profile.memberId,
      title: title.trim(),
      amount: numericAmount,
      type: txType,
      budget_pocket: txType === 'income' ? 'pemasukan' : budgetPocket,
      transaction_date: txDate || todayStr,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setTitle('');
    setAmount('');
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    await localDB.transactions.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleSavePocketLimits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    localStorage.setItem(
      `sakeena_pocket_limits_${profile.familyId}`,
      JSON.stringify(pocketLimits)
    );
    setIsEditingLimits(false);
  };

  const getPocketConfig = (key: string) => {
    return (
      BUDGET_POCKETS.find((p) => p.key === key) || {
        key,
        label: key,
        color: 'bg-stone-600',
        bgLight: 'bg-stone-100',
        textColor: 'text-stone-700',
        defaultLimit: 1000000,
      }
    );
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Header & Navigasi Bulan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 mb-1">
            <Wallet className="h-3.5 w-3.5" />
            <span>Keuangan & Pos Anggaran</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Arus Kas Keluarga
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Pantau pembagian pos pengeluaran bulanan secara transparan.
          </p>
        </div>

        {/* Pemilih Bulan */}
        <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1.5 rounded-2xl border border-stone-200/80 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-teal-700 cursor-pointer"
            title="Bulan sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMonthOffset(0)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-stone-800 border border-stone-200 min-w-[130px] text-center cursor-pointer"
          >
            {monthLabel}
          </button>

          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-teal-700 cursor-pointer"
            title="Bulan berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Kartu Ringkasan Keuangan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">
              Total Pemasukan
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-700">
            Rp {totalIncome.toLocaleString('id-ID')}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">
              Total Pengeluaran
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-stone-900">
            Rp {totalExpense.toLocaleString('id-ID')}
          </p>
        </div>

        <div className="rounded-2xl bg-teal-900 text-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-teal-200">
              Selisih / Sisa Kas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-teal-200">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold">
            {netBalance < 0 ? '-' : ''}Rp{' '}
            {Math.abs(netBalance).toLocaleString('id-ID')}
          </p>
        </div>
      </div>

      {/* Form Catat Transaksi Baru */}
      <form
        onSubmit={handleAddTransaction}
        className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTxType('expense')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              txType === 'expense'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900'
            }`}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>Pengeluaran</span>
          </button>

          <button
            type="button"
            onClick={() => setTxType('income')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              txType === 'income'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900'
            }`}
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            <span>Pemasukan</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Keterangan Transaksi
            </label>
            <input
              type="text"
              required
              placeholder={
                txType === 'expense'
                  ? 'Contoh: Belanja sayur & lauk mingguan'
                  : 'Contoh: Gaji bulanan / Rezeki tambahan'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Nominal (Rp)
            </label>
            <input
              type="number"
              required
              min="100"
              step="100"
              placeholder="50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          {txType === 'expense' ? (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                Pos Anggaran
              </label>
              <select
                value={budgetPocket}
                onChange={(e) => setBudgetPocket(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-xs font-semibold text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
              >
                {BUDGET_POCKETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label.replace('Pos ', '')}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                Kategori
              </label>
              <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-800">
                Pemasukan
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Tanggal
            </label>
            <input
              type="date"
              required
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-1 flex items-end">
            <button
              type="submit"
              title="Simpan transaksi"
              className="w-full inline-flex items-center justify-center rounded-xl bg-teal-700 py-2.5 px-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </form>

      {/* Grid 2 Kolom: Kiri Progress Pos Anggaran, Kanan Riwayat Transaksi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri (5 Kolom): Kartu Pos Anggaran (Envelope Budgeting) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs h-fit space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Alokasi Pos Anggaran
              </h2>
              <p className="text-xs text-stone-500">
                Realisasi belanja vs batas anggaran
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsEditingLimits(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Atur Pagu</span>
            </button>
          </div>

          <div className="space-y-3.5">
            {BUDGET_POCKETS.map((pocket) => {
              const spent = spentByPocket[pocket.key] || 0;
              const limit = pocketLimits[pocket.key] || pocket.defaultLimit;
              const pct = Math.min(100, Math.round((spent / limit) * 100));
              const isOver = spent > limit;

              return (
                <div
                  key={pocket.key}
                  onClick={() =>
                    setFilterPocket((prev) =>
                      prev === pocket.key ? 'all' : pocket.key
                    )
                  }
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    filterPocket === pocket.key
                      ? 'bg-[#FAF8F5] border-teal-500 ring-2 ring-teal-500/10'
                      : 'bg-[#FAF8F5]/60 border-stone-200/70 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-stone-800">
                      {pocket.label}
                    </span>
                    <span
                      className={`font-semibold ${
                        isOver ? 'text-rose-600' : 'text-stone-600'
                      }`}
                    >
                      Rp {spent.toLocaleString('id-ID')}{' '}
                      <span className="text-stone-400 font-normal">
                        / Rp {limit.toLocaleString('id-ID')}
                      </span>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-2 w-full rounded-full bg-stone-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-rose-500' : pocket.color
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Kolom Kanan (7 Kolom): Riwayat Transaksi */}
        <div className="lg:col-span-7 bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Riwayat Transaksi ({filteredTransactions.length})
              </h2>
              <p className="text-xs text-stone-500">
                Klik kartu pos di sebelah kiri untuk menyaring riwayat
              </p>
            </div>

            {filterPocket !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterPocket('all')}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-50 text-teal-800 px-3 py-1.5 text-xs font-semibold hover:bg-teal-100 cursor-pointer"
              >
                <span>Tampilkan Semua</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-stone-200 p-10 text-center">
              <Wallet className="h-8 w-8 text-stone-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-700">
                Belum ada catatan transaksi di filter ini
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Catat pemasukan atau pengeluaran baru melalui formulir di atas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => {
                const isIncome = tx.type === 'income';
                const pocketCfg = getPocketConfig(tx.budget_pocket);

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] px-4 py-3 border border-stone-200/70"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isIncome
                            ? 'bg-emerald-100 text-emerald-700'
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
                        <p className="text-sm font-bold text-stone-900 truncate">
                          {tx.title}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5">
                          <span className="capitalize font-medium">
                            {isIncome ? 'Pemasukan' : tx.budget_pocket}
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
                        className={`text-sm font-bold ${
                          isIncome ? 'text-emerald-700' : 'text-stone-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}Rp{' '}
                        {Number(tx.amount).toLocaleString('id-ID')}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(tx.id)}
                        title="Hapus transaksi"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL ATUR PAGU ANGGARAN BULANAN */}
      {isEditingLimits && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Atur Pagu Anggaran Bulanan
                </h3>
                <p className="text-xs text-stone-500">
                  Sesuaikan target batas pengeluaran tiap pos keluarga
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingLimits(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePocketLimits} className="mt-4 space-y-3">
              {BUDGET_POCKETS.map((p) => (
                <div
                  key={p.key}
                  className="flex items-center justify-between gap-3"
                >
                  <label className="text-xs font-semibold text-stone-700">
                    {p.label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    value={pocketLimits[p.key] ?? p.defaultLimit}
                    onChange={(e) =>
                      setPocketLimits((prev) => ({
                        ...prev,
                        [p.key]: Number(e.target.value),
                      }))
                    }
                    className="w-36 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-right text-sm font-semibold text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
                  />
                </div>
              ))}

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEditingLimits(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Simpan Pagu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}