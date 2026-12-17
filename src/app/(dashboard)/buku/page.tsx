'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Library,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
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

type ShelfSection = 'storybook' | 'adult_library';

const AUTO_ADVANCE_DELAY_SECONDS = 30;

function normalizeCategory(raw: string | null | undefined): StoryCategory {
  if (!raw) return 'adab';
  const key = raw.toLowerCase();
  if (key in STORY_CATEGORY_LABELS && key !== 'all') {
    return key as StoryCategory;
  }
  return 'adab';
}

export default function RuangBukuPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [shelfSection, setShelfSection] = useState<ShelfSection>('storybook');
  const [selectedCategory, setSelectedCategory] = useState<
    StoryCategory | 'all'
  >('all');
  const [books, setBooks] = useState<StorybookItem[]>(STORYBOOK_LIBRARY);
  const [activeBook, setActiveBook] = useState<StorybookItem | null>(null);
  const [pageIndex, setPageIndex] = useState<number>(0);

  // Mode Baca & Audio
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);
  const [bedtimeMode, setBedtimeMode] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Jurnal Baca Keluarga
  const [readingLogs, setReadingLogs] = useState<ReadingLogItem[]>([]);
  const [childName, setChildName] = useState<string>('');
  const [favoriteNote, setFavoriteNote] = useState<string>('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const autoAdvanceRef = useRef<boolean>(true);
  const sessionTokenRef = useRef<number>(0);
  const autoDelayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [playbackSpeed, setPlaybackSpeed] = useState<number>(0.7);
  const playbackSpeedRef = useRef<number>(0.7);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
    if (!autoAdvance && autoDelayTimerRef.current) {
      clearInterval(autoDelayTimerRef.current);
      autoDelayTimerRef.current = null;
      setAutoCountdown(null);
    }
  }, [autoAdvance]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Load profil lokal + jurnal baca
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

  // Fetch cerita dinamis dari Supabase dan gabungkan dengan STORYBOOK_LIBRARY statis
  useEffect(() => {
    let isMounted = true;

    async function loadRemoteStorybooks() {
      const { data: remoteBooks, error } = await supabase
        .from('storybooks')
        .select('*, storybook_pages(*)')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (error || !remoteBooks || !isMounted) return;

      const mappedRemote: StorybookItem[] = remoteBooks
        .filter((b: any) => Array.isArray(b.storybook_pages) && b.storybook_pages.length > 0)
        .map((b: any) => {
          const sortedPages = [...b.storybook_pages].sort(
            (a: any, c: any) => Number(a.page_number) - Number(c.page_number)
          );

          return {
            id: b.slug || b.id,
            title: b.title,
            subtitle: b.subtitle || 'Cerita Keluarga',
            category: normalizeCategory(b.category),
            ageRange: b.age_range || '2-6 tahun',
            durationLabel: `${sortedPages.length} hlm`,
            moralLesson:
              b.moral_message ||
              'Ambil hikmah yang baik dari setiap kisah dan biasakan berbuat kebaikan setiap hari.',
            pages: sortedPages.map((p: any) => ({
              pageNumber: Number(p.page_number),
              narrationText: p.narration_text || '',
              interactivePrompt: p.interactive_prompt || undefined,
              imageUrl:
                p.image_url ||
                (Number(p.page_number) === 1 ? b.cover_image_url || undefined : undefined),
              audioUrl: p.audio_url || b.audio_full_url || undefined,
            })),
          } as StorybookItem;
        });

      const remoteIds = new Set(mappedRemote.map((b) => b.id));
      const merged = [
        ...mappedRemote,
        ...STORYBOOK_LIBRARY.filter((localBook) => !remoteIds.has(localBook.id)),
      ];

      if (isMounted) {
        setBooks(merged);
      }
    }

    loadRemoteStorybooks();
    return () => {
      isMounted = false;
    };
  }, []);

  const clearAutoDelayTimer = useCallback(() => {
    if (autoDelayTimerRef.current) {
      clearInterval(autoDelayTimerRef.current);
      autoDelayTimerRef.current = null;
    }
    setAutoCountdown(null);
  }, []);

  const haltAllAudio = useCallback(() => {
    sessionTokenRef.current += 1;
    clearAutoDelayTimer();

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
  }, [clearAutoDelayTimer]);

  const startAutoAdvanceCountdown = useCallback(
    (token: number, targetNextIndex: number) => {
      clearAutoDelayTimer();
      let remaining = AUTO_ADVANCE_DELAY_SECONDS;
      setAutoCountdown(remaining);

      autoDelayTimerRef.current = setInterval(() => {
        if (sessionTokenRef.current !== token) {
          clearAutoDelayTimer();
          return;
        }

        if (!autoAdvanceRef.current) {
          clearAutoDelayTimer();
          setIsPlaying(false);
          return;
        }

        remaining -= 1;
        if (remaining <= 0) {
          clearAutoDelayTimer();
          setPageIndex(targetNextIndex);
        } else {
          setAutoCountdown(remaining);
        }
      }, 1000);
    },
    [clearAutoDelayTimer]
  );

  // Efek Pemutaran Narasi Audio + Jeda Auto 30 Detik (kecuali halaman 1)
  useEffect(() => {
    if (!activeBook) {
      haltAllAudio();
      return;
    }

    if (!isPlaying) {
      haltAllAudio();
      const hasNextPage = pageIndex + 1 < activeBook.pages.length;
      if (autoAdvance && hasNextPage && pageIndex > 0) {
        const token = sessionTokenRef.current;
        startAutoAdvanceCountdown(token, pageIndex + 1);
      }
      return () => {
        clearAutoDelayTimer();
      };
    }

    const page = activeBook.pages[pageIndex];
    if (!page) {
      setIsPlaying(false);
      return;
    }

    haltAllAudio();
    const currentToken = sessionTokenRef.current;

    const handleFinishCurrentPage = () => {
      if (sessionTokenRef.current !== currentToken) return;
      const hasNextPage = pageIndex + 1 < activeBook.pages.length;
      if (autoAdvanceRef.current && hasNextPage) {
        startAutoAdvanceCountdown(currentToken, pageIndex + 1);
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
      utterance.rate = playbackSpeedRef.current;
      utterance.pitch = 1.04;

      utterance.onend = () => {
        if (sessionTokenRef.current !== currentToken) return;
        utteranceRef.current = null;
        handleFinishCurrentPage();
      };

      utterance.onerror = (ev) => {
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

      const timer = setTimeout(() => {
        if (sessionTokenRef.current === currentToken) {
          window.speechSynthesis.speak(utterance);
        }
      }, 120);

      return () => clearTimeout(timer);
    };

    const resolvedAudioUrl =
      page.audioUrl ||
      `/audio/storybook/${activeBook.id}-p${page.pageNumber}.mp3`;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    audio.loop = false;
    audio.preload = 'auto';
    audio.src = resolvedAudioUrl;
    audio.playbackRate = playbackSpeedRef.current;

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

    return () => {
      haltAllAudio();
    };
  }, [
    activeBook,
    pageIndex,
    isPlaying,
    autoAdvance,
    haltAllAudio,
    startAutoAdvanceCountdown,
    clearAutoDelayTimer,
  ]);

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

  const handleGoPage = (nextIdx: number, forceAutoPlayAudio = false) => {
    if (!activeBook) return;
    if (nextIdx < 0 || nextIdx >= activeBook.pages.length) return;
    clearAutoDelayTimer();

    if (forceAutoPlayAudio || isPlaying) {
      unlockBrowserAudio();
    }
    if (forceAutoPlayAudio) {
      setIsPlaying(true);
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

  const isKidRole = ['kid', 'anak'].includes(profile.role.toLowerCase());

  const filteredBooks =
    selectedCategory === 'all'
      ? books
      : books.filter((b) => b.category === selectedCategory);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#233E37] text-white px-4 py-2 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAMPILAN 1: RAK PUSTAKA (CLEAN & ROLE-AWARE)                     */}
      {/* ================================================================= */}
      {!activeBook && (
        <>
          {/* Top Bar Ringkas */}
          <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5">
              <Link
                href="/beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/80 hover:bg-stone-100 text-stone-700 transition-colors shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-stone-800 tracking-tight">
                  {isKidRole ? 'Cerita & Dongeng Anak' : 'Ruang Buku Keluarga'}
                </h1>
                <p className="text-xs text-stone-500">
                  {isKidRole
                    ? 'Ketuk gambar untuk baca sendiri, atau tekan Dengar Cerita'
                    : 'Audio Storybook untuk anak & bacaan pilihan orang tua'}
                </p>
              </div>
            </div>

            {/* Switcher Rak & Tombol Admin Khusus Dewasa */}
            {!isKidRole && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/buku/admin"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-stone-200/80 hover:border-[#2F574D] px-3 py-2 text-xs font-semibold text-[#2F574D] transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Kelola Buku</span>
                </Link>

                <div className="inline-flex rounded-2xl bg-white border border-stone-200/80 p-1">
                  <button
                    type="button"
                    onClick={() => setShelfSection('storybook')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      shelfSection === 'storybook'
                        ? 'bg-[#2F574D] text-white'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>Audio Storybook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShelfSection('adult_library')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      shelfSection === 'adult_library'
                        ? 'bg-[#2F574D] text-white'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <Library className="h-3.5 w-3.5" />
                    <span>Pustaka Umum</span>
                  </button>
                </div>
              </div>
            )}
          </header>

          {/* RAK A: AUDIO STORYBOOK ANAK */}
          {(isKidRole || shelfSection === 'storybook') && (
            <div className="space-y-5">
              {/* Filter Genre Cerita */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  Object.keys(STORY_CATEGORY_LABELS) as (StoryCategory | 'all')[]
                ).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2F574D] text-white'
                          : 'bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {STORY_CATEGORY_LABELS[cat].label}
                    </button>
                  );
                })}
              </div>

              {/* Grid Koleksi Buku */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {filteredBooks.map((book) => (
                  <article
                    key={book.id}
                    className="group rounded-[28px] bg-white border border-stone-200/80 hover:border-[#8AB0A2] overflow-hidden flex flex-col justify-between transition-all"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => handleOpenBook(book, false)}
                        aria-label={`Baca sendiri buku ${book.title}`}
                        className="relative block w-full text-left overflow-hidden cursor-pointer focus:outline-none"
                      >
                        <div className="transition-transform duration-300 group-hover:scale-[1.015]">
                          <StoryIllustration
                            storyId={book.id}
                            pageNumber={1}
                            imageUrl={book.pages[0]?.imageUrl}
                          />
                        </div>
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#23423A]/85 backdrop-blur-xs text-white px-2.5 py-0.5 text-[10px] font-semibold">
                            {STORY_CATEGORY_LABELS[book.category].label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 text-stone-700 px-2.5 py-0.5 text-[10px] font-semibold">
                            <Clock className="h-3 w-3 text-[#2F574D]" />
                            <span>{book.durationLabel}</span>
                          </span>
                        </div>
                      </button>

                      <div className="px-5 pt-3 pb-4 space-y-1.5">
                        <h2 className="text-base sm:text-lg font-bold text-stone-800 tracking-tight">
                          {book.title}
                        </h2>
                        <p className="text-[11px] font-medium text-[#2F574D]">
                          {book.subtitle} • {book.ageRange}
                        </p>
                        <p className="text-xs text-stone-500 leading-relaxed line-clamp-2 pt-0.5">
                          {book.pages[0]?.narrationText}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenBook(book, false)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F4F3EF] hover:bg-stone-200/75 py-2.5 px-3 text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 text-[#2F574D]" />
                        <span>Baca Sendiri</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenBook(book, true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F574D] hover:bg-[#23423A] py-2.5 px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <Headphones className="h-3.5 w-3.5 text-emerald-200" />
                        <span>Dengar Cerita</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Jurnal Baca Keluarga */}
              {!isKidRole && (
                <section className="rounded-[26px] bg-white border border-stone-200/80 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-stone-800">
                      Jurnal Baca Anak ({readingLogs.length})
                    </h3>
                    <span className="text-[11px] text-stone-400">
                      Tersimpan di perangkat keluarga
                    </span>
                  </div>

                  {readingLogs.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      Belum ada riwayat cerita selesai. Catat setiap buku yang
                      tuntas dibaca bersama anak di halaman terakhir cerita.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {readingLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl bg-[#FAF8F6] border border-stone-200/70 p-3 flex items-start justify-between gap-2.5"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-bold text-stone-800 truncate">
                              {log.childName} •{' '}
                              <span className="text-[#2F574D]">
                                {log.bookTitle}
                              </span>
                            </p>
                            {log.favoriteNote && (
                              <p className="text-xs text-stone-600 line-clamp-2">
                                &ldquo;{log.favoriteNote}&rdquo;
                              </p>
                            )}
                            <p className="text-[10px] text-stone-400">
                              {log.dateLabel}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteLog(log.id)}
                            className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                            title="Hapus catatan"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* RAK B: PUSTAKA DEWASA */}
          {!isKidRole && shelfSection === 'adult_library' && (
            <div className="rounded-[28px] bg-white border border-stone-200/80 p-6 sm:p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF5F1] text-[#2F574D]">
                <BookMarked className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold text-stone-800">
                Pustaka Bacaan Orang Tua
              </h2>
              <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
                Ruang khusus untuk catatan parenting Islami, ringkasan buku
                keluarga, dan artikel ketahanan rumah tangga. Koleksi ini
                tersembunyi otomatis saat akun anak yang aktif.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShelfSection('storybook')}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#2F574D] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>Kembali ke Audio Storybook</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ================================================================= */}
      {/* TAMPILAN 2: DISTRACTION-FREE READER                               */}
      {/* ================================================================= */}
      {activeBook && (
        <section className="max-w-3xl mx-auto space-y-3.5">
          <div
            className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors ${
              bedtimeMode
                ? 'bg-[#171C2C] border-indigo-900/80 text-stone-100'
                : 'bg-white border-stone-200/80 text-stone-800'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleCloseBook}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  bedtimeMode
                    ? 'bg-indigo-950 text-indigo-200 hover:bg-indigo-900'
                    : 'bg-[#F4F3EF] text-stone-700 hover:bg-stone-200/75'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Rak Buku</span>
              </button>

              <p className="text-xs sm:text-sm font-bold truncate">
                {activeBook.title}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer ${
                  isPlaying
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#2F574D] hover:bg-[#23423A]'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Dengar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleGoPage(0)}
                title="Ulang dari halaman 1"
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  bedtimeMode
                    ? 'bg-indigo-950 border-indigo-800 text-indigo-200'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setAutoAdvance((a) => !a)}
                title="Lanjut halaman otomatis setelah jeda 30 detik"
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer ${
                  autoAdvance
                    ? bedtimeMode
                      ? 'bg-indigo-900/80 border-indigo-700 text-amber-200'
                      : 'bg-[#EBF3EF] border-[#3B665A] text-[#23423A]'
                    : bedtimeMode
                    ? 'bg-indigo-950 border-indigo-900 text-indigo-400'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-500'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {autoCountdown !== null
                    ? `Auto (${autoCountdown}d)`
                    : 'Auto 30d'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setPlaybackSpeed((prev) =>
                    prev === 1.0 ? 0.7 : prev === 0.7 ? 0.85 : 1.0
                  )
                }
                title="Ubah kecepatan suara narator"
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer ${
                  bedtimeMode
                    ? 'bg-indigo-950 border-indigo-800 text-indigo-200'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span>{playbackSpeed === 1 ? '1.0x' : `${playbackSpeed}x`}</span>
              </button>

              <button
                type="button"
                onClick={() => setBedtimeMode((m) => !m)}
                title={bedtimeMode ? 'Mode Siang' : 'Mode Pengantar Tidur'}
                className={`p-2 rounded-xl border cursor-pointer ${
                  bedtimeMode
                    ? 'bg-indigo-950 border-indigo-800 text-amber-300'
                    : 'bg-[#F8F7F4] border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {bedtimeMode ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {(() => {
            const currentPage = activeBook.pages[pageIndex];
            const isLastPage = pageIndex === activeBook.pages.length - 1;

            return (
              <div
                className={`rounded-[30px] border overflow-hidden transition-colors duration-300 ${
                  bedtimeMode
                    ? 'bg-[#171C2C] border-indigo-900/80 text-stone-100'
                    : 'bg-white border-stone-200/80 text-stone-800'
                }`}
              >
                <div className="relative">
                  <StoryIllustration
                    storyId={activeBook.id}
                    pageNumber={currentPage.pageNumber}
                    imageUrl={currentPage.imageUrl}
                    sceneBadge={currentPage.sceneBadge}
                    isPlaying={isPlaying}
                    bedtimeMode={bedtimeMode}
                  />

                  <div className="absolute bottom-3 inset-x-0 flex justify-center items-center gap-1.5 z-10">
                    {activeBook.pages.map((p, idx) => (
                      <button
                        key={p.pageNumber}
                        type="button"
                        aria-label={`Halaman ${p.pageNumber}`}
                        onClick={() => handleGoPage(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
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

                <div className="px-6 pt-5 pb-8 sm:px-12 sm:pb-10 max-w-2xl mx-auto text-center space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <span
                      className={`inline-block text-[11px] font-semibold tracking-wider uppercase ${
                        bedtimeMode ? 'text-amber-300/80' : 'text-[#2F574D]'
                      }`}
                    >
                      Halaman {currentPage.pageNumber} / {activeBook.pages.length}
                    </span>

                    {autoCountdown !== null && !isLastPage && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          bedtimeMode
                            ? 'bg-indigo-900/80 text-amber-200'
                            : 'bg-[#EBF3EF] text-[#2F574D]'
                        }`}
                      >
                        <Clock className="h-2.5 w-2.5" />
                        <span>Lanjut dalam {autoCountdown}d</span>
                      </span>
                    )}
                  </div>

                  {currentPage.title && (
                    <h2 className="text-lg sm:text-2xl font-bold tracking-tight">
                      {currentPage.title}
                    </h2>
                  )}

                  <p
                    className={`text-base sm:text-lg leading-[1.9] font-normal ${
                      bedtimeMode ? 'text-stone-200' : 'text-stone-700'
                    }`}
                  >
                    {currentPage.narrationText}
                  </p>

                  {currentPage.interactivePrompt && (
                    <div
                      className={`mt-4 rounded-2xl px-4 py-3 text-left text-xs sm:text-sm border ${
                        bedtimeMode
                          ? 'bg-indigo-950/60 border-indigo-800/80 text-amber-200'
                          : 'bg-amber-50/90 border-amber-200/80 text-amber-950'
                      }`}
                    >
                      <span className="font-bold">💬 Ajak Anak Berinteraksi: </span>
                      <span>{currentPage.interactivePrompt}</span>
                    </div>
                  )}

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

                <div
                  className={`px-5 py-3.5 border-t flex items-center justify-between gap-3 ${
                    bedtimeMode
                      ? 'border-indigo-900/70 bg-indigo-950/40'
                      : 'border-stone-100 bg-[#FAF8F6]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={pageIndex === 0}
                    onClick={() => handleGoPage(pageIndex - 1)}
                    className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold border border-stone-200/80 bg-white text-stone-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Sebelumnya</span>
                  </button>

                  {!isLastPage ? (
                    <button
                      type="button"
                      onClick={() => handleGoPage(pageIndex + 1, true)}
                      className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2 text-xs font-semibold bg-[#2F574D] hover:bg-[#23423A] text-white cursor-pointer"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCloseBook}
                      className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Selesai</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {!isKidRole && pageIndex === activeBook.pages.length - 1 && (
            <form
              onSubmit={handleSaveFinishedBook}
              className="rounded-2xl bg-white border border-stone-200/80 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="Nama anak..."
                className="sm:w-40 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                value={favoriteNote}
                onChange={(e) => setFavoriteNote(e.target.value)}
                placeholder="Catatan atau bagian favorit anak (opsional)..."
                className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2F574D] hover:bg-[#23423A] px-4 py-2 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Simpan Jurnal</span>
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}