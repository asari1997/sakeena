'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, Waves } from 'lucide-react';

interface SensoryZenProps {
  soundEnabled?: boolean;
}

interface BubbleItem {
  id: number;
  xPct: number;
  yPct: number;
  sizePx: number;
  hueClass: string;
  noteFreq: number;
  popped: boolean;
}

interface FireflyDot {
  id: number;
  x: number;
  y: number;
  size: number;
}

const PENTATONIC_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
const BUBBLE_COLORS = [
  'bg-sky-200/75 border-sky-300',
  'bg-emerald-200/75 border-emerald-300',
  'bg-amber-200/75 border-amber-300',
  'bg-rose-200/75 border-rose-300',
  'bg-indigo-200/75 border-indigo-300',
];

function createBubbleBatch(): BubbleItem[] {
  return Array.from({ length: 14 }, (_, idx) => ({
    id: Date.now() + idx,
    xPct: 12 + ((idx * 19 + Math.floor(Math.random() * 12)) % 76),
    yPct: 16 + ((idx * 23 + Math.floor(Math.random() * 14)) % 68),
    sizePx: 48 + (idx % 3) * 14,
    hueClass: BUBBLE_COLORS[idx % BUBBLE_COLORS.length],
    noteFreq: PENTATONIC_FREQS[idx % PENTATONIC_FREQS.length],
    popped: false,
  }));
}

export default function SensoryZen({ soundEnabled = true }: SensoryZenProps) {
  const [activity, setActivity] = useState<'bubbles' | 'fireflies'>('bubbles');
  const [bubbles, setBubbles] = useState<BubbleItem[]>(() => createBubbleBatch());
  const [fireflies, setFireflies] = useState<FireflyDot[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playSoftChime = useCallback(
    (freq: number) => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.68);
      } catch {
        // Abaikan jika audio belum diizinkan
      }
    },
    [soundEnabled]
  );

  const handlePopBubble = (bubble: BubbleItem) => {
    if (bubble.popped) return;
    playSoftChime(bubble.noteFreq);
    setBubbles((prev) => {
      const updated = prev.map((b) =>
        b.id === bubble.id ? { ...b, popped: true } : b
      );
      if (updated.every((b) => b.popped)) {
        setTimeout(() => setBubbles(createBubbleBatch()), 450);
      }
      return updated;
    });
  };

  const handleSpawnFirefly = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const id = Date.now() + Math.random();
    const freq = PENTATONIC_FREQS[Math.floor(Math.random() * PENTATONIC_FREQS.length)];

    playSoftChime(freq);
    setFireflies((prev) => [
      ...prev.slice(-18),
      { id, x, y, size: 18 + Math.round(Math.random() * 18) },
    ]);

    setTimeout(() => {
      setFireflies((prev) => prev.filter((f) => f.id !== id));
    }, 1800);
  };

  const poppedCount = bubbles.filter((b) => b.popped).length;

  return (
    <div className="flex-1 min-h-0 h-full w-full max-w-5xl mx-auto flex flex-col gap-2.5 antialiased">
      {/* Switcher Aktivitas Sensori */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="inline-flex gap-1 rounded-2xl bg-white border border-stone-200/80 p-1">
          <button
            type="button"
            onClick={() => setActivity('bubbles')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
              activity === 'bubbles'
                ? 'bg-sky-700 text-white'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Waves className="h-3.5 w-3.5" />
            <span>Gelembung Nada</span>
          </button>

          <button
            type="button"
            onClick={() => setActivity('fireflies')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
              activity === 'fireflies'
                ? 'bg-[#2F574D] text-white'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Kunang-Kunang</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activity === 'bubbles' && (
            <span className="hidden sm:inline-flex rounded-full bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-1 text-[11px] font-bold">
              {poppedCount}/{bubbles.length}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setBubbles(createBubbleBatch());
              setFireflies([]);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-stone-100 border border-stone-200/80 px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-stone-600 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
        </div>
      </div>

      {/* Kanvas Sensori Fullscreen 1 Layar */}
      {activity === 'bubbles' ? (
        <div className="relative flex-1 min-h-0 w-full rounded-[26px] bg-gradient-to-b from-sky-50 via-cyan-50/70 to-emerald-50/80 border border-stone-200/80 overflow-hidden select-none">
          <p className="absolute top-3.5 inset-x-4 text-center text-[11px] sm:text-xs font-medium text-sky-900/60 pointer-events-none">
            Sentuh gelembung warna-warni untuk mendengarkan nada lembut
          </p>

          {bubbles.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => handlePopBubble(b)}
              style={{
                left: `${b.xPct}%`,
                top: `${b.yPct}%`,
                width: `${b.sizePx}px`,
                height: `${b.sizePx}px`,
              }}
              aria-label="Gelembung nada"
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 backdrop-blur-xs shadow-inner transition-all duration-300 cursor-pointer ${
                b.hueClass
              } ${
                b.popped
                  ? 'scale-150 opacity-0 pointer-events-none'
                  : 'hover:scale-110 active:scale-90'
              }`}
            >
              <span className="block h-2.5 w-2.5 rounded-full bg-white/80 ml-2.5 -mt-3" />
            </button>
          ))}
        </div>
      ) : (
        <div
          onPointerDown={handleSpawnFirefly}
          onPointerMove={(e) => {
            if (e.buttons === 1) handleSpawnFirefly(e);
          }}
          className="relative flex-1 min-h-0 w-full rounded-[26px] bg-gradient-to-b from-[#1A2E29] via-[#223C35] to-[#172824] border border-stone-800 overflow-hidden select-none touch-none cursor-pointer"
        >
          <p className="absolute top-3.5 inset-x-4 text-center text-[11px] sm:text-xs font-medium text-emerald-100/70 pointer-events-none">
            Sentuh atau usap layar gelap untuk memunculkan kunang-kunang
          </p>

          {fireflies.map((f) => (
            <span
              key={f.id}
              style={{
                left: `${f.x}%`,
                top: `${f.y}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200 shadow-[0_0_24px_8px_rgba(253,230,138,0.65)] animate-ping"
            />
          ))}
        </div>
      )}
    </div>
  );
}