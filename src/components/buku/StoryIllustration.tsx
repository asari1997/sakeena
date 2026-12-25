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
    // ADEGAN NADINE & AYAH BELAJAR MENANAM (FALLBACK VECTOR)
    // =========================================================================
    case 'nadine-berkebun-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="gardenMorning1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#DCFCE7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#gardenMorning1)" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#86EFAC" />
          {/* Meja kayu & pot tanah liat */}
          <rect x="330" y="232" width="140" height="16" rx="4" fill="#92400E" />
          <rect x="348" y="248" width="12" height="44" fill="#78350F" />
          <rect x="440" y="248" width="12" height="44" fill="#78350F" />
          <polygon points="362,212 396,212 389,234 369,234" fill="#C2410C" />
          <polygon points="408,208 444,208 437,234 415,234" fill="#EA580C" />
          {/* Karung media tanam & kompos */}
          <rect x="488" y="246" width="52" height="48" rx="8" fill="#D6D3D1" />
          <ellipse cx="514" cy="248" rx="24" ry="8" fill="#451A03" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="295" cy="186" r="17" fill="#FDBA74" />
          <path d="M276,204 L314,204 L322,286 L268,286 Z" fill="#F9A8D4" />
          <circle cx="545" cy="158" r="19" fill="#FED7AA" />
          <rect x="526" y="178" width="38" height="84" rx="10" fill="#B45309" />
          {/* Kupu-kupu & belalang */}
          <circle cx="215" cy="112" r="6" fill="#F472B6" />
          <circle cx="628" cy="108" r="6" fill="#FBBF24" />
          <ellipse cx="678" cy="285" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    case 'nadine-berkebun-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#ECFCCB" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#86EFAC" />
          <rect x="330" y="232" width="140" height="16" rx="4" fill="#92400E" />
          <polygon points="366,204 404,204 397,232 373,232" fill="#C2410C" />
          <polygon points="414,204 452,204 445,232 421,232" fill="#EA580C" />
          {/* Gembor perak & butiran air */}
          <rect x="292" y="182" width="44" height="30" rx="6" fill="#94A3B8" />
          <line x1="336" y1="198" x2="375" y2="212" stroke="#38BDF8" strokeWidth="3" strokeDasharray="4 4" />
          <line x1="336" y1="204" x2="386" y2="216" stroke="#7DD3FC" strokeWidth="3" strokeDasharray="4 4" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="282" cy="186" r="17" fill="#FDBA74" />
          <path d="M263,204 L301,204 L309,286 L255,286 Z" fill="#F9A8D4" />
          <circle cx="545" cy="158" r="19" fill="#FED7AA" />
          <rect x="526" y="178" width="38" height="84" rx="10" fill="#B45309" />
          <circle cx="595" cy="118" r="6" fill="#FB7185" />
          <ellipse cx="678" cy="285" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    case 'nadine-berkebun-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#D1FAE5" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Kotak tanam kayu & bibit hijau */}
          <rect x="425" y="248" width="142" height="46" rx="4" fill="#92400E" />
          <rect x="433" y="242" width="126" height="12" fill="#451A03" />
          <path d="M465,242 Q465,204 452,196 M465,222 Q480,204 482,196" stroke="#15803D" strokeWidth="4" fill="none" />
          <path d="M525,242 Q525,204 512,196 M525,222 Q540,204 542,196" stroke="#16A34A" strokeWidth="4" fill="none" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="295" cy="186" r="17" fill="#FDBA74" />
          <path d="M276,204 L314,204 L322,286 L268,286 Z" fill="#F9A8D4" />
          <circle cx="605" cy="162" r="19" fill="#FED7AA" />
          <rect x="586" y="182" width="38" height="84" rx="10" fill="#B45309" />
          <circle cx="215" cy="122" r="6" fill="#C084FC" />
          <ellipse cx="678" cy="285" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    case 'nadine-berkebun-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#FEF9C3" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#86EFAC" />
          {/* Kupu-kupu menari di sekitar Nadine */}
          <circle cx="265" cy="135" r="7" fill="#F472B6" />
          <circle cx="335" cy="118" r="6" fill="#FBBF24" />
          <circle cx="372" cy="156" r="7" fill="#60A5FA" />
          <circle cx="225" cy="175" r="6" fill="#FB923C" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="305" cy="184" r="17" fill="#FDBA74" />
          <path d="M286,202 L324,202 L332,286 L278,286 Z" fill="#F9A8D4" />
          <circle cx="535" cy="160" r="19" fill="#FED7AA" />
          <rect x="516" y="180" width="38" height="84" rx="10" fill="#B45309" />
          <rect x="422" y="255" width="110" height="38" rx="4" fill="#92400E" />
          <ellipse cx="402" cy="286" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    case 'nadine-berkebun-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#ECFCCB" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Tanaman rimbun & bunga mekar */}
          <rect x="422" y="248" width="146" height="46" rx="4" fill="#92400E" />
          <circle cx="458" cy="212" r="24" fill="#15803D" />
          <circle cx="502" cy="204" r="28" fill="#16A34A" />
          <circle cx="542" cy="216" r="22" fill="#22C55E" />
          <circle cx="485" cy="196" r="7" fill="#F472B6" />
          <circle cx="532" cy="205" r="7" fill="#FBBF24" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="300" cy="184" r="17" fill="#FDBA74" />
          <path d="M281,202 L319,202 L327,286 L273,286 Z" fill="#F9A8D4" />
          <circle cx="605" cy="160" r="19" fill="#FED7AA" />
          <rect x="586" y="180" width="38" height="84" rx="10" fill="#B45309" />
          <ellipse cx="678" cy="285" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    case 'nadine-berkebun-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="harvestGold6" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#BBF7D0" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#harvestGold6)" />
          <path d="M0,248 Q400,222 800,248 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Keranjang panen sayur & tomat */}
          <path d="M325,232 L395,232 L384,268 L336,268 Z" fill="#D97706" />
          <circle cx="348" cy="226" r="10" fill="#EF4444" />
          <circle cx="366" cy="224" r="11" fill="#16A34A" />
          <circle cx="378" cy="228" r="8" fill="#F472B6" />
          {/* Kotak tanam penuh panen */}
          <rect x="440" y="250" width="136" height="44" rx="4" fill="#92400E" />
          <circle cx="485" cy="236" r="11" fill="#EF4444" />
          <circle cx="520" cy="232" r="14" fill="#15803D" />
          {/* Nadine & Ayah (faceless) */}
          <circle cx="295" cy="184" r="17" fill="#FDBA74" />
          <path d="M276,202 L314,202 L322,286 L268,286 Z" fill="#F9A8D4" />
          <circle cx="605" cy="160" r="19" fill="#FED7AA" />
          <rect x="586" y="180" width="38" height="84" rx="10" fill="#B45309" />
          <ellipse cx="678" cy="285" rx="12" ry="5" fill="#16A34A" />
        </svg>
      );

    // =========================================================================
    // ADEGAN NADINE & PETUALANGAN MALAM PENUH CAHAYA (FALLBACK VECTOR)
    // =========================================================================
    case 'nadine-petualangan-malam-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nadineTwilight1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="55%" stopColor="#475569" />
              <stop offset="100%" stopColor="#FDBA74" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nadineTwilight1)" />
          <path d="M0,255 Q400,225 800,255 L800,360 L0,360 Z" fill="#14532D" />
          {/* Ayah & Nadine (faceless) bergandengan tangan */}
          <g transform="translate(345,165)">
            <circle cx="20" cy="24" r="14" fill="#FDE68A" />
            <rect x="8" y="40" width="24" height="58" rx="8" fill="#334155" />
            <circle cx="62" cy="48" r="11" fill="#FDE68A" />
            <path d="M50,60 L74,60 L78,98 L46,98 Z" fill="#F472B6" />
            <line x1="32" y1="62" x2="50" y2="66" stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'nadine-petualangan-malam-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#0F172A" />
          <path d="M0,250 Q400,220 800,250 L800,360 L0,360 Z" fill="#064E3B" />
          {/* Semak & cahaya kunang-kunang */}
          <circle cx="210" cy="245" r="44" fill="#065F46" />
          <circle cx="590" cy="248" r="48" fill="#065F46" />
          <circle cx="195" cy="175" r="6" fill="#FDE047" />
          <circle cx="290" cy="145" r="5" fill="#FEF08A" />
          <circle cx="520" cy="155" r="6" fill="#FDE047" />
          <circle cx="615" cy="180" r="5" fill="#FEF08A" />
          {/* Ayah & Nadine (faceless) */}
          <circle cx="378" cy="192" r="13" fill="#FDE68A" />
          <rect x="366" y="207" width="24" height="54" rx="8" fill="#334155" />
          <circle cx="416" cy="214" r="11" fill="#FDE68A" />
          <path d="M405,226 L427,226 L431,261 L401,261 Z" fill="#F472B6" />
        </svg>
      );

    case 'nadine-petualangan-malam-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#1E293B" />
          <path d="M0,260 Q400,235 800,260 L800,360 L0,360 Z" fill="#14532D" />
          {/* Pohon & burung hantu bertengger */}
          <rect x="570" y="95" width="28" height="175" rx="6" fill="#451A03" />
          <ellipse cx="584" cy="92" rx="22" ry="26" fill="#A16207" />
          {/* Kelelawar terbang di langit malam */}
          <path d="M210,105 Q235,85 260,105 Q285,85 310,105 Q280,115 260,108 Q240,115 210,105 Z" fill="#0F172A" />
          <path d="M360,75 Q378,60 396,75 Q414,60 432,75 Q410,83 396,78 Q382,83 360,75 Z" fill="#0F172A" />
          {/* Ayah & Nadine (faceless) */}
          <circle cx="280" cy="196" r="13" fill="#FDE68A" />
          <rect x="268" y="211" width="24" height="54" rx="8" fill="#334155" />
          <circle cx="318" cy="218" r="11" fill="#FDE68A" />
          <path d="M307,230 L329,230 L333,265 L303,265 Z" fill="#F472B6" />
        </svg>
      );

    case 'nadine-petualangan-malam-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nadineMoon4" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="70%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nadineMoon4)" />
          {/* Bulan purnama bersinar lembut */}
          <circle cx="560" cy="95" r="42" fill="#FEF9C3" opacity="0.95" />
          <circle cx="560" cy="95" r="56" fill="#FEF08A" opacity="0.2" />
          <path d="M0,258 Q400,228 800,258 L800,360 L0,360 Z" fill="#14532D" />
          {/* Ayah & Nadine (faceless) */}
          <circle cx="250" cy="195" r="13" fill="#FDE68A" />
          <rect x="238" y="210" width="24" height="54" rx="8" fill="#334155" />
          <circle cx="288" cy="217" r="11" fill="#FDE68A" />
          <path d="M277,229 L299,229 L303,264 L273,264 Z" fill="#F472B6" />
        </svg>
      );

    case 'nadine-petualangan-malam-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#090D16" />
          {/* Gugusan bintang */}
          <circle cx="140" cy="65" r="2.5" fill="#FEF08A" />
          <circle cx="235" cy="110" r="2" fill="#FFFFFF" />
          <circle cx="320" cy="55" r="2.5" fill="#FEF08A" />
          <circle cx="430" cy="95" r="2" fill="#FFFFFF" />
          <circle cx="660" cy="60" r="2.5" fill="#FEF08A" />
          <line x1="140" y1="65" x2="235" y2="110" stroke="#93C5FD" strokeWidth="1" opacity="0.45" />
          <line x1="235" y1="110" x2="320" y2="55" stroke="#93C5FD" strokeWidth="1" opacity="0.45" />
          {/* Planet bercincin */}
          <g transform="translate(565,125) rotate(-18)">
            <circle cx="0" cy="0" r="22" fill="#FBBF24" />
            <ellipse cx="0" cy="0" rx="42" ry="10" fill="none" stroke="#FDE68A" strokeWidth="4" />
          </g>
          <path d="M0,262 Q400,235 800,262 L800,360 L0,360 Z" fill="#14532D" />
          {/* Ayah & Nadine (faceless) */}
          <circle cx="260" cy="198" r="13" fill="#FDE68A" />
          <rect x="248" y="213" width="24" height="54" rx="8" fill="#334155" />
          <circle cx="298" cy="220" r="11" fill="#FDE68A" />
          <path d="M287,232 L309,232 L313,267 L283,267 Z" fill="#F472B6" />
        </svg>
      );

    case 'nadine-petualangan-malam-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#172554" />
          <circle cx="630" cy="78" r="26" fill="#FEF9C3" />
          <path d="M0,255 Q400,225 800,255 L800,360 L0,360 Z" fill="#15803D" />
          {/* Rumah hangat bercahaya di sisi kanan */}
          <g transform="translate(520,135)">
            <polygon points="0,65 75,15 150,65" fill="#78350F" />
            <rect x="15" y="65" width="120" height="80" rx="4" fill="#FEF3C7" />
            <rect x="45" y="85" width="24" height="24" rx="3" fill="#FBBF24" />
            <rect x="85" y="85" width="24" height="24" rx="3" fill="#FBBF24" />
          </g>
          {/* Ayah & Nadine (faceless) pulang dengan gembira */}
          <circle cx="275" cy="196" r="13" fill="#FDE68A" />
          <rect x="263" y="211" width="24" height="54" rx="8" fill="#334155" />
          <circle cx="312" cy="218" r="11" fill="#FDE68A" />
          <path d="M301,230 L323,230 L327,265 L297,265 Z" fill="#F472B6" />
        </svg>
      );

    // =========================================================================
    // ADEGAN PETUALANGAN DINO KECIL DI LEMBAH HIJAU (FALLBACK VECTOR)
    // =========================================================================
    case 'dino-kecil-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="dinoSky1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="60%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#dinoSky1)" />
          {/* Air terjun di lembah hijau */}
          <path d="M295,120 L335,120 L345,235 L285,235 Z" fill="#BAE6FD" opacity="0.85" />
          {/* Perbukitan & padang lembah */}
          <path d="M0,235 Q220,175 460,235 T800,220 L800,360 L0,360 Z" fill="#4ADE80" />
          <path d="M0,275 Q400,245 800,278 L800,360 L0,360 Z" fill="#16A34A" />
          {/* Ibu Brachiosaurus (faceless) */}
          <g transform="translate(470,95)">
            <path d="M40,95 Q48,18 66,18 Q80,18 78,36 Q66,42 62,95 Z" fill="#D4B46A" />
            <ellipse cx="95" cy="112" rx="68" ry="38" fill="#C8A85B" />
            <path d="M155,105 Q195,112 220,126" stroke="#C8A85B" strokeWidth="14" strokeLinecap="round" fill="none" />
            <rect x="48" y="138" width="16" height="46" rx="6" fill="#B8974B" />
            <rect x="76" y="140" width="16" height="44" rx="6" fill="#B8974B" />
            <rect x="116" y="138" width="16" height="46" rx="6" fill="#B8974B" />
            <rect x="140" y="136" width="16" height="44" rx="6" fill="#B8974B" />
          </g>
          {/* Bino si bayi Brachiosaurus hijau (faceless) */}
          <g transform="translate(275,185)">
            <path d="M36,52 Q42,6 54,6 Q64,6 62,20 Q53,24 50,52 Z" fill="#86EFAC" />
            <ellipse cx="68" cy="64" rx="38" ry="22" fill="#4ADE80" />
            <path d="M102,60 Q126,64 140,72" stroke="#4ADE80" strokeWidth="9" strokeLinecap="round" fill="none" />
            <rect x="42" y="80" width="10" height="26" rx="4" fill="#22C55E" />
            <rect x="58" y="81" width="10" height="25" rx="4" fill="#22C55E" />
            <rect x="80" y="80" width="10" height="26" rx="4" fill="#22C55E" />
            <rect x="94" y="79" width="10" height="25" rx="4" fill="#22C55E" />
          </g>
        </svg>
      );

    case 'dino-kecil-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#ECFCCB" />
          <path d="M0,255 Q400,220 800,255 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Batang pohon tinggi & kanopi daun segar */}
          <rect x="125" y="40" width="38" height="230" rx="8" fill="#78350F" />
          <circle cx="144" cy="65" r="78" fill="#15803D" />
          <circle cx="215" cy="95" r="56" fill="#16A34A" />
          <circle cx="80" cy="95" r="56" fill="#22C55E" />
          {/* Ibu Dino meraih daun tinggi */}
          <path d="M465,195 Q425,105 275,92" stroke="#C8A85B" strokeWidth="22" strokeLinecap="round" fill="none" />
          <ellipse cx="515" cy="215" rx="68" ry="38" fill="#C8A85B" />
          {/* Bino kecil di bawah */}
          <ellipse cx="345" cy="268" rx="36" ry="20" fill="#4ADE80" />
          <path d="M322,256 Q312,215 325,212" stroke="#4ADE80" strokeWidth="11" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'dino-kecil-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#FEF9C3" />
          <path d="M0,248 Q400,215 800,248 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Tumpukan daun segar di tengah */}
          <ellipse cx="400" cy="285" rx="54" ry="18" fill="#15803D" />
          <circle cx="382" cy="276" r="14" fill="#22C55E" />
          <circle cx="404" cy="273" r="16" fill="#4ADE80" />
          <circle cx="422" cy="278" r="13" fill="#16A34A" />
          {/* Bino kecil (kiri) */}
          <ellipse cx="290" cy="265" rx="38" ry="22" fill="#4ADE80" />
          <path d="M318,255 Q348,225 362,235" stroke="#4ADE80" strokeWidth="11" strokeLinecap="round" fill="none" />
          {/* Tiko si bayi Triceratops (kanan, faceless) */}
          <g transform="translate(465,225)">
            <ellipse cx="42" cy="42" rx="38" ry="24" fill="#EA8C55" />
            <circle cx="14" cy="34" r="22" fill="#E07A3E" />
            <polygon points="4,18 12,4 20,18" fill="#FEF3C7" />
            <polygon points="18,16 28,2 34,18" fill="#FEF3C7" />
          </g>
        </svg>
      );

    case 'dino-kecil-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#E0F2FE" />
          <path d="M0,245 Q400,215 800,245 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Aliran sungai jernih di bagian bawah */}
          <path d="M0,305 Q250,282 500,308 T800,295 L800,360 L0,360 Z" fill="#38BDF8" />
          {/* Batu besar berlumut di tengah */}
          <circle cx="400" cy="272" r="38" fill="#64748B" />
          <path d="M372,250 Q400,235 428,252" stroke="#22C55E" strokeWidth="8" strokeLinecap="round" fill="none" />
          {/* Bino & Tiko mendorong batu */}
          <ellipse cx="315" cy="274" rx="34" ry="20" fill="#4ADE80" />
          <ellipse cx="485" cy="276" rx="35" ry="22" fill="#EA8C55" />
        </svg>
      );

    case 'dino-kecil-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#94A3B8" />
          {/* Langit hujan & garis rintik */}
          <line x1="520" y1="30" x2="495" y2="120" stroke="#E0F2FE" strokeWidth="2.5" opacity="0.7" />
          <line x1="610" y1="20" x2="585" y2="115" stroke="#E0F2FE" strokeWidth="2.5" opacity="0.7" />
          <line x1="700" y1="40" x2="675" y2="130" stroke="#E0F2FE" strokeWidth="2.5" opacity="0.7" />
          <path d="M0,255 Q400,225 800,255 L800,360 L0,360 Z" fill="#16A34A" />
          {/* Gua batu pelindung di sisi kiri */}
          <path d="M0,0 L430,0 Q340,130 370,275 L0,275 Z" fill="#57534E" />
          <path d="M0,30 L345,30 Q275,140 295,275 L0,275 Z" fill="#44403C" />
          {/* Ibu Dino, Bino & Tiko berteduh */}
          <ellipse cx="175" cy="235" rx="58" ry="34" fill="#C8A85B" />
          <path d="M135,215 Q125,135 145,130" stroke="#C8A85B" strokeWidth="16" strokeLinecap="round" fill="none" />
          <ellipse cx="140" cy="258" rx="32" ry="18" fill="#4ADE80" />
          <ellipse cx="215" cy="260" rx="32" ry="20" fill="#EA8C55" />
        </svg>
      );

    case 'dino-kecil-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="dinoSunset6" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="55%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#dinoSunset6)" />
          {/* Pelangi lembut senja */}
          <path d="M240,245 A170,130 0 0,1 580,245" fill="none" stroke="#F87171" strokeWidth="8" opacity="0.55" />
          <path d="M248,245 A162,122 0 0,1 572,245" fill="none" stroke="#FBBF24" strokeWidth="8" opacity="0.55" />
          <path d="M256,245 A154,114 0 0,1 564,245" fill="none" stroke="#34D399" strokeWidth="8" opacity="0.55" />
          <path d="M264,245 A146,106 0 0,1 556,245" fill="none" stroke="#60A5FA" strokeWidth="8" opacity="0.55" />
          <path d="M0,250 Q400,215 800,250 L800,360 L0,360 Z" fill="#22C55E" />
          {/* Ibu Dino, Bino & Tiko berpelukan penuh syukur */}
          <ellipse cx="255" cy="225" rx="62" ry="36" fill="#C8A85B" />
          <path d="M215,205 Q205,120 225,115" stroke="#C8A85B" strokeWidth="16" strokeLinecap="round" fill="none" />
          <ellipse cx="385" cy="258" rx="34" ry="20" fill="#4ADE80" />
          <ellipse cx="445" cy="260" rx="34" ry="21" fill="#EA8C55" />
        </svg>
      );

    // =========================================================================
    // ADEGAN KANCIL & PAK TANI: BELAJAR MEMINTA IZIN (FALLBACK VECTOR)
    // =========================================================================
    case 'kancil-pak-tani-1':
    case 'kancil-pak-tani-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancilMorning" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#DCFCE7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancilMorning)" />
          <path d="M0,235 Q400,205 800,235 L800,360 L0,360 Z" fill="#86EFAC" />
          {/* Pagar bambu */}
          <rect x="0" y="210" width="800" height="8" fill="#A16207" />
          <rect x="0" y="232" width="800" height="8" fill="#854D0E" />
          <rect x="120" y="195" width="10" height="55" fill="#713F12" />
          <rect x="260" y="195" width="10" height="55" fill="#713F12" />
          <rect x="540" y="195" width="10" height="55" fill="#713F12" />
          <rect x="680" y="195" width="10" height="55" fill="#713F12" />
          {/* Bedengan mentimun */}
          <ellipse cx="420" cy="285" rx="95" ry="22" fill="#15803D" />
          <ellipse cx="385" cy="282" rx="14" ry="7" fill="#22C55E" />
          <ellipse cx="435" cy="278" rx="14" ry="7" fill="#4ADE80" />
          {/* Kiki si Kancil (faceless) */}
          <g transform="translate(290,225)">
            <ellipse cx="32" cy="36" rx="28" ry="18" fill="#B45309" />
            <circle cx="52" cy="18" r="14" fill="#D97706" />
            <ellipse cx="46" cy="4" rx="4" ry="10" fill="#B45309" />
            <rect x="16" y="48" width="6" height="24" rx="3" fill="#78350F" />
            <rect x="40" y="48" width="6" height="24" rx="3" fill="#78350F" />
          </g>
        </svg>
      );

    case 'kancil-pak-tani-3':
    case 'kancil-pak-tani-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#E0F2FE" />
          <path d="M0,245 Q400,215 800,245 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Gubuk bambu sederhana */}
          <g transform="translate(510,120)">
            <polygon points="0,75 85,15 170,75" fill="#92400E" />
            <rect x="25" y="75" width="120" height="80" fill="#FDE68A" />
            <rect x="20" y="75" width="10" height="90" fill="#78350F" />
            <rect x="140" y="75" width="10" height="90" fill="#78350F" />
          </g>
          {/* Pak Tani ber-caping (faceless) */}
          <g transform="translate(425,165)">
            <polygon points="2,24 28,0 54,24" fill="#D97706" />
            <circle cx="28" cy="34" r="14" fill="#FED7AA" />
            <rect x="12" y="50" width="32" height="62" rx="8" fill="#334155" />
          </g>
          {/* Kiki si Kancil (faceless) */}
          <g transform="translate(275,222)">
            <ellipse cx="32" cy="36" rx="28" ry="18" fill="#B45309" />
            <circle cx="52" cy="18" r="14" fill="#D97706" />
            <ellipse cx="46" cy="4" rx="4" ry="10" fill="#B45309" />
            <rect x="16" y="48" width="6" height="24" rx="3" fill="#78350F" />
            <rect x="40" y="48" width="6" height="24" rx="3" fill="#78350F" />
          </g>
        </svg>
      );

    case 'kancil-pak-tani-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#ECFCCB" />
          <path d="M0,245 Q400,215 800,245 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Burung pipit terbang */}
          <path d="M210,110 Q222,98 234,110 Q246,98 258,110" stroke="#475569" strokeWidth="3" fill="none" />
          <path d="M310,85 Q322,73 334,85 Q346,73 358,85" stroke="#475569" strokeWidth="3" fill="none" />
          {/* Bedengan mentimun */}
          <ellipse cx="400" cy="278" rx="140" ry="26" fill="#15803D" />
          {/* Kiki si Kancil (faceless) */}
          <g transform="translate(285,212)">
            <ellipse cx="32" cy="36" rx="28" ry="18" fill="#B45309" />
            <circle cx="52" cy="18" r="14" fill="#D97706" />
            <ellipse cx="46" cy="4" rx="4" ry="10" fill="#B45309" />
          </g>
          {/* Pak Tani (faceless) */}
          <g transform="translate(505,168)">
            <polygon points="2,24 28,0 54,24" fill="#D97706" />
            <circle cx="28" cy="34" r="14" fill="#FED7AA" />
            <rect x="12" y="50" width="32" height="62" rx="8" fill="#334155" />
          </g>
        </svg>
      );

    case 'kancil-pak-tani-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancilSunset" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="60%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#BBF7D0" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancilSunset)" />
          <path d="M0,248 Q400,218 800,248 L800,360 L0,360 Z" fill="#22C55E" />
          {/* Kiki si Kancil pulang membawa keranjang mentimun */}
          <g transform="translate(340,215)">
            <ellipse cx="32" cy="36" rx="28" ry="18" fill="#B45309" />
            <circle cx="52" cy="18" r="14" fill="#D97706" />
            <ellipse cx="46" cy="4" rx="4" ry="10" fill="#B45309" />
            <rect x="16" y="48" width="6" height="24" rx="3" fill="#78350F" />
            <rect x="40" y="48" width="6" height="24" rx="3" fill="#78350F" />
            {/* Keranjang kecil */}
            <path d="M58,28 L86,28 L80,46 L64,46 Z" fill="#A16207" />
            <circle cx="68" cy="24" r="5" fill="#16A34A" />
            <circle cx="77" cy="24" r="5" fill="#22C55E" />
          </g>
        </svg>
      );

    // =========================================================================
    // ADEGAN SEMUT & BELALANG: IKHTIAR SEBELUM MUSIM HUJAN (FALLBACK VECTOR)
    // =========================================================================
    case 'semut-belalang-1':
    case 'semut-belalang-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="sbSunny" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#DCFCE7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#sbSunny)" />
          <circle cx="680" cy="70" r="40" fill="#FDE047" opacity="0.85" />
          <path d="M0,245 Q400,210 800,245 L800,360 L0,360 Z" fill="#86EFAC" />
          {/* Barisan semut */}
          {[220, 310, 400].map((x) => (
            <g key={x} transform={`translate(${x},255)`}>
              <circle cx="0" cy="10" r="7" fill="#78350F" />
              <circle cx="13" cy="10" r="6" fill="#92400E" />
              <circle cx="24" cy="8" r="6" fill="#78350F" />
              <circle cx="12" cy="0" r="4" fill="#F59E0B" />
            </g>
          ))}
          {/* Belalang di atas daun */}
          <path d="M510,235 Q585,190 660,230 Q585,255 510,235 Z" fill="#16A34A" />
          <g transform="translate(565,195)">
            <ellipse cx="22" cy="18" rx="18" ry="8" fill="#4ADE80" />
            <circle cx="38" cy="12" r="7" fill="#22C55E" />
          </g>
        </svg>
      );

    case 'semut-belalang-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#CBD5E1" />
          <path d="M0,250 Q400,225 800,250 L800,360 L0,360 Z" fill="#64748B" />
          {/* Garis hujan */}
          {[120, 220, 320, 420, 520, 620, 700].map((x) => (
            <line key={x} x1={x} y1="40" x2={x - 18} y2="210" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
          ))}
          {/* Daun talas peneduh */}
          <path d="M310,185 Q400,130 490,185 Q400,205 310,185 Z" fill="#15803D" />
          <line x1="400" y1="190" x2="400" y2="265" stroke="#166534" strokeWidth="5" />
          {/* Belalang berteduh */}
          <g transform="translate(365,235)">
            <ellipse cx="22" cy="18" rx="16" ry="7" fill="#4ADE80" />
            <circle cx="36" cy="12" r="6" fill="#22C55E" />
          </g>
        </svg>
      );

    case 'semut-belalang-4':
    case 'semut-belalang-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#FEF3C7" />
          <path d="M0,255 Q400,230 800,255 L800,360 L0,360 Z" fill="#B45309" opacity="0.25" />
          {/* Pintu sarang semut hangat */}
          <path d="M270,320 L270,190 A130,110 0 0,1 530,190 L530,320 Z" fill="#78350F" />
          <path d="M310,320 L310,205 A90,80 0 0,1 490,205 L490,320 Z" fill="#FDE68A" />
          {/* Semut & Belalang */}
          <g transform="translate(335,245)">
            <circle cx="0" cy="10" r="8" fill="#78350F" />
            <circle cx="14" cy="10" r="7" fill="#92400E" />
          </g>
          <g transform="translate(425,240)">
            <ellipse cx="18" cy="16" rx="16" ry="7" fill="#4ADE80" />
            <circle cx="32" cy="10" r="6" fill="#22C55E" />
          </g>
        </svg>
      );

    case 'semut-belalang-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#ECFCCB" />
          <path d="M0,248 Q400,215 800,248 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Pelangi lembut */}
          <path d="M180,240 A220,160 0 0,1 620,240" fill="none" stroke="#FCA5A5" strokeWidth="10" opacity="0.5" />
          <path d="M195,240 A205,145 0 0,1 605,240" fill="none" stroke="#FDE047" strokeWidth="10" opacity="0.5" />
          <path d="M210,240 A190,130 0 0,1 590,240" fill="none" stroke="#93C5FD" strokeWidth="10" opacity="0.5" />
          {/* Semut & Belalang bekerja bersama */}
          <g transform="translate(320,250)">
            <circle cx="0" cy="10" r="8" fill="#78350F" />
            <circle cx="14" cy="10" r="7" fill="#92400E" />
          </g>
          <g transform="translate(415,242)">
            <ellipse cx="20" cy="16" rx="18" ry="8" fill="#4ADE80" />
            <circle cx="36" cy="10" r="7" fill="#22C55E" />
          </g>
        </svg>
      );

    // =========================================================================
    // ADEGAN NADINE, NOURA & 3 KATA AJAIB (FALLBACK VECTOR)
    // =========================================================================
    case 'nadine-noura-kata-ajaib-1':
    case 'nadine-noura-kata-ajaib-5':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#FEF3C7" />
          <path d="M0,255 Q400,235 800,255 L800,360 L0,360 Z" fill="#FDE68A" />
          {/* Menara balok kayu */}
          <rect x="372" y="232" width="56" height="28" rx="4" fill="#3B82F6" />
          <rect x="378" y="202" width="44" height="30" rx="4" fill="#EF4444" />
          <rect x="384" y="174" width="32" height="28" rx="4" fill="#10B981" />
          <polygon points="400,145 382,174 418,174" fill="#F59E0B" />
          {/* Nadine (kiri, faceless) */}
          <circle cx="290" cy="186" r="18" fill="#FDBA74" />
          <path d="M270,206 L310,206 L320,285 L260,285 Z" fill="#F472B6" />
          {/* Noura (kanan, faceless) */}
          <circle cx="505" cy="202" r="15" fill="#FED7AA" />
          <path d="M488,218 L522,218 L530,285 L480,285 Z" fill="#60A5FA" />
        </svg>
      );

    case 'nadine-noura-kata-ajaib-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#FFE4E6" />
          <path d="M0,255 Q400,235 800,255 L800,360 L0,360 Z" fill="#FECDD3" />
          {/* Balok berserakan */}
          <rect x="345" y="262" width="42" height="22" rx="4" fill="#3B82F6" transform="rotate(-12 366 273)" />
          <rect x="405" y="265" width="38" height="20" rx="4" fill="#EF4444" transform="rotate(18 424 275)" />
          <rect x="378" y="242" width="30" height="20" rx="4" fill="#10B981" transform="rotate(-25 393 252)" />
          {/* Nadine & Noura */}
          <circle cx="285" cy="188" r="18" fill="#FDBA74" />
          <path d="M265,208 L305,208 L315,285 L255,285 Z" fill="#F472B6" />
          <circle cx="515" cy="204" r="15" fill="#FED7AA" />
          <path d="M498,220 L532,220 L540,285 L490,285 Z" fill="#60A5FA" />
        </svg>
      );

    case 'nadine-noura-kata-ajaib-3':
    case 'nadine-noura-kata-ajaib-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#E0F2FE" />
          <path d="M0,255 Q400,235 800,255 L800,360 L0,360 Z" fill="#BAE6FD" />
          {/* Nadine & Noura berdekatan */}
          <circle cx="362" cy="186" r="18" fill="#FDBA74" />
          <path d="M342,206 L382,206 L392,285 L332,285 Z" fill="#F472B6" />
          <circle cx="430" cy="202" r="15" fill="#FED7AA" />
          <path d="M413,218 L447,218 L455,285 L405,285 Z" fill="#60A5FA" />
        </svg>
      );

    case 'nadine-noura-kata-ajaib-6':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <rect width="800" height="360" fill="#DCFCE7" />
          <path d="M0,255 Q400,235 800,255 L800,360 L0,360 Z" fill="#BBF7D0" />
          {/* Nadine & Noura berdoa */}
          <circle cx="352" cy="186" r="18" fill="#FDBA74" />
          <path d="M332,206 L372,206 L382,285 L322,285 Z" fill="#F472B6" />
          <circle cx="445" cy="202" r="15" fill="#FED7AA" />
          <path d="M428,218 L462,218 L470,285 L420,285 Z" fill="#60A5FA" />
          <circle cx="400" cy="128" r="10" fill="#FDE047" opacity="0.85" />
        </svg>
      );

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