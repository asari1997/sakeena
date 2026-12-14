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
  Clock,
  BookOpenCheck,
  MessageSquareHeart,
  CheckCheck,
  Compass,
  Download,
  Share,
  X,
} from 'lucide-react';

interface CachedProfile {
  familyName: string;
  fullName: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const ONBOARDING_SLIDES = [
  {
    id: 'welcome',
    pillTag: 'Family Hub',
    titleLine1: 'Selamat datang di',
    titleHighlight: 'Sakeena',
    titleLine2: 'App',
    subtitle:
      'Satu ruang tenang untuk mengatur ibadah, obrolan keluarga, keranjang belanja, dan pos anggaran rumah tangga.',
    previewType: 'cart' as const,
  },
  {
    id: 'ibadah',
    pillTag: 'Ibadah Harian',
    titleLine1: 'Jadwal Sholat &',
    titleHighlight: 'Zikir 24 Jam',
    titleLine2: 'Keluarga',
    subtitle:
      'Hitung mundur waktu sholat standar Kemenag RI, arah kiblat, dan panduan zikir pagi-petang dengan tasbih ketuk.',
    previewType: 'ibadah' as const,
  },
  {
    id: 'chat',
    pillTag: 'Realtime Sync',
    titleLine1: 'Obrolan Privat',
    titleHighlight: 'Suami, Istri',
    titleLine2: '& Anak',
    subtitle:
      'Koordinasi titipan belanja, jadwal anak, dan catatan penting keluarga secara instan dengan notifikasi langsung.',
    previewType: 'chat' as const,
  },
  {
    id: 'finance_schedule',
    pillTag: 'Offline-Ready',
    titleLine1: 'Pos Keuangan,',
    titleHighlight: 'Menu & Tugas',
    titleLine2: 'Harian',
    subtitle:
      'Pantau sisa anggaran dapur, susun menu mingguan, dan latih kebiasaan baik anak meski tanpa sinyal internet.',
    previewType: 'finance_schedule' as const,
  },
  {
    id: 'start',
    pillTag: 'Siap Digunakan',
    titleLine1: 'Mulai Bangun',
    titleHighlight: 'Ruang Keluarga',
    titleLine2: 'Anda',
    subtitle:
      'Instal aplikasi ke layar utama lalu buat ruang keluarga baru atau gabung memakai kode undangan.',
    previewType: 'brand' as const,
  },
];

export default function AppLaunchPage() {
  const router = useRouter();
  const [cachedProfile, setCachedProfile] = useState<CachedProfile | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // State PWA Install
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [isIosSafari, setIsIosSafari] = useState<boolean>(false);
  const [showInstallSheet, setShowInstallSheet] = useState<boolean>(false);
  const [isInstalling, setIsInstalling] = useState<boolean>(false);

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

    // Deteksi apakah sudah berjalan sebagai PWA terinstal
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean })
        .standalone === true;
    setIsStandalone(standalone);

    // Deteksi iOS
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIosSafari(ios && !standalone);

    // Tangkap event native install prompt (Chrome/Edge/Android)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstallSheet(false);
      router.push('/register');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [router]);

  const handleStartClick = async () => {
    // Jika sudah di dalam aplikasi PWA, langsung ke halaman register
    if (isStandalone) {
      router.push('/register');
      return;
    }

    // Jika browser menyediakan native install prompt, picu langsung
    if (deferredPrompt) {
      try {
        setIsInstalling(true);
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        setIsInstalling(false);

        if (outcome === 'accepted') {
          router.push('/register');
        } else {
          // Jika dibatalkan, tawarkan opsi pasang ulang atau tetap daftar di browser
          setShowInstallSheet(true);
        }
      } catch {
        setIsInstalling(false);
        router.push('/register');
      }
      return;
    }

    // Jika di iOS atau prompt native belum muncul, tampilkan panduan pasang ke Home Screen
    setShowInstallSheet(true);
  };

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
      className="h-[100dvh] w-full overflow-hidden bg-gradient-to-b from-[#F4F3EE] via-[#F7F6F2] to-[#ECEAE3] text-stone-800 flex flex-col justify-between lg:justify-center lg:items-center lg:p-10 select-none relative antialiased"
    >
      {/* Cahaya Latar Lembut */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-[#3B665A]/15 blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 right-10 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

      {/* Kontainer Responsif */}
      <div className="relative z-10 w-full h-full max-w-md lg:max-w-5xl lg:h-[620px] mx-auto px-5 pt-6 pb-6 lg:p-12 flex flex-col justify-between lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center lg:bg-white/80 lg:backdrop-blur-xl lg:rounded-[2.5rem] lg:border lg:border-white lg:shadow-[0_24px_60px_-15px_rgba(45,82,72,0.14)]">
        {/* KOLOM KIRI / ATAS */}
        <div className="lg:col-span-6 flex flex-col items-center justify-between lg:justify-center h-[52%] lg:h-full">
          <div className="flex items-center justify-center w-full lg:mb-8">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/95 px-4 py-2 shadow-sm shadow-stone-900/5 border border-stone-200/75">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#3B665A] text-white">
                <Home className="h-3 w-3" />
              </span>
              <span className="text-xs font-bold tracking-tight text-stone-800">
                Sakeena
              </span>
              <span className="rounded-full bg-[#EBF3EF] px-2.5 py-0.5 text-[10px] font-bold text-[#2F5249]">
                {activeSlide.pillTag}
              </span>
              {!isLastSlide && !cachedProfile && (
                <button
                  type="button"
                  onClick={() => setCurrentIndex(totalSlides - 1)}
                  className="ml-1 text-[11px] font-semibold text-stone-400 hover:text-[#3B665A] transition-colors cursor-pointer"
                >
                  Lewati
                </button>
              )}
            </div>
          </div>

          <div className="my-auto w-full flex items-center justify-center">
            <div className="p-2.5 rounded-[2.25rem] bg-white/60 border border-white shadow-[0_20px_45px_-15px_rgba(45,82,72,0.16)] transition-all duration-300">
              <div className="w-[270px] h-[235px] sm:w-[300px] sm:h-[255px] rounded-[1.75rem] bg-gradient-to-br from-[#E6F0EC] via-[#EFF5F2] to-[#DCE8E3] border border-[#3B665A]/10 p-5 flex flex-col justify-center items-center relative overflow-hidden">
                {activeSlide.previewType === 'cart' && (
                  <div className="w-full space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2F5249]">
                        Keranjang Bersama
                      </span>
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#3B665A] shrink-0" />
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
                      <span className="text-[10px] font-bold text-[#2F5249] bg-[#EBF3EF] px-2 py-0.5 rounded-lg">
                        Siap
                      </span>
                    </div>
                  </div>
                )}

                {activeSlide.previewType === 'ibadah' && (
                  <div className="w-full space-y-2.5">
                    <div className="rounded-2xl bg-gradient-to-r from-[#3B665A] to-[#568476] p-3 text-white shadow-xs">
                      <div className="flex items-center justify-between text-[10px] text-emerald-100">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>Menuju Subuh</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Compass className="h-3 w-3" />
                          <span>Kiblat 294°</span>
                        </span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-base font-bold">04:12 WIB</span>
                        <span className="text-[11px] font-medium text-emerald-100 tabular-nums">
                          -00:38:15
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2F5249]">
                          <BookOpenCheck className="h-3.5 w-3.5 text-[#3B665A]" />
                          <span>Zikir Pagi & Petang</span>
                        </span>
                        <span className="rounded-full bg-[#EBF3EF] px-2 py-0.5 text-[9px] font-semibold text-[#2F5249]">
                          3/3 Selesai
                        </span>
                      </div>
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-right text-sm text-stone-800 leading-relaxed"
                      >
                        أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ
                      </p>
                    </div>
                  </div>
                )}

                {activeSlide.previewType === 'chat' && (
                  <div className="w-full space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2F5249]">
                        <MessageSquareHeart className="h-3 w-3" />
                        <span>Obrolan Keluarga</span>
                      </span>
                      <span className="rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-semibold text-[#3B665A]">
                        #Belanja
                      </span>
                    </div>

                    <div className="flex flex-col items-start">
                      <span className="text-[9px] font-semibold text-stone-500 mb-0.5 px-1">
                        Istri
                      </span>
                      <div className="rounded-2xl rounded-bl-sm bg-white/95 px-3 py-2 shadow-xs border border-white max-w-[85%]">
                        <p className="text-[11px] text-stone-700 leading-snug">
                          Yah, sekalian titip telur 1 kg ya pas pulang nanti 🙏
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end">
                      <div className="rounded-2xl rounded-br-sm bg-[#3B665A] px-3 py-2 text-white shadow-xs max-w-[85%]">
                        <p className="text-[11px] leading-snug">
                          InsyaAllah siap Bun 👍
                        </p>
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-emerald-100">
                          <span>16.45</span>
                          <CheckCheck className="h-3 w-3" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeSlide.previewType === 'finance_schedule' && (
                  <div className="w-full space-y-2.5">
                    <div className="rounded-2xl bg-white/95 p-3 shadow-xs border border-white space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5 text-[#3B665A]" />
                          <span className="text-[11px] font-bold text-stone-700">
                            Sisa Anggaran
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-[#2F5249]">
                          Rp 3.450.000
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                        <div className="h-full w-[65%] rounded-full bg-[#3B665A]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-2xl bg-white/95 p-2.5 shadow-xs border border-white">
                        <UtensilsCrossed className="h-3.5 w-3.5 text-[#3B665A] mb-1" />
                        <p className="text-[11px] font-bold text-stone-800 truncate">
                          Sup Ayam
                        </p>
                        <p className="text-[9px] text-stone-400">Menu Siang</p>
                      </div>
                      <div className="rounded-2xl bg-white/95 p-2.5 shadow-xs border border-white">
                        <div className="flex items-center justify-between mb-1">
                          <CalendarHeart className="h-3.5 w-3.5 text-amber-600" />
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-md">
                            <Star className="h-2 w-2 fill-amber-500 text-amber-500" />
                            +10
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-stone-800 truncate">
                          Rapikan Mainan
                        </p>
                        <p className="text-[9px] text-stone-400">Tugas Anak</p>
                      </div>
                    </div>
                  </div>
                )}

                {activeSlide.previewType === 'brand' && (
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-[#EBF3EF] border border-[#3B665A]/15 p-0.5 overflow-hidden shrink-0">
                      <img
                        src="/icons/icon-192x192.png"
                        alt="Logo Sakeena"
                        className="h-full w-full object-contain scale-110"
                      />
                    </div>
                    <span className="mt-3 text-xs font-bold text-stone-800">
                      Sakeena SuperApp
                    </span>
                    <span className="text-[10px] text-[#3B665A] font-medium mt-0.5">
                      {isStandalone
                        ? 'Terinstal di Perangkat'
                        : 'Ibadah • Obrolan • Keuangan • Dapur'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN / BAWAH */}
        <div className="lg:col-span-6 flex flex-col justify-between lg:justify-center h-[48%] lg:h-full">
          <div className="text-center lg:text-left my-auto px-2 lg:px-0">
            <h1 className="text-[25px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-stone-800 leading-[1.18]">
              {activeSlide.titleLine1}{' '}
              <span className="block sm:inline text-[#3B665A]">
                {activeSlide.titleHighlight}
              </span>{' '}
              <span>{activeSlide.titleLine2}</span>
            </h1>

            <p className="mt-2.5 text-xs sm:text-sm text-stone-500 leading-relaxed max-w-sm mx-auto lg:mx-0">
              {activeSlide.subtitle}
            </p>

            <div className="mt-4 flex items-center justify-center lg:justify-start gap-1.5">
              {ONBOARDING_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    currentIndex === idx
                      ? 'w-6 bg-[#3B665A]'
                      : 'w-1.5 bg-stone-300 hover:bg-stone-400'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 lg:mt-8 rounded-[2rem] bg-white p-4 shadow-[0_12px_35px_-10px_rgba(0,0,0,0.07)] border border-stone-200/75">
            {cachedProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => router.push('/beranda')}
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-[#3B665A] via-[#487568] to-[#5B8A7C] p-2 text-white shadow-md shadow-[#3B665A]/20 hover:brightness-105 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Sparkles className="h-4 w-4 text-emerald-100" />
                  </span>
                  <span className="text-sm font-bold tracking-tight">
                    Buka {cachedProfile.familyName}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2F5249] shadow-xs">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-stone-400">
                  <span>Masuk sebagai {cachedProfile.fullName}</span>
                </div>
              </>
            ) : isLastSlide ? (
              <>
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={handleStartClick}
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-[#3B665A] via-[#487568] to-[#5B8A7C] p-2 text-white shadow-md shadow-[#3B665A]/20 hover:brightness-105 transition-all active:scale-[0.99] disabled:opacity-70 cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Download className="h-4 w-4 text-emerald-100" />
                  </span>
                  <span className="flex items-center gap-2 text-sm font-bold tracking-tight">
                    <span>
                      {isInstalling
                        ? 'Menyiapkan Aplikasi...'
                        : isStandalone
                        ? 'Mulai Sekarang'
                        : 'Instal & Mulai'}
                    </span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                      Gratis
                    </span>
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2F5249] shadow-xs">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                  <span className="text-stone-400">
                    Sudah punya kode keluarga?
                  </span>
                  <Link
                    href="/login"
                    className="rounded-full bg-[#EBF3EF] px-3 py-1 font-bold text-[#2F5249] hover:bg-[#dcebe4] transition-colors"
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
                  className="w-full flex items-center justify-between rounded-full bg-gradient-to-r from-[#3B665A] via-[#487568] to-[#5B8A7C] p-2 text-white shadow-md shadow-[#3B665A]/20 hover:brightness-105 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                    <Sparkles className="h-4 w-4 text-emerald-100" />
                  </span>
                  <span className="text-sm font-bold tracking-tight">
                    Lanjut
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2F5249] shadow-xs">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs">
                  <span className="text-stone-400">Sudah punya akun?</span>
                  <Link
                    href="/login"
                    className="rounded-full bg-[#EBF3EF] px-3 py-1 font-bold text-[#2F5249] hover:bg-[#dcebe4] transition-colors"
                  >
                    Masuk
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modal / Sheet Panduan Instalasi (iOS atau jika prompt native belum muncul) */}
      {showInstallSheet && (
        <div
          onClick={() => setShowInstallSheet(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/50 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl border border-stone-200/80 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#2F5249]">
                  <Download className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-stone-800">
                    Pasang Sakeena App
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Daftar & gunakan langsung dari layar utama HP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallSheet(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIosSafari ? (
              <div className="rounded-2xl bg-[#F8F7F4] p-3.5 text-xs text-stone-700 space-y-1.5">
                <p className="font-semibold text-stone-800 flex items-center gap-1.5">
                  <Share className="h-3.5 w-3.5 text-[#3B665A]" />
                  <span>Langkah di iPhone / iPad (Safari):</span>
                </p>
                <p>1. Ketuk tombol <b>Share</b> di bilah bawah Safari.</p>
                <p>
                  2. Pilih <b>Add to Home Screen</b> (Tambah ke Layar Utama).
                </p>
                <p>
                  3. Buka ikon <b>Sakeena</b> dari layar utama lalu daftar akun.
                </p>
              </div>
            ) : (
              <p className="text-xs text-stone-600 leading-relaxed">
                Pasang aplikasi ke layar utama agar pengalaman registrasi,
                notifikasi, dan akses offline berjalan mulus. Jika tombol
                instal tidak muncul, pilih menu browser (⋮) lalu{' '}
                <b>Install app / Add to Home screen</b>.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => router.push('/register')}
                className="w-full rounded-2xl bg-[#2F574D] hover:bg-[#23423A] py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Lanjut Daftar Sekarang
              </button>
              <button
                type="button"
                onClick={() => setShowInstallSheet(false)}
                className="w-full rounded-2xl bg-stone-100 hover:bg-stone-200/70 py-2 text-xs font-semibold text-stone-600 transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}