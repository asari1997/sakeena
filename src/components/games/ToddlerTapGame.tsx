'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Volume2,
  RotateCcw,
  Sparkles,
  Trophy,
  Shapes,
  Palette,
  Music,
  CheckCircle2,
} from 'lucide-react';
import { GameSfx } from './gameSound';

export type ToddlerCategoryKey = 'objects' | 'colors' | 'sounds';

interface ToddlerItem {
  id: string;
  symbol: string;
  label: string;
  spokenPrompt: string;
  subHint?: string;
  cardBg: string;
  borderColor: string;
}

export const TODDLER_CATEGORIES: Record<
  ToddlerCategoryKey,
  { name: string; icon: string; desc: string; items: ToddlerItem[] }
> = {
  objects: {
    name: 'Kenali Benda',
    icon: '🧸',
    desc: 'Mengenal benda & hewan sekitar',
    items: [
      { id: 'obj-kucing', symbol: '🐱', label: 'Kucing', spokenPrompt: 'Sentuh gambar Kucing', cardBg: 'bg-amber-50/80', borderColor: 'border-amber-200' },
      { id: 'obj-mobil', symbol: '🚗', label: 'Mobil', spokenPrompt: 'Mana gambar Mobil?', cardBg: 'bg-rose-50/80', borderColor: 'border-rose-200' },
      { id: 'obj-apel', symbol: '🍎', label: 'Apel', spokenPrompt: 'Sentuh buah Apel', cardBg: 'bg-red-50/80', borderColor: 'border-red-200' },
      { id: 'obj-bola', symbol: '⚽', label: 'Bola', spokenPrompt: 'Mana gambar Bola?', cardBg: 'bg-sky-50/80', borderColor: 'border-sky-200' },
      { id: 'obj-ikan', symbol: '🐟', label: 'Ikan', spokenPrompt: 'Sentuh gambar Ikan', cardBg: 'bg-cyan-50/80', borderColor: 'border-cyan-200' },
      { id: 'obj-bintang', symbol: '⭐', label: 'Bintang', spokenPrompt: 'Mana gambar Bintang?', cardBg: 'bg-yellow-50/80', borderColor: 'border-yellow-200' },
      { id: 'obj-rumah', symbol: '🏠', label: 'Rumah', spokenPrompt: 'Sentuh gambar Rumah', cardBg: 'bg-emerald-50/80', borderColor: 'border-emerald-200' },
      { id: 'obj-buku', symbol: '📖', label: 'Buku', spokenPrompt: 'Mana gambar Buku?', cardBg: 'bg-indigo-50/80', borderColor: 'border-indigo-200' },
    ],
  },
  colors: {
    name: 'Tebak Warna',
    icon: '🎨',
    desc: 'Belajar warna lewat benda',
    items: [
      { id: 'col-merah', symbol: '🍓', label: 'Merah', spokenPrompt: 'Sentuh yang warnanya Merah', cardBg: 'bg-rose-100/90', borderColor: 'border-rose-300' },
      { id: 'col-kuning', symbol: '🍌', label: 'Kuning', spokenPrompt: 'Mana yang warnanya Kuning?', cardBg: 'bg-amber-100/90', borderColor: 'border-amber-300' },
      { id: 'col-hijau', symbol: '🐸', label: 'Hijau', spokenPrompt: 'Sentuh yang warnanya Hijau', cardBg: 'bg-emerald-100/90', borderColor: 'border-emerald-300' },
      { id: 'col-biru', symbol: '🐳', label: 'Biru', spokenPrompt: 'Mana yang warnanya Biru?', cardBg: 'bg-sky-100/90', borderColor: 'border-sky-300' },
      { id: 'col-oranye', symbol: '🍊', label: 'Oranye', spokenPrompt: 'Sentuh yang warnanya Oranye', cardBg: 'bg-orange-100/90', borderColor: 'border-orange-300' },
      { id: 'col-ungu', symbol: '🍇', label: 'Ungu', spokenPrompt: 'Mana yang warnanya Ungu?', cardBg: 'bg-purple-100/90', borderColor: 'border-purple-300' },
    ],
  },
  sounds: {
    name: 'Suara Hewan',
    icon: '🐮',
    desc: 'Menebak hewan dari suaranya',
    items: [
      { id: 'snd-kucing', symbol: '🐱', label: 'Kucing', subHint: '“Meong... Meong!”', spokenPrompt: 'Hewan mana yang bersuara Meong, Meong?', cardBg: 'bg-amber-50/90', borderColor: 'border-amber-200' },
      { id: 'snd-sapi', symbol: '🐮', label: 'Sapi', subHint: '“Mooo... Mooo!”', spokenPrompt: 'Hewan mana yang bersuara Mooo, Mooo?', cardBg: 'bg-stone-100/90', borderColor: 'border-stone-300' },
      { id: 'snd-ayam', symbol: '🐔', label: 'Ayam', subHint: '“Kukuruyuk!”', spokenPrompt: 'Hewan mana yang bersuara Kukuruyuk?', cardBg: 'bg-orange-50/90', borderColor: 'border-orange-200' },
      { id: 'snd-bebek', symbol: '🦆', label: 'Bebek', subHint: '“Kwek... Kwek!”', spokenPrompt: 'Hewan mana yang bersuara Kwek, Kwek?', cardBg: 'bg-yellow-50/90', borderColor: 'border-yellow-200' },
      { id: 'snd-kambing', symbol: '🐐', label: 'Kambing', subHint: '“Mbek... Mbek!”', spokenPrompt: 'Hewan mana yang bersuara Mbek, Mbek?', cardBg: 'bg-emerald-50/90', borderColor: 'border-emerald-200' },
      { id: 'snd-singa', symbol: '🦁', label: 'Singa', subHint: '“Auuuumm!”', spokenPrompt: 'Hewan mana yang mengaum Auuuumm?', cardBg: 'bg-rose-50/90', borderColor: 'border-rose-200' },
    ],
  },
};

const TOTAL_ROUNDS = 6;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface ToddlerTapGameProps {
  initialCategory: ToddlerCategoryKey;
  soundEnabled: boolean;
  paused: boolean;
  sfx: GameSfx;
  onExitLobby: () => void;
}

export function ToddlerTapGame({
  initialCategory,
  soundEnabled,
  paused,
  sfx,
  onExitLobby,
}: ToddlerTapGameProps) {
  const [category, setCategory] = useState<ToddlerCategoryKey>(initialCategory);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [options, setOptions] = useState<ToddlerItem[]>([]);
  const [targetItem, setTargetItem] = useState<ToddlerItem | null>(null);
  const [gentleShakeId, setGentleShakeId] = useState<string | null>(null);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<boolean>(false);

  const speakIndonesian = useCallback(
    (text: string) => {
      if (!soundEnabled || paused || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = 0.9;
        utterance.pitch = 1.15;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Abaikan jika browser membatasi autoplay speech
      }
    },
    [soundEnabled, paused]
  );

  const prepareRound = useCallback(
    (cat: ToddlerCategoryKey, autoSpeak = true) => {
      const pool = TODDLER_CATEGORIES[cat].items;
      const picked = shuffleArray(pool).slice(0, 4);
      const chosenTarget = picked[Math.floor(Math.random() * picked.length)] || picked[0];

      setOptions(picked);
      setTargetItem(chosenTarget);
      setGentleShakeId(null);
      setCelebratingId(null);

      if (autoSpeak && chosenTarget) {
        setTimeout(() => speakIndonesian(chosenTarget.spokenPrompt), 250);
      }
    },
    [speakIndonesian]
  );

  const startSession = useCallback(
    (cat: ToddlerCategoryKey = category) => {
      setRoundIndex(0);
      setCompleted(false);
      prepareRound(cat, true);
    },
    [category, prepareRound]
  );

  useEffect(() => {
    startSession(initialCategory);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [initialCategory, startSession]);

  const handleSwitchCategory = (nextCat: ToddlerCategoryKey) => {
    setCategory(nextCat);
    startSession(nextCat);
  };

  const handleSelectCard = (item: ToddlerItem) => {
    if (!targetItem || celebratingId || completed || paused) return;

    if (item.id === targetItem.id) {
      sfx.match();
      setCelebratingId(item.id);
      speakIndonesian(`Pintar! Ini ${item.label}.`);

      setTimeout(() => {
        if (roundIndex + 1 >= TOTAL_ROUNDS) {
          setCompleted(true);
          sfx.win();
          speakIndonesian('Hebat sekali! Semua pertanyaan selesai.');
        } else {
          setRoundIndex((r) => r + 1);
          prepareRound(category, true);
        }
      }, 1350);
    } else {
      sfx.flip();
      setGentleShakeId(item.id);
      speakIndonesian(`Ini ${item.label}. Coba cari ${targetItem.label} ya.`);
      setTimeout(() => setGentleShakeId(null), 1000);
    }
  };

  return (
    <section className="flex-1 min-h-0 h-full w-full rounded-[26px] bg-white p-3 sm:p-5 border border-stone-200/80 shadow-sm flex flex-col gap-3">
      {/* Bar Kategori & Progres Ronde */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F6] rounded-2xl p-2 sm:p-2.5 border border-stone-200/70">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(Object.keys(TODDLER_CATEGORIES) as ToddlerCategoryKey[]).map((key) => {
            const active = category === key;
            const IconComp = key === 'objects' ? Shapes : key === 'colors' ? Palette : Music;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSwitchCategory(key)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#3B665A] text-white shadow-2xs'
                    : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-100'
                }`}
              >
                <IconComp className="h-3.5 w-3.5" />
                <span>{TODDLER_CATEGORIES[key].name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            {Array.from({ length: TOTAL_ROUNDS }, (_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx < roundIndex || completed
                    ? 'w-4 bg-[#3B665A]'
                    : idx === roundIndex
                    ? 'w-4 bg-amber-400'
                    : 'w-2 bg-stone-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => startSession(category)}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200/80 hover:bg-stone-50 p-1.5 text-stone-600 cursor-pointer"
            title="Mulai ulang dari awal"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {completed ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="rounded-[26px] bg-gradient-to-b from-[#F3F8F5] to-white border border-[#CFE2DB] p-6 sm:p-8 text-center space-y-4 max-w-md w-full">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
              <Trophy className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-[#2F5249]">
                Pintar Sekali!
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Adik sudah berhasil mengenal semua gambar & suara hari ini. Yuk peluk Ayah atau Ibu!
              </p>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row justify-center gap-2">
              <button
                type="button"
                onClick={() => startSession(category)}
                className="rounded-2xl bg-[#3B665A] text-white px-5 py-2.5 text-xs sm:text-sm font-semibold hover:bg-[#2F5249] cursor-pointer"
              >
                Main Lagi
              </button>
              <button
                type="button"
                onClick={onExitLobby}
                className="rounded-2xl bg-white border border-stone-200 text-stone-700 px-5 py-2.5 text-xs sm:text-sm font-semibold hover:bg-stone-50 cursor-pointer"
              >
                Pilih Game Lain
              </button>
            </div>
          </div>
        </div>
      ) : (
        targetItem && (
          <div className="flex-1 min-h-0 max-w-2xl w-full mx-auto flex flex-col justify-center gap-3">
            {/* Kotak Instruksi Suara & Teks Besar */}
            <div className="shrink-0 rounded-[22px] bg-gradient-to-r from-[#EBF3EF] via-[#F3F8F5] to-[#F7ECEE] border border-[#CFE2DB] p-3 sm:p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#3B665A]">
                  <Sparkles className="h-3 w-3" />
                  <span>Pertanyaan {roundIndex + 1}/{TOTAL_ROUNDS}</span>
                </span>
                <h3 className="text-base sm:text-xl font-bold text-stone-800 leading-tight truncate">
                  {targetItem.spokenPrompt}
                </h3>
                {targetItem.subHint && (
                  <p className="text-xs sm:text-sm font-semibold text-[#8E4A55]">
                    {targetItem.subHint}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => speakIndonesian(targetItem.spokenPrompt)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] active:scale-95 text-white px-3.5 py-2.5 text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Volume2 className="h-4 w-4 animate-pulse" />
                <span className="hidden sm:inline">Dengar Lagi</span>
              </button>
            </div>

            {/* Grid 2x2 Kartu Sentuh Raksasa */}
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-2.5 sm:gap-4">
              {options.map((item) => {
                const isRight = celebratingId === item.id;
                const isGentleShaking = gentleShakeId === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectCard(item)}
                    className={`relative rounded-[24px] border-3 p-3 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none shadow-sm active:scale-95 ${
                      isRight
                        ? 'bg-[#EBF3EF] border-[#3B665A] scale-[1.02] ring-4 ring-[#3B665A]/20'
                        : isGentleShaking
                        ? 'bg-stone-50 border-stone-300 opacity-75 scale-95'
                        : `${item.cardBg} ${item.borderColor} hover:scale-[1.01]`
                    }`}
                  >
                    {isRight && (
                      <span className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#3B665A] text-white shadow-sm">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    )}

                    <span className="text-5xl sm:text-7xl leading-none drop-shadow-xs">
                      {item.symbol}
                    </span>

                    <span className="mt-2 text-sm sm:text-lg font-bold text-stone-800">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )
      )}
    </section>
  );
}