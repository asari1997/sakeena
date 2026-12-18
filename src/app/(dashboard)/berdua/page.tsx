'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import {
  decryptCouplePayload,
  encryptCouplePayload,
} from '@/lib/crypto/coupleCrypto';
import {
  ArrowLeft,
  Camera,
  Heart,
  CalendarHeart,
  Plus,
  Trash,
  Sparkle,
  Check,
  X,
  PencilSimple,
  ImageSquare,
  Cloud,
  ArrowsClockwise,
  Sun,
  Mountains,
  CloudRain,
  Medal,
  MagnifyingGlassPlus,
  ShieldCheck,
  type Icon,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode?: string;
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

interface DateNightItem {
  id: string;
  title: string;
  scheduled_date: string;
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
    icon: Icon;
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
    icon: Medal,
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

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function compressImageFile(
  file: File,
  maxSize = 440,
  quality = 0.65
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

function getCoupleRecordId(familyId: string): string {
  if (familyId.length >= 36) {
    return `00000000-0000-4000-8000-${familyId.slice(-12)}`;
  }
  return `couple-space-${familyId}`;
}

function SwipeableSheet({
  open,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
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
            dragY > 0 ? 'none' : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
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

export default function BerduaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [coupleNames, setCoupleNames] = useState<string>('');
  const [polaroidPhoto, setPolaroidPhoto] = useState<string | null>(null);
  const [polaroidCaption, setPolaroidCaption] = useState<string>('Kita, hari ini');
  const [editingCaption, setEditingCaption] = useState(false);

  const [milestones, setMilestones] = useState<CoupleMilestone[]>(DEFAULT_MILESTONES);
  const [upcomingDateNights, setUpcomingDateNights] = useState<DateNightItem[]>([]);
  const [moodFilter, setMoodFilter] = useState<'all' | MilestoneMood>('all');
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudErrorDetail, setCloudErrorDetail] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');

  const [editingMilestone, setEditingMilestone] = useState<CoupleMilestone | null>(null);
  const [isNewMilestone, setIsNewMilestone] = useState(false);
  const [previewMilestone, setPreviewMilestone] = useState<CoupleMilestone | null>(null);

  const [showDateNightModal, setShowDateNightModal] = useState(false);
  const [dateNightTitle, setDateNightTitle] = useState('Makan Malam Berdua / Ngopi Sore');
  const [dateNightDate, setDateNightDate] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const polaroidInputRef = useRef<HTMLInputElement | null>(null);
  const milestonePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const didInitRef = useRef(false);

  const latestStateRef = useRef<{
    profile: MemberProfile | null;
    photo: string | null;
    caption: string;
    milestones: CoupleMilestone[];
  }>({
    profile: null,
    photo: null,
    caption: 'Kita, hari ini',
    milestones: DEFAULT_MILESTONES,
  });

  latestStateRef.current = {
    profile,
    photo: polaroidPhoto,
    caption: polaroidCaption,
    milestones,
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const getFamilySecret = useCallback((target: MemberProfile) => {
    return target.familyId;
  }, []);

  const refreshDateNights = useCallback(async (fId: string) => {
    if (!fId) return;
    const today = new Date().toISOString().split('T')[0];
    try {
      const localItems = await localDB.family_activities
        .where('family_id')
        .equals(fId)
        .filter(
          (act) =>
            !act.deleted_at &&
            act.title !== COUPLE_SYNC_MARKER &&
            act.scheduled_date >= today &&
            (act.title.toLowerCase().includes('berdua') ||
              act.title.toLowerCase().includes('date') ||
              act.title.toLowerCase().includes('pasangan'))
        )
        .toArray();

      setUpcomingDateNights(
        localItems.map((item) => ({
          id: item.id,
          title: item.title,
          scheduled_date: item.scheduled_date,
        }))
      );

      const { data: remoteDates } = await supabase
        .from('family_activities')
        .select('id, title, scheduled_date')
        .eq('family_id', fId)
        .neq('title', COUPLE_SYNC_MARKER)
        .is('deleted_at', null)
        .gte('scheduled_date', today);

      if (remoteDates && remoteDates.length > 0) {
        const filtered = remoteDates.filter(
          (act) =>
            act.title.toLowerCase().includes('berdua') ||
            act.title.toLowerCase().includes('date') ||
            act.title.toLowerCase().includes('pasangan')
        );
        if (filtered.length > 0) {
          setUpcomingDateNights(filtered);
        }
      }
    } catch {
      // Abaikan saat offline
    }
  }, []);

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
        // Abaikan jika kuota penuh
      }
    },
    []
  );

  const upsertEncryptedRow = useCallback(
    async (
      targetProfile: MemberProfile,
      encryptedPayload: string,
      updatedAtIso: string
    ): Promise<{ ok: boolean; errorMsg?: string }> => {
      const recordId = getCoupleRecordId(targetProfile.familyId);
      const todayIso = new Date().toISOString().split('T')[0];

      const baseRow = {
        id: recordId,
        family_id: targetProfile.familyId,
        title: COUPLE_SYNC_MARKER,
        description: encryptedPayload,
        activity_type: 'schedule',
        scheduled_date: todayIso,
        is_completed: true,
        reward_points: 0,
        updated_at: updatedAtIso,
        deleted_at: null,
      };

      let { error } = await supabase.from('family_activities').upsert({
        ...baseRow,
        assigned_to: targetProfile.memberId || null,
      });

      if (error && error.message.toLowerCase().includes('foreign key')) {
        const retry = await supabase.from('family_activities').upsert({
          ...baseRow,
          assigned_to: null,
        });
        error = retry.error;
      }

      if (error) {
        setCloudErrorDetail(error.message);
        setCloudSynced(false);
        return { ok: false, errorMsg: error.message };
      }

      setCloudErrorDetail(null);
      setCloudSynced(true);
      return { ok: true };
    },
    []
  );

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

        if (error) {
          setCloudErrorDetail(error.message);
          if (!silent) showToast(`Gagal tarik: ${error.message}`);
          return;
        }

        const legacySecrets = [
          targetProfile.inviteCode || '',
          targetProfile.familyName || '',
        ];

        if (data?.description) {
          try {
            const decryptedJson = await decryptCouplePayload(
              data.description,
              targetProfile.familyId,
              legacySecrets
            );
            const remotePayload = JSON.parse(
              decryptedJson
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
              setCloudSynced(true);
              setCloudErrorDetail(null);
            } else if (localPayload) {
              const encryptedLocal = await encryptCouplePayload(
                JSON.stringify(localPayload),
                targetProfile.familyId
              );
              await upsertEncryptedRow(
                targetProfile,
                encryptedLocal,
                localPayload.updatedAt
              );
            }
            if (!silent) showToast('Terenkripsi & sinkron');
          } catch {
            const localRaw = localStorage.getItem(
              `sakeena_berdua_${targetProfile.familyId}`
            );
            const current = latestStateRef.current;
            const fallbackPayload: CoupleSpacePayload = localRaw
              ? JSON.parse(localRaw)
              : {
                  photo: current.photo,
                  caption: current.caption,
                  milestones: current.milestones,
                  updatedAt: new Date().toISOString(),
                };
            const reEncrypted = await encryptCouplePayload(
              JSON.stringify(fallbackPayload),
              targetProfile.familyId
            );
            await upsertEncryptedRow(
              targetProfile,
              reEncrypted,
              new Date().toISOString()
            );
            if (!silent) showToast('Kunci diperbarui & sinkron');
          }
        } else {
          const localRaw = localStorage.getItem(
            `sakeena_berdua_${targetProfile.familyId}`
          );
          const current = latestStateRef.current;
          const initialPayload: CoupleSpacePayload = localRaw
            ? JSON.parse(localRaw)
            : {
                photo: current.photo,
                caption: current.caption,
                milestones: current.milestones,
                updatedAt: new Date().toISOString(),
              };

          const encryptedLocal = await encryptCouplePayload(
            JSON.stringify(initialPayload),
            targetProfile.familyId
          );

          const res = await upsertEncryptedRow(
            targetProfile,
            encryptedLocal,
            initialPayload.updatedAt || new Date().toISOString()
          );

          if (!res.ok) {
            if (!silent) showToast(`Gagal simpan: ${res.errorMsg}`);
            return;
          }
          if (!silent) showToast('Tersimpan & terenkripsi');
        }
      } catch {
        if (!silent) showToast('Gagal terhubung ke cloud');
      } finally {
        if (!silent) setIsSyncingCloud(false);
      }
    },
    [applyPayloadToState, showToast, upsertEncryptedRow]
  );

  const persistCoupleState = useCallback(
    async (next: {
      photo?: string | null;
      caption?: string;
      milestones?: CoupleMilestone[];
    }): Promise<{ ok: boolean; errorMsg?: string }> => {
      const current = latestStateRef.current;
      const targetProfile = current.profile;
      if (!targetProfile) {
        return { ok: false, errorMsg: 'Profil belum dimuat' };
      }

      const nowIso = new Date().toISOString();
      const payload: CoupleSpacePayload = {
        photo: next.photo !== undefined ? next.photo : current.photo,
        caption: next.caption !== undefined ? next.caption : current.caption,
        milestones:
          next.milestones !== undefined ? next.milestones : current.milestones,
        updatedAt: nowIso,
      };

      setLastUpdatedAt(nowIso);
      const plainJson = JSON.stringify(payload);

      try {
        localStorage.setItem(
          `sakeena_berdua_${targetProfile.familyId}`,
          plainJson
        );
      } catch {
        showToast('Memori lokal penuh, kurangi ukuran foto');
      }

      const recordId = getCoupleRecordId(targetProfile.familyId);
      const secret = getFamilySecret(targetProfile);
      const encryptedPayload = await encryptCouplePayload(
        plainJson,
        targetProfile.familyId,
        secret
      );

      setIsSyncingCloud(true);
      try {
        const res = await upsertEncryptedRow(
          targetProfile,
          encryptedPayload,
          nowIso
        );

        if (res.ok) {
          await localDB.family_activities.put({
            id: recordId,
            family_id: targetProfile.familyId,
            assigned_to: targetProfile.memberId,
            title: COUPLE_SYNC_MARKER,
            description: encryptedPayload,
            activity_type: 'schedule',
            scheduled_date: new Date().toISOString().split('T')[0],
            is_completed: true,
            reward_points: 0,
            updated_at: nowIso,
            deleted_at: null,
            sync_status: 'synced',
          });
        }

        return res;
      } catch (err) {
        setCloudSynced(false);
        return {
          ok: false,
          errorMsg: err instanceof Error ? err.message : 'Koneksi terputus',
        };
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [getFamilySecret, showToast, upsertEncryptedRow]
  );

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    latestStateRef.current.profile = parsed;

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
    refreshDateNights(parsed.familyId);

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

    pullCoupleFromCloud(parsed, true);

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
        async (payload) => {
          const row = payload.new as {
            title?: string;
            description?: string;
          } | null;
          if (row?.title === COUPLE_SYNC_MARKER && row.description) {
            try {
              const secret = getFamilySecret(parsed);
              const plain = await decryptCouplePayload(
                row.description,
                parsed.familyId,
                [secret]
              );
              const incoming = JSON.parse(plain) as CoupleSpacePayload;
              applyPayloadToState(parsed.familyId, incoming);
              setCloudSynced(true);
            } catch {
              // Abaikan
            }
          } else {
            refreshDateNights(parsed.familyId);
          }
        }
      )
      .subscribe();

    const d = new Date();
    const daysToSaturday = (6 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + daysToSaturday);
    setDateNightDate(d.toISOString().split('T')[0]);

    return () => {
      didInitRef.current = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  const handlePolaroidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 460, 0.68);
      setPolaroidPhoto(compressed);
      const res = await persistCoupleState({ photo: compressed });
      showToast(res.ok ? 'Foto utama tersimpan' : `Lokal saja (${res.errorMsg})`);
    } catch {
      showToast('Gagal memproses foto');
    }
  };

  const handleSaveCaption = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditingCaption(false);
    const res = await persistCoupleState({
      caption: polaroidCaption.trim() || 'Kita, hari ini',
    });
    showToast(res.ok ? 'Caption diperbarui' : `Lokal saja (${res.errorMsg})`);
  };

  const openNewMilestoneModal = () => {
    triggerHaptic(8);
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

  const openEditMilestoneModal = (item: CoupleMilestone) => {
    triggerHaptic(6);
    setIsNewMilestone(false);
    setEditingMilestone({ mood: 'joy', ...item });
  };

  const handleMilestonePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editingMilestone) return;
    try {
      const compressed = await compressImageFile(file, 400, 0.62);
      setEditingMilestone({ ...editingMilestone, photo: compressed });
    } catch {
      showToast('Gagal memuat foto');
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone || !editingMilestone.title.trim()) return;

    triggerHaptic(12);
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
    const res = await persistCoupleState({ milestones: updated });
    showToast(res.ok ? 'Momen tersimpan' : `Lokal saja (${res.errorMsg})`);
  };

  const handleDeleteMilestone = async (id: string) => {
    triggerHaptic(12);
    const updated = milestones.filter((m) => m.id !== id);
    setMilestones(updated);
    setEditingMilestone(null);
    const res = await persistCoupleState({ milestones: updated });
    showToast(res.ok ? 'Momen dihapus' : `Lokal saja (${res.errorMsg})`);
  };

  const handleScheduleDateNight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !dateNightTitle.trim()) return;

    triggerHaptic(12);
    const newActivity = {
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: profile.memberId,
      title: `Waktu Berdua: ${dateNightTitle.trim()}`,
      activity_type: 'schedule' as const,
      scheduled_date: dateNightDate || todayStr,
      is_completed: false,
      reward_points: 0,
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };

    await localDB.family_activities.add({
      ...newActivity,
      sync_status: 'pending',
    });

    const { error } = await supabase
      .from('family_activities')
      .upsert(newActivity);

    if (!error) {
      await localDB.family_activities.update(newActivity.id, {
        sync_status: 'synced',
      });
      showToast('Jadwal berdua tersimpan');
    } else {
      syncEngine.syncAll(profile.familyId);
      showToast(`Tersimpan lokal (${error.message})`);
    }

    await refreshDateNights(profile.familyId);
    setShowDateNightModal(false);
  };

  const formatShortDate = (dateStr: string) => {
    if (!dateStr) return 'Atur tanggal';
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

  const journeyDurationLabel = useMemo(() => {
    const formatSpan = (startMs: number, suffix: string) => {
      const diffDays = Math.max(
        1,
        Math.floor((Date.now() - startMs) / (1000 * 60 * 60 * 24))
      );
      const years = Math.floor(diffDays / 365);
      const months = Math.floor((diffDays % 365) / 30);

      if (years > 0) {
        return `${years} thn${months > 0 ? ` ${months} bln` : ''} ${suffix}`;
      }
      if (months > 0) {
        return `${months} bln ${suffix}`;
      }
      return `${diffDays} hari ${suffix}`;
    };

    const weddingMilestone = milestones.find(
      (m) =>
        Boolean(m.dateStr) &&
        (m.id === 'm-2' || /nikah|akad|wedding/i.test(m.title))
    );

    if (weddingMilestone?.dateStr) {
      const weddingTime = new Date(
        weddingMilestone.dateStr + 'T00:00:00'
      ).getTime();
      if (!Number.isNaN(weddingTime) && weddingTime <= Date.now()) {
        return formatSpan(weddingTime, 'pernikahan');
      }
    }

    const dated = milestones
      .filter((m) => Boolean(m.dateStr))
      .map((m) => new Date(m.dateStr + 'T00:00:00').getTime())
      .filter((t) => !Number.isNaN(t));

    if (dated.length === 0) return null;
    return formatSpan(Math.min(...dated), 'bersama');
  }, [milestones]);

  if (!profile) return null;

  if (profile.role === 'kid') {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-3">
        <p className="text-sm font-medium text-stone-700">
          Ruang ini khusus Ayah & Ibu.
        </p>
        <Link
          href="/beranda"
          className="inline-block rounded-full bg-[#3B665A] px-5 py-2.5 text-xs font-bold text-white"
        >
          Kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 md:space-y-6 pb-8 antialiased">
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {cloudErrorDetail && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
          <span className="truncate">Cloud tertunda: {cloudErrorDetail}</span>
          <button
            type="button"
            onClick={() => pullCoupleFromCloud(profile, false)}
            className="shrink-0 rounded-full bg-amber-800 px-3 py-1 text-white font-semibold cursor-pointer"
          >
            Ulang
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-colors active:scale-95"
          >
            <ArrowLeft size={14} weight="bold" />
            <span>Beranda</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              pullCoupleFromCloud(profile, false);
            }}
            disabled={isSyncingCloud}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A]/40 px-3.5 py-2 text-xs font-semibold text-[#3B665A] transition-colors cursor-pointer disabled:opacity-60 active:scale-95"
          >
            {isSyncingCloud ? (
              <ArrowsClockwise size={14} weight="bold" className="animate-spin" />
            ) : cloudSynced ? (
              <ShieldCheck size={15} weight="fill" className="text-emerald-600" />
            ) : (
              <Cloud size={15} weight="duotone" />
            )}
            <span>
              {isSyncingCloud
                ? 'Sinkron...'
                : cloudSynced
                ? 'Terenkripsi'
                : 'Sinkron'}
            </span>
          </button>
        </div>

        <div className="text-center lg:text-right space-y-1">
          <div className="inline-flex flex-wrap items-center justify-center lg:justify-end gap-2">
            <h1 className="text-2xl font-bold text-[#5E494C] tracking-tight">
              Berdua
            </h1>
            {coupleNames && (
              <span className="rounded-full bg-[#F7ECEE] border border-[#EBD8DC] px-3 py-0.5 text-xs font-semibold text-[#6B4D52]">
                {coupleNames}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500">
            {journeyDurationLabel
              ? `${journeyDurationLabel} • Enkripsi privat`
              : 'Ruang hangat untuk Ayah & Ibu'}
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-1">
        {/* Polaroid Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 flex justify-center">
          <div className="w-full max-w-[320px] lg:max-w-none rounded-[28px] lg:bg-white lg:border lg:border-stone-200/70 lg:p-6 flex flex-col items-center">
            <div className="relative w-full max-w-[300px] rounded-2xl bg-white p-3.5 pb-5 shadow-[0_14px_34px_-12px_rgba(60,50,50,0.14)] border border-stone-200/70 transition-transform duration-300 lg:-rotate-1 lg:hover:rotate-0">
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
                className="group relative aspect-square w-full overflow-hidden rounded-xl bg-[#EFECE6] flex flex-col items-center justify-center gap-2 text-stone-500 hover:bg-[#E7E3DB] transition-colors cursor-pointer active:scale-[0.98]"
              >
                {polaroidPhoto ? (
                  <>
                    <img
                      src={polaroidPhoto}
                      alt={polaroidCaption}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/50 backdrop-blur-xs px-2.5 py-1 text-[10px] font-semibold text-white">
                      Ganti
                    </span>
                  </>
                ) : (
                  <>
                    <Camera size={26} weight="duotone" className="text-stone-400" />
                    <span className="text-xs font-medium text-stone-500">
                      Pilih foto
                    </span>
                  </>
                )}
              </button>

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
                      className="w-full rounded-xl border border-stone-200 bg-[#F6F5F1] px-2.5 py-1 text-center text-sm font-semibold text-stone-800 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#3B665A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                    >
                      OK
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingCaption(true)}
                    className="text-sm font-bold text-stone-800 hover:text-[#3B665A] transition-colors cursor-pointer"
                  >
                    {polaroidCaption}
                  </button>
                )}
              </div>
            </div>

            {lastUpdatedAt && (
              <p className="mt-4 text-center text-[11px] text-stone-400">
                Update:{' '}
                {new Date(lastUpdatedAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
        </div>

        {/* Date Night + Timeline */}
        <div className="lg:col-span-7 space-y-5">
          {/* Date Night Banner */}
          <div className="relative rounded-[26px] bg-[#F7ECEE] border border-[#EBD8DC] p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#5E4448]">
                  {nextDateNight ? 'Waktu Berdua Terjadwal' : 'Rencanakan Date Night'}
                </p>
                <p className="mt-0.5 text-xs text-[#7A5D62]">
                  {nextDateNight
                    ? `${nextDateNight.title} • ${formatShortDate(
                        nextDateNight.scheduled_date
                      )}`
                    : 'Luangkan waktu sejenak akhir pekan ini.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setShowDateNightModal(true);
                }}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF9FA] border border-[#E2C9CE] px-4 py-2 text-xs font-bold text-[#5E4448] transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <CalendarHeart size={15} weight="duotone" className="text-[#B56E79]" />
                <span>{nextDateNight ? 'Tambah' : 'Jadwalkan'}</span>
              </button>
            </div>
          </div>

          {/* Lini Masa */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/70 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Mountains size={18} weight="duotone" className="text-[#B56E79]" />
                <span>Lini Masa</span>
              </h2>

              <button
                type="button"
                onClick={openNewMilestoneModal}
                className="inline-flex items-center gap-1 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-3.5 py-2 text-xs font-bold text-white transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Plus size={14} weight="bold" />
                <span>Tambah</span>
              </button>
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setMoodFilter('all')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  moodFilter === 'all'
                    ? 'bg-[#5E494C] text-white'
                    : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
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
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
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

            {sortedMilestones.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F5F1] p-8 text-center space-y-2">
                <p className="text-xs text-stone-500">Belum ada momen di fase ini.</p>
                <button
                  type="button"
                  onClick={openNewMilestoneModal}
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 px-3.5 py-1.5 text-xs font-semibold text-[#3B665A] cursor-pointer"
                >
                  <Plus size={13} weight="bold" />
                  <span>Catat Momen</span>
                </button>
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-[11px] sm:before:left-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-[#EBD8DC] before:via-[#CFE2DB] before:to-stone-200">
                {sortedMilestones.map((item) => {
                  const moodKey: MilestoneMood = item.mood || 'joy';
                  const meta = MOOD_META[moodKey];
                  const MoodIcon = meta.icon;
                  const yearLabel = item.dateStr
                    ? new Date(item.dateStr + 'T00:00:00').getFullYear()
                    : null;

                  return (
                    <div key={item.id} className="relative group">
                      <span
                        className={`absolute -left-6 sm:-left-8 top-4 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full ${meta.dotBg} text-white ring-4 ring-white shadow-2xs`}
                      >
                        <MoodIcon size={13} weight="fill" />
                      </span>

                      <div
                        className={`rounded-2xl bg-[#FAF9F6] hover:bg-white border ${meta.cardBorder} p-3.5 transition-all`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full ${meta.badgeBg} ${meta.badgeText} px-2.5 py-0.5 text-[10px] font-bold`}
                            >
                              {meta.shortLabel}
                            </span>
                            <span className="text-[11px] font-medium text-stone-500">
                              {formatShortDate(item.dateStr)}
                            </span>
                            {yearLabel && (
                              <span className="rounded-md bg-stone-200/60 px-1.5 text-[10px] font-bold text-stone-600">
                                {yearLabel}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditMilestoneModal(item)}
                            className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200/80 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:text-[#3B665A] cursor-pointer active:scale-95"
                          >
                            <PencilSimple size={12} weight="bold" />
                            <span>Edit</span>
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-col sm:flex-row gap-3">
                          {item.photo ? (
                            <button
                              type="button"
                              onClick={() => setPreviewMilestone(item)}
                              className="relative aspect-[16/10] sm:aspect-square sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-stone-200 shrink-0 cursor-pointer"
                            >
                              <img
                                src={item.photo}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white">
                                <MagnifyingGlassPlus size={12} weight="bold" />
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openEditMilestoneModal(item)}
                              className="aspect-[16/9] sm:aspect-square sm:w-20 sm:h-20 rounded-xl border border-dashed border-stone-300 bg-white/70 hover:bg-[#F7ECEE]/50 flex flex-col items-center justify-center gap-1 text-stone-400 hover:text-[#B56E79] shrink-0 cursor-pointer"
                            >
                              <ImageSquare size={18} weight="duotone" />
                              <span className="text-[10px] font-semibold">
                                + Foto
                              </span>
                            </button>
                          )}

                          <div
                            onClick={() => openEditMilestoneModal(item)}
                            className="flex-1 min-w-0 cursor-pointer space-y-1"
                          >
                            <h3 className="text-sm font-bold text-stone-800 leading-snug">
                              {item.title}
                            </h3>
                            {item.note && (
                              <p className="text-xs text-stone-600 leading-relaxed whitespace-pre-line">
                                {item.note}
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

      {/* BOTTOM SHEET: PREVIEW FOTO */}
      <SwipeableSheet
        open={Boolean(previewMilestone)}
        onClose={() => setPreviewMilestone(null)}
        maxWidthClass="max-w-lg"
      >
        {previewMilestone && (
          <div className="space-y-3.5">
            {previewMilestone.photo && (
              <div className="relative rounded-2xl bg-stone-900 max-h-[55dvh] flex items-center justify-center overflow-hidden">
                <img
                  src={previewMilestone.photo}
                  alt={previewMilestone.title}
                  className="w-full h-full max-h-[55dvh] object-contain"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#B56E79]">
                  {formatShortDate(previewMilestone.dateStr)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewMilestone;
                    setPreviewMilestone(null);
                    openEditMilestoneModal(target);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F1] px-3 py-1 text-xs font-semibold text-stone-700 cursor-pointer"
                >
                  <PencilSimple size={12} weight="bold" />
                  <span>Edit</span>
                </button>
              </div>
              <h3 className="text-base font-bold text-stone-900">
                {previewMilestone.title}
              </h3>
              {previewMilestone.note && (
                <p className="text-xs text-stone-600 leading-relaxed">
                  {previewMilestone.note}
                </p>
              )}
            </div>
          </div>
        )}
      </SwipeableSheet>

      {/* BOTTOM SHEET: EDIT / TAMBAH MOMEN */}
      <SwipeableSheet
        open={Boolean(editingMilestone)}
        onClose={() => setEditingMilestone(null)}
      >
        {editingMilestone && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">
                {isNewMilestone ? 'Tambah Momen' : 'Edit Momen'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMilestone(null)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveMilestone} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(MOOD_META) as MilestoneMood[]).map((moodKey) => {
                  const meta = MOOD_META[moodKey];
                  const MoodIcon = meta.icon;
                  const active = (editingMilestone.mood || 'joy') === moodKey;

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
                      className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? `${meta.badgeBg} ${meta.badgeText} border-current`
                          : 'bg-[#F6F5F1] text-stone-600 border-transparent'
                      }`}
                    >
                      <MoodIcon size={15} weight={active ? 'fill' : 'regular'} />
                      <span className="truncate">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <input
                ref={milestonePhotoInputRef}
                type="file"
                accept="image/*"
                onChange={handleMilestonePhotoUpload}
                className="hidden"
              />

              {editingMilestone.photo ? (
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-stone-100">
                  <img
                    src={editingMilestone.photo}
                    alt={editingMilestone.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => milestonePhotoInputRef.current?.click()}
                      className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-stone-800 shadow-xs cursor-pointer"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingMilestone({ ...editingMilestone, photo: null })
                      }
                      className="rounded-full bg-white/90 p-1.5 text-rose-600 shadow-xs cursor-pointer"
                    >
                      <Trash size={14} weight="bold" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => milestonePhotoInputRef.current?.click()}
                  className="w-full rounded-2xl border border-dashed border-stone-300 bg-[#F6F5F1] py-4 flex flex-col items-center justify-center gap-1 text-stone-500 cursor-pointer"
                >
                  <ImageSquare size={22} weight="duotone" className="text-[#B56E79]" />
                  <span className="text-xs font-semibold text-stone-700">
                    Unggah foto kenangan
                  </span>
                </button>
              )}

              <input
                type="text"
                required
                placeholder="Judul momen..."
                value={editingMilestone.title}
                onChange={(e) =>
                  setEditingMilestone({
                    ...editingMilestone,
                    title: e.target.value,
                  })
                }
                className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:outline-none"
              />

              <input
                type="date"
                value={editingMilestone.dateStr}
                onChange={(e) =>
                  setEditingMilestone({
                    ...editingMilestone,
                    dateStr: e.target.value,
                  })
                }
                className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:outline-none"
              />

              <textarea
                rows={3}
                value={editingMilestone.note || ''}
                onChange={(e) =>
                  setEditingMilestone({
                    ...editingMilestone,
                    note: e.target.value,
                  })
                }
                placeholder="Cerita singkat..."
                className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 py-3 text-xs text-stone-800 focus:bg-white focus:outline-none leading-relaxed"
              />

              <div className="flex items-center justify-between pt-1">
                {!isNewMilestone ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(editingMilestone.id)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash size={14} weight="bold" />
                    <span>Hapus</span>
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="submit"
                  className="rounded-full bg-[#3B665A] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#31554B] cursor-pointer active:scale-95"
                >
                  Simpan
                </button>
              </div>
            </form>
          </>
        )}
      </SwipeableSheet>

      {/* BOTTOM SHEET: JADWALKAN DATE NIGHT */}
      <SwipeableSheet
        open={showDateNightModal}
        onClose={() => setShowDateNightModal(false)}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <Sparkle size={18} weight="fill" className="text-[#B56E79]" />
            <h3 className="text-base font-bold text-stone-900">
              Jadwalkan Waktu Berdua
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowDateNightModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleScheduleDateNight} className="mt-4 space-y-3.5">
          <input
            type="text"
            required
            value={dateNightTitle}
            onChange={(e) => setDateNightTitle(e.target.value)}
            placeholder="Ngopi berdua, makan malam..."
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:outline-none"
          />

          <input
            type="date"
            required
            value={dateNightDate}
            onChange={(e) => setDateNightDate(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-full bg-[#3B665A] text-sm font-bold text-white hover:bg-[#31554B] cursor-pointer active:scale-[0.98]"
          >
            Simpan Jadwal
          </button>
        </form>
      </SwipeableSheet>
    </div>
  );
}