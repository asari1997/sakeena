'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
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
  Percent,
  Sparkles,
  Printer,
  ShoppingBag,
  Lightbulb,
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

function getDeletedTxIds(familyId: string): Set<string> {
  if (typeof window === 'undefined' || !familyId) return new Set();
  try {
    const raw = localStorage.getItem(`sakeena_deleted_tx_ids_${familyId}`);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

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

function getDaysInMonth(prefix: string): number {
  const [y, m] = prefix.split('-').map(Number);
  const now = new Date();
  const currentPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (prefix === currentPrefix) {
    return Math.max(1, now.getDate());
  }
  return new Date(y, m, 0).getDate();
}

export default function LaporanKeuanganPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const pockets = getFamilyActivePockets(parsed.familyId);
    setActivePockets(pockets);

    syncEngine.syncAll(parsed.familyId);
  }, []);

  const familyId = profile?.familyId || '';

  // Ambil seluruh transaksi aktif milik keluarga
  const allTransactions = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const deletedSet = getDeletedTxIds(familyId);
      return await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter((tx) => !tx.deleted_at && !deletedSet.has(tx.id))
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

  // Transaksi pada bulan terpilih & bulan sebelumnya (untuk komparasi MoM)
  const monthTransactions = useMemo(() => {
    return allTransactions
      .filter((tx) => tx.transaction_date.startsWith(selectedMonth))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
  }, [allTransactions, selectedMonth]);

  const prevMonthPrefix = useMemo(
    () => shiftMonthPrefix(selectedMonth, -1),
    [selectedMonth]
  );

  const prevMonthTransactions = useMemo(() => {
    return allTransactions.filter((tx) =>
      tx.transaction_date.startsWith(prevMonthPrefix)
    );
  }, [allTransactions, prevMonthPrefix]);

  // Ringkasan Keuangan Komprehensif Bulan Terpilih
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let shoppingExpense = 0;
    let manualExpense = 0;
    const byPocket: Record<string, { total: number; count: number }> = {};

    for (const tx of monthTransactions) {
      const amount = Number(tx.amount || 0);
      if (tx.type === 'income') {
        income += amount;
      } else {
        expense += amount;
        if ((tx.title || '').toLowerCase().startsWith('belanja:')) {
          shoppingExpense += amount;
        } else {
          manualExpense += amount;
        }
        const key = tx.budget_pocket || tx.category || 'dapur';
        if (!byPocket[key]) byPocket[key] = { total: 0, count: 0 };
        byPocket[key].total += amount;
        byPocket[key].count += 1;
      }
    }

    let prevExpense = 0;
    let prevIncome = 0;
    for (const tx of prevMonthTransactions) {
      const val = Number(tx.amount || 0);
      if (tx.type === 'income') prevIncome += val;
      else prevExpense += val;
    }

    const net = income - expense;
    const savingRate =
      income > 0 ? Math.round(((income - expense) / income) * 100) : null;

    const expenseChangePct =
      prevExpense > 0
        ? Math.round(((expense - prevExpense) / prevExpense) * 100)
        : null;

    const elapsedDays = getDaysInMonth(selectedMonth);
    const dailyAvgExpense = Math.round(expense / elapsedDays);

    return {
      income,
      expense,
      net,
      savingRate,
      prevIncome,
      prevExpense,
      expenseChangePct,
      dailyAvgExpense,
      shoppingExpense,
      manualExpense,
      byPocket,
    };
  }, [monthTransactions, prevMonthTransactions, selectedMonth]);

  // Distribusi Pengeluaran per Pos (Murni Aktual, Tanpa Pagu)
  const pocketBreakdown = useMemo(() => {
    const knownKeys = new Set(activePockets.map((p) => p.key));
    const list = activePockets.map((p, idx) => {
      const stat = summary.byPocket[p.key] || { total: 0, count: 0 };
      const shareOfExpense =
        summary.expense > 0 ? Math.round((stat.total / summary.expense) * 100) : 0;

      return {
        key: p.key,
        label: p.shortLabel,
        spent: stat.total,
        txCount: stat.count,
        avgPerTx: stat.count > 0 ? Math.round(stat.total / stat.count) : 0,
        shareOfExpense,
        color: POCKET_PALETTE[idx % POCKET_PALETTE.length],
      };
    });

    Object.entries(summary.byPocket).forEach(([key, stat], idx) => {
      if (!knownKeys.has(key) && stat.total > 0) {
        list.push({
          key,
          label: key.charAt(0).toUpperCase() + key.slice(1),
          spent: stat.total,
          txCount: stat.count,
          avgPerTx: stat.count > 0 ? Math.round(stat.total / stat.count) : 0,
          shareOfExpense:
            summary.expense > 0 ? Math.round((stat.total / summary.expense) * 100) : 0,
          color: POCKET_PALETTE[(activePockets.length + idx) % POCKET_PALETTE.length],
        });
      }
    });

    return list
      .filter((item) => item.spent > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [activePockets, summary]);

  // Executive Summary & Rekomendasi Keuangan Otomatis
  const financialInsights = useMemo(() => {
    const labelMonth = formatMonthLabel(selectedMonth);
    const topPocket = pocketBreakdown[0];
    const recommendations: string[] = [];

    if (monthTransactions.length === 0) {
      return {
        headline: `Belum ada aktivitas keuangan tercatat pada ${labelMonth}.`,
        narrative:
          'Mulai catat pemasukan dan pengeluaran harian atau tandai daftar belanja selesai agar ringkasan eksekutif serta analisis arus kas keluarga terbentuk otomatis.',
        healthBadge: { label: 'Menunggu Data', tone: 'neutral' as const },
        recommendations: [
          'Catat pemasukan utama keluarga di awal bulan sebagai acuan rasio tabungan.',
          'Gunakan fitur daftar belanja di /belanja agar setiap pembelian langsung terklasifikasi ke pos anggaran.',
        ],
      };
    }

    // 1. Evaluasi kesehatan arus kas & saving rate
    let healthBadge: {
      label: string;
      tone: 'healthy' | 'moderate' | 'warning' | 'neutral';
    } = { label: 'Arus Kas Sehat', tone: 'healthy' };

    if (summary.income === 0 && summary.expense > 0) {
      healthBadge = { label: 'Pemasukan Belum Tercatat', tone: 'warning' };
    } else if (summary.net < 0) {
      healthBadge = { label: 'Defisit Arus Kas', tone: 'warning' };
    } else if (summary.savingRate !== null && summary.savingRate < 10) {
      healthBadge = { label: 'Margin Tipis (<10%)', tone: 'moderate' };
    } else if (summary.savingRate !== null && summary.savingRate < 20) {
      healthBadge = { label: 'Cukup Sehat (10–19%)', tone: 'moderate' };
    }

    // 2. Narasi ringkasan eksekutif
    const parts: string[] = [];
    if (summary.income > 0) {
      parts.push(
        `Pada ${labelMonth}, keluarga membukukan pemasukan Rp ${summary.income.toLocaleString('id-ID')} dengan total pengeluaran Rp ${summary.expense.toLocaleString('id-ID')}, menghasilkan ${
          summary.net >= 0
            ? `surplus bersih Rp ${summary.net.toLocaleString('id-ID')} (rasio tabungan ${summary.savingRate}%)`
            : `defisit Rp ${Math.abs(summary.net).toLocaleString('id-ID')}`
        }.`
      );
    } else {
      parts.push(
        `Pada ${labelMonth}, tercatat total pengeluaran sebesar Rp ${summary.expense.toLocaleString('id-ID')} dengan rata-rata belanja Rp ${summary.dailyAvgExpense.toLocaleString('id-ID')}/hari.`
      );
    }

    if (topPocket) {
      parts.push(
        `Alokasi terbesar terserap pada pos ${topPocket.label} sebesar Rp ${topPocket.spent.toLocaleString('id-ID')} (${topPocket.shareOfExpense}% dari total belanja).`
      );
    }

    if (summary.expenseChangePct !== null) {
      if (summary.expenseChangePct > 10) {
        parts.push(
          `Total pengeluaran meningkat ${summary.expenseChangePct}% dibandingkan bulan ${formatMonthLabel(prevMonthPrefix)}.`
        );
      } else if (summary.expenseChangePct < -10) {
        parts.push(
          `Pengeluaran berhasil ditekan ${Math.abs(summary.expenseChangePct)}% lebih hemat dibanding bulan ${formatMonthLabel(prevMonthPrefix)}.`
        );
      }
    }

    // 3. Rekomendasi taktis berbasis data
    if (summary.income === 0 && summary.expense > 0) {
      recommendations.push(
        'Catat pemasukan bulanan (gaji atau pendapatan lainnya) agar rasio tabungan dan kesehatan arus kas dapat dihitung akurat.'
      );
    } else if (summary.net < 0) {
      recommendations.push(
        `Pengeluaran melampaui pemasukan sebesar Rp ${Math.abs(summary.net).toLocaleString('id-ID')}. Tahan pembelian non-esensial hingga siklus pemasukan berikutnya.`
      );
    } else if (summary.savingRate !== null && summary.savingRate < 20) {
      const targetSave = Math.round(summary.income * 0.2);
      const gap = Math.max(0, targetSave - summary.net);
      recommendations.push(
        `Rasio tabungan saat ini ${summary.savingRate}%. Upayakan efisiensi sekitar Rp ${gap.toLocaleString('id-ID')} untuk mencapai standar ideal dana simpanan keluarga (20%).`
      );
    } else if (summary.savingRate !== null && summary.savingRate >= 20) {
      recommendations.push(
        `Surplus kas Rp ${summary.net.toLocaleString('id-ID')} (${summary.savingRate}%) berada di zona ideal—alokasikan sebagian ke dana darurat atau pos investasi keluarga.`
      );
    }

    if (topPocket && topPocket.shareOfExpense >= 45) {
      recommendations.push(
        `Pos ${topPocket.label} mendominasi ${topPocket.shareOfExpense}% belanja bulan ini (${topPocket.txCount} transaksi). Tinjau item berulang di pos ini untuk peluang penghematan.`
      );
    }

    if (summary.expense > 0) {
      const shoppingShare = Math.round(
        (summary.shoppingExpense / summary.expense) * 100
      );
      if (shoppingShare >= 50) {
        recommendations.push(
          `${shoppingShare}% pengeluaran berasal dari daftar belanja terencana (/belanja). Pertahankan pola belanja berbasis daftar untuk mencegah pembelian impulsif.`
        );
      } else if (summary.manualExpense > summary.shoppingExpense) {
        recommendations.push(
          `Sebagian besar pengeluaran (${100 - shoppingShare}%) dicatat secara manual. Masukkan kebutuhan rutin ke daftar belanja terlebih dahulu agar lebih terkontrol.`
        );
      }
    }

    return {
      headline:
        summary.net >= 0 && summary.income > 0
          ? `Surplus Kas Rp ${summary.net.toLocaleString('id-ID')}`
          : `Total Belanja Rp ${summary.expense.toLocaleString('id-ID')}`,
      narrative: parts.join(' '),
      healthBadge,
      recommendations: recommendations.slice(0, 3),
    };
  }, [monthTransactions, selectedMonth, prevMonthPrefix, summary, pocketBreakdown]);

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
    if (pocketBreakdown.length === 0 || summary.expense <= 0) return [];

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPct = 0;

    return pocketBreakdown.map((item) => {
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

  const getPocketLabel = (key: string) => {
    const found =
      activePockets.find((p) => p.key === key) ||
      DEFAULT_BUDGET_POCKETS.find((p) => p.key === key);
    return found ? found.shortLabel : key;
  };

  const handleExportCsv = () => {
    if (monthTransactions.length === 0) return;

    const headers = ['Tanggal', 'Tipe', 'Pos', 'Keterangan', 'Nominal'];
    const rows = monthTransactions.map((tx) => [
      tx.transaction_date,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      tx.budget_pocket || tx.category || 'dapur',
      `"${(tx.title || '').replace(/"/g, '""')}"`,
      tx.amount,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-keuangan-${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setToastMsg('File CSV laporan berhasil diunduh');
    setTimeout(() => setToastMsg(null), 2300);
  };

  if (!profile) return null;

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased print:pb-4">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md print:hidden">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi & Selektor Periode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/keuangan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Kembali ke Keuangan</span>
          </Link>

          <div className="flex sm:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200/80 px-2.5 py-2 text-xs font-medium text-stone-700 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-stone-600" />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={monthTransactions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-700 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#3B665A]" />
              <span>CSV</span>
            </button>
          </div>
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
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200/80 px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-stone-600" />
            <span>Cetak / PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={monthTransactions.length === 0}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] hover:bg-[#31554B] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* 1. EXECUTIVE SUMMARY & SARAN KEUANGAN KELUARGA */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-normal text-white/80">
              <Sparkles className="h-3.5 w-3.5 text-emerald-200" />
              <span>Ringkasan Eksekutif • {formatMonthLabel(selectedMonth)}</span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-white tracking-tight">
              Laporan Keuangan {profile.familyName || 'Keluarga'}
            </h1>
          </div>

          <span
            className={`self-start rounded-full px-3 py-1 text-xs font-medium border ${
              financialInsights.healthBadge.tone === 'healthy'
                ? 'bg-emerald-400/20 border-emerald-200/30 text-emerald-50'
                : financialInsights.healthBadge.tone === 'moderate'
                ? 'bg-amber-300/20 border-amber-200/30 text-amber-50'
                : financialInsights.healthBadge.tone === 'warning'
                ? 'bg-rose-400/25 border-rose-200/35 text-rose-50'
                : 'bg-white/15 border-white/20 text-white'
            }`}
          >
            {financialInsights.healthBadge.label}
          </span>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-white/95 bg-white/10 border border-white/15 rounded-2xl p-4">
          {financialInsights.narrative}
        </p>

        {/* Saran & Rekomendasi Keuangan */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-white/80 inline-flex items-center gap-1.5">
            <Lightbulb className="h-3.5 w-3.5 text-amber-200" />
            <span>Rekomendasi Tata Kelola Keuangan</span>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {financialInsights.recommendations.map((rec, i) => (
              <div
                key={i}
                className="rounded-2xl bg-white/12 border border-white/10 p-3.5 text-xs leading-relaxed text-white/95"
              >
                {rec}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. 4 KARTU METRIK KINERJA FINANSIAL (TANPA PAGU) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Total Pemasukan</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
              <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-lg font-semibold text-stone-800">
            Rp {summary.income.toLocaleString('id-ID')}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            {monthTransactions.filter((t) => t.type === 'income').length} catatan masuk
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Total Pengeluaran</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
              <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-lg font-semibold text-stone-800">
            Rp {summary.expense.toLocaleString('id-ID')}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            Rata-rata Rp {summary.dailyAvgExpense.toLocaleString('id-ID')}/hari
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Arus Kas Bersih</span>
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
            {summary.net >= 0 ? 'Surplus bulanan' : 'Defisit bulanan'}
          </p>
        </div>

        <div className="rounded-[22px] bg-white p-4 sm:p-5 border border-stone-200/75">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Rasio Tabungan</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
              <Percent className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </div>
          <p
            className={`mt-2 text-base sm:text-lg font-semibold ${
              summary.savingRate === null
                ? 'text-stone-400'
                : summary.savingRate < 0
                ? 'text-rose-700'
                : 'text-stone-800'
            }`}
          >
            {summary.savingRate !== null ? `${summary.savingRate}%` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-stone-400">
            Target ideal ≥ 20%
          </p>
        </div>
      </section>

      {/* 3. GRID ANALISIS UTAMA: Kiri (7 Kolom) & Kanan (5 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI: Distribusi Pengeluaran per Pos & Grafik Tren 6 Bulan */}
        <div className="lg:col-span-7 space-y-6">
          {/* Distribusi Pengeluaran per Pos */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Distribusi Pengeluaran per Pos
                </h2>
                <p className="text-xs font-normal text-stone-500 mt-0.5">
                  Porsi realisasi belanja masing-masing pos terhadap total pengeluaran
                </p>
              </div>
              <span className="text-xs font-medium text-stone-500">
                {pocketBreakdown.length} pos aktif
              </span>
            </div>

            {pocketBreakdown.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F7F4] py-8 text-center text-xs text-stone-500">
                Belum ada catatan pengeluaran pada bulan ini.
              </div>
            ) : (
              <div className="space-y-3">
                {pocketBreakdown.map((item) => (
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
                        <span className="rounded-full bg-white border border-stone-200/80 px-2 py-0.5 text-[10px] font-medium text-stone-600 shrink-0">
                          {item.shareOfExpense}%
                        </span>
                      </div>

                      <span className="text-sm font-semibold text-stone-800 shrink-0">
                        Rp {item.spent.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-stone-200/70 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, item.shareOfExpense)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-normal text-stone-500">
                      <span>{item.txCount} transaksi tercatat</span>
                      <span>
                        Rata-rata Rp {item.avgPerTx.toLocaleString('id-ID')}/transaksi
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Grafik Tren Pemasukan vs Pengeluaran 6 Bulan Terakhir */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Tren Arus Kas 6 Bulan Terakhir
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Ketuk kolom bulan untuk meninjau laporan periode tersebut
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

        {/* KOLOM KANAN: Donut Chart, Sumber Belanja & 5 Pengeluaran Terbesar */}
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
                      {summary.expense >= 1_000_000
                        ? `Rp ${(summary.expense / 1_000_000).toFixed(1)}jt`
                        : `Rp ${Math.round(summary.expense / 1000)}rb`}
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2">
                  {donutSegments.slice(0, 6).map((seg) => (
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

            {/* Komposisi Sumber Pencatatan (Belanja Terencana vs Manual) */}
            {summary.expense > 0 && (
              <div className="pt-3 border-t border-stone-100 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#F8F7F4] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                    <ShoppingBag className="h-3 w-3 text-[#3B665A]" />
                    <span>Via Daftar Belanja</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-stone-800">
                    Rp {summary.shoppingExpense.toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F8F7F4] p-3">
                  <div className="text-[11px] text-stone-500">Catat Manual</div>
                  <p className="mt-1 text-xs font-semibold text-stone-800">
                    Rp {summary.manualExpense.toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 5 Pengeluaran Terbesar Bulan Ini */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-3.5">
            <div>
              <h2 className="text-base font-semibold text-stone-800">
                5 Pengeluaran Terbesar
              </h2>
              <p className="text-xs font-normal text-stone-500">
                Transaksi dengan nilai tertinggi pada {formatMonthLabel(selectedMonth)}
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
                          Pos {getPocketLabel(tx.budget_pocket || tx.category || 'dapur')} •{' '}
                          {tx.transaction_date}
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