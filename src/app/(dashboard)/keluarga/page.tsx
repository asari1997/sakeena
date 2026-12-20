'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { supabase } from '@/lib/supabase/client';
import { getLocalDateString } from '@/lib/utils/localDate';
import {
  FAMILY_EVENT_PRESETS,
  KID_AGE_GROUP_LABELS,
  KID_ROUTINE_TEMPLATES,
  KidAgeGroup,
} from '@/config/familyRoutineTemplates';
import {
  ArrowLeft,
  CalendarHeart,
  Star,
  Plus,
  CheckCircle,
  Circle,
  Trash,
  Check,
  CalendarBlank,
  Trophy,
  UserCheck,
  MagicWand,
  Sparkle,
  X,
  Gift,
  PencilSimple,
  Gear,
  CalendarDots,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode?: string;
  fullName: string;
  role: string;
}

interface FamilyMemberItem {
  id: string;
  full_name: string;
  role: string;
}

const ASSIGN_ALL_VALUE = '__ALL__';
const COUPLE_SYNC_MARKER = '[SAKEENA_COUPLE_SPACE]';
const REWARD_GOAL_MARKER = '[SAKEENA_REWARD_GOAL]';
const DELETED_ACT_STORAGE_PREFIX = 'sakeena_deleted_act_ids_';

const ROLE_LABELS: Record<string, string> = {
  parent: 'Orang Tua',
  admin: 'Pengelola',
  husband: 'Suami',
  wife: 'Istri',
  kid: 'Anak',
};

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function formatRoleLabel(role: string): string {
  if (!role) return 'Anggota';
  return ROLE_LABELS[role.toLowerCase()] || role;
}

function getDeletedActivityIds(familyId: string): Set<string> {
  if (typeof window === 'undefined' || !familyId) return new Set();
  try {
    const raw = localStorage.getItem(
      `${DELETED_ACT_STORAGE_PREFIX}${familyId}`
    );
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function addDeletedActivityId(familyId: string, id: string) {
  if (typeof window === 'undefined' || !familyId) return;
  const set = getDeletedActivityIds(familyId);
  set.add(id);
  const trimmed = Array.from(set).slice(-300);
  localStorage.setItem(
    `${DELETED_ACT_STORAGE_PREFIX}${familyId}`,
    JSON.stringify(trimmed)
  );
}

function getRewardGoalRecordId(familyId: string): string {
  if (familyId.length >= 36) {
    return `11111111-1111-4111-8111-${familyId.slice(-12)}`;
  }
  return `reward-goal-${familyId}`;
}

function getCurrentWeekDates() {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return {
      dateStr: `${yyyy}-${mm}-${dd}`,
      dayIndex: d.getDay(),
    };
  });
}

function SwipeableSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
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
        className="w-full max-w-lg rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[88dvh] overflow-y-auto"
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

export default function KeluargaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [members, setMembers] = useState<FamilyMemberItem[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mobileFormOpen, setMobileFormOpen] = useState<boolean>(false);

  const todayStr = getLocalDateString();
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewFilter, setViewFilter] = useState<
    'selected_date' | 'upcoming' | 'chores'
  >('selected_date');

  // Target Hadiah Bintang Anak
  const [rewardGoalPoints, setRewardGoalPoints] = useState<number>(100);
  const [rewardGoalTitle, setRewardGoalTitle] = useState<string>(
    'Jalan-Jalan Akhir Pekan / Buku Baru'
  );
  const [editingRewardGoal, setEditingRewardGoal] = useState<boolean>(false);

  // Form Tambah Jadwal / Tugas Anak
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<'schedule' | 'kid_chore'>(
    'schedule'
  );
  const [assignedTo, setAssignedTo] = useState<string>(ASSIGN_ALL_VALUE);
  const [scheduledDate, setScheduledDate] = useState<string>(todayStr);
  const [rewardPoints, setRewardPoints] = useState<string>('10');

  // Modal Generator Rutinitas Anak Pekanan
  const [showRoutineModal, setShowRoutineModal] = useState<boolean>(false);
  const [targetKidId, setTargetKidId] = useState<string>('');
  const [selectedAgeGroup, setSelectedAgeGroup] =
    useState<KidAgeGroup>('early_school');
  const [selectedRoutineIds, setSelectedRoutineIds] = useState<string[]>([
    'make-bed',
    'tidy-toys',
    'reading-quran-book',
    'help-dining-table',
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    setAssignedTo(ASSIGN_ALL_VALUE);

    const savedReward = localStorage.getItem(
      `sakeena_reward_goal_${parsed.familyId}`
    );
    if (savedReward) {
      try {
        const r = JSON.parse(savedReward);
        if (r.points) setRewardGoalPoints(r.points);
        if (r.title) setRewardGoalTitle(r.title);
      } catch {
        // Abaikan
      }
    }

    const cachedMembers = localStorage.getItem(
      `sakeena_members_${parsed.familyId}`
    );
    if (cachedMembers) {
      const list: FamilyMemberItem[] = JSON.parse(cachedMembers);
      setMembers(list);
      const firstKid = list.find((m) => m.role.toLowerCase() === 'kid');
      setTargetKidId(firstKid ? firstKid.id : parsed.memberId);
    } else {
      setTargetKidId(parsed.memberId);
    }

    if (navigator.onLine) {
      supabase
        .from('family_members')
        .select('id, full_name, role')
        .eq('family_id', parsed.familyId)
        .then(({ data }) => {
          if (data && data.length > 0) {
            setMembers(data);
            localStorage.setItem(
              `sakeena_members_${parsed.familyId}`,
              JSON.stringify(data)
            );
            const firstKid = data.find((m) => m.role.toLowerCase() === 'kid');
            if (firstKid) setTargetKidId(firstKid.id);
          }
        });

      const goalId = getRewardGoalRecordId(parsed.familyId);
      supabase
        .from('family_activities')
        .select('description, reward_points')
        .eq('id', goalId)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.description) {
            setRewardGoalTitle(data.description);
            const pts = Number(data.reward_points || 100);
            setRewardGoalPoints(pts);
            localStorage.setItem(
              `sakeena_reward_goal_${parsed.familyId}`,
              JSON.stringify({ points: pts, title: data.description })
            );
          }
        });
    }
  }, []);

  const familyId = profile?.familyId || '';

  const allActivities = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const deletedSet = getDeletedActivityIds(familyId);
      const rows = await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter(
          (act) =>
            !act.deleted_at &&
            !deletedSet.has(act.id) &&
            act.activity_type !== 'meal_plan' &&
            act.title !== COUPLE_SYNC_MARKER &&
            act.title !== REWARD_GOAL_MARKER
        )
        .toArray();
      return rows.sort((a, b) =>
        a.scheduled_date.localeCompare(b.scheduled_date)
      );
    },
    [familyId],
    []
  );

  const totalEarnedPoints = useMemo(
    () =>
      allActivities
        .filter((act) => act.activity_type === 'kid_chore' && act.is_completed)
        .reduce((sum, act) => sum + Number(act.reward_points || 0), 0),
    [allActivities]
  );

  const pointsByMember = useMemo(() => {
    const map: Record<string, number> = {};
    for (const act of allActivities) {
      if (
        act.activity_type === 'kid_chore' &&
        act.is_completed &&
        act.assigned_to
      ) {
        map[act.assigned_to] =
          (map[act.assigned_to] || 0) + Number(act.reward_points || 0);
      }
    }
    return map;
  }, [allActivities]);

  const weeklySummary = useMemo(() => {
    const weekDates = getCurrentWeekDates().map((d) => d.dateStr);
    const weekActs = allActivities.filter((a) =>
      weekDates.includes(a.scheduled_date)
    );
    const schedules = weekActs.filter((a) => a.activity_type === 'schedule');
    const chores = weekActs.filter((a) => a.activity_type === 'kid_chore');
    const choresDone = chores.filter((a) => a.is_completed).length;

    return {
      totalSchedules: schedules.length,
      totalChores: chores.length,
      choresDone,
    };
  }, [allActivities]);

  const displayedActivities = useMemo(() => {
    return allActivities.filter((act) => {
      if (viewFilter === 'chores') {
        return act.activity_type === 'kid_chore';
      }
      if (viewFilter === 'upcoming') {
        return act.scheduled_date >= todayStr;
      }
      return act.scheduled_date === selectedDate;
    });
  }, [allActivities, viewFilter, todayStr, selectedDate]);

  const handleSaveRewardGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    triggerHaptic(12);
    const cleanTitle = rewardGoalTitle.trim() || 'Hadiah Keluarga';
    const cleanPoints = Math.max(10, Number(rewardGoalPoints) || 100);

    localStorage.setItem(
      `sakeena_reward_goal_${profile.familyId}`,
      JSON.stringify({ points: cleanPoints, title: cleanTitle })
    );
    setEditingRewardGoal(false);
    showToast('Target hadiah bintang diperbarui');

    try {
      const goalId = getRewardGoalRecordId(profile.familyId);
      await supabase.from('family_activities').upsert({
        id: goalId,
        family_id: profile.familyId,
        assigned_to: profile.memberId,
        title: REWARD_GOAL_MARKER,
        description: cleanTitle,
        activity_type: 'reward_goal',
        scheduled_date: '2099-12-31',
        is_completed: true,
        reward_points: cleanPoints,
        updated_at: new Date().toISOString(),
        deleted_at: null,
      });
    } catch {
      // Offline fallback
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !profile) return;
    triggerHaptic(12);

    const resolvedAssignee =
      assignedTo === ASSIGN_ALL_VALUE
        ? undefined
        : assignedTo || profile.memberId;

    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: resolvedAssignee,
      title: title.trim(),
      activity_type: activityType,
      scheduled_date: scheduledDate || todayStr,
      is_completed: false,
      reward_points:
        activityType === 'kid_chore' ? Number(rewardPoints) || 10 : 0,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setTitle('');
    setMobileFormOpen(false);
    showToast(
      activityType === 'kid_chore'
        ? 'Tugas berpoin ditambahkan'
        : 'Agenda keluarga tersimpan'
    );
    syncEngine.syncAll(profile.familyId);
  };

  const handleQuickAddFamilyPreset = async (presetTitle: string) => {
    if (!profile) return;
    triggerHaptic(8);
    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: undefined,
      title: presetTitle,
      activity_type: 'schedule',
      scheduled_date: selectedDate || todayStr,
      is_completed: false,
      reward_points: 0,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });
    showToast(`"${presetTitle}" dijadwalkan untuk semua anggota`);
    syncEngine.syncAll(profile.familyId);
  };

  const handleGenerateKidRoutines = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || selectedRoutineIds.length === 0) return;
    triggerHaptic(12);

    const weekDates = getCurrentWeekDates();
    const chosenTemplates = KID_ROUTINE_TEMPLATES.filter((t) =>
      selectedRoutineIds.includes(t.id)
    );
    const now = new Date().toISOString();
    const resolvedTarget =
      targetKidId === ASSIGN_ALL_VALUE
        ? undefined
        : targetKidId || profile.memberId;
    let createdCount = 0;

    for (const day of weekDates) {
      if (day.dateStr < todayStr) continue;
      const isWeekend = day.dayIndex === 0 || day.dayIndex === 6;

      for (const tpl of chosenTemplates) {
        if (tpl.frequency === 'weekdays' && isWeekend) continue;
        if (tpl.frequency === 'weekend' && !isWeekend) continue;

        const exists = allActivities.some(
          (a) =>
            a.scheduled_date === day.dateStr &&
            (a.assigned_to || undefined) === resolvedTarget &&
            a.title.toLowerCase() === tpl.title.toLowerCase()
        );
        if (exists) continue;

        await localDB.family_activities.add({
          id: uuidv4(),
          family_id: profile.familyId,
          assigned_to: resolvedTarget,
          title: tpl.title,
          activity_type: 'kid_chore',
          scheduled_date: day.dateStr,
          is_completed: false,
          reward_points: tpl.points,
          updated_at: now,
          deleted_at: null,
          sync_status: 'pending',
        });
        createdCount += 1;
      }
    }

    syncEngine.syncAll(profile.familyId);
    setShowRoutineModal(false);
    showToast(
      createdCount > 0
        ? `${createdCount} rutinitas anak pekan ini berhasil dibuat`
        : 'Rutinitas untuk sisa pekan ini sudah lengkap'
    );
  };

  const toggleRoutineTemplate = (id: string) => {
    triggerHaptic(6);
    setSelectedRoutineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAgeGroup = (group: KidAgeGroup) => {
    triggerHaptic(6);
    setSelectedAgeGroup(group);
    const defaults = KID_ROUTINE_TEMPLATES.filter((t) =>
      t.ageGroups.includes(group)
    ).map((t) => t.id);
    setSelectedRoutineIds(defaults);
  };

  const handleToggleComplete = async (activity: LocalFamilyActivity) => {
    if (!profile) return;
    triggerHaptic(10);
    const nextDone = !activity.is_completed;
    await localDB.family_activities.update(activity.id, {
      is_completed: nextDone,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    if (nextDone && activity.activity_type === 'kid_chore') {
      showToast(`Hebat! +${activity.reward_points} Bintang diperoleh`);
    }
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    triggerHaptic(10);
    const nowIso = new Date().toISOString();

    addDeletedActivityId(profile.familyId, id);

    await localDB.family_activities.update(id, {
      deleted_at: nowIso,
      updated_at: nowIso,
      sync_status: 'pending',
    });

    showToast('Jadwal dihapus');

    try {
      const { error } = await supabase
        .from('family_activities')
        .update({ deleted_at: nowIso, updated_at: nowIso })
        .eq('id', id);

      if (!error) {
        await localDB.family_activities.update(id, { sync_status: 'synced' });
      }
    } catch {
      // Offline fallback
    }

    syncEngine.syncAll(profile.familyId);
  };

  const getMemberName = (memberId?: string) => {
    if (!memberId || memberId === ASSIGN_ALL_VALUE) return 'Semua Anggota';
    const found = members.find((m) => m.id === memberId);
    if (found) return found.full_name;
    if (memberId === profile?.memberId) return profile.fullName;
    return 'Anggota Keluarga';
  };

  const formatDateIndo = (dateStr: string) => {
    if (dateStr === todayStr) return 'Hari Ini';
    if (dateStr === tomorrowStr) return 'Besok';
    const dateObj = new Date(dateStr + 'T00:00:00');
    return dateObj.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  };

  if (!profile) return null;

  const isKid = profile.role.toLowerCase() === 'kid';
  const rewardProgressPct = Math.min(
    100,
    Math.round((totalEarnedPoints / Math.max(1, rewardGoalPoints)) * 100)
  );

  const memberList =
    members.length > 0
      ? members
      : [
          {
            id: profile.memberId,
            full_name: profile.fullName,
            role: profile.role,
          },
        ];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Link
                href="/beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 md:hidden"
              >
                <ArrowLeft size={16} weight="bold" />
              </Link>
              <p className="text-xs text-white/80">
                Ruang Keluarga {profile.familyName}
              </p>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Jadwal & Tugas Keluarga
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              Sinkronkan agenda rumah tangga dan latih kebiasaan baik anak.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setShowRoutineModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2 text-xs font-bold transition-all cursor-pointer active:scale-95"
              >
                <MagicWand size={14} weight="bold" />
                <span>Generate Rutinitas Anak</span>
              </button>

              <Link
                href="/pengaturan"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/15 px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <Gear size={14} weight="bold" />
                <span>Kelola Anggota</span>
              </Link>
            </div>
          </div>

          {/* Kartu Progres Target Hadiah Bintang */}
          <div className="rounded-2xl bg-white/14 border border-white/15 p-4 w-full lg:w-80 shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-amber-200 shrink-0">
                  <Trophy size={18} weight="duotone" />
                </div>
                <div>
                  <p className="text-[11px] text-white/80">
                    Poin Bintang Terkumpul
                  </p>
                  <p className="text-base sm:text-lg font-bold text-white leading-tight tabular-nums">
                    {totalEarnedPoints}{' '}
                    <span className="text-xs font-normal text-white/80">
                      / {rewardGoalPoints} Bintang
                    </span>
                  </p>
                </div>
              </div>

              {!isKid && (
                <button
                  type="button"
                  onClick={() => setEditingRewardGoal((v) => !v)}
                  title="Atur target hadiah"
                  className="p-1.5 rounded-full text-white/80 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <PencilSimple size={14} weight="bold" />
                </button>
              )}
            </div>

            <div className="mt-3">
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-300 transition-all duration-500"
                  style={{ width: `${rewardProgressPct}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-white/85 flex items-center gap-1.5">
                <Gift size={13} weight="fill" className="text-amber-200 shrink-0" />
                <span className="truncate">Target: {rewardGoalTitle}</span>
              </p>
            </div>

            {editingRewardGoal && (
              <form
                onSubmit={handleSaveRewardGoal}
                className="mt-3 pt-3 border-t border-white/15 space-y-2"
              >
                <input
                  type="text"
                  required
                  value={rewardGoalTitle}
                  onChange={(e) => setRewardGoalTitle(e.target.value)}
                  placeholder="Nama hadiah (misal: Beli Buku Cerita)"
                  className="w-full rounded-full bg-white text-stone-800 px-3 py-1.5 text-xs focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="10"
                    step="10"
                    required
                    value={rewardGoalPoints}
                    onChange={(e) => setRewardGoalPoints(Number(e.target.value))}
                    className="w-24 rounded-full bg-white text-stone-800 px-3 py-1.5 text-xs font-bold focus:outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-full bg-[#2F5249] py-1.5 text-xs font-bold text-white hover:bg-[#25423A] cursor-pointer"
                  >
                    Simpan Target
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Tombol Buka Form Mobile */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setMobileFormOpen((prev) => !prev);
          }}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-[#3B665A] text-white px-4 text-xs font-bold shadow-2xs cursor-pointer active:scale-[0.98]"
        >
          {mobileFormOpen ? (
            <>
              <X size={15} weight="bold" />
              <span>Tutup Form</span>
            </>
          ) : (
            <>
              <Plus size={15} weight="bold" />
              <span>Tambah Agenda / Tugas Anak</span>
            </>
          )}
        </button>
      </div>

      {/* 2. FORM TAMBAH JADWAL / TUGAS ANAK */}
      <div className={mobileFormOpen ? 'block' : 'hidden sm:block'}>
        <form
          onSubmit={handleAddActivity}
          className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[#F6F5F1] p-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActivityType('schedule');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activityType === 'schedule'
                    ? 'bg-white text-stone-800 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <CalendarBlank size={14} weight="bold" className="text-[#3B665A]" />
                <span>Agenda Keluarga</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActivityType('kid_chore');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activityType === 'kid_chore'
                    ? 'bg-white text-stone-800 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Star size={14} weight="fill" className="text-amber-500" />
                <span>Tugas Anak (Berpoin)</span>
              </button>
            </div>
          </div>

          {activityType === 'schedule' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              <span className="text-[11px] text-stone-400 shrink-0">
                Tambah cepat:
              </span>
              {FAMILY_EVENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleQuickAddFamilyPreset(preset.title)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#F6F5F1] hover:bg-[#EBF3EF] border border-stone-200/80 hover:border-[#8AB0A2] px-3 py-1 text-[11px] font-semibold text-stone-700 transition-colors cursor-pointer"
                >
                  <Plus size={11} weight="bold" className="text-[#3B665A]" />
                  <span>{preset.title}</span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                {activityType === 'kid_chore'
                  ? 'Nama Tugas / Kebiasaan'
                  : 'Nama Kegiatan / Agenda'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  activityType === 'kid_chore'
                    ? 'Merapikan mainan & membaca buku'
                    : 'Imunisasi / Bayar Listrik / Kerja Bakti'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Untuk Siapa
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
              >
                <option value={ASSIGN_ALL_VALUE}>Semua Anggota Keluarga</option>
                {memberList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({formatRoleLabel(m.role)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-2">
              <div
                className={
                  activityType === 'kid_chore' ? 'col-span-1' : 'col-span-2'
                }
              >
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-2.5 text-xs text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              {activityType === 'kid_chore' && (
                <div className="col-span-1">
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Poin
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={rewardPoints}
                    onChange={(e) => setRewardPoints(e.target.value)}
                    className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-2.5 text-xs font-bold text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 text-xs font-bold text-white transition-all cursor-pointer active:scale-95"
              >
                <Plus size={15} weight="bold" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 3. GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setViewFilter('selected_date');
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  viewFilter === 'selected_date'
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                }`}
              >
                Per Tanggal
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setViewFilter('upcoming');
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  viewFilter === 'upcoming'
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                }`}
              >
                Mendatang
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setViewFilter('chores');
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  viewFilter === 'chores'
                    ? 'bg-[#2F5249] text-white'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                }`}
              >
                Tugas Anak
              </button>
            </div>

            {viewFilter === 'selected_date' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setSelectedDate(todayStr);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    selectedDate === todayStr
                      ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#2F5249]'
                      : 'bg-white border-stone-200/80 text-stone-600'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setSelectedDate(tomorrowStr);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    selectedDate === tomorrowStr
                      ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#2F5249]'
                      : 'bg-white border-stone-200/80 text-stone-600'
                  }`}
                >
                  Besok
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-full border border-stone-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 focus:border-[#4D7C72] focus:outline-none"
                />
              </div>
            )}
          </div>

          {displayedActivities.length === 0 ? (
            <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-1.5">
              <CalendarHeart
                size={34}
                weight="duotone"
                className="text-stone-300 mx-auto"
              />
              <p className="text-sm font-bold text-stone-700">
                Belum ada agenda atau tugas di tampilan ini
              </p>
              <p className="text-xs text-stone-500">
                Gunakan tombol &ldquo;Generate Rutinitas Anak&rdquo; atau
                tambahkan kegiatan baru.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayedActivities.map((act) => {
                const isChore = act.activity_type === 'kid_chore';
                return (
                  <div
                    key={act.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-4 border transition-colors ${
                      act.is_completed
                        ? 'bg-[#F6F5F1] border-stone-200/60'
                        : 'bg-white border-stone-200/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(act)}
                      className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                    >
                      {act.is_completed ? (
                        <CheckCircle
                          size={22}
                          weight="fill"
                          className="text-[#3B665A] shrink-0 mt-0.5"
                        />
                      ) : (
                        <Circle
                          size={22}
                          weight="regular"
                          className="text-stone-300 hover:text-[#3B665A] shrink-0 mt-0.5"
                        />
                      )}

                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            act.is_completed
                              ? 'line-through text-stone-400'
                              : 'text-stone-800'
                          }`}
                        >
                          {act.title}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                            <UserCheck size={12} weight="bold" className="text-[#3B665A]" />
                            {getMemberName(act.assigned_to)}
                          </span>

                          <span className="text-[11px] text-stone-300">•</span>

                          <span className="text-[11px] text-stone-500">
                            {formatDateIndo(act.scheduled_date)}
                          </span>

                          {isChore && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
                              <Star size={10} weight="fill" className="text-amber-500" />
                              +{act.reward_points} Poin
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSoftDelete(act.id)}
                      title="Hapus jadwal"
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash size={16} weight="bold" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                <CalendarDots size={18} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Ringkasan Pekan Ini
                </h2>
                <p className="text-[11px] text-stone-500">
                  Capaian agenda & rutinitas anak
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#F6F5F1] p-3 border border-stone-200/60">
                <p className="text-[11px] text-stone-500">Agenda Keluarga</p>
                <p className="text-base font-bold text-stone-800 mt-0.5 tabular-nums">
                  {weeklySummary.totalSchedules}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F5F1] p-3 border border-stone-200/60">
                <p className="text-[11px] text-stone-500">Tugas Anak Selesai</p>
                <p className="text-base font-bold text-[#3B665A] mt-0.5 tabular-nums">
                  {weeklySummary.choresDone}/{weeklySummary.totalChores}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Star size={18} weight="fill" className="text-amber-500" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Papan Bintang Kebaikan
                </h2>
                <p className="text-[11px] text-stone-500">
                  Akumulasi poin tugas yang selesai
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {memberList.map((member) => {
                const earned = pointsByMember[member.id] || 0;
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between rounded-2xl bg-[#F6F5F1] px-3.5 py-2.5 border border-stone-200/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF3EF] text-xs font-bold text-[#2F5249] shrink-0">
                        {member.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-stone-800 truncate">
                          {member.full_name}
                        </p>
                        <p className="text-[10px] text-stone-500">
                          {formatRoleLabel(member.role)}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 px-2.5 py-0.5 text-[11px] font-bold shrink-0 tabular-nums">
                      <Star size={10} weight="fill" className="text-amber-500" />
                      {earned}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* SWIPEABLE BOTTOM SHEET: GENERATOR RUTINITAS ANAK */}
      <SwipeableSheet
        open={showRoutineModal}
        onClose={() => setShowRoutineModal(false)}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
              <MagicWand size={18} weight="duotone" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Generator Rutinitas Anak Pekanan
              </h3>
              <p className="text-xs text-stone-500">
                Isi jadwal pembiasaan harian hingga akhir pekan ini
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRoutineModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleGenerateKidRoutines} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Pilih Anggota Keluarga
            </label>
            <select
              value={targetKidId}
              onChange={(e) => setTargetKidId(e.target.value)}
              className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
            >
              <option value={ASSIGN_ALL_VALUE}>Semua Anggota Keluarga</option>
              {memberList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({formatRoleLabel(m.role)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Sesuaikan Tingkat Usia
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(KID_AGE_GROUP_LABELS) as KidAgeGroup[]).map(
                (grp) => {
                  const info = KID_AGE_GROUP_LABELS[grp];
                  const active = selectedAgeGroup === grp;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => handleSelectAgeGroup(grp)}
                      className={`p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EBF3EF]/80 border-[#4D7C72] text-[#2F5249]'
                          : 'bg-[#F6F5F1] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <p className="text-xs font-bold">{info.label}</p>
                      <p className="text-[10px] text-stone-500 mt-0.5">
                        {info.desc}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Pilih Kebiasaan Baik ({selectedRoutineIds.length} terpilih)
            </label>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {KID_ROUTINE_TEMPLATES.map((tpl) => {
                const checked = selectedRoutineIds.includes(tpl.id);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => toggleRoutineTemplate(tpl.id)}
                    className={`w-full flex items-center justify-between gap-2 p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#F3F7F5] border-[#8AB0A2]'
                        : 'bg-white border-stone-200/75 hover:bg-[#F6F5F1]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-800">
                        {tpl.title}
                      </p>
                      <p className="text-[10px] text-stone-500 mt-0.5">
                        {tpl.categoryLabel} •{' '}
                        {tpl.frequency === 'daily'
                          ? 'Setiap Hari'
                          : tpl.frequency === 'weekdays'
                          ? 'Senin–Jumat'
                          : 'Akhir Pekan'}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold shrink-0 tabular-nums">
                      <Star size={10} weight="fill" className="text-amber-500" />
                      +{tpl.points}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setShowRoutineModal(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-bold text-white cursor-pointer active:scale-95"
            >
              <Sparkle size={14} weight="fill" />
              <span>Terapkan Jadwal Pekanan</span>
            </button>
          </div>
        </form>
      </SwipeableSheet>
    </div>
  );
}