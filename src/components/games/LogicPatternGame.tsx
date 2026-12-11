'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  RotateCcw,
  Trophy,
  Volume2,
  Flame,
  Search,
  CheckCircle2,
  Shapes,
  Eye,
  Shuffle,
} from 'lucide-react';
import { GameSfx } from './gameSound';

export type LogicPatternMode = 'sequence' | 'shadow' | 'mix';
export type LogicDifficultyLevel = 'junior' | 'senior';

interface PatternToken {
  id: string;
  symbol: string;
  label: string;
}

const TOKEN_GROUPS: PatternToken[][] = [
  [
    { id: 'red-circle', symbol: '🔴', label: 'Lingkaran Merah' },
    { id: 'blue-circle', symbol: '🔵', label: 'Lingkaran Biru' },
    { id: 'yellow-star', symbol: '⭐', label: 'Bintang Kuning' },
    { id: 'green-heart', symbol: '💚', label: 'Hati Hijau' },
  ],
  [
    { id: 'cat', symbol: '🐱', label: 'Kucing' },
    { id: 'rabbit', symbol: '🐰', label: 'Kelinci' },
    { id: 'bear', symbol: '🐻', label: 'Beruang' },
    { id: 'fox', symbol: '🦊', label: 'Rubah' },
  ],
  [
    { id: 'apple', symbol: '🍎', label: 'Apel' },
    { id: 'banana', symbol: '🍌', label: 'Pisang' },
    { id: 'grapes', symbol: '🍇', label: 'Anggur' },
    { id: 'watermelon', symbol: '🍉', label: 'Semangka' },
  ],
  [
    { id: 'car', symbol: '🚗', label: 'Mobil' },
    { id: 'plane', symbol: '✈️', label: 'Pesawat' },
    { id: 'ship', symbol: '🚢', label: 'Kapal' },
    { id: 'train', symbol: '🚂', label: 'Kereta' },
  ],
];

interface ShadowSubject {
  id: string;
  symbol: string;
  label: string;
  distractors: { id: string; symbol: string; label: string }[];
}

const SHADOW_POOL: ShadowSubject[] = [
  {
    id: 'sh-elephant',
    symbol: '🐘',
    label: 'Gajah',
    distractors: [
      { id: 'd-hippo', symbol: '🦛', label: 'Kuda Nil' },
      { id: 'd-rhino', symbol: '🦏', label: 'Badak' },
      { id: 'd-bear', symbol: '🐻', label: 'Beruang' },
    ],
  },
  {
    id: 'sh-giraffe',
    symbol: '🦒',
    label: 'Jerapah',
    distractors: [
      { id: 'd-horse', symbol: '🐎', label: 'Kuda' },
      { id: 'd-deer', symbol: '🦌', label: 'Rusa' },
      { id: 'd-camel', symbol: '🐪', label: 'Unta' },
    ],
  },
  {
    id: 'sh-butterfly',
    symbol: '🦋',
    label: 'Kupu-kupu',
    distractors: [
      { id: 'd-bee', symbol: '🐝', label: 'Lebah' },
      { id: 'd-bird', symbol: '🕊️', label: 'Burung' },
      { id: 'd-ladybug', symbol: '🐞', label: 'Kumbang' },
    ],
  },
  {
    id: 'sh-turtle',
    symbol: '🐢',
    label: 'Penyu',
    distractors: [
      { id: 'd-frog', symbol: '🐸', label: 'Katak' },
      { id: 'd-crab', symbol: '🦀', label: 'Kepiting' },
      { id: 'd-snail', symbol: '🐌', label: 'Siput' },
    ],
  },
  {
    id: 'sh-helicopter',
    symbol: '🚁',
    label: 'Helikopter',
    distractors: [
      { id: 'd-plane', symbol: '✈️', label: 'Pesawat' },
      { id: 'd-rocket', symbol: '🚀', label: 'Roket' },
      { id: 'd-car', symbol: '🚗', label: 'Mobil' },
    ],
  },
  {
    id: 'sh-pineapple',
    symbol: '🍍',
    label: 'Nanas',
    distractors: [
      { id: 'd-strawberry', symbol: '🍓', label: 'Stroberi' },
      { id: 'd-corn', symbol: '🌽', label: 'Jagung' },
      { id: 'd-carrot', symbol: '🥕', label: 'Wortel' },
    ],
  },
  {
    id: 'sh-octopus',
    symbol: '🐙',
    label: 'Gurita',
    distractors: [
      { id: 'd-crab2', symbol: '🦀', label: 'Kepiting' },
      { id: 'd-fish', symbol: '🐠', label: 'Ikan' },
      { id: 'd-whale', symbol: '🐳', label: 'Paus' },
    ],
  },
  {
    id: 'sh-tree',
    symbol: '🌲',
    label: 'Pohon Cemara',
    distractors: [
      { id: 'd-cactus', symbol: '🌵', label: 'Kaktus' },
      { id: 'd-palm', symbol: '🌴', label: 'Pohon Palem' },
      { id: 'd-flower', symbol: '🌻', label: 'Bunga' },
    ],
  },
];

export const LOGIC_MODE_LABELS: Record<
  LogicPatternMode,
  { label: string; desc: string }
> = {
  sequence: { label: 'Urutan Pola', desc: 'Lengkapi deret gambar' },
  shadow: { label: 'Tebak Bayangan', desc: 'Cocokkan siluet bentuk' },
  mix: { label: 'Campur', desc: 'Pola & bayangan acak' },
};

export const LOGIC_DIFFICULTY_LABELS: Record<
  LogicDifficultyLevel,
  { label: string; ageDesc: string }
> = {
  junior: { label: 'Detektif Cilik', ageDesc: 'Usia 4–6 thn' },
  senior: { label: 'Detektif Ulung', ageDesc: 'Usia 7–9 thn' },
};

interface LogicPuzzle {
  kind: 'sequence' | 'shadow';
  promptText: string;
  spokenText: string;
  // Khusus sequence:
  sequence?: PatternToken[];
  // Khusus shadow:
  shadowSymbol?: string;
  shadowTiltDeg?: number;
  answerId: string;
  choices: PatternToken[];
}

const TOTAL_PUZZLES = 8;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createPuzzle(
  mode: LogicPatternMode,
  difficulty: LogicDifficultyLevel
): LogicPuzzle {
  const actualKind: 'sequence' | 'shadow' =
    mode === 'mix' ? (Math.random() < 0.5 ? 'sequence' : 'shadow') : mode;

  if (actualKind === 'sequence') {
    const group =
      TOKEN_GROUPS[Math.floor(Math.random() * TOKEN_GROUPS.length)] ||
      TOKEN_GROUPS[0];
    const [A, B, C] = shuffleArray(group);

    // Junior: pola A-B-A-B-[A] atau A-A-B-A-A-[B]
    // Senior: pola A-B-C-A-B-[C] atau A-B-B-A-B-[B]
    let fullPattern: PatternToken[] = [];
    if (difficulty === 'junior') {
      fullPattern =
        Math.random() < 0.65 ? [A, B, A, B, A] : [A, A, B, A, A, B];
    } else {
      fullPattern =
        Math.random() < 0.6 ? [A, B, C, A, B, C] : [A, B, B, A, B, B];
    }

    const answerToken = fullPattern[fullPattern.length - 1];
    const visibleSequence = fullPattern.slice(0, fullPattern.length - 1);

    return {
      kind: 'sequence',
      promptText: 'Gambar apa yang melanjutkan pola di bawah ini?',
      spokenText: 'Perhatikan urutannya. Gambar apa selanjutnya?',
      sequence: visibleSequence,
      answerId: answerToken.id,
      choices: shuffleArray(group),
    };
  }

  // Mode Bayangan (Shadow Detective)
  const subject =
    SHADOW_POOL[Math.floor(Math.random() * SHADOW_POOL.length)] ||
    SHADOW_POOL[0];
  const answerToken: PatternToken = {
    id: subject.id,
    symbol: subject.symbol,
    label: subject.label,
  };
  const allChoices = shuffleArray([answerToken, ...subject.distractors]);

  return {
    kind: 'shadow',
    promptText: 'Milik siapakah bayangan hitam ini?',
    spokenText: 'Amati bentuk bayangannya. Gambar mana yang cocok?',
    shadowSymbol: subject.symbol,
    shadowTiltDeg: difficulty === 'senior' ? (Math.random() < 0.5 ? -14 : 14) : 0,
    answerId: answerToken.id,
    choices: allChoices,
  };
}

interface LogicPatternGameProps {
  initialMode: LogicPatternMode;
  initialDifficulty: LogicDifficultyLevel;
  soundEnabled: boolean;
  paused: boolean;
  sfx: GameSfx;
  onExitLobby: () => void;
}

export function LogicPatternGame({
  initialMode,
  initialDifficulty,
  soundEnabled,
  paused,
  sfx,
  onExitLobby,
}: LogicPatternGameProps) {
  const [mode, setMode] = useState<LogicPatternMode>(initialMode);
  const [difficulty, setDifficulty] =
    useState<LogicDifficultyLevel>(initialDifficulty);
  const [puzzleIdx, setPuzzleIdx] = useState<number>(0);
  const [puzzle, setPuzzle] = useState<LogicPuzzle>(() =>
    createPuzzle(initialMode, initialDifficulty)
  );
  const [streak, setStreak] = useState<number>(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solvedId, setSolvedId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<boolean>(false);

  const speakIndonesian = useCallback(
    (text: string) => {
      if (!soundEnabled || paused || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = 0.95;
        utterance.pitch = 1.1;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Abaikan jika browser membatasi autoplay
      }
    },
    [soundEnabled, paused]
  );

  const startSession = useCallback(
    (nextMode: LogicPatternMode, nextDiff: LogicDifficultyLevel) => {
      const firstP = createPuzzle(nextMode, nextDiff);
      setPuzzleIdx(0);
      setStreak(0);
      setWrongId(null);
      setSolvedId(null);
      setCompleted(false);
      setPuzzle(firstP);
      setTimeout(() => speakIndonesian(firstP.spokenText), 250);
    },
    [speakIndonesian]
  );

  useEffect(() => {
    startSession(initialMode, initialDifficulty);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [initialMode, initialDifficulty, startSession]);

  const handleModeChange = (nextMode: LogicPatternMode) => {
    setMode(nextMode);
    startSession(nextMode, difficulty);
  };

  const handleDifficultyChange = (nextDiff: LogicDifficultyLevel) => {
    setDifficulty(nextDiff);
    startSession(mode, nextDiff);
  };

  const handleSelectChoice = (token: PatternToken) => {
    if (solvedId || completed || paused) return;

    if (token.id === puzzle.answerId) {
      sfx.match();
      setSolvedId(token.id);
      setWrongId(null);
      setStreak((s) => s + 1);
      speakIndonesian(`Tepat sekali! Jawabannya ${token.label}.`);

      setTimeout(() => {
        if (puzzleIdx + 1 >= TOTAL_PUZZLES) {
          setCompleted(true);
          sfx.win();
          speakIndonesian('Luar biasa! Semua misi detektif berhasil dipecahkan.');
        } else {
          const nextP = createPuzzle(mode, difficulty);
          setPuzzleIdx((idx) => idx + 1);
          setPuzzle(nextP);
          setSolvedId(null);
          setWrongId(null);
          speakIndonesian(nextP.spokenText);
        }
      }, 1050);
    } else {
      sfx.miss();
      setStreak(0);
      setWrongId(token.id);
      speakIndonesian(`Bukan ${token.label}, ayo perhatikan petunjuknya lagi.`);
      setTimeout(() => setWrongId(null), 650);
    }
  };

  return (
    <section className="rounded-[30px] bg-white p-4 sm:p-7 border border-stone-200/80 shadow-sm space-y-5">
      {/* HUD Kontrol Mode & Level */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF8F6] rounded-2xl p-3 border border-stone-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(LOGIC_MODE_LABELS) as LogicPatternMode[]).map((m) => {
            const active = mode === m;
            const IconComp =
              m === 'sequence' ? Shapes : m === 'shadow' ? Eye : Shuffle;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleModeChange(m)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-100'
                }`}
              >
                <IconComp className="h-3.5 w-3.5" />
                <span>{LOGIC_MODE_LABELS[m].label}</span>
              </button>
            );
          })}

          <span className="h-4 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {(Object.keys(LOGIC_DIFFICULTY_LABELS) as LogicDifficultyLevel[]).map(
            (lvl) => {
              const active = difficulty === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleDifficultyChange(lvl)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-50 text-indigo-800 border border-indigo-300'
                      : 'bg-white text-stone-500 border border-stone-200/70 hover:text-stone-800'
                  }`}
                >
                  {LOGIC_DIFFICULTY_LABELS[lvl].label}
                </button>
              );
            }
          )}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-2.5">
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 text-amber-800 px-2.5 py-1 text-xs font-bold">
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              <span>{streak}x Jitu</span>
            </span>
          )}

          <div className="flex items-center gap-1">
            {Array.from({ length: TOTAL_PUZZLES }, (_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i < puzzleIdx || completed
                    ? 'w-4 bg-indigo-600'
                    : i === puzzleIdx
                    ? 'w-4 bg-amber-400'
                    : 'w-2 bg-stone-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => startSession(mode, difficulty)}
            title="Ulangi misi"
            className="p-1.5 rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {completed ? (
        <div className="rounded-[28px] bg-gradient-to-b from-indigo-50/70 to-white border border-indigo-200/80 p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
            <Trophy className="h-9 w-9" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-indigo-950">
              Misi Detektif Berhasil!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Pengamatan yang sangat tajam! Semua{' '}
              <strong>{TOTAL_PUZZLES} teka-teki logika</strong> berhasil
              dipecahkan.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startSession(mode, difficulty)}
              className="rounded-2xl bg-indigo-600 text-white px-6 py-3 text-xs sm:text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              Misi Baru
            </button>
            <button
              type="button"
              onClick={onExitLobby}
              className="rounded-2xl bg-white border border-stone-200 text-stone-700 px-6 py-3 text-xs sm:text-sm font-semibold hover:bg-stone-50 cursor-pointer"
            >
              Pilih Game Lain
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Papan Petunjuk Detektif */}
          <div className="rounded-[28px] bg-gradient-to-br from-indigo-50/80 via-[#F8F7F4] to-amber-50/50 border-2 border-indigo-200/80 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                <Search className="h-4 w-4 text-indigo-600" />
                <span>
                  Petunjuk {puzzleIdx + 1} dari {TOTAL_PUZZLES}
                </span>
              </span>

              <button
                type="button"
                onClick={() => speakIndonesian(puzzle.spokenText)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-stone-200/80 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>Dengar Petunjuk</span>
              </button>
            </div>

            <p className="text-center text-sm sm:text-base font-bold text-stone-800">
              {puzzle.promptText}
            </p>

            {/* Area Teka-Teki: Sequence vs Shadow */}
            {puzzle.kind === 'sequence' && puzzle.sequence ? (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 py-2">
                {puzzle.sequence.map((tok, i) => (
                  <div
                    key={`${tok.id}-${i}`}
                    className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-white border border-stone-200/90 shadow-xs flex items-center justify-center text-3xl sm:text-4xl select-none"
                  >
                    {tok.symbol}
                  </div>
                ))}

                {/* Kotak Tanda Tanya / Jawaban Terbuka */}
                <div
                  className={`h-14 w-14 sm:h-16 sm:w-16 rounded-2xl border-2 border-dashed flex items-center justify-center text-3xl sm:text-4xl font-extrabold transition-all ${
                    solvedId
                      ? 'bg-[#EBF3EF] border-[#3B665A] scale-105'
                      : 'bg-amber-100/70 border-amber-400 text-amber-700 animate-pulse'
                  }`}
                >
                  {solvedId
                    ? puzzle.choices.find((c) => c.id === solvedId)?.symbol
                    : '?'}
                </div>
              </div>
            ) : (
              /* Siluet Bayangan Hitam */
              <div className="flex flex-col items-center justify-center py-2">
                <div className="h-28 w-28 sm:h-32 sm:w-32 rounded-3xl bg-white border border-indigo-200/80 shadow-inner flex items-center justify-center">
                  <span
                    style={{
                      filter: solvedId
                        ? 'none'
                        : 'brightness(0) saturate(100%) opacity(0.84)',
                      transform: `rotate(${puzzle.shadowTiltDeg || 0}deg)`,
                      transition: 'filter 0.35s ease, transform 0.35s ease',
                    }}
                    className="text-6xl sm:text-7xl select-none leading-none"
                  >
                    {puzzle.shadowSymbol}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 4 Pilihan Jawaban */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {puzzle.choices.map((item) => {
              const isSolved = solvedId === item.id;
              const isWrong = wrongId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectChoice(item)}
                  className={`relative rounded-[24px] border-3 p-4 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none shadow-sm active:scale-95 ${
                    isSolved
                      ? 'bg-[#EBF3EF] border-[#3B665A] scale-[1.03]'
                      : isWrong
                      ? 'bg-rose-50 border-rose-300 opacity-80 scale-95'
                      : 'bg-white border-stone-200/90 hover:border-indigo-400 hover:bg-indigo-50/40'
                  }`}
                >
                  {isSolved && (
                    <CheckCircle2 className="h-4 w-4 text-[#3B665A] absolute top-2.5 right-2.5" />
                  )}
                  <span className="text-4xl sm:text-5xl leading-none">
                    {item.symbol}
                  </span>
                  <span className="mt-2 text-xs font-bold text-stone-700 text-center">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}