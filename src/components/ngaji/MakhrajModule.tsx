'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import {
  MAKHRAJ_GUIDE,
  MakhrajItem,
  MakhrajOrganZone,
} from '@/components/ngaji/ngajiData';

interface MakhrajModuleProps {
  onShowToast?: (msg: string) => void;
}

type MakhrajGroupFilter = 'all' | 'halq' | 'lisan' | 'syafatain';

// Koordinat penanda titik artikulasi pada kanvas ilustrasi SVG (viewBox 0 0 360 300)
const ORGAN_ZONE_COORDS: Record<
  MakhrajOrganZone,
  {
    x: number;
    y: number;
    shortAnatomy: string;
    highlightPath?: string;
  }
> = {
  halq_pangkal: {
    x: 246,
    y: 256,
    shortAnatomy: 'Pangkal Tenggorokan (Bawah)',
  },
  halq_tengah: {
    x: 244,
    y: 214,
    shortAnatomy: 'Tengah Tenggorokan',
  },
  halq_ujung: {
    x: 238,
    y: 174,
    shortAnatomy: 'Ujung Tenggorokan (Atas)',
  },
  lisan_pangkal: {
    x: 214,
    y: 146,
    shortAnatomy: 'Pangkal Lidah + Langit-Langit Lunak',
  },
  lisan_tengah: {
    x: 168,
    y: 132,
    shortAnatomy: 'Tengah Lidah + Langit-Langit Tengah',
  },
  lisan_sisi: {
    x: 184,
    y: 152,
    shortAnatomy: 'Sisi Lidah + Gigi Geraham Atas',
  },
  lisan_ujung_gusi: {
    x: 120,
    y: 136,
    shortAnatomy: 'Ujung Lidah + Gusi / Pangkal Gigi Atas',
  },
  lisan_ujung_gigi: {
    x: 102,
    y: 156,
    shortAnatomy: 'Ujung Lidah + Ujung Gigi Seri Atas',
  },
  lisan_desis: {
    x: 105,
    y: 174,
    shortAnatomy: 'Ujung Lidah + Celah Gigi Seri Bawah',
  },
  syafatain: {
    x: 82,
    y: 164,
    shortAnatomy: 'Dua Bibir (Atas & Bawah)',
  },
};

export default function MakhrajModule({ onShowToast }: MakhrajModuleProps) {
  const [selectedId, setSelectedId] = useState<string>(MAKHRAJ_GUIDE[0].id);
  const [groupFilter, setGroupFilter] = useState<MakhrajGroupFilter>('all');
  const [speakingToken, setSpeakingToken] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopSpeech = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingToken(null);
  }, []);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const filteredList = useMemo(() => {
    if (groupFilter === 'all') return MAKHRAJ_GUIDE;
    return MAKHRAJ_GUIDE.filter((item) =>
      item.organZone.startsWith(groupFilter)
    );
  }, [groupFilter]);

  const activeItem = useMemo(() => {
    return (
      MAKHRAJ_GUIDE.find((m) => m.id === selectedId) ||
      filteredList[0] ||
      MAKHRAJ_GUIDE[0]
    );
  }, [selectedId, filteredList]);

  const activeCoord = ORGAN_ZONE_COORDS[activeItem.organZone];

  const speakArabicExample = (exampleText: string, tokenKey: string) => {
    stopSpeech();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onShowToast?.('Perangkat tidak mendukung pemutar suara otomatis');
      return;
    }

    setSpeakingToken(tokenKey);
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith('ar')
    );

    const utterance = new SpeechSynthesisUtterance(exampleText);
    if (arabicVoice) {
      utterance.voice = arabicVoice;
      utterance.lang = arabicVoice.lang;
    } else {
      utterance.lang = 'ar-SA';
    }
    utterance.rate = 0.82;
    utterance.onend = () => setSpeakingToken(null);
    utterance.onerror = () => setSpeakingToken(null);

    window.speechSynthesis.speak(utterance);
  };

  const speakIndonesianTip = (item: MakhrajItem) => {
    stopSpeech();
    if (item.audioFile) {
      const audio = new Audio(item.audioFile);
      audioRef.current = audio;
      setSpeakingToken(item.id);
      audio.onended = () => setSpeakingToken(null);
      audio.onerror = () => setSpeakingToken(null);
      audio.play().catch(() => setSpeakingToken(null));
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSpeakingToken(item.id);
    const u = new SpeechSynthesisUtterance(
      `${item.name}. Tempat keluar huruf di ${item.articulationPoint}. ${item.pronunciationTip}`
    );
    u.lang = 'id-ID';
    u.rate = 0.94;
    u.onend = () => setSpeakingToken(null);
    u.onerror = () => setSpeakingToken(null);
    window.speechSynthesis.speak(u);
  };

  return (
    <section className="space-y-4">
      {/* FILTER KELOMPOK MAKHRAJ */}
      <div className="rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-stone-800">
            Ilustrasi & Titik Makharijul Huruf
          </h2>
          <p className="text-xs text-stone-500">
            Ketuk kartu huruf atau titik pada ilustrasi untuk melihat posisi
            lidah, bibir, dan tenggorokan
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Semua (11)' },
              { id: 'halq', label: 'Tenggorokan' },
              { id: 'lisan', label: 'Lidah' },
              { id: 'syafatain', label: 'Bibir' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setGroupFilter(tab.id);
                const firstMatch =
                  tab.id === 'all'
                    ? MAKHRAJ_GUIDE[0]
                    : MAKHRAJ_GUIDE.find((m) => m.organZone.startsWith(tab.id));
                if (firstMatch) setSelectedId(firstMatch.id);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                groupFilter === tab.id
                  ? 'bg-[#2F574D] text-white'
                  : 'bg-[#F8F7F4] text-stone-600 hover:bg-stone-100 border border-stone-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* GRID 2 KOLOM: ILUSTRASI ANATOMI INTERAKTIF (KIRI) & DAFTAR TITIK MAKHRAJ (KANAN) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* PANEL KIRI (5 Kolom): Ilustrasi SVG Penampang Rongga Mulut & Detail Aktif */}
        <div className="lg:col-span-5 rounded-[28px] bg-white border border-stone-200/80 p-5 space-y-4 lg:sticky lg:top-6">
          {/* Kanvas Ilustrasi Anatomi */}
          <div className="relative rounded-[24px] bg-gradient-to-b from-[#F4F8F6] to-[#FAF8F6] border border-[#D8E6E0] p-3 overflow-hidden">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-bold text-[#2F574D]">
                Penampang Rongga Bicara
              </span>
              <span className="rounded-full bg-white border border-stone-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600">
                {activeCoord.shortAnatomy}
              </span>
            </div>

            <svg
              viewBox="0 0 360 295"
              className="w-full h-auto select-none"
              role="img"
              aria-label={`Ilustrasi anatomi makhraj ${activeItem.name}`}
            >
              {/* Siluet Profil Kepala & Leher (Menghadap Kiri) */}
              <path
                d="M 155 18 C 235 18, 298 68, 304 148 C 308 196, 294 242, 294 282 L 182 282 C 182 254, 178 232, 162 224 C 134 218, 102 216, 94 198 C 88 186, 92 176, 82 170 C 74 166, 74 156, 84 150 C 72 144, 62 136, 62 126 C 62 114, 78 96, 92 78 C 102 42, 124 18, 155 18 Z"
                fill="#EFECE6"
                stroke="#D5CFC4"
                strokeWidth="2"
              />

              {/* Rongga Hidung (Al-Khaisyum) */}
              <path
                d="M 88 114 C 112 96, 148 90, 184 96 C 202 100, 214 112, 216 124 C 184 116, 132 116, 88 122 Z"
                fill="#E3DDD3"
                stroke="#CFC7BA"
                strokeWidth="1.2"
              />
              <text
                x="146"
                y="84"
                textAnchor="middle"
                className="fill-stone-400 text-[9px] font-medium"
              >
                Rongga Hidung
              </text>

              {/* Langit-Langit Keras & Lunak (Palatum) */}
              <path
                d="M 102 134 C 132 122, 178 122, 216 138 C 224 142, 228 150, 224 158"
                fill="none"
                stroke="#B88B7D"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <text
                x="166"
                y="113"
                textAnchor="middle"
                className="fill-stone-500 text-[9px] font-semibold"
              >
                Langit-Langit
              </text>

              {/* Rongga Mulut & Saluran Tenggorokan (Al-Jauf & Al-Halq) */}
              <path
                d="M 84 152 L 106 144 C 138 130, 186 130, 222 146 C 244 158, 256 184, 256 222 L 256 280 L 228 280 L 228 220 C 228 196, 216 184, 192 184 L 94 184 L 84 170 Z"
                fill="#F9EBEB"
                stroke="#DFC4C4"
                strokeWidth="1.5"
              />

              {/* Gigi Seri Atas & Bawah */}
              <rect
                x="98"
                y="138"
                width="9"
                height="15"
                rx="3"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <rect
                x="98"
                y="170"
                width="9"
                height="14"
                rx="3"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />

              {/* Bibir Atas & Bawah (Asy-Syafatain) */}
              <path
                d="M 80 150 C 86 144, 96 144, 98 152 C 94 156, 84 156, 80 150 Z"
                fill="#D98A84"
              />
              <path
                d="M 80 170 C 86 176, 96 176, 98 168 C 94 164, 84 164, 80 170 Z"
                fill="#D98A84"
              />

              {/* Organ Lidah (Al-Lisan) */}
              <path
                d="M 104 164 C 122 148, 168 144, 206 154 C 224 160, 228 176, 224 196 L 194 196 C 172 184, 132 182, 106 176 C 98 174, 98 168, 104 164 Z"
                fill="#E49B94"
                stroke="#C97972"
                strokeWidth="1.8"
              />
              <text
                x="162"
                y="172"
                textAnchor="middle"
                className="fill-white text-[10px] font-bold tracking-wide"
              >
                LIDAH
              </text>

              {/* Label Zona Tenggorokan */}
              <text
                x="266"
                y="176"
                className="fill-stone-500 text-[8.5px] font-medium"
              >
                • Ujung
              </text>
              <text
                x="266"
                y="216"
                className="fill-stone-500 text-[8.5px] font-medium"
              >
                • Tengah
              </text>
              <text
                x="266"
                y="258"
                className="fill-stone-500 text-[8.5px] font-medium"
              >
                • Pangkal
              </text>
              <text
                x="242"
                y="290"
                textAnchor="middle"
                className="fill-stone-500 text-[9px] font-bold"
              >
                TENGGOROKAN
              </text>

              {/* Titik-titik sekunder seluruh zona (dapat diketuk langsung) */}
              {MAKHRAJ_GUIDE.map((m) => {
                const coord = ORGAN_ZONE_COORDS[m.organZone];
                const isCurrent = m.id === activeItem.id;
                if (isCurrent) return null;

                return (
                  <g
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className="cursor-pointer opacity-60 hover:opacity-100"
                  >
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r="5"
                      fill="#6E9488"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}

              {/* Sorotan Titik Makhraj Aktif (Berdenyut) */}
              <g>
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="18"
                  fill="#2F574D"
                  fillOpacity="0.22"
                >
                  <animate
                    attributeName="r"
                    values="12;21;12"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="fill-opacity"
                    values="0.32;0.08;0.32"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="8"
                  fill="#2F574D"
                  stroke="#FBBF24"
                  strokeWidth="2.5"
                />
              </g>
            </svg>
          </div>

          {/* Kartu Penjelasan Detail Titik Makhraj Terpilih */}
          <div className="rounded-2xl bg-[#FAF8F6] border border-stone-200/80 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-lg bg-[#EBF3EF] text-[#2F574D] px-2.5 py-1 text-[11px] font-bold">
                  {activeItem.articulationPoint}
                </span>
                <h3 className="mt-1.5 text-base font-bold text-stone-800">
                  {activeItem.name}
                </h3>
              </div>

              <div
                dir="rtl"
                lang="ar"
                className="font-arabic-naskh rounded-2xl bg-white border border-stone-200 px-3.5 py-1.5 text-2xl sm:text-3xl font-bold text-[#23423A] leading-normal shrink-0"
              >
                {activeItem.arabic}
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              {activeItem.pronunciationTip}
            </p>

            {/* Contoh Harakat (Ketuk untuk mendengar bunyi) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-500">
                  Ketuk contoh huruf untuk mendengar bunyi:
                </span>
                <button
                  type="button"
                  onClick={() => speakIndonesianTip(activeItem)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white hover:bg-[#EBF3EF] border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-[#2F574D] cursor-pointer"
                >
                  <Volume2
                    className={`h-3 w-3 ${
                      speakingToken === activeItem.id ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>Penjelasan</span>
                </button>
              </div>

              <div
                dir="rtl"
                lang="ar"
                className="flex flex-wrap items-center gap-2 pt-0.5"
              >
                {activeItem.examples.map((ex, i) => {
                  const tokenKey = `${activeItem.id}-ex-${i}`;
                  const isPlaying = speakingToken === tokenKey;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => speakArabicExample(ex, tokenKey)}
                      className={`font-arabic rounded-xl border px-3.5 py-1.5 text-2xl sm:text-3xl font-normal leading-[1.9] transition-all cursor-pointer ${
                        isPlaying
                          ? 'bg-[#2F574D] text-white border-[#23423A] scale-105'
                          : 'bg-white hover:bg-[#EBF3EF] text-stone-800 border-stone-200/80'
                      }`}
                    >
                      {ex}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* PANEL KANAN (7 Kolom): Daftar 11 Kartu Makhraj */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredList.map((item) => {
            const isSelected = item.id === activeItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`text-left rounded-[24px] border p-4 transition-all cursor-pointer flex flex-col justify-between space-y-2.5 ${
                  isSelected
                    ? 'bg-[#F3F8F5] border-[#2F574D] ring-2 ring-[#2F574D]/15 shadow-xs'
                    : 'bg-white hover:bg-[#FAF8F6] border-stone-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-[#2F574D] text-white'
                          : 'bg-[#EBF3EF] text-[#2F574D]'
                      }`}
                    >
                      {item.articulationPoint}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-stone-800">
                      {item.name}
                    </h3>
                  </div>

                  <span
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic-naskh rounded-xl px-3 py-1 text-2xl font-bold leading-normal shrink-0 ${
                      isSelected
                        ? 'bg-white text-[#23423A] border border-[#C5DDD4]'
                        : 'bg-[#FAF8F6] text-stone-700 border border-stone-200/70'
                    }`}
                  >
                    {item.arabic}
                  </span>
                </div>

                <p className="text-[11px] text-stone-500 line-clamp-2 leading-relaxed">
                  {item.pronunciationTip}
                </p>

                {isSelected && (
                  <div className="pt-1 flex items-center gap-1 text-[11px] font-semibold text-[#2F574D]">
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    <span>Ditampilkan pada ilustrasi</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}