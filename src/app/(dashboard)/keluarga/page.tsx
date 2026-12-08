'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { supabase } from '@/lib/supabase/client';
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

export default function KeluargaPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [members, setMembers] = useState<FamilyMemberItem[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);

  // Filter & Tanggal
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewFilter, setViewFilter] = useState<'selected_date' | 'upcoming' | 'chores'>('selected_date');

  // Form Tambah Jadwal / Tugas Anak
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<'schedule' | 'kid_chore'>('schedule');
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(todayStr);
  const [rewardPoints, setRewardPoints] = useState<string>('10');

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) {
      const parsed: MemberProfile = JSON.parse(raw);
      setProfile(parsed);
      setAssignedTo(parsed.memberId);

      // Ambil daftar anggota keluarga (dengan cache lokal sebagai fallback saat offline)
      const cachedMembers = localStorage.getItem(`sakeena_members_${parsed.familyId}`);
      if (cachedMembers) {
        setMembers(JSON.parse(cachedMembers));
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
            }
          });
      }
    }
  }, []);

  const familyId = profile?.familyId || '';

  // Query Reaktif dari IndexedDB Lokal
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

  // Hitung total poin bintang anak dari tugas yang sudah selesai
  const totalEarnedPoints = allActivities
    .filter((act) => act.activity_type === 'kid_chore' && act.is_completed)
    .reduce((sum, act) => sum + Number(act.reward_points || 0), 0);

  // Filter daftar tampilan
  const displayedActivities = allActivities.filter((act) => {
    if (viewFilter === 'chores') {
      return act.activity_type === 'kid_chore';
    }
    if (viewFilter === 'upcoming') {
      return act.scheduled_date >= todayStr;
    }
    return act.scheduled_date === selectedDate;
  });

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
    syncEngine.syncAll(profile.familyId);
  };

  const handleToggleComplete = async (activity: LocalFamilyActivity) => {
    if (!profile) return;
    await localDB.family_activities.update(activity.id, {
      is_completed: !activity.is_completed,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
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
    setTimeout(() => setCopiedCode(false), 2000);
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
    const dateObj = new Date(dateStr + 'T00:00:00');
    return dateObj.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Header & Kartu Akumulasi Poin Anak */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Jadwal & Tugas Keluarga
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Sinkronkan agenda rumah tangga dan latih kebiasaan baik anak.
          </p>
        </div>

        {/* Badge Total Bintang Anak */}
        <div className="inline-flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 border border-amber-200/80 self-start sm:self-auto">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-white shadow-2xs">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Poin Bintang Terkumpul
            </p>
            <p className="text-lg font-extrabold text-amber-950 leading-tight">
              {totalEarnedPoints} <span className="text-xs font-semibold">Bintang</span>
            </p>
          </div>
        </div>
      </div>

      {/* Form Tambah Jadwal / Tugas Anak */}
      <form
        onSubmit={handleAddActivity}
        className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActivityType('schedule')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activityType === 'schedule'
                ? 'bg-teal-700 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Agenda / Jadwal Keluarga</span>
          </button>

          <button
            type="button"
            onClick={() => setActivityType('kid_chore')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activityType === 'kid_chore'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            <span>Tugas Anak (Berpoin)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              {activityType === 'kid_chore' ? 'Nama Tugas / Kebiasaan' : 'Nama Kegiatan / Agenda'}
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
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Untuk Siapa
            </label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              {members.length > 0 ? (
                members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.role === 'kid' ? 'Anak' : 'Orang Tua'})
                  </option>
                ))
              ) : (
                <option value={profile.memberId}>{profile.fullName}</option>
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-2">
            <div className={activityType === 'kid_chore' ? 'col-span-1' : 'col-span-2'}>
              <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
              />
            </div>

            {activityType === 'kid_chore' && (
              <div className="col-span-1">
                <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                  Poin
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={rewardPoints}
                  onChange={(e) => setRewardPoints(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 px-4 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan</span>
            </button>
          </div>
        </div>
      </form>

      {/* Grid Utama: Kiri Daftar Agenda/Tugas, Kanan Direktori Anggota Keluarga */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri (8 Kolom): Daftar Jadwal & Tugas */}
        <div className="lg:col-span-8 space-y-4">
          {/* Bar Filter & Pemilih Tanggal */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewFilter('selected_date')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  viewFilter === 'selected_date'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                Per Tanggal
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('upcoming')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  viewFilter === 'upcoming'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                Mendatang
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('chores')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  viewFilter === 'chores'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                Semua Tugas Anak
              </button>
            </div>

            {viewFilter === 'selected_date' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 focus:border-teal-600 focus:outline-none"
              />
            )}
          </div>

          {/* List Item */}
          {displayedActivities.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-stone-200 p-10 text-center">
              <CalendarHeart className="h-8 w-8 text-stone-300 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-stone-700">
                Belum ada agenda atau tugas di tampilan ini
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Tambahkan jadwal kegiatan keluarga atau tugas harian anak melalui form di atas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayedActivities.map((act) => {
                const isChore = act.activity_type === 'kid_chore';
                return (
                  <div
                    key={act.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-4 border transition-all ${
                      act.is_completed
                        ? 'bg-stone-50/90 border-stone-200/70'
                        : 'bg-white border-stone-200/90 shadow-2xs'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(act)}
                      className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                    >
                      {act.is_completed ? (
                        <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-300 hover:text-teal-600 shrink-0 mt-0.5" />
                      )}

                      <div>
                        <p
                          className={`text-sm font-bold ${
                            act.is_completed
                              ? 'line-through text-stone-400'
                              : 'text-stone-900'
                          }`}
                        >
                          {act.title}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500">
                            <UserCheck className="h-3 w-3 text-teal-700" />
                            {getMemberName(act.assigned_to)}
                          </span>

                          <span className="text-[11px] text-stone-400">•</span>

                          <span className="text-[11px] font-medium text-stone-500">
                            {formatDateIndo(act.scheduled_date)}
                          </span>

                          {isChore && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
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
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kolom Kanan (4 Kolom): Anggota Ruang Keluarga & Pengaturan Akun */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Anggota {profile.familyName}
                </h2>
                <p className="text-[11px] text-stone-500">
                  Terhubung dalam satu ruang
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {(members.length > 0
                ? members
                : [
                    {
                      id: profile.memberId,
                      full_name: profile.fullName,
                      role: profile.role,
                    },
                  ]
              ).map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-2xl bg-[#FAF8F5] px-3.5 py-2.5 border border-stone-200/70"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800">
                      {member.full_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-800">
                        {member.full_name}{' '}
                        {member.id === profile.memberId && (
                          <span className="text-[10px] font-normal text-stone-400">
                            (Anda)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {member.role === 'kid' ? 'Anak' : 'Orang Tua / Admin'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Kotak Kode Undangan */}
            {profile.inviteCode && (
              <div className="mt-4 pt-4 border-t border-stone-100">
                <p className="text-[11px] font-medium text-stone-500 mb-1.5">
                  Kode Undangan Keluarga
                </p>
                <div className="flex items-center justify-between rounded-xl bg-teal-50/70 border border-teal-200/80 px-3 py-2">
                  <span className="font-mono text-sm font-bold tracking-widest text-teal-900">
                    {profile.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 border border-teal-200 hover:bg-teal-50 cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tombol Keluar Akun */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
}