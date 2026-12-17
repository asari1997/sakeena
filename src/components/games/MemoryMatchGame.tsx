'use client';

import { useCallback, useEffect, useState } from 'react';
import { Flame, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { GameSfx } from './gameSound';

export type MemoryThemeKey = 'fruits' | 'animals' | 'hijaiyah';
export type MemoryDifficulty = 'easy' | 'medium';

interface MemoryItem {
  id: string;
  symbol: string;
  label: string;
}

interface MemoryCardState {
  uid: string;
  pairId: string;
  symbol: string;
  label: string;
  isFlipped: boolean;
  isMatched: boolean;
}

export const MEMORY_THEMES: Record<
  MemoryThemeKey,
  { name: string; icon: string; accent: string; items: MemoryItem[] }
> = {
  fruits: {
    name: 'Buah & Sayur',
    icon: '🍎',
    accent: 'from-emerald-600 to-teal-700',
    items: [
      { id: 'apel', symbol: '🍎', label: 'Apel' },
      { id: 'pisang', symbol: '🍌', label: 'Pisang' },
      { id: 'jeruk', symbol: '🍊', label: 'Jeruk' },
      { id: 'semangka', symbol: '🍉', label: 'Semangka' },
      { id: 'wortel', symbol: '🥕', label: 'Wortel' },
      { id: 'anggur', symbol: '🍇', label: 'Anggur' },
      { id: 'stroberi', symbol: '🍓', label: 'Stroberi' },
      { id: 'alpukat', symbol: '🥑', label: 'Alpukat' },
    ],
  },
  animals: {
    name: 'Satwa Lucu',
    icon: '🦁',
    accent: 'from-amber-500 to-orange-600',
    items: [
      { id: 'kucing', symbol: '🐱', label: 'Kucing' },
      { id: 'kelinci', symbol: '🐰', label: 'Kelinci' },
      { id: 'gajah', symbol: '🐘', label: 'Gajah' },
      { id: 'jerapah', symbol: '🦒', label: 'Jerapah' },
      { id: 'kupu', symbol: '🦋', label: 'Kupu-kupu' },
      { id: 'lebah', symbol: '🐝', label: 'Lebah' },
      { id: 'penyu', symbol: '🐢', label: 'Penyu' },
      { id: 'singa', symbol: '🦁', label: 'Singa' },
    ],
  },
  hijaiyah: {
    name: 'Hijaiyah',
    icon: 'ب',
    accent: 'from-[#3B665A] to-[#26473E]',
    items: [
      { id: 'alif', symbol: 'ا', label: 'Alif' },
      { id: 'ba', symbol: 'ب', label: 'Ba' },
      { id: 'ta', symbol: 'ت', label: 'Ta' },
      { id: 'tsa', symbol: 'ث', label: 'Tsa' },
      { id: 'jim', symbol: 'ج', label: 'Jim' },
      { id: 'ha', symbol: 'ح', label: 'Ha' },
      { id: 'dal', symbol: 'د', label: 'Dal' },
      { id: 'sin', symbol: 'س', label: 'Sin' },
    ],
  },
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatSeconds(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function speakWord(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'id-ID';
    u.rate = 0.98;
    u.pitch = 1.06;
    window.speechSynthesis.speak(u);
  } catch {
    // Abaikan jika browser memblokir audio
  }
}

interface MemoryMatchGameProps {
  theme: MemoryThemeKey;
  difficulty: MemoryDifficulty;
  paused: boolean;
  sfx: GameSfx;
  onExitLobby: () => void;
}

export function MemoryMatchGame({
  theme,
  difficulty,
  paused,
  sfx,
  onExitLobby,
}: MemoryMatchGameProps) {
  const [cards, setCards] = useState<MemoryCardState[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [elapsed, setElapsed] = useState<number>(0);
  const [locked, setLocked] = useState<boolean>(false);
  const [won, setWon] = useState<boolean>(false);

  const initDeck = useCallback(() => {
    const pairCount = difficulty === 'easy' ? 6 : 8;
    const selectedItems = MEMORY_THEMES[theme].items.slice(0, pairCount);
    const deck: MemoryCardState[] = shuffleArray(
      selectedItems.flatMap((item) => [
        { uid: `${item.id}-a`, pairId: item.id, symbol: item.symbol, label: item.label, isFlipped: false, isMatched: false },
        { uid: `${item.id}-b`, pairId: item.id, symbol: item.symbol, label: item.label, isFlipped: false, isMatched: false },
      ])
    );

    setCards(deck);
    setFlippedIndices([]);
    setMoves(0);
    setCombo(0);
    setElapsed(0);
    setLocked(false);
    setWon(false);
  }, [theme, difficulty]);

  useEffect(() => {
    initDeck();
  }, [initDeck]);

  useEffect(() => {
    if (won || paused) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [won, paused]);

  const handleCardClick = (index: number) => {
    if (locked || won || paused) return;
    const target = cards[index];
    if (!target || target.isFlipped || target.isMatched) return;

    sfx.flip();
    const nextCards = cards.map((c, idx) =>
      idx === index ? { ...c, isFlipped: true } : c
    );
    const nextFlipped = [...flippedIndices, index];
    setCards(nextCards);
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setLocked(true);
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = nextCards[firstIdx];
      const secondCard = nextCards[secondIdx];

      if (firstCard.pairId === secondCard.pairId) {
        setTimeout(() => {
          sfx.match();
          speakWord(firstCard.label);
          setCombo((c) => c + 1);
          const matchedDeck = nextCards.map((c, idx) =>
            idx === firstIdx || idx === secondIdx ? { ...c, isMatched: true } : c
          );
          setCards(matchedDeck);
          setFlippedIndices([]);
          setLocked(false);

          if (matchedDeck.every((c) => c.isMatched)) {
            setWon(true);
            sfx.win();
            speakWord('Hebat! Semua pasangan kartu cocok.');
          }
        }, 360);
      } else {
        setTimeout(() => {
          sfx.miss();
          setCombo(0);
          setCards((prev) =>
            prev.map((c, idx) =>
              idx === firstIdx || idx === secondIdx ? { ...c, isFlipped: false } : c
            )
          );
          setFlippedIndices([]);
          setLocked(false);
        }, 700);
      }
    }
  };

  return (
    <section className="flex-1 min-h-0 h-full w-full rounded-[26px] bg-white p-3 sm:p-5 border border-stone-200/80 shadow-sm flex flex-col gap-3">
      {/* HUD Status Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F6] rounded-2xl p-2 sm:p-2.5 border border-stone-200/70">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-xl bg-white border border-stone-200/80 flex items-center justify-center text-base font-bold text-[#2F5249]">
            {MEMORY_THEMES[theme].icon}
          </span>
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-stone-800 leading-tight">
              {MEMORY_THEMES[theme].name}
            </h2>
            <p className="text-[10px] sm:text-[11px] text-stone-500">
              {cards.filter((c) => c.isMatched).length / 2} / {cards.length / 2} pasang
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-amber-100 text-amber-800 px-2 py-1 text-[11px] font-bold animate-bounce">
              <Flame className="h-3 w-3 text-amber-600" />
              <span>{combo}x</span>
            </span>
          )}

          <div className="rounded-xl bg-white px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-stone-700 border border-stone-200/70 tabular-nums">
            Langkah: {moves}
          </div>

          <div className="hidden sm:block rounded-xl bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 border border-stone-200/70 tabular-nums">
            {formatSeconds(elapsed)}
          </div>

          <button
            type="button"
            onClick={initDeck}
            className="inline-flex items-center gap-1 rounded-xl bg-[#EBF3EF] hover:bg-[#DCECE5] text-[#2F5249] px-2.5 py-1 text-[11px] sm:text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Acak Ulang</span>
          </button>
        </div>
      </div>

      {won ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="rounded-[26px] bg-gradient-to-b from-[#F3F8F5] to-white border border-[#CFE2DB] p-6 sm:p-8 text-center space-y-4 max-w-md w-full">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
              <Trophy className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-[#2F5249]">
                Luar Biasa! Semua Pasangan Cocok
              </h3>
              <p className="text-xs sm:text-sm text-stone-600">
                Selesai dalam <strong>{moves} langkah</strong> dan waktu{' '}
                <strong>{formatSeconds(elapsed)}</strong>.
              </p>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row justify-center gap-2">
              <button
                type="button"
                onClick={initDeck}
                className="rounded-2xl bg-[#3B665A] text-white px-5 py-2.5 text-xs sm:text-sm font-semibold hover:bg-[#2F5249] cursor-pointer"
              >
                Main Putaran Baru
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
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div
            className={`grid gap-2 sm:gap-3 w-full mx-auto ${
              difficulty === 'easy'
                ? 'grid-cols-3 sm:grid-cols-4 max-w-[min(560px,calc(100dvh-190px))]'
                : 'grid-cols-4 max-w-[min(520px,calc(100dvh-170px))]'
            }`}
          >
            {cards.map((card, idx) => {
              const revealed = card.isFlipped || card.isMatched;
              return (
                <div
                  key={card.uid}
                  style={{ perspective: '900px' }}
                  className="aspect-square"
                >
                  <button
                    type="button"
                    onClick={() => handleCardClick(idx)}
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      transition: 'transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                    className="relative w-full h-full cursor-pointer select-none focus:outline-none"
                  >
                    {/* Sisi Belakang Kartu */}
                    <div
                      style={{ backfaceVisibility: 'hidden' }}
                      className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#3B665A] via-[#4A786B] to-[#2C4F45] border-2 border-[#32594E] shadow-sm flex flex-col items-center justify-center text-white hover:brightness-105"
                    >
                      <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-white/12 flex items-center justify-center">
                        <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-white/75" />
                      </div>
                    </div>

                    {/* Sisi Depan Kartu */}
                    <div
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                      }}
                      className={`absolute inset-0 rounded-2xl border-2 flex flex-col items-center justify-center p-1 shadow-sm transition-colors ${
                        card.isMatched
                          ? 'bg-[#EBF3EF] border-[#6BA08E]'
                          : 'bg-white border-stone-200'
                      }`}
                    >
                      <span
                        className={`${
                          theme === 'hijaiyah'
                            ? 'text-2xl sm:text-4xl font-bold text-[#2F5249]'
                            : 'text-2xl sm:text-4xl'
                        }`}
                      >
                        {card.symbol}
                      </span>
                      <span className="mt-0.5 text-[9px] sm:text-[11px] font-semibold text-stone-700 truncate max-w-full px-1">
                        {card.label}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}