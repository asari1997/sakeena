'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { speakIndonesianVoice, stopGameVoice } from './voiceHelper';

interface HiddenTarget {
  id: string;
  name: string;
  emoji: string;
  audioKey: string;
  clueText: string;
  // Koordinat dalam persentase (0 - 100) pada kanvas adegan
  xPct: number;
  yPct: number;
  sizePx?: number;
}

interface SafariScene {
  id: string;
  title: string;
  subtitle: string;
  bgGradient: string;
  targets: HiddenTarget[];
}

const SAFARI_SCENES: SafariScene[] = [
  {
    id: 'hutan',
    title: 'Hutan Nusantara',
    subtitle: 'Temukan 5 hewan yang bersembunyi di antara pepohonan',
    bgGradient: 'from-[#DCEEE4] via-[#E9F4EC] to-[#D4E6C3]',
    targets: [
      {
        id: 'h-gajah',
        name: 'Gajah',
        emoji: '🐘',
        audioKey: 'safari-gajah',
        clueText: 'Coba cari Gajah bertelinga lebar di dekat semak kiri bawah',
        xPct: 18,
        yPct: 72,
        sizePx: 42,
      },
      {
        id: 'h-burung',
        name: 'Burung Hantu',
        emoji: '🦉',
        audioKey: 'safari-burung-hantu',
        clueText: 'Di mana Burung Hantu bertengger di dahan pohon atas?',
        xPct: 31,
        yPct: 24,
        sizePx: 32,
      },
      {
        id: 'h-kelinci',
        name: 'Kelinci',
        emoji: '🐇',
        audioKey: 'safari-kelinci',
        clueText: 'Temukan Kelinci putih yang mengintip di tengah rumput',
        xPct: 54,
        yPct: 78,
        sizePx: 32,
      },
      {
        id: 'h-kupu',
        name: 'Kupu-Kupu',
        emoji: '🦋',
        audioKey: 'safari-kupu',
        clueText: 'Cari Kupu-Kupu cantik yang terbang di dekat awan kanan',
        xPct: 79,
        yPct: 22,
        sizePx: 30,
      },
      {
        id: 'h-kura',
        name: 'Kura-Kura',
        emoji: '🐢',
        audioKey: 'safari-kura',
        clueText: 'Ayo temukan Kura-Kura pelan di sudut kanan bawah',
        xPct: 83,
        yPct: 75,
        sizePx: 34,
      },
    ],
  },
  {
    id: 'kebun',
    title: 'Kebun Panen',
    subtitle: 'Bantu panen 5 buah dan sayur segar di kebun',
    bgGradient: 'from-[#F7F1E1] via-[#EEF5E6] to-[#DDE9CE]',
    targets: [
      {
        id: 'k-stroberi',
        name: 'Stroberi',
        emoji: '🍓',
        audioKey: 'safari-stroberi',
        clueText: 'Temukan buah Stroberi merah manis di semak kiri',
        xPct: 22,
        yPct: 68,
        sizePx: 30,
      },
      {
        id: 'k-wortel',
        name: 'Wortel',
        emoji: '🥕',
        audioKey: 'safari-wortel',
        clueText: 'Cari Wortel oranye yang menyembul dari tanah',
        xPct: 45,
        yPct: 76,
        sizePx: 34,
      },
      {
        id: 'k-jagung',
        name: 'Jagung',
        emoji: '🌽',
        audioKey: 'safari-jagung',
        clueText: 'Di mana Jagung kuning tumbuh di sisi kanan?',
        xPct: 75,
        yPct: 62,
        sizePx: 36,
      },
      {
        id: 'k-lebah',
        name: 'Lebah Madu',
        emoji: '🐝',
        audioKey: 'safari-lebah',
        clueText: 'Temukan Lebah kecil yang terbang di langit kebun',
        xPct: 62,
        yPct: 23,
        sizePx: 28,
      },
      {
        id: 'k-apel',
        name: 'Apel Merah',
        emoji: '🍎',
        audioKey: 'safari-apel',
        clueText: 'Cari buah Apel merah di rimbun pohon kiri atas',
        xPct: 25,
        yPct: 30,
        sizePx: 32,
      },
    ],
  },
  {
    id: 'rumah',
    title: 'Ruang Keluarga',
    subtitle: 'Temukan 5 benda sehari-hari di dalam rumah',
    bgGradient: 'from-[#F6EFE8] via-[#FAF7F2] to-[#ECE4D8]',
    targets: [
      {
        id: 'r-buku',
        name: 'Buku Cerita',
        emoji: '📕',
        audioKey: 'safari-buku',
        clueText: 'Coba cari Buku Cerita merah di atas meja',
        xPct: 48,
        yPct: 64,
        sizePx: 32,
      },
      {
        id: 'r-bola',
        name: 'Bola',
        emoji: '⚽',
        audioKey: 'safari-bola',
        clueText: 'Di mana Bola mainan menggelinding di lantai kanan?',
        xPct: 80,
        yPct: 78,
        sizePx: 34,
      },
      {
        id: 'r-jam',
        name: 'Jam Dinding',
        emoji: '🕰️',
        audioKey: 'safari-jam',
        clueText: 'Temukan Jam Dinding di bagian atas ruangan',
        xPct: 50,
        yPct: 20,
        sizePx: 34,
      },
      {
        id: 'r-kucing',
        name: 'Kucing',
        emoji: '🐈',
        audioKey: 'safari-kucing',
        clueText: 'Cari Kucing manis yang duduk santai di karpet kiri',
        xPct: 20,
        yPct: 75,
        sizePx: 38,
      },
      {
        id: 'r-tanaman',
        name: 'Tanaman Hias',
        emoji: '🪴',
        audioKey: 'safari-tanaman',
        clueText: 'Temukan Tanaman Hias hijau di dekat jendela kanan',
        xPct: 82,
        yPct: 44,
        sizePx: 36,
      },
    ],
  },
];

function playQuickChime(kind: 'found' | 'miss' | 'win') {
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
        : kind === 'found'
        ? [587.33, 880]
        : [260];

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

export default function HiddenSafari() {
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [foundIds, setFoundIds] = useState<Record<string, boolean>>({});
  const [activeTargetId, setActiveTargetId] = useState<string>(
    SAFARI_SCENES[0].targets[0].id
  );
  const [showHintPulse, setShowHintPulse] = useState<boolean>(false);
  const [wrongTapCoord, setWrongTapCoord] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [lastFoundBadge, setLastFoundBadge] = useState<{
    id: string;
    name: string;
    x: number;
    y: number;
  } | null>(null);
  const badgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentScene = SAFARI_SCENES[sceneIndex];

  useEffect(() => {
    return () => {
      stopGameVoice();
      if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
    };
  }, []);

  const remainingTargets = useMemo(
    () => currentScene.targets.filter((t) => !foundIds[t.id]),
    [currentScene, foundIds]
  );

  const activeTarget = useMemo(() => {
    return (
      remainingTargets.find((t) => t.id === activeTargetId) ||
      remainingTargets[0] ||
      null
    );
  }, [remainingTargets, activeTargetId]);

  const playTargetPrompt = useCallback((target: HiddenTarget | null) => {
    if (!target) return;
    speakIndonesianVoice(target.clueText, target.audioKey);
  }, []);

  const handleSelectScene = (idx: number) => {
    stopGameVoice();
    setSceneIndex(idx);
    setFoundIds({});
    setShowHintPulse(false);
    setLastFoundBadge(null);
    const first = SAFARI_SCENES[idx].targets[0];
    setActiveTargetId(first.id);
    speakIndonesianVoice(
      `Selamat datang di ${SAFARI_SCENES[idx].title}. ${first.clueText}`,
      first.audioKey
    );
  };

  const handleResetScene = () => {
    stopGameVoice();
    setFoundIds({});
    setShowHintPulse(false);
    setLastFoundBadge(null);
    const first = currentScene.targets[0];
    setActiveTargetId(first.id);
    playTargetPrompt(first);
  };

  const handleFoundTarget = (target: HiddenTarget) => {
    if (foundIds[target.id]) return;

    const nextFound = { ...foundIds, [target.id]: true };
    setFoundIds(nextFound);
    setShowHintPulse(false);

    setLastFoundBadge({
      id: target.id,
      name: target.name,
      x: target.xPct,
      y: target.yPct,
    });
    if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = setTimeout(() => setLastFoundBadge(null), 1200);

    const nextRemaining = currentScene.targets.filter((t) => !nextFound[t.id]);

    if (nextRemaining.length === 0) {
      playQuickChime('win');
      speakIndonesianVoice(
        `Alhamdulillah, hebat sekali! Semua benda di ${currentScene.title} sudah ditemukan!`,
        'safari-selesai'
      );
    } else {
      playQuickChime('found');
      const nextItem = nextRemaining[0];
      setActiveTargetId(nextItem.id);
      speakIndonesianVoice(
        `Pintar! Itu ${target.name}. Sekarang, ${nextItem.clueText}`,
        `found-${target.audioKey}`
      );
    }
  };

  const handleCanvasMiss = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    playQuickChime('miss');
    setWrongTapCoord({ x, y });
    setTimeout(() => setWrongTapCoord(null), 550);
  };

  const foundCount = currentScene.targets.filter((t) => foundIds[t.id]).length;
  const isCompleted = foundCount === currentScene.targets.length;

  return (
    <div className="flex-1 min-h-0 h-full w-full max-w-5xl mx-auto flex flex-col gap-2 antialiased overflow-hidden">
      {/* BAR 1: PEMILIH ADEGAN & PROGRES */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white border border-stone-200/80 p-1">
          {SAFARI_SCENES.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => handleSelectScene(idx)}
              className={`rounded-xl px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                idx === sceneIndex
                  ? 'bg-[#2F574D] text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {scene.title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-[#EBF3EF] text-[#23423A] px-2.5 py-1 text-[11px] font-bold">
            {foundCount}/{currentScene.targets.length}
          </span>

          <button
            type="button"
            onClick={handleResetScene}
            title="Ulangi adegan"
            className="p-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200/80 text-stone-500 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* BAR 2: MISI / PETUNJUK SUARA AKTIF */}
      <div className="shrink-0 rounded-[20px] bg-white border border-stone-200/80 px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2">
        {isCompleted ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 shrink-0">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-stone-800 truncate">
                MasyaAllah, Semua Target Ditemukan!
              </p>
              <p className="text-[11px] text-stone-500 truncate">
                Pilih adegan lain di atas atau ulangi untuk bermain lagi
              </p>
            </div>
          </div>
        ) : (
          activeTarget && (
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => playTargetPrompt(activeTarget)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF3EF] hover:bg-[#DCECE4] text-xl shrink-0 cursor-pointer transition-transform active:scale-95"
                title="Dengarkan petunjuk"
              >
                {activeTarget.emoji}
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2F574D] truncate">
                    Cari: {activeTarget.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => playTargetPrompt(activeTarget)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F5F4F0] px-2 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-200/70 cursor-pointer shrink-0"
                  >
                    <Volume2 className="h-3 w-3 text-[#2F574D]" />
                    <span className="hidden sm:inline">Suara</span>
                  </button>
                </div>
                <p className="text-[11px] sm:text-xs text-stone-600 truncate">
                  {activeTarget.clueText}
                </p>
              </div>
            </div>
          )
        )}

        {!isCompleted && (
          <button
            type="button"
            onClick={() => setShowHintPulse((h) => !h)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
              showHintPulse
                ? 'bg-amber-100 border-amber-300 text-amber-900'
                : 'bg-[#FAF8F6] hover:bg-stone-100 border-stone-200 text-stone-600'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {showHintPulse ? 'Bantuan Aktif' : 'Bantu Cari'}
            </span>
          </button>
        )}
      </div>

      {/* KANVAS ILUSTRASI INTERAKTIF (Mengisi sisa layar 1 page) */}
      <div
        onClick={handleCanvasMiss}
        className={`relative flex-1 min-h-[220px] w-full rounded-[26px] bg-gradient-to-b ${currentScene.bgGradient} border border-stone-200/80 overflow-hidden select-none shadow-xs`}
      >
        {/* Dekorasi Latar Vektor SVG */}
        <svg
          viewBox="0 0 800 450"
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
        >
          <ellipse cx="160" cy="70" rx="68" ry="22" fill="#FFFFFF" opacity="0.65" />
          <ellipse cx="620" cy="85" rx="80" ry="25" fill="#FFFFFF" opacity="0.6" />

          {currentScene.id === 'rumah' ? (
            <>
              <rect x="0" y="295" width="800" height="155" fill="#DFD3C3" opacity="0.65" />
              <ellipse cx="380" cy="365" rx="230" ry="48" fill="#C7B6A1" opacity="0.55" />
              <rect x="315" y="265" width="145" height="18" rx="8" fill="#A47E5C" />
              <rect x="335" y="283" width="12" height="52" fill="#8C6849" />
              <rect x="428" y="283" width="12" height="52" fill="#8C6849" />
            </>
          ) : (
            <>
              <path
                d="M0 310 Q 220 255, 440 305 T 800 285 L 800 450 L 0 450 Z"
                fill="#B8D4B2"
                opacity="0.55"
              />
              <path
                d="M0 350 Q 300 315, 560 355 T 800 340 L 800 450 L 0 450 Z"
                fill="#9BC098"
                opacity="0.55"
              />
              <circle cx="215" cy="145" r="78" fill="#82B08A" opacity="0.55" />
              <rect x="204" y="195" width="22" height="115" rx="8" fill="#8E6E53" opacity="0.6" />
              <ellipse cx="135" cy="340" rx="68" ry="34" fill="#6E9E78" opacity="0.7" />
              <ellipse cx="435" cy="365" rx="75" ry="30" fill="#6E9E78" opacity="0.65" />
              <ellipse cx="670" cy="350" rx="72" ry="35" fill="#6E9E78" opacity="0.7" />
            </>
          )}
        </svg>

        {/* Efek riak lembut jika anak mengetuk area kosong */}
        {wrongTapCoord && (
          <span
            style={{
              left: `${wrongTapCoord.x}%`,
              top: `${wrongTapCoord.y}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full border-2 border-white/80 animate-ping"
          />
        )}

        {/* Label apresiasi singkat saat target baru ditemukan */}
        {lastFoundBadge && (
          <div
            style={{
              left: `${lastFoundBadge.x}%`,
              top: `${Math.max(10, lastFoundBadge.y - 12)}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full bg-[#2F574D] text-white px-2.5 py-0.5 text-[11px] font-bold shadow-md whitespace-nowrap"
          >
            ✨ {lastFoundBadge.name}!
          </div>
        )}

        {/* Objek Target Tersembunyi */}
        {currentScene.targets.map((target) => {
          const isFound = Boolean(foundIds[target.id]);
          const isCurrentHint =
            showHintPulse && activeTarget?.id === target.id && !isFound;

          return (
            <button
              key={target.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleFoundTarget(target);
              }}
              style={{
                left: `${target.xPct}%`,
                top: `${target.yPct}%`,
                fontSize: `${target.sizePx || 34}px`,
              }}
              aria-label={target.name}
              className={`absolute -translate-x-1/2 -translate-y-1/2 p-2 rounded-full transition-all cursor-pointer leading-none ${
                isFound
                  ? 'scale-110 bg-white/85 ring-4 ring-emerald-400/60 shadow-md'
                  : isCurrentHint
                  ? 'animate-bounce ring-4 ring-amber-400 bg-amber-100/70'
                  : 'hover:scale-110 active:scale-95'
              }`}
            >
              <span>{target.emoji}</span>
            </button>
          );
        })}
      </div>

      {/* DAFTAR CHECKLIST TARGET DI BAGIAN BAWAH (Ringkas) */}
      <div className="shrink-0 grid grid-cols-5 gap-1.5 sm:gap-2">
        {currentScene.targets.map((target) => {
          const isFound = Boolean(foundIds[target.id]);
          const isCurrent = activeTarget?.id === target.id && !isFound;

          return (
            <button
              key={target.id}
              type="button"
              onClick={() => {
                if (!isFound) {
                  setActiveTargetId(target.id);
                  playTargetPrompt(target);
                }
              }}
              className={`rounded-2xl border p-1.5 sm:p-2 text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                isFound
                  ? 'bg-[#EBF3EF] border-[#7EA698] text-[#23423A]'
                  : isCurrent
                  ? 'bg-white border-[#2F574D] ring-2 ring-[#2F574D]/15'
                  : 'bg-white/80 border-stone-200/75 text-stone-500'
              }`}
            >
              <span className="text-lg sm:text-xl leading-none">{target.emoji}</span>
              <span className="text-[10px] sm:text-[11px] font-semibold truncate w-full">
                {target.name}
              </span>
              {isFound && (
                <CheckCircle2 className="h-3 w-3 text-[#2F574D]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}