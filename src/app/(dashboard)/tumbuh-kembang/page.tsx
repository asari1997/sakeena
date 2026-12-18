'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { syncEngine } from '@/lib/db/syncEngine';
import { GrowthChart } from '@/components/tumbuh-kembang/GrowthChart';
import {
  localDB,
  LocalChild,
  LocalChildImmunization,
  LocalChildMilestone,
  LocalGrowthRecord,
} from '@/lib/db/dexie';
import {
  GROWTH_MILESTONES_SEED,
  MILESTONE_AGE_GROUPS,
  MILESTONE_DOMAIN_LABELS,
} from '@/config/growthMilestones';
import { IDAI_IMMUNIZATION_SEED } from '@/config/idaiImmunizations';
import { calculateChildAge } from '@/lib/growth/ageHelper';
import {
  ArrowLeft,
  Baby,
  ChartLineUp,
  Check,
  CheckCircle,
  Circle,
  PencilSimple,
  Plus,
  Ruler,
  Scales,
  Sparkle,
  SpinnerGap,
  Syringe,
  Trash,
  X,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

type ActiveTab = 'pengukuran' | 'milestone' | 'imunisasi';

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

export default function TumbuhKembangPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('pengukuran');
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<number>(3);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Modal Profil Anak
  const [showChildModal, setShowChildModal] = useState(false);
  const [editingChild, setEditingChild] = useState<LocalChild | null>(null);
  const [childFullName, setChildFullName] = useState('');
  const [childNickname, setChildNickname] = useState('');
  const [childGender, setChildGender] = useState<'L' | 'P'>('L');
  const [childBirthDate, setChildBirthDate] = useState('');
  const [childBirthWeight, setChildBirthWeight] = useState('');
  const [childBirthHeight, setChildBirthHeight] = useState('');
  const [childAllergy, setChildAllergy] = useState('');

  // Modal Tambah / Edit Pengukuran
  const [showGrowthModal, setShowGrowthModal] = useState(false);
  const [measuredDate, setMeasuredDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [editingGrowth, setEditingGrowth] = useState<LocalGrowthRecord | null>(null);
  const [swipedGrowthId, setSwipedGrowthId] = useState<string | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [headCm, setHeadCm] = useState('');
  const [position, setPosition] = useState<'berbaring' | 'berdiri'>('berbaring');
  const [growthNotes, setGrowthNotes] = useState('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const runCloudSync = useCallback(
    async (familyId: string, successMsg?: string) => {
      setIsSyncing(true);
      try {
        await syncEngine.syncAll(familyId);
        if (successMsg) showToast(successMsg);
      } catch (err) {
        console.error('[TumbuhKembang] Gagal sinkron ke Supabase:', err);
        showToast('Tersimpan lokal, gagal sinkron ke cloud');
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    setProfile(JSON.parse(raw));
  }, []);

  // Dorong otomatis data lama yang masih 'pending' di Dexie saat halaman dibuka
  useEffect(() => {
    if (!profile?.familyId) return;
    runCloudSync(profile.familyId);
  }, [profile?.familyId, runCloudSync]);

  const childrenList = useLiveQuery(
    async () => {
      if (!profile) return [];
      const rows = await localDB.children
        .where('family_id')
        .equals(profile.familyId)
        .filter((c) => !c.deleted_at)
        .toArray();
      return rows.sort((a, b) => a.birth_date.localeCompare(b.birth_date));
    },
    [profile?.familyId],
    []
  );

  useEffect(() => {
    if (childrenList.length > 0 && !selectedChildId) {
      setSelectedChildId(childrenList[0].id);
    } else if (
      childrenList.length > 0 &&
      !childrenList.some((c) => c.id === selectedChildId)
    ) {
      setSelectedChildId(childrenList[0].id);
    }
  }, [childrenList, selectedChildId]);

  const activeChild = useMemo(
    () => childrenList.find((c) => c.id === selectedChildId) || null,
    [childrenList, selectedChildId]
  );

  const childAge = useMemo(
    () => (activeChild ? calculateChildAge(activeChild.birth_date) : null),
    [activeChild]
  );

  useEffect(() => {
    if (!childAge) return;
    const match =
      MILESTONE_AGE_GROUPS.find((g) => g >= childAge.totalMonths) ||
      MILESTONE_AGE_GROUPS[MILESTONE_AGE_GROUPS.length - 1];
    setSelectedAgeGroup(match);
  }, [activeChild?.id, childAge]);

  const growthRecords = useLiveQuery(
    async () => {
      if (!activeChild) return [];
      const rows = await localDB.growth_records
        .where('child_id')
        .equals(activeChild.id)
        .filter((r) => !r.deleted_at)
        .toArray();
      return rows.sort((a, b) =>
        b.measured_date.localeCompare(a.measured_date)
      );
    },
    [activeChild?.id],
    []
  );

  const milestonesData = useLiveQuery(
    async () => {
      if (!activeChild) return [];
      return localDB.child_milestones
        .where('child_id')
        .equals(activeChild.id)
        .filter((m) => !m.deleted_at)
        .toArray();
    },
    [activeChild?.id],
    []
  );

  const immunizationsData = useLiveQuery(
    async () => {
      if (!activeChild) return [];
      return localDB.child_immunizations
        .where('child_id')
        .equals(activeChild.id)
        .filter((i) => !i.deleted_at)
        .toArray();
    },
    [activeChild?.id],
    []
  );

  const latestGrowth = growthRecords[0] || null;

  const milestonesForGroup = useMemo(
    () =>
      GROWTH_MILESTONES_SEED.filter(
        (m) => m.ageGroupMonths === selectedAgeGroup
      ),
    [selectedAgeGroup]
  );

  const achievedCountForGroup = useMemo(() => {
    const doneSet = new Set(
      milestonesData.filter((m) => m.is_achieved).map((m) => m.milestone_key)
    );
    return milestonesForGroup.filter((m) => doneSet.has(m.key)).length;
  }, [milestonesData, milestonesForGroup]);

  const completedImmunizationsCount = useMemo(
    () => immunizationsData.filter((i) => i.status === 'sudah').length,
    [immunizationsData]
  );

  // =========================================================
  // HANDLERS PROFIL ANAK
  // =========================================================
  const openCreateChildModal = () => {
    triggerHaptic(8);
    setEditingChild(null);
    setChildFullName('');
    setChildNickname('');
    setChildGender('L');
    setChildBirthDate('');
    setChildBirthWeight('');
    setChildBirthHeight('');
    setChildAllergy('');
    setShowChildModal(true);
  };

  const openEditChildModal = (child: LocalChild) => {
    triggerHaptic(8);
    setEditingChild(child);
    setChildFullName(child.full_name);
    setChildNickname(child.nickname || '');
    setChildGender(child.gender);
    setChildBirthDate(child.birth_date);
    setChildBirthWeight(
      child.birth_weight_kg ? String(child.birth_weight_kg) : ''
    );
    setChildBirthHeight(
      child.birth_height_cm ? String(child.birth_height_cm) : ''
    );
    setChildAllergy(child.allergy_notes || '');
    setShowChildModal(true);
  };

  const handleSaveChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !childFullName.trim() || !childBirthDate) return;
    triggerHaptic(14);

    const now = new Date().toISOString();
    let msg = '';

    if (editingChild) {
      await localDB.children.update(editingChild.id, {
        full_name: childFullName.trim(),
        nickname: childNickname.trim() || null,
        gender: childGender,
        birth_date: childBirthDate,
        birth_weight_kg: childBirthWeight ? Number(childBirthWeight) : null,
        birth_height_cm: childBirthHeight ? Number(childBirthHeight) : null,
        allergy_notes: childAllergy.trim() || null,
        updated_at: now,
        sync_status: 'pending',
      });
      msg = `Profil ${childFullName.trim()} diperbarui`;
    } else {
      const newId = uuidv4();
      await localDB.children.add({
        id: newId,
        family_id: profile.familyId,
        full_name: childFullName.trim(),
        nickname: childNickname.trim() || null,
        gender: childGender,
        birth_date: childBirthDate,
        birth_weight_kg: childBirthWeight ? Number(childBirthWeight) : null,
        birth_height_cm: childBirthHeight ? Number(childBirthHeight) : null,
        allergy_notes: childAllergy.trim() || null,
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      });
      setSelectedChildId(newId);
      msg = `Profil ${childFullName.trim()} ditambahkan`;
    }

    setShowChildModal(false);
    await runCloudSync(profile.familyId, msg);
  };

  // =========================================================
  // HANDLERS PENGUKURAN
  // =========================================================
  const openCreateGrowthModal = () => {
    triggerHaptic(8);
    setEditingGrowth(null);
    setMeasuredDate(new Date().toISOString().split('T')[0]);
    setWeightKg('');
    setHeightCm('');
    setHeadCm('');
    setPosition('berbaring');
    setGrowthNotes('');
    setSwipedGrowthId(null);
    setShowGrowthModal(true);
  };

  const openEditGrowthModal = (rec: LocalGrowthRecord) => {
    triggerHaptic(6);
    setEditingGrowth(rec);
    setMeasuredDate(rec.measured_date);
    setWeightKg(rec.weight_kg != null ? String(rec.weight_kg) : '');
    setHeightCm(rec.height_cm != null ? String(rec.height_cm) : '');
    setHeadCm(
      rec.head_circumference_cm != null
        ? String(rec.head_circumference_cm)
        : ''
    );
    setPosition(rec.measurement_position || 'berbaring');
    setGrowthNotes(rec.notes || '');
    setSwipedGrowthId(null);
    setShowGrowthModal(true);
  };

  const handleSaveGrowth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activeChild) return;
    triggerHaptic(14);

    const now = new Date().toISOString();
    const payload = {
      measured_date: measuredDate,
      weight_kg: weightKg ? Number(weightKg) : null,
      height_cm: heightCm ? Number(heightCm) : null,
      head_circumference_cm: headCm ? Number(headCm) : null,
      measurement_position: position,
      notes: growthNotes.trim() || null,
      updated_at: now,
      sync_status: 'pending' as const,
    };

    const msg = editingGrowth
      ? 'Catatan pengukuran diperbarui'
      : 'Catatan pengukuran disimpan';

    if (editingGrowth) {
      await localDB.growth_records.update(editingGrowth.id, payload);
    } else {
      await localDB.growth_records.add({
        id: uuidv4(),
        family_id: profile.familyId,
        child_id: activeChild.id,
        ...payload,
        deleted_at: null,
      });
    }

    setShowGrowthModal(false);
    setEditingGrowth(null);
    setWeightKg('');
    setHeightCm('');
    setHeadCm('');
    setGrowthNotes('');

    await runCloudSync(profile.familyId, msg);
  };

  const handleDeleteGrowth = async (id: string) => {
    triggerHaptic(12);
    await localDB.growth_records.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    if (profile) {
      await runCloudSync(profile.familyId, 'Catatan pengukuran dihapus');
    } else {
      showToast('Catatan pengukuran dihapus');
    }
  };

  // =========================================================
  // HANDLERS MILESTONE
  // =========================================================
  const handleToggleMilestone = async (
    milestoneKey: string,
    ageGroupMonths: number
  ) => {
    if (!profile || !activeChild) return;
    triggerHaptic(12);
    const existing = milestonesData.find(
      (m) => m.milestone_key === milestoneKey
    );
    const now = new Date().toISOString();

    if (existing) {
      const nextVal = !existing.is_achieved;
      await localDB.child_milestones.update(existing.id, {
        is_achieved: nextVal,
        achieved_date: nextVal ? now.split('T')[0] : null,
        updated_at: now,
        sync_status: 'pending',
      });
    } else {
      const row: LocalChildMilestone = {
        id: uuidv4(),
        family_id: profile.familyId,
        child_id: activeChild.id,
        milestone_key: milestoneKey,
        age_group_months: ageGroupMonths,
        is_achieved: true,
        achieved_date: now.split('T')[0],
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      };
      await localDB.child_milestones.add(row);
    }

    await runCloudSync(profile.familyId);
  };

  // =========================================================
  // HANDLERS IMUNISASI
  // =========================================================
  const handleToggleImmunization = async (vaccineKey: string) => {
    if (!profile || !activeChild) return;
    triggerHaptic(12);
    const existing = immunizationsData.find((i) => i.vaccine_key === vaccineKey);
    const now = new Date().toISOString();

    if (existing) {
      const nextStatus = existing.status === 'sudah' ? 'belum' : 'sudah';
      await localDB.child_immunizations.update(existing.id, {
        status: nextStatus,
        given_date: nextStatus === 'sudah' ? now.split('T')[0] : null,
        updated_at: now,
        sync_status: 'pending',
      });
    } else {
      const row: LocalChildImmunization = {
        id: uuidv4(),
        family_id: profile.familyId,
        child_id: activeChild.id,
        vaccine_key: vaccineKey,
        status: 'sudah',
        given_date: now.split('T')[0],
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      };
      await localDB.child_immunizations.add(row);
    }

    await runCloudSync(profile.familyId);
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-5 lg:space-y-6 pb-28 md:pb-16 antialiased">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 mb-1">
              <Link
                href="/beranda"
                className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white transition-colors"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Kembali ke Beranda</span>
              </Link>
              {isSyncing && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-white/90">
                  <SpinnerGap size={12} weight="bold" className="animate-spin" />
                  <span>Menyinkronkan...</span>
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Pantau Tumbuh Kembang Anak
            </h1>
            <p className="text-xs sm:text-sm text-white/85">
              Catat BB/TB/LK, milestone perkembangan, dan jadwal imunisasi IDAI
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateChildModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2.5 text-xs font-bold shadow-2xs transition-all cursor-pointer self-start sm:self-auto active:scale-95"
          >
            <Plus size={15} weight="bold" />
            <span>Tambah Profil Anak</span>
          </button>
        </div>

        {/* Switcher Anak */}
        {childrenList.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/15">
            {childrenList.map((child) => {
              const active = child.id === selectedChildId;
              const age = calculateChildAge(child.birth_date);
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setSelectedChildId(child.id);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#2F5249] shadow-sm'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  <Baby size={16} weight="duotone" />
                  <span>{child.nickname || child.full_name}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full tabular-nums ${
                      active
                        ? 'bg-[#EBF3EF] text-[#2F5249]'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {age.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* EMPTY STATE */}
      {childrenList.length === 0 ? (
        <section className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-3">
          <Baby size={42} weight="duotone" className="text-stone-300 mx-auto" />
          <h2 className="text-base font-bold text-stone-800">
            Belum ada profil anak
          </h2>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Tambahkan profil anak pertama Anda untuk mulai mencatat pertumbuhan,
            checklist milestone, dan jadwal imunisasi.
          </p>
          <button
            type="button"
            onClick={openCreateChildModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] text-white px-5 py-2.5 text-xs font-bold cursor-pointer active:scale-95 transition-all"
          >
            <Plus size={15} weight="bold" />
            <span>Buat Profil Anak</span>
          </button>
        </section>
      ) : (
        activeChild &&
        childAge && (
          <>
            {/* 2. RINGKASAN KARTU STATISTIK */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-[22px] bg-white border border-stone-200/75 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-stone-500">
                    Usia Saat Ini
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditChildModal(activeChild)}
                    className="p-1 rounded-full text-stone-400 hover:text-[#3B665A] hover:bg-stone-100 cursor-pointer transition-colors"
                    title="Edit profil anak"
                  >
                    <PencilSimple size={14} weight="bold" />
                  </button>
                </div>
                <p className="text-lg font-bold text-stone-800 tabular-nums">
                  {childAge.label}
                </p>
                <p className="text-[11px] text-stone-400">
                  {activeChild.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                </p>
              </div>

              <div className="rounded-[22px] bg-white border border-stone-200/75 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between text-stone-500">
                  <span className="text-[11px] font-medium">Berat Terakhir</span>
                  <Scales size={17} weight="duotone" className="text-[#3B665A]" />
                </div>
                <p className="text-lg font-bold text-stone-800 tabular-nums">
                  {latestGrowth?.weight_kg
                    ? `${latestGrowth.weight_kg} kg`
                    : activeChild.birth_weight_kg
                    ? `${activeChild.birth_weight_kg} kg`
                    : '-'}
                </p>
                <p className="text-[11px] text-stone-400 tabular-nums">
                  {latestGrowth ? latestGrowth.measured_date : 'Data lahir'}
                </p>
              </div>

              <div className="rounded-[22px] bg-white border border-stone-200/75 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between text-stone-500">
                  <span className="text-[11px] font-medium">
                    Tinggi / Panjang
                  </span>
                  <Ruler size={17} weight="duotone" className="text-[#3B665A]" />
                </div>
                <p className="text-lg font-bold text-stone-800 tabular-nums">
                  {latestGrowth?.height_cm
                    ? `${latestGrowth.height_cm} cm`
                    : activeChild.birth_height_cm
                    ? `${activeChild.birth_height_cm} cm`
                    : '-'}
                </p>
                <p className="text-[11px] text-stone-400 tabular-nums">
                  LK:{' '}
                  {latestGrowth?.head_circumference_cm
                    ? `${latestGrowth.head_circumference_cm} cm`
                    : '-'}
                </p>
              </div>

              <div className="rounded-[22px] bg-white border border-stone-200/75 p-4 space-y-1 shadow-2xs">
                <div className="flex items-center justify-between text-stone-500">
                  <span className="text-[11px] font-medium">Imunisasi</span>
                  <Syringe size={17} weight="duotone" className="text-[#3B665A]" />
                </div>
                <p className="text-lg font-bold text-stone-800 tabular-nums">
                  {completedImmunizationsCount}/{IDAI_IMMUNIZATION_SEED.length}
                </p>
                <p className="text-[11px] text-stone-400">Dosis selesai</p>
              </div>
            </section>

            {/* 3. NAVIGASI TAB */}
            <div className="inline-flex rounded-full bg-white border border-stone-200/75 p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setActiveTab('pengukuran');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'pengukuran'
                    ? 'bg-[#3B665A] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <ChartLineUp size={15} weight="duotone" />
                <span>Pengukuran</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setActiveTab('milestone');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'milestone'
                    ? 'bg-[#3B665A] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Sparkle size={15} weight="duotone" />
                <span>Milestone</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setActiveTab('imunisasi');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'imunisasi'
                    ? 'bg-[#3B665A] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Syringe size={15} weight="duotone" />
                <span>Imunisasi</span>
              </button>
            </div>

            {/* 4A. TAB PENGUKURAN */}
            {activeTab === 'pengukuran' && (
              <section className="rounded-[26px] bg-white border border-stone-200/75 p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-stone-800">
                      Riwayat Pengukuran Pertumbuhan
                    </h2>
                    <p className="text-xs text-stone-500">
                      Berat badan, tinggi/panjang badan, dan lingkar kepala
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openCreateGrowthModal}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#2F5249] text-white px-4 py-2 text-xs font-bold cursor-pointer active:scale-95 transition-all"
                  >
                    <Plus size={14} weight="bold" />
                    <span>Catat</span>
                  </button>
                </div>

                {growthRecords.length > 0 && (
                  <GrowthChart
                    records={growthRecords}
                    gender={activeChild.gender}
                    birthDate={activeChild.birth_date}
                  />
                )}

                {growthRecords.length === 0 ? (
                  <p className="text-xs text-stone-400 py-6 text-center">
                    Belum ada catatan pengukuran. Tekan tombol Catat untuk
                    menyimpan data pertama.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {growthRecords.map((rec) => {
                      const isSwiped = swipedGrowthId === rec.id;

                      return (
                        <div
                          key={rec.id}
                          className="relative overflow-hidden rounded-2xl border border-stone-200/70 bg-stone-100"
                        >
                          {/* Aksi Belakang (muncul saat swipe kiri di mobile) */}
                          <div className="absolute inset-y-0 right-0 flex items-stretch sm:hidden">
                            <button
                              type="button"
                              onClick={() => openEditGrowthModal(rec)}
                              className="w-16 flex flex-col items-center justify-center gap-1 bg-[#3B665A] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              <PencilSimple size={16} weight="bold" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSwipedGrowthId(null);
                                handleDeleteGrowth(rec.id);
                              }}
                              className="w-16 flex flex-col items-center justify-center gap-1 bg-rose-600 text-white text-[10px] font-semibold cursor-pointer"
                            >
                              <Trash size={16} weight="bold" />
                              Hapus
                            </button>
                          </div>

                          {/* Kartu Utama (bisa digeser ke kiri di mobile) */}
                          <div
                            onTouchStart={(e) => {
                              setTouchStartX(e.touches[0].clientX);
                            }}
                            onTouchMove={(e) => {
                              if (touchStartX === null) return;
                              const diff = touchStartX - e.touches[0].clientX;
                              if (diff > 40) setSwipedGrowthId(rec.id);
                              if (diff < -30) setSwipedGrowthId(null);
                            }}
                            onTouchEnd={() => setTouchStartX(null)}
                            onClick={() => {
                              if (isSwiped) {
                                setSwipedGrowthId(null);
                              } else {
                                openEditGrowthModal(rec);
                              }
                            }}
                            className={`relative bg-[#F8F7F4] p-3.5 flex flex-wrap items-center justify-between gap-3 transition-transform duration-200 ease-out cursor-pointer hover:bg-[#F2F1EC] ${
                              isSwiped
                                ? '-translate-x-32 sm:translate-x-0'
                                : 'translate-x-0'
                            }`}
                          >
                            <div className="space-y-1">
                              <p className="text-xs font-bold text-stone-800 tabular-nums">
                                {rec.measured_date}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 tabular-nums">
                                {rec.weight_kg != null && (
                                  <span className="rounded-lg bg-white px-2.5 py-0.5 border border-stone-200/60">
                                    BB: <strong>{rec.weight_kg} kg</strong>
                                  </span>
                                )}
                                {rec.height_cm != null && (
                                  <span className="rounded-lg bg-white px-2.5 py-0.5 border border-stone-200/60">
                                    TB: <strong>{rec.height_cm} cm</strong>
                                  </span>
                                )}
                                {rec.head_circumference_cm != null && (
                                  <span className="rounded-lg bg-white px-2.5 py-0.5 border border-stone-200/60">
                                    LK: <strong>{rec.head_circumference_cm} cm</strong>
                                  </span>
                                )}
                              </div>
                              {rec.notes && (
                                <p className="text-[11px] text-stone-500">
                                  {rec.notes}
                                </p>
                              )}
                            </div>

                            {/* Tombol Edit & Hapus di Desktop */}
                            <div
                              className="hidden sm:flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => openEditGrowthModal(rec)}
                                className="p-1.5 rounded-full text-stone-400 hover:text-[#3B665A] hover:bg-white cursor-pointer transition-colors"
                                title="Edit pengukuran"
                              >
                                <PencilSimple size={15} weight="bold" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGrowth(rec.id)}
                                className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-white cursor-pointer transition-colors"
                                title="Hapus"
                              >
                                <Trash size={15} weight="bold" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 4B. TAB MILESTONE */}
            {activeTab === 'milestone' && (
              <section className="rounded-[26px] bg-white border border-stone-200/75 p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-stone-800 tabular-nums">
                      Checklist Milestone ({achievedCountForGroup}/
                      {milestonesForGroup.length})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Centang perkembangan yang sudah dicapai anak
                    </p>
                  </div>
                </div>

                {/* Filter Usia Milestone */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {MILESTONE_AGE_GROUPS.map((ageGrp) => (
                    <button
                      key={ageGrp}
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        setSelectedAgeGroup(ageGrp);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition-colors tabular-nums ${
                        selectedAgeGroup === ageGrp
                          ? 'bg-[#3B665A] text-white'
                          : 'bg-[#F8F7F4] text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {ageGrp} Bulan
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {milestonesForGroup.map((item) => {
                    const record = milestonesData.find(
                      (m) => m.milestone_key === item.key
                    );
                    const done = Boolean(record?.is_achieved);
                    const domain = MILESTONE_DOMAIN_LABELS[item.domain];

                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          handleToggleMilestone(item.key, item.ageGroupMonths)
                        }
                        className={`w-full text-left rounded-2xl p-3.5 border transition-all flex items-start gap-3 cursor-pointer active:scale-[0.995] ${
                          done
                            ? 'bg-[#F3F8F5] border-[#B5CFC6]'
                            : 'bg-[#F8F7F4] border-transparent hover:border-stone-200'
                        }`}
                      >
                        {done ? (
                          <CheckCircle
                            size={20}
                            weight="fill"
                            className="text-[#3B665A] shrink-0 mt-0.5"
                          />
                        ) : (
                          <Circle
                            size={20}
                            weight="bold"
                            className="text-stone-300 shrink-0 mt-0.5"
                          />
                        )}
                        <div className="space-y-1">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${domain.bgLight} ${domain.textColor}`}
                          >
                            {domain.label}
                          </span>
                          <p
                            className={`text-xs sm:text-sm font-semibold ${
                              done ? 'text-[#23423A]' : 'text-stone-800'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Tips: {item.stimulationTip}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4C. TAB IMUNISASI */}
            {activeTab === 'imunisasi' && (
              <section className="rounded-[26px] bg-white border border-stone-200/75 p-5 space-y-4 shadow-2xs">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-stone-800">
                    Tracker Jadwal Imunisasi IDAI
                  </h2>
                  <p className="text-xs text-stone-500">
                    Ketuk untuk menandai vaksin yang sudah diberikan
                  </p>
                </div>

                <div className="space-y-2.5">
                  {IDAI_IMMUNIZATION_SEED.map((vax) => {
                    const record = immunizationsData.find(
                      (i) => i.vaccine_key === vax.key
                    );
                    const done = record?.status === 'sudah';

                    return (
                      <button
                        key={vax.key}
                        type="button"
                        onClick={() => handleToggleImmunization(vax.key)}
                        className={`w-full text-left rounded-2xl p-3.5 border transition-all flex items-start justify-between gap-3 cursor-pointer active:scale-[0.995] ${
                          done
                            ? 'bg-[#F3F8F5] border-[#B5CFC6]'
                            : 'bg-[#F8F7F4] border-transparent hover:border-stone-200'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {done ? (
                            <CheckCircle
                              size={20}
                              weight="fill"
                              className="text-[#3B665A] shrink-0 mt-0.5"
                            />
                          ) : (
                            <Circle
                              size={20}
                              weight="bold"
                              className="text-stone-300 shrink-0 mt-0.5"
                            />
                          )}
                          <div className="space-y-0.5">
                            <p className="text-xs sm:text-sm font-semibold text-stone-800">
                              {vax.name}{' '}
                              <span className="text-[11px] font-normal text-stone-500">
                                ({vax.doseLabel})
                              </span>
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {vax.benefitSummary}
                            </p>
                            {done && record?.given_date && (
                              <p className="text-[10px] font-semibold text-[#3B665A] tabular-nums">
                                Diberikan: {record.given_date}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 rounded-full bg-white border border-stone-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600 tabular-nums">
                          {vax.recommendedAgeMonths === 0
                            ? 'Lahir'
                            : `${vax.recommendedAgeMonths} bln`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )
      )}

      {/* MODAL PROFIL ANAK */}
      {showChildModal && (
        <div
          onClick={() => setShowChildModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-800">
                {editingChild ? 'Edit Profil Anak' : 'Tambah Profil Anak'}
              </h3>
              <button
                type="button"
                onClick={() => setShowChildModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveChild} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={childFullName}
                  onChange={(e) => setChildFullName(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Panggilan
                  </label>
                  <input
                    type="text"
                    value={childNickname}
                    onChange={(e) => setChildNickname(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Jenis Kelamin *
                  </label>
                  <select
                    value={childGender}
                    onChange={(e) => setChildGender(e.target.value as 'L' | 'P')}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Tanggal Lahir *
                </label>
                <input
                  type="date"
                  required
                  value={childBirthDate}
                  onChange={(e) => setChildBirthDate(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Berat Lahir (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="3.2"
                    value={childBirthWeight}
                    onChange={(e) => setChildBirthWeight(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Panjang Lahir (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="49.5"
                    value={childBirthHeight}
                    onChange={(e) => setChildBirthHeight(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Catatan Alergi (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: Susu sapi, debu..."
                  value={childAllergy}
                  onChange={(e) => setChildAllergy(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChildModal(false)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#3B665A] hover:bg-[#31554B] text-white px-5 py-2 text-xs font-bold cursor-pointer active:scale-95 transition-all"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CATAT / EDIT PENGUKURAN */}
      {showGrowthModal && (
        <div
          onClick={() => setShowGrowthModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-800">
                {editingGrowth ? 'Edit Pengukuran' : 'Catat Pengukuran Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGrowthModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSaveGrowth} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Tanggal Ukur *
                </label>
                <input
                  type="date"
                  required
                  value={measuredDate}
                  onChange={(e) => setMeasuredDate(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    BB (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="8.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    TB/PB (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="72.0"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    LK (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="44.5"
                    value={headCm}
                    onChange={(e) => setHeadCm(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Posisi Pengukuran
                </label>
                <select
                  value={position}
                  onChange={(e) =>
                    setPosition(e.target.value as 'berbaring' | 'berdiri')
                  }
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                >
                  <option value="berbaring">Berbaring (Panjang Badan)</option>
                  <option value="berdiri">Berdiri (Tinggi Badan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: Posyandu bulan ini, sehat..."
                  value={growthNotes}
                  onChange={(e) => setGrowthNotes(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGrowthModal(false)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#3B665A] hover:bg-[#31554B] text-white px-5 py-2 text-xs font-bold cursor-pointer active:scale-95 transition-all"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}