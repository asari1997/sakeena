'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  STORY_CATEGORY_LABELS,
  STORYBOOK_LIBRARY,
  StorybookItem,
  StoryCategory,
} from '@/components/buku/storybookData';
import { StoryIllustration } from '@/components/buku/StoryIllustration';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

interface ReadingLogItem {
  id: string;
  dateLabel: string;
  childName: string;
  bookTitle: string;
  favoriteNote: string;
}

export default function RuangBukuPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<
    StoryCategory | 'all'
  >('all');
  const [activeBook, setActiveBook] = useState<StorybookItem | null>(null);
  const [pageIndex, setPageIndex] = useState<number>(0);

  // Mode Baca & Audio
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [bedtimeMode, setBedtimeMode] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Jurnal Baca Keluarga
  const [readingLogs, setReadingLogs] = useState<ReadingLogItem[]>([]);
  const [childName, setChildName] = useState<string>('');
  const [favoriteNote, setFavoriteNote] = useState<string>('');

  // Ref persisten untuk mencegah audio berulang/kepotong saat ganti halaman
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const autoAdvanceRef = useRef<boolean>(true);
  const sessionTokenRef = useRef<number>(0);

  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
  }, [autoAdvance]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const savedLogs = localStorage.getItem(
      `sakeena_buku_logs_${parsed.familyId}`
    );
    if (savedLogs) {
      try {
        setReadingLogs(JSON.parse(savedLogs));
      } catch {
        // Abaikan jika korup
      }
    }
  }, []);

  // Hentikan semua sumber suara secara bersih & naikkan token sesi agar callback lama diabaikan
  const haltAllAudio = useCallback(() => {
    sessionTokenRef.current += 1;

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.oncanplaythrough = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
  }, []);

  // Jalankan pemutaran setiap kali (activeBook, pageIndex, isPlaying) berubah
  useEffect(() => {
    if (!activeBook || !isPlaying) {
      haltAllAudio();
      return;
    }

    const page = activeBook.pages[pageIndex];
    if (!page) {
      setIsPlaying(false);
      return;
    }

    // Hentikan audio halaman sebelumnya sebelum memulai halaman baru
    haltAllAudio();
    const currentToken = sessionTokenRef.current;

    const handleFinishCurrentPage = () => {
      // Abaikan jika sesi sudah dibatalkan atau berpindah manual
      if (sessionTokenRef.current !== currentToken) return;

      const hasNextPage = pageIndex + 1 < activeBook.pages.length;
      if (autoAdvanceRef.current && hasNextPage) {
        // Cukup naikkan pageIndex; useEffect ini otomatis memutar halaman berikutnya
        setPageIndex((prev) => prev + 1);
      } else {
        setIsPlaying(false);
      }
    };

    const startSpeechFallback = () => {
      if (sessionTokenRef.current !== currentToken) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsPlaying(false);
        return;
      }

      window.speechSynthesis.cancel();

      const textToRead = page.title
        ? `${page.title}. ${page.narrationText}`
        : page.narrationText;

      const utterance = new SpeechSynthesisUtterance(textToRead);
      utteranceRef.current = utterance;
      utterance.lang = 'id-ID';
      utterance.rate = 0.92;
      utterance.pitch = 1.04;

      utterance.onend = () => {
        if (sessionTokenRef.current !== currentToken) return;
        utteranceRef.current = null;
        handleFinishCurrentPage();
      };

      utterance.onerror = (ev) => {
        // Abaikan error 'interrupted' / 'canceled' akibat perpindahan halaman normal
        if (
          sessionTokenRef.current !== currentToken ||
          ev.error === 'interrupted' ||
          ev.error === 'canceled'
        ) {
          return;
        }
        utteranceRef.current = null;
        setIsPlaying(false);
      };

      // Jeda singkat agar engine TTS browser siap setelah cancel()
      const timer = setTimeout(() => {
        if (sessionTokenRef.current === currentToken) {
          window.speechSynthesis.speak(utterance);
        }
      }, 120);

      return () => clearTimeout(timer);
    };

    if (page.audioUrl) {
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.loop = false;
      audio.preload = 'auto';
      audio.src = page.audioUrl;

      let finishedOnce = false;
      audio.onended = () => {
        if (finishedOnce || sessionTokenRef.current !== currentToken) return;
        finishedOnce = true;
        handleFinishCurrentPage();
      };

      audio.onerror = () => {
        if (sessionTokenRef.current !== currentToken) return;
        startSpeechFallback();
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          if (sessionTokenRef.current === currentToken) {
            startSpeechFallback();
          }
        });
      }
    } else {
      startSpeechFallback();
    }

    return () => {
      haltAllAudio();
    };
  }, [activeBook, pageIndex, isPlaying, haltAllAudio]);

  // Membuka kunci izin audio browser pada saat interaksi klik pengguna
  const unlockBrowserAudio = () => {
    if (typeof window === 'undefined') return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  };

  const handleOpenBook = (book: StorybookItem, startWithAudio = false) => {
    haltAllAudio();
    if (startWithAudio) {
      unlockBrowserAudio();
    }
    setActiveBook(book);
    setPageIndex(0);
    setIsPlaying(startWithAudio);
  };

  const handleCloseBook = () => {
    setIsPlaying(false);
    haltAllAudio();
    setActiveBook(null);
    setPageIndex(0);
    setBedtimeMode(false);
  };

  const handleGoPage = (nextIdx: number) => {
    if (!activeBook) return;
    if (nextIdx < 0 || nextIdx >= activeBook.pages.length) return;
    if (isPlaying) {
      unlockBrowserAudio();
    }
    setPageIndex(nextIdx);
  };

  const handleTogglePlay = () => {
    if (!activeBook) return;
    if (isPlaying) {
      setIsPlaying(false);
      haltAllAudio();
    } else {
      unlockBrowserAudio();
      setIsPlaying(true);
    }
  };

  const handleSaveFinishedBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activeBook || !childName.trim()) return;

    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const entry: ReadingLogItem = {
      id: `read-${Date.now()}`,
      dateLabel: nowStr,
      childName: childName.trim(),
      bookTitle: activeBook.title,
      favoriteNote: favoriteNote.trim(),
    };

    const nextLogs = [entry, ...readingLogs];
    setReadingLogs(nextLogs);
    localStorage.setItem(
      `sakeena_buku_logs_${profile.familyId}`,
      JSON.stringify(nextLogs)
    );
    setFavoriteNote('');
    showToast('Cerita tercatat di Jurnal Baca Keluarga');
  };

  const handleDeleteLog = (id: string) => {
    if (!profile) return;
    const nextLogs = readingLogs.filter((item) => item.id !== id);
    setReadingLogs(nextLogs);
    localStorage.setItem(
      `sakeena_buku_logs_${profile.familyId}`,
      JSON.stringify(nextLogs)
    );
  };

  if (!profile) return null;

  const filteredBooks =
    selectedCategory === 'all'
      ? STORYBOOK_LIBRARY
      : STORYBOOK_LIBRARY.filter((b) => b.category === selectedCategory);

  const formattedFamilyHeading = /^keluarga\s+/i.test(profile.familyName.trim())
    ? profile.familyName.trim()
    : `Keluarga ${profile.familyName.trim()}`;

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER RUANG BUKU & AUDIO STORYBOOK */}
      <header className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3F6B5F] to-[#5C867A] text-white p-5 sm:p-7 shadow-[0_14px_34px_-12px_rgba(35,62,55,0.28)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {activeBook ? (
              <button
                type="button"
                onClick={handleCloseBook}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-medium text-white transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Rak Buku</span>
              </button>
            ) : (
              <Link
                href="/beranda"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-medium text-white transition-colors shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Beranda</span>
              </Link>
            )}

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-medium text-emerald-100">
                <Headphones className="h-3.5 w-3.5 text-amber-200" />
                <span>Audio Storybook & Dongeng Sebelum Tidur</span>
              </span>
              <h1 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight">
                {activeBook
                  ? activeBook.title
                  : `Pustaka Cerita ${formattedFamilyHeading}`}
              </h1>
              <p className="mt-0.5 text-xs text-white/85">
                {activeBook
                  ? `${activeBook.subtitle} • ${activeBook.ageRange}`
                  : 'Kisah teladan, fabel Nusantara, sains kebun, dan adab harian'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-black/15 border border-white/15 px-4 py-2.5 text-right shrink-0">
            <p className="text-[11px] text-emerald-100/80">Jurnal Baca</p>
            <p className="text-base sm:text-lg font-bold tabular-nums">
              {readingLogs.length} Cerita Selesai
            </p>
          </div>
        </div>
      </header>

      {/* TAMPILAN 1: RAK BUKU & JURNAL BACA */}
      {!activeBook && (
        <>
          {/* Filter Kategori Cerita */}
          <div className="flex flex-wrap gap-2 bg-white p-2 rounded-[24px] border border-stone-200/80 shadow-xs">
            {(
              Object.keys(STORY_CATEGORY_LABELS) as (StoryCategory | 'all')[]
            ).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-2xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2F574D] text-white shadow-2xs'
                      : 'text-stone-600 hover:bg-[#F8F7F4]'
                  }`}
                >
                  {STORY_CATEGORY_LABELS[cat].label}
                </button>
              );
            })}
          </div>

          {/* Grid Koleksi Audio Storybook */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredBooks.map((book) => (
              <article
                key={book.id}
                className="rounded-[30px] bg-white border border-stone-200/80 shadow-[0_12px_32px_-16px_rgba(40,50,45,0.12)] overflow-hidden flex flex-col justify-between transition-all hover:border-[#8AB0A2]"
              >
                <div>
                  <div className="relative">
                    <StoryIllustration storyId={book.id} pageNumber={1} />
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#23423A]/85 backdrop-blur-xs text-white px-2.5 py-0.5 text-[11px] font-semibold">
                        {STORY_CATEGORY_LABELS[book.category].label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 text-stone-800 px-2.5 py-0.5 text-[11px] font-semibold shadow-2xs">
                        <Clock className="h-3 w-3 text-[#2F574D]" />
                        <span>{book.durationLabel}</span>
                      </span>
                    </div>
                  </div>

                  <div className="px-5 pt-2 pb-4 space-y-2">
                    <div>
                      <h2 className="text-lg font-bold text-stone-800 tracking-tight">
                        {book.title}
                      </h2>
                      <p className="text-xs font-medium text-[#2F574D]">
                        {book.subtitle} • {book.ageRange}
                      </p>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed line-clamp-2">
                      {book.pages[0]?.narrationText}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenBook(book, false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F3F1EC] hover:bg-stone-200/80 py-3 px-4 text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4 text-[#2F574D]" />
                    <span>Baca Sendiri</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenBook(book, true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F574D] hover:bg-[#23423A] py-3 px-4 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <Headphones className="h-4 w-4 text-emerald-200" />
                    <span>Dengar Cerita</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Riwayat Jurnal Baca Keluarga */}
          <section className="rounded-[28px] bg-white border border-stone-200/80 p-5 sm:p-6 space-y-3">
            <h3 className="text-sm font-bold text-stone-800">
              Riwayat Cerita yang Sudah Dibaca ({readingLogs.length})
            </h3>

            {readingLogs.length === 0 ? (
              <p className="text-xs text-stone-500">
                Belum ada catatan cerita selesai. Buka salah satu buku di atas
                untuk membaca atau mendengarkan bersama anak.
              </p>
            ) : (
              <div className="space-y-2">
                {readingLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl bg-[#FAF8F6] border border-stone-200/70 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-stone-800">
                        {log.childName} •{' '}
                        <span className="text-[#2F574D]">{log.bookTitle}</span>
                      </p>
                      {log.favoriteNote && (
                        <p className="text-xs text-stone-600">
                          &ldquo;{log.favoriteNote}&rdquo;
                        </p>
                      )}
                      <p className="text-[11px] text-stone-400">
                        {log.dateLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteLog(log.id)}
                      className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                      title="Hapus catatan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* TAMPILAN 2: PEMBACA AUDIO STORYBOOK INTERAKTIF */}
      {activeBook && (
        <section className="space-y-4">
          {/* Bilah Kontrol Audio & Mode Pengantar Tidur */}
          <div className="rounded-[24px] bg-white border border-stone-200/80 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all cursor-pointer ${
                  isPlaying
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#2F574D] hover:bg-[#23423A]'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" />
                    <span>Jeda Narasi</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>Putar Cerita</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleGoPage(0)}
                title="Ulang dari halaman 1"
                className="p-2.5 rounded-2xl bg-[#F8F7F4] border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoAdvance((a) => !a)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border cursor-pointer ${
                  autoAdvance
                    ? 'bg-[#EBF3EF] border-[#3B665A] text-[#23423A]'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-600'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Lanjut Otomatis: {autoAdvance ? 'Aktif' : 'Mati'}</span>
              </button>

              <button
                type="button"
                onClick={() => setBedtimeMode((m) => !m)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border cursor-pointer ${
                  bedtimeMode
                    ? 'bg-indigo-950 border-indigo-800 text-amber-200'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-600'
                }`}
              >
                {bedtimeMode ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>Mode Siang</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>Mode Tidur</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Halaman Buku Bergambar */}
          {(() => {
            const currentPage = activeBook.pages[pageIndex];
            const isLastPage = pageIndex === activeBook.pages.length - 1;

            return (
              <div
                className={`rounded-[32px] border overflow-hidden transition-colors duration-300 ${
                  bedtimeMode
                    ? 'bg-[#171C2C] border-indigo-900/80 text-stone-100'
                    : 'bg-white border-stone-200/80 text-stone-800 shadow-sm'
                }`}
              >
                {/* Kanvas Ilustrasi Vektor Penuh */}
                <div className="relative">
                  <StoryIllustration
                    storyId={activeBook.id}
                    pageNumber={currentPage.pageNumber}
                    bedtimeMode={bedtimeMode}
                  />

                  {/* Indikator Halaman di Atas Kanvas */}
                  <div className="absolute bottom-3 inset-x-0 flex justify-center items-center gap-1.5 z-10">
                    {activeBook.pages.map((p, idx) => (
                      <button
                        key={p.pageNumber}
                        type="button"
                        onClick={() => handleGoPage(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer shadow-2xs ${
                          idx === pageIndex
                            ? bedtimeMode
                              ? 'w-7 bg-amber-300'
                              : 'w-7 bg-[#2F574D]'
                            : bedtimeMode
                            ? 'w-2 bg-indigo-400/50'
                            : 'w-2 bg-stone-400/70'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Teks Narasi Cerita */}
                <div className="px-6 pt-4 pb-8 sm:px-10 sm:pb-10 max-w-2xl mx-auto text-center space-y-3.5">
                  <span
                    className={`inline-block text-[11px] font-bold uppercase tracking-wider ${
                      bedtimeMode ? 'text-amber-300/80' : 'text-[#2F574D]'
                    }`}
                  >
                    Halaman {currentPage.pageNumber} dari{' '}
                    {activeBook.pages.length}
                  </span>

                  {currentPage.title && (
                    <h2 className="text-lg sm:text-2xl font-bold tracking-tight">
                      {currentPage.title}
                    </h2>
                  )}

                  <p
                    className={`text-base sm:text-lg leading-[1.9] font-medium ${
                      bedtimeMode ? 'text-stone-200' : 'text-stone-700'
                    }`}
                  >
                    {currentPage.narrationText}
                  </p>

                  {/* Pesan Hikmah di Halaman Terakhir */}
                  {isLastPage && (
                    <div
                      className={`mt-6 rounded-2xl p-4 sm:p-5 text-left space-y-1.5 border ${
                        bedtimeMode
                          ? 'bg-indigo-950/70 border-indigo-800 text-indigo-100'
                          : 'bg-[#F3F8F5] border-[#BBD6CB] text-[#23423A]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        <span>Hikmah Cerita</span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed">
                        {activeBook.moralLesson}
                      </p>
                    </div>
                  )}
                </div>

                {/* Navigasi Halaman Sebelumnya / Berikutnya */}
                <div
                  className={`px-6 py-4 border-t flex items-center justify-between gap-3 ${
                    bedtimeMode
                      ? 'border-indigo-900/70 bg-indigo-950/40'
                      : 'border-stone-100 bg-[#FAF8F6]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => handleGoPage(pageIndex - 1)}
                    className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-semibold border border-stone-200/80 bg-white text-stone-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Sebelumnya</span>
                  </button>

                  {!isLastPage ? (
                    <button
                      type="button"
                      onClick={() => handleGoPage(pageIndex + 1)}
                      className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-xs font-semibold bg-[#2F574D] hover:bg-[#23423A] text-white cursor-pointer"
                    >
                      <span>Halaman Berikutnya</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCloseBook}
                      className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Selesai Membaca</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Form Catat Cerita ke Jurnal Baca saat di Halaman Terakhir */}
          {pageIndex === activeBook.pages.length - 1 && (
            <form
              onSubmit={handleSaveFinishedBook}
              className="rounded-[26px] bg-white border border-stone-200/80 p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="Nama anak (misal: Kakak)..."
                className="sm:w-44 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                value={favoriteNote}
                onChange={(e) => setFavoriteNote(e.target.value)}
                placeholder="Bagian yang paling disukai anak (opsional)..."
                className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2F574D] hover:bg-[#23423A] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Catat Selesai</span>
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}