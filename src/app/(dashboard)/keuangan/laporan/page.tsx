'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { localDB } from '@/lib/db/dexie';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingUp,
  TrendingDown,
  Scale,
  PieChart,
  Check,
  Wallet,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

const POCKET_PALETTE = [
  '#3B665A',
  '#5C8A7C',
  '#7FA389',
  '#B08968',
  '#C49A76',
  '#647D82',
  '#8DA898',
  '#9E7B7F',
];

function shiftMonthPrefix(prefix: string, delta: number): string {
  const [y, m] = prefix.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const ny = d.getFullYear();
  const nm = String(d.getMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

function formatMonthLabel(prefix: string, short = false): string {
  const [y, m] = prefix.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('id-ID', {
    month: short ? 'short' : 'long',
    year: short ? undefined : 'numeric',
  });
}

export default function LaporanKeuanganPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const pockets = getFamilyActivePockets(parsed.familyId);
    setActivePockets(pockets);

    const savedLimits = localStorage.getItem(
      `sakeena_pocket_limits_${parsed.familyId}`
    );
    if (savedLimits) {
      try {
        setPocketLimits(JSON.parse(savedLimits));
      } catch {
        // Abaikan jika tidak valid
      }
    }
  }, []);

  const familyId = profile?.familyId || '';

  // Ambil seluruh transaksi aktif milik keluarga untuk analisis bulan terpilih & tren 6 bulan
  const allTransactions = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter((tx) => !tx.deleted_at)
        .toArray();
    },
    [familyId],
    []
  );

  // Daftar 6 bulan terakhir berakhir pada bulan terpilih
  const sixMonthKeys = useMemo(() => {
    const keys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      keys.push(shiftMonthPrefix(selectedMonth, -i));
    }
    return keys;
  }, [selectedMonth]);

  // Transaksi pada bulan terpilih
  const monthTransactions = useMemo(() => {
    return allTransactions
      .filter((tx) => tx.transaction_date.startsWith(selectedMonth))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
  }, [allTransactions, selectedMonth]);

  // Ringkasan Pemasukan, Pengeluaran & Selisih Bulan Terpilih
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byPocket: Record<string, number> = {};

    for (const tx of monthTransactions) {
      const amount = Number(tx.amount || 0);
      if (tx.type === 'income') {
        income += amount;
      } else {
        expense += amount;
        const key = tx.category || 'lainnya';
        byPocket[key] = (byPocket[key] || 0) + amount;
      }
    }

    const totalLimit = activePockets.reduce(
      (sum, p) => sum + (pocketLimits[p.key] ?? p.defaultLimit),
      0
    );

    const net = income - expense;
    const budgetPct =
      totalLimit > 0 ? Math.round((expense / totalLimit) * 100) : 0;

    return { income, expense, net, totalLimit, budgetPct, byPocket };
  }, [monthTransactions, activePockets, pocketLimits]);

  // Data per Pos Anggaran (urut dari pengeluaran terbesar)
  const pocketBreakdown = useMemo(() => {
    const knownKeys = new Set(activePockets.map((p) => p.key));
    const list = activePockets.map((p, idx) => {
      const spent = summary.byPocket[p.key] || 0;
      const limit = pocketLimits[p.key] ?? p.defaultLimit;
      const pctOfLimit = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const shareOfExpense =
        summary.expense > 0 ? Math.round((spent / summary.expense) * 100) : 0;

      return {
        key: p.key,
        label: p.shortLabel,
        spent,
        limit,
        pctOfLimit,
        shareOfExpense,
        color: POCKET_PALETTE[idx % POCKET_PALETTE.length],
      };
    });

    // Sertakan pos lain jika ada transaksi historis di luar pos aktif
    Object.entries(summary.byPocket).forEach(([key, spent], idx) => {
      if (!knownKeys.has(key) && spent > 0) {
        list.push({
          key,
          label: key.charAt(0).toUpperCase() + key.slice(1),
          spent,
          limit: 0,
          pctOfLimit: 0,
          shareOfExpense:
            summary.expense > 0 ? Math.round((spent / summary.expense) * 100) : 0,
          color: POCKET_PALETTE[(activePockets.length + idx) % POCKET_PALETTE.length],
        });
      }
    });

    return list.sort((a, b) => b.spent - a.spent);
  }, [activePockets, pocketLimits, summary]);

  // Tren 6 Bulan Terakhir
  const sixMonthTrend = useMemo(() => {
    return sixMonthKeys.map((prefix) => {
      let income = 0;
      let expense = 0;
      for (const tx of allTransactions) {
        if (!tx.transaction_date.startsWith(prefix)) continue;
        const val = Number(tx.amount || 0);
        if (tx.type === 'income') income += val;
        else expense += val;
      }
      return {
        prefix,
        label: formatMonthLabel(prefix, true),
        income,
        expense,
      };
    });
  }, [sixMonthKeys, allTransactions]);

  const maxTrendValue = useMemo(() => {
    let max = 0;
    for (const m of sixMonthTrend) {
      if (m.income > max) max = m.income;
      if (m.expense > max) max = m.expense;
    }
    return max || 1;
  }, [sixMonthTrend]);

  // 5 Pengeluaran Terbesar Bulan Ini
  const topExpenses = useMemo(() => {
    return monthTransactions
      .filter((tx) => tx.type !== 'income')
      .sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0))
      .slice(0, 5);
  }, [monthTransactions]);

  // Segmen SVG Donut Chart
  const donutSegments = useMemo(() => {
    const activeItems = pocketBreakdown.filter((p) => p.spent > 0);
    if (activeItems.length === 0 || summary.expense <= 0) return [];

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPct = 0;

    return activeItems.map((item) => {
      const fraction = item.spent / summary.expense;
      const strokeLength = fraction * circumference;
      const offset = -accumulatedPct * circumference;
      accumulatedPct += fraction;

      return {
        ...item,
        circumference,
        strokeLength,
        offset,
      };
    });
  }, [pocketBreakdown, summary.expense]);

  const handleExportCsv = () => {
    if (monthTransactions.length === 0) return;

    const headers = ['Tanggal', 'Tipe', 'Pos Anggaran', 'Keterangan', 'Nominal'];
    const rows = monthTransactions.map((tx) => [
      tx.transaction_date,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      tx.category,
      `"${(tx.title || '').replace(/"/g, '""')}"`,
      tx.amount,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-sakeena-${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setToastMsg('File CSV laporan berhasil diunduh');
    setTimeout(() => setToastMsg(null), 2300);
  };

  if (!profile) return null;

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi & Selektor Periode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/keuangan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Keuangan</span>
          </Link>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={monthTransactions.length === 0}
            className="sm:hidden inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-700 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#3B665A]" />
            <span>CSV</span>
          </button>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5">
          {/* Navigasi Bulan */}
          <div className="flex items-center gap-1 rounded-2xl bg-white border border-stone-200/80 px-2 py-1">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthPrefix(m, -1))}
              aria-label="Bulan sebelumnya"
              className="p-1.5 rounded-xl text-stone-500 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="min-w-[132px] text-center text-xs sm:text-sm font-medium text-stone-800 capitalize px-2">
              {formatMonthLabel(selectedMonth)}
            </span>

            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthPrefix(m, 1))}
              disabled={selectedMonth >= currentMonthPrefix}
              aria-label="Bulan berikutnya"
              className="p-1.5 rounded-xl text-stone-500 hover:bg-stone-100 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={monthTransactions.length === 0}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200/80 px-3.5 py-2 text-xs font-medium text-stone-700 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#3B665A]" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* 4 KARTU METRIK RINGKASAN (2x2 di Mobile, 4 Kolom di Desktop) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Pemasukan</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
              <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-lg font-semibold text-stone-800">
            Rp {summary.income.toLocaleString('id-ID')}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            Total dana masuk
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Pengeluaran</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
              <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-lg font-semibold text-stone-800">
            Rp {summary.expense.toLocaleString('id-ID')}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            {monthTransactions.filter((t) => t.type !== 'income').length} transaksi
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Selisih Bersih</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
              <Scale className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p
            className={`mt-2 text-base sm:text-lg font-semibold ${
              summary.net < 0 ? 'text-rose-700' : 'text-[#3B665A]'
            }`}
          >
            {summary.net < 0 ? '-' : '+'}Rp{' '}
            {Math.abs(summary.net).toLocaleString('id-ID')}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            {summary.net >= 0 ? 'Arus kas surplus' : 'Melebihi pemasukan'}
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Serapan Pagu</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-600">
              <Wallet className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-lg font-semibold text-stone-800">
            {summary.budgetPct}%
          </p>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                summary.budgetPct > 100 ? 'bg-rose-500' : 'bg-[#4D7C72]'
              }`}
              style={{ width: `${Math.min(100, summary.budgetPct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* GRID ANALISIS UTAMA: Kiri (7 Kolom) & Kanan (5 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI: Rincian per Pos Anggaran & Grafik Tren 6 Bulan */}
        <div className="lg:col-span-7 space-y-6">
          {/* Rincian Realisasi per Pos Anggaran */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Realisasi Pos Anggaran
                </h2>
                <p className="text-xs font-normal text-stone-500 mt-0.5">
                  Perbandingan pengeluaran aktual terhadap pagu masing-masing pos
                </p>
              </div>
              <Link
                href="/keuangan"
                className="text-xs font-medium text-[#3B665A] hover:underline"
              >
                Atur Pagu
              </Link>
            </div>

            {pocketBreakdown.every((p) => p.spent === 0 && p.limit === 0) ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-8 text-center text-xs text-stone-500">
                Belum ada catatan pengeluaran pada bulan ini.
              </div>
            ) : (
              <div className="space-y-3.5">
                {pocketBreakdown.map((item) => {
                  const isOver = item.limit > 0 && item.spent > item.limit;
                  const barWidth =
                    item.limit > 0
                      ? Math.min(100, item.pctOfLimit)
                      : item.shareOfExpense;

                  return (
                    <div
                      key={item.key}
                      className="rounded-2xl bg-[#F8F7F4] p-3.5 sm:p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-sm font-medium text-stone-800 truncate">
                            {item.label}
                          </span>
                          {isOver && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-800 shrink-0">
                              Melebihi pagu
                            </span>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-semibold text-stone-800">
                            Rp {item.spent.toLocaleString('id-ID')}
                          </span>
                          {item.limit > 0 && (
                            <span className="text-[11px] font-normal text-stone-400">
                              {' '}
                              / Rp {item.limit.toLocaleString('id-ID')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="h-2 w-full rounded-full bg-stone-200/70 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${barWidth}%`,
                            backgroundColor: isOver ? '#E11D48' : item.color,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-normal text-stone-500">
                        <span>{item.shareOfExpense}% dari total belanja bulan ini</span>
                        {item.limit > 0 && <span>{item.pctOfLimit}% pagu</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Grafik Tren Pemasukan vs Pengeluaran 6 Bulan Terakhir */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Arus Kas 6 Bulan Terakhir
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Ketuk kolom bulan untuk melihat detail laporan bulan tersebut
                </p>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#8AB0A2]" />
                  Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#3B665A]" />
                  Pengeluaran
                </span>
              </div>
            </div>

            <div className="pt-2">
              <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-44 px-1">
                {sixMonthTrend.map((m) => {
                  const incHeight = Math.max(
                    4,
                    Math.round((m.income / maxTrendValue) * 130)
                  );
                  const expHeight = Math.max(
                    4,
                    Math.round((m.expense / maxTrendValue) * 130)
                  );
                  const isActive = m.prefix === selectedMonth;

                  return (
                    <button
                      key={m.prefix}
                      type="button"
                      onClick={() => setSelectedMonth(m.prefix)}
                      className={`group flex flex-col items-center justify-end h-full rounded-2xl p-1.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-[#F2F6F4]' : 'hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full flex-1 pb-2">
                        <div
                          title={`Pemasukan: Rp ${m.income.toLocaleString('id-ID')}`}
                          style={{ height: `${incHeight}px` }}
                          className="w-2.5 sm:w-3.5 rounded-t-md bg-[#9ABCB0] transition-all"
                        />
                        <div
                          title={`Pengeluaran: Rp ${m.expense.toLocaleString('id-ID')}`}
                          style={{ height: `${expHeight}px` }}
                          className="w-2.5 sm:w-3.5 rounded-t-md bg-[#3B665A] transition-all"
                        />
                      </div>
                      <span
                        className={`text-[11px] capitalize ${
                          isActive
                            ? 'font-semibold text-[#2F5249]'
                            : 'font-normal text-stone-500'
                        }`}
                      >
                        {m.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* KOLOM KANAN: Proporsi Donut Chart & 5 Pengeluaran Terbesar */}
        <div className="lg:col-span-5 space-y-6">
          {/* Donut Chart Proporsi Pengeluaran */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-800">
                Proporsi Pengeluaran
              </h2>
              <PieChart className="h-4 w-4 text-stone-400" strokeWidth={1.75} />
            </div>

            {donutSegments.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-8 text-center text-xs text-stone-500">
                Belum ada data proporsi pengeluaran.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-5">
                {/* SVG Donut */}
                <div className="relative h-36 w-36 shrink-0">
                  <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                    <circle
                      cx="66"
                      cy="66"
                      r="52"
                      fill="transparent"
                      stroke="#F1EFEA"
                      strokeWidth="16"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="66"
                        cy="66"
                        r="52"
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={`${seg.strokeLength} ${seg.circumference}`}
                        strokeDashoffset={seg.offset}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    <span className="text-[10px] font-normal text-stone-400">
                      Total Keluar
                    </span>
                    <span className="text-xs font-semibold text-stone-800 mt-0.5">
                      Rp {(summary.expense / 1000).toFixed(0)}rb
                    </span>
                  </div>
                </div>

                {/* Legenda */}
                <div className="w-full space-y-2">
                  {donutSegments.slice(0, 5).map((seg) => (
                    <div
                      key={seg.key}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="font-normal text-stone-700 truncate">
                          {seg.label}
                        </span>
                      </div>
                      <span className="font-medium text-stone-800 shrink-0">
                        {seg.shareOfExpense}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 5 Pengeluaran Terbesar Bulan Ini */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-3.5">
            <div>
              <h2 className="text-base font-semibold text-stone-800">
                Pengeluaran Terbesar
              </h2>
              <p className="text-xs font-normal text-stone-500">
                Catatan transaksi tertinggi di bulan {formatMonthLabel(selectedMonth)}
              </p>
            </div>

            {topExpenses.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-6 text-center text-xs text-stone-500">
                Belum ada transaksi tercatat.
              </div>
            ) : (
              <div className="space-y-2">
                {topExpenses.map((tx, idx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F7F4] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[11px] font-medium text-stone-500 border border-stone-200/70 shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-stone-800 truncate">
                          {tx.title}
                        </p>
                        <p className="text-[11px] font-normal text-stone-400 capitalize">
                          Pos {tx.category} • {tx.transaction_date}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs sm:text-sm font-semibold text-stone-800 shrink-0">
                      Rp {Number(tx.amount || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}