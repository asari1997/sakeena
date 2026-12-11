'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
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
  Cloud,
  RefreshCw,
  Sun,
  Mountain,
  CloudRain,
  Award,
  ZoomIn,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

export type MilestoneMood = 'joy' | 'milestone' | 'resilience' | 'warmth';

interface CoupleMilestone {
  id: string;
  title: string;
  dateStr: string;
  mood?: MilestoneMood;
  note?: string;
  photo?: string | null;
}

interface CoupleSpacePayload {
  photo: string | null;
  caption: string;
  milestones: CoupleMilestone[];
  updatedAt: string;
}

const COUPLE_SYNC_MARKER = '[SAKEENA_COUPLE_SPACE]';

const MOOD_META: Record<
  MilestoneMood,
  {
    label: string;
    shortLabel: string;
    badgeBg: string;
    badgeText: string;
    dotBg: string;
    cardBorder: string;
    icon: typeof Heart;
  }
> = {
  joy: {
    label: 'Momen Bahagia & Syukur',
    shortLabel: 'Bahagia',
    badgeBg: 'bg-[#F7ECEE]',
    badgeText: 'text-[#8E4A55]',
    dotBg: 'bg-[#B56E79]',
    cardBorder: 'border-[#EBD8DC]',
    icon: Heart,
  },
  milestone: {
    label: 'Tonggak Besar Keluarga',
    shortLabel: 'Tonggak',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    dotBg: 'bg-amber-500',
    cardBorder: 'border-amber-200/80',
    icon: Award,
  },
  warmth: {
    label: 'Ketenangan & Kebersamaan',
    shortLabel: 'Hangat',
    badgeBg: 'bg-[#EBF3EF]',
    badgeText: 'text-[#2F5249]',
    dotBg: 'bg-[#3B665A]',
    cardBorder: 'border-[#CFE2DB]',
    icon: Sun,
  },
  resilience: {
    label: 'Ujian & Saling Menguatkan',
    shortLabel: 'Bertumbuh',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    dotBg: 'bg-slate-500',
    cardBorder: 'border-slate-200',
    icon: CloudRain,
  },
};

const DEFAULT_MILESTONES: CoupleMilestone[] = [
  {
    id: 'm-1',
    title: 'Pertama Kali Bertemu',
    dateStr: '',
    mood: 'warmth',
    note: 'Awal mula cerita kita saling mengenal.',
    photo: null,
  },
  {
    id: 'm-2',
    title: 'Akad & Pernikahan',
    dateStr: '',
    mood: 'milestone',
    note: 'Janji sehidup semati membangun keluarga sakinah.',
    photo: null,
  },
];

// Kompresi gambar di sisi klien agar ringan disinkronkan lintas perangkat
function compressImageFile(
  file: File,
  maxSize = 480,
  quality = 0.68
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

// ID deterministik berbasis familyId agar kedua pasangan menulis ke baris yang sama
function getCoupleRecordId(familyId: string): string {
  // Ubah prefix UUID menjadi deterministic ID yang valid
  if (familyId.length >= 36) {
    return `00000000-0000-4000-8000-${familyId.slice(-12)}`;
  }
  return `couple-space-${familyId}`;
}

export default function BerduaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [coupleNames, setCoupleNames] = useState<string>('');
  const [polaroidPhoto, setPolaroidPhoto] = useState<string | null>(null);
  const [polaroidCaption, setPolaroidCaption] = useState<string>('Kita, hari ini');
  const [editingCaption, setEditingCaption] = useState(false);

  // Love Timeline Milestones & Filter Fase
  const [milestones, setMilestones] = useState<CoupleMilestone[]>(DEFAULT_MILESTONES);
  const [moodFilter, setMoodFilter] = useState<'all' | MilestoneMood>('all');
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');

  // Modal Tambah / Edit Momen Timeline
  const [editingMilestone, setEditingMilestone] = useState<CoupleMilestone | null>(null);
  const [isNewMilestone, setIsNewMilestone] = useState(false);

  // Modal Pratinjau Detail Momen (Lightbox)
  const [previewMilestone, setPreviewMilestone] = useState<CoupleMilestone | null>(null);

  // Modal Jadwalkan Date Night
  const [showDateNightModal, setShowDateNightModal] = useState(false);
  const [dateNightTitle, setDateNightTitle] = useState('Makan Malam Berdua / Ngopi Sore');
  const [dateNightDate, setDateNightDate] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const polaroidInputRef = useRef<HTMLInputElement | null>(null);
  const milestonePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Terapkan payload dari server/lokal ke state & localStorage
  const applyPayloadToState = useCallback(
    (familyId: string, payload: CoupleSpacePayload) => {
      setPolaroidPhoto(payload.photo ?? null);
      setPolaroidCaption(payload.caption || 'Kita, hari ini');
      if (Array.isArray(payload.milestones) && payload.milestones.length > 0) {
        setMilestones(payload.milestones);
      }
      if (payload.updatedAt) {
        setLastUpdatedAt(payload.updatedAt);
      }
      try {
        localStorage.setItem(
          `sakeena_berdua_${familyId}`,
          JSON.stringify(payload)
        );
      } catch {
        // Abaikan jika kuota localStorage penuh
      }
    },
    []
  );

  // Tarik data Berdua terbaru dari Supabase agar sinkron dengan akun pasangan
  const pullCoupleFromCloud = useCallback(
    async (targetProfile: MemberProfile, silent = true) => {
      if (!silent) setIsSyncingCloud(true);
      try {
        const recordId = getCoupleRecordId(targetProfile.familyId);
        const { data, error } = await supabase
          .from('family_activities')
          .select('id, title, description, updated_at')
          .eq('family_id', targetProfile.familyId)
          .or(`id.eq.${recordId},title.eq.${COUPLE_SYNC_MARKER}`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!error && data?.description) {
          const remotePayload = JSON.parse(
            data.description
          ) as CoupleSpacePayload;

          const localRaw = localStorage.getItem(
            `sakeena_berdua_${targetProfile.familyId}`
          );
          const localPayload: CoupleSpacePayload | null = localRaw
            ? JSON.parse(localRaw)
            : null;

          const remoteTime = new Date(
            remotePayload.updatedAt || data.updated_at || 0
          ).getTime();
          const localTime = new Date(localPayload?.updatedAt || 0).getTime();

          if (remoteTime >= localTime) {
            applyPayloadToState(targetProfile.familyId, remotePayload);
          } else if (localPayload) {
            // Data lokal lebih baru (misal baru diedit saat offline), dorong ke server
            await supabase.from('family_activities').upsert({
              id: recordId,
              family_id: targetProfile.familyId,
              assigned_to: targetProfile.memberId,
              title: COUPLE_SYNC_MARKER,
              description: JSON.stringify(localPayload),
              activity_type: 'couple_space',
              scheduled_date: '2099-12-31',
              is_completed: true,
              reward_points: 0,
              updated_at: localPayload.updatedAt,
              deleted_at: null,
            });
          }
          if (!silent) showToast('Ruang berdua tersinkronisasi dengan pasangan');
        } else if (!silent) {
          showToast('Data ruang berdua sudah yang terbaru');
        }
      } catch {
        if (!silent) showToast('Mode offline: menampilkan data tersimpan');
      } finally {
        if (!silent) setIsSyncingCloud(false);
      }
    },
    [applyPayloadToState, showToast]
  );

  // Simpan perubahan ke localStorage, Dexie, dan langsung upsert ke Supabase
  const persistCoupleState = useCallback(
    async (next: {
      photo?: string | null;
      caption?: string;
      milestones?: CoupleMilestone[];
    }) => {
      if (!profile) return;
      const nowIso = new Date().toISOString();
      const payload: CoupleSpacePayload = {
        photo: next.photo !== undefined ? next.photo : polaroidPhoto,
        caption: next.caption !== undefined ? next.caption : polaroidCaption,
        milestones:
          next.milestones !== undefined ? next.milestones : milestones,
        updatedAt: nowIso,
      };

      setLastUpdatedAt(nowIso);

      try {
        localStorage.setItem(
          `sakeena_berdua_${profile.familyId}`,
          JSON.stringify(payload)
        );
      } catch {
        showToast('Kapasitas lokal penuh, coba kurangi ukuran/jumlah foto');
      }

      const recordId = getCoupleRecordId(profile.familyId);
      const serialized = JSON.stringify(payload);

      try {
        await localDB.family_activities.put({
          id: recordId,
          family_id: profile.familyId,
          assigned_to: profile.memberId,
          title: COUPLE_SYNC_MARKER,
          description: serialized,
          activity_type: 'couple_space',
          scheduled_date: '2099-12-31',
          is_completed: true,
          reward_points: 0,
          updated_at: nowIso,
          deleted_at: null,
          sync_status: 'pending',
        } as never);
      } catch {
        // Abaikan jika IndexedDB terkunci
      }

      setIsSyncingCloud(true);
      try {
        const { error } = await supabase.from('family_activities').upsert({
          id: recordId,
          family_id: profile.familyId,
          assigned_to: profile.memberId,
          title: COUPLE_SYNC_MARKER,
          description: serialized,
          activity_type: 'couple_space',
          scheduled_date: '2099-12-31',
          is_completed: true,
          reward_points: 0,
          updated_at: nowIso,
          deleted_at: null,
        });

        if (!error) {
          await localDB.family_activities.update(recordId, {
            sync_status: 'synced',
          });
        }
      } catch {
        // Akan tersinkron otomatis saat kembali online
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [profile, polaroidPhoto, polaroidCaption, milestones, showToast]
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    // Ambil nama pasangan dari cache atau Supabase
    const loadCoupleNames = async () => {
      const cachedMembers = localStorage.getItem(
        `sakeena_members_${parsed.familyId}`
      );
      if (cachedMembers) {
        try {
          const list: { full_name: string; role: string }[] =
            JSON.parse(cachedMembers);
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

      try {
        const { data: remoteMembers } = await supabase
          .from('family_members')
          .select('id, full_name, role')
          .eq('family_id', parsed.familyId);

        if (remoteMembers && remoteMembers.length > 0) {
          localStorage.setItem(
            `sakeena_members_${parsed.familyId}`,
            JSON.stringify(remoteMembers)
          );
          const parents = remoteMembers.filter((m) => m.role !== 'kid');
          if (parents.length >= 2) {
            setCoupleNames(`${parents[0].full_name} & ${parents[1].full_name}`);
          }
        }
      } catch {
        // Offline fallback
      }
    };

    loadCoupleNames();

    // Muat data lokal Berdua lebih dulu agar instan
    const savedCouple = localStorage.getItem(
      `sakeena_berdua_${parsed.familyId}`
    );
    if (savedCouple) {
      try {
        const data = JSON.parse(savedCouple) as CoupleSpacePayload;
        if (data.photo !== undefined) setPolaroidPhoto(data.photo);
        if (data.caption) setPolaroidCaption(data.caption);
        if (Array.isArray(data.milestones) && data.milestones.length > 0) {
          setMilestones(data.milestones);
        }
        if (data.updatedAt) setLastUpdatedAt(data.updatedAt);
      } catch {
        // Abaikan
      }
    }

    // Tarik pembaruan terbaru dari Supabase (jika pasangan baru mengunggah foto)
    pullCoupleFromCloud(parsed, true);

    // Dengarkan perubahan real-time dari akun pasangan
    const channel = supabase
      .channel(`couple-space-${parsed.familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'family_activities',
          filter: `family_id=eq.${parsed.familyId}`,
        },
        (payload) => {
          const row = payload.new as {
            title?: string;
            description?: string;
          } | null;
          if (row?.title === COUPLE_SYNC_MARKER && row.description) {
            try {
              const incoming = JSON.parse(
                row.description
              ) as CoupleSpacePayload;
              applyPayloadToState(parsed.familyId, incoming);
            } catch {
              // Abaikan
            }
          }
        }
      )
      .subscribe();

    // Default tanggal akhir pekan terdekat untuk saran date night
    const d = new Date();
    const daysToSaturday = (6 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + daysToSaturday);
    setDateNightDate(d.toISOString().split('T')[0]);

    return () => {
      supabase.removeChannel(channel);
    };
  }, [applyPayloadToState, pullCoupleFromCloud]);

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
            act.title !== COUPLE_SYNC_MARKER &&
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

  const handlePolaroidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 520, 0.72);
      setPolaroidPhoto(compressed);
      await persistCoupleState({ photo: compressed });
      showToast('Foto utama berdua tersinkronisasi');
    } catch {
      showToast('Gagal memproses gambar');
    }
  };

  const handleSaveCaption = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditingCaption(false);
    await persistCoupleState({
      caption: polaroidCaption.trim() || 'Kita, hari ini',
    });
    showToast('Keterangan foto tersimpan');
  };

  // Buka modal tambah momen baru
  const openNewMilestoneModal = () => {
    setIsNewMilestone(true);
    setEditingMilestone({
      id: uuidv4(),
      title: '',
      dateStr: todayStr,
      mood: 'joy',
      note: '',
      photo: null,
    });
  };

  // Buka modal edit momen yang sudah ada
  const openEditMilestoneModal = (item: CoupleMilestone) => {
    setIsNewMilestone(false);
    setEditingMilestone({ mood: 'joy', ...item });
  };

  const handleMilestonePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editingMilestone) return;
    try {
      const compressed = await compressImageFile(file, 420, 0.66);
      setEditingMilestone({ ...editingMilestone, photo: compressed });
    } catch {
      showToast('Gagal memuat foto momen');
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone || !editingMilestone.title.trim()) return;

    const cleaned: CoupleMilestone = {
      ...editingMilestone,
      title: editingMilestone.title.trim(),
      mood: editingMilestone.mood || 'joy',
      note: editingMilestone.note?.trim() || '',
    };

    const updated = isNewMilestone
      ? [...milestones, cleaned]
      : milestones.map((m) => (m.id === cleaned.id ? cleaned : m));

    setMilestones(updated);
    setEditingMilestone(null);
    await persistCoupleState({ milestones: updated });
    showToast(
      isNewMilestone
        ? 'Momen baru tersinkronisasi'
        : 'Perubahan momen tersimpan'
    );
  };

  const handleDeleteMilestone = async (id: string) => {
    const updated = milestones.filter((m) => m.id !== id);
    setMilestones(updated);
    setEditingMilestone(null);
    await persistCoupleState({ milestones: updated });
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

  // Urutkan kronologis dari awal pertemuan hingga momen terbaru
  const sortedMilestones = useMemo(() => {
    const filtered =
      moodFilter === 'all'
        ? milestones
        : milestones.filter((m) => (m.mood || 'joy') === moodFilter);

    return [...filtered].sort((a, b) => {
      if (!a.dateStr && !b.dateStr) return 0;
      if (!a.dateStr) return 1;
      if (!b.dateStr) return -1;
      return a.dateStr.localeCompare(b.dateStr);
    });
  }, [milestones, moodFilter]);

  // Hitung lama kebersamaan dari tanggal paling awal di lini masa
  const journeyDurationLabel = useMemo(() => {
    const dated = milestones
      .filter((m) => Boolean(m.dateStr))
      .map((m) => new Date(m.dateStr + 'T00:00:00').getTime())
      .filter((t) => !Number.isNaN(t));

    if (dated.length === 0) return null;
    const earliest = Math.min(...dated);
    const diffDays = Math.max(
      1,
      Math.floor((Date.now() - earliest) / (1000 * 60 * 60 * 24))
    );
    const years = Math.floor(diffDays / 365);
    const months = Math.floor((diffDays % 365) / 30);

    if (years > 0) {
      return `${years} tahun${months > 0 ? ` ${months} bulan` : ''} perjalanan bersama`;
    }
    if (months > 0) {
      return `${months} bulan perjalanan bersama`;
    }
    return `${diffDays} hari perjalanan bersama`;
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

      {/* Header Navigasi & Status Sinkronisasi Pasangan */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Beranda</span>
          </Link>

          <button
            type="button"
            onClick={() => pullCoupleFromCloud(profile, false)}
            disabled={isSyncingCloud}
            title="Sinkronkan foto & cerita dengan perangkat pasangan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 hover:border-[#8AB0A2] px-3 py-2 text-xs font-medium text-[#3B665A] transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSyncingCloud ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cloud className="h-3.5 w-3.5" />
            )}
            <span>
              {isSyncingCloud ? 'Menyinkronkan...' : 'Sinkron Pasangan'}
            </span>
          </button>
        </div>

        <div className="text-center lg:text-right space-y-1 px-2 lg:px-0">
          <div className="inline-flex flex-wrap items-center justify-center lg:justify-end gap-2">
            <h1 className="text-2xl font-semibold text-[#5E494C] tracking-tight">
              Berdua
            </h1>
            {coupleNames && (
              <span className="rounded-full bg-[#F7ECEE] border border-[#EBD8DC] px-3 py-0.5 text-xs font-medium text-[#6B4D52]">
                {coupleNames}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-normal text-stone-500">
            {journeyDurationLabel
              ? `${journeyDurationLabel} • Tersinkronisasi berdua`
              : 'Hubungan yang hangat dibangun dari perhatian-perhatian kecil.'}
          </p>
        </div>
      </div>

      {/* Grid Utama: Polaroid Kiri (5 Kolom) + Date Night & Timeline Interaktif Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-1">
        {/* KOLOM KIRI: Bingkai Foto Polaroid Utama */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 flex justify-center">
          <div className="w-full max-w-[320px] lg:max-w-none rounded-[28px] lg:bg-white/70 lg:border lg:border-stone-200/70 lg:p-6 flex flex-col items-center">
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
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/50 backdrop-blur-xs px-2.5 py-1 text-[10px] font-medium text-white opacity-95 group-hover:opacity-100">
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
                  <form
                    onSubmit={handleSaveCaption}
                    className="flex items-center gap-1.5"
                  >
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

            <p className="mt-4 text-center text-[11px] font-normal text-stone-400 px-2">
              Ketuk foto untuk memperbarui potret utama, atau ketuk tulisan untuk mengganti keterangan.
              {lastUpdatedAt && (
                <span className="block mt-0.5 text-stone-400/80">
                  Pembaruan terakhir:{' '}
                  {new Date(lastUpdatedAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* KOLOM KANAN: Pengingat Date Night & Lini Masa Perjalanan Interaktif */}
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

          {/* LINI MASA PERJALANAN KEHIDUPAN BERDUA (INTERAKTIF) */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-stone-800 flex items-center gap-2">
                  <Mountain className="h-4 w-4 text-[#B56E79]" />
                  <span>Lini Masa Perjalanan Bersama</span>
                </h2>
                <p className="text-xs font-normal text-stone-500 mt-0.5">
                  Jejak tawa, syukur, dan ujian yang berhasil dilalui bersama
                </p>
              </div>

              <button
                type="button"
                onClick={openNewMilestoneModal}
                className="self-start sm:self-auto inline-flex items-center gap-1 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Momen</span>
              </button>
            </div>

            {/* Filter Fase Perjalanan */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setMoodFilter('all')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  moodFilter === 'all'
                    ? 'bg-[#5E494C] text-white'
                    : 'bg-[#F5F3EE] text-stone-600 hover:bg-stone-200/70'
                }`}
              >
                Semua ({milestones.length})
              </button>

              {(Object.keys(MOOD_META) as MilestoneMood[]).map((moodKey) => {
                const meta = MOOD_META[moodKey];
                const count = milestones.filter(
                  (m) => (m.mood || 'joy') === moodKey
                ).length;
                const isSelected = moodFilter === moodKey;

                return (
                  <button
                    key={moodKey}
                    type="button"
                    onClick={() =>
                      setMoodFilter((prev) =>
                        prev === moodKey ? 'all' : moodKey
                      )
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? `${meta.dotBg} text-white`
                        : `${meta.badgeBg} ${meta.badgeText} hover:opacity-85`
                    }`}
                  >
                    <span>{meta.shortLabel}</span>
                    <span className="opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>

            {/* Garis Waktu Vertikal Interaktif */}
            {sortedMilestones.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F6] border border-dashed border-stone-200 p-8 text-center space-y-2">
                <p className="text-xs font-medium text-stone-600">
                  Belum ada momen pada kategori fase ini.
                </p>
                <button
                  type="button"
                  onClick={openNewMilestoneModal}
                  className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200 px-3 py-1.5 text-xs font-medium text-[#3B665A] hover:bg-[#F3F7F5] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Catat Momen Sekarang</span>
                </button>
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 space-y-5 before:content-[''] before:absolute before:left-[11px] sm:before:left-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-[#EBD8DC] before:via-[#CFE2DB] before:to-stone-200">
                {sortedMilestones.map((item) => {
                  const moodKey: MilestoneMood = item.mood || 'joy';
                  const meta = MOOD_META[moodKey];
                  const MoodIcon = meta.icon;
                  const yearLabel = item.dateStr
                    ? new Date(item.dateStr + 'T00:00:00').getFullYear()
                    : null;

                  return (
                    <div key={item.id} className="relative group">
                      {/* Simpul Titik Timeline */}
                      <span
                        className={`absolute -left-6 sm:-left-8 top-4 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full ${meta.dotBg} text-white ring-4 ring-white shadow-2xs transition-transform duration-200 group-hover:scale-110`}
                      >
                        <MoodIcon className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>

                      {/* Kartu Node Timeline */}
                      <div
                        className={`rounded-2xl bg-[#FAF8F6] hover:bg-white border ${meta.cardBorder} p-3.5 sm:p-4 transition-all duration-200 hover:shadow-sm`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full ${meta.badgeBg} ${meta.badgeText} px-2.5 py-0.5 text-[10px] font-semibold`}
                            >
                              {meta.shortLabel}
                            </span>
                            <span className="text-[11px] font-medium text-stone-500">
                              {formatShortDate(item.dateStr)}
                            </span>
                            {yearLabel && (
                              <span className="rounded-md bg-stone-200/60 px-1.5 py-0.2 text-[10px] font-semibold text-stone-600">
                                {yearLabel}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditMilestoneModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-200/80 hover:border-[#3B665A] px-2 py-1 text-[11px] font-medium text-stone-600 hover:text-[#3B665A] transition-colors cursor-pointer shrink-0"
                            title="Edit momen ini"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-col sm:flex-row gap-3.5">
                          {/* Thumbnail Foto Interaktif (Klik untuk Perbesar) */}
                          {item.photo ? (
                            <button
                              type="button"
                              onClick={() => setPreviewMilestone(item)}
                              className="group/img relative aspect-[16/10] sm:aspect-square sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-stone-200 shrink-0 cursor-pointer"
                            >
                              <img
                                src={item.photo}
                                alt={item.title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                              />
                              <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs">
                                <ZoomIn className="h-3 w-3" />
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openEditMilestoneModal(item)}
                              className="aspect-[16/9] sm:aspect-square sm:w-24 sm:h-24 rounded-xl border border-dashed border-stone-300/90 bg-white/70 hover:bg-[#F7ECEE]/50 flex flex-col items-center justify-center gap-1 text-stone-400 hover:text-[#B56E79] shrink-0 transition-colors cursor-pointer"
                            >
                              <ImagePlus className="h-4 w-4" />
                              <span className="text-[10px] font-medium">
                                + Foto
                              </span>
                            </button>
                          )}

                          {/* Judul & Narasi Cerita */}
                          <div
                            onClick={() => openEditMilestoneModal(item)}
                            className="flex-1 min-w-0 cursor-pointer space-y-1"
                          >
                            <h3 className="text-sm font-semibold text-stone-800 leading-snug">
                              {item.title}
                            </h3>
                            {item.note ? (
                              <p className="text-xs font-normal text-stone-600 leading-relaxed whitespace-pre-line">
                                {item.note}
                              </p>
                            ) : (
                              <p className="text-xs italic text-stone-400">
                                Ketuk untuk menuliskan cerita di balik momen ini...
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* LIGHTBOX PRATINJAU FOTO & CERITA MOMEN */}
      {previewMilestone && (
        <div
          onClick={() => setPreviewMilestone(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white overflow-hidden shadow-2xl border border-stone-200"
          >
            {previewMilestone.photo && (
              <div className="relative bg-stone-900 max-h-[60vh] flex items-center justify-center overflow-hidden">
                <img
                  src={previewMilestone.photo}
                  alt={previewMilestone.title}
                  className="w-full h-full max-h-[60vh] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setPreviewMilestone(null)}
                  className="absolute top-3 right-3 rounded-full bg-black/50 p-2 text-white hover:bg-black/70 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#B56E79]">
                  {formatShortDate(previewMilestone.dateStr)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewMilestone;
                    setPreviewMilestone(null);
                    openEditMilestoneModal(target);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-200 cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit Momen</span>
                </button>
              </div>
              <h3 className="text-base font-semibold text-stone-800">
                {previewMilestone.title}
              </h3>
              {previewMilestone.note && (
                <p className="text-xs text-stone-600 leading-relaxed">
                  {previewMilestone.note}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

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
              {/* Pilih Nuansa / Fase Pasang Surut */}
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Nuansa Fase Perjalanan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(MOOD_META) as MilestoneMood[]).map(
                    (moodKey) => {
                      const meta = MOOD_META[moodKey];
                      const MoodIcon = meta.icon;
                      const active =
                        (editingMilestone.mood || 'joy') === moodKey;

                      return (
                        <button
                          key={moodKey}
                          type="button"
                          onClick={() =>
                            setEditingMilestone({
                              ...editingMilestone,
                              mood: moodKey,
                            })
                          }
                          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border text-left transition-all cursor-pointer ${
                            active
                              ? `${meta.badgeBg} ${meta.badgeText} border-current shadow-2xs`
                              : 'bg-[#F8F7F4] text-stone-600 border-stone-200/70 hover:bg-stone-100'
                          }`}
                        >
                          <MoodIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{meta.shortLabel}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Unggah / Ganti Foto Momen */}
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Foto Kenangan (Otomatis Sinkron ke Pasangan)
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
                          setEditingMilestone({
                            ...editingMilestone,
                            photo: null,
                          })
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
                    className="w-full rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F6] hover:bg-[#F4F1ED] py-4 flex flex-col items-center justify-center gap-1 text-stone-500 transition-colors cursor-pointer"
                  >
                    <ImagePlus
                      className="h-5 w-5 text-[#B56E79]"
                      strokeWidth={1.7}
                    />
                    <span className="text-xs font-medium text-stone-700">
                      Pilih foto dari galeri
                    </span>
                    <span className="text-[11px] font-normal text-stone-400">
                      Otomatis dikompres & tampil di akun pasangan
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
                  placeholder="Misal: Akad Nikah, Pindah Rumah Pertama, Ujian Berat..."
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
                  Cerita & Pelajaran Berdua
                </label>
                <textarea
                  rows={3}
                  value={editingMilestone.note || ''}
                  onChange={(e) =>
                    setEditingMilestone({
                      ...editingMilestone,
                      note: e.target.value,
                    })
                  }
                  placeholder="Tuliskan cerita suka maupun duka yang membuat kita semakin kuat..."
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