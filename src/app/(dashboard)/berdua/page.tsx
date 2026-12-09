'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import {
  ArrowLeft,
  Camera,
  Heart,
  CalendarHeart,
  Plus,
  Trash2,
  Sparkles,
  Check,
  X,
  Pencil,
  ImagePlus,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

interface CoupleMilestone {
  id: string;
  title: string;
  dateStr: string;
  note?: string;
  photo?: string | null;
}

const DEFAULT_MILESTONES: CoupleMilestone[] = [
  {
    id: 'm-1',
    title: 'Pertama Kali Bertemu',
    dateStr: '',
    note: 'Awal mula cerita kita',
    photo: null,
  },
  {
    id: 'm-2',
    title: 'Akad & Pernikahan',
    dateStr: '',
    note: 'Janji sehidup semati',
    photo: null,
  },
];

// Helper kompresi gambar di sisi klien agar aman untuk penyimpanan lokal
function compressImageFile(
  file: File,
  maxSize = 540,
  quality = 0.74
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file'));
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

export default function BerduaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [coupleNames, setCoupleNames] = useState<string>('');
  const [polaroidPhoto, setPolaroidPhoto] = useState<string | null>(null);
  const [polaroidCaption, setPolaroidCaption] = useState<string>('Kita, hari ini');
  const [editingCaption, setEditingCaption] = useState(false);

  // Love Timeline Milestones
  const [milestones, setMilestones] = useState<CoupleMilestone[]>(DEFAULT_MILESTONES);

  // Modal Tambah / Edit Momen Timeline
  const [editingMilestone, setEditingMilestone] = useState<CoupleMilestone | null>(null);
  const [isNewMilestone, setIsNewMilestone] = useState(false);

  // Modal Jadwalkan Date Night (Terhubung ke family_activities)
  const [showDateNightModal, setShowDateNightModal] = useState(false);
  const [dateNightTitle, setDateNightTitle] = useState('Makan Malam Berdua / Ngopi Sore');
  const [dateNightDate, setDateNightDate] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const polaroidInputRef = useRef<HTMLInputElement | null>(null);
  const milestonePhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    // Ambil nama pasangan dari cache anggota keluarga
    const cachedMembers = localStorage.getItem(`sakeena_members_${parsed.familyId}`);
    if (cachedMembers) {
      try {
        const list: { full_name: string; role: string }[] = JSON.parse(cachedMembers);
        const parents = list.filter((m) => m.role !== 'kid');
        if (parents.length >= 2) {
          setCoupleNames(`${parents[0].full_name} & ${parents[1].full_name}`);
        } else {
          setCoupleNames(parsed.familyName);
        }
      } catch {
        setCoupleNames(parsed.familyName);
      }
    } else {
      setCoupleNames(parsed.familyName);
    }

    // Muat data lokal Berdua
    const savedCouple = localStorage.getItem(`sakeena_berdua_${parsed.familyId}`);
    if (savedCouple) {
      try {
        const data = JSON.parse(savedCouple);
        if (data.photo) setPolaroidPhoto(data.photo);
        if (data.caption) setPolaroidCaption(data.caption);
        if (Array.isArray(data.milestones) && data.milestones.length > 0) {
          setMilestones(data.milestones);
        }
      } catch {
        // Abaikan
      }
    }

    // Default tanggal akhir pekan terdekat untuk saran date night
    const d = new Date();
    const daysToSaturday = (6 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + daysToSaturday);
    setDateNightDate(d.toISOString().split('T')[0]);
  }, []);

  const familyId = profile?.familyId || '';
  const todayStr = new Date().toISOString().split('T')[0];

  const upcomingDateNights = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter(
          (act) =>
            !act.deleted_at &&
            act.scheduled_date >= todayStr &&
            (act.title.toLowerCase().includes('berdua') ||
              act.title.toLowerCase().includes('date') ||
              act.title.toLowerCase().includes('pasangan'))
        )
        .toArray();
    },
    [familyId, todayStr],
    []
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2300);
  };

  const persistCoupleState = (next: {
    photo?: string | null;
    caption?: string;
    milestones?: CoupleMilestone[];
  }) => {
    if (!profile) return;
    const payload = {
      photo: next.photo !== undefined ? next.photo : polaroidPhoto,
      caption: next.caption !== undefined ? next.caption : polaroidCaption,
      milestones: next.milestones !== undefined ? next.milestones : milestones,
    };
    try {
      localStorage.setItem(
        `sakeena_berdua_${profile.familyId}`,
        JSON.stringify(payload)
      );
    } catch {
      showToast('Kapasitas penyimpanan foto penuh, coba hapus foto lama');
    }
  };

  const handlePolaroidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 600, 0.78);
      setPolaroidPhoto(compressed);
      persistCoupleState({ photo: compressed });
      showToast('Foto utama berdua diperbarui');
    } catch {
      showToast('Gagal memproses gambar');
    }
  };

  const handleSaveCaption = (e: React.FormEvent) => {
    e.preventDefault();
    setEditingCaption(false);
    persistCoupleState({ caption: polaroidCaption.trim() || 'Kita, hari ini' });
    showToast('Keterangan foto tersimpan');
  };

  // Buka modal tambah momen baru
  const openNewMilestoneModal = () => {
    setIsNewMilestone(true);
    setEditingMilestone({
      id: uuidv4(),
      title: '',
      dateStr: todayStr,
      note: '',
      photo: null,
    });
  };

  // Buka modal edit momen yang sudah ada (termasuk momen default)
  const openEditMilestoneModal = (item: CoupleMilestone) => {
    setIsNewMilestone(false);
    setEditingMilestone({ ...item });
  };

  const handleMilestonePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editingMilestone) return;
    try {
      const compressed = await compressImageFile(file, 440, 0.72);
      setEditingMilestone({ ...editingMilestone, photo: compressed });
    } catch {
      showToast('Gagal memuat foto momen');
    }
  };

  const handleSaveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone || !editingMilestone.title.trim()) return;

    const cleaned: CoupleMilestone = {
      ...editingMilestone,
      title: editingMilestone.title.trim(),
      note: editingMilestone.note?.trim() || '',
    };

    const updated = isNewMilestone
      ? [...milestones, cleaned]
      : milestones.map((m) => (m.id === cleaned.id ? cleaned : m));

    setMilestones(updated);
    persistCoupleState({ milestones: updated });
    setEditingMilestone(null);
    showToast(isNewMilestone ? 'Momen baru tersimpan' : 'Perubahan momen tersimpan');
  };

  const handleDeleteMilestone = (id: string) => {
    const updated = milestones.filter((m) => m.id !== id);
    setMilestones(updated);
    persistCoupleState({ milestones: updated });
    setEditingMilestone(null);
    showToast('Momen dihapus dari jejak perjalanan');
  };

  const handleScheduleDateNight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !dateNightTitle.trim()) return;

    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: profile.memberId,
      title: `Waktu Berdua: ${dateNightTitle.trim()}`,
      activity_type: 'schedule',
      scheduled_date: dateNightDate || todayStr,
      is_completed: false,
      reward_points: 0,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    setShowDateNightModal(false);
    showToast('Waktu berdua masuk ke jadwal keluarga');
  };

  const formatShortDate = (dateStr: string) => {
    if (!dateStr) return 'Ketuk untuk atur tanggal';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const nextDateNight = useMemo(() => {
    if (upcomingDateNights.length === 0) return null;
    return [...upcomingDateNights].sort((a, b) =>
      a.scheduled_date.localeCompare(b.scheduled_date)
    )[0];
  }, [upcomingDateNights]);

  // Urutkan kronologis jika tanggal tersedia
  const sortedMilestones = useMemo(() => {
    return [...milestones].sort((a, b) => {
      if (!a.dateStr && !b.dateStr) return 0;
      if (!a.dateStr) return 1;
      if (!b.dateStr) return -1;
      return a.dateStr.localeCompare(b.dateStr);
    });
  }, [milestones]);

  if (!profile) return null;

  if (profile.role === 'kid') {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-3">
        <p className="text-sm font-medium text-stone-700">
          Halaman ini khusus untuk Ayah & Ibu.
        </p>
        <Link
          href="/beranda"
          className="inline-block rounded-xl bg-[#3B665A] px-4 py-2 text-xs font-medium text-white"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi & Tajuk Adaptif */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center justify-between">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="text-center lg:text-right space-y-1 px-2 lg:px-0">
          <div className="inline-flex items-center gap-2 lg:justify-end">
            <h1 className="text-2xl font-semibold text-[#5E494C] tracking-tight">
              Berdua
            </h1>
            {coupleNames && (
              <span className="hidden lg:inline-block rounded-full bg-[#F7ECEE] border border-[#EBD8DC] px-3 py-0.5 text-xs font-medium text-[#6B4D52]">
                {coupleNames}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-normal text-stone-500">
            Hubungan yang hangat dibangun dari perhatian-perhatian kecil.
          </p>
          {coupleNames && (
            <p className="lg:hidden text-xs sm:text-sm font-medium text-stone-700 pt-0.5">
              {coupleNames}
            </p>
          )}
        </div>
      </div>

      {/* Grid Utama: Polaroid Kiri (5 Kolom) + Date Night & Timeline Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-1">
        {/* KOLOM KIRI: Bingkai Foto Polaroid Utama */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 flex justify-center">
          <div className="w-full max-w-[320px] lg:max-w-none rounded-[28px] lg:bg-white/60 lg:border lg:border-stone-200/70 lg:p-6 flex flex-col items-center">
            <div className="relative w-full max-w-[300px] rounded-2xl bg-white p-3.5 pb-5 shadow-[0_14px_34px_-12px_rgba(60,50,50,0.14)] border border-stone-200/70 transition-transform duration-300 lg:-rotate-1 lg:hover:rotate-0">
              {/* Washi Tape Atas */}
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-20 bg-[#E6DEC8]/85 backdrop-blur-xs rounded-xs shadow-2xs" />

              <input
                ref={polaroidInputRef}
                type="file"
                accept="image/*"
                onChange={handlePolaroidUpload}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => polaroidInputRef.current?.click()}
                className="group relative aspect-square w-full overflow-hidden rounded-xl bg-[#EFECE6] flex flex-col items-center justify-center gap-2 text-stone-500 hover:bg-[#E7E3DB] transition-colors cursor-pointer"
              >
                {polaroidPhoto ? (
                  <>
                    <img
                      src={polaroidPhoto}
                      alt={polaroidCaption}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/45 backdrop-blur-xs px-2.5 py-1 text-[10px] font-medium text-white opacity-90 group-hover:opacity-100">
                      Ganti foto
                    </span>
                  </>
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-stone-400" strokeWidth={1.6} />
                    <span className="text-xs font-normal text-stone-500">
                      Pilih foto pasangan
                    </span>
                  </>
                )}
              </button>

              {/* Caption Polaroid */}
              <div className="mt-3.5 text-center">
                {editingCaption ? (
                  <form onSubmit={handleSaveCaption} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      value={polaroidCaption}
                      onChange={(e) => setPolaroidCaption(e.target.value)}
                      className="w-full rounded-lg border border-stone-200 bg-[#F8F7F4] px-2.5 py-1 text-center text-sm font-medium text-stone-800 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#3B665A] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                    >
                      Simpan
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingCaption(true)}
                    className="text-sm font-medium text-stone-800 hover:text-[#3B665A] transition-colors cursor-pointer"
                    title="Ketuk untuk ubah tulisan"
                  >
                    {polaroidCaption}
                  </button>
                )}
              </div>
            </div>

            <p className="hidden lg:block mt-4 text-center text-[11px] font-normal text-stone-400">
              Ketuk foto untuk memperbarui potret utama, atau ketuk tulisan untuk mengganti keterangan.
            </p>
          </div>
        </div>

        {/* KOLOM KANAN: Pengingat Date Night & Galeri Jejak Perjalanan */}
        <div className="lg:col-span-7 space-y-6">
          {/* Kartu Pengingat Date Night / Quality Time Berdua */}
          <div className="relative rounded-[24px] bg-[#F7ECEE] border border-[#EBD8DC] p-5 sm:p-6">
            <div className="absolute -top-2.5 right-6 h-5 w-14 bg-[#E6C7CD]/75 rounded-xs" />

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
              <div>
                <p className="text-sm font-semibold text-[#5E4448]">
                  {nextDateNight
                    ? 'Waktu berdua sudah terjadwal'
                    : 'Luangkan waktu sejenak berdua'}
                </p>
                <p className="mt-1 text-xs font-normal text-[#7A5D62] leading-relaxed">
                  {nextDateNight
                    ? `${nextDateNight.title} • ${formatShortDate(
                        nextDateNight.scheduled_date
                      )}`
                    : 'Belum ada date night dijadwalkan. Yuk rencanakan akhir pekan ini.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDateNightModal(true)}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#FFF9FA] border border-[#E2C9CE] px-3.5 py-2 text-xs font-medium text-[#5E4448] transition-colors cursor-pointer shrink-0"
              >
                <CalendarHeart className="h-3.5 w-3.5 text-[#B56E79]" />
                <span>{nextDateNight ? 'Tambah Lagi' : 'Jadwalkan'}</span>
              </button>
            </div>
          </div>

          {/* Galeri Timeline Nostalgia (Deret Foto & Cerita Momen) */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Jejak Perjalanan
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Ketuk kartu momen untuk menambahkan foto nostalgia & tanggal
                </p>
              </div>

              <button
                type="button"
                onClick={openNewMilestoneModal}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Momen</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {sortedMilestones.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openEditMilestoneModal(item)}
                  className="group relative rounded-2xl bg-[#FAF8F6] border border-stone-200/75 hover:border-[#D4B4BA] overflow-hidden text-left flex flex-col transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  {/* Bingkai Foto atau Placeholder Pastel */}
                  <div className="relative aspect-[4/3] w-full bg-[#F7ECEE] overflow-hidden flex items-center justify-center">
                    {item.photo ? (
                      <img
                        src={item.photo}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-[#B56E79]">
                        <Heart className="h-5 w-5" strokeWidth={1.7} />
                        <span className="text-[10px] font-normal text-[#8E656C]">
                          + Tambah foto
                        </span>
                      </div>
                    )}

                    {/* Ikon Edit Sudut Kanan Atas */}
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/85 backdrop-blur-xs text-stone-600 shadow-2xs opacity-85 group-hover:opacity-100">
                      <Pencil className="h-3 w-3" strokeWidth={1.8} />
                    </span>
                  </div>

                  {/* Teks Momen */}
                  <div className="p-3 flex-1 flex flex-col justify-between space-y-1">
                    <div>
                      <p className="text-xs font-medium text-stone-800 leading-snug line-clamp-2">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-normal text-stone-400 mt-0.5">
                        {formatShortDate(item.dateStr)}
                      </p>
                    </div>
                    {item.note && (
                      <p className="text-[11px] font-normal text-stone-500/90 line-clamp-2 pt-1 border-t border-stone-200/50">
                        {item.note}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* MODAL TAMBAH / EDIT MOMEN & FOTO NOSTALGIA */}
      {editingMilestone && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-semibold text-stone-800">
                {isNewMilestone ? 'Tambah Momen Berdua' : 'Edit Momen Kenangan'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMilestone(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMilestone} className="mt-4 space-y-3.5">
              {/* Unggah / Ganti Foto Momen */}
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Foto Kenangan (Opsional)
                </label>
                <input
                  ref={milestonePhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleMilestonePhotoUpload}
                  className="hidden"
                />

                {editingMilestone.photo ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                    <img
                      src={editingMilestone.photo}
                      alt={editingMilestone.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => milestonePhotoInputRef.current?.click()}
                        className="rounded-xl bg-white/90 backdrop-blur-xs px-3 py-1.5 text-xs font-medium text-stone-800 shadow-xs hover:bg-white cursor-pointer"
                      >
                        Ganti Foto
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingMilestone({ ...editingMilestone, photo: null })
                        }
                        className="rounded-xl bg-white/90 backdrop-blur-xs p-1.5 text-rose-600 shadow-xs hover:bg-white cursor-pointer"
                        title="Hapus foto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => milestonePhotoInputRef.current?.click()}
                    className="w-full rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F6] hover:bg-[#F4F1ED] py-5 flex flex-col items-center justify-center gap-1.5 text-stone-500 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="h-5 w-5 text-[#B56E79]" strokeWidth={1.7} />
                    <span className="text-xs font-medium text-stone-700">
                      Pilih foto dari galeri
                    </span>
                    <span className="text-[11px] font-normal text-stone-400">
                      Otomatis dikompres agar hemat ruang
                    </span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Judul Momen
                </label>
                <input
                  type="text"
                  required
                  value={editingMilestone.title}
                  onChange={(e) =>
                    setEditingMilestone({
                      ...editingMilestone,
                      title: e.target.value,
                    })
                  }
                  placeholder="Misal: Pertama Kali Bertemu, Akad Nikah, Liburan Pertama..."
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Tanggal Momen
                </label>
                <input
                  type="date"
                  value={editingMilestone.dateStr}
                  onChange={(e) =>
                    setEditingMilestone({
                      ...editingMilestone,
                      dateStr: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Cerita Singkat (Bahan Nostalgia)
                </label>
                <textarea
                  rows={2}
                  value={editingMilestone.note || ''}
                  onChange={(e) =>
                    setEditingMilestone({
                      ...editingMilestone,
                      note: e.target.value,
                    })
                  }
                  placeholder="Tuliskan lokasi, suasana, atau hal kecil yang paling diingat..."
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2 text-xs font-normal text-stone-800 focus:bg-white focus:outline-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {!isNewMilestone ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(editingMilestone.id)}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMilestone(null)}
                    className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#3B665A] px-5 py-2 text-xs font-medium text-white hover:bg-[#31554B] cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Jadwalkan Date Night */}
      {showDateNightModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#B56E79]" />
                <h3 className="text-base font-semibold text-stone-800">
                  Jadwalkan Waktu Berdua
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDateNightModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleDateNight} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Rencana Kegiatan
                </label>
                <input
                  type="text"
                  required
                  value={dateNightTitle}
                  onChange={(e) => setDateNightTitle(e.target.value)}
                  placeholder="Misal: Ngopi berdua, Jalan pagi, Makan malam..."
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={dateNightDate}
                  onChange={(e) => setDateNightDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDateNightModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#31554B] cursor-pointer"
                >
                  Simpan ke Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}