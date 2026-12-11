'use client';

import React from 'react';

interface StoryIllustrationProps {
  storyId: string;
  pageNumber: number;
  bedtimeMode?: boolean;
}

export function StoryIllustration({
  storyId,
  pageNumber,
  bedtimeMode = false,
}: StoryIllustrationProps) {
  const sceneKey = `${storyId}-${pageNumber}`;

  return (
    <div className="relative w-full aspect-[16/9] sm:aspect-[21/9] max-h-[320px] overflow-hidden select-none bg-[#FAF8F4]">
      <div
        className={`w-full h-full transition-all duration-500 ${
          bedtimeMode ? 'brightness-75 contrast-95 saturate-75' : ''
        }`}
      >
        {renderScene(sceneKey)}
      </div>

      {/* Tekstur serat kertas buku halus */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.045] mix-blend-multiply"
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

      {/* Vignette bawah menyatu dengan area teks cerita */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t ${
          bedtimeMode
            ? 'from-[#171C2C] to-transparent'
            : 'from-white to-transparent'
        }`}
      />
    </div>
  );
}

function renderScene(sceneKey: string) {
  switch (sceneKey) {
    // =========================================================================
    // BUKU 1: BAHTERA BESAR NABI NUH (4 ADEGAN UNIK)
    // =========================================================================
    case 'nabi-nuh-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nuh1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="55%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
            <radialGradient id="nuh1Sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="1" />
              <stop offset="60%" stopColor="#FDE047" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nuh1Sky)" />
          <circle cx="670" cy="78" r="85" fill="url(#nuh1Sun)" />
          <circle cx="670" cy="78" r="28" fill="#FEF9C3" />

          {/* Gunung jauh (Atmospheric perspective) */}
          <path d="M0,235 L160,130 L320,235 Z" fill="#93C5FD" opacity="0.45" />
          <path d="M460,235 L640,125 L800,235 Z" fill="#93C5FD" opacity="0.4" />

          {/* Awan berlapis */}
          <g fill="#FFFFFF" opacity="0.9">
            <ellipse cx="180" cy="74" rx="52" ry="18" />
            <circle cx="165" cy="64" r="20" />
            <circle cx="195" cy="62" r="24" />
            <ellipse cx="470" cy="60" rx="44" ry="14" />
            <circle cx="465" cy="52" r="18" />
          </g>

          {/* Bukit Hijau & Padang */}
          <path d="M0,242 Q260,185 520,245 T800,232 L800,360 L0,360 Z" fill="#65A30D" />
          <path d="M0,282 Q380,242 800,286 L800,360 L0,360 Z" fill="#4D7C0F" />

          {/* Bayangan Bahtera */}
          <ellipse cx="400" cy="283" rx="145" ry="12" fill="#365314" opacity="0.45" />

          {/* Bahtera Kayu Raksasa */}
          <path d="M225,202 L575,202 L525,280 L275,280 Z" fill="#78350F" />
          <path d="M236,218 L564,218" stroke="#B45309" strokeWidth="7" />
          <path d="M254,242 L546,242" stroke="#92400E" strokeWidth="6" />
          <path d="M268,264 L532,264" stroke="#451A03" strokeWidth="5" />
          {/* Kabin atas */}
          <rect x="305" y="154" width="190" height="48" rx="10" fill="#B45309" />
          <polygon points="292,154 400,122 508,154" fill="#78350F" />
          <circle cx="348" cy="178" r="9" fill="#FEF3C7" stroke="#78350F" strokeWidth="2.5" />
          <circle cx="400" cy="178" r="9" fill="#FEF3C7" stroke="#78350F" strokeWidth="2.5" />
          <circle cx="452" cy="178" r="9" fill="#FEF3C7" stroke="#78350F" strokeWidth="2.5" />

          {/* Tumpukan kayu & pepohonan pinggir */}
          <g transform="translate(82,155)">
            <polygon points="32,0 0,78 64,78" fill="#15803D" />
            <polygon points="32,25 4,92 60,92" fill="#166534" />
            <rect x="26" y="92" width="12" height="24" fill="#78350F" />
          </g>
          <g transform="translate(650,248)">
            <circle cx="14" cy="18" r="10" fill="#92400E" />
            <circle cx="34" cy="18" r="10" fill="#B45309" />
            <circle cx="24" cy="6" r="10" fill="#78350F" />
          </g>
        </svg>
      );

    case 'nabi-nuh-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nuh2Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nuh2Sky)" />
          <path d="M0,248 Q380,210 800,255 L800,360 L0,360 Z" fill="#4ADE80" />
          <path d="M0,285 Q420,260 800,290 L800,360 L0,360 Z" fill="#22C55E" />

          {/* Bahtera di sisi kanan + jembatan naik */}
          <path d="M450,185 L770,185 L725,275 L485,275 Z" fill="#78350F" />
          <rect x="515" y="138" width="190" height="47" rx="8" fill="#B45309" />
          <polygon points="502,138 610,108 718,138" fill="#92400E" />
          <polygon points="335,282 478,205 496,216 360,292" fill="#D97706" />

          {/* Sepasang Jerapah */}
          <g transform="translate(115,135)">
            <ellipse cx="32" cy="142" rx="34" ry="8" fill="#15803D" opacity="0.3" />
            <rect x="34" y="28" width="12" height="82" rx="6" fill="#F59E0B" />
            <ellipse cx="26" cy="102" rx="24" ry="15" fill="#F59E0B" />
            <circle cx="42" cy="24" r="12" fill="#FBBF24" />
            <circle cx="46" cy="22" r="2.5" fill="#1C1917" />
            <rect x="10" y="112" width="6" height="30" rx="3" fill="#D97706" />
            <rect x="34" y="112" width="6" height="30" rx="3" fill="#D97706" />
          </g>

          {/* Sepasang Gajah (Besar & Kecil) */}
          <g transform="translate(215,196)">
            <ellipse cx="52" cy="86" rx="48" ry="9" fill="#15803D" opacity="0.3" />
            <ellipse cx="44" cy="44" rx="36" ry="25" fill="#64748B" />
            <circle cx="74" cy="36" r="19" fill="#64748B" />
            <ellipse cx="66" cy="38" rx="9" ry="14" fill="#94A3B8" />
            <path d="M91,38 Q106,46 96,64" stroke="#64748B" strokeWidth="8" fill="none" strokeLinecap="round" />
            <circle cx="79" cy="32" r="2.5" fill="#0F172A" />
            <rect x="22" y="62" width="11" height="24" rx="4" fill="#475569" />
            <rect x="52" y="62" width="11" height="24" rx="4" fill="#475569" />
          </g>

          {/* Merpati Putih Berpasangan */}
          <g transform="translate(310,82)">
            <path d="M0,18 Q18,2 36,18 Q18,26 0,18 Z" fill="#FFFFFF" />
            <polygon points="12,12 22,0 26,14" fill="#F1F5F9" />
          </g>
          <g transform="translate(360,66)">
            <path d="M0,18 Q18,2 36,18 Q18,26 0,18 Z" fill="#FFFFFF" />
            <polygon points="12,12 22,0 26,14" fill="#F1F5F9" />
          </g>
        </svg>
      );

    case 'nabi-nuh-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nuh3Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nuh3Sky)" />
          {/* Awan badai gelap */}
          <g fill="#0F172A" opacity="0.85">
            <circle cx="140" cy="60" r="46" />
            <circle cx="195" cy="54" r="54" />
            <circle cx="255" cy="62" r="42" />
            <circle cx="545" cy="56" r="48" />
            <circle cx="605" cy="50" r="56" />
            <circle cx="668" cy="60" r="44" />
          </g>
          {/* Kilat lembut & hujan */}
          <polygon points="210,98 195,134 212,134 200,168 232,124 214,124" fill="#FDE047" opacity="0.75" />
          <g stroke="#BAE6FD" strokeWidth="2.5" strokeLinecap="round" opacity="0.55">
            <line x1="120" y1="120" x2="105" y2="165" />
            <line x1="290" y1="115" x2="275" y2="160" />
            <line x1="475" y1="115" x2="460" y2="160" />
            <line x1="585" y1="125" x2="570" y2="170" />
            <line x1="695" y1="115" x2="680" y2="160" />
          </g>
          {/* Bahtera kokoh di atas ombak */}
          <g transform="rotate(-3 400 215)">
            <path d="M245,202 L555,202 L510,270 L290,270 Z" fill="#78350F" />
            <rect x="318" y="155" width="164" height="47" rx="8" fill="#B45309" />
            <polygon points="306,155 400,126 494,155" fill="#92400E" />
            <circle cx="362" cy="178" r="8" fill="#FEF08A" />
            <circle cx="400" cy="178" r="8" fill="#FEF08A" />
            <circle cx="438" cy="178" r="8" fill="#FEF08A" />
          </g>
          {/* Ombak 3 lapis */}
          <path d="M0,248 Q100,224 200,248 T400,248 T600,248 T800,248 L800,360 L0,360 Z" fill="#0284C7" />
          <path d="M0,276 Q110,252 220,276 T440,276 T660,276 T800,276 L800,360 L0,360 Z" fill="#0369A1" />
          <path d="M0,306 Q130,285 260,306 T520,306 T780,306 L800,360 L0,360 Z" fill="#075985" />
        </svg>
      );

    case 'nabi-nuh-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="nuh4Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="65%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#nuh4Sky)" />
          {/* Pelangi cerah */}
          <path d="M130,275 A270,215 0 0,1 670,275" fill="none" stroke="#F87171" strokeWidth="11" opacity="0.7" />
          <path d="M142,275 A258,203 0 0,1 658,275" fill="none" stroke="#FBBF24" strokeWidth="11" opacity="0.7" />
          <path d="M154,275 A246,191 0 0,1 646,275" fill="none" stroke="#34D399" strokeWidth="11" opacity="0.7" />
          <path d="M166,275 A234,179 0 0,1 634,275" fill="none" stroke="#60A5FA" strokeWidth="11" opacity="0.7" />
          {/* Bukit Judi hijau */}
          <path d="M0,275 Q220,192 450,258 T800,248 L800,360 L0,360 Z" fill="#16A34A" />
          <path d="M0,305 Q400,275 800,305 L800,360 L0,360 Z" fill="#15803D" />
          {/* Bahtera berlabuh */}
          <path d="M268,212 L512,212 L476,268 L304,268 Z" fill="#78350F" />
          <rect x="328" y="172" width="124" height="40" rx="8" fill="#B45309" />
          <polygon points="318,172 390,148 462,172" fill="#92400E" />
          {/* Merpati membawa ranting zaitun */}
          <g transform="translate(535,112)">
            <ellipse cx="24" cy="20" rx="20" ry="12" fill="#FFFFFF" />
            <polygon points="10,14 25,0 30,16" fill="#F1F5F9" />
            <path d="M44,22 Q58,26 65,18" stroke="#16A34A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <circle cx="56" cy="20" r="3" fill="#22C55E" />
          </g>
        </svg>
      );

    // =========================================================================
    // BUKU 2: KANCIL & KEBUN TIMUN PAK TANI (4 ADEGAN UNIK)
    // =========================================================================
    case 'kancil-timun-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancil1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancil1Sky)" />
          <circle cx="115" cy="70" r="34" fill="#FACC15" opacity="0.85" />
          {/* Pondok Pak Tani di kejauhan */}
          <g transform="translate(565,148)">
            <rect x="18" y="38" width="84" height="54" rx="4" fill="#FEF3C7" />
            <polygon points="8,40 60,8 112,40" fill="#B45309" />
            <rect x="48" y="58" width="22" height="34" rx="3" fill="#78350F" />
          </g>
          {/* Kebun hijau berundak */}
          <path d="M0,235 Q360,195 800,242 L800,360 L0,360 Z" fill="#84CC16" />
          <path d="M0,278 Q400,255 800,282 L800,360 L0,360 Z" fill="#65A30D" />
          {/* Pagar kebun */}
          <g fill="#92400E">
            <rect x="90" y="212" width="14" height="76" rx="3" />
            <rect x="170" y="212" width="14" height="76" rx="3" />
            <rect x="250" y="212" width="14" height="76" rx="3" />
            <rect x="330" y="212" width="14" height="76" rx="3" />
            <rect x="75" y="230" width="285" height="10" rx="2" />
            <rect x="75" y="256" width="285" height="10" rx="2" />
          </g>
          {/* Buah timun segar berkilau di kebun */}
          <g>
            <ellipse cx="435" cy="285" rx="38" ry="13" fill="#15803D" transform="rotate(-10 435 285)" />
            <ellipse cx="535" cy="292" rx="40" ry="13" fill="#16A34A" transform="rotate(8 535 292)" />
            <ellipse cx="635" cy="284" rx="38" ry="13" fill="#15803D" transform="rotate(-6 635 284)" />
            <circle cx="490" cy="272" r="6" fill="#FACC15" />
            <circle cx="590" cy="274" r="6" fill="#FACC15" />
          </g>
        </svg>
      );

    case 'kancil-timun-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancil2Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancil2Sky)" />
          <path d="M0,242 Q400,208 800,245 L800,360 L0,360 Z" fill="#84CC16" />
          <path d="M0,282 Q400,262 800,285 L800,360 L0,360 Z" fill="#65A30D" />
          {/* Kancil mengintip & mendekati timun */}
          <g transform="translate(265,165)">
            <ellipse cx="48" cy="112" rx="42" ry="8" fill="#365314" opacity="0.3" />
            <ellipse cx="45" cy="72" rx="34" ry="22" fill="#D97706" />
            <circle cx="74" cy="42" r="17" fill="#F59E0B" />
            <ellipse cx="68" cy="18" rx="5" ry="15" fill="#D97706" transform="rotate(-15 68 18)" />
            <ellipse cx="80" cy="18" rx="5" ry="15" fill="#D97706" transform="rotate(15 80 18)" />
            <circle cx="80" cy="40" r="3.5" fill="#1C1917" />
            <circle cx="90" cy="45" r="3.5" fill="#451A03" />
            <rect x="26" y="86" width="8" height="28" rx="4" fill="#92400E" />
            <rect x="56" y="86" width="8" height="28" rx="4" fill="#92400E" />
          </g>
          {/* Timun di depan Kancil */}
          <ellipse cx="430" cy="272" rx="36" ry="12" fill="#16A34A" transform="rotate(-14 430 272)" />
          <ellipse cx="515" cy="282" rx="38" ry="12" fill="#15803D" transform="rotate(6 515 282)" />
        </svg>
      );

    case 'kancil-timun-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancil3Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#ECFDF5" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancil3Sky)" />
          <path d="M0,248 Q400,218 800,250 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Pak Tani tersenyum ramah */}
          <g transform="translate(245,132)">
            <ellipse cx="40" cy="150" rx="36" ry="8" fill="#15803D" opacity="0.3" />
            <rect x="22" y="68" width="36" height="54" rx="10" fill="#0284C7" />
            <rect x="25" y="118" width="12" height="32" rx="4" fill="#1E3A8A" />
            <rect x="43" y="118" width="12" height="32" rx="4" fill="#1E3A8A" />
            <circle cx="40" cy="48" r="18" fill="#FDBA74" />
            {/* Caping petani */}
            <polygon points="8,42 40,16 72,42" fill="#FACC15" />
            <circle cx="45" cy="46" r="2.5" fill="#1C1917" />
            <path d="M40,54 Q46,59 51,54" stroke="#78350F" strokeWidth="2.5" fill="none" />
          </g>
          {/* Kancil menyiram tanaman */}
          <g transform="translate(415,172)">
            <ellipse cx="45" cy="70" rx="32" ry="20" fill="#D97706" />
            <circle cx="20" cy="42" r="16" fill="#F59E0B" />
            <ellipse cx="14" cy="18" rx="5" ry="14" fill="#D97706" transform="rotate(-15 14 18)" />
            <ellipse cx="26" cy="18" rx="5" ry="14" fill="#D97706" transform="rotate(15 26 18)" />
            <rect x="24" y="84" width="7" height="26" rx="3" fill="#92400E" />
            <rect x="52" y="84" width="7" height="26" rx="3" fill="#92400E" />
          </g>
          {/* Tetes air siraman */}
          <g fill="#38BDF8">
            <circle cx="385" cy="245" r="4" />
            <circle cx="372" cy="262" r="4" />
            <circle cx="395" cy="268" r="4" />
          </g>
        </svg>
      );

    case 'kancil-timun-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kancil4Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kancil4Sky)" />
          <path d="M0,250 Q400,220 800,252 L800,360 L0,360 Z" fill="#22C55E" />
          {/* Keranjang penuh hasil panen timun di tengah */}
          <g transform="translate(345,190)">
            <ellipse cx="55" cy="95" rx="54" ry="10" fill="#15803D" opacity="0.35" />
            <path d="M12,42 L98,42 L84,92 L26,92 Z" fill="#92400E" />
            <path d="M18,58 L92,58" stroke="#B45309" strokeWidth="4" />
            <ellipse cx="36" cy="34" rx="24" ry="10" fill="#16A34A" transform="rotate(-24 36 34)" />
            <ellipse cx="56" cy="30" rx="24" ry="10" fill="#15803D" transform="rotate(6 56 30)" />
            <ellipse cx="74" cy="36" rx="24" ry="10" fill="#16A34A" transform="rotate(24 74 36)" />
          </g>
          {/* Kancil gembira di samping keranjang */}
          <g transform="translate(220,175)">
            <ellipse cx="42" cy="68" rx="32" ry="20" fill="#D97706" />
            <circle cx="68" cy="40" r="16" fill="#F59E0B" />
            <ellipse cx="62" cy="18" rx="5" ry="14" fill="#D97706" transform="rotate(-15 62 18)" />
            <ellipse cx="74" cy="18" rx="5" ry="14" fill="#D97706" transform="rotate(15 74 18)" />
            <circle cx="73" cy="38" r="3" fill="#1C1917" />
            <rect x="24" y="82" width="7" height="28" rx="3" fill="#92400E" />
            <rect x="52" y="82" width="7" height="28" rx="3" fill="#92400E" />
          </g>
        </svg>
      );

    // =========================================================================
    // BUKU 3: RAHASIA KEBUN DI BELAKANG RUMAH (4 ADEGAN UNIK)
    // =========================================================================
    case 'kebun-kecil-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kebun1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CFFAFE" />
              <stop offset="100%" stopColor="#ECFDF5" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kebun1Sky)" />
          <path d="M0,235 Q400,210 800,235 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Kolam Ikan Akuaponik */}
          <ellipse cx="265" cy="285" rx="165" ry="48" fill="#0EA5E9" stroke="#78716C" strokeWidth="9" />
          <ellipse cx="265" cy="285" rx="142" ry="36" fill="#38BDF8" opacity="0.55" />
          {/* Ikan Nila/Koi oranye */}
          <g fill="#F97316">
            <ellipse cx="220" cy="285" rx="18" ry="9" />
            <polygon points="200,285 188,276 188,294" />
            <ellipse cx="315" cy="276" rx="16" ry="8" fill="#FB923C" />
            <polygon points="298,276 288,268 288,284" fill="#FB923C" />
          </g>
          {/* Pipa & Bak Tanaman Hijau di atas */}
          <rect x="475" y="195" width="235" height="58" rx="12" fill="#92400E" />
          <path d="M365,248 L365,165 L495,165 L495,195" fill="none" stroke="#94A3B8" strokeWidth="10" strokeLinecap="round" />
          {/* Sayuran hijau subur */}
          <g fill="#16A34A">
            <circle cx="515" cy="186" r="22" />
            <circle cx="565" cy="182" r="25" fill="#15803D" />
            <circle cx="620" cy="185" r="23" />
            <circle cx="672" cy="188" r="20" fill="#15803D" />
          </g>
        </svg>
      );

    case 'kebun-kecil-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kebun2Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#FFE4E6" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kebun2Sky)" />
          {/* Sinar matahari pagi */}
          <circle cx="675" cy="72" r="42" fill="#FACC15" />
          <g stroke="#FDE047" strokeWidth="4" strokeLinecap="round" opacity="0.7">
            <line x1="610" y1="95" x2="520" y2="145" />
            <line x1="630" y1="118" x2="555" y2="180" />
            <line x1="660" y1="130" x2="615" y2="205" />
          </g>
          <path d="M0,255 Q400,230 800,255 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Tanaman Stroberi & Anggur */}
          <g transform="translate(220,175)">
            <ellipse cx="65" cy="82" rx="68" ry="36" fill="#15803D" />
            <ellipse cx="42" cy="68" rx="36" ry="26" fill="#16A34A" />
            <ellipse cx="92" cy="72" rx="38" ry="26" fill="#22C55E" />
            {/* Buah stroberi merah */}
            <path d="M35,88 Q24,88 26,102 Q35,114 44,102 Q46,88 35,88 Z" fill="#E11D48" />
            <path d="M88,92 Q77,92 79,106 Q88,118 97,106 Q99,92 88,92 Z" fill="#F43F5E" />
          </g>
          {/* Para-para anggur ungu */}
          <g transform="translate(465,135)">
            <rect x="0" y="20" width="180" height="12" rx="4" fill="#78350F" />
            <ellipse cx="90" cy="26" rx="85" ry="24" fill="#16A34A" />
            <g fill="#7E22CE">
              <circle cx="52" cy="54" r="8" />
              <circle cx="64" cy="54" r="8" />
              <circle cx="58" cy="65" r="8" />
              <circle cx="122" cy="52" r="8" />
              <circle cx="134" cy="52" r="8" />
              <circle cx="128" cy="63" r="8" />
            </g>
          </g>
        </svg>
      );

    case 'kebun-kecil-3':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kebun3Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kebun3Sky)" />
          <path d="M0,265 Q400,240 800,265 L800,360 L0,360 Z" fill="#4ADE80" />
          {/* Dua Bunga Matahari Besar */}
          <g transform="translate(260,120)">
            <line x1="40" y1="50" x2="40" y2="175" stroke="#15803D" strokeWidth="8" />
            <ellipse cx="22" cy="115" rx="20" ry="10" fill="#16A34A" transform="rotate(-25 22 115)" />
            <circle cx="40" cy="45" r="36" fill="#FACC15" />
            <circle cx="40" cy="45" r="18" fill="#78350F" />
          </g>
          <g transform="translate(475,135)">
            <line x1="36" y1="45" x2="36" y2="160" stroke="#15803D" strokeWidth="8" />
            <ellipse cx="54" cy="105" rx="20" ry="10" fill="#16A34A" transform="rotate(25 54 105)" />
            <circle cx="36" cy="40" r="32" fill="#FBBF24" />
            <circle cx="36" cy="40" r="16" fill="#78350F" />
          </g>
          {/* Lebah penyerbuk terbang di antara bunga */}
          <path d="M320,145 Q405,105 485,155" fill="none" stroke="#D97706" strokeWidth="2.5" strokeDasharray="6 6" />
          <g transform="translate(382,102)">
            <ellipse cx="22" cy="18" rx="18" ry="12" fill="#FACC15" />
            <line x1="17" y1="7" x2="17" y2="29" stroke="#1C1917" strokeWidth="3.5" />
            <line x1="27" y1="7" x2="27" y2="29" stroke="#1C1917" strokeWidth="3.5" />
            <ellipse cx="20" cy="5" rx="9" ry="6" fill="#FFFFFF" opacity="0.9" />
          </g>
        </svg>
      );

    case 'kebun-kecil-4':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="kebun4Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#kebun4Sky)" />
          <path d="M0,252 Q400,225 800,252 L800,360 L0,360 Z" fill="#22C55E" />
          {/* Meja kayu & Keranjang Panen Keluarga */}
          <rect x="255" y="232" width="290" height="16" rx="6" fill="#92400E" />
          <rect x="285" y="248" width="16" height="58" fill="#78350F" />
          <rect x="499" y="248" width="16" height="58" fill="#78350F" />
          {/* Keranjang panen warna-warni */}
          <g transform="translate(345,172)">
            <path d="M12,35 L98,35 L86,60 L24,60 Z" fill="#B45309" />
            <circle cx="34" cy="28" r="14" fill="#16A34A" />
            <circle cx="56" cy="24" r="15" fill="#22C55E" />
            <circle cx="76" cy="29" r="12" fill="#E11D48" />
            <circle cx="46" cy="32" r="10" fill="#F97316" />
          </g>
        </svg>
      );

    // =========================================================================
    // BUKU 4: PERSIAPAN TIDUR ANAK SHALIH (3 ADEGAN UNIK)
    // =========================================================================
    case 'adab-tidur-1':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="tidur1Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#F0FDFA" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#tidur1Sky)" />
          {/* Wastafel & Cermin bersih */}
          <rect x="315" y="65" width="170" height="125" rx="22" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="6" />
          <path d="M350,95 L385,130" stroke="#BAE6FD" strokeWidth="5" strokeLinecap="round" />
          <path d="M300,215 L500,215 L475,260 L325,260 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="4" />
          <rect x="382" y="260" width="36" height="90" fill="#E2E8F0" />
          {/* Keran air & tetesan wudhu */}
          <path d="M400,215 L400,192 Q400,180 385,180 L375,180" fill="none" stroke="#64748B" strokeWidth="8" strokeLinecap="round" />
          <circle cx="375" cy="196" r="5" fill="#0EA5E9" />
          <circle cx="375" cy="210" r="4" fill="#38BDF8" />
          {/* Gelas & sikat gigi */}
          <rect x="445" y="185" width="24" height="30" rx="5" fill="#34D399" />
          <line x1="452" y1="162" x2="458" y2="188" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );

    case 'adab-tidur-2':
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="tidur2Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill="url(#tidur2Sky)" />
          {/* Jendela malam */}
          <rect x="115" y="95" width="125" height="115" rx="14" fill="#1E1B4B" stroke="#818CF8" strokeWidth="4" />
          <circle cx="155" cy="135" r="3" fill="#FEF08A" />
          <circle cx="205" cy="155" r="2.5" fill="#FEF08A" />
          <path d="M192,115 A16,16 0 1,0 208,136 A12,12 0 1,1 192,115 Z" fill="#FDE047" />
          {/* Tempat tidur rapi & bantal empuk */}
          <rect x="280" y="210" width="340" height="68" rx="16" fill="#6366F1" />
          <rect x="296" y="188" width="82" height="30" rx="14" fill="#FEF3C7" />
          <path d="M378,210 L620,210 L620,268 L378,268 Z" fill="#A5B4FC" />
          <rect x="268" y="178" width="16" height="118" rx="6" fill="#78350F" />
          <rect x="612" y="220" width="16" height="76" rx="6" fill="#78350F" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 800 360" className="w-full h-full object-cover">
          <defs>
            <linearGradient id="tidur3Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height="360" fill="url(#tidur3Sky)" />
          <circle cx="400" cy="135" r="110" fill="url(#moonGlow)" />
          {/* Bulan sabit emas & bintang berkelip */}
          <path
            d="M390,82 A44,44 0 1,0 434,140 A34,34 0 1,1 390,82 Z"
            fill="#FDE047"
          />
          <g fill="#FEF9C3">
            <circle cx="215" cy="85" r="3.5" />
            <circle cx="285" cy="145" r="2.5" />
            <circle cx="520" cy="95" r="4" />
            <circle cx="595" cy="155" r="3" />
            <circle cx="155" cy="165" r="2.5" />
            <circle cx="655" cy="85" r="3" />
          </g>
          {/* Siluet perbukitan malam tenang */}
          <path d="M0,275 Q240,235 480,275 T800,260 L800,360 L0,360 Z" fill="#1E293B" />
          <path d="M0,305 Q400,280 800,305 L800,360 L0,360 Z" fill="#0F172A" />
        </svg>
      );
  }
}