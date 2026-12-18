'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Fire,
  HandHeart,
  Heart,
  House,
  Lock,
  Moon,
  Plant,
  Plus,
  Quotes,
  ShieldCheck,
  Smiley,
  Sparkle,
  Sun,
  Trash,
  Trophy,
  Users,
  ForkKnife,
  X,
} from '@phosphor-icons/react';

type PillarKey = 'all' | 'ibadah' | 'keluarga' | 'sosial' | 'ketenangan';
type MoodKey = 'tenang' | 'bersyukur' | 'semangat' | 'lelah' | 'butuh_doa';
type MainTab = 'journal' | 'badges';

interface HabitItem {
  id: string;
  family_id: string | null;
  member_id: string | null;
  pillar: Exclude<PillarKey, 'all'>;
  title: string;
  icon_name: string;
  is_private: boolean;
  sort_order: number;
}

interface HabitLog {
  id: string;
  family_id: string;
  member_id: string;
  habit_id: string;
  log_date: string;
}

interface DailyCheckin {
  id?: string;
  family_id: string;
  member_id: string;
  checkin_date: string;
  mood: MoodKey;
  gratitude_note: string;
  share_gratitude: boolean;
  is_udzur_day: boolean;
}

interface BadgeDefinition {
  code: string;
  title: string;
  description: string;
  category: 'Istiqomah' | 'Mawaddah' | 'Ketenangan';
  target: number;
  tone: string;
}

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
}

const CACHE_HABITS_KEY = 'sakeena_tracker_habits_v1';
const CACHE_LOGS_KEY = 'sakeena_tracker_logs_v1';
const CACHE_CHECKINS_KEY = 'sakeena_tracker_checkins_v1';
const CACHE_BADGES_KEY = 'sakeena_tracker_badges_v1';

const PILLAR_META: Record<
  Exclude<PillarKey, 'all'>,
  { label: string; dot: string; badgeBg: string; badgeText: string }
> = {
  ibadah: {
    label: 'Ibadah',
    dot: 'bg-emerald-600',
    badgeBg: 'bg-emerald-50/90',
    badgeText: 'text-emerald-800',
  },
  keluarga: {
    label: 'Keluarga',
    dot: 'bg-amber-600',
    badgeBg: 'bg-amber-50/90',
    badgeText: 'text-amber-800',
  },
  sosial: {
    label: 'Kebaikan',
    dot: 'bg-sky-600',
    badgeBg: 'bg-sky-50/90',
    badgeText: 'text-sky-800',
  },
  ketenangan: {
    label: 'Ketenangan',
    dot: 'bg-teal-600',
    badgeBg: 'bg-teal-50/90',
    badgeText: 'text-teal-800',
  },
};

const MOOD_OPTIONS: Array<{ key: MoodKey; emoji: string; label: string }> = [
  { key: 'tenang', emoji: '🌿', label: 'Tenang' },
  { key: 'bersyukur', emoji: '🤲', label: 'Bersyukur' },
  { key: 'semangat', emoji: '☀️', label: 'Semangat' },
  { key: 'lelah', emoji: '😮‍💨', label: 'Lelah' },
  { key: 'butuh_doa', emoji: '🤍', label: 'Butuh Doa' },
];

const FALLBACK_HABITS: HabitItem[] = [
  {
    id: '11111111-1111-4111-8111-000000000001',
    family_id: null,
    member_id: null,
    pillar: 'ibadah',
    title: 'Sholat 5 waktu tepat waktu / berjamaah',
    icon_name: 'moon',
    is_private: false,
    sort_order: 1,
  },
  {
    id: '11111111-1111-4111-8111-000000000002',
    family_id: null,
    member_id: null,
    pillar: 'ibadah',
    title: 'Membaca Zikir Pagi atau Zikir Petang',
    icon_name: 'sparkles',
    is_private: false,
    sort_order: 2,
  },
  {
    id: '11111111-1111-4111-8111-000000000003',
    family_id: null,
    member_id: null,
    pillar: 'ibadah',
    title: 'Tilawah Al-Qur’an minimal 1 halaman',
    icon_name: 'book',
    is_private: false,
    sort_order: 3,
  },
  {
    id: '11111111-1111-4111-8111-000000000004',
    family_id: null,
    member_id: null,
    pillar: 'keluarga',
    title: 'Mengucap terima kasih & apresiasi ke pasangan',
    icon_name: 'heart',
    is_private: false,
    sort_order: 4,
  },
  {
    id: '11111111-1111-4111-8111-000000000005',
    family_id: null,
    member_id: null,
    pillar: 'keluarga',
    title: 'Makan bersama keluarga tanpa gawai',
    icon_name: 'utensils',
    is_private: false,
    sort_order: 5,
  },
  {
    id: '11111111-1111-4111-8111-000000000006',
    family_id: null,
    member_id: null,
    pillar: 'keluarga',
    title: 'Mendampingi anak belajar, bermain, atau bercerita',
    icon_name: 'smile',
    is_private: false,
    sort_order: 6,
  },
  {
    id: '11111111-1111-4111-8111-000000000007',
    family_id: null,
    member_id: null,
    pillar: 'sosial',
    title: 'Sedekah harian / sedekah subuh',
    icon_name: 'handHeart',
    is_private: true,
    sort_order: 7,
  },
  {
    id: '11111111-1111-4111-8111-000000000008',
    family_id: null,
    member_id: null,
    pillar: 'sosial',
    title: 'Mendoakan kebaikan orang tua & keluarga',
    icon_name: 'users',
    is_private: false,
    sort_order: 8,
  },
  {
    id: '11111111-1111-4111-8111-000000000009',
    family_id: null,
    member_id: null,
    pillar: 'sosial',
    title: 'Meringankan pekerjaan rumah tanpa diminta',
    icon_name: 'home',
    is_private: false,
    sort_order: 9,
  },
  {
    id: '11111111-1111-4111-8111-000000000010',
    family_id: null,
    member_id: null,
    pillar: 'ketenangan',
    title: 'Menahan amarah & merespons dengan lembut',
    icon_name: 'shield',
    is_private: true,
    sort_order: 10,
  },
  {
    id: '11111111-1111-4111-8111-000000000011',
    family_id: null,
    member_id: null,
    pillar: 'ketenangan',
    title: 'Olahraga ringan / jalan kaki & cukup minum',
    icon_name: 'sun',
    is_private: false,
    sort_order: 11,
  },
];

const BADGE_CATALOG: BadgeDefinition[] = [
  {
    code: 'first_step',
    title: 'Langkah Pertama',
    description: 'Mencatat amal kebaikan perdana di Sakeena Tracker',
    category: 'Istiqomah',
    target: 1,
    tone: 'text-emerald-700 bg-emerald-100/70',
  },
  {
    code: 'week_light',
    title: 'Pekan Penuh Cahaya',
    description: 'Menjaga jejak istiqomah selama 7 hari berturut-turut',
    category: 'Istiqomah',
    target: 7,
    tone: 'text-amber-700 bg-amber-100/70',
  },
  {
    code: 'month_istiqomah',
    title: 'Istiqomah 30 Hari',
    description: 'Merawat kebiasaan baik secara konsisten selama 30 hari',
    category: 'Istiqomah',
    target: 30,
    tone: 'text-teal-700 bg-teal-100/70',
  },
  {
    code: 'gratitude_partner',
    title: 'Sahabat Syukur',
    description: '10 kali mengucap terima kasih & apresiasi ke pasangan',
    category: 'Mawaddah',
    target: 10,
    tone: 'text-rose-700 bg-rose-100/70',
  },
  {
    code: 'warm_table',
    title: 'Meja Makan Hangat',
    description: '7 kali makan bersama keluarga tanpa gawai',
    category: 'Mawaddah',
    target: 7,
    tone: 'text-orange-700 bg-orange-100/70',
  },
  {
    code: 'generous_hand',
    title: 'Tangan di Atas',
    description: '15 kali mencatat sedekah harian / sedekah subuh',
    category: 'Ketenangan',
    target: 15,
    tone: 'text-sky-700 bg-sky-100/70',
  },
  {
    code: 'gentle_heart',
    title: 'Hati yang Lapang',
    description: '7 kali melatih sabar & merespons dengan lembut',
    category: 'Ketenangan',
    target: 7,
    tone: 'text-indigo-700 bg-indigo-100/70',
  },
  {
    code: 'twenty_five_deeds',
    title: 'Taman Kebaikan',
    description: 'Mengumpulkan total 25 catatan kebaikan di rumah',
    category: 'Ketenangan',
    target: 25,
    tone: 'text-[#2F5249] bg-[#DCEAE3]',
  },
];

const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function triggerHaptic(ms = 12) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function getLocalDateStr(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getPastDate(daysAgo: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d;
}

function getPastDateStr(daysAgo: number): string {
  return getLocalDateStr(getPastDate(daysAgo));
}

function calculateGracefulStreak(
  activeDatesSet: Set<string>,
  udzurDatesSet: Set<string>
): { streak: number; isGraceProtected: boolean } {
  let streak = 0;
  let graceUsedInWindow = 0;
  let isGraceProtected = false;

  for (let i = 0; i < 120; i++) {
    const dateKey = getPastDateStr(i);
    if (activeDatesSet.has(dateKey)) {
      streak += 1;
      graceUsedInWindow = 0;
    } else if (udzurDatesSet.has(dateKey)) {
      continue;
    } else if (i === 0) {
      continue;
    } else if (graceUsedInWindow < 1) {
      graceUsedInWindow += 1;
      if (i === 1) isGraceProtected = true;
    } else {
      break;
    }
  }

  return { streak, isGraceProtected };
}

function renderHabitIcon(iconName: string) {
  const props = { size: 17, weight: 'duotone' as const };
  switch (iconName) {
    case 'moon':
      return <Moon {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'utensils':
      return <ForkKnife {...props} />;
    case 'smile':
      return <Smiley {...props} />;
    case 'handHeart':
      return <HandHeart {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'home':
      return <House {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'sun':
      return <Sun {...props} />;
    default:
      return <Sparkle {...props} />;
  }
}

export default function SakeenaTrackerPage() {
  const [profile, setProfile] = useState<MemberProfile>({
    memberId: 'local-user',
    familyId: 'local-family',
    fullName: 'Keluarga Sakeena',
  });

  const [habits, setHabits] = useState<HabitItem[]>(FALLBACK_HABITS);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [checkins, setCheckins] = useState<DailyCheckin[]>([]);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);

  const [mainTab, setMainTab] = useState<MainTab>('journal');
  const [activePillar, setActivePillar] = useState<PillarKey>('all');
  const [selectedMood, setSelectedMood] = useState<MoodKey>('tenang');
  const [gratitudeNote, setGratitudeNote] = useState<string>('');
  const [shareGratitude, setShareGratitude] = useState<boolean>(true);
  const [isUdzurToday, setIsUdzurToday] = useState<boolean>(false);
  const [savingCheckin, setSavingCheckin] = useState<boolean>(false);

  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newHabitTitle, setNewHabitTitle] = useState<string>('');
  const [newHabitPillar, setNewHabitPillar] =
    useState<Exclude<PillarKey, 'all'>>('keluarga');
  const [newHabitPrivate, setNewHabitPrivate] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const todayStr = useMemo(() => getLocalDateStr(), []);
  const hasHydratedCheckinRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const fetchRemoteTrackerData = useCallback(
    async (resolved: MemberProfile) => {
      if (
        !resolved.familyId ||
        resolved.familyId === 'local-family' ||
        !resolved.memberId ||
        resolved.memberId === 'local-user'
      ) {
        return;
      }

      const since60Days = getPastDateStr(60);

      const [
        { data: remoteHabits, error: habitsErr },
        { data: remoteLogs, error: logsErr },
        { data: remoteCheckins, error: checkinsErr },
        { data: remoteBadges },
      ] = await Promise.all([
        supabase
          .from('sakeena_habits')
          .select('*')
          .eq('is_active', true)
          .or(`family_id.is.null,family_id.eq.${resolved.familyId}`)
          .order('sort_order', { ascending: true }),
        supabase
          .from('sakeena_habit_logs')
          .select('*')
          .eq('family_id', resolved.familyId)
          .gte('log_date', since60Days),
        supabase
          .from('sakeena_daily_checkins')
          .select('*')
          .eq('family_id', resolved.familyId)
          .gte('checkin_date', since60Days),
        supabase
          .from('sakeena_member_badges')
          .select('badge_code')
          .eq('member_id', resolved.memberId),
      ]);

      if (habitsErr || logsErr || checkinsErr) {
        const msg =
          habitsErr?.message || logsErr?.message || checkinsErr?.message;
        if (msg) showToast(`Gagal sinkronisasi: ${msg}`);
      }

      if (remoteHabits && remoteHabits.length > 0) {
        const filtered = (remoteHabits as HabitItem[]).filter(
          (h) => !h.is_private || !h.member_id || h.member_id === resolved.memberId
        );
        setHabits(filtered.length > 0 ? filtered : FALLBACK_HABITS);
        localStorage.setItem(CACHE_HABITS_KEY, JSON.stringify(filtered));
      }

      if (remoteLogs) {
        setLogs(remoteLogs as HabitLog[]);
        localStorage.setItem(CACHE_LOGS_KEY, JSON.stringify(remoteLogs));
      }

      if (remoteCheckins) {
        const typedCheckins = remoteCheckins as DailyCheckin[];
        setCheckins(typedCheckins);
        localStorage.setItem(CACHE_CHECKINS_KEY, JSON.stringify(typedCheckins));

        const mineToday = typedCheckins.find(
          (c) =>
            c.member_id === resolved.memberId && c.checkin_date === todayStr
        );
        if (mineToday && !hasHydratedCheckinRef.current) {
          hasHydratedCheckinRef.current = true;
          setSelectedMood(mineToday.mood);
          setGratitudeNote(mineToday.gratitude_note || '');
          setShareGratitude(mineToday.share_gratitude);
          setIsUdzurToday(mineToday.is_udzur_day);
        }
      }

      if (remoteBadges) {
        const codes = remoteBadges.map((b) => b.badge_code);
        setUnlockedBadges(codes);
        localStorage.setItem(CACHE_BADGES_KEY, JSON.stringify(codes));
      }
    },
    [todayStr, showToast]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const cachedHabits = localStorage.getItem(CACHE_HABITS_KEY);
    const cachedLogs = localStorage.getItem(CACHE_LOGS_KEY);
    const cachedCheckins = localStorage.getItem(CACHE_CHECKINS_KEY);
    const cachedBadges = localStorage.getItem(CACHE_BADGES_KEY);

    if (cachedHabits) {
      try {
        const parsed = JSON.parse(cachedHabits);
        if (Array.isArray(parsed) && parsed.length > 0) setHabits(parsed);
      } catch {}
    }
    if (cachedLogs) {
      try {
        setLogs(JSON.parse(cachedLogs));
      } catch {}
    }
    if (cachedCheckins) {
      try {
        setCheckins(JSON.parse(cachedCheckins));
      } catch {}
    }
    if (cachedBadges) {
      try {
        setUnlockedBadges(JSON.parse(cachedBadges));
      } catch {}
    }

    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
    let isCancelled = false;

    const initTracker = async () => {
      let resolved: MemberProfile = {
        memberId: 'local-user',
        familyId: 'local-family',
        fullName: 'Keluarga Sakeena',
      };

      const memberRaw = localStorage.getItem('sakeena_member_profile');
      if (memberRaw) {
        try {
          const m = JSON.parse(memberRaw);
          resolved = {
            memberId: m.memberId || resolved.memberId,
            familyId: m.familyId || resolved.familyId,
            fullName: m.fullName || resolved.fullName,
          };
        } catch {}
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && !isCancelled) {
        const { data: member } = await supabase
          .from('family_members')
          .select('id, family_id, full_name')
          .eq('id', user.id)
          .maybeSingle();

        if (member?.family_id) {
          resolved = {
            memberId: member.id,
            familyId: member.family_id,
            fullName: member.full_name || resolved.fullName,
          };
        }
      }

      if (isCancelled) return;
      setProfile(resolved);

      if (cachedCheckins) {
        try {
          const parsed: DailyCheckin[] = JSON.parse(cachedCheckins);
          const todayEntry = parsed.find(
            (c) =>
              c.member_id === resolved.memberId && c.checkin_date === todayStr
          );
          if (todayEntry) {
            setSelectedMood(todayEntry.mood);
            setGratitudeNote(todayEntry.gratitude_note || '');
            setShareGratitude(todayEntry.share_gratitude);
            setIsUdzurToday(todayEntry.is_udzur_day);
          }
        } catch {}
      }

      if (
        !resolved.familyId ||
        resolved.familyId === 'local-family' ||
        !resolved.memberId ||
        resolved.memberId === 'local-user'
      ) {
        return;
      }

      await fetchRemoteTrackerData(resolved);

      if (isCancelled) return;

      realtimeChannel = supabase
        .channel(`sakeena-tracker-${resolved.familyId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'sakeena_habit_logs',
            filter: `family_id=eq.${resolved.familyId}`,
          },
          () => {
            fetchRemoteTrackerData(resolved);
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'sakeena_daily_checkins',
            filter: `family_id=eq.${resolved.familyId}`,
          },
          () => {
            fetchRemoteTrackerData(resolved);
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'sakeena_habits',
          },
          () => {
            fetchRemoteTrackerData(resolved);
          }
        )
        .subscribe();
    };

    initTracker();

    return () => {
      isCancelled = true;
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [todayStr, fetchRemoteTrackerData]);

  const myLogs = useMemo(
    () => logs.filter((l) => l.member_id === profile.memberId),
    [logs, profile.memberId]
  );

  const myTodayCompletedHabitIds = useMemo(() => {
    return new Set(
      myLogs.filter((l) => l.log_date === todayStr).map((l) => l.habit_id)
    );
  }, [myLogs, todayStr]);

  const myCheckins = useMemo(
    () => checkins.filter((c) => c.member_id === profile.memberId),
    [checkins, profile.memberId]
  );

  const { streak, isGraceProtected, badgeProgressMap, last7Days } =
    useMemo(() => {
      const activeDates = new Set<string>();
      const udzurDates = new Set<string>();

      myLogs.forEach((l) => activeDates.add(l.log_date));
      myCheckins.forEach((c) => {
        if (c.is_udzur_day) {
          udzurDates.add(c.checkin_date);
        } else {
          activeDates.add(c.checkin_date);
        }
      });

      const { streak: currentStreak, isGraceProtected: grace } =
        calculateGracefulStreak(activeDates, udzurDates);

      const countByHabit = (habitId: string) =>
        myLogs.filter((l) => l.habit_id === habitId).length;

      const progress: Record<string, number> = {
        first_step: myLogs.length > 0 ? 1 : 0,
        week_light: currentStreak,
        month_istiqomah: currentStreak,
        gratitude_partner: countByHabit('11111111-1111-4111-8111-000000000004'),
        warm_table: countByHabit('11111111-1111-4111-8111-000000000005'),
        generous_hand: countByHabit('11111111-1111-4111-8111-000000000007'),
        gentle_heart: countByHabit('11111111-1111-4111-8111-000000000010'),
        twenty_five_deeds: myLogs.length,
      };

      const weekArr = Array.from({ length: 7 }, (_, idx) => {
        const daysAgo = 6 - idx;
        const dObj = getPastDate(daysAgo);
        const key = getLocalDateStr(dObj);
        return {
          key,
          dayLabel: DAY_SHORT_ID[dObj.getDay()],
          dateNum: dObj.getDate(),
          isToday: daysAgo === 0,
          isActive: activeDates.has(key),
          isUdzur: udzurDates.has(key),
        };
      });

      return {
        streak: currentStreak,
        isGraceProtected: grace,
        badgeProgressMap: progress,
        last7Days: weekArr,
      };
    }, [myLogs, myCheckins]);

  useEffect(() => {
    const newlyUnlocked: BadgeDefinition[] = [];
    for (const badge of BADGE_CATALOG) {
      const currentVal = badgeProgressMap[badge.code] || 0;
      if (currentVal >= badge.target && !unlockedBadges.includes(badge.code)) {
        newlyUnlocked.push(badge);
      }
    }

    if (newlyUnlocked.length === 0) return;

    const nextCodes = [
      ...unlockedBadges,
      ...newlyUnlocked.map((b) => b.code),
    ];
    setUnlockedBadges(nextCodes);
    localStorage.setItem(CACHE_BADGES_KEY, JSON.stringify(nextCodes));

    showToast(`Lencana terbuka: ${newlyUnlocked[0].title}`);

    if (
      profile.familyId !== 'local-family' &&
      profile.memberId !== 'local-user'
    ) {
      supabase
        .from('sakeena_member_badges')
        .upsert(
          newlyUnlocked.map((b) => ({
            family_id: profile.familyId,
            member_id: profile.memberId,
            badge_code: b.code,
          })),
          { onConflict: 'member_id,badge_code' }
        )
        .then(() => {});
    }
  }, [badgeProgressMap, unlockedBadges, profile, showToast]);

  const handleToggleHabit = async (habit: HabitItem) => {
    const isAlreadyDone = myTodayCompletedHabitIds.has(habit.id);
    triggerHaptic(isAlreadyDone ? 8 : 18);

    if (isAlreadyDone) {
      const nextLogs = logs.filter(
        (l) =>
          !(
            l.member_id === profile.memberId &&
            l.habit_id === habit.id &&
            l.log_date === todayStr
          )
      );
      setLogs(nextLogs);
      localStorage.setItem(CACHE_LOGS_KEY, JSON.stringify(nextLogs));

      if (
        profile.familyId !== 'local-family' &&
        profile.memberId !== 'local-user'
      ) {
        const { error } = await supabase
          .from('sakeena_habit_logs')
          .delete()
          .eq('member_id', profile.memberId)
          .eq('habit_id', habit.id)
          .eq('log_date', todayStr);

        if (error) {
          showToast(`Gagal sinkron hapus: ${error.message}`);
        }
      }
    } else {
      const newLog: HabitLog = {
        id: crypto.randomUUID(),
        family_id: profile.familyId,
        member_id: profile.memberId,
        habit_id: habit.id,
        log_date: todayStr,
      };
      const nextLogs = [...logs, newLog];
      setLogs(nextLogs);
      localStorage.setItem(CACHE_LOGS_KEY, JSON.stringify(nextLogs));

      if (
        profile.familyId !== 'local-family' &&
        profile.memberId !== 'local-user'
      ) {
        const { error } = await supabase.from('sakeena_habit_logs').upsert(
          {
            family_id: profile.familyId,
            member_id: profile.memberId,
            habit_id: habit.id,
            log_date: todayStr,
          },
          { onConflict: 'member_id,habit_id,log_date' }
        );

        if (error) {
          showToast(`Gagal simpan ke server: ${error.message}`);
        }
      }
    }
  };

  const handleSaveDailyCheckin = async (overrideUdzur?: boolean) => {
    triggerHaptic(10);
    const udzurVal =
      typeof overrideUdzur === 'boolean' ? overrideUdzur : isUdzurToday;
    setIsUdzurToday(udzurVal);
    setSavingCheckin(true);

    const entry: DailyCheckin = {
      family_id: profile.familyId,
      member_id: profile.memberId,
      checkin_date: todayStr,
      mood: selectedMood,
      gratitude_note: gratitudeNote.trim(),
      share_gratitude: shareGratitude,
      is_udzur_day: udzurVal,
    };

    const nextCheckins = [
      ...checkins.filter(
        (c) =>
          !(c.member_id === profile.memberId && c.checkin_date === todayStr)
      ),
      entry,
    ];
    setCheckins(nextCheckins);
    localStorage.setItem(CACHE_CHECKINS_KEY, JSON.stringify(nextCheckins));

    if (
      profile.familyId !== 'local-family' &&
      profile.memberId !== 'local-user'
    ) {
      const { error } = await supabase
        .from('sakeena_daily_checkins')
        .upsert(entry, {
          onConflict: 'member_id,checkin_date',
        });

      if (error) {
        setSavingCheckin(false);
        showToast(`Gagal simpan catatan ke server: ${error.message}`);
        return;
      }
    }

    setSavingCheckin(false);
    showToast(
      typeof overrideUdzur === 'boolean'
        ? udzurVal
          ? 'Mode Jeda / Udzur aktif'
          : 'Mode Jeda dinonaktifkan'
        : 'Refleksi harian tersimpan & tersinkron'
    );
  };

  const handleCreateCustomHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newHabitTitle.trim();
    if (!cleanTitle) return;
    triggerHaptic(14);

    const created: HabitItem = {
      id: crypto.randomUUID(),
      family_id: profile.familyId,
      member_id: newHabitPrivate ? profile.memberId : null,
      pillar: newHabitPillar,
      title: cleanTitle,
      icon_name: 'sparkles',
      is_private: newHabitPrivate,
      sort_order: habits.length + 1,
    };

    const nextHabits = [...habits, created];
    setHabits(nextHabits);
    localStorage.setItem(CACHE_HABITS_KEY, JSON.stringify(nextHabits));
    setNewHabitTitle('');
    setShowAddModal(false);
    showToast('Kebiasaan baru ditambahkan');

    if (
      profile.familyId !== 'local-family' &&
      profile.memberId !== 'local-user'
    ) {
      const { error } = await supabase.from('sakeena_habits').insert({
        id: created.id,
        family_id: profile.familyId,
        member_id: newHabitPrivate ? profile.memberId : null,
        pillar: created.pillar,
        title: created.title,
        icon_name: created.icon_name,
        is_private: created.is_private,
        sort_order: created.sort_order,
        is_active: true,
      });

      if (error) {
        showToast(`Gagal simpan kebiasaan ke server: ${error.message}`);
      }
    }
  };

  const handleDeleteCustomHabit = async (habitId: string) => {
    triggerHaptic(10);
    const nextHabits = habits.filter((h) => h.id !== habitId);
    setHabits(nextHabits);
    localStorage.setItem(CACHE_HABITS_KEY, JSON.stringify(nextHabits));
    showToast('Kebiasaan dihapus');

    if (
      profile.familyId !== 'local-family' &&
      profile.memberId !== 'local-user'
    ) {
      const { error } = await supabase
        .from('sakeena_habits')
        .delete()
        .eq('id', habitId);

      if (error) {
        showToast(`Gagal hapus di server: ${error.message}`);
      }
    }
  };

  const visibleHabits = useMemo(() => {
    if (activePillar === 'all') return habits;
    return habits.filter((h) => h.pillar === activePillar);
  }, [habits, activePillar]);

  const todayDoneCount = myTodayCompletedHabitIds.size;
  const totalHabitCount = habits.length;
  const progressPercent =
    totalHabitCount > 0
      ? Math.min(100, Math.round((todayDoneCount / totalHabitCount) * 100))
      : 0;

  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;

  const gardenStage = useMemo(() => {
    if (progressPercent === 0) return 'Benih Ketenangan';
    if (progressPercent <= 35) return 'Tunas Kebaikan';
    if (progressPercent <= 75) return 'Rimbun & Mekar';
    return 'Taman Penuh Cahaya';
  }, [progressPercent]);

  const partnerSharedGratitude = useMemo(() => {
    return checkins.filter(
      (c) =>
        c.checkin_date === todayStr &&
        c.member_id !== profile.memberId &&
        c.share_gratitude &&
        c.gratitude_note
    );
  }, [checkins, todayStr, profile.memberId]);

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {/* Subtle Pill Toast */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-stone-900/90 backdrop-blur-md text-white px-4 py-2 text-xs font-medium shadow-lg">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero Banner Seragam */}
      <section className="rounded-[26px] bg-gradient-to-br from-[#4D7C6E] to-[#3B665A] text-white p-5 sm:p-7 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Kiri: Judul, Subjudul, & Tombol Aksi */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2">
              <Link
                href="/beranda"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors md:hidden"
                aria-label="Kembali ke Beranda"
              >
                <ArrowLeft size={16} weight="bold" />
              </Link>
              <p className="text-xs font-medium text-emerald-100/90">
                {formattedToday} • {gardenStage}
              </p>
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Jejak Sakinah & Amal Harian
              </h1>
              <p className="text-xs sm:text-sm text-emerald-50/85 mt-1">
                Rawat kebiasaan ibadah, kehangatan keluarga, dan catatan syukur
                harian bersama.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setShowAddModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-emerald-50 px-4 py-2 text-xs font-semibold text-[#2F5249] shadow-2xs transition-colors cursor-pointer active:scale-95"
              >
                <Plus size={14} weight="bold" />
                <span>Tambah Amal Baru</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveDailyCheckin(!isUdzurToday)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer border active:scale-95 ${
                  isUdzurToday
                    ? 'bg-amber-300 text-stone-900 border-amber-300'
                    : 'bg-white/12 hover:bg-white/20 text-white border-white/20'
                }`}
              >
                <span>
                  {isUdzurToday ? '✓ Mode Jeda Aktif' : 'Mode Jeda / Udzur'}
                </span>
              </button>
            </div>
          </div>

          {/* Kanan: Kartu Ringkasan Progres & Istiqomah */}
          <div className="lg:col-span-5 rounded-2xl bg-white/12 backdrop-blur-xs border border-white/20 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex items-center justify-center shrink-0">
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 84 84">
                    <circle
                      cx="42"
                      cy="42"
                      r={ringRadius}
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="7"
                      fill="none"
                    />
                    <circle
                      cx="42"
                      cy="42"
                      r={ringRadius}
                      stroke="#A7F3D0"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className="absolute text-[11px] font-bold tabular-nums">
                    {progressPercent}%
                  </span>
                </div>

                <div>
                  <p className="text-[11px] text-emerald-100/80">
                    Capaian Hari Ini
                  </p>
                  <p className="text-lg font-bold tabular-nums leading-tight">
                    {todayDoneCount}/{totalHabitCount}{' '}
                    <span className="text-xs font-normal text-emerald-100/80">
                      Amal
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 border border-amber-200/30 px-2.5 py-1 text-xs font-semibold text-amber-200 tabular-nums">
                  <Fire size={14} weight="fill" />
                  <span>{streak} Hari</span>
                </div>
                <p className="text-[10px] text-emerald-100/75 mt-1">
                  {isGraceProtected ? 'Perisai aktif' : 'Istiqomah terjaga'}
                </p>
              </div>
            </div>

            {/* Strip 7 Hari Terakhir */}
            <div className="pt-2.5 border-t border-white/15 grid grid-cols-7 gap-1 text-center">
              {last7Days.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-emerald-100/75">
                    {d.dayLabel}
                  </span>
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[10.5px] font-semibold tabular-nums transition-all ${
                      d.isActive
                        ? 'bg-white text-[#2F5249]'
                        : d.isUdzur
                        ? 'bg-amber-300 text-stone-900'
                        : d.isToday
                        ? 'ring-1 ring-white text-white bg-white/15'
                        : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {d.isActive ? <Check size={12} weight="bold" /> : d.dateNum}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bar Tab Utama */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setMainTab('journal');
          }}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            mainTab === 'journal'
              ? 'bg-white text-[#2F5249] border border-stone-200/80 shadow-2xs'
              : 'text-stone-500 border border-transparent hover:bg-white/60 hover:text-stone-700'
          }`}
        >
          <Plant size={15} weight="duotone" className="text-[#3B665A]" />
          <span>Lembar Kebaikan & Syukur</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setMainTab('badges');
          }}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            mainTab === 'badges'
              ? 'bg-white text-[#2F5249] border border-stone-200/80 shadow-2xs'
              : 'text-stone-500 border border-transparent hover:bg-white/60 hover:text-stone-700'
          }`}
        >
          <Trophy size={15} weight="duotone" className="text-amber-600" />
          <span>Lencana Istiqomah</span>
          <span className="rounded-full bg-[#EBF3EF] px-2 py-0.5 text-[10px] font-bold text-[#2F5249] tabular-nums">
            {unlockedBadges.length}/{BADGE_CATALOG.length}
          </span>
        </button>
      </div>

      {mainTab === 'journal' ? (
        /* Grid 2 Kolom Desktop PC: Kiri Checklist (8 col), Kanan Jurnal Syukur (4 col) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Kolom Kiri: Lembar Checklist Organik */}
          <section className="lg:col-span-8 rounded-[26px] bg-white border border-stone-200/75 overflow-hidden shadow-2xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-5 pt-4 pb-3 border-b border-stone-100">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'ibadah', label: 'Ibadah' },
                  { key: 'keluarga', label: 'Keluarga' },
                  { key: 'sosial', label: 'Kebaikan' },
                  { key: 'ketenangan', label: 'Ketenangan' },
                ] as const
              ).map((tab) => {
                const active = activePillar === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setActivePillar(tab.key);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#3B665A] text-white'
                        : 'text-stone-500 hover:bg-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-stone-100">
              {visibleHabits.map((habit) => {
                const checked = myTodayCompletedHabitIds.has(habit.id);
                const isCustom = Boolean(habit.family_id);
                const meta = PILLAR_META[habit.pillar];

                return (
                  <div
                    key={habit.id}
                    onClick={() => handleToggleHabit(habit)}
                    className={`group flex items-center justify-between gap-3.5 px-5 py-3.5 transition-colors cursor-pointer select-none active:scale-[0.995] ${
                      checked ? 'bg-[#F5FAF7]/80' : 'hover:bg-stone-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        aria-label={habit.title}
                        className={`flex h-6 w-6 items-center justify-center rounded-full transition-all shrink-0 ${
                          checked
                            ? 'bg-[#3B665A] text-white scale-105'
                            : 'border-[1.5px] border-stone-300 bg-white group-hover:border-[#3B665A]'
                        }`}
                      >
                        {checked && <Check size={13} weight="bold" />}
                      </button>

                      <div className="min-w-0">
                        <p
                          className={`text-[13.5px] sm:text-sm font-medium leading-snug transition-colors ${
                            checked
                              ? 'text-stone-400 line-through decoration-stone-300'
                              : 'text-stone-800'
                          }`}
                        >
                          {habit.title}
                        </p>

                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.badgeBg} ${meta.badgeText}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
                            />
                            {meta.label}
                          </span>

                          {habit.is_private && (
                            <span className="inline-flex items-center gap-0.5 text-[10.5px] text-stone-400">
                              <Lock size={11} weight="fill" />
                              <span>Pribadi</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                          checked
                            ? 'text-[#3B665A]/55'
                            : 'text-stone-400 group-hover:text-[#3B665A]'
                        }`}
                      >
                        {renderHabitIcon(habit.icon_name)}
                      </span>

                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomHabit(habit.id)}
                          title="Hapus kebiasaan"
                          className="p-1.5 rounded-full text-stone-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kolom Kanan: Kartu Jurnal Syukur & Suasana Hati */}
          <section className="lg:col-span-4 rounded-[26px] bg-[#FCFBF7] p-5 border border-stone-200/80 shadow-2xs space-y-4 lg:sticky lg:top-8">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-800">
                Catatan Syukur & Suasana Hati
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Satu kalimat syukur menutup hari dengan lapang
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {MOOD_OPTIONS.map((m) => {
                const active = selectedMood === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setSelectedMood(m.key);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#3B665A] text-white shadow-2xs'
                        : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <textarea
                rows={3}
                value={gratitudeNote}
                onChange={(e) => setGratitudeNote(e.target.value)}
                placeholder="Alhamdulillah hari ini bersyukur karena..."
                className="w-full resize-none rounded-2xl bg-white px-4 py-3 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 border border-stone-200/80 focus:border-[#3B665A] focus:outline-none"
              />

              <div className="flex flex-col gap-2.5">
                <label className="inline-flex items-center gap-2 text-xs text-stone-500 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={shareGratitude}
                    onChange={(e) => setShareGratitude(e.target.checked)}
                    className="rounded border-stone-300 text-[#3B665A] focus:ring-[#3B665A]"
                  />
                  <span>Tampilkan ke pasangan</span>
                </label>

                <button
                  type="button"
                  disabled={savingCheckin}
                  onClick={() => handleSaveDailyCheckin()}
                  className="w-full rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2.5 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  {savingCheckin ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </div>

            {partnerSharedGratitude.length > 0 && (
              <div className="rounded-2xl bg-[#F4EFE6] p-4 flex items-start gap-3">
                <Quotes
                  size={16}
                  weight="fill"
                  className="text-[#8C5A3C] shrink-0 mt-0.5"
                />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-[#8C5A3C]">
                    Syukur Pasangan Hari Ini
                  </p>
                  {partnerSharedGratitude.map((item, idx) => (
                    <p
                      key={idx}
                      className="text-xs sm:text-sm text-stone-700 leading-relaxed"
                    >
                      “{item.gratitude_note}”
                    </p>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Koleksi Lencana: 3 Kolom di Desktop PC */
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {BADGE_CATALOG.map((badge) => {
            const current = Math.min(
              badge.target,
              badgeProgressMap[badge.code] || 0
            );
            const isUnlocked =
              unlockedBadges.includes(badge.code) || current >= badge.target;
            const pct = Math.round((current / badge.target) * 100);

            return (
              <div
                key={badge.code}
                className={`rounded-[24px] p-5 transition-all border ${
                  isUnlocked
                    ? 'bg-white border-[#3B665A]/30 shadow-2xs'
                    : 'bg-white/60 border-stone-200/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl shrink-0 ${
                        isUnlocked
                          ? badge.tone
                          : 'bg-stone-100 text-stone-400'
                      }`}
                    >
                      <Trophy size={20} weight="duotone" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-stone-800">
                        {badge.title}
                      </p>
                      <span className="text-[11px] text-stone-400">
                        {badge.category}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      isUnlocked
                        ? 'bg-[#EBF3EF] text-[#2F5249]'
                        : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {isUnlocked ? 'Diraih' : `${current}/${badge.target}`}
                  </span>
                </div>

                <p className="text-xs text-stone-500 mt-3 leading-relaxed">
                  {badge.description}
                </p>

                {!isUnlocked && (
                  <div className="mt-3 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-[#3B665A]/75 transition-all duration-500"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Modal Tambah Kebiasaan Kustom */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleCreateCustomHabit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-800">
                Tambah Amal Kebaikan
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Nama Kebiasaan
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Murajaah hafalan bareng anak"
                value={newHabitTitle}
                onChange={(e) => setNewHabitTitle(e.target.value)}
                className="w-full rounded-2xl bg-[#F8F7F4] px-4 py-3 text-sm text-stone-800 border border-stone-200 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Pilar Sakinah
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: 'ibadah', label: 'Ibadah' },
                    { key: 'keluarga', label: 'Keluarga' },
                    { key: 'sosial', label: 'Kebaikan' },
                    { key: 'ketenangan', label: 'Ketenangan' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setNewHabitPillar(opt.key);
                    }}
                    className={`rounded-xl py-2 px-3 text-xs font-semibold text-left transition-colors cursor-pointer ${
                      newHabitPillar === opt.key
                        ? 'bg-[#3B665A] text-white'
                        : 'bg-[#F8F7F4] text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={newHabitPrivate}
                onChange={(e) => setNewHabitPrivate(e.target.checked)}
                className="rounded border-stone-300 text-[#3B665A]"
              />
              <span>Simpan sebagai catatan pribadi (hanya untuk saya)</span>
            </label>

            <button
              type="submit"
              className="w-full rounded-full bg-[#3B665A] hover:bg-[#31554B] py-3 text-sm font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
            >
              Simpan Kebiasaan
            </button>
          </form>
        </div>
      )}
    </div>
  );
}