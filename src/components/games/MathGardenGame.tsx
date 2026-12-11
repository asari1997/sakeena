'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  RotateCcw,
  Trophy,
  Volume2,
  Flame,
  Sprout,
  CheckCircle2,
  Plus,
  Minus,
  Shuffle,
} from 'lucide-react';
import { GameSfx } from './gameSound';

export type MathOperationMode = 'add' | 'sub' | 'mix';
export type MathDifficultyLevel = 'starter' | 'medium' | 'champion';

interface GardenVisualTheme {
  symbol: string;
  singularName: string;
  bgTint: string;
  borderTint: string;
}

const GARDEN_ITEMS: GardenVisualTheme[] = [
  {
    symbol: '🍓',
    singularName: 'stroberi',
    bgTint: 'bg-rose-50/80',
    borderTint: 'border-rose-200',
  },
  {
    symbol: '🍎',
    singularName: 'apel',
    bgTint: 'bg-red-50/80',
    borderTint: 'border-red-200',
  },
  {
    symbol: '🍊',
    singularName: 'jeruk',
    bgTint: 'bg-orange-50/80',
    borderTint: 'border-orange-200',
  },
  {
    symbol: '🌻',
    singularName: 'bunga matahari',
    bgTint: 'bg-amber-50/80',
    borderTint: 'border-amber-200',
  },
  {
    symbol: '🥕',
    singularName: 'wortel',
    bgTint: 'bg-orange-50/80',
    borderTint: 'border-orange-200',
  },
  {
    symbol: '🍇',
    singularName: 'anggur',
    bgTint: 'bg-purple-50/80',
    borderTint: 'border-purple-200',
  },
];

export const MATH_MODE_LABELS: Record<
  MathOperationMode,
  { label: string; symbol: string }
> = {
  add: { label: 'Tambah', symbol: '+' },
  sub: { label: 'Kurang', symbol: '−' },
  mix: { label: 'Campur', symbol: '±' },
};

export const MATH_DIFFICULTY_LABELS: Record<
  MathDifficultyLevel,
  { label: string; rangeDesc: string; maxVal: number }
> = {
  starter: { label: 'Pemula', rangeDesc: 'Angka 1–5', maxVal: 5 },
  medium: { label: 'Menengah', rangeDesc: 'Angka 1–10', maxVal: 10 },
  champion: { label: 'Jagoan', rangeDesc: 'Angka 1–20', maxVal: 20 },
};

interface MathQuestion {
  a: number;
  b: number;
  op: 'add' | 'sub';
  answer: number;
  choices: number[];
  theme: GardenVisualTheme;
  spokenText: string;
}

const TOTAL_QUESTIONS = 8;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion(
  mode: MathOperationMode,
  level: MathDifficultyLevel
): MathQuestion {
  const maxVal = MATH_DIFFICULTY_LABELS[level].maxVal;
  const actualOp: 'add' | 'sub' =
    mode === 'mix' ? (Math.random() < 0.5 ? 'add' : 'sub') : mode;

  let a = 1;
  let b = 1;
  let answer = 2;

  if (actualOp === 'add') {
    const minSum = 2;
    const targetSum =
      Math.floor(Math.random() * (maxVal - minSum + 1)) + minSum;
    a = Math.floor(Math.random() * (targetSum - 1)) + 1;
    b = targetSum - a;
    answer = targetSum;
  } else {
    a = Math.floor(Math.random() * (maxVal - 1)) + 2; // 2..maxVal
    b = Math.floor(Math.random() * (a - 1)) + 1; // 1..(a-1), hasil selalu >= 1
    answer = a - b;
  }

  // Bangun 4 pilihan jawaban unik yang masuk akal
  const choiceSet = new Set<number>([answer]);
  const offsets = [-2, -1, 1, 2, 3, -3];
  for (const off of shuffleArray(offsets)) {
    if (choiceSet.size >= 4) break;
    const candidate = answer + off;
    if (candidate >= 0 && candidate <= maxVal + 2) {
      choiceSet.add(candidate);
    }
  }
  while (choiceSet.size < 4) {
    choiceSet.add(choiceSet.size + 1);
  }

  const theme =
    GARDEN_ITEMS[Math.floor(Math.random() * GARDEN_ITEMS.length)] ||
    GARDEN_ITEMS[0];

  const spokenText =
    actualOp === 'add'
      ? `Berapa hasil ${a} ditambah ${b}?`
      : `Berapa hasil ${a} dikurangi ${b}?`;

  return {
    a,
    b,
    op: actualOp,
    answer,
    choices: shuffleArray(Array.from(choiceSet)),
    theme,
    spokenText,
  };
}

interface MathGardenGameProps {
  initialMode: MathOperationMode;
  initialDifficulty: MathDifficultyLevel;
  soundEnabled: boolean;
  paused: boolean;
  sfx: GameSfx;
  onExitLobby: () => void;
}

export function MathGardenGame({
  initialMode,
  initialDifficulty,
  soundEnabled,
  paused,
  sfx,
  onExitLobby,
}: MathGardenGameProps) {
  const [mode, setMode] = useState<MathOperationMode>(initialMode);
  const [difficulty, setDifficulty] =
    useState<MathDifficultyLevel>(initialDifficulty);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [question, setQuestion] = useState<MathQuestion>(() =>
    buildQuestion(initialMode, initialDifficulty)
  );
  const [streak, setStreak] = useState<number>(0);
  const [wrongChoice, setWrongChoice] = useState<number | null>(null);
  const [correctChoice, setCorrectChoice] = useState<number | null>(null);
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
        // Abaikan jika browser memblokir autoplay audio
      }
    },
    [soundEnabled, paused]
  );

  const startSession = useCallback(
    (nextMode: MathOperationMode, nextDiff: MathDifficultyLevel) => {
      const firstQ = buildQuestion(nextMode, nextDiff);
      setQuestionIdx(0);
      setStreak(0);
      setWrongChoice(null);
      setCorrectChoice(null);
      setCompleted(false);
      setQuestion(firstQ);
      setTimeout(() => speakIndonesian(firstQ.spokenText), 250);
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

  const handleModeChange = (nextMode: MathOperationMode) => {
    setMode(nextMode);
    startSession(nextMode, difficulty);
  };

  const handleDifficultyChange = (nextDiff: MathDifficultyLevel) => {
    setDifficulty(nextDiff);
    startSession(mode, nextDiff);
  };

  const handleAnswer = (val: number) => {
    if (correctChoice !== null || completed || paused) return;

    if (val === question.answer) {
      sfx.match();
      setCorrectChoice(val);
      setWrongChoice(null);
      setStreak((s) => s + 1);
      speakIndonesian(`Betul! Jawabannya ${val}.`);

      setTimeout(() => {
        if (questionIdx + 1 >= TOTAL_QUESTIONS) {
          setCompleted(true);
          sfx.win();
          speakIndonesian('Hebat! Panen kebun berhitung selesai.');
        } else {
          const nextQ = buildQuestion(mode, difficulty);
          setQuestionIdx((idx) => idx + 1);
          setQuestion(nextQ);
          setCorrectChoice(null);
          setWrongChoice(null);
          speakIndonesian(nextQ.spokenText);
        }
      }, 950);
    } else {
      sfx.miss();
      setStreak(0);
      setWrongChoice(val);
      speakIndonesian(`Belum tepat, ayo hitung lagi gambar di atas.`);
      setTimeout(() => setWrongChoice(null), 650);
    }
  };

  const showVisualTokens = question.a <= 12 && question.b <= 12;

  return (
    <section className="rounded-[30px] bg-white p-4 sm:p-7 border border-stone-200/80 shadow-sm space-y-5">
      {/* HUD Kontrol Mode, Level & Progres Panen */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF8F6] rounded-2xl p-3 border border-stone-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(MATH_MODE_LABELS) as MathOperationMode[]).map((m) => {
            const active = mode === m;
            const IconComp =
              m === 'add' ? Plus : m === 'sub' ? Minus : Shuffle;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleModeChange(m)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#3B665A] text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-100'
                }`}
              >
                <IconComp className="h-3.5 w-3.5" />
                <span>{MATH_MODE_LABELS[m].label}</span>
              </button>
            );
          })}

          <span className="h-4 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {(Object.keys(MATH_DIFFICULTY_LABELS) as MathDifficultyLevel[]).map(
            (lvl) => {
              const active = difficulty === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleDifficultyChange(lvl)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EBF3EF] text-[#2F5249] border border-[#4D7C72]'
                      : 'bg-white text-stone-500 border border-stone-200/70 hover:text-stone-800'
                  }`}
                >
                  {MATH_DIFFICULTY_LABELS[lvl].label}
                </button>
              );
            }
          )}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-2.5">
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 text-amber-800 px-2.5 py-1 text-xs font-bold">
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              <span>{streak}x Beruntun</span>
            </span>
          )}

          <div className="flex items-center gap-1">
            {Array.from({ length: TOTAL_QUESTIONS }, (_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i < questionIdx || completed
                    ? 'w-4 bg-[#3B665A]'
                    : i === questionIdx
                    ? 'w-4 bg-amber-400'
                    : 'w-2 bg-stone-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => startSession(mode, difficulty)}
            title="Ulangi sesi"
            className="p-1.5 rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {completed ? (
        <div className="rounded-[28px] bg-gradient-to-b from-[#F3F8F5] to-white border border-[#CFE2DB] p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
            <Trophy className="h-9 w-9" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-[#2F5249]">
              Panen Kebun Berhitung Selesai!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Hebat sekali! Semua <strong>{TOTAL_QUESTIONS} soal</strong>{' '}
              berhasil diselesaikan dengan teliti.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startSession(mode, difficulty)}
              className="rounded-2xl bg-[#3B665A] text-white px-6 py-3 text-xs sm:text-sm font-semibold hover:bg-[#2F5249] cursor-pointer"
            >
              Main Putaran Baru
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
          {/* Papan Soal Visual Konkret */}
          <div
            className={`rounded-[28px] ${question.theme.bgTint} border-2 ${question.theme.borderTint} p-5 sm:p-6 space-y-4`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600">
                <Sprout className="h-4 w-4 text-[#3B665A]" />
                <span>
                  Soal {questionIdx + 1} dari {TOTAL_QUESTIONS}
                </span>
              </span>

              <button
                type="button"
                onClick={() => speakIndonesian(question.spokenText)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 hover:bg-white border border-stone-200/80 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#3B665A]" />
                <span>Bacakan Soal</span>
              </button>
            </div>

            {/* Area Ilustrasi Hitung Benda Konkret */}
            {question.op === 'add' ? (
              <div className="grid grid-cols-11 items-center gap-2">
                {/* Keranjang Kiri */}
                <div className="col-span-5 rounded-2xl bg-white/90 border border-stone-200/75 p-3 sm:p-4 text-center space-y-2 min-h-[112px] flex flex-col justify-center">
                  {showVisualTokens && (
                    <div className="flex flex-wrap justify-center gap-1 text-2xl sm:text-3xl leading-none">
                      {Array.from({ length: question.a }, (_, i) => (
                        <span key={i}>{question.theme.symbol}</span>
                      ))}
                    </div>
                  )}
                  <p className="text-xl sm:text-2xl font-extrabold text-stone-800">
                    {question.a}
                  </p>
                </div>

                {/* Simbol Tambah */}
                <div className="col-span-1 flex justify-center">
                  <span className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-[#3B665A] text-white text-xl font-bold flex items-center justify-center shadow-xs">
                    +
                  </span>
                </div>

                {/* Keranjang Kanan */}
                <div className="col-span-5 rounded-2xl bg-white/90 border border-stone-200/75 p-3 sm:p-4 text-center space-y-2 min-h-[112px] flex flex-col justify-center">
                  {showVisualTokens && (
                    <div className="flex flex-wrap justify-center gap-1 text-2xl sm:text-3xl leading-none">
                      {Array.from({ length: question.b }, (_, i) => (
                        <span key={i}>{question.theme.symbol}</span>
                      ))}
                    </div>
                  )}
                  <p className="text-xl sm:text-2xl font-extrabold text-stone-800">
                    {question.b}
                  </p>
                </div>
              </div>
            ) : (
              /* Visual Pengurangan: Total buah di keranjang dengan b buah dipetik/redup */
              <div className="rounded-2xl bg-white/90 border border-stone-200/75 p-4 text-center space-y-2.5">
                {showVisualTokens && (
                  <div className="flex flex-wrap justify-center gap-1.5 text-2xl sm:text-3xl leading-none">
                    {Array.from({ length: question.a }, (_, i) => {
                      const isTaken = i >= question.a - question.b;
                      return (
                        <span
                          key={i}
                          className={`relative inline-flex items-center justify-center transition-opacity ${
                            isTaken ? 'opacity-30 grayscale' : ''
                          }`}
                        >
                          {question.theme.symbol}
                          {isTaken && (
                            <span className="absolute inset-x-0 h-0.5 bg-rose-500 rotate-45" />
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-center gap-3 text-2xl sm:text-3xl font-extrabold text-stone-800">
                  <span>{question.a}</span>
                  <span className="h-8 w-8 rounded-full bg-[#B56E79] text-white text-lg font-bold inline-flex items-center justify-center">
                    −
                  </span>
                  <span>{question.b}</span>
                  <span>=</span>
                  <span className="text-[#3B665A]">?</span>
                </div>
                {showVisualTokens && (
                  <p className="text-[11px] font-medium text-stone-500">
                    Ada {question.a} {question.theme.singularName}, dipetik{' '}
                    {question.b}. Sisa berapa?
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 4 Tombol Pilihan Jawaban Angka Besar (Thumb-Friendly) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {question.choices.map((num) => {
              const isCorrect = correctChoice === num;
              const isWrong = wrongChoice === num;

              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleAnswer(num)}
                  className={`relative rounded-[24px] border-3 py-5 sm:py-6 px-4 text-center transition-all duration-200 cursor-pointer select-none shadow-sm active:scale-95 ${
                    isCorrect
                      ? 'bg-[#3B665A] border-[#2F5249] text-white scale-[1.03]'
                      : isWrong
                      ? 'bg-rose-50 border-rose-300 text-rose-700 scale-95'
                      : 'bg-white border-stone-200/90 text-stone-800 hover:border-[#4D7C72] hover:bg-[#F3F8F5]'
                  }`}
                >
                  {isCorrect && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-200 absolute top-2.5 right-2.5" />
                  )}
                  <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                    {num}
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