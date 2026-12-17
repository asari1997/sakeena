'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  RotateCcw,
  Shapes,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { speakIndonesianVoice, stopGameVoice } from './voiceHelper';

type MontessoriMode = 'tower' | 'category' | 'shadow';

interface TowerBlock {
  id: string;
  sizeRank: number; // 5 = paling besar, 1 = paling kecil
  widthPct: number;
  label: string;
  colorClass: string;
}

const INITIAL_TOWER_BLOCKS: TowerBlock[] = [
  { id: 'b-3', sizeRank: 3, widthPct: 64, label: 'Sedang', colorClass: 'bg-[#7EA698]' },
  { id: 'b-5', sizeRank: 5, widthPct: 96, label: 'Paling Besar', colorClass: 'bg-[#2F574D]' },
  { id: 'b-1', sizeRank: 1, widthPct: 32, label: 'Paling Kecil', colorClass: 'bg-[#C49A76]' },
  { id: 'b-4', sizeRank: 4, widthPct: 80, label: 'Besar', colorClass: 'bg-[#4C7A6D]' },
  { id: 'b-2', sizeRank: 2, widthPct: 48, label: 'Kecil', colorClass: 'bg-[#B08968]' },
];

interface SortItem {
  id: string;
  name: string;
  emoji: string;
  group: 'darat' | 'air';
}

const SORT_ITEMS: SortItem[] = [
  { id: 's-kucing', name: 'Kucing', emoji: '🐈', group: 'darat' },
  { id: 's-ikan', name: 'Ikan', emoji: '🐠', group: 'air' },
  { id: 's-kelinci', name: 'Kelinci', emoji: '🐇', group: 'darat' },
  { id: 's-gurita', name: 'Gurita', emoji: '🐙', group: 'air' },
  { id: 's-gajah', name: 'Gajah', emoji: '🐘', group: 'darat' },
  { id: 's-paus', name: 'Paus', emoji: '🐳', group: 'air' },
];

interface ShadowPair {
  id: string;
  name: string;
  emoji: string;
}

const SHADOW_PAIRS: ShadowPair[] = [
  { id: 'sh-1', name: 'Bebek', emoji: '🦆' },
  { id: 'sh-2', name: 'Payung', emoji: '☂️' },
  { id: 'sh-3', name: 'Pesawat', emoji: '✈️' },
  { id: 'sh-4', name: 'Pohon', emoji: '🌳' },
];

function playMontessoriChime(kind: 'ok' | 'miss' | 'win') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes =
      kind === 'win'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'ok'
        ? [587.33, 880]
        : [250, 200];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'miss' ? 'triangle' : 'sine';
      const now = ctx.currentTime + idx * 0.08;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(kind === 'miss' ? 0.05 : 0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    });
  } catch {
    // Abaikan jika audio diblokir browser
  }
}

export default function MontessoriSort() {
  const [mode, setMode] = useState<MontessoriMode>('tower');

  // State Mode 1: Menara Ukuran (Pink Tower)
  const [placedBlocks, setPlacedBlocks] = useState<TowerBlock[]>([]);
  const [shakeBlockId, setShakeBlockId] = useState<string | null>(null);

  // State Mode 2: Klasifikasi Keranjang
  const [sortedMap, setSortedMap] = useState<Record<string, 'darat' | 'air'>>({});
  const [selectedSortItemId, setSelectedSortItemId] = useState<string>(SORT_ITEMS[0].id);
  const [wrongBasket, setWrongBasket] = useState<'darat' | 'air' | null>(null);

  // State Mode 3: Cocokkan Bayangan
  const [matchedShadows, setMatchedShadows] = useState<Record<string, boolean>>({});
  const [selectedShadowId, setSelectedShadowId] = useState<string>(SHADOW_PAIRS[0].id);
  const [wrongShadowId, setWrongShadowId] = useState<string | null>(null);

  useEffect(() => {
    return () => stopGameVoice();
  }, []);

  const switchMode = (nextMode: MontessoriMode) => {
    stopGameVoice();
    setMode(nextMode);
    if (nextMode === 'tower') {
      speakIndonesianVoice(
        'Susun menara dari balok yang paling besar di bawah hingga paling kecil di atas',
        'montessori-tower-intro'
      );
    } else if (nextMode === 'category') {
      speakIndonesianVoice(
        'Kelompokkan hewan darat dan hewan air ke dalam keranjangnya',
        'montessori-cat-intro'
      );
    } else {
      speakIndonesianVoice(
        'Cocokkan setiap gambar dengan bayangan hitam yang sesuai',
        'montessori-shadow-intro'
      );
    }
  };

  // --- LOGIKA MODE 1: MENARA UKURAN ---
  const remainingBlocks = useMemo(() => {
    const placedIds = new Set(placedBlocks.map((b) => b.id));
    return INITIAL_TOWER_BLOCKS.filter((b) => !placedIds.has(b.id));
  }, [placedBlocks]);

  const expectedNextRank = 5 - placedBlocks.length;

  const handlePickTowerBlock = (block: TowerBlock) => {
    if (block.sizeRank === expectedNextRank) {
      const next = [...placedBlocks, block];
      setPlacedBlocks(next);
      if (next.length === 5) {
        playMontessoriChime('win');
        speakIndonesianVoice(
          'MasyaAllah, menara Montessori tersusun sempurna dari besar ke kecil!',
          'montessori-tower-done'
        );
      } else {
        playMontessoriChime('ok');
        speakIndonesianVoice(
          'Bagus! Sekarang cari balok yang lebih kecil lagi',
          'montessori-good'
        );
      }
    } else {
      playMontessoriChime('miss');
      setShakeBlockId(block.id);
      setTimeout(() => setShakeBlockId(null), 450);
      speakIndonesianVoice(
        'Pilih balok yang paling besar di antara yang tersisa dulu ya',
        'montessori-try-larger'
      );
    }
  };

  // --- LOGIKA MODE 2: KLASIFIKASI KERANJANG ---
  const unsortedItems = useMemo(
    () => SORT_ITEMS.filter((item) => !sortedMap[item.id]),
    [sortedMap]
  );

  const activeSortItem = useMemo(
    () =>
      unsortedItems.find((i) => i.id === selectedSortItemId) ||
      unsortedItems[0] ||
      null,
    [unsortedItems, selectedSortItemId]
  );

  const handlePlaceInBasket = (basket: 'darat' | 'air') => {
    if (!activeSortItem) return;
    if (activeSortItem.group === basket) {
      const nextMap = { ...sortedMap, [activeSortItem.id]: basket };
      setSortedMap(nextMap);
      const nextLeft = SORT_ITEMS.filter((i) => !nextMap[i.id]);
      if (nextLeft.length === 0) {
        playMontessoriChime('win');
        speakIndonesianVoice(
          'Hebat sekali! Semua hewan sudah berada di tempat tinggalnya',
          'montessori-cat-done'
        );
      } else {
        playMontessoriChime('ok');
        setSelectedSortItemId(nextLeft[0].id);
        speakIndonesianVoice(
          `Benar! ${activeSortItem.name} hidup di ${basket}`,
          `sort-ok-${activeSortItem.id}`
        );
      }
    } else {
      playMontessoriChime('miss');
      setWrongBasket(basket);
      setTimeout(() => setWrongBasket(null), 450);
      speakIndonesianVoice(
        `Hmm, apakah ${activeSortItem.name} hidup di ${basket}? Coba keranjang satunya`,
        'montessori-wrong-basket'
      );
    }
  };

  // --- LOGIKA MODE 3: COCOKKAN BAYANGAN ---
  const handleMatchShadow = (targetShadowId: string) => {
    if (matchedShadows[targetShadowId]) return;
    if (selectedShadowId === targetShadowId) {
      const next = { ...matchedShadows, [targetShadowId]: true };
      setMatchedShadows(next);
      const matchedItem = SHADOW_PAIRS.find((s) => s.id === targetShadowId);
      const nextUnmatched = SHADOW_PAIRS.find((s) => !next[s.id]);
      if (!nextUnmatched) {
        playMontessoriChime('win');
        speakIndonesianVoice(
          'Pintar! Semua bayangan sudah cocok dengan gambarnya',
          'montessori-shadow-done'
        );
      } else {
        playMontessoriChime('ok');
        setSelectedShadowId(nextUnmatched.id);
        speakIndonesianVoice(
          `Tepat! Itu bayangan ${matchedItem?.name}`,
          `shadow-ok-${targetShadowId}`
        );
      }
    } else {
      playMontessoriChime('miss');
      setWrongShadowId(targetShadowId);
      setTimeout(() => setWrongShadowId(null), 450);
      speakIndonesianVoice(
        'Bentuk bayangannya belum sama, perhatikan lekukannya lagi ya',
        'montessori-wrong-shadow'
      );
    }
  };

  const handleResetCurrentMode = () => {
    stopGameVoice();
    if (mode === 'tower') setPlacedBlocks([]);
    if (mode === 'category') {
      setSortedMap({});
      setSelectedSortItemId(SORT_ITEMS[0].id);
    }
    if (mode === 'shadow') {
      setMatchedShadows({});
      setSelectedShadowId(SHADOW_PAIRS[0].id);
    }
  };

  return (
    <div className="flex-1 min-h-0 h-full w-full max-w-4xl mx-auto flex flex-col gap-2.5 antialiased">
      {/* NAVIGASI 3 AKTIVITAS MONTESSORI */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white border border-stone-200/80 p-1">
          {[
            { id: 'tower', label: 'Menara Ukuran', icon: Layers },
            { id: 'category', label: 'Kelompok Hewan', icon: Sparkles },
            { id: 'shadow', label: 'Cocok Bayangan', icon: Shapes },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id as MontessoriMode)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F574D] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleResetCurrentMode}
          className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-stone-100 border border-stone-200/80 px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-stone-600 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Ulangi</span>
        </button>
      </div>

      {/* AKTIVITAS 1: MENARA UKURAN (PINK TOWER) */}
      {mode === 'tower' && (
        <div className="flex-1 min-h-0 rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="shrink-0 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-800">
                Susun Menara dari Besar ke Kecil
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500">
                Ketuk balok paling besar terlebih dahulu untuk diletakkan di dasar
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                speakIndonesianVoice(
                  'Ketuk balok yang paling besar terlebih dahulu untuk menyusun menara',
                  'montessori-tower-intro'
                )
              }
              className="p-2 rounded-xl bg-[#EBF3EF] text-[#2F574D] cursor-pointer shrink-0"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 min-h-[160px] rounded-2xl bg-[#FAF8F5] border border-dashed border-stone-300 p-3 sm:p-4 flex flex-col-reverse items-center justify-start gap-1.5">
            {placedBlocks.length === 0 ? (
              <p className="my-auto text-xs text-stone-400 text-center">
                Alas menara masih kosong — pilih balok terlebar di bawah
              </p>
            ) : (
              placedBlocks.map((b) => (
                <div
                  key={b.id}
                  style={{ width: `${b.widthPct}%` }}
                  className={`h-8 sm:h-9 rounded-xl ${b.colorClass} text-white text-[11px] sm:text-xs font-semibold flex items-center justify-center shadow-2xs transition-all`}
                >
                  {b.label}
                </div>
              ))
            )}
          </div>

          {remainingBlocks.length === 0 ? (
            <div className="shrink-0 rounded-2xl bg-[#EBF3EF] p-3 text-center text-xs font-bold text-[#23423A]">
              Alhamdulillah! Menara Montessori tersusun rapi.
            </div>
          ) : (
            <div className="shrink-0 flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {remainingBlocks.map((block) => (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => handlePickTowerBlock(block)}
                  style={{ width: `${Math.max(88, block.widthPct * 1.9)}px` }}
                  className={`h-10 rounded-xl ${block.colorClass} text-white text-[11px] sm:text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer ${
                    shakeBlockId === block.id ? 'animate-bounce ring-2 ring-amber-400' : ''
                  }`}
                >
                  Balok {block.sizeRank}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AKTIVITAS 2: KELOMPOKKAN HEWAN DARAT VS AIR */}
      {mode === 'category' && (
        <div className="flex-1 min-h-0 rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="shrink-0">
            <h2 className="text-sm sm:text-base font-bold text-stone-800">
              Kelompokkan Tempat Hidup Hewan
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-500">
              Pilih hewan, lalu ketuk keranjang Darat atau Air yang sesuai
            </p>
          </div>

          {activeSortItem ? (
            <div className="flex flex-wrap justify-center gap-2 my-auto">
              {unsortedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedSortItemId(item.id)}
                  className={`rounded-2xl border px-3 py-2 sm:px-4 sm:py-2.5 text-center transition-all cursor-pointer ${
                    activeSortItem.id === item.id
                      ? 'bg-[#EBF3EF] border-[#2F574D] scale-105 shadow-xs'
                      : 'bg-[#FAF8F6] border-stone-200/80 opacity-75'
                  }`}
                >
                  <span className="block text-2xl sm:text-3xl leading-none">{item.emoji}</span>
                  <span className="block text-[11px] sm:text-xs font-bold text-stone-800 mt-1">
                    {item.name}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#EBF3EF] p-4 text-center text-xs font-bold text-[#23423A] my-auto">
              Hebat! Semua hewan sudah masuk ke keranjang yang benar.
            </div>
          )}

          <div className="shrink-0 grid grid-cols-2 gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => handlePlaceInBasket('darat')}
              className={`rounded-2xl sm:rounded-3xl bg-[#F4F7EF] hover:bg-[#EAF1E1] border-2 border-[#B8CCA4] p-3.5 sm:p-4 text-left transition-all cursor-pointer space-y-2 ${
                wrongBasket === 'darat' ? 'ring-2 ring-rose-400 scale-[0.98]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs sm:text-sm font-bold text-[#2E4A24]">
                  🌿 Darat
                </span>
                <span className="hidden sm:inline text-[11px] text-stone-500">
                  Ketuk
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[34px]">
                {SORT_ITEMS.filter((i) => sortedMap[i.id] === 'darat').map((i) => (
                  <span
                    key={i.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-700 shadow-2xs"
                  >
                    <span>{i.emoji}</span>
                    <span>{i.name}</span>
                  </span>
                ))}
              </div>
            </button>

            <button
              type="button"
              onClick={() => handlePlaceInBasket('air')}
              className={`rounded-2xl sm:rounded-3xl bg-[#EEF6F8] hover:bg-[#E1EFF3] border-2 border-[#A7CAD4] p-3.5 sm:p-4 text-left transition-all cursor-pointer space-y-2 ${
                wrongBasket === 'air' ? 'ring-2 ring-rose-400 scale-[0.98]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs sm:text-sm font-bold text-[#1F4B57]">
                  🌊 Air
                </span>
                <span className="hidden sm:inline text-[11px] text-stone-500">
                  Ketuk
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[34px]">
                {SORT_ITEMS.filter((i) => sortedMap[i.id] === 'air').map((i) => (
                  <span
                    key={i.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-700 shadow-2xs"
                  >
                    <span>{i.emoji}</span>
                    <span>{i.name}</span>
                  </span>
                ))}
              </div>
            </button>
          </div>
        </div>
      )}

      {/* AKTIVITAS 3: COCOKKAN SILUET BAYANGAN */}
      {mode === 'shadow' && (
        <div className="flex-1 min-h-0 rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 flex flex-col justify-center gap-4">
          <div className="shrink-0">
            <h2 className="text-sm sm:text-base font-bold text-stone-800">
              Cocokkan Gambar dengan Bayangannya
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-500">
              Pilih gambar di atas, lalu ketuk bayangan hitam yang cocok di bawah
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {SHADOW_PAIRS.map((item) => {
              const isMatched = Boolean(matchedShadows[item.id]);
              const isSelected = selectedShadowId === item.id && !isMatched;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isMatched}
                  onClick={() => setSelectedShadowId(item.id)}
                  className={`rounded-2xl border p-2.5 sm:p-4 text-center transition-all cursor-pointer ${
                    isMatched
                      ? 'bg-[#F3F8F5] border-[#96BCAE] opacity-50'
                      : isSelected
                      ? 'bg-[#EBF3EF] border-[#2F574D] ring-2 ring-[#2F574D]/20 scale-105'
                      : 'bg-[#FAF8F6] border-stone-200/80 hover:bg-white'
                  }`}
                >
                  <span className="block text-3xl sm:text-4xl leading-none">
                    {item.emoji}
                  </span>
                  <span className="block text-[10px] sm:text-xs font-semibold text-stone-700 mt-1 truncate">
                    {item.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-2 border-t border-stone-100">
            {[...SHADOW_PAIRS].reverse().map((item) => {
              const isMatched = Boolean(matchedShadows[item.id]);
              const isWrong = wrongShadowId === item.id;
              return (
                <button
                  key={`sh-${item.id}`}
                  type="button"
                  onClick={() => handleMatchShadow(item.id)}
                  className={`rounded-2xl border p-2.5 sm:p-4 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[82px] sm:min-h-[96px] ${
                    isMatched
                      ? 'bg-[#EBF3EF] border-[#4C7A6D]'
                      : isWrong
                      ? 'bg-rose-50 border-rose-300 scale-95'
                      : 'bg-stone-100 hover:bg-stone-200/70 border-stone-200'
                  }`}
                >
                  <span
                    className={`text-3xl sm:text-4xl leading-none transition-all ${
                      isMatched ? '' : 'brightness-0 opacity-75'
                    }`}
                  >
                    {item.emoji}
                  </span>
                  {isMatched && (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-[#2F574D]">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Cocok</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}