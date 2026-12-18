'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  ArrowLeft,
  CalendarBlank,
  Check,
  CheckCircle,
  Compass,
  Plus,
  Sparkle,
  Target,
  Trash,
  TrendUp,
  X,
} from '@phosphor-icons/react';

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

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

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

function SwipeableSheet({
  open,
  onClose,
  maxWidthClass = 'max-w-md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition:
            dragY > 0
              ? 'none'
              : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className={`w-full ${maxWidthClass} rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[88dvh] overflow-y-auto`}
      >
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

    triggerHaptic(12);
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

    triggerHaptic(12);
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
    triggerHaptic(10);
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
      nextAchieved
        ? 'Alhamdulillah, target tercapai!'
        : 'Status target diaktifkan kembali'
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
    triggerHaptic(10);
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
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/beranda"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors"
            aria-label="Kembali ke Beranda"
          >
            <ArrowLeft size={16} weight="bold" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-stone-900">
              Target & Impian Keluarga
            </h1>
            <p className="text-xs text-stone-500">
              Rencana bersama, tabungan impian & milestone keluarga
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all cursor-pointer active:scale-95"
        >
          <Plus size={15} weight="bold" />
          <span>Tambah Impian</span>
        </button>
      </div>

      {/* Ringkasan Progres Impian */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-6 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white border border-white/15">
              <Compass size={14} weight="duotone" />
              <span>
                {summary.achieved} dari {summary.total} target tercapai
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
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

          <div className="w-full sm:w-48 rounded-2xl bg-white/14 backdrop-blur-md border border-white/15 p-3.5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-white/85">Progres Keseluruhan</span>
              <span className="font-bold tabular-nums">{summary.pct}%</span>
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
            onClick={() => {
              triggerHaptic(6);
              setSelectedCategory('all');
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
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
              onClick={() => {
                triggerHaptic(6);
                setSelectedCategory(cat);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
              }`}
            >
              {CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-full bg-white p-1 border border-stone-200/80 self-start sm:self-auto shrink-0">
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
              onClick={() => {
                triggerHaptic(6);
                setStatusFilter(st.key);
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === st.key
                  ? 'bg-[#EBF3EF] text-[#2F5249]'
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
            <Target size={26} weight="duotone" />
          </div>
          <p className="text-sm font-bold text-stone-800">
            Belum ada target impian pada filter ini
          </p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Tambahkan impian atau rencana keluarga pertama Anda agar progresnya
            bisa dipantau bersama.
          </p>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setShowAddModal(true);
            }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#31554B] cursor-pointer active:scale-95"
          >
            <Plus size={15} weight="bold" />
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
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      {dream.is_achieved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#3B665A] text-white px-2.5 py-0.5 text-[11px] font-bold">
                          <CheckCircle size={12} weight="fill" />
                          <span>Tercapai</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteDream(dream.id)}
                      title="Hapus target"
                      className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-stone-900">
                      {dream.title}
                    </h3>
                    {dream.notes && (
                      <p className="mt-1 text-xs text-stone-500 leading-relaxed">
                        {dream.notes}
                      </p>
                    )}
                  </div>

                  {dream.target_amount > 0 && (
                    <div className="rounded-2xl bg-[#F6F5F1] p-3.5 space-y-2">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-bold text-[#2F5249] tabular-nums">
                          {formatRupiah(dream.current_amount)}
                        </span>
                        <span className="text-stone-500 tabular-nums">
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
                        <span className="font-bold text-stone-700 tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Kartu */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-500">
                    <CalendarBlank size={14} weight="bold" className="text-stone-400" />
                    <span>{formatShortDate(dream.target_date)}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {dream.target_amount > 0 && !dream.is_achieved && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setTopupDream(dream);
                          setTopupInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] hover:bg-[#dcebe4] text-[#2F5249] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer active:scale-95"
                      >
                        <TrendUp size={13} weight="bold" />
                        <span>Tambah</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleAchieved(dream)}
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer active:scale-95 ${
                        dream.is_achieved
                          ? 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          : 'bg-[#3B665A] text-white hover:bg-[#31554B]'
                      }`}
                    >
                      <Sparkle size={13} weight="fill" />
                      <span>{dream.is_achieved ? 'Buka Lagi' : 'Tercapai'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Swipeable Bottom Sheet: Tambah Target Impian */}
      <SwipeableSheet
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <h3 className="text-base font-bold text-stone-900">
              Tambah Target Impian Keluarga
            </h3>
            <p className="text-xs text-stone-500">
              Rencanakan target bersama secara terukur
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={18} weight="bold" />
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
              placeholder="Pembukaan Spa Keluarga & Kebun"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DreamCategory)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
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
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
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
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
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
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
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
              className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 py-2.5 text-xs sm:text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-full px-4 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-full bg-[#3B665A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#31554B] disabled:opacity-50 cursor-pointer active:scale-95"
            >
              {saving ? 'Menyimpan...' : 'Simpan Impian'}
            </button>
          </div>
        </form>
      </SwipeableSheet>

      {/* Swipeable Bottom Sheet: Tambah Setoran / Progres Target */}
      <SwipeableSheet
        open={Boolean(topupDream)}
        onClose={() => setTopupDream(null)}
        maxWidthClass="max-w-sm"
      >
        {topupDream && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-sm font-bold text-stone-900 truncate pr-2">
                Tambah Progres • {topupDream.title}
              </h3>
              <button
                type="button"
                onClick={() => setTopupDream(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} weight="bold" />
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
                  className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm font-bold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTopupDream(null)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#3B665A] px-5 py-2 text-xs font-bold text-white hover:bg-[#31554B] cursor-pointer active:scale-95"
                >
                  Tambahkan
                </button>
              </div>
            </form>
          </>
        )}
      </SwipeableSheet>
    </div>
  );
}