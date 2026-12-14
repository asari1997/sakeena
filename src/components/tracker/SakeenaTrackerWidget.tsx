'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, Check, Flame, Sprout } from 'lucide-react';

const CACHE_HABITS_KEY = 'sakeena_tracker_habits_v1';
const CACHE_LOGS_KEY = 'sakeena_tracker_logs_v1';
const CACHE_BADGES_KEY = 'sakeena_tracker_badges_v1';

interface MiniHabit {
  id: string;
  title: string;
}

interface MiniLog {
  habit_id: string;
  log_date: string;
}

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function SakeenaTrackerWidget() {
  const [habits, setHabits] = useState<MiniHabit[]>([]);
  const [todayDoneIds, setTodayDoneIds] = useState<Set<string>>(new Set());
  const [badgeCount, setBadgeCount] = useState<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const today = getTodayStr();

    try {
      const hRaw = localStorage.getItem(CACHE_HABITS_KEY);
      if (hRaw) {
        setHabits(JSON.parse(hRaw));
      } else {
        setHabits([
          {
            id: '11111111-1111-4111-8111-000000000001',
            title: 'Sholat 5 waktu tepat waktu / berjamaah',
          },
          {
            id: '11111111-1111-4111-8111-000000000002',
            title: 'Membaca Zikir Pagi atau Zikir Petang',
          },
          {
            id: '11111111-1111-4111-8111-000000000004',
            title: 'Mengucap terima kasih & apresiasi ke pasangan',
          },
        ]);
      }

      const lRaw = localStorage.getItem(CACHE_LOGS_KEY);
      if (lRaw) {
        const parsed: MiniLog[] = JSON.parse(lRaw);
        setTodayDoneIds(
          new Set(
            parsed.filter((l) => l.log_date === today).map((l) => l.habit_id)
          )
        );
      }

      const bRaw = localStorage.getItem(CACHE_BADGES_KEY);
      if (bRaw) {
        setBadgeCount(JSON.parse(bRaw).length);
      }
    } catch {
      // Abaikan jika cache kosong
    }
  }, []);

  const totalCount = habits.length || 11;
  const doneCount = todayDoneIds.size;
  const pct = Math.min(100, Math.round((doneCount / totalCount) * 100));

  return (
    <section className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-stone-800">
              Sakeena Tracker
            </h2>
            <p className="text-xs text-stone-500">
              {doneCount}/{totalCount} kebaikan hari ini ({pct}%)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
            <Flame className="h-3 w-3" />
            <span>Istiqomah</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#2F5249]">
            <Award className="h-3 w-3" />
            <span>{badgeCount}</span>
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
        <div
          style={{ width: `${pct}%` }}
          className="h-full rounded-full bg-[#3B665A] transition-all duration-300"
        />
      </div>

      {/* Pratinjau 3 Kebiasaan Utama */}
      <div className="space-y-1.5">
        {habits.slice(0, 3).map((item) => {
          const done = todayDoneIds.has(item.id);
          return (
            <Link
              key={item.id}
              href="/tracker"
              className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F7F4] hover:bg-[#EFF5F2] px-3 py-2 text-xs transition-colors"
            >
              <span
                className={`truncate ${
                  done ? 'text-[#2F5249] line-through' : 'text-stone-700'
                }`}
              >
                {item.title}
              </span>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full shrink-0 ${
                  done
                    ? 'bg-[#3B665A] text-white'
                    : 'border border-stone-300 bg-white'
                }`}
              >
                {done && <Check className="h-3 w-3" />}
              </span>
            </Link>
          );
        })}
      </div>

      <Link
        href="/tracker"
        className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#EBF3EF] hover:bg-[#DFECE6] py-2.5 text-xs font-semibold text-[#2F5249] transition-colors"
      >
        <span>Catat Kebaikan & Lihat Lencana</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}