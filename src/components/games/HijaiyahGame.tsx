'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  RotateCcw,
  Trophy,
  Volume2,
  Flame,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Link2,
  Type,
} from 'lucide-react';
import { GameSfx } from './gameSound';

export type HijaiyahGameMode = 'letters' | 'harakat' | 'joined';

interface HijaiyahLetterItem {
  id: string;
  isolated: string;
  name: string;
  fathaSound: string;
  kasraSound: string;
  dammaSound: string;
  initialForm: string;
  medialForm: string;
  canJoinNext: boolean;
}

const HIJAIYAH_DATA: HijaiyahLetterItem[] = [
  {
    id: 'alif',
    isolated: 'ا',
    name: 'Alif',
    fathaSound: 'A',
    kasraSound: 'I',
    dammaSound: 'U',
    initialForm: 'ا',
    medialForm: 'ـا',
    canJoinNext: false,
  },
  {
    id: 'ba',
    isolated: 'ب',
    name: 'Ba',
    fathaSound: 'Ba',
    kasraSound: 'Bi',
    dammaSound: 'Bu',
    initialForm: 'بـ',
    medialForm: 'ـبـ',
    canJoinNext: true,
  },
  {
    id: 'ta',
    isolated: 'ت',
    name: 'Ta',
    fathaSound: 'Ta',
    kasraSound: 'Ti',
    dammaSound: 'Tu',
    initialForm: 'تـ',
    medialForm: 'ـتـ',
    canJoinNext: true,
  },
  {
    id: 'tsa',
    isolated: 'ث',
    name: 'Tsa',
    fathaSound: 'Tsa',
    kasraSound: 'Tsi',
    dammaSound: 'Tsu',
    initialForm: 'ثـ',
    medialForm: 'ـثـ',
    canJoinNext: true,
  },
  {
    id: 'jim',
    isolated: 'ج',
    name: 'Jim',
    fathaSound: 'Ja',
    kasraSound: 'Ji',
    dammaSound: 'Ju',
    initialForm: 'جـ',
    medialForm: 'ـجـ',
    canJoinNext: true,
  },
  {
    id: 'ha',
    isolated: 'ح',
    name: 'Ha',
    fathaSound: 'Ha',
    kasraSound: 'Hi',
    dammaSound: 'Hu',
    initialForm: 'حـ',
    medialForm: 'ـحـ',
    canJoinNext: true,
  },
  {
    id: 'kho',
    isolated: 'خ',
    name: 'Kho',
    fathaSound: 'Kho',
    kasraSound: 'Khi',
    dammaSound: 'Khu',
    initialForm: 'خـ',
    medialForm: 'ـخـ',
    canJoinNext: true,
  },
  {
    id: 'dal',
    isolated: 'د',
    name: 'Dal',
    fathaSound: 'Da',
    kasraSound: 'Di',
    dammaSound: 'Du',
    initialForm: 'د',
    medialForm: 'ـد',
    canJoinNext: false,
  },
  {
    id: 'dzal',
    isolated: 'ذ',
    name: 'Dzal',
    fathaSound: 'Dza',
    kasraSound: 'Dzi',
    dammaSound: 'Dzu',
    initialForm: 'ذ',
    medialForm: 'ـذ',
    canJoinNext: false,
  },
  {
    id: 'ro',
    isolated: 'ر',
    name: 'Ro',
    fathaSound: 'Ro',
    kasraSound: 'Ri',
    dammaSound: 'Ru',
    initialForm: 'ر',
    medialForm: 'ـر',
    canJoinNext: false,
  },
  {
    id: 'zay',
    isolated: 'ز',
    name: 'Zay',
    fathaSound: 'Za',
    kasraSound: 'Zi',
    dammaSound: 'Zu',
    initialForm: 'ز',
    medialForm: 'ـز',
    canJoinNext: false,
  },
  {
    id: 'sin',
    isolated: 'س',
    name: 'Sin',
    fathaSound: 'Sa',
    kasraSound: 'Si',
    dammaSound: 'Su',
    initialForm: 'سـ',
    medialForm: 'ـسـ',
    canJoinNext: true,
  },
  {
    id: 'syin',
    isolated: 'ش',
    name: 'Syin',
    fathaSound: 'Sya',
    kasraSound: 'Syi',
    dammaSound: 'Syu',
    initialForm: 'شـ',
    medialForm: 'ـشـ',
    canJoinNext: true,
  },
  {
    id: 'shod',
    isolated: 'ص',
    name: 'Shod',
    fathaSound: 'Sho',
    kasraSound: 'Shi',
    dammaSound: 'Shu',
    initialForm: 'صـ',
    medialForm: 'ـصـ',
    canJoinNext: true,
  },
  {
    id: 'dhod',
    isolated: 'ض',
    name: 'Dhod',
    fathaSound: 'Dho',
    kasraSound: 'Dhi',
    dammaSound: 'Dhu',
    initialForm: 'ضـ',
    medialForm: 'ـضـ',
    canJoinNext: true,
  },
  {
    id: 'tho',
    isolated: 'ط',
    name: 'Tho',
    fathaSound: 'Tho',
    kasraSound: 'Thi',
    dammaSound: 'Thu',
    initialForm: 'طـ',
    medialForm: 'ـطـ',
    canJoinNext: true,
  },
  {
    id: 'zho',
    isolated: 'ظ',
    name: 'Zho',
    fathaSound: 'Zho',
    kasraSound: 'Zhi',
    dammaSound: 'Zhu',
    initialForm: 'ظـ',
    medialForm: 'ـظـ',
    canJoinNext: true,
  },
  {
    id: 'ain',
    isolated: 'ع',
    name: 'Ain',
    fathaSound: "'A",
    kasraSound: "'I",
    dammaSound: "'U",
    initialForm: 'عـ',
    medialForm: 'ـعـ',
    canJoinNext: true,
  },
  {
    id: 'ghoin',
    isolated: 'غ',
    name: 'Ghoin',
    fathaSound: 'Gho',
    kasraSound: 'Ghi',
    dammaSound: 'Ghu',
    initialForm: 'غـ',
    medialForm: 'ـغـ',
    canJoinNext: true,
  },
  {
    id: 'fa',
    isolated: 'ف',
    name: 'Fa',
    fathaSound: 'Fa',
    kasraSound: 'Fi',
    dammaSound: 'Fu',
    initialForm: 'فـ',
    medialForm: 'ـفـ',
    canJoinNext: true,
  },
  {
    id: 'qof',
    isolated: 'ق',
    name: 'Qof',
    fathaSound: 'Qo',
    kasraSound: 'Qi',
    dammaSound: 'Qu',
    initialForm: 'قـ',
    medialForm: 'ـقـ',
    canJoinNext: true,
  },
  {
    id: 'kaf',
    isolated: 'ك',
    name: 'Kaf',
    fathaSound: 'Ka',
    kasraSound: 'Ki',
    dammaSound: 'Ku',
    initialForm: 'كـ',
    medialForm: 'ـكـ',
    canJoinNext: true,
  },
  {
    id: 'lam',
    isolated: 'ل',
    name: 'Lam',
    fathaSound: 'La',
    kasraSound: 'Li',
    dammaSound: 'Lu',
    initialForm: 'لـ',
    medialForm: 'ـلـ',
    canJoinNext: true,
  },
  {
    id: 'mim',
    isolated: 'م',
    name: 'Mim',
    fathaSound: 'Ma',
    kasraSound: 'Mi',
    dammaSound: 'Mu',
    initialForm: 'مـ',
    medialForm: 'ـمـ',
    canJoinNext: true,
  },
  {
    id: 'nun',
    isolated: 'ن',
    name: 'Nun',
    fathaSound: 'Na',
    kasraSound: 'Ni',
    dammaSound: 'Nu',
    initialForm: 'نـ',
    medialForm: 'ـنـ',
    canJoinNext: true,
  },
  {
    id: 'waw',
    isolated: 'و',
    name: 'Waw',
    fathaSound: 'Wa',
    kasraSound: 'Wi',
    dammaSound: 'Wu',
    initialForm: 'و',
    medialForm: 'ـو',
    canJoinNext: false,
  },
  {
    id: 'haa',
    isolated: 'ه',
    name: 'Ha Bulat',
    fathaSound: 'Ha',
    kasraSound: 'Hi',
    dammaSound: 'Hu',
    initialForm: 'هـ',
    medialForm: 'ـهـ',
    canJoinNext: true,
  },
  {
    id: 'ya',
    isolated: 'ي',
    name: 'Ya',
    fathaSound: 'Ya',
    kasraSound: 'Yi',
    dammaSound: 'Yu',
    initialForm: 'يـ',
    medialForm: 'ـيـ',
    canJoinNext: true,
  },
];

export const HIJAIYAH_MODE_LABELS: Record<
  HijaiyahGameMode,
  { label: string; ageDesc: string; desc: string }
> = {
  letters: {
    label: 'Huruf Dasar',
    ageDesc: 'Usia 3–5 thn',
    desc: 'Kenali Alif sampai Ya',
  },
  harakat: {
    label: 'Bunyi Harakat',
    ageDesc: 'Usia 4–7 thn',
    desc: 'Fathah, Kasrah, Dhammah',
  },
  joined: {
    label: 'Huruf Sambung',
    ageDesc: 'Usia 6–8 thn',
    desc: 'Bentuk awal & tengah',
  },
};

interface HijaiyahChoice {
  id: string;
  arabicDisplay: string;
  latinHint?: string;
}

interface HijaiyahQuestion {
  mode: HijaiyahGameMode;
  badgeText: string;
  promptHeading: string;
  promptSub?: string;
  targetArabicHighlight?: string;
  spokenText: string;
  answerId: string;
  answerLabel: string;
  choices: HijaiyahChoice[];
}

const TOTAL_ROUNDS = 8;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildHijaiyahQuestion(mode: HijaiyahGameMode): HijaiyahQuestion {
  if (mode === 'letters') {
    const pool = shuffleArray(HIJAIYAH_DATA);
    const target = pool[0];
    const options = shuffleArray([target, pool[1], pool[2], pool[3]]);

    return {
      mode: 'letters',
      badgeText: 'Kenali Huruf Hijaiyah',
      promptHeading: `Manakah huruf "${target.name}"?`,
      promptSub: 'Sentuh kartu huruf yang sesuai',
      spokenText: `Manakah huruf ${target.name}?`,
      answerId: target.id,
      answerLabel: target.name,
      choices: options.map((item) => ({
        id: item.id,
        arabicDisplay: item.isolated,
      })),
    };
  }

  if (mode === 'harakat') {
    const letter =
      HIJAIYAH_DATA[Math.floor(Math.random() * HIJAIYAH_DATA.length)];
    const otherLetter =
      HIJAIYAH_DATA.find((l) => l.id !== letter.id) || HIJAIYAH_DATA[1];

    // Buat 3 variasi harakat untuk huruf yang sama + 1 pengecoh huruf lain
    const variants: {
      id: string;
      arabic: string;
      sound: string;
      harakatName: string;
    }[] = [
      {
        id: `${letter.id}-fatha`,
        arabic: `${letter.isolated}\u064E`,
        sound: letter.fathaSound,
        harakatName: 'Fathah',
      },
      {
        id: `${letter.id}-kasra`,
        arabic: `${letter.isolated}\u0650`,
        sound: letter.kasraSound,
        harakatName: 'Kasrah',
      },
      {
        id: `${letter.id}-damma`,
        arabic: `${letter.isolated}\u064F`,
        sound: letter.dammaSound,
        harakatName: 'Dhammah',
      },
      {
        id: `${otherLetter.id}-fatha`,
        arabic: `${otherLetter.isolated}\u064E`,
        sound: otherLetter.fathaSound,
        harakatName: 'Fathah',
      },
    ];

    const targetVar = variants[Math.floor(Math.random() * 3)];

    return {
      mode: 'harakat',
      badgeText: `Tanda Baca ${targetVar.harakatName}`,
      promptHeading: `Yang mana bunyi "${targetVar.sound}"?`,
      promptSub: 'Perhatikan letak tanda garis di atas atau di bawah huruf',
      spokenText: `Yang mana bunyi ${targetVar.sound}?`,
      answerId: targetVar.id,
      answerLabel: targetVar.sound,
      choices: shuffleArray(variants).map((v) => ({
        id: v.id,
        arabicDisplay: v.arabic,
      })),
    };
  }

  // Mode Huruf Sambung (joined)
  const joinablePool = shuffleArray(
    HIJAIYAH_DATA.filter((item) => item.canJoinNext)
  );
  const target = joinablePool[0];
  const useInitial = Math.random() < 0.6;
  const joinedForm = useInitial ? target.initialForm : target.medialForm;
  const positionLabel = useInitial ? 'di awal kata' : 'di tengah kata';
  const options = shuffleArray([
    target,
    joinablePool[1],
    joinablePool[2],
    joinablePool[3],
  ]);

  return {
    mode: 'joined',
    badgeText: 'Bentuk Huruf Sambung',
    promptHeading: `Huruf apakah bentuk sambung ini (${positionLabel})?`,
    promptSub: 'Perhatikan letak titik dan lengkungannya',
    targetArabicHighlight: joinedForm,
    spokenText: `Huruf apakah bentuk sambung ${target.name} ${positionLabel}?`,
    answerId: target.id,
    answerLabel: target.name,
    choices: options.map((item) => ({
      id: item.id,
      arabicDisplay: item.isolated,
      latinHint: item.name,
    })),
  };
}

interface HijaiyahGameProps {
  initialMode: HijaiyahGameMode;
  soundEnabled: boolean;
  paused: boolean;
  sfx: GameSfx;
  onExitLobby: () => void;
}

export function HijaiyahGame({
  initialMode,
  soundEnabled,
  paused,
  sfx,
  onExitLobby,
}: HijaiyahGameProps) {
  const [mode, setMode] = useState<HijaiyahGameMode>(initialMode);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [question, setQuestion] = useState<HijaiyahQuestion>(() =>
    buildHijaiyahQuestion(initialMode)
  );
  const [streak, setStreak] = useState<number>(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [solvedId, setSolvedId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<boolean>(false);

  const speakPrompt = useCallback(
    (text: string) => {
      if (!soundEnabled || paused || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = 0.92;
        utterance.pitch = 1.08;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Abaikan pembatasan autoplay
      }
    },
    [soundEnabled, paused]
  );

  const startSession = useCallback(
    (nextMode: HijaiyahGameMode) => {
      const firstQ = buildHijaiyahQuestion(nextMode);
      setRoundIdx(0);
      setStreak(0);
      setWrongId(null);
      setSolvedId(null);
      setCompleted(false);
      setQuestion(firstQ);
      setTimeout(() => speakPrompt(firstQ.spokenText), 250);
    },
    [speakPrompt]
  );

  useEffect(() => {
    startSession(initialMode);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [initialMode, startSession]);

  const handleModeChange = (nextMode: HijaiyahGameMode) => {
    setMode(nextMode);
    startSession(nextMode);
  };

  const handleSelectChoice = (choice: HijaiyahChoice) => {
    if (solvedId || completed || paused) return;

    if (choice.id === question.answerId) {
      sfx.match();
      setSolvedId(choice.id);
      setWrongId(null);
      setStreak((s) => s + 1);
      speakPrompt(`MasyaAllah, betul! Ini ${question.answerLabel}.`);

      setTimeout(() => {
        if (roundIdx + 1 >= TOTAL_ROUNDS) {
          setCompleted(true);
          sfx.win();
          speakPrompt('Alhamdulillah! Latihan Hijaiyah selesai.');
        } else {
          const nextQ = buildHijaiyahQuestion(mode);
          setRoundIdx((idx) => idx + 1);
          setQuestion(nextQ);
          setSolvedId(null);
          setWrongId(null);
          speakPrompt(nextQ.spokenText);
        }
      }, 4200);
    } else {
      sfx.miss();
      setStreak(0);
      setWrongId(choice.id);
      speakPrompt('Belum tepat, coba perhatikan bentuk atau harakatnya lagi.');
      setTimeout(() => setWrongId(null), 2200);
    }
  };

  return (
    <section className="rounded-[30px] bg-white p-4 sm:p-7 border border-stone-200/80 shadow-sm space-y-5">
      {/* HUD Mode & Progres */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF8F6] rounded-2xl p-3 border border-stone-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(HIJAIYAH_MODE_LABELS) as HijaiyahGameMode[]).map(
            (m) => {
              const active = mode === m;
              const IconComp =
                m === 'letters' ? Type : m === 'harakat' ? Sparkles : Link2;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-100'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span>{HIJAIYAH_MODE_LABELS[m].label}</span>
                </button>
              );
            }
          )}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-2.5">
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 text-amber-800 px-2.5 py-1 text-xs font-bold">
              <Flame className="h-3.5 w-3.5 text-amber-600" />
              <span>{streak}x Lancar</span>
            </span>
          )}

          <div className="flex items-center gap-1">
            {Array.from({ length: TOTAL_ROUNDS }, (_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i < roundIdx || completed
                    ? 'w-4 bg-emerald-700'
                    : i === roundIdx
                    ? 'w-4 bg-amber-400'
                    : 'w-2 bg-stone-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => startSession(mode)}
            title="Ulangi latihan"
            className="p-1.5 rounded-xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {completed ? (
        <div className="rounded-[28px] bg-gradient-to-b from-emerald-50/80 to-white border border-emerald-200/80 p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
            <Trophy className="h-9 w-9" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-emerald-950">
              Alhamdulillah, Latihan Selesai!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Hebat sekali! Semua <strong>{TOTAL_ROUNDS} soal Hijaiyah</strong>{' '}
              berhasil dikenali dengan teliti.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startSession(mode)}
              className="rounded-2xl bg-emerald-700 text-white px-6 py-3 text-xs sm:text-sm font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              Latihan Lagi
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
          {/* Papan Pertanyaan Hijaiyah */}
          <div className="rounded-[28px] bg-gradient-to-br from-emerald-50/90 via-[#FAF8F4] to-amber-50/60 border-2 border-emerald-200/80 p-5 sm:p-6 text-center space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <BookOpen className="h-4 w-4 text-emerald-700" />
                <span>
                  {question.badgeText} ({roundIdx + 1}/{TOTAL_ROUNDS})
                </span>
              </span>

              <button
                type="button"
                onClick={() => speakPrompt(question.spokenText)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-stone-200/80 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                <span>Dengar Lagi</span>
              </button>
            </div>

            {question.targetArabicHighlight && (
              <div className="pt-1 flex justify-center">
                <div
                  dir="rtl"
                  lang="ar"
                  className="h-24 w-28 sm:h-28 sm:w-32 rounded-3xl bg-white border-2 border-emerald-200 shadow-xs flex items-center justify-center text-6xl sm:text-7xl font-bold text-emerald-950 select-none"
                >
                  {question.targetArabicHighlight}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-stone-800">
                {question.promptHeading}
              </h3>
              {question.promptSub && (
                <p className="text-xs text-stone-500">{question.promptSub}</p>
              )}
            </div>
          </div>

          {/* 4 Kartu Pilihan Huruf Arab Besar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {question.choices.map((item) => {
              const isSolved = solvedId === item.id;
              const isWrong = wrongId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectChoice(item)}
                  className={`relative rounded-[24px] border-3 py-6 px-4 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none shadow-sm active:scale-95 ${
                    isSolved
                      ? 'bg-[#EBF3EF] border-emerald-700 scale-[1.03]'
                      : isWrong
                      ? 'bg-rose-50 border-rose-300 opacity-80 scale-95'
                      : 'bg-white border-stone-200/90 hover:border-emerald-500 hover:bg-emerald-50/40'
                  }`}
                >
                  {isSolved && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 absolute top-2.5 right-2.5" />
                  )}

                  <span
                    dir="rtl"
                    lang="ar"
                    className="text-5xl sm:text-6xl font-bold text-stone-800 leading-normal"
                  >
                    {item.arabicDisplay}
                  </span>

                  {item.latinHint && (
                    <span className="mt-1.5 text-xs font-bold text-stone-600">
                      {item.latinHint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}