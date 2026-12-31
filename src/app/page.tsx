'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingCart,
  Wallet,
  CalendarHeart,
  ArrowRight,
  CaretRight,
  CheckCircle,
  ForkKnife,
  Star,
  Clock,
  BookOpenText,
  ChatCircleText,
  Checks,
  Compass,
  DownloadSimple,
  Export,
  X,
  ShieldCheck,
  WifiSlash,
  UsersThree,
} from '@phosphor-icons/react';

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
    titleLine1: 'Satu ruang untuk',
    titleHighlight: 'Sakeena',
    titleLine2: 'Keluarga',
    subtitle: 'Ibadah, obrolan privat, belanja, dan anggaran rumah tangga dalam satu tempat.',
    previewType: 'cart' as const,
  },
  {
    id: 'ibadah',
    pillTag: 'Ibadah',
    titleLine1: 'Jadwal Sholat &',
    titleHighlight: 'Zikir Harian',
    titleLine2: '',
    subtitle: 'Waktu sholat standar Kemenag RI, arah kiblat, dan zikir pagi-petang.',
    previewType: 'ibadah' as const,
  },
  {
    id: 'chat',
    pillTag: 'Obrolan',
    titleLine1: 'Obrolan Privat',
    titleHighlight: 'Keluarga',
    titleLine2: '',
    subtitle: 'Koordinasi titipan belanja dan agenda harian tanpa gangguan grup luar.',
    previewType: 'chat' as const,
  },
  {
    id: 'finance_schedule',
    pillTag: 'Keuangan & Dapur',
    titleLine1: 'Anggaran, Menu',
    titleHighlight: '& Tugas Anak',
    titleLine2: '',
    subtitle: 'Pantau sisa pos dapur, rencana masak mingguan, dan rutinitas baik anak.',
    previewType: 'finance_schedule' as const,
  },
  {
    id: 'start',
    pillTag: 'Siap',
    titleLine1: 'Mulai bangun',
    titleHighlight: 'ruang keluarga',
    titleLine2: 'Anda',
    subtitle: 'Pasang ke layar utama lalu buat ruang baru atau masuk dengan kode undangan.',
    previewType: 'brand' as const,
  },
];

const DESKTOP_FEATURES = [
  {
    icon: BookOpenText,
    color: 'bg-emerald-50 text-emerald-700',
    title: 'Ibadah & Zikir',
    desc: 'Jadwal sholat Kemenag RI, arah kiblat, dan bacaan zikir pagi-petang dengan mushaf Utsmani.',
  },
  {
    icon: ChatCircleText,
    color: 'bg-sky-50 text-sky-700',
    title: 'Obrolan Privat',
    desc: 'Diskusi khusus suami, istri, dan anak untuk titipan belanja maupun catatan rumah tangga.',
  },
  {
    icon: Wallet,
    color: 'bg-amber-50 text-amber-700',
    title: 'Keuangan Rumah Tangga',
    desc: 'Catat arus kas dan pantau sisa anggaran bulanan yang tersinkron antar anggota.',
  },
  {
    icon: ForkKnife,
    color: 'bg-orange-50 text-orange-700',
    title: 'Menu & Belanja',
    desc: 'Susun jadwal masak mingguan dan masukkan bahan yang habis ke keranjang bersama.',
  },
  {
    icon: CalendarHeart,
    color: 'bg-rose-50 text-rose-700',
    title: 'Tumbuh Kembang Anak',
    desc: 'Pantau kebiasaan baik dengan poin bintang, riwayat imunisasi, dan milestone anak.',
  },
  {
    icon: WifiSlash,
    color: 'bg-stone-100 text-stone-700',
    title: 'Offline-Ready',
    desc: 'Dapat dipasang sebagai PWA di Android, iOS, dan PC. Tetap berjalan meski tanpa sinyal.',
  },
];

export default function AppLaunchPage() {
  const router = useRouter();
  const [cachedProfile, setCachedProfile] = useState<CachedProfile | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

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

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean })
        .standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIosSafari(ios && !standalone);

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
    if (isStandalone) {
      router.push('/register');
      return;
    }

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
          setShowInstallSheet(true);
        }
      } catch {
        setIsInstalling(false);
        router.push('/register');
      }
      return;
    }

    setShowInstallSheet(true);
  };

  const totalSlides = ONBOARDING_SLIDES.length;
  const isLastSlide = currentIndex === totalSlides - 1;
  const activeSlide = ONBOARDING_SLIDES[currentIndex];

  const handleNext = () => {
    if (currentIndex < totalSlides - 1) setCurrentIndex((prev) => prev + 1);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((prev) => prev - 1);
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
    <div className="min-h-[100dvh] w-full bg-[#F6F5F1] text-stone-800 relative antialiased">
      {/* ===================================================================== */}
      {/* TAMPILAN MOBILE (< lg)                                                */}
      {/* ===================================================================== */}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        className="lg:hidden h-[100dvh] w-full overflow-hidden flex flex-col justify-between px-5 pt-6 pb-6 max-w-md mx-auto relative z-10 select-none"
      >
        <div className="flex flex-col items-center justify-between h-[54%]">
          <header className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-stone-200/80 p-1 overflow-hidden">
                <img
                  src="/icons/icon-192x192.png"
                  alt="Logo Sakeena"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-sm font-bold tracking-tight text-stone-900">
                Sakeena
              </span>
            </div>

            {!isLastSlide && !cachedProfile && (
              <button
                type="button"
                onClick={() => setCurrentIndex(totalSlides - 1)}
                className="text-xs font-semibold text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
              >
                Lewati
              </button>
            )}
          </header>

          <div className="my-auto w-full flex items-center justify-center">
            <div className="w-[285px] h-[240px] sm:w-[310px] sm:h-[255px] rounded-[2rem] bg-white border border-stone-200/70 shadow-xs p-5 flex flex-col justify-center items-center relative overflow-hidden">
              {activeSlide.previewType === 'cart' && (
                <div className="w-full space-y-2.5">
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[11px] font-semibold text-stone-500">
                      Keranjang Bersama
                    </span>
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  <div className="rounded-2xl bg-[#F6F5F1] p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle size={20} weight="fill" className="text-[#3B665A] shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-stone-800">Minyak Goreng 2L</p>
                        <p className="text-[10px] text-stone-400">Pos Dapur</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-lg">
                      Shopee
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#F6F5F1] p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <ShoppingCart size={20} weight="duotone" className="text-amber-600 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-stone-800">Popok & Susu Anak</p>
                        <p className="text-[10px] text-stone-400">Pos Anak</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-[#2F5249] bg-[#EBF3EF] px-2 py-0.5 rounded-lg">
                      Siap
                    </span>
                  </div>
                </div>
              )}

              {activeSlide.previewType === 'ibadah' && (
                <div className="w-full space-y-2.5">
                  <div className="rounded-2xl bg-[#3B665A] p-3.5 text-white">
                    <div className="flex items-center justify-between text-[10px] text-emerald-100">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} weight="bold" />
                        <span>Menuju Subuh</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Compass size={12} weight="bold" />
                        <span>294°</span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-lg font-bold">04:12 WIB</span>
                      <span className="text-[11px] text-emerald-100 tabular-nums">
                        -00:38:15
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F6F5F1] p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-700">
                        <BookOpenText size={16} weight="duotone" className="text-[#3B665A]" />
                        <span>Zikir Pagi</span>
                      </span>
                      <span className="text-[10px] font-semibold text-[#2F5249]">
                        3/3
                      </span>
                    </div>
                    <p dir="rtl" lang="ar" className="font-arabic text-right text-sm text-stone-800 leading-relaxed">
                      أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ
                    </p>
                  </div>
                </div>
              )}

              {activeSlide.previewType === 'chat' && (
                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[11px] font-semibold text-stone-500">
                      Obrolan Keluarga
                    </span>
                    <span className="text-[10px] font-semibold text-[#3B665A]">
                      #Belanja
                    </span>
                  </div>
                  <div className="flex flex-col items-start">
                    <div className="rounded-2xl rounded-bl-sm bg-[#F6F5F1] px-3.5 py-2.5 max-w-[85%]">
                      <p className="text-xs text-stone-700 leading-snug">
                        Yah, sekalian titip telur 1 kg ya nanti.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <div className="rounded-2xl rounded-br-sm bg-[#3B665A] px-3.5 py-2.5 text-white max-w-[85%]">
                      <p className="text-xs leading-snug">Siap Bun, insyaAllah.</p>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-emerald-100">
                        <span>16.45</span>
                        <Checks size={12} weight="bold" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSlide.previewType === 'finance_schedule' && (
                <div className="w-full space-y-2.5">
                  <div className="rounded-2xl bg-[#F6F5F1] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Wallet size={18} weight="duotone" className="text-[#3B665A]" />
                        <span className="text-xs font-semibold text-stone-700">Sisa Anggaran</span>
                      </div>
                      <span className="text-xs font-bold text-[#2F5249]">Rp 3.450.000</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                      <div className="h-full w-[65%] rounded-full bg-[#3B665A]" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-[#F6F5F1] p-3">
                      <ForkKnife size={18} weight="duotone" className="text-orange-600 mb-1.5" />
                      <p className="text-xs font-bold text-stone-800 truncate">Sup Ayam</p>
                      <p className="text-[10px] text-stone-400">Menu Siang</p>
                    </div>
                    <div className="rounded-2xl bg-[#F6F5F1] p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <CalendarHeart size={18} weight="duotone" className="text-rose-600" />
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                          <Star size={10} weight="fill" className="text-amber-500" />
                          +10
                        </span>
                      </div>
                      <p className="text-xs font-bold text-stone-800 truncate">Rapikan Mainan</p>
                      <p className="text-[10px] text-stone-400">Tugas Anak</p>
                    </div>
                  </div>
                </div>
              )}

              {activeSlide.previewType === 'brand' && (
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#EBF3EF] p-2 overflow-hidden">
                    <img
                      src="/icons/icon-192x192.png"
                      alt="Logo Sakeena"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="mt-3 text-sm font-bold text-stone-900">Sakeena</span>
                  <span className="text-[11px] text-stone-400 mt-0.5">
                    {isStandalone ? 'Terinstal di perangkat' : 'Ruang Digital Keluarga'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between h-[46%]">
          <div className="text-center my-auto px-2">
            <h2 className="text-[26px] font-extrabold tracking-tight text-stone-900 leading-[1.18]">
              {activeSlide.titleLine1}{' '}
              <span className="text-[#3B665A]">{activeSlide.titleHighlight}</span>{' '}
              {activeSlide.titleLine2}
            </h2>
            <p className="mt-2.5 text-sm text-stone-500 leading-relaxed max-w-xs mx-auto">
              {activeSlide.subtitle}
            </p>
            <div className="mt-5 flex items-center justify-center gap-1.5">
              {ONBOARDING_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    currentIndex === idx ? 'w-6 bg-[#3B665A]' : 'w-1.5 bg-stone-300'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {cachedProfile ? (
              <button
                type="button"
                onClick={() => router.push('/beranda')}
                className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-full bg-[#3B665A] px-6 text-sm font-bold text-white shadow-sm active:scale-[0.99] cursor-pointer"
              >
                <span>Buka {cachedProfile.familyName}</span>
                <ArrowRight size={18} weight="bold" />
              </button>
            ) : isLastSlide ? (
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleStartClick}
                className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-full bg-[#3B665A] px-6 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-70 cursor-pointer"
              >
                <span>{isInstalling ? 'Menyiapkan...' : isStandalone ? 'Mulai Sekarang' : 'Instal & Mulai'}</span>
                <ArrowRight size={18} weight="bold" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-full bg-[#3B665A] px-6 text-sm font-bold text-white shadow-sm active:scale-[0.99] cursor-pointer"
              >
                <span>Lanjut</span>
                <CaretRight size={18} weight="bold" />
              </button>
            )}

            <p className="text-center text-xs text-stone-500">
              {cachedProfile ? (
                <span>Masuk sebagai {cachedProfile.fullName}</span>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <Link href="/login" className="font-bold text-[#3B665A]">
                    Masuk
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAMPILAN DESKTOP & TABLET LANDSCAPE (lg+)                             */}
      {/* ===================================================================== */}
      <div className="hidden lg:block relative z-10">
        <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-[#F6F5F1]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-8 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/80 p-1 overflow-hidden">
                <img
                  src="/icons/icon-192x192.png"
                  alt="Logo Sakeena SuperApp"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-stone-900">
                Sakeena
              </span>
            </div>

            <nav className="flex items-center gap-7 text-sm font-semibold text-stone-600">
              <a href="#fitur" className="hover:text-[#3B665A] transition-colors">
                Fitur
              </a>
              <Link
                href="/login"
                className="text-stone-700 hover:text-[#3B665A] transition-colors"
              >
                Masuk
              </Link>
              <Link
                href="/link"
                className="text-stone-700 hover:text-[#3B665A] transition-colors"
              >
                Rekomendasi Produk
              </Link>
              <button
                type="button"
                onClick={handleStartClick}
                className="rounded-full bg-[#3B665A] px-5 py-2.5 text-white hover:bg-[#2F5249] transition-colors cursor-pointer"
              >
                Mulai Gratis
              </button>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-8">
          {/* Hero Section */}
          <section className="grid grid-cols-12 items-center gap-12 py-20">
            <div className="col-span-6 space-y-6">
              <h1 className="text-5xl font-extrabold tracking-tight text-stone-900 leading-[1.12]">
                Ruang Digital Tenang untuk{' '}
                <span className="text-[#3B665A]">Keluarga Anda</span>
              </h1>

              <p className="text-lg text-stone-500 leading-relaxed max-w-lg">
                Jadwal sholat Kemenag RI, zikir harian, obrolan privat, anggaran
                dapur, menu mingguan, dan tumbuh kembang anak dalam satu aplikasi.
              </p>

              <div className="flex items-center gap-4 pt-2">
                {cachedProfile ? (
                  <button
                    type="button"
                    onClick={() => router.push('/beranda')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#3B665A] px-7 py-3.5 text-sm font-bold text-white hover:bg-[#2F5249] transition-colors cursor-pointer"
                  >
                    <span>Buka {cachedProfile.familyName}</span>
                    <ArrowRight size={16} weight="bold" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isInstalling}
                    onClick={handleStartClick}
                    className="inline-flex items-center gap-2 rounded-full bg-[#3B665A] px-7 py-3.5 text-sm font-bold text-white hover:bg-[#2F5249] transition-colors cursor-pointer"
                  >
                    <span>{isInstalling ? 'Menyiapkan...' : 'Mulai Gratis'}</span>
                    <ArrowRight size={16} weight="bold" />
                  </button>
                )}
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-full bg-white px-6 py-3.5 text-sm font-bold text-stone-700 border border-stone-200 hover:border-stone-300 transition-colors"
                >
                  Masuk dengan Kode
                </Link>
              </div>
            </div>

            {/* Preview Stack */}
            <div className="col-span-6">
              <div className="rounded-[2.25rem] bg-white p-6 border border-stone-200/70 shadow-sm grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#3B665A] p-5 text-white space-y-2">
                  <div className="flex items-center justify-between text-xs text-emerald-100">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} weight="bold" /> Menuju Subuh
                    </span>
                    <span>294°</span>
                  </div>
                  <p className="text-2xl font-extrabold">04:12 WIB</p>
                  <p dir="rtl" lang="ar" className="font-arabic text-right text-sm text-emerald-50">
                    أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F6F5F1] p-5 flex flex-col justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
                    <Wallet size={18} weight="duotone" className="text-[#3B665A]" />
                    <span>Sisa Anggaran</span>
                  </div>
                  <p className="text-xl font-extrabold text-[#2F5249] mt-2">Rp 3.450.000</p>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 mt-3 overflow-hidden">
                    <div className="h-full w-[65%] rounded-full bg-[#3B665A]" />
                  </div>
                </div>

                <div className="col-span-2 rounded-2xl bg-[#F6F5F1] p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <ShoppingCart size={22} weight="duotone" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-stone-800">Keranjang Belanja Bersama</p>
                      <p className="text-xs text-stone-500">Minyak Goreng 2L • Popok & Susu Anak</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#EBF3EF] px-3 py-1 text-xs font-semibold text-[#2F5249]">
                    Tersinkron
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Fitur Grid */}
          <section id="fitur" className="py-16 border-t border-stone-200/70">
            <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 mb-10 text-center">
              Semua Kebutuhan Keluarga dalam Satu Aplikasi
            </h2>
            <div className="grid grid-cols-3 gap-5">
              {DESKTOP_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="rounded-3xl bg-white p-6 border border-stone-200/60"
                  >
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl mb-4 ${feat.color}`}>
                      <Icon size={24} weight="duotone" />
                    </div>
                    <h3 className="text-base font-bold text-stone-900">{feat.title}</h3>
                    <p className="mt-1.5 text-sm text-stone-500 leading-relaxed">
                      {feat.desc}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          {/* CTA Bawah */}
          <section className="py-12 px-10 mb-12 rounded-[2rem] bg-[#3B665A] text-white flex items-center justify-between gap-8">
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold">Siap memulai ruang keluarga Anda?</h2>
              <p className="text-emerald-100 text-sm">
                Gratis, tanpa iklan, dan bisa dipasang langsung ke layar utama HP.
              </p>
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-50">
                <ShieldCheck size={16} weight="duotone" /> Privat
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-50">
                <UsersThree size={16} weight="duotone" /> Multi Anggota
              </span>
              <button
                type="button"
                onClick={handleStartClick}
                className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#2F5249] hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                Mulai Sekarang
              </button>
            </div>
          </section>
        </main>

        <footer className="border-t border-stone-200/70 py-8 text-center text-xs text-stone-400">
          © {new Date().getFullYear()} Sakeena — sakeena.web.id
        </footer>
      </div>

      {/* Modal Panduan Instalasi */}
      {showInstallSheet && (
        <div
          onClick={() => setShowInstallSheet(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/40 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl border border-stone-200/80 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A]">
                  <DownloadSimple size={20} weight="duotone" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-stone-900">Pasang Sakeena</h2>
                  <p className="text-xs text-stone-500">Akses langsung dari layar utama</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallSheet(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            {isIosSafari ? (
              <div className="rounded-2xl bg-[#F6F5F1] p-3.5 text-xs text-stone-700 space-y-1.5">
                <p className="font-semibold text-stone-800 flex items-center gap-1.5">
                  <Export size={14} weight="bold" className="text-[#3B665A]" />
                  <span>iPhone / iPad (Safari):</span>
                </p>
                <p>1. Ketuk tombol <b>Share</b> di bawah Safari.</p>
                <p>2. Pilih <b>Add to Home Screen</b>.</p>
              </div>
            ) : (
              <p className="text-xs text-stone-600 leading-relaxed">
                Pilih menu browser (⋮) lalu <b>Install app / Add to Home screen</b> agar akses offline & notifikasi berjalan maksimal.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => router.push('/register')}
                className="w-full rounded-full bg-[#3B665A] hover:bg-[#2F5249] py-3 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Lanjut Daftar
              </button>
              <button
                type="button"
                onClick={() => setShowInstallSheet(false)}
                className="w-full rounded-full bg-stone-100 hover:bg-stone-200/70 py-2.5 text-xs font-semibold text-stone-600 transition-colors cursor-pointer"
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