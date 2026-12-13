'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';

interface SetoranModuleProps {
  familyId: string;
  mentorName: string;
  onShowToast: (msg: string) => void;
  onProgressChange?: () => void;
}

export interface SetoranRecord {
  id: string;
  dateLabel: string;
  childName: string;
  materialTitle: string;
  mentorName: string;
  rating: 'Lancar' | 'Perlu Mengulang' | 'Bintang Hafalan';
  note: string;
}

const MATERIAL_PRESETS = [
  'Hijaiyah Alif – Ya',
  'Iqra 1 — Baris 1–3',
  'Iqra 2 — Mad Thabi’i',
  'Surat Al-Fatihah',
  'Surat Al-Ikhlas',
  'Surat An-Nas',
];

export default function SetoranModule({
  familyId,
  mentorName,
  onShowToast,
  onProgressChange,
}: SetoranModuleProps) {
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [childName, setChildName] = useState<string>('');
  const [materialTitle, setMaterialTitle] = useState<string>(
    'Iqra 1 — Baris 1–3'
  );
  const [rating, setRating] = useState<SetoranRecord['rating']>('Lancar');
  const [note, setNote] = useState<string>('');
  const [filterChild, setFilterChild] = useState<string>('ALL');

  useEffect(() => {
    if (!familyId) return;
    try {
      const saved = localStorage.getItem(`sakeena_ngaji_setoran_${familyId}`);
      if (saved) {
        const parsed = JSON.parse(saved) as SetoranRecord[];
        setSetoranList(parsed);
        if (parsed.length > 0 && !childName) {
          setChildName(parsed[0].childName);
        }
      }
    } catch {
      // Abaikan jika tidak valid
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [familyId]);

  const handleAddSetoran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId || !childName.trim() || !materialTitle.trim()) return;

    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const newItem: SetoranRecord = {
      id: `setoran-${Date.now()}`,
      dateLabel: nowStr,
      childName: childName.trim(),
      materialTitle: materialTitle.trim(),
      mentorName,
      rating,
      note: note.trim(),
    };

    const nextList = [newItem, ...setoranList];
    setSetoranList(nextList);
    localStorage.setItem(
      `sakeena_ngaji_setoran_${familyId}`,
      JSON.stringify(nextList)
    );
    setNote('');
    onProgressChange?.();
    onShowToast('Catatan setoran ngaji tersimpan');
  };

  const handleDeleteSetoran = (id: string) => {
    if (!familyId) return;
    const nextList = setoranList.filter((item) => item.id !== id);
    setSetoranList(nextList);
    localStorage.setItem(
      `sakeena_ngaji_setoran_${familyId}`,
      JSON.stringify(nextList)
    );
    onProgressChange?.();
    onShowToast('Catatan setoran dihapus');
  };

  // Daftar unik nama anak dari riwayat setoran untuk chip pilihan cepat
  const uniqueChildren = useMemo(() => {
    const names = new Set<string>();
    for (const item of setoranList) {
      if (item.childName.trim()) {
        names.add(item.childName.trim());
      }
    }
    return Array.from(names);
  }, [setoranList]);

  const stats = useMemo(() => {
    let stars = 0;
    let lancar = 0;
    let repeat = 0;
    for (const item of setoranList) {
      if (item.rating === 'Bintang Hafalan') stars += 1;
      else if (item.rating === 'Lancar') lancar += 1;
      else repeat += 1;
    }
    return { total: setoranList.length, stars, lancar, repeat };
  }, [setoranList]);

  const displayedList = useMemo(() => {
    if (filterChild === 'ALL') return setoranList;
    return setoranList.filter((item) => item.childName === filterChild);
  }, [setoranList, filterChild]);

  return (
    <section className="space-y-5">
      {/* RINGKASAN CAPAIAN SETORAN */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-[22px] bg-white border border-stone-200/80 p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Total Setoran</span>
            <ClipboardCheck className="h-4 w-4 text-[#2F574D]" />
          </div>
          <p className="mt-1.5 text-lg sm:text-xl font-bold text-stone-800">
            {stats.total}x
          </p>
        </div>

        <div className="rounded-[22px] bg-white border border-stone-200/80 p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Bintang Hafalan</span>
            <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
          </div>
          <p className="mt-1.5 text-lg sm:text-xl font-bold text-amber-700">
            {stats.stars}
          </p>
        </div>

        <div className="rounded-[22px] bg-white border border-stone-200/80 p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Lulus Lancar</span>
            <Award className="h-4 w-4 text-[#3B665A]" />
          </div>
          <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#2F574D]">
            {stats.lancar}
          </p>
        </div>
      </div>

      {/* FORMULIR PENCATATAN SETORAN */}
      <form
        onSubmit={handleAddSetoran}
        className="rounded-[28px] bg-white border border-stone-200/80 p-5 sm:p-6 space-y-4 shadow-2xs"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" />
            <h2 className="text-base font-bold text-stone-800">
              Catat Setoran Ngaji Anak
            </h2>
          </div>
          <span className="text-[11px] text-stone-400">
            Peny静: {mentorName}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Nama Anak
            </label>
            <input
              type="text"
              required
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="Misal: Kakak / Adik"
              className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
            />
            {uniqueChildren.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {uniqueChildren.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setChildName(name)}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                      childName === name
                        ? 'bg-[#2F574D] text-white'
                        : 'bg-[#EBF3EF] text-[#23423A] hover:bg-[#DCECE4]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Bacaan / Hafalan
            </label>
            <input
              type="text"
              required
              value={materialTitle}
              onChange={(e) => setMaterialTitle(e.target.value)}
              placeholder="Misal: Iqra 2 Hal. 5 / Al-Ikhlas"
              className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {MATERIAL_PRESETS.slice(0, 3).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMaterialTitle(preset)}
                  className="rounded-lg bg-[#F8F7F4] hover:bg-stone-100 border border-stone-200/80 px-2 py-0.5 text-[10px] text-stone-600 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Penilaian Pendamping
            </label>
            <select
              value={rating}
              onChange={(e) =>
                setRating(e.target.value as SetoranRecord['rating'])
              }
              className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-semibold text-stone-800 focus:bg-white focus:outline-none"
            >
              <option value="Lancar">Lancar (Lanjut Halaman)</option>
              <option value="Bintang Hafalan">Bintang Hafalan</option>
              <option value="Perlu Mengulang">Perlu Mengulang Pelan</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan singkat orang tua (opsional, misal: panjang pendek mad sudah bagus)..."
            className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2F574D] hover:bg-[#23423A] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Simpan Catatan</span>
          </button>
        </div>
      </form>

      {/* RIWAYAT SETORAN KELUARGA */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Riwayat Setoran Keluarga ({displayedList.length})
          </h3>

          {uniqueChildren.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterChild('ALL')}
                className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  filterChild === 'ALL'
                    ? 'bg-[#2F574D] text-white'
                    : 'bg-white border border-stone-200 text-stone-600'
                }`}
              >
                Semua Anak
              </button>
              {uniqueChildren.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setFilterChild(name)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    filterChild === name
                      ? 'bg-[#2F574D] text-white'
                      : 'bg-white border border-stone-200 text-stone-600'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        {displayedList.length === 0 ? (
          <div className="rounded-[24px] bg-white border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
            Belum ada catatan setoran. Setelah menyimak bacaan anak, catat
            perkembangannya di formulir atas.
          </div>
        ) : (
          displayedList.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl bg-white border border-stone-200/80 p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-stone-800">
                    {rec.childName}
                  </span>
                  <span className="text-xs text-stone-400">•</span>
                  <span className="text-xs font-semibold text-[#2F574D]">
                    {rec.materialTitle}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      rec.rating === 'Bintang Hafalan'
                        ? 'bg-amber-100 text-amber-900'
                        : rec.rating === 'Perlu Mengulang'
                        ? 'bg-stone-100 text-stone-700'
                        : 'bg-[#EBF3EF] text-[#23423A]'
                    }`}
                  >
                    {rec.rating === 'Bintang Hafalan' ? (
                      <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-600" />
                    ) : rec.rating === 'Perlu Mengulang' ? (
                      <RotateCcw className="h-2.5 w-2.5" />
                    ) : (
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    )}
                    <span>{rec.rating}</span>
                  </span>
                </div>

                {rec.note && (
                  <p className="text-xs text-stone-600">{rec.note}</p>
                )}

                <p className="text-[11px] text-stone-400">
                  Disimak oleh {rec.mentorName} • {rec.dateLabel}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteSetoran(rec.id)}
                title="Hapus catatan"
                className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}