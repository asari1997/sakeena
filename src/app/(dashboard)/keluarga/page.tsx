'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { supabase } from '@/lib/supabase/client';
import {
  FAMILY_EVENT_PRESETS,
  KID_AGE_GROUP_LABELS,
  KID_ROUTINE_TEMPLATES,
  KidAgeGroup,
} from '@/config/familyRoutineTemplates';
import {
  CalendarHeart,
  Star,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Users,
  Copy,
  Check,
  LogOut,
  Calendar,
  Award,
  UserCheck,
  Wand2,
  Sparkles,
  X,
  Share2,
  Gift,
  Edit3,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  fullName: string;
  role: string;
}

interface FamilyMemberItem {
  id: string;
  full_name: string;
  role: string;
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

export default function KeluargaPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [members, setMembers] = useState<FamilyMemberItem[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mobileFormOpen, setMobileFormOpen] = useState<boolean>(false);

  // Filter & Tanggal
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewFilter, setViewFilter] = useState<'selected_date' | 'upcoming' | 'chores'>(
    'selected_date'
  );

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
  const [assignedTo, setAssignedTo] = useState<string>('');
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

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    setAssignedTo(parsed.memberId);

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
      const firstKid = list.find((m) => m.role === 'kid');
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
            const firstKid = data.find((m) => m.role === 'kid');
            if (firstKid) setTargetKidId(firstKid.id);
          }
        });
    }
  }, []);

  const familyId = profile?.familyId || '';

  const allActivities = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const rows = await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter((act) => !act.deleted_at && act.activity_type !== 'meal_plan')
        .toArray();
      return rows.sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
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
      if (act.activity_type === 'kid_chore' && act.is_completed && act.assigned_to) {
        map[act.assigned_to] =
          (map[act.assigned_to] || 0) + Number(act.reward_points || 0);
      }
    }
    return map;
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  const handleSaveRewardGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    localStorage.setItem(
      `sakeena_reward_goal_${profile.familyId}`,
      JSON.stringify({ points: rewardGoalPoints, title: rewardGoalTitle })
    );
    setEditingRewardGoal(false);
    showToast('Target hadiah bintang diperbarui');
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !profile) return;

    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: assignedTo || profile.memberId,
      title: title.trim(),
      activity_type: activityType,
      scheduled_date: scheduledDate || todayStr,
      is_completed: false,
      reward_points: activityType === 'kid_chore' ? Number(rewardPoints) || 10 : 0,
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
    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: profile.memberId,
      title: presetTitle,
      activity_type: 'schedule',
      scheduled_date: selectedDate || todayStr,
      is_completed: false,
      reward_points: 0,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });
    showToast(`"${presetTitle}" dijadwalkan`);
    syncEngine.syncAll(profile.familyId);
  };

  const handleGenerateKidRoutines = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || selectedRoutineIds.length === 0) return;

    const weekDates = getCurrentWeekDates();
    const chosenTemplates = KID_ROUTINE_TEMPLATES.filter((t) =>
      selectedRoutineIds.includes(t.id)
    );
    const now = new Date().toISOString();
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
            a.assigned_to === targetKidId &&
            a.title.toLowerCase() === tpl.title.toLowerCase()
        );
        if (exists) continue;

        await localDB.family_activities.add({
          id: uuidv4(),
          family_id: profile.familyId,
          assigned_to: targetKidId || profile.memberId,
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
    setSelectedRoutineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAgeGroup = (group: KidAgeGroup) => {
    setSelectedAgeGroup(group);
    const defaults = KID_ROUTINE_TEMPLATES.filter((t) =>
      t.ageGroups.includes(group)
    ).map((t) => t.id);
    setSelectedRoutineIds(defaults);
  };

  const handleToggleComplete = async (activity: LocalFamilyActivity) => {
    if (!profile) return;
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
    await localDB.family_activities.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleCopyCode = () => {
    if (!profile?.inviteCode) return;
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    showToast('Kode undangan tersalin');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleShareCode = () => {
    if (!profile?.inviteCode) return;
    const text = `Yuk gabung ke Ruang Keluarga "${profile.familyName}" di Sakeena! Kode undangan: ${profile.inviteCode}`;
    if (navigator.share) {
      navigator.share({ title: 'Undangan Keluarga Sakeena', text });
    } else {
      handleCopyCode();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('sakeena_member_profile');
    router.replace('/login');
  };

  const getMemberName = (memberId?: string) => {
    if (!memberId) return 'Semua Anggota';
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
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER HIJAU SAGE + KARTU TARGET HADIAH BINTANG */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-normal text-white/80">
              Ruang Keluarga {profile.familyName}
            </p>
            <h1 className="text-xl sm:text-2xl font-medium text-white tracking-tight">
              Jadwal & Tugas Keluarga
            </h1>
            <p className="text-xs sm:text-sm font-normal text-white/80">
              Sinkronkan agenda rumah tangga dan latih kebiasaan baik anak.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRoutineModal(true)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Generate Rutinitas Anak</span>
              </button>
            </div>
          </div>

          {/* Kartu Progres Target Hadiah Bintang */}
          <div className="rounded-2xl bg-white/14 border border-white/15 p-4 w-full lg:w-80 shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-amber-200 shrink-0">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-normal text-white/80">
                    Poin Bintang Terkumpul
                  </p>
                  <p className="text-base sm:text-lg font-semibold text-white leading-tight">
                    {totalEarnedPoints}{' '}
                    <span className="text-xs font-normal text-white/80">
                      / {rewardGoalPoints} Bintang
                    </span>
                  </p>
                </div>
              </div>

              {profile.role !== 'kid' && (
                <button
                  type="button"
                  onClick={() => setEditingRewardGoal((v) => !v)}
                  title="Atur target hadiah"
                  className="p-1.5 rounded-xl text-white/80 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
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
              <p className="mt-2 text-[11px] font-normal text-white/85 flex items-center gap-1.5">
                <Gift className="h-3 w-3 text-amber-200 shrink-0" />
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
                  className="w-full rounded-xl bg-white text-stone-800 px-2.5 py-1.5 text-xs focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="10"
                    step="10"
                    required
                    value={rewardGoalPoints}
                    onChange={(e) => setRewardGoalPoints(Number(e.target.value))}
                    className="w-24 rounded-xl bg-white text-stone-800 px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#2F5249] py-1.5 text-xs font-medium text-white hover:bg-[#25423A] cursor-pointer"
                  >
                    Simpan Target
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Tombol Buka Form di Mobile */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => setMobileFormOpen((prev) => !prev)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] text-white py-3 px-4 text-xs font-medium shadow-2xs cursor-pointer"
        >
          {mobileFormOpen ? (
            <>
              <X className="h-4 w-4" />
              <span>Tutup Form</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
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
            <div className="inline-flex rounded-xl bg-[#F5F3EE] p-1">
              <button
                type="button"
                onClick={() => setActivityType('schedule')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activityType === 'schedule'
                    ? 'bg-white text-stone-800 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Calendar className="h-3.5 w-3.5 text-[#3B665A]" />
                <span>Agenda Keluarga</span>
              </button>

              <button
                type="button"
                onClick={() => setActivityType('kid_chore')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activityType === 'kid_chore'
                    ? 'bg-white text-stone-800 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Star className="h-3.5 w-3.5 text-amber-500" />
                <span>Tugas Anak (Berpoin)</span>
              </button>
            </div>
          </div>

          {activityType === 'schedule' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-normal text-stone-400 shrink-0">
                Tambah cepat:
              </span>
              {FAMILY_EVENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleQuickAddFamilyPreset(preset.title)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#F8F7F4] hover:bg-[#EBF3EF] border border-stone-200/80 hover:border-[#8AB0A2] px-3 py-1 text-[11px] font-medium text-stone-700 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-[#3B665A]" />
                  <span>{preset.title}</span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-medium text-stone-600 mb-1">
                {activityType === 'kid_chore'
                  ? 'Nama Tugas / Kebiasaan'
                  : 'Nama Kegiatan / Agenda'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  activityType === 'kid_chore'
                    ? 'Contoh: Merapikan mainan & membaca buku'
                    : 'Contoh: Imunisasi / Bayar Listrik / Kerja Bakti'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-stone-600 mb-1">
                Untuk Siapa
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
              >
                {memberList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.role === 'kid' ? 'Anak' : 'Orang Tua'})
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
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-2.5 py-2.5 text-xs font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              {activityType === 'kid_chore' && (
                <div className="col-span-1">
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">
                    Poin
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={rewardPoints}
                    onChange={(e) => setRewardPoints(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-2.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] py-2.5 px-4 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 3. GRID UTAMA: Kiri Daftar Agenda/Tugas (8 Kolom) & Kanan Anggota Keluarga (4 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Bar Filter & Navigasi Tanggal Cepat */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setViewFilter('selected_date')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  viewFilter === 'selected_date'
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                }`}
              >
                Per Tanggal
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('upcoming')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                  viewFilter === 'upcoming'
                    ? 'bg-[#3B665A] text-white'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                }`}
              >
                Mendatang
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('chores')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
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
                  onClick={() => setSelectedDate(todayStr)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    selectedDate === todayStr
                      ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#2F5249]'
                      : 'bg-white border-stone-200/80 text-stone-600'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(tomorrowStr)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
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
                  className="rounded-xl border border-stone-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 focus:border-[#4D7C72] focus:outline-none"
                />
              </div>
            )}
          </div>

          {displayedActivities.length === 0 ? (
            <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-1.5">
              <CalendarHeart
                className="h-8 w-8 text-stone-300 mx-auto"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-stone-700">
                Belum ada agenda atau tugas di tampilan ini
              </p>
              <p className="text-xs font-normal text-stone-500">
                Gunakan tombol &ldquo;Generate Rutinitas Anak&rdquo; atau tambahkan kegiatan baru.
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
                        ? 'bg-[#F8F7F4] border-stone-200/60'
                        : 'bg-white border-stone-200/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(act)}
                      className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                    >
                      {act.is_completed ? (
                        <CheckCircle2 className="h-5 w-5 text-[#3B665A] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-300 hover:text-[#3B665A] shrink-0 mt-0.5" />
                      )}

                      <div>
                        <p
                          className={`text-sm font-medium ${
                            act.is_completed
                              ? 'line-through text-stone-400'
                              : 'text-stone-800'
                          }`}
                        >
                          {act.title}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-normal text-stone-500">
                            <UserCheck className="h-3 w-3 text-[#3B665A]" />
                            {getMemberName(act.assigned_to)}
                          </span>

                          <span className="text-[11px] text-stone-300">•</span>

                          <span className="text-[11px] font-normal text-stone-500">
                            {formatDateIndo(act.scheduled_date)}
                          </span>

                          {isChore && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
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
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Anggota Ruang Keluarga & Perolehan Bintang */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-stone-800">
                  Anggota {profile.familyName}
                </h2>
                <p className="text-[11px] font-normal text-stone-500">
                  Terhubung dalam satu ruang
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {memberList.map((member) => {
                const earned = pointsByMember[member.id] || 0;
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between rounded-2xl bg-[#F8F7F4] px-3.5 py-2.5 border border-stone-200/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF3EF] text-xs font-semibold text-[#2F5249] shrink-0">
                        {member.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-stone-800 truncate">
                          {member.full_name}{' '}
                          {member.id === profile.memberId && (
                            <span className="text-[10px] font-normal text-stone-400">
                              (Anda)
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] font-normal text-stone-500">
                          {member.role === 'kid' ? 'Anak' : 'Orang Tua / Admin'}
                        </p>
                      </div>
                    </div>

                    {earned > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 px-2 py-0.5 text-[10px] font-medium shrink-0">
                        <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                        {earned}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {profile.inviteCode && (
              <div className="pt-3 border-t border-stone-100">
                <p className="text-[11px] font-normal text-stone-500 mb-1.5">
                  Kode Undangan Keluarga
                </p>
                <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#F3F7F5] border border-[#CFE2DB] px-3 py-2">
                  <span className="font-mono text-xs sm:text-sm font-semibold tracking-widest text-[#2F5249]">
                    {profile.inviteCode}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-[#2F5249] border border-stone-200 hover:bg-stone-50 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3 w-3 text-[#3B665A]" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareCode}
                      title="Bagikan kode undangan"
                      className="p-1.5 rounded-lg bg-white text-[#2F5249] border border-stone-200 hover:bg-stone-50 cursor-pointer"
                    >
                      <Share2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white border border-rose-200/80 px-4 py-3 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </div>

      {/* MODAL GENERATOR RUTINITAS ANAK PEKANAN */}
      {showRoutineModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <Wand2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-stone-800">
                    Generator Rutinitas Anak Pekanan
                  </h3>
                  <p className="text-xs font-normal text-stone-500">
                    Isi jadwal pembiasaan harian hingga akhir pekan ini
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRoutineModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateKidRoutines} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Pilih Anggota Keluarga
                </label>
                <select
                  value={targetKidId}
                  onChange={(e) => setTargetKidId(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                >
                  {memberList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.role === 'kid' ? 'Anak' : 'Orang Tua'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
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
                              : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          <p className="text-xs font-medium">{info.label}</p>
                          <p className="text-[10px] font-normal text-stone-500 mt-0.5">
                            {info.desc}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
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
                            : 'bg-white border-stone-200/75 hover:bg-[#F8F7F4]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-stone-800">
                            {tpl.title}
                          </p>
                          <p className="text-[10px] font-normal text-stone-500 mt-0.5">
                            {tpl.categoryLabel} •{' '}
                            {tpl.frequency === 'daily'
                              ? 'Setiap Hari'
                              : tpl.frequency === 'weekdays'
                              ? 'Senin–Jumat'
                              : 'Akhir Pekan'}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 px-2.5 py-0.5 text-[10px] font-medium shrink-0">
                          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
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
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Terapkan Jadwal Pekanan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}