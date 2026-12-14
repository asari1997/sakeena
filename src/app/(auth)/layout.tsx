import Link from 'next/link';
import { CheckCircle2, ShieldCheck, WifiOff } from 'lucide-react';

function BrandMark({
  sizeClass = 'h-11 w-11',
  frameClass = 'bg-[#2F574D] border-emerald-300/25 shadow-sm',
}: {
  sizeClass?: string;
  frameClass?: string;
}) {
  const maskStyle: React.CSSProperties = {
    WebkitMaskImage: "url('/icons/icon-192x192.png')",
    maskImage: "url('/icons/icon-192x192.png')",
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
  };

  return (
    <div
      className={`flex items-center justify-center rounded-2xl border p-2 overflow-hidden shrink-0 transition-transform ${sizeClass} ${frameClass}`}
    >
      <div
        aria-label="Logo Sakeena"
        role="img"
        style={maskStyle}
        className="h-full w-full bg-white scale-110"
      />
    </div>
  );
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-800 flex flex-col lg:grid lg:grid-cols-12">
      {/* Panel Kiri: Brand & Visual Showcase (Hanya tampil di Desktop >= 1024px) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-teal-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        {/* Dekorasi Cahaya Halus */}
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-teal-700/40 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-emerald-600/30 blur-3xl pointer-events-none" />

        {/* Logo */}
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <BrandMark
              sizeClass="h-12 w-12"
              frameClass="bg-[#234E42] border-emerald-200/30 shadow-md group-hover:bg-[#1E4339]"
            />
            <span className="text-2xl font-bold tracking-tight text-white">
              Sakeena
            </span>
          </Link>
        </div>

        {/* Highlight Fitur & Mockup Kartu */}
        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-medium text-teal-100">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Arsitektur Offline-First & Real-Time Sync</span>
          </div>

          <h2 className="text-3xl xl:text-4xl font-bold leading-tight tracking-tight">
            Kelola ritme rumah tangga dalam satu ruang yang tenang.
          </h2>

          <p className="text-sm text-teal-100/80 leading-relaxed">
            Dari pembagian pos anggaran bulanan, perencanaan menu dapur,
            jadwal anak, hingga daftar kebutuhan belanja yang terhubung
            langsung ke keranjang keluarga.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 text-sm text-teal-50">
              <CheckCircle2 className="h-4 w-4 text-teal-300 shrink-0" />
              <span>Satu ruang kolaborasi untuk Orang Tua & Anak</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-teal-50">
              <CheckCircle2 className="h-4 w-4 text-teal-300 shrink-0" />
              <span>Tetap bisa mencatat pengeluaran & belanja tanpa sinyal</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-teal-50">
              <CheckCircle2 className="h-4 w-4 text-teal-300 shrink-0" />
              <span>Checklist kebutuhan otomatis siap checkout ke marketplace</span>
            </div>
          </div>
        </div>

        {/* Footer Panel Kiri */}
        <div className="relative z-10 flex items-center gap-2 text-xs text-teal-200/70">
          <ShieldCheck className="h-4 w-4" />
          <span>Privasi & data keluarga terlindungi dengan enkripsi</span>
        </div>
      </div>

      {/* Panel Kanan: Area Form Terpusat & Rapi */}
      <div className="flex-1 lg:col-span-7 xl:col-span-6 flex flex-col justify-center items-center px-4 py-8 sm:py-10 sm:px-8">
        {/* Header Logo Khusus Mobile & Tablet */}
        <div className="lg:hidden mb-5 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark
              sizeClass="h-11 w-11"
              frameClass="bg-[#2F574D] border-[#23423A]/20 shadow-sm"
            />
            <span className="text-xl font-bold tracking-tight text-stone-900">
              Sakeena
            </span>
          </Link>
        </div>

        {/* Kontainer Kartu Form Maksimal 440px agar proporsional */}
        <div className="w-full max-w-[440px] bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-900/5 border border-stone-200/80">
          {children}
        </div>
      </div>
    </div>
  );
}