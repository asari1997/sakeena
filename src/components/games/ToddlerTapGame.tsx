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
  {
    name: string;
    icon: string;
    desc: string;
    items: ToddlerItem[];
  }
> = {
  objects: {
    name: 'Kenali Benda',
    icon: '🧸',
    desc: 'Mengenal benda & hewan sekitar',
    items: [
      {
        id: 'obj-kucing',
        symbol: '🐱',
        label: 'Kucing',
        spokenPrompt: 'Sentuh gambar Kucing',
        cardBg: 'bg-amber-50/80',
        borderColor: 'border-amber-200',
      },
      {
        id: 'obj-mobil',
        symbol: '🚗',
        label: 'Mobil',
        spokenPrompt: 'Mana gambar Mobil?',
        cardBg: 'bg-rose-50/80',
        borderColor: 'border-rose-200',
      },
      {
        id: 'obj-apel',
        symbol: '🍎',
        label: 'Apel',
        spokenPrompt: 'Sentuh buah Apel',
        cardBg: 'bg-red-50/80',
        borderColor: 'border-red-200',
      },
      {
        id: 'obj-bola',
        symbol: '⚽',
        label: 'Bola',
        spokenPrompt: 'Mana gambar Bola?',
        cardBg: 'bg-sky-50/80',
        borderColor: 'border-sky-200',
      },
      {
        id: 'obj-ikan',
        symbol: '🐟',
        label: 'Ikan',
        spokenPrompt: 'Sentuh gambar Ikan',
        cardBg: 'bg-cyan-50/80',
        borderColor: 'border-cyan-200',
      },
      {
        id: 'obj-bintang',
        symbol: '⭐',
        label: 'Bintang',
        spokenPrompt: 'Mana gambar Bintang?',
        cardBg: 'bg-yellow-50/80',
        borderColor: 'border-yellow-200',
      },
      {
        id: 'obj-rumah',
        symbol: '🏠',
        label: 'Rumah',
        spokenPrompt: 'Sentuh gambar Rumah',
        cardBg: 'bg-emerald-50/80',
        borderColor: 'border-emerald-200',
      },
      {
        id: 'obj-buku',
        symbol: '📖',
        label: 'Buku',
        spokenPrompt: 'Mana gambar Buku?',
        cardBg: 'bg-indigo-50/80',
        borderColor: 'border-indigo-200',
      },
    ],
  },
  colors: {
    name: 'Tebak Warna',
    icon: '🎨',
    desc: 'Belajar warna lewat benda',
    items: [
      {
        id: 'col-merah',
        symbol: '🍓',
        label: 'Merah',
        spokenPrompt: 'Sentuh yang warnanya Merah',
        cardBg: 'bg-rose-100/90',
        borderColor: 'border-rose-300',
      },
      {
        id: 'col-kuning',
        symbol: '🍌',
        label: 'Kuning',
        spokenPrompt: 'Mana yang warnanya Kuning?',
        cardBg: 'bg-amber-100/90',
        borderColor: 'border-amber-300',
      },
      {
        id: 'col-hijau',
        symbol: '🐸',
        label: 'Hijau',
        spokenPrompt: 'Sentuh yang warnanya Hijau',
        cardBg: 'bg-emerald-100/90',
        borderColor: 'border-emerald-300',
      },
      {
        id: 'col-biru',
        symbol: '🐳',
        label: 'Biru',
        spokenPrompt: 'Mana yang warnanya Biru?',
        cardBg: 'bg-sky-100/90',
        borderColor: 'border-sky-300',
      },
      {
        id: 'col-oranye',
        symbol: '🍊',
        label: 'Oranye',
        spokenPrompt: 'Sentuh yang warnanya Oranye',
        cardBg: 'bg-orange-100/90',
        borderColor: 'border-orange-300',
      },
      {
        id: 'col-ungu',
        symbol: '🍇',
        label: 'Ungu',
        spokenPrompt: 'Mana yang warnanya Ungu?',
        cardBg: 'bg-purple-100/90',
        borderColor: 'border-purple-300',
      },
    ],
  },
  sounds: {
    name: 'Suara Hewan',
    icon: '🐮',
    desc: 'Menebak hewan dari suaranya',
    items: [
      {
        id: 'snd-kucing',
        symbol: '🐱',
        label: 'Kucing',
        subHint: '“Meong... Meong!”',
        spokenPrompt: 'Hewan mana yang bersuara Meong, Meong?',
        cardBg: 'bg-amber-50/90',
        borderColor: 'border-amber-200',
      },
      {
        id: 'snd-sapi',
        symbol: '🐮',
        label: 'Sapi',
        subHint: '“Mooo... Mooo!”',
        spokenPrompt: 'Hewan mana yang bersuara Mooo, Mooo?',
        cardBg: 'bg-stone-100/90',
        borderColor: 'border-stone-300',
      },
      {
        id: 'snd-ayam',
        symbol: '🐔',
        label: 'Ayam',
        subHint: '“Kukuruyuk!”',
        spokenPrompt: 'Hewan mana yang bersuara Kukuruyuk?',
        cardBg: 'bg-orange-50/90',
        borderColor: 'border-orange-200',
      },
      {
        id: 'snd-bebek',
        symbol: '🦆',
        label: 'Bebek',
        subHint: '“Kwek... Kwek!”',
        spokenPrompt: 'Hewan mana yang bersuara Kwek, Kwek?',
        cardBg: 'bg-yellow-50/90',
        borderColor: 'border-yellow-200',
      },
      {
        id: 'snd-kambing',
        symbol: '🐐',
        label: 'Kambing',
        subHint: '“Mbek... Mbek!”',
        spokenPrompt: 'Hewan mana yang bersuara Mbek, Mbek?',
        cardBg: 'bg-emerald-50/90',
        borderColor: 'border-emerald-200',
      },
      {
        id: 'snd-singa',
        symbol: '🦁',
        label: 'Singa',
        subHint: '“Auuuumm!”',
        spokenPrompt: 'Hewan mana yang mengaum Auuuumm?',
        cardBg: 'bg-rose-50/90',
        borderColor: 'border-rose-200',
      },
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
  const [category, setCategory] =
    useState<ToddlerCategoryKey>(initialCategory);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [options, setOptions] = useState<ToddlerItem[]>([]);
  const [targetItem, setTargetItem] = useState<ToddlerItem | null>(null);
  const [gentleShakeId, setGentleShakeId] = useState<string | null>(null);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<boolean>(false);

  // Fungsi suara ramah balita menggunakan Web Speech API Bahasa Indonesia
  const speakIndonesian = useCallback(
    (text: string) => {
      if (!soundEnabled || paused || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = 0.9; // Sedikit lebih lambat agar jelas bagi balita
        utterance.pitch = 1.15; // Nada ramah & hangat
        window.speechSynthesis.speak(utterance);
      } catch {
        // Abaikan jika browser membatasi autoplay speech
      }
    },
    [soundEnabled, paused]
  );

  // Siapkan 4 kartu pilihan acak untuk ronde saat ini
  const prepareRound = useCallback(
    (cat: ToddlerCategoryKey, autoSpeak = true) => {
      const pool = TODDLER_CATEGORIES[cat].items;
      const picked = shuffleArray(pool).slice(0, 4);
      const chosenTarget =
        picked[Math.floor(Math.random() * picked.length)] || picked[0];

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
      }, 2200);
    } else {
      // Umpan balik lembut tanpa membuat anak kecewa
      sfx.flip();
      setGentleShakeId(item.id);
      speakIndonesian(`Ini ${item.label}. Coba cari ${targetItem.label} ya.`);
      setTimeout(() => setGentleShakeId(null), 2200);
    }
  };

  return (
    <section className="rounded-[30px] bg-white p-4 sm:p-7 border border-stone-200/80 shadow-sm space-y-5">
      {/* Bar Kategori & Progres Ronde */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF8F6] rounded-2xl p-3 border border-stone-200/70">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(Object.keys(TODDLER_CATEGORIES) as ToddlerCategoryKey[]).map(
            (key) => {
              const active = category === key;
              const IconComp =
                key === 'objects'
                  ? Shapes
                  : key === 'colors'
                  ? Palette
                  : Music;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSwitchCategory(key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#3B665A] text-white shadow-2xs'
                      : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-100'
                  }`}
                >
                  <IconComp className="h-3.5 w-3.5" />
                  <span>{TODDLER_CATEGORIES[key].name}</span>
                </button>
              );
            }
          )}
        </div>

        {/* Indikator Progres Titik Bulat Ramah Anak */}
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: TOTAL_ROUNDS }, (_, idx) => (
              <span
                key={idx}
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  idx < roundIndex || completed
                    ? 'w-5 bg-[#3B665A]'
                    : idx === roundIndex
                    ? 'w-5 bg-amber-400'
                    : 'w-2.5 bg-stone-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => startSession(category)}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200/80 hover:bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-600 cursor-pointer"
            title="Mulai ulang dari awal"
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
              Pintar Sekali!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Adik sudah berhasil mengenal semua gambar & suara hari ini. Yuk
              peluk Ayah atau Ibu!
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startSession(category)}
              className="rounded-2xl bg-[#3B665A] text-white px-6 py-3 text-xs sm:text-sm font-semibold hover:bg-[#2F5249] cursor-pointer"
            >
              Main Lagi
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
        targetItem && (
          <div className="max-w-2xl mx-auto space-y-5">
            {/* Kotak Instruksi Suara & Teks Besar */}
            <div className="rounded-[26px] bg-gradient-to-r from-[#EBF3EF] via-[#F3F8F5] to-[#F7ECEE] border border-[#CFE2DB] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#3B665A]">
                  <Sparkles className="h-3 w-3" />
                  <span>Pertanyaan {roundIndex + 1} dari {TOTAL_ROUNDS}</span>
                </span>
                <h3 className="text-lg sm:text-2xl font-bold text-stone-800">
                  {targetItem.spokenPrompt}
                </h3>
                {targetItem.subHint && (
                  <p className="text-sm font-semibold text-[#8E4A55]">
                    {targetItem.subHint}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => speakIndonesian(targetItem.spokenPrompt)}
                className="shrink-0 inline-flex items-center gap-2 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] active:scale-95 text-white px-4 py-3 text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
              >
                <Volume2 className="h-5 w-5 animate-pulse" />
                <span>Dengar Lagi</span>
              </button>
            </div>

            {/* Grid 2x2 Kartu Sentuh Raksasa untuk Jari Kecil Balita */}
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
              {options.map((item) => {
                const isRight = celebratingId === item.id;
                const isGentleShaking = gentleShakeId === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectCard(item)}
                    className={`relative aspect-[4/3] sm:aspect-square rounded-[28px] border-3 p-4 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none shadow-sm active:scale-95 ${
                      isRight
                        ? 'bg-[#EBF3EF] border-[#3B665A] scale-[1.03] ring-4 ring-[#3B665A]/20'
                        : isGentleShaking
                        ? 'bg-stone-50 border-stone-300 opacity-75 scale-95'
                        : `${item.cardBg} ${item.borderColor} hover:scale-[1.01]`
                    }`}
                  >
                    {isRight && (
                      <span className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#3B665A] text-white shadow-sm">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                    )}

                    <span className="text-6xl sm:text-7xl leading-none drop-shadow-xs">
                      {item.symbol}
                    </span>

                    <span className="mt-3 text-base sm:text-lg font-bold text-stone-800">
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