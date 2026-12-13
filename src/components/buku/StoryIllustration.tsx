'use client';

import React, { useEffect, useState } from 'react';

interface StoryIllustrationProps {
  storyId: string;
  pageNumber: number;
  imageUrl?: string;
  sceneBadge?: string;
  isPlaying?: boolean;
  bedtimeMode?: boolean;
}

export function StoryIllustration({
  storyId,
  pageNumber,
  imageUrl,
  sceneBadge,
  isPlaying = false,
  bedtimeMode = false,
}: StoryIllustrationProps) {
  const resolvedImageSrc =
    imageUrl || `/images/stories/${storyId}-p${pageNumber}.webp`;
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  // Reset status error gambar setiap kali berganti cerita atau halaman
  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImageSrc]);

  const sceneKey = `${storyId}-${pageNumber}`;

  return (
    <div className="relative w-full aspect-[16/9] sm:aspect-[21/9] max-h-[340px] overflow-hidden select-none bg-[#F5F2EB]">
      {/* LAYER 1: Gambar Ilustrasi Realistik/Profesional (.webp) atau Fallback SVG */}
      <div
        className={`w-full h-full transition-all duration-700 ${
          bedtimeMode ? 'brightness-75 contrast-95 saturate-75' : ''
        } ${isPlaying ? 'scale-[1.03]' : 'scale-100'}`}
      >
        {!imgFailed ? (
          <img
            src={resolvedImageSrc}
            alt={`Ilustrasi ${storyId} halaman ${pageNumber}`}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          renderFallbackVectorScene(sceneKey)
        )}
      </div>

      {/* LAYER 2: Balon Suasana / Efek Suara Ala Komik Anak */}
      {sceneBadge && (
        <div className="pointer-events-none absolute top-3.5 right-3.5 z-10">
          <span
            className={`inline-block rounded-2xl border-2 px-3 py-1 text-[11px] sm:text-xs font-extrabold tracking-wide shadow-sm rotate-2 ${
              bedtimeMode
                ? 'bg-indigo-950/90 border-amber-300/60 text-amber-200'
                : 'bg-[#FFFDF7]/95 border-stone-800/80 text-stone-800'
            }`}
          >
            {sceneBadge}
          </span>
        </div>
      )}

      {/* LAYER 3: Tekstur Kertas Buku Halus */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.04] mix-blend-multiply"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="bookPaperGrain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#bookPaperGrain)" />
      </svg>

      {/* LAYER 4: Vignette Bawah Menyatu ke Kanvas Teks */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t ${
          bedtimeMode
            ? 'from-[#171C2C] to-transparent'
            : 'from-white to-transparent'
        }`}
      />
    </div>
  );
}

function renderFallbackVectorScene(sceneKey: string) {
  switch (sceneKey) {
    // =========================================================================
    // ADEGAN NABI ADAM & HAWA (FALLBACK VECTOR BERLAPIS)
    // =========================================================================
    case 'nabi-adam-1':
    case 'nabi-adam-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="adamSky1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="60%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#adamSky1)" />
          <circle cx="640" cy="78" r="34" fill="#FDE047" />
          <path d="M0,235 Q200,155 420,230 T800,215 L800,360 L0,360 Z" fill="#4ADE80" />
          <path d="M0,278 Q380,245 800,282 L800,360 L0,360 Z" fill="#16A34A" />
          {/* Sungai jernih berkelok */}
          <path
            d="M360,232 Q420,268 340,305 T420,360"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="26"
            strokeLinecap="round"
          />
          {/* Pohon rimbun */}
          <g transform="translate(130,130)">
            <rect x="44" y="75" width="16" height="55" rx="4" fill="#78350F" />
            <circle cx="52" cy="58" r="44" fill="#15803D" />
            <circle cx="28" cy="70" r="30" fill="#16A34A" />
            <circle cx="78" cy="68" r="30" fill="#22C55E" />
          </g>
        </svg>
      );

    case 'nabi-adam-3':
    case 'nabi-adam-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="adamSky3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#adamSky3)" />
          <path d="M0,250 Q400,215 800,250 L800,360 L0,360 Z" fill="#22C55E" />
          {/* Pohon rimbun bercahaya di tengah */}
          <g transform="translate(335,75)">
            <rect x="55" y="105" width="22" height="85" rx="6" fill="#78350F" />
            <circle cx="66" cy="78" r="64" fill="#15803D" />
            <circle cx="32" cy="95" r="42" fill="#16A34A" />
            <circle cx="100" cy="92" r="42" fill="#16A34A" />
            <circle cx="52" cy="68" r="7" fill="#F43F5E" />
            <circle cx="84" cy="78" r="7" fill="#FBBF24" />
            <circle cx="66" cy="98" r="7" fill="#F43F5E" />
          </g>
        </svg>
      );

    case 'nabi-adam-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="adamSky5" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#adamSky5)" />
          {/* Berkas cahaya harapan menembus awan */}
          <polygon points="400,0 260,300 540,300" fill="#FEF08A" opacity="0.16" />
          <path d="M0,268 Q400,235 800,268 L800,360 L0,360 Z" fill="#1E293B" />
        </svg>
      );

    case 'nabi-adam-6':
    case 'nabi-nuh-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="rainbowSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="65%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#rainbowSky)" />
          <path d="M130,275 A270,215 0 0,1 670,275" fill="none" stroke="#F87171" strokeWidth="11" opacity="0.7" />
          <path d="M142,275 A258,203 0 0,1 658,275" fill="none" stroke="#FBBF24" strokeWidth="11" opacity="0.7" />
          <path d="M154,275 A246,191 0 0,1 646,275" fill="none" stroke="#34D399" strokeWidth="11" opacity="0.7" />
          <path d="M166,275 A234,179 0 0,1 634,275" fill="none" stroke="#60A5FA" strokeWidth="11" opacity="0.7" />
          <path d="M0,268 Q220,195 450,255 T800,248 L800,360 L0,360 Z" fill="#16A34A" />
          <path d="M0,302 Q400,275 800,302 L800,360 L0,360 Z" fill="#15803D" />
        </svg>
      );

    // =========================================================================
    // ADEGAN NABI NUH (FALLBACK VECTOR)
    // =========================================================================
    case 'nabi-nuh-1':
    case 'nabi-nuh-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nuh1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="55%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nuh1Sky)" />
          <circle cx="670" cy="78" r="28" fill="#FEF08A" />
          <path d="M0,242 Q260,185 520,245 T800,232 L800,360 L0,360 Z" fill="#65A30D" />
          <path d="M225,202 L575,202 L525,280 L275,280 Z" fill="#78350F" />
          <rect x="305" y="154" width="190" height="48" rx="10" fill="#B45309" />
          <polygon points="292,154 400,122 508,154" fill="#78350F" />
        </svg>
      );

    case 'nabi-nuh-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#D1FAE5" />
          <path d="M0,248 Q380,210 800,255 L800,360 L0,360 Z" fill="#22C55E" />
          <path d="M450,185 L770,185 L725,275 L485,275 Z" fill="#78350F" />
          <rect x="515" y="138" width="190" height="47" rx="8" fill="#B45309" />
          <polygon points="335,282 478,205 496,216 360,292" fill="#D97706" />
        </svg>
      );

    case 'nabi-nuh-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#1E293B" />
          <g transform="rotate(-3 400 215)">
            <path d="M245,202 L555,202 L510,270 L290,270 Z" fill="#78350F" />
            <rect x="318" y="155" width="164" height="47" rx="8" fill="#B45309" />
            <polygon points="306,155 400,126 494,155" fill="#92400E" />
          </g>
          <path d="M0,248 Q100,224 200,248 T400,248 T600,248 T800,248 L800,360 L0,360 Z" fill="#0284C7" />
          <path d="M0,282 Q110,258 220,282 T440,282 T660,282 T800,282 L800,360 L0,360 Z" fill="#0369A1" />
        </svg>
      );

    case 'nabi-nuh-5':
    default:
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#BAE6FD" />
          <path d="M0,255 Q200,235 400,255 T800,255 L800,360 L0,360 Z" fill="#0284C7" />
          <g transform="translate(380,125)">
            <ellipse cx="24" cy="20" rx="20" ry="12" fill="#FFFFFF" />
            <polygon points="10,14 25,0 30,16" fill="#F1F5F9" />
            <path d="M44,22 Q58,26 65,18" stroke="#16A34A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      );
  }
}