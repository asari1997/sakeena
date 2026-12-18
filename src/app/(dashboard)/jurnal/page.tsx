'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { v4 as uuidv4 } from 'uuid';
import {
  ArrowLeft,
  BookOpenText,
  Plus,
  Trash,
  Smiley,
  Heart,
  Sparkle,
  Sun,
  Check,
  MagnifyingGlass,
  PushPin,
  Image as ImageIcon,
  PencilSimple,
  X,
  CalendarBlank,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

type JournalMood = 'bersyukur' | 'bahagia' | 'tenang' | 'berkesan';

interface JournalEntry {
  id: string;
  authorName: string;
  dateStr: string;
  mood: JournalMood;
  tag?: string;
  title: string;
  content: string;
  photo?: string | null;
  isPinned?: boolean;
  createdAt: string;
}

const MOOD_OPTIONS: Record<
  JournalMood,
  { label: string; icon: typeof Heart; badge: string; dot: string }
> = {
  bersyukur: {
    label: 'Bersyukur',
    icon: Heart,
    badge: 'bg-[#EBF3EF] text-[#3B665A]',
    dot: 'bg-[#3B665A]',
  },
  bahagia: {
    label: 'Bahagia',
    icon: Smiley,
    badge: 'bg-amber-50/90 text-amber-800',
    dot: 'bg-amber-500',
  },
  tenang: {
    label: 'Tenang',
    icon: Sun,
    badge: 'bg-stone-100 text-stone-700',
    dot: 'bg-stone-500',
  },
  berkesan: {
    label: 'Berkesan',
    icon: Sparkle,
    badge: 'bg-[#F7ECEE] text-[#7A4B53]',
    dot: 'bg-[#B56E79]',
  },
};

const TAG_SUGGESTIONS = [
  'Syukur Harian',
  'Perkembangan Anak',
  'Kebersamaan',
  'Cerita Dapur',
  'Catatan Bulanan',
];

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function compressJournalPhoto(
  file: File,
  maxSize = 520,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function toLocalDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export default function JurnalKeluargaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [entries, setEntries] = useState<JournalEntry[]>([]);

  // State Form Tulis / Edit Jurnal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<JournalMood>('bersyukur');
  const [tag, setTag] = useState('Syukur Harian');
  const [dateStr, setDateStr] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  // State Kalender Mini Bulanan
  const [calendarMonth, setCalendarMonth] = useState<{
    year: number;
    month: number;
  }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(
    null
  );
  const [mobileCalendarOpen, setMobileCalendarOpen] = useState(false);

  // State UI Mobile & Filter
  const [mobileComposerOpen, setMobileComposerOpen] = useState(false);
  const [filterMood, setFilterMood] = useState<JournalMood | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const today = new Date().toISOString().split('T')[0];
    setDateStr(today);

    const saved = localStorage.getItem(`sakeena_journal_${parsed.familyId}`);
    if (saved) {
      try {
        setEntries(JSON.parse(saved));
      } catch {
        // Abaikan jika JSON rusak
      }
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  const persistEntries = (next: JournalEntry[]) => {
    if (!profile) return;
    try {
      localStorage.setItem(
        `sakeena_journal_${profile.familyId}`,
        JSON.stringify(next)
      );
      setEntries(next);
    } catch {
      showToast('Kapasitas penyimpanan penuh, coba simpan tanpa foto');
    }
  };

  const resetComposer = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setMood('bersyukur');
    setTag('Syukur Harian');
    setDateStr(selectedDateFilter || new Date().toISOString().split('T')[0]);
    setPhoto(null);
    setMobileComposerOpen(false);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressJournalPhoto(file, 520, 0.72);
      setPhoto(compressed);
      triggerHaptic(8);
    } catch {
      showToast('Gagal memproses foto');
    }
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !profile) return;

    triggerHaptic(12);
    const cleanDate = dateStr || new Date().toISOString().split('T')[0];

    if (editingId) {
      const updated = entries.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: title.trim() || 'Catatan Keluarga',
              content: content.trim(),
              mood,
              tag,
              dateStr: cleanDate,
              photo,
            }
          : item
      );
      persistEntries(updated);
      showToast('Catatan jurnal diperbarui');
    } else {
      const newEntry: JournalEntry = {
        id: uuidv4(),
        authorName: profile.fullName,
        dateStr: cleanDate,
        mood,
        tag,
        title: title.trim() || 'Catatan Hari Ini',
        content: content.trim(),
        photo,
        isPinned: false,
        createdAt: new Date().toISOString(),
      };
      persistEntries([newEntry, ...entries]);
      showToast('Catatan tersimpan di jurnal');
    }

    resetComposer();
  };

  const handleStartEdit = (entry: JournalEntry) => {
    triggerHaptic(8);
    setEditingId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setMood(entry.mood);
    setTag(entry.tag || 'Syukur Harian');
    setDateStr(entry.dateStr);
    setPhoto(entry.photo || null);
    setMobileComposerOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePin = (id: string) => {
    triggerHaptic(8);
    const updated = entries.map((item) =>
      item.id === id ? { ...item, isPinned: !item.isPinned } : item
    );
    persistEntries(updated);
  };

  const handleDelete = (id: string) => {
    triggerHaptic(10);
    persistEntries(entries.filter((item) => item.id !== id));
    if (editingId === id) resetComposer();
    showToast('Catatan dihapus');
  };

  const entriesByDateMap = useMemo(() => {
    const map: Record<string, JournalMood[]> = {};
    for (const item of entries) {
      if (!item.dateStr) continue;
      if (!map[item.dateStr]) map[item.dateStr] = [];
      map[item.dateStr].push(item.mood || 'bersyukur');
    }
    return map;
  }, [entries]);

  const calendarDays = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstWeekday = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const cells: ({ day: number; dateKey: string } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, dateKey: toLocalDateKey(year, month, d) });
    }
    return cells;
  }, [calendarMonth]);

  const monthTitleLabel = useMemo(() => {
    return new Date(
      calendarMonth.year,
      calendarMonth.month,
      1
    ).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
  }, [calendarMonth]);

  const monthActiveDaysCount = useMemo(() => {
    const prefix = `${calendarMonth.year}-${String(
      calendarMonth.month + 1
    ).padStart(2, '0')}`;
    return Object.keys(entriesByDateMap).filter((k) => k.startsWith(prefix))
      .length;
  }, [calendarMonth, entriesByDateMap]);

  const handlePrevMonth = () => {
    triggerHaptic(6);
    setCalendarMonth((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    triggerHaptic(6);
    setCalendarMonth((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleSelectCalendarDate = (dateKey: string) => {
    triggerHaptic(6);
    if (selectedDateFilter === dateKey) {
      setSelectedDateFilter(null);
    } else {
      setSelectedDateFilter(dateKey);
      if (!editingId) {
        setDateStr(dateKey);
      }
    }
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((entry) => {
        if (selectedDateFilter && entry.dateStr !== selectedDateFilter) {
          return false;
        }
        if (filterMood !== 'all' && entry.mood !== filterMood) return false;
        if (!q) return true;
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          (entry.tag && entry.tag.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return b.dateStr.localeCompare(a.dateStr);
      });
  }, [entries, filterMood, searchQuery, selectedDateFilter]);

  const formatReadableDate = (rawDate: string) => {
    if (!rawDate) return '';
    const d = new Date(rawDate + 'T00:00:00');
    return d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  if (!profile) return null;

  const todayKey = new Date().toISOString().split('T')[0];

  const renderCalendarCard = () => (
    <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-stone-900 capitalize">
            {monthTitleLabel}
          </h2>
          <p className="text-[11px] text-stone-400 tabular-nums">
            {monthActiveDaysCount} hari tercatat bulan ini
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
            className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <CaretLeft size={16} weight="bold" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
            className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <CaretRight size={16} weight="bold" />
          </button>
        </div>
      </div>

      {/* Header Nama Hari */}
      <div className="grid grid-cols-7 text-center">
        {WEEKDAY_LABELS.map((dayName) => (
          <span
            key={dayName}
            className="text-[10px] font-bold text-stone-400 py-1"
          >
            {dayName}
          </span>
        ))}
      </div>

      {/* Sel Tanggal */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-9" />;
          }

          const moodsOnDay = entriesByDateMap[cell.dateKey] || [];
          const hasEntries = moodsOnDay.length > 0;
          const isSelected = selectedDateFilter === cell.dateKey;
          const isToday = cell.dateKey === todayKey;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => handleSelectCalendarDate(cell.dateKey)}
              className={`relative h-9 rounded-full flex flex-col items-center justify-center text-xs transition-colors cursor-pointer tabular-nums ${
                isSelected
                  ? 'bg-[#3B665A] text-white font-bold'
                  : isToday
                  ? 'bg-[#EBF3EF] text-[#2F5249] font-bold'
                  : hasEntries
                  ? 'bg-[#F6F5F1] text-stone-800 font-semibold hover:bg-stone-100'
                  : 'text-stone-500 hover:bg-stone-50'
              }`}
            >
              <span className="leading-none">{cell.day}</span>

              {hasEntries && (
                <span className="mt-1 flex items-center gap-0.5">
                  {moodsOnDay.slice(0, 3).map((m, i) => (
                    <span
                      key={i}
                      className={`h-1 w-1 rounded-full ${
                        isSelected
                          ? 'bg-white'
                          : MOOD_OPTIONS[m]?.dot || 'bg-[#3B665A]'
                      }`}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selectedDateFilter && (
        <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px]">
          <span className="text-stone-500">
            Filter:{' '}
            <strong className="font-semibold text-stone-700">
              {formatReadableDate(selectedDateFilter)}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSelectedDateFilter(null)}
            className="text-[#3B665A] font-bold hover:underline cursor-pointer"
          >
            Semua
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 px-3.5 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft size={14} weight="bold" />
            <span>Beranda</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setMobileComposerOpen((prev) => !prev);
            }}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-4 py-2 text-xs font-bold text-white shadow-2xs cursor-pointer active:scale-95"
          >
            {mobileComposerOpen ? (
              <>
                <X size={14} weight="bold" />
                <span>Tutup Form</span>
              </>
            ) : (
              <>
                <Plus size={14} weight="bold" />
                <span>Tulis Catatan</span>
              </>
            )}
          </button>
        </div>

        <div className="sm:text-right">
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            Jurnal Keluarga
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Ruang menyimpan cerita kecil, perkembangan anak & rasa syukur
          </p>
        </div>
      </div>

      {/* GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* KOLOM KIRI */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          <div className={mobileComposerOpen ? 'block' : 'hidden lg:block'}>
            <form
              onSubmit={handleSaveEntry}
              className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-stone-900">
                  {editingId ? 'Sunting Catatan' : 'Tulis Cerita Baru'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="text-xs font-semibold text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              {/* Pilihan Suasana Hati */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 mb-1.5">
                  Suasana Hati
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(MOOD_OPTIONS) as JournalMood[]).map((key) => {
                    const info = MOOD_OPTIONS[key];
                    const Icon = info.icon;
                    const active = mood === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setMood(key);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold border transition-colors cursor-pointer active:scale-95 ${
                          active
                            ? 'bg-[#3B665A] text-white border-[#3B665A]'
                            : 'bg-[#F6F5F1] text-stone-600 border-stone-200/80 hover:bg-stone-100'
                        }`}
                      >
                        <Icon size={14} weight={active ? 'fill' : 'duotone'} />
                        <span>{info.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Judul & Tanggal */}
              <div className="space-y-2.5">
                <input
                  type="text"
                  placeholder="Judul singkat momen (opsional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm font-medium text-stone-800 placeholder:font-normal placeholder:text-stone-400 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    className="min-h-[40px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-700 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  >
                    {TAG_SUGGESTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="min-h-[40px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs text-stone-700 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                </div>
              </div>

              {/* Isi Cerita */}
              <textarea
                rows={4}
                required
                placeholder="Tuliskan cerita hari ini, kata-kata lucu anak, atau hal sederhana yang disyukuri..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 py-3 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#4D7C72] focus:outline-none leading-relaxed"
              />

              {/* Lampiran Foto */}
              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                {photo ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-stone-200">
                    <img
                      src={photo}
                      alt="Lampiran jurnal"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      className="absolute top-2 right-2 rounded-full bg-black/55 p-1.5 text-white hover:bg-black/75 cursor-pointer"
                      title="Hapus foto"
                    >
                      <X size={14} weight="bold" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F5F1] hover:bg-stone-100 border border-stone-200/80 px-3.5 py-2 text-xs font-semibold text-stone-600 transition-colors cursor-pointer"
                  >
                    <ImageIcon size={15} weight="duotone" className="text-[#3B665A]" />
                    <span>Sematkan foto (opsional)</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
              >
                <Plus size={15} weight="bold" />
                <span>{editingId ? 'Simpan Perubahan' : 'Simpan ke Jurnal'}</span>
              </button>
            </form>
          </div>

          {/* Kalender Mini Desktop */}
          <div className="hidden lg:block">{renderCalendarCard()}</div>
        </div>

        {/* KOLOM KANAN */}
        <div className="lg:col-span-7 space-y-4">
          {/* Bar Pencarian & Filter */}
          <div className="rounded-2xl bg-white p-3.5 border border-stone-200/75 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <MagnifyingGlass
                  size={15}
                  weight="bold"
                  className="text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kenangan, cerita anak, atau kata kunci..."
                  className="w-full min-h-[40px] rounded-full bg-[#F6F5F1] pl-9 pr-4 text-xs text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-stone-200"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setMobileCalendarOpen((v) => !v);
                }}
                aria-label="Buka kalender jurnal"
                className={`lg:hidden flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                  mobileCalendarOpen || selectedDateFilter
                    ? 'bg-[#EBF3EF] text-[#3B665A] border-[#B6D0C7]'
                    : 'bg-[#F6F5F1] text-stone-600 border-transparent'
                }`}
              >
                <CalendarBlank size={14} weight="bold" />
                <span>
                  {selectedDateFilter ? selectedDateFilter.slice(5) : 'Tanggal'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setFilterMood('all');
                }}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  filterMood === 'all'
                    ? 'bg-stone-800 text-white'
                    : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
                }`}
              >
                Semua ({entries.length})
              </button>

              {(Object.keys(MOOD_OPTIONS) as JournalMood[]).map((key) => {
                const info = MOOD_OPTIONS[key];
                const active = filterMood === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setFilterMood(key);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[#3B665A] text-white'
                        : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          {mobileCalendarOpen && (
            <div className="lg:hidden">{renderCalendarCard()}</div>
          )}

          {selectedDateFilter && (
            <div className="flex items-center justify-between rounded-2xl bg-[#EBF3EF] border border-[#CFE2DB] px-4 py-2.5 text-xs text-[#2F5249]">
              <span>
                Menampilkan catatan tanggal{' '}
                <strong className="font-bold">
                  {formatReadableDate(selectedDateFilter)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedDateFilter(null)}
                className="font-bold underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}

          {/* Daftar Kartu Jurnal */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-2">
              <BookOpenText
                size={34}
                weight="duotone"
                className="text-stone-300 mx-auto"
              />
              <p className="text-sm font-bold text-stone-700">
                {selectedDateFilter
                  ? 'Belum ada catatan pada tanggal ini'
                  : entries.length === 0
                  ? 'Belum ada catatan jurnal keluarga'
                  : 'Tidak ada catatan yang cocok dengan pencarian'}
              </p>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                {selectedDateFilter
                  ? 'Ketuk tombol di bawah untuk mulai menulis cerita pada tanggal yang dipilih.'
                  : entries.length === 0
                  ? 'Mulai abadikan momen sederhana hari ini agar kelak menjadi pengingat hangat bagi keluarga.'
                  : 'Coba ubah kata kunci atau pilih filter semua suasana hati.'}
              </p>
              {(entries.length === 0 || selectedDateFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedDateFilter) setDateStr(selectedDateFilter);
                    setMobileComposerOpen(true);
                  }}
                  className="lg:hidden mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus size={14} weight="bold" />
                  <span>Tulis Catatan</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredEntries.map((entry) => {
                const moodInfo =
                  MOOD_OPTIONS[entry.mood] || MOOD_OPTIONS.bersyukur;

                return (
                  <article
                    key={entry.id}
                    className={`rounded-[26px] bg-white p-5 sm:p-6 border transition-colors space-y-3 ${
                      entry.isPinned
                        ? 'border-[#89A99E] bg-[#FCFDFC]'
                        : 'border-stone-200/75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${moodInfo.badge}`}
                        >
                          {moodInfo.label}
                        </span>
                        {entry.tag && (
                          <span className="inline-block rounded-full bg-[#F6F5F1] px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
                            {entry.tag}
                          </span>
                        )}
                        {entry.isPinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                            <PushPin size={10} weight="fill" />
                            Disematkan
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(entry.id)}
                          title={
                            entry.isPinned ? 'Lepas sematan' : 'Sematkan di atas'
                          }
                          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                            entry.isPinned
                              ? 'text-[#3B665A] bg-[#EBF3EF]'
                              : 'text-stone-400 hover:text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          <PushPin
                            size={14}
                            weight={entry.isPinned ? 'fill' : 'bold'}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          title="Sunting catatan"
                          className="p-1.5 rounded-full text-stone-400 hover:text-[#3B665A] hover:bg-stone-100 transition-colors cursor-pointer"
                        >
                          <PencilSimple size={14} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          title="Hapus catatan"
                          className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-stone-900 leading-snug">
                        {entry.title}
                      </h3>
                      <p className="text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                        {entry.content}
                      </p>
                    </div>

                    {entry.photo && (
                      <div className="overflow-hidden rounded-2xl border border-stone-200/70 bg-stone-50">
                        <img
                          src={entry.photo}
                          alt={entry.title}
                          className="w-full max-h-72 object-cover"
                        />
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-400">
                      <span>Ditulis oleh {entry.authorName}</span>
                      <span>{formatReadableDate(entry.dateStr)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}