'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';

type DreamCategory = 'rumah_usaha' | 'keluarga' | 'anak' | 'perjalanan';

interface FamilyDream {
  id: string;
  family_id: string;
  created_by: string;
  title: string;
  category: DreamCategory;
  target_amount: number;
  current_amount: number;
  target_date?: string | null;
  notes?: string | null;
  is_achieved: boolean;
  created_at: string;
}

interface MemberContext {
  userId: string;
  familyId: string;
}

const CATEGORY_META: Record<
  DreamCategory,
  { label: string; badgeClass: string }
> = {
  rumah_usaha: {
    label: 'Rumah & Usaha',
    badgeClass: 'bg-[#EBF3EF] text-[#2F5249]',
  },
  keluarga: {
    label: 'Keluarga & Ibadah',
    badgeClass: 'bg-amber-50 text-amber-800',
  },
  anak: {
    label: 'Anak & Pendidikan',
    badgeClass: 'bg-sky-50 text-sky-800',
  },
  perjalanan: {
    label: 'Perjalanan & Liburan',
    badgeClass: 'bg-stone-100 text-stone-700',
  },
};

const LOCAL_DREAMS_KEY = 'sakeena_family_dreams_cache_v1';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return 'Tanpa tenggat';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function TargetImpianPage() {
  const [memberCtx, setMemberCtx] = useState<MemberContext>({
    userId: 'local-user',
    familyId: 'local-family',
  });

  const [dreams, setDreams] = useState<FamilyDream[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<
    DreamCategory | 'all'
  >('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'done'>(
    'all'
  );

  // Modal tambah target impian
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DreamCategory>('rumah_usaha');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal tambah progres / setoran cepat
  const [topupDream, setTopupDream] = useState<FamilyDream | null>(null);
  const [topupInput, setTopupInput] = useState('');

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  const persistDreams = useCallback((nextList: FamilyDream[]) => {
    setDreams(nextList);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_DREAMS_KEY, JSON.stringify(nextList));
    }
  }, []);

  // Muat cache lokal segera & sinkronkan dengan Supabase
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(LOCAL_DREAMS_KEY);
      if (cached) {
        try {
          setDreams(JSON.parse(cached));
        } catch {
          // Abaikan cache rusak
        }
      }
    }

    const loadRemote = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data: member } = await supabase
          .from('family_members')
          .select('family_id')
          .eq('id', user.id)
          .maybeSingle();

        if (!member?.family_id) return;

        setMemberCtx({ userId: user.id, familyId: member.family_id });

        const { data: remoteDreams, error } = await supabase
          .from('family_dreams')
          .select('*')
          .eq('family_id', member.family_id)
          .order('created_at', { ascending: false });

        if (!error && remoteDreams) {
          persistDreams(remoteDreams as FamilyDream[]);
        }
      } catch {
        // Tetap berjalan dengan cache lokal saat offline
      }
    };

    loadRemote();
  }, [persistDreams]);

  const handleCreateDream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;

    setSaving(true);
    const parsedTarget = Math.max(0, Number(targetAmount.replace(/\D/g, '')) || 0);
    const parsedCurrent = Math.max(
      0,
      Number(currentAmount.replace(/\D/g, '')) || 0
    );

    const newDream: FamilyDream = {
      id: crypto.randomUUID(),
      family_id: memberCtx.familyId,
      created_by: memberCtx.userId,
      title: title.trim(),
      category,
      target_amount: parsedTarget,
      current_amount: parsedCurrent,
      target_date: targetDate || null,
      notes: notes.trim() || null,
      is_achieved: parsedTarget > 0 && parsedCurrent >= parsedTarget,
      created_at: new Date().toISOString(),
    };

    const nextList = [newDream, ...dreams];
    persistDreams(nextList);

    if (memberCtx.familyId !== 'local-family') {
      const { error } = await supabase.from('family_dreams').insert(newDream);
      if (error) {
        showToast(`Tersimpan lokal: ${error.message}`);
      } else {
        showToast('Target impian keluarga ditambahkan');
      }
    } else {
      showToast('Target impian disimpan di perangkat');
    }

    setTitle('');
    setTargetAmount('');
    setCurrentAmount('');
    setTargetDate('');
    setNotes('');
    setSaving(false);
    setShowAddModal(false);
  };

  const handleApplyTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topupDream) return;

    const addVal = Math.max(0, Number(topupInput.replace(/\D/g, '')) || 0);
    if (addVal <= 0) return;

    const nextCurrent = topupDream.current_amount + addVal;
    const nextAchieved =
      topupDream.target_amount > 0
        ? nextCurrent >= topupDream.target_amount
        : topupDream.is_achieved;

    const updatedList = dreams.map((d) =>
      d.id === topupDream.id
        ? { ...d, current_amount: nextCurrent, is_achieved: nextAchieved }
        : d
    );
    persistDreams(updatedList);
    setTopupDream(null);
    setTopupInput('');
    showToast('Progres target diperbarui');

    if (memberCtx.familyId !== 'local-family') {
      await supabase
        .from('family_dreams')
        .update({
          current_amount: nextCurrent,
          is_achieved: nextAchieved,
          updated_at: new Date().toISOString(),
        })
        .eq('id', topupDream.id);
    }
  };

  const handleToggleAchieved = async (dream: FamilyDream) => {
    const nextAchieved = !dream.is_achieved;
    const nextCurrent =
      nextAchieved && dream.target_amount > dream.current_amount
        ? dream.target_amount
        : dream.current_amount;

    const updatedList = dreams.map((d) =>
      d.id === dream.id
        ? { ...d, is_achieved: nextAchieved, current_amount: nextCurrent }
        : d
    );
    persistDreams(updatedList);
    showToast(
      nextAchieved ? 'Alhamdulillah, target tercapai!' : 'Status target diaktifkan kembali'
    );

    if (memberCtx.familyId !== 'local-family') {
      await supabase
        .from('family_dreams')
        .update({
          is_achieved: nextAchieved,
          current_amount: nextCurrent,
          updated_at: new Date().toISOString(),
        })
        .eq('id', dream.id);
    }
  };

  const handleDeleteDream = async (id: string) => {
    const updatedList = dreams.filter((d) => d.id !== id);
    persistDreams(updatedList);
    showToast('Target impian dihapus');

    if (memberCtx.familyId !== 'local-family') {
      await supabase.from('family_dreams').delete().eq('id', id);
    }
  };

  const summary = useMemo(() => {
    const total = dreams.length;
    const achieved = dreams.filter((d) => d.is_achieved).length;
    const totalTarget = dreams.reduce(
      (acc, d) => acc + (d.target_amount || 0),
      0
    );
    const totalCurrent = dreams.reduce(
      (acc, d) => acc + (d.current_amount || 0),
      0
    );
    const pct =
      totalTarget > 0
        ? Math.min(100, Math.round((totalCurrent / totalTarget) * 100))
        : achieved > 0 && total > 0
        ? Math.round((achieved / total) * 100)
        : 0;

    return { total, achieved, totalTarget, totalCurrent, pct };
  }, [dreams]);

  const filteredDreams = useMemo(() => {
    return dreams.filter((d) => {
      if (selectedCategory !== 'all' && d.category !== selectedCategory) {
        return false;
      }
      if (statusFilter === 'active' && d.is_achieved) return false;
      if (statusFilter === 'done' && !d.is_achieved) return false;
      return true;
    });
  }, [dreams, selectedCategory, statusFilter]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-28 md:pb-10 antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-5 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-stone-800">
              Target & Impian Keluarga
            </h1>
            <p className="text-xs font-normal text-stone-500">
              Rencana bersama, tabungan impian & milestone keluarga
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Impian</span>
        </button>
      </div>

      {/* Ringkasan Progres Impian */}
      <section className="rounded-[26px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#73998D] text-white p-5 sm:p-6 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.25)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-white border border-white/15">
              <Compass className="h-3.5 w-3.5" />
              <span>
                {summary.achieved} dari {summary.total} target tercapai
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
              {summary.totalTarget > 0
                ? `${formatRupiah(summary.totalCurrent)} terkumpul`
                : 'Wujudkan Langkah Kecil Bersama'}
            </h2>
            <p className="text-xs text-emerald-100/90">
              {summary.totalTarget > 0
                ? `Dari total target ${formatRupiah(summary.totalTarget)} (${summary.pct}% tercapai)`
                : 'Catat target usaha, rumah, pendidikan anak, atau agenda keluarga agar terus terarah.'}
            </p>
          </div>

          <div className="w-full sm:w-44 rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 p-3.5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-white/85">Progres Keseluruhan</span>
              <span className="font-semibold tabular-nums">{summary.pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${summary.pct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Kategori & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#3B665A] text-white'
                : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
            }`}
          >
            Semua Kategori
          </button>
          {(Object.keys(CATEGORY_META) as DreamCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
              }`}
            >
              {CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-white p-1 border border-stone-200/80 self-start sm:self-auto shrink-0">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'active', label: 'Berjalan' },
              { key: 'done', label: 'Tercapai' },
            ] as const
          ).map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => setStatusFilter(st.key)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === st.key
                  ? 'bg-[#EBF3EF] text-[#2F5249] font-semibold'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Kartu Target & Impian */}
      {filteredDreams.length === 0 ? (
        <div className="rounded-[24px] bg-white border border-stone-200/75 p-10 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A]">
            <Target className="h-6 w-6" strokeWidth={1.7} />
          </div>
          <p className="text-sm font-semibold text-stone-800">
            Belum ada target impian pada filter ini
          </p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Tambahkan impian atau rencana keluarga pertama Anda agar progresnya
            bisa dipantau bersama.
          </p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#31554B] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Target Impian</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDreams.map((dream) => {
            const catMeta = CATEGORY_META[dream.category];
            const pct =
              dream.target_amount > 0
                ? Math.min(
                    100,
                    Math.round((dream.current_amount / dream.target_amount) * 100)
                  )
                : dream.is_achieved
                ? 100
                : 0;

            return (
              <article
                key={dream.id}
                className={`rounded-[24px] bg-white p-5 border transition-all flex flex-col justify-between gap-4 ${
                  dream.is_achieved
                    ? 'border-[#3B665A]/45 bg-[#FAFDFB]'
                    : 'border-stone-200/75'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      {dream.is_achieved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#3B665A] text-white px-2.5 py-0.5 text-[11px] font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Tercapai</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteDream(dream.id)}
                      title="Hapus target"
                      className="p-1.5 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-stone-800">
                      {dream.title}
                    </h3>
                    {dream.notes && (
                      <p className="mt-1 text-xs text-stone-500 leading-relaxed">
                        {dream.notes}
                      </p>
                    )}
                  </div>

                  {/* Progres Nominal Jika Memiliki Target Anggaran */}
                  {dream.target_amount > 0 && (
                    <div className="rounded-2xl bg-[#F8F7F4] p-3.5 space-y-2">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-semibold text-[#2F5249]">
                          {formatRupiah(dream.current_amount)}
                        </span>
                        <span className="text-stone-500">
                          dari {formatRupiah(dream.target_amount)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-stone-200/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B665A] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-stone-500">
                        <span>Progres tabungan</span>
                        <span className="font-semibold text-stone-700 tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Kartu: Tenggat + Aksi */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-500">
                    <Calendar className="h-3.5 w-3.5 text-stone-400" />
                    <span>{formatShortDate(dream.target_date)}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {dream.target_amount > 0 && !dream.is_achieved && (
                      <button
                        type="button"
                        onClick={() => {
                          setTopupDream(dream);
                          setTopupInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#EBF3EF] hover:bg-[#dcebe4] text-[#2F5249] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <TrendingUp className="h-3.5 w-3.5" />
                        <span>Tambah</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleAchieved(dream)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        dream.is_achieved
                          ? 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          : 'bg-[#3B665A] text-white hover:bg-[#31554B]'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{dream.is_achieved ? 'Buka Lagi' : 'Tercapai'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Tambah Target Impian */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Tambah Target Impian Keluarga
                </h3>
                <p className="text-xs text-stone-500">
                  Rencanakan target bersama secara terukur
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDream} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Judul Impian / Target
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pembukaan Spa Keluarga & Kebun"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as DreamCategory)
                    }
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  >
                    <option value="rumah_usaha">Rumah & Usaha</option>
                    <option value="keluarga">Keluarga & Ibadah</option>
                    <option value="anak">Anak & Pendidikan</option>
                    <option value="perjalanan">Perjalanan & Liburan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Target Waktu (Opsional)
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Target Anggaran (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0 jika non-nominal"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Tabungan Awal (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Catatan / Langkah Berikutnya
                </label>
                <textarea
                  rows={2}
                  placeholder="Tulis rincian atau motivasi bersama..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="rounded-xl bg-[#3B665A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#31554B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Impian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Setoran / Progres Target */}
      {topupDream && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-sm font-semibold text-stone-800 truncate pr-2">
                Tambah Progres • {topupDream.title}
              </h3>
              <button
                type="button"
                onClick={() => setTopupDream(null)}
                className="p-1 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyTopup} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nominal Penambahan (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Contoh: 500000"
                  value={topupInput}
                  onChange={(e) => setTopupInput(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTopupDream(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#31554B] cursor-pointer"
                >
                  Tambahkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}