'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  ShoppingCart,
  Wallet,
  CalendarHeart,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  UtensilsCrossed,
  Star,
  Home,
} from 'lucide-react';

interface CachedProfile {
  familyName: string;
  fullName: string;
}

const ONBOARDING_SLIDES = [
  {
    id: 'welcome',
    pillTag: 'Family Hub',
    titleLine1: 'Selamat datang di',
    titleHighlight: 'Sakeena',
    titleLine2: 'App',
    subtitle:
      'Satu ruang tenang untuk mengatur keranjang belanja, pos anggaran, dan ritme keluarga Anda.',
    previewType: 'cart' as const,
  },
  {
    id: 'finance',
    pillTag: 'Real-Time Sync',
    titleLine1: 'Kelola Pos',
    titleHighlight: 'Keuangan',
    titleLine2: 'Keluarga',
    subtitle:
      'Pantau sisa anggaran dapur, anak, dan tagihan rutin secara transparan meski tanpa sinyal internet.',
    previewType: 'finance' as const,
  },
  {
    id: 'schedule',
    pillTag: 'Terintegrasi',
    titleLine1: 'Menu Dapur &',
    titleHighlight: 'Tugas Anak',
    titleLine2: 'Harian',
    subtitle:
      'Susun jadwal masakan mingguan serta latih kebiasaan baik anak dengan sistem poin.',
    previewType: 'schedule' as const,
  },
  {
    id: 'start',
    pillTag: 'Siap Digunakan',
    titleLine1: 'Mulai Bangun',
    titleHighlight: 'Ruang Keluarga',
    titleLine2: 'Anda',
    subtitle:
      'Buat ruang keluarga baru dalam 30 detik atau gabung memakai kode undangan dari pasangan.',
    previewType: 'brand' as const,
  },
];

export default function AppLaunchPage() {
  const router = useRouter();
  const [cachedProfile, setCachedProfile] = useState<CachedProfile | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) {
      try {
        setCachedProfile(JSON.parse(raw));
      } catch {
        localStorage.removeItem('sakeena_member_profile');
      }
    }
  }, []);

  const totalSlides = ONBOARDING_SLIDES.length;
  const isLastSlide = currentIndex === totalSlides - 1;
  const activeSlide = ONBOARDING_SLIDES[currentIndex];

  const handleNext = () => {
    if (currentIndex < totalSlides - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchEndX.current = null;
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const onTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > 45) handleNext();
    else if (distance < -45) handlePrev();
  };

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="h-[100dvh] w-full overflow-hidden bg-gradient-to-b from-[#F2F7F6] via-[#F7F9F8] to-[#EEF4F2] text-stone-800 flex flex-col justify-between lg:justify-center lg:items-center lg:p-10 select-none relative"
    >
      {/* Cahaya Latar Lembut */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 right-10 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl pointer-events-none" />

      {/* Kontainer Responsif: Single Canvas di Mobile, Clean Two-Column Showcase di Desktop PC */}
      <div className="relative z-10 w-full h-full max-w-md lg:max-w-5xl lg:h-[620px] mx-auto px-5 pt-6 pb-6 lg:p-12 flex flex-col justify-between lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center lg:bg-white/75 lg:backdrop-blur-xl lg:rounded-[2.5rem] lg:border lg:border-white lg:shadow-[0_24px_60px_-15px_rgba(15,118,110,0.12)]">
        
        {/* KOLOM KIRI / ATAS: Top Pill + Center Framed App Visual */}
        <div className="lg:col-span-6 flex flex-col items-center justify-between lg:justify-center h-[52%] lg:h-full">
          {/* Top Floating Pill Badge (Seperti Referensi) */}
          <div className="flex items-center justify-center w-full lg:mb-8">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/95 px-4 py-2 shadow-sm shadow-teal-950/5 border border-stone-200/70">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-white">
                <Home className="h-3 w-3" />
              </span>
              <span className="text-xs font-bold tracking-tight text-stone-800">
                Sakeena
              </span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                {activeSlide.pillTag}
              </span>
              {!isLastSlide && !cachedProfile && (
                <button
                  type="button"
                  onClick={() => setCurrentIndex(totalSlides - 1)}
                  className="ml-1 text-[11px] font-semibold text-stone-400 hover:text-teal-700 transition-colors cursor-pointer"
                >
                  Lewati
                </button>
              )}
            </div>
          </div>

          {/* Center Framed Card (Double Soft Border Seperti Referensi) */}
          <div className="my-auto w-full flex items-center justify-center">
            <div className="p-2.5 rounded-[2.25rem] bg-white/55 border border-white shadow-[0_20px_45px_-15px_rgba(15,118,110,0.14)] transition-all duration-300">
              <div className="w-[260px] h-[230px] sm:w-[290px] sm:h-[250px] rounded-[1.75rem] bg-gradient-to-br from-[#E4F1EE] via-[#EDF6F4] to-[#DCECE8] border border-teal-900/5 p-5 flex flex-col justify-center items-center relative overflow-hidden">
                
                {/* Visual 1: Keranjang Keluarga */}
                {activeSlide.previewType === 'cart' && (
                  <div className="w-full space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
                        Keranjang Bersama
                      </span>
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-stone-800">
                            Minyak Goreng 2L
                          </p>
                          <p className="text-[10px] text-stone-400">Pos Dapur</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg">
                        Shopee
                      </span>
                    </div>
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <ShoppingCart className="h-4 w-4 text-amber-600 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-stone-800">
                            Popok & Susu Anak
                          </p>
                          <p className="text-[10px] text-stone-400">Pos Anak</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-lg">
                        Siap
                      </span>
                    </div>
                  </div>
                )}

                {/* Visual 2: Pos Keuangan */}
                {activeSlide.previewType === 'finance' && (
                  <div className="w-full rounded-2xl bg-white/95 p-4 shadow-xs border border-white space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Wallet className="h-4 w-4 text-teal-700" />
                        <span className="text-[11px] font-bold text-stone-700">
                          Sisa Anggaran
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-teal-800">
                        Rp 3.450.000
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-stone-500 mb-1">
                          <span>Pos Dapur</span>
                          <span>65%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div className="h-full w-[65%] rounded-full bg-teal-600" />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-stone-500 mb-1">
                          <span>Pos Anak</span>
                          <span>40%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div className="h-full w-[40%] rounded-full bg-amber-500" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Visual 3: Menu & Poin Anak */}
                {activeSlide.previewType === 'schedule' && (
                  <div className="w-full space-y-2.5">
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 shrink-0">
                        <UtensilsCrossed className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-stone-800">
                          Sup Ayam & Sayur
                        </p>
                        <p className="text-[10px] text-stone-400">
                          Menu Makan Siang
                        </p>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
                          <CalendarHeart className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-stone-800">
                            Rapikan Mainan
                          </p>
                          <p className="text-[10px] text-stone-400">Tugas Anak</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg">
                        <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                        +10
                      </span>
                    </div>
                  </div>
                )}

                {/* Visual 4: Brand Emblem */}
                {activeSlide.previewType === 'brand' && (
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-700 to-emerald-800 text-white shadow-lg shadow-teal-900/25">
                      <Sparkles className="h-10 w-10" />
                    </div>
                    <span className="mt-3 text-xs font-bold text-teal-900">
                      Sakeena Family
                    </span>
                    <span className="text-[10px] text-teal-700/80">
                      Sinkron • Ringan • Offline-Ready
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN / BAWAH: Tipografi Bersih + Floating Pill Action Card */}
        <div className="lg:col-span-6 flex flex-col justify-between lg:justify-center h-[48%] lg:h-full">
          {/* Blok Tipografi Terpusat (Mobile) / Rata Kiri (Desktop) */}
          <div className="text-center lg:text-left my-auto px-2 lg:px-0">
            <h1 className="text-[26px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-stone-900 leading-[1.18]">
              {activeSlide.titleLine1}{' '}
              <span className="block sm:inline text-teal-700">
                {activeSlide.titleHighlight}
              </span>{' '}
              <span>{activeSlide.titleLine2}</span>
            </h1>

            <p className="mt-2.5 text-xs sm:text-sm text-stone-500 leading-relaxed max-w-sm mx-auto lg:mx-0">
              {activeSlide.subtitle}
            </p>

            {/* Indikator Slide Dots Minimalis */}
            <div className="mt-4 flex items-center justify-center lg:justify-start gap-1.5">
              {ONBOARDING_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    currentIndex === idx
                      ? 'w-6 bg-teal-700'
                      : 'w-1.5 bg-stone-300 hover:bg-stone-400'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Floating Bottom Action Card (Persis Seperti Referensi UI) */}
          <div className="mt-4 lg:mt-8 rounded-[2rem] bg-white p-4 shadow-[0_12px_35px_-10px_rgba(0,0,0,0.08)] border border-stone-200/70">
            {cachedProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => router.push('/beranda')}
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 p-2 text-white shadow-md shadow-teal-900/20 hover:brightness-105 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Sparkles className="h-4 w-4 text-teal-100" />
                  </span>
                  <span className="text-sm font-bold tracking-tight">
                    Buka {cachedProfile.familyName}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-teal-800 shadow-xs">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-stone-400">
                  <span>Masuk sebagai {cachedProfile.fullName}</span>
                </div>
              </>
            ) : isLastSlide ? (
              <>
                <Link
                  href="/register"
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 p-2 text-white shadow-md shadow-teal-900/20 hover:brightness-105 transition-all active:scale-[0.99]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Sparkles className="h-4 w-4 text-teal-100" />
                  </span>
                  <span className="flex items-center gap-2 text-sm font-bold tracking-tight">
                    <span>Mulai Sekarang</span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                      Gratis
                    </span>
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-teal-800 shadow-xs">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                  <span className="text-stone-400">Sudah punya kode keluarga?</span>
                  <Link
                    href="/login"
                    className="rounded-full bg-teal-50 px-3 py-1 font-bold text-teal-700 hover:bg-teal-100 transition-colors"
                  >
                    Masuk
                  </Link>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 p-2 text-white shadow-md shadow-teal-900/20 hover:brightness-105 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Sparkles className="h-4 w-4 text-teal-100" />
                  </span>
                  <span className="text-sm font-bold tracking-tight">
                    Lanjut
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-teal-800 shadow-xs">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                  <span className="text-stone-400">Sudah punya akun?</span>
                  <Link
                    href="/login"
                    className="rounded-full bg-teal-50 px-3 py-1 font-bold text-teal-700 hover:bg-teal-100 transition-colors"
                  >
                    Masuk
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}