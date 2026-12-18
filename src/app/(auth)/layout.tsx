import Link from 'next/link';
import { CheckCircle, ShieldCheck, WifiSlash } from '@phosphor-icons/react/dist/ssr';

function BrandMark({
  sizeClass = 'h-11 w-11',
  frameClass = 'bg-[#3B665A] border-emerald-200/20',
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
    <div className="min-h-[100dvh] bg-[#F6F5F1] text-stone-800 flex flex-col lg:grid lg:grid-cols-12 antialiased">
      {/* Panel Kiri: Brand Showcase (Desktop >= 1024px) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#2F5249] text-white p-12 flex-col justify-between">
        <div>
          <Link href="/" className="inline-flex items-center gap-3 group">
            <BrandMark
              sizeClass="h-11 w-11"
              frameClass="bg-[#23423A] border-white/15 group-hover:bg-[#1D3730]"
            />
            <span className="text-xl font-bold tracking-tight text-white">
              Sakeena
            </span>
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-emerald-100">
            <WifiSlash size={14} weight="duotone" />
            <span>Offline-First & Realtime Sync</span>
          </div>

          <h2 className="text-3xl xl:text-4xl font-bold leading-[1.18] tracking-tight">
            Satu ruang tenang untuk ritme rumah tangga.
          </h2>

          <ul className="space-y-3 pt-1 text-sm text-emerald-50/90">
            <li className="flex items-center gap-3">
              <CheckCircle size={18} weight="fill" className="text-emerald-300 shrink-0" />
              <span>Kolaborasi privat suami, istri, dan anak</span>
            </li>
            <li className="flex items-center gap-3">
              <CheckCircle size={18} weight="fill" className="text-emerald-300 shrink-0" />
              <span>Tetap berjalan mulus tanpa sinyal internet</span>
            </li>
            <li className="flex items-center gap-3">
              <CheckCircle size={18} weight="fill" className="text-emerald-300 shrink-0" />
              <span>Ibadah, keuangan, menu, dan belanja terintegrasi</span>
            </li>
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-200/70">
          <ShieldCheck size={16} weight="duotone" />
          <span>Data keluarga tersimpan privat dan terenkripsi</span>
        </div>
      </aside>

      {/* Panel Kanan: Area Form */}
      <main className="flex-1 lg:col-span-7 xl:col-span-6 flex flex-col justify-center items-center px-5 py-8 sm:py-10 sm:px-8">
        {/* Header Logo Khusus Mobile & Tablet */}
        <div className="lg:hidden mb-6 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark
              sizeClass="h-10 w-10"
              frameClass="bg-[#3B665A] border-[#2F5249]/15"
            />
            <span className="text-lg font-bold tracking-tight text-stone-900">
              Sakeena
            </span>
          </Link>
        </div>

        <div className="w-full max-w-[420px] bg-white rounded-[2rem] p-6 sm:p-8 border border-stone-200/70 shadow-xs">
          {children}
        </div>
      </main>
    </div>
  );
}