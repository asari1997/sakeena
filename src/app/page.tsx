'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  ShoppingCart,
  Wallet,
  UtensilsCrossed,
  CalendarHeart,
  WifiOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Circle,
  ExternalLink,
} from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();
  const [hasCachedSession, setHasCachedSession] = useState(false);

  // State interaktif untuk simulasi Keranjang Keluarga di Landing Page
  const [demoItems, setDemoItems] = useState([
    { id: 1, name: 'Minyak Goreng 2L', by: 'Bunda', pocket: 'Dapur', checked: true },
    { id: 2, name: 'Popok Perekat L30', by: 'Ayah', pocket: 'Anak', checked: false },
    { id: 3, name: 'Buku Gambar & Krayon', by: 'Kakak', pocket: 'Anak', checked: false },
  ]);

  useEffect(() => {
    const cachedProfile = localStorage.getItem('sakeena_member_profile');
    if (cachedProfile) {
      setHasCachedSession(true);
    }
  }, []);

  const toggleDemoItem = (id: number) => {
    setDemoItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-800 flex flex-col selection:bg-teal-100 selection:text-teal-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/85 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-stone-900">
              Sakeena
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {hasCachedSession ? (
              <button
                onClick={() => router.push('/beranda')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 transition-all cursor-pointer"
              >
                <span>Buka Ruang Keluarga</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-200/70 transition-colors"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 transition-colors"
                >
                  Mulai Gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section Split (Kiri Copywriting, Kanan Interactive App Preview) */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 md:pt-16 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Kolom Kiri */}
            <div className="lg:col-span-7 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-200 px-3.5 py-1.5 text-xs font-semibold text-teal-800 mb-5">
                <WifiOff className="h-3.5 w-3.5" />
                <span>Offline-First PWA • Sinkron Real-Time Suami, Istri & Anak</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900 leading-[1.15]">
                Satu Ruang Tenang untuk Mengelola{' '}
                <span className="text-teal-700">Urusan Rumah & Keluarga</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-stone-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Catat pos keuangan bersama, susun menu masakan harian, pantau
                kegiatan anak, hingga kumpulkan daftar kebutuhan rumah yang
                siap di-checkout kapan saja.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                <Link
                  href={hasCachedSession ? '/beranda' : '/register'}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-700 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-teal-900/15 hover:bg-teal-800 transition-all active:scale-[0.98]"
                >
                  <span>
                    {hasCachedSession
                      ? 'Lanjut ke Dashboard'
                      : 'Buat Ruang Keluarga'}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                {!hasCachedSession && (
                  <Link
                    href="/login"
                    className="w-full sm:w-auto inline-flex items-center justify-center rounded-2xl bg-white border border-stone-200 px-6 py-3.5 text-base font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    Gabung Pakai Kode
                  </Link>
                )}
              </div>
            </div>

            {/* Kolom Kanan: Interactive Live Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-white p-5 sm:p-6 border border-stone-200/90 shadow-xl shadow-stone-900/5">
                <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                      Coba Klik • Simulasi Live
                    </span>
                    <h3 className="text-base font-bold text-stone-900">
                      Keranjang Keluarga Sakinah
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Tersinkron
                  </span>
                </div>

                {/* Daftar Item Interaktif */}
                <div className="mt-4 space-y-2.5">
                  {demoItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleDemoItem(item.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        item.checked
                          ? 'bg-stone-50 border-stone-200/80 opacity-75'
                          : 'bg-white border-stone-200 hover:border-teal-400 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {item.checked ? (
                          <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0" />
                        ) : (
                          <Circle className="h-5 w-5 text-stone-300 shrink-0" />
                        )}
                        <div>
                          <p
                            className={`text-sm font-semibold ${
                              item.checked
                                ? 'line-through text-stone-400'
                                : 'text-stone-800'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Titipan <span className="font-medium">{item.by}</span> • Pos {item.pocket}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                        Beli <ExternalLink className="h-3 w-3" />
                      </span>
                    </button>
                  ))}
                </div>

                {/* Ringkasan Pos Anggaran Mini */}
                <div className="mt-5 pt-4 border-t border-stone-100 flex items-center justify-between text-xs">
                  <span className="text-stone-500">Sisa Anggaran Dapur Bulan Ini</span>
                  <span className="font-bold text-stone-900 bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg border border-amber-200/70">
                    Rp 1.450.000
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Pilar Fitur Utama */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 mb-4">
                <ShoppingCart className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">
                Keranjang Keluarga
              </h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                Istri, suami, dan anak bisa menitip daftar kebutuhan. Satu klik
                langsung diarahkan belanja ke marketplace favorit.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 mb-4">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">
                Pos Keuangan Bersama
              </h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                Pantau pengeluaran dapur, kebutuhan anak, dan tagihan rutin
                secara transparan dan real-time.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">
                Menu & Stok Dapur
              </h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                Rencanakan masakan harian tanpa bingung, dan otomatis catat
                bahan yang mulai habis di dapur.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 mb-4">
                <CalendarHeart className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-stone-900 text-base">
                Jadwal & Tugas Anak
              </h3>
              <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                Sinkronkan jadwal keluarga serta latih kebiasaan baik anak
                dengan sistem poin yang menyenangkan.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200/70 bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>Data keluarga terenkripsi & tersimpan lokal di perangkat.</span>
          </div>
          <span>© {new Date().getFullYear()} Sakeena App</span>
        </div>
      </footer>
    </div>
  );
}