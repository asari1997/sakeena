'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Baby,
  BookOpen,
  Calculator,
  Check,
  Clock,
  Compass,
  Feather,
  Handshake,
  Stack,
  Lock,
  Plus,
  MagnifyingGlass,
  SlidersHorizontal,
  ShieldWarning,
  Sparkle,
  Trash,
  LockOpen,
  Users,
  SpeakerHigh,
  SpeakerSlash,
} from '@phosphor-icons/react';
import { useGameSound } from '@/components/games/gameSound';
import {
  MEMORY_THEMES,
  MemoryDifficulty,
  MemoryMatchGame,
  MemoryThemeKey,
} from '@/components/games/MemoryMatchGame';
import {
  BoardPlayer,
  FamilySnakesGame,
  PLAYER_TOKENS,
} from '@/components/games/FamilySnakesGame';
import {
  TODDLER_CATEGORIES,
  ToddlerCategoryKey,
  ToddlerTapGame,
} from '@/components/games/ToddlerTapGame';
import {
  MATH_DIFFICULTY_LABELS,
  MATH_MODE_LABELS,
  MathDifficultyLevel,
  MathGardenGame,
  MathOperationMode,
} from '@/components/games/MathGardenGame';
import {
  LOGIC_DIFFICULTY_LABELS,
  LOGIC_MODE_LABELS,
  LogicDifficultyLevel,
  LogicPatternGame,
  LogicPatternMode,
} from '@/components/games/LogicPatternGame';
import {
  HIJAIYAH_MODE_LABELS,
  HijaiyahGame,
  HijaiyahGameMode,
} from '@/components/games/HijaiyahGame';
import HiddenSafari from '@/components/games/HiddenSafari';
import MontessoriSort from '@/components/games/MontessoriSort';
import SensoryZen from '@/components/games/SensoryZen';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

interface FamilyMemberItem {
  id: string;
  full_name: string;
  role: string;
}

interface StoredTimerSession {
  durationMinutes: number;
  endTimestamp: number;
}

type ActiveGameId =
  | 'lobby'
  | 'safari'
  | 'montessori'
  | 'sensory'
  | 'toddler'
  | 'hijaiyah'
  | 'math'
  | 'logic'
  | 'memory'
  | 'snakes';

type GameCategoryFilter =
  | 'all'
  | 'toddler_sensory'
  | 'montessori_logic'
  | 'learn_family';

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function formatSeconds(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function generateMathChallenge() {
  const a = Math.floor(Math.random() * 8) + 12;
  const b = Math.floor(Math.random() * 7) + 6;
  return { a, b, answer: a + b };
}

export default function GameKeluargaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activeGame, setActiveGame] = useState<ActiveGameId>('lobby');
  const [categoryFilter, setCategoryFilter] =
    useState<GameCategoryFilter>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const { soundEnabled, setSoundEnabled, sfx } = useGameSound();

  // --- STRICT ANTI-BYPASS SCREEN-TIME TIMER ---
  const [sessionMinutes, setSessionMinutes] = useState<number>(15);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(15 * 60);
  const [isTimeUp, setIsTimeUp] = useState<boolean>(false);

  // Modal Kunci Orang Tua
  const [showParentGate, setShowParentGate] = useState<boolean>(false);
  const [parentUnlocked, setParentUnlocked] = useState<boolean>(false);
  const [challenge, setChallenge] = useState(() => generateMathChallenge());
  const [parentAnswer, setParentAnswer] = useState<string>('');

  // Konfigurasi Game
  const [toddlerCategory, setToddlerCategory] =
    useState<ToddlerCategoryKey>('objects');
  const [hijaiyahMode, setHijaiyahMode] =
    useState<HijaiyahGameMode>('letters');
  const [mathMode, setMathMode] = useState<MathOperationMode>('add');
  const [mathDifficulty, setMathDifficulty] =
    useState<MathDifficultyLevel>('starter');
  const [logicMode, setLogicMode] = useState<LogicPatternMode>('sequence');
  const [logicDifficulty, setLogicDifficulty] =
    useState<LogicDifficultyLevel>('junior');
  const [memoryTheme, setMemoryTheme] = useState<MemoryThemeKey>('fruits');
  const [memoryDifficulty, setMemoryDifficulty] =
    useState<MemoryDifficulty>('easy');
  const [snakesPlayers, setSnakesPlayers] = useState<BoardPlayer[]>([]);
  const [newGuestName, setNewGuestName] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const saveSessionToStorage = useCallback(
    (familyId: string, mins: number, targetEndMs: number) => {
      const payload: StoredTimerSession = {
        durationMinutes: mins,
        endTimestamp: targetEndMs,
      };
      localStorage.setItem(
        `sakeena_game_timer_${familyId}`,
        JSON.stringify(payload)
      );
    },
    []
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const timerKey = `sakeena_game_timer_${parsed.familyId}`;
    const savedTimerRaw = localStorage.getItem(timerKey);
    const now = Date.now();

    if (savedTimerRaw) {
      try {
        const saved = JSON.parse(savedTimerRaw) as StoredTimerSession;
        const diffSec = Math.ceil((saved.endTimestamp - now) / 1000);
        setSessionMinutes(saved.durationMinutes || 15);
        setEndTimestamp(saved.endTimestamp);
        if (diffSec <= 0) {
          setRemainingSeconds(0);
          setIsTimeUp(true);
        } else {
          setRemainingSeconds(diffSec);
          setIsTimeUp(false);
        }
      } catch {
        const defaultEnd = now + 15 * 60 * 1000;
        setEndTimestamp(defaultEnd);
        saveSessionToStorage(parsed.familyId, 15, defaultEnd);
      }
    } else {
      const defaultEnd = now + 15 * 60 * 1000;
      setEndTimestamp(defaultEnd);
      saveSessionToStorage(parsed.familyId, 15, defaultEnd);
    }

    const cachedMembers = localStorage.getItem(
      `sakeena_members_${parsed.familyId}`
    );
    if (cachedMembers) {
      try {
        const list: FamilyMemberItem[] = JSON.parse(cachedMembers);
        const initialPlayers = list.slice(0, 4).map((m, idx) => ({
          id: m.id,
          name: m.full_name,
          pos: 1,
          tokenIdx: idx % PLAYER_TOKENS.length,
        }));
        if (initialPlayers.length >= 2) {
          setSnakesPlayers(initialPlayers);
          return;
        }
      } catch {
        // Fallback
      }
    }

    setSnakesPlayers([
      { id: parsed.memberId, name: parsed.fullName, pos: 1, tokenIdx: 0 },
      { id: 'player-2', name: 'Pasangan / Kakak', pos: 1, tokenIdx: 1 },
    ]);
  }, [saveSessionToStorage]);

  useEffect(() => {
    if (!endTimestamp) return;
    const tick = () => {
      const diffSec = Math.ceil((endTimestamp - Date.now()) / 1000);
      if (diffSec <= 0) {
        setRemainingSeconds(0);
        setIsTimeUp(true);
      } else {
        setRemainingSeconds(diffSec);
        setIsTimeUp(false);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endTimestamp]);

  const openParentGateModal = () => {
    triggerHaptic(8);
    setChallenge(generateMathChallenge());
    setParentAnswer('');
    setParentUnlocked(false);
    setShowParentGate(true);
  };

  const handleVerifyParentGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(parentAnswer) === challenge.answer) {
      triggerHaptic(12);
      setParentUnlocked(true);
      setParentAnswer('');
    } else {
      showToast('Jawaban belum tepat, khusus Ayah/Ibu');
    }
  };

  const handleApplyNewSession = (mins: number) => {
    if (!profile) return;
    triggerHaptic(12);
    const nextEnd = Date.now() + mins * 60 * 1000;
    setSessionMinutes(mins);
    setEndTimestamp(nextEnd);
    setRemainingSeconds(mins * 60);
    setIsTimeUp(false);
    setShowParentGate(false);
    setParentUnlocked(false);
    saveSessionToStorage(profile.familyId, mins, nextEnd);
    showToast(`Sesi baru ${mins} menit dimulai`);
  };

  const handleAddSnakesPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGuestName.trim();
    if (!trimmed || snakesPlayers.length >= 4) return;
    triggerHaptic(8);
    setSnakesPlayers((prev) => [
      ...prev,
      {
        id: `guest-${Date.now()}`,
        name: trimmed,
        pos: 1,
        tokenIdx: prev.length % PLAYER_TOKENS.length,
      },
    ]);
    setNewGuestName('');
  };

  const handleRemoveSnakesPlayer = (id: string) => {
    triggerHaptic(8);
    if (snakesPlayers.length <= 2) {
      showToast('Minimal 2 pemain untuk bermain bersama');
      return;
    }
    setSnakesPlayers((prev) =>
      prev
        .filter((p) => p.id !== id)
        .map((p, idx) => ({ ...p, tokenIdx: idx % PLAYER_TOKENS.length }))
    );
  };

  const startGame = (id: Exclude<ActiveGameId, 'lobby'>) => {
    triggerHaptic(10);
    setActiveGame(id);
  };

  const GAME_TITLES: Record<Exclude<ActiveGameId, 'lobby'>, string> = {
    safari: 'Safari Cari Hewan & Benda',
    montessori: 'Taman Montessori',
    sensory: 'Taman Sensori Tenang',
    toddler: 'Sentuh & Kenali',
    hijaiyah: 'Petualangan Hijaiyah',
    memory: 'Cocok Kartu Memori 3D',
    math: 'Berhitung Ceria Visual',
    logic: 'Detektif Pola & Bayangan',
    snakes: 'Ular Tangga Keluarga',
  };

  const showCategory = (cat: Exclude<GameCategoryFilter, 'all'>) =>
    categoryFilter === 'all' || categoryFilter === cat;

  if (!profile) return null;

  const isLowTime = remainingSeconds > 0 && remainingSeconds <= 120;
  const timerProgressPct = Math.min(
    100,
    Math.round((remainingSeconds / Math.max(1, sessionMinutes * 60)) * 100)
  );

  const isPlaying = activeGame !== 'lobby';

  return (
    <div
      className={
        isPlaying
          ? 'fixed inset-0 z-50 flex flex-col bg-[#F6F5F1] p-2 sm:p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] gap-2 overflow-hidden antialiased'
          : 'max-w-6xl mx-auto space-y-5 pb-28 md:pb-12 antialiased'
      }
    >
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#233E37] text-white px-4 py-2 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* LAYAR KUNCI WAKTU HABIS */}
      {isTimeUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#233E37]/96 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-[30px] bg-white p-6 sm:p-8 text-center shadow-2xl space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#EBF3EF] text-[#3B665A]">
              <Clock size={32} weight="duotone" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-stone-900">
                Waktunya Istirahat Mata
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Sesi bermain hari ini sudah selesai. Yuk kembalikan gawai ke
                Ayah atau Ibu, minum air putih, dan bermain bersama di luar
                layar!
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={openParentGateModal}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#3B665A] hover:bg-[#2F5249] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer active:scale-[0.98]"
              >
                <Lock size={16} weight="bold" />
                <span>Buka Kunci Orang Tua</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARENT GATE */}
      {showParentGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {parentUnlocked ? (
                  <LockOpen size={18} weight="bold" className="text-[#3B665A]" />
                ) : (
                  <ShieldWarning
                    size={18}
                    weight="bold"
                    className="text-[#B56E79]"
                  />
                )}
                <h3 className="text-sm font-bold text-stone-900">
                  {parentUnlocked
                    ? 'Atur Durasi Sesi Baru'
                    : 'Verifikasi Orang Tua'}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowParentGate(false)}
                className="text-xs font-semibold text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {!parentUnlocked ? (
              <form onSubmit={handleVerifyParentGate} className="space-y-3">
                <p className="text-xs text-stone-600">
                  Selesaikan hitungan berikut untuk membuka pengaturan waktu:
                </p>
                <div className="rounded-2xl bg-[#F6F5F1] p-3 text-center text-lg font-bold text-[#2F5249] tabular-nums">
                  {challenge.a} + {challenge.b} = ?
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    required
                    autoFocus
                    value={parentAnswer}
                    onChange={(e) => setParentAnswer(e.target.value)}
                    placeholder="Hasil..."
                    className="flex-1 min-h-[44px] rounded-full border border-stone-200 bg-[#F6F5F1] px-4 text-sm font-bold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-full bg-[#3B665A] hover:bg-[#2F5249] px-5 text-xs font-bold text-white cursor-pointer active:scale-95"
                  >
                    Lanjut
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-stone-600">
                  Pilih durasi sesi bermain berikutnya:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15, 20, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleApplyNewSession(mins)}
                      className={`rounded-full py-2.5 text-xs font-bold border transition-colors cursor-pointer active:scale-95 ${
                        sessionMinutes === mins
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-[#F6F5F1] text-stone-700 border-stone-200 hover:bg-[#EBF3EF]'
                      }`}
                    >
                      {mins} Menit
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOP BAR BERSIH & TERPADU DENGAN SCREEN-TIME TIMER */}
      <header
        className={
          isPlaying
            ? 'shrink-0 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/80 px-3 py-2 shadow-2xs'
            : 'sticky top-2 z-20 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/80 px-3.5 py-2.5 shadow-2xs'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeGame === 'lobby' ? (
              <Link
                href="/beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F5F1] hover:bg-stone-200/70 text-stone-700 transition-colors shrink-0"
              >
                <ArrowLeft size={16} weight="bold" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setActiveGame('lobby');
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F5F1] hover:bg-stone-200/70 px-3.5 py-2 text-xs font-bold text-stone-700 transition-colors cursor-pointer shrink-0 active:scale-95"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Etalase</span>
              </button>
            )}

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-stone-900 truncate">
                {activeGame === 'lobby'
                  ? 'Arena Bermain Keluarga'
                  : GAME_TITLES[activeGame]}
              </h1>
              {activeGame === 'lobby' && (
                <p className="hidden sm:block text-[11px] text-stone-500">
                  9 permainan edukasi bebas iklan • Ramah layar sentuh
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tombol Suara */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setSoundEnabled((s) => !s);
              }}
              title={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F5F1] hover:bg-stone-200/70 text-stone-700 transition-colors cursor-pointer active:scale-90"
            >
              {soundEnabled ? (
                <SpeakerHigh size={17} weight="bold" className="text-[#2F574D]" />
              ) : (
                <SpeakerSlash size={17} weight="bold" className="text-stone-400" />
              )}
            </button>

            {/* Pill Timer Screen-Time Terkunci */}
            <div
              className={`flex items-center gap-2.5 rounded-full border px-3 py-1.5 ${
                isLowTime
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-[#F6F5F1] border-stone-200/80 text-stone-800'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Clock
                  size={14}
                  weight="bold"
                  className={isLowTime ? 'text-amber-600' : 'text-[#2F574D]'}
                />
                <span className="text-xs sm:text-sm font-bold tabular-nums tracking-wide">
                  {formatSeconds(remainingSeconds)}
                </span>
              </div>

              <div className="hidden sm:block w-12 h-1.5 rounded-full bg-stone-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isLowTime ? 'bg-amber-500' : 'bg-[#2F574D]'
                  }`}
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>

              <button
                type="button"
                onClick={openParentGateModal}
                title="Pengaturan Timer (Khusus Orang Tua)"
                className="inline-flex items-center gap-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-700 cursor-pointer active:scale-95"
              >
                <SlidersHorizontal size={12} weight="bold" />
                <span className="hidden sm:inline">Atur</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ETALASE GAME */}
      {activeGame === 'lobby' && (
        <div className="space-y-5">
          {/* FILTER KATEGORI */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'all', label: 'Semua Game (9)' },
              { id: 'montessori_logic', label: 'Montessori & Eksplorasi' },
              { id: 'toddler_sensory', label: 'Balita & Sensori' },
              { id: 'learn_family', label: 'Belajar & Keluarga' },
            ].map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setCategoryFilter(tab.id as GameCategoryFilter);
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-[#2F574D] text-white'
                      : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* GRID KARTU ETALASE */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. SAFARI CARI HEWAN & BENDA */}
            {showCategory('montessori_logic') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-[#7EA698] p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl border border-emerald-100">
                      🦁
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-bold">
                        Baru
                      </span>
                      <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                        3–8 Thn
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Safari Cari Hewan & Benda
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Temukan hewan & benda tersembunyi di Hutan Nusantara,
                      Kebun Panen, dan Ruang Keluarga dengan petunjuk suara.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Hutan', 'Kebun', 'Rumah'].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F6F5F1] border border-stone-200/70 px-2.5 py-1 text-[10px] font-semibold text-stone-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('safari')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2F574D] hover:bg-[#23423A] text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Compass size={15} weight="bold" />
                  <span>Mulai Petualangan</span>
                </button>
              </div>
            )}

            {/* 2. TAMAN MONTESSORI */}
            {showCategory('montessori_logic') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-[#7EA698] p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF5F1] text-2xl border border-[#D4E6DD]">
                      🪵
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-bold">
                        Baru
                      </span>
                      <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                        2–6 Thn
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Taman Montessori
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Susun Menara Ukuran (Pink Tower), pilah habitat hewan
                      darat/air, dan cocokkan siluet bayangan.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Menara Ukuran', 'Klasifikasi', 'Bayangan'].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F6F5F1] border border-stone-200/70 px-2.5 py-1 text-[10px] font-semibold text-stone-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('montessori')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2F574D] hover:bg-[#23423A] text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Stack size={15} weight="bold" />
                  <span>Main Montessori</span>
                </button>
              </div>
            )}

            {/* 3. TAMAN SENSORI TENANG */}
            {showCategory('toddler_sensory') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-sky-300 p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-2xl border border-sky-100">
                      🫧
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-bold">
                        Baru
                      </span>
                      <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                        1.5–7 Thn
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Taman Sensori Tenang
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Ruang bermain bebas skor & tanpa gagal: pecahkan gelembung
                      air lembut atau ikuti cahaya kunang-kunang.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Gelembung Air', 'Kunang-Kunang', 'Tanpa Skor'].map(
                      (tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[#F6F5F1] border border-stone-200/70 px-2.5 py-1 text-[10px] font-semibold text-stone-600"
                        >
                          {tag}
                        </span>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('sensory')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-sky-700 hover:bg-sky-800 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Feather size={15} weight="bold" />
                  <span>Masuk Taman Sensori</span>
                </button>
              </div>
            )}

            {/* 4. SENTUH & KENALI (BALITA) */}
            {showCategory('toddler_sensory') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-amber-300 p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-2xl border border-amber-100">
                      {TODDLER_CATEGORIES[toddlerCategory].icon}
                    </div>
                    <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                      2–4 Thn
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Sentuh & Kenali
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Kartu 2×2 besar untuk mengenal benda, warna, dan suara
                      hewan.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {(
                      Object.keys(TODDLER_CATEGORIES) as ToddlerCategoryKey[]
                    ).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setToddlerCategory(key);
                        }}
                        className={`rounded-full py-1.5 px-2 text-[11px] font-bold border transition-colors cursor-pointer ${
                          toddlerCategory === key
                            ? 'bg-amber-50 border-amber-400 text-amber-900'
                            : 'bg-[#F6F5F1] border-stone-200/70 text-stone-600'
                        }`}
                      >
                        {TODDLER_CATEGORIES[key].name}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('toddler')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Baby size={15} weight="bold" />
                  <span>Main Sentuh & Kenali</span>
                </button>
              </div>
            )}

            {/* 5. PETUALANGAN HIJAIYAH */}
            {showCategory('learn_family') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-emerald-300 p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      dir="rtl"
                      lang="ar"
                      className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-900 text-2xl font-bold border border-emerald-100"
                    >
                      بَ
                    </div>
                    <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                      3–8 Thn
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Petualangan Hijaiyah
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Tebak huruf Hijaiyah, tanda baca harakat, dan bentuk
                      sambung.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {(
                      Object.keys(HIJAIYAH_MODE_LABELS) as HijaiyahGameMode[]
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setHijaiyahMode(m);
                        }}
                        className={`rounded-full py-1.5 px-2 text-[11px] font-bold border transition-colors cursor-pointer ${
                          hijaiyahMode === m
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                            : 'bg-[#F6F5F1] border-stone-200/70 text-stone-600'
                        }`}
                      >
                        {HIJAIYAH_MODE_LABELS[m].label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('hijaiyah')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <BookOpen size={15} weight="bold" />
                  <span>Main Hijaiyah</span>
                </button>
              </div>
            )}

            {/* 6. COCOK KARTU MEMORI 3D */}
            {showCategory('montessori_logic') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-[#8AB0A2] p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF3EF] text-2xl border border-[#D4E6DD]">
                      {MEMORY_THEMES[memoryTheme].icon}
                    </div>
                    <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                      3–8 Thn
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Cocok Kartu Memori 3D
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Latih daya ingat visual dengan pasangan kartu tema buah,
                      hewan, atau Hijaiyah.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    {(Object.keys(MEMORY_THEMES) as MemoryThemeKey[]).map(
                      (key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            triggerHaptic(6);
                            setMemoryTheme(key);
                          }}
                          className={`flex-1 rounded-full py-1.5 px-2 text-[11px] font-bold border transition-colors cursor-pointer ${
                            memoryTheme === key
                              ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249]'
                              : 'bg-[#F6F5F1] border-stone-200/70 text-stone-600'
                          }`}
                        >
                          {MEMORY_THEMES[key].name}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setMemoryDifficulty((d) =>
                          d === 'easy' ? 'medium' : 'easy'
                        );
                      }}
                      className="rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-bold text-stone-700 cursor-pointer tabular-nums"
                      title="Ganti jumlah kartu"
                    >
                      {memoryDifficulty === 'easy' ? '12x' : '16x'}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('memory')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#2F5249] text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Sparkle size={15} weight="fill" />
                  <span>Main Cocok Kartu</span>
                </button>
              </div>
            )}

            {/* 7. BERHITUNG CERIA VISUAL */}
            {showCategory('learn_family') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-teal-300 p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-2xl border border-teal-100">
                      🍓
                    </div>
                    <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                      4–8 Thn
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Berhitung Ceria Visual
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Belajar penjumlahan dan pengurangan lewat ilustrasi buah &
                      bunga kebun.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    {(Object.keys(MATH_MODE_LABELS) as MathOperationMode[]).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            triggerHaptic(6);
                            setMathMode(m);
                          }}
                          className={`flex-1 rounded-full py-1.5 px-2 text-[11px] font-bold border transition-colors cursor-pointer ${
                            mathMode === m
                              ? 'bg-teal-50 border-teal-600 text-teal-900'
                              : 'bg-[#F6F5F1] border-stone-200/70 text-stone-600'
                          }`}
                        >
                          {MATH_MODE_LABELS[m].label}
                        </button>
                      )
                    )}
                    <select
                      aria-label="Level berhitung"
                      value={mathDifficulty}
                      onChange={(e) =>
                        setMathDifficulty(e.target.value as MathDifficultyLevel)
                      }
                      className="rounded-full border border-stone-200 bg-stone-100 px-2.5 py-1.5 text-[10px] font-bold text-stone-700 cursor-pointer"
                    >
                      {(
                        Object.keys(
                          MATH_DIFFICULTY_LABELS
                        ) as MathDifficultyLevel[]
                      ).map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {MATH_DIFFICULTY_LABELS[lvl].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('math')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-teal-700 hover:bg-teal-800 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Calculator size={15} weight="bold" />
                  <span>Main Berhitung</span>
                </button>
              </div>
            )}

            {/* 8. DETEKTIF POLA & BAYANGAN */}
            {showCategory('montessori_logic') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-indigo-300 p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-2xl border border-indigo-100">
                      🔍
                    </div>
                    <span className="rounded-full bg-stone-100 text-stone-600 px-2.5 py-0.5 text-[10px] font-semibold">
                      4–9 Thn
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Detektif Pola & Bayangan
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Lengkapi deret pola berulang dan pecahkan teka-teki siluet
                      bentuk.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    {(Object.keys(LOGIC_MODE_LABELS) as LogicPatternMode[]).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            triggerHaptic(6);
                            setLogicMode(m);
                          }}
                          className={`flex-1 rounded-full py-1.5 px-2 text-[11px] font-bold border transition-colors cursor-pointer ${
                            logicMode === m
                              ? 'bg-indigo-50 border-indigo-600 text-indigo-900'
                              : 'bg-[#F6F5F1] border-stone-200/70 text-stone-600'
                          }`}
                        >
                          {LOGIC_MODE_LABELS[m].label}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setLogicDifficulty((d) =>
                          d === 'junior' ? 'senior' : 'junior'
                        );
                      }}
                      className="rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-bold text-stone-700 cursor-pointer"
                    >
                      {LOGIC_DIFFICULTY_LABELS[logicDifficulty].label}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('logic')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <MagnifyingGlass size={15} weight="bold" />
                  <span>Main Detektif Pola</span>
                </button>
              </div>
            )}

            {/* 9. ULAR TANGGA KELUARGA */}
            {showCategory('learn_family') && (
              <div className="rounded-[26px] bg-white border border-stone-200/80 hover:border-[#D9A7B0] p-5 flex flex-col justify-between gap-4 transition-all">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-2xl border border-rose-100">
                      🎲
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-800 px-2.5 py-0.5 text-[10px] font-bold">
                      <Users size={12} weight="bold" />
                      <span>2–4 Pemain</span>
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Ular Tangga Keluarga
                    </h2>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      Main bergantian di 1 layar dengan dadu 3D & kartu cerita
                      kebaikan.
                    </p>
                  </div>

                  <div className="space-y-2 pt-0.5">
                    <div className="flex flex-wrap gap-1.5">
                      {snakesPlayers.map((p, idx) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F6] border border-stone-200/80 px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                        >
                          <span>
                            {PLAYER_TOKENS[idx % PLAYER_TOKENS.length].emoji}
                          </span>
                          <span className="max-w-[78px] truncate">{p.name}</span>
                          {snakesPlayers.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSnakesPlayer(p.id)}
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash size={11} weight="bold" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    {snakesPlayers.length < 4 && (
                      <form
                        onSubmit={handleAddSnakesPlayer}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={newGuestName}
                          onChange={(e) => setNewGuestName(e.target.value)}
                          placeholder="Tambah pemain..."
                          className="flex-1 min-w-0 min-h-[36px] rounded-full border border-stone-200 bg-[#F6F5F1] px-3 text-[11px] font-semibold text-stone-800 focus:bg-white focus:border-[#B56E79] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Tambah pemain"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F1EC] hover:bg-stone-200 text-stone-700 cursor-pointer shrink-0 active:scale-90"
                        >
                          <Plus size={14} weight="bold" />
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame('snakes')}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#B56E79] hover:bg-[#9E5964] text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Handshake size={15} weight="bold" />
                  <span>Main Bareng</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* KANVAS GAME AKTIF */}
      {isPlaying && (
        <main className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain">
          <div className="min-h-full w-full max-w-6xl mx-auto flex flex-col pb-4">
            {activeGame === 'safari' && <HiddenSafari />}
            {activeGame === 'montessori' && <MontessoriSort />}
            {activeGame === 'sensory' && <SensoryZen soundEnabled={soundEnabled} />}

            {activeGame === 'toddler' && (
              <ToddlerTapGame
                initialCategory={toddlerCategory}
                soundEnabled={soundEnabled}
                paused={isTimeUp}
                sfx={sfx}
                onExitLobby={() => setActiveGame('lobby')}
              />
            )}

            {activeGame === 'hijaiyah' && (
              <HijaiyahGame
                initialMode={hijaiyahMode}
                soundEnabled={soundEnabled}
                paused={isTimeUp}
                sfx={sfx}
                onExitLobby={() => setActiveGame('lobby')}
              />
            )}

            {activeGame === 'math' && (
              <MathGardenGame
                initialMode={mathMode}
                initialDifficulty={mathDifficulty}
                soundEnabled={soundEnabled}
                paused={isTimeUp}
                sfx={sfx}
                onExitLobby={() => setActiveGame('lobby')}
              />
            )}

            {activeGame === 'logic' && (
              <LogicPatternGame
                initialMode={logicMode}
                initialDifficulty={logicDifficulty}
                soundEnabled={soundEnabled}
                paused={isTimeUp}
                sfx={sfx}
                onExitLobby={() => setActiveGame('lobby')}
              />
            )}

            {activeGame === 'memory' && (
              <MemoryMatchGame
                theme={memoryTheme}
                difficulty={memoryDifficulty}
                paused={isTimeUp}
                sfx={sfx}
                onExitLobby={() => setActiveGame('lobby')}
              />
            )}

            {activeGame === 'snakes' && (
              <FamilySnakesGame
                initialPlayers={snakesPlayers}
                paused={isTimeUp}
                sfx={sfx}
              />
            )}
          </div>
        </main>
      )}
    </div>
  );
}