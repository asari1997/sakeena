'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Gamepad2,
  Sparkles,
  Users,
  Check,
  HeartHandshake,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  ChevronRight,
  ShieldAlert,
  Settings2,
  Baby,
  Calculator,
  Search,
  BookOpen,
} from 'lucide-react';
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
  | 'toddler'
  | 'hijaiyah'
  | 'math'
  | 'logic'
  | 'memory'
  | 'snakes';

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

  // Konfigurasi Game 1: Sentuh & Kenali (Balita)
  const [toddlerCategory, setToddlerCategory] =
    useState<ToddlerCategoryKey>('objects');

  // Konfigurasi Game 2: Petualangan Hijaiyah
  const [hijaiyahMode, setHijaiyahMode] =
    useState<HijaiyahGameMode>('letters');

  // Konfigurasi Game 3: Berhitung Ceria Visual
  const [mathMode, setMathMode] = useState<MathOperationMode>('add');
  const [mathDifficulty, setMathDifficulty] =
    useState<MathDifficultyLevel>('starter');

  // Konfigurasi Game 4: Detektif Pola & Bayangan
  const [logicMode, setLogicMode] = useState<LogicPatternMode>('sequence');
  const [logicDifficulty, setLogicDifficulty] =
    useState<LogicDifficultyLevel>('junior');

  // Konfigurasi Game 5: Memory Match
  const [memoryTheme, setMemoryTheme] = useState<MemoryThemeKey>('fruits');
  const [memoryDifficulty, setMemoryDifficulty] =
    useState<MemoryDifficulty>('easy');

  // Konfigurasi Game 6: Ular Tangga Keluarga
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
        // Fallback di bawah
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
    setChallenge(generateMathChallenge());
    setParentAnswer('');
    setParentUnlocked(false);
    setShowParentGate(true);
  };

  const handleVerifyParentGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(parentAnswer) === challenge.answer) {
      setParentUnlocked(true);
      setParentAnswer('');
    } else {
      showToast('Jawaban belum tepat, khusus Ayah/Ibu');
    }
  };

  const handleApplyNewSession = (mins: number) => {
    if (!profile) return;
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

  if (!profile) return null;

  const isLowTime = remainingSeconds > 0 && remainingSeconds <= 120;
  const timerProgressPct = Math.min(
    100,
    Math.round((remainingSeconds / Math.max(1, sessionMinutes * 60)) * 100)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* LAYAR KUNCI WAKTU HABIS */}
      {isTimeUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#233E37]/96 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-[30px] bg-white p-6 sm:p-8 text-center shadow-2xl space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#EBF3EF] text-[#3B665A]">
              <Clock className="h-8 w-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-stone-800">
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] py-3.5 px-5 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                <Lock className="h-4 w-4" />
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
                  <Unlock className="h-4 w-4 text-[#3B665A]" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-[#B56E79]" />
                )}
                <h3 className="text-sm font-bold text-stone-800">
                  {parentUnlocked
                    ? 'Atur Durasi Sesi Baru'
                    : 'Verifikasi Orang Tua'}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowParentGate(false)}
                className="text-xs font-medium text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {!parentUnlocked ? (
              <form onSubmit={handleVerifyParentGate} className="space-y-3">
                <p className="text-xs text-stone-600">
                  Selesaikan hitungan berikut untuk membuka pengaturan waktu:
                </p>
                <div className="rounded-2xl bg-[#F8F7F4] p-3 text-center text-lg font-bold text-[#2F5249]">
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
                    className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-semibold text-stone-800 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#3B665A] hover:bg-[#2F5249] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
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
                      className={`rounded-2xl py-2.5 text-xs font-bold border transition-colors cursor-pointer ${
                        sessionMinutes === mins
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-[#F8F7F4] text-stone-700 border-stone-200 hover:bg-[#EBF3EF]'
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

      {/* HEADER & INDIKATOR TIMER TERKUNCI */}
      <header className="rounded-[26px] bg-gradient-to-br from-[#2F5249] via-[#3F6B5F] to-[#5C867A] text-white p-4 sm:p-6 shadow-[0_14px_34px_-12px_rgba(35,62,55,0.28)]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center justify-between md:justify-start gap-3">
            <div className="flex items-center gap-2.5">
              {activeGame === 'lobby' ? (
                <Link
                  href="/beranda"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-medium text-white transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Beranda</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveGame('lobby')}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Lobi Game</span>
                </button>
              )}

              <div>
                <h1 className="text-base sm:text-xl font-semibold text-white tracking-tight">
                  Arena Bermain Keluarga
                </h1>
                <p className="text-[11px] sm:text-xs text-white/80">
                  Bebas iklan • Melatih logika & kebersamaan
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              title={soundEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
              className="md:hidden p-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3.5 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-emerald-200" />
                  <span>Suara Aktif</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-white/70" />
                  <span>Bisu</span>
                </>
              )}
            </button>

            <div
              className={`flex-1 md:flex-initial rounded-2xl border px-3.5 py-2 transition-colors ${
                isLowTime
                  ? 'bg-amber-500/25 border-amber-200/60'
                  : 'bg-black/15 border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-emerald-200 shrink-0" />
                  <div>
                    <span className="text-base sm:text-lg font-bold tabular-nums tracking-wider">
                      {formatSeconds(remainingSeconds)}
                    </span>
                    <span className="ml-2 text-[10px] font-medium text-white/75">
                      Sesi {sessionMinutes}m
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openParentGateModal}
                  title="Pengaturan Timer (Khusus Orang Tua)"
                  className="inline-flex items-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-[11px] font-medium text-white/95 cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>Atur</span>
                </button>
              </div>

              <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isLowTime ? 'bg-amber-300' : 'bg-emerald-300'
                  }`}
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* LOBI PEMILIHAN GAME (6 GAME MODULAR — 2 KOLOM x 3 BARIS) */}
      {activeGame === 'lobby' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          {/* KARTU GAME 1: SENTUH & KENALI (BALITA 2–4 TAHUN) */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-amber-300">
            <div>
              <div className="relative bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 p-5 sm:p-6 text-white overflow-hidden">
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <Baby className="h-3.5 w-3.5" />
                      <span>Balita 2 – 4 Tahun</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Sentuh & Kenali
                    </h2>
                    <p className="mt-1 text-xs text-white/90 leading-relaxed">
                      Tebak benda, warna, dan suara hewan dengan panduan suara
                      ramah.
                    </p>
                  </div>

                  <div className="flex h-13 w-13 rounded-2xl bg-white text-2xl items-center justify-center shadow-md shrink-0">
                    {TODDLER_CATEGORIES[toddlerCategory].icon}
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3">
                <label className="block text-xs font-semibold text-stone-600">
                  Pilih Topik Bermain
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    Object.keys(TODDLER_CATEGORIES) as ToddlerCategoryKey[]
                  ).map((key) => {
                    const active = toddlerCategory === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setToddlerCategory(key)}
                        className={`flex flex-col items-center gap-1 rounded-2xl p-2.5 border text-center transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-50 border-amber-500 text-amber-900 shadow-2xs scale-[1.02]'
                            : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        <span className="text-xl">
                          {TODDLER_CATEGORIES[key].icon}
                        </span>
                        <span className="text-[11px] font-semibold leading-tight">
                          {TODDLER_CATEGORIES[key].name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-[#FAF8F6] border border-stone-200/70 p-3 text-[11px] text-stone-600 leading-relaxed">
                  Kartu raksasa 2×2 dengan suara ucapan otomatis Bahasa
                  Indonesia, cocok didampingi Ayah/Ibu.
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('toddler')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <Baby className="h-4 w-4" />
                <span>Main Sentuh & Kenali</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KARTU GAME 2: PETUALANGAN HIJAIYAH (3–8 TAHUN) */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-emerald-400">
            <div>
              <div className="relative bg-gradient-to-br from-emerald-700 via-emerald-800 to-[#1F4238] p-5 sm:p-6 text-white overflow-hidden">
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Usia 3 – 8 Tahun</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Petualangan Hijaiyah
                    </h2>
                    <p className="mt-1 text-xs text-white/90 leading-relaxed">
                      Latih pengenalan huruf Hijaiyah, tanda baca harakat, dan
                      bentuk sambung.
                    </p>
                  </div>

                  <div
                    dir="rtl"
                    lang="ar"
                    className="flex h-13 w-13 rounded-2xl bg-white text-emerald-900 text-3xl font-bold items-center justify-center shadow-md shrink-0"
                  >
                    بَ
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3">
                <label className="block text-xs font-semibold text-stone-600">
                  Pilih Level Latihan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    Object.keys(HIJAIYAH_MODE_LABELS) as HijaiyahGameMode[]
                  ).map((m) => {
                    const active = hijaiyahMode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setHijaiyahMode(m)}
                        className={`rounded-2xl p-2.5 border text-center transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-emerald-700 text-emerald-950 shadow-2xs scale-[1.02]'
                            : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        <p className="text-xs font-bold leading-tight">
                          {HIJAIYAH_MODE_LABELS[m].label}
                        </p>
                        <p className="text-[10px] opacity-80 mt-0.5">
                          {HIJAIYAH_MODE_LABELS[m].ageDesc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-[#FAF8F6] border border-stone-200/70 p-3 text-[11px] text-stone-600 leading-relaxed">
                  {HIJAIYAH_MODE_LABELS[hijaiyahMode].desc} — dilengkapi suara
                  panduan interaktif sebagai persiapan mengaji Iqra.
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('hijaiyah')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Main Petualangan Hijaiyah</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KARTU GAME 3: COCOK KARTU MEMORI 3D */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-[#8AB0A2]">
            <div>
              <div
                className={`relative bg-gradient-to-br ${MEMORY_THEMES[memoryTheme].accent} p-5 sm:p-6 text-white overflow-hidden`}
              >
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <Sparkles className="h-3 w-3" />
                      <span>Usia 3 – 8 Tahun</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Cocok Kartu Memori 3D
                    </h2>
                    <p className="mt-1 text-xs text-white/85 leading-relaxed">
                      Latih fokus, daya ingat visual, dan kosakata Hijaiyah.
                    </p>
                  </div>

                  <div className="flex items-center -space-x-2 shrink-0">
                    <div className="h-13 w-11 rounded-2xl bg-white text-[#2F5249] text-xl font-bold flex items-center justify-center shadow-md -rotate-6">
                      {MEMORY_THEMES[memoryTheme].items[0].symbol}
                    </div>
                    <div className="h-13 w-11 rounded-2xl bg-[#F8F7F4] text-[#2F5249] text-xl font-bold flex items-center justify-center shadow-md rotate-6 border border-stone-200/60">
                      {MEMORY_THEMES[memoryTheme].items[1].symbol}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Pilih Tema Kartu
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(MEMORY_THEMES) as MemoryThemeKey[]).map(
                      (key) => {
                        const active = memoryTheme === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setMemoryTheme(key)}
                            className={`flex flex-col items-center gap-1 rounded-2xl p-2 border text-center transition-all cursor-pointer ${
                              active
                                ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249] shadow-2xs scale-[1.02]'
                                : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                            }`}
                          >
                            <span className="text-lg font-bold text-[#2F5249]">
                              {MEMORY_THEMES[key].icon}
                            </span>
                            <span className="text-[11px] font-semibold">
                              {MEMORY_THEMES[key].name}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Tingkat Kesulitan
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMemoryDifficulty('easy')}
                      className={`rounded-2xl p-2.5 border text-left transition-all cursor-pointer ${
                        memoryDifficulty === 'easy'
                          ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249]'
                          : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600'
                      }`}
                    >
                      <p className="text-xs font-bold">Mudah (12)</p>
                      <p className="text-[10px] opacity-80">6 pasangan</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMemoryDifficulty('medium')}
                      className={`rounded-2xl p-2.5 border text-left transition-all cursor-pointer ${
                        memoryDifficulty === 'medium'
                          ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249]'
                          : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600'
                      }`}
                    >
                      <p className="text-xs font-bold">Tantangan (16)</p>
                      <p className="text-[10px] opacity-80">8 pasangan</p>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('memory')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <Gamepad2 className="h-4 w-4" />
                <span>Main Cocok Kartu</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KARTU GAME 4: BERHITUNG CERIA VISUAL (4–8 TAHUN) */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-teal-300">
            <div>
              <div className="relative bg-gradient-to-br from-teal-600 via-emerald-600 to-[#2F5249] p-5 sm:p-6 text-white overflow-hidden">
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <Calculator className="h-3.5 w-3.5" />
                      <span>Usia 4 – 8 Tahun</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Berhitung Ceria Visual
                    </h2>
                    <p className="mt-1 text-xs text-white/90 leading-relaxed">
                      Belajar tambah dan kurang dengan menghitung buah & bunga
                      kebun.
                    </p>
                  </div>

                  <div className="flex h-13 w-13 rounded-2xl bg-white text-2xl items-center justify-center shadow-md shrink-0">
                    🍓
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Jenis Hitungan
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(MATH_MODE_LABELS) as MathOperationMode[]).map(
                      (m) => {
                        const active = mathMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMathMode(m)}
                            className={`rounded-2xl py-2 px-2.5 border text-center transition-all cursor-pointer ${
                              active
                                ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249] font-bold shadow-2xs'
                                : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 font-semibold hover:bg-stone-100'
                            }`}
                          >
                            <span className="text-sm font-extrabold block">
                              {MATH_MODE_LABELS[m].symbol}
                            </span>
                            <span className="text-[11px]">
                              {MATH_MODE_LABELS[m].label}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Rentang Angka
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      Object.keys(
                        MATH_DIFFICULTY_LABELS
                      ) as MathDifficultyLevel[]
                    ).map((lvl) => {
                      const active = mathDifficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setMathDifficulty(lvl)}
                          className={`rounded-2xl p-2 border text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249]'
                              : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600'
                          }`}
                        >
                          <p className="text-xs font-bold">
                            {MATH_DIFFICULTY_LABELS[lvl].label}
                          </p>
                          <p className="text-[10px] opacity-80">
                            {MATH_DIFFICULTY_LABELS[lvl].rangeDesc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('math')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <Calculator className="h-4 w-4" />
                <span>Main Berhitung Ceria</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KARTU GAME 5: DETEKTIF POLA & BAYANGAN (4–9 TAHUN) */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-indigo-300">
            <div>
              <div className="relative bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-800 p-5 sm:p-6 text-white overflow-hidden">
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <Search className="h-3.5 w-3.5" />
                      <span>Usia 4 – 9 Tahun</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Detektif Pola & Bayangan
                    </h2>
                    <p className="mt-1 text-xs text-white/90 leading-relaxed">
                      Asah ketelitian visual dengan melengkapi deret pola dan
                      menebak siluet bentuk.
                    </p>
                  </div>

                  <div className="flex h-13 w-13 rounded-2xl bg-white text-2xl items-center justify-center shadow-md shrink-0">
                    🔍
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Mode Misi Detektif
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(LOGIC_MODE_LABELS) as LogicPatternMode[]).map(
                      (m) => {
                        const active = logicMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setLogicMode(m)}
                            className={`rounded-2xl p-2 border text-center transition-all cursor-pointer ${
                              active
                                ? 'bg-indigo-50 border-indigo-600 text-indigo-900 shadow-2xs'
                                : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                            }`}
                          >
                            <p className="text-xs font-bold">
                              {LOGIC_MODE_LABELS[m].label}
                            </p>
                            <p className="text-[10px] opacity-80 mt-0.5">
                              {LOGIC_MODE_LABELS[m].desc}
                            </p>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Tingkat Tantangan
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      Object.keys(
                        LOGIC_DIFFICULTY_LABELS
                      ) as LogicDifficultyLevel[]
                    ).map((lvl) => {
                      const active = logicDifficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLogicDifficulty(lvl)}
                          className={`rounded-2xl p-2.5 border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-indigo-50 border-indigo-600 text-indigo-900'
                              : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600'
                          }`}
                        >
                          <p className="text-xs font-bold">
                            {LOGIC_DIFFICULTY_LABELS[lvl].label}
                          </p>
                          <p className="text-[10px] opacity-80">
                            {LOGIC_DIFFICULTY_LABELS[lvl].ageDesc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('logic')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <Search className="h-4 w-4" />
                <span>Main Detektif Pola</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KARTU GAME 6: ULAR TANGGA KELUARGA */}
          <div className="group rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-[#D9A7B0]">
            <div>
              <div className="relative bg-gradient-to-br from-[#B56E79] via-[#A35E69] to-[#874852] p-5 sm:p-6 text-white overflow-hidden">
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                      <Users className="h-3 w-3" />
                      <span>2 – 4 Pemain • 1 Layar</span>
                    </span>
                    <h2 className="mt-2.5 text-xl font-bold tracking-tight">
                      Ular Tangga Keluarga
                    </h2>
                    <p className="mt-1 text-xs text-white/85 leading-relaxed">
                      Lempar dadu 3D bergantian, naik tangga kebaikan, dan jawab
                      kartu cerita.
                    </p>
                  </div>

                  <div className="flex h-13 w-13 rounded-2xl bg-white/15 backdrop-blur-xs text-2xl items-center justify-center shadow-inner shrink-0">
                    🎲
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-stone-600">
                      Pemain ({snakesPlayers.length}/4)
                    </label>
                    <span className="text-[11px] text-stone-400">
                      Min. 2 pemain
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {snakesPlayers.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl bg-[#FAF8F6] border border-stone-200/80 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`h-5 w-5 rounded-full bg-gradient-to-br ${
                              PLAYER_TOKENS[idx % PLAYER_TOKENS.length].gradient
                            } text-white text-[10px] flex items-center justify-center shrink-0`}
                          >
                            {PLAYER_TOKENS[idx % PLAYER_TOKENS.length].emoji}
                          </span>
                          <span className="text-xs font-semibold text-stone-800 truncate">
                            {p.name}
                          </span>
                        </div>

                        {snakesPlayers.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSnakesPlayer(p.id)}
                            className="p-0.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus pemain"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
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
                      placeholder="Nama pemain..."
                      className="flex-1 min-w-0 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah</span>
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setActiveGame('snakes')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#B56E79] hover:bg-[#9E5964] active:scale-[0.99] py-3.5 px-5 text-sm font-semibold text-white shadow-sm transition-all cursor-pointer"
              >
                <HeartHandshake className="h-4 w-4" />
                <span>Mulai Main Bareng</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RENDER GAME AKTIF */}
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
  );
}