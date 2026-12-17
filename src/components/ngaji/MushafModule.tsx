'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface MushafModuleProps {
  familyId: string;
  onShowToast?: (msg: string) => void;
  onClose?: () => void;
}

const TOTAL_PAGES = 604;

// Daftar sumber gambar Mushaf Madinah (otomatis pindah ke cadangan jika utama gagal)
const IMAGE_SOURCES = [
  (p: number) => `https://android.quran.com/data/width_1024/page${String(p).padStart(3, '0')}.png`,
  (p: number) => `https://cdn.islamic.network/quran/images/high-resolution/page${p}.png`,
  (p: number) => `https://raw.githubusercontent.com/quran/quran.com-images/master/width_1024/page${String(p).padStart(3, '0')}.png`,
];

const JUZ_START_PAGES: number[] = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

const QUICK_SURAHS = [
  { number: 1, name: 'Al-Fatihah', page: 1 },
  { number: 2, name: 'Al-Baqarah', page: 2 },
  { number: 18, name: 'Al-Kahfi', page: 293 },
  { number: 36, name: 'Yasin', page: 440 },
  { number: 55, name: 'Ar-Rahman', page: 531 },
  { number: 56, name: "Al-Waqi'ah", page: 534 },
  { number: 67, name: 'Al-Mulk', page: 562 },
  { number: 78, name: "An-Naba' (Juz 30)", page: 582 },
];

// Komponen kecil untuk 1 halaman gambar mushaf dengan auto-fallback CDN sendiri
function MushafPageImage({
  pageNumber,
  zoomPct,
  isSpread,
  side,
}: {
  pageNumber: number;
  zoomPct: number;
  isSpread: boolean;
  side?: 'left' | 'right';
}) {
  const [sourceIdx, setSourceIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setSourceIdx(0);
    setIsLoading(true);
    setHasError(false);
  }, [pageNumber]);

  const handleError = () => {
    if (sourceIdx < IMAGE_SOURCES.length - 1) {
      setSourceIdx((prev) => prev + 1);
      setIsLoading(true);
    } else {
      setIsLoading(false);
      setHasError(true);
    }
  };

  return (
    <div
      className={`relative flex items-center justify-center ${
        isSpread ? 'h-full w-1/2 max-w-[49%]' : 'h-full w-full'
      } ${
        isSpread && side === 'right'
          ? 'border-l border-stone-300/60 shadow-[-6px_0_14px_-10px_rgba(0,0,0,0.18)]'
          : ''
      } ${
        isSpread && side === 'left'
          ? 'shadow-[6px_0_14px_-10px_rgba(0,0,0,0.18)]'
          : ''
      }`}
    >
      {isLoading && !hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-stone-400">
          <Loader2 className="h-5 w-5 animate-spin text-[#2F574D]" />
          <span className="text-[11px]">Memuat hal. {pageNumber}...</span>
        </div>
      )}

      {hasError ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="text-center space-y-2 p-4 max-w-xs"
        >
          <p className="text-xs font-semibold text-stone-700">
            Gagal memuat halaman {pageNumber}
          </p>
          <button
            type="button"
            onClick={() => {
              setSourceIdx(0);
              setHasError(false);
              setIsLoading(true);
            }}
            className="rounded-xl bg-[#2F574D] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <img
          src={IMAGE_SOURCES[sourceIdx](pageNumber)}
          alt={`Al-Qur'an Mushaf Madinah halaman ${pageNumber}`}
          style={{
            width: zoomPct === 100 ? 'auto' : `${zoomPct}%`,
          }}
          onLoad={() => setIsLoading(false)}
          onError={handleError}
          className={`max-h-[96%] max-w-full object-contain transition-opacity duration-200 ${
            isLoading ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}
    </div>
  );
}

export default function MushafModule({
  familyId,
  onShowToast,
  onClose,
}: MushafModuleProps) {
  const storageKeyLast = `sakeena_mushaf_last_${familyId}`;
  const storageKeyBookmark = `sakeena_mushaf_bookmark_${familyId}`;

  const [page, setPage] = useState<number>(1);
  const [bookmarkPage, setBookmarkPage] = useState<number | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [showHud, setShowHud] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  // Deteksi layar PC (>= 1024px) untuk mode 2 halaman otomatis
  useEffect(() => {
    const checkViewport = () => setIsDesktop(window.innerWidth >= 1024);
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    try {
      const savedLast = Number(localStorage.getItem(storageKeyLast));
      if (savedLast >= 1 && savedLast <= TOTAL_PAGES) setPage(savedLast);
      const savedBm = Number(localStorage.getItem(storageKeyBookmark));
      if (savedBm >= 1 && savedBm <= TOTAL_PAGES) setBookmarkPage(savedBm);
    } catch {
      // Abaikan
    }
  }, [storageKeyLast, storageKeyBookmark]);

  // Mode 2 halaman aktif hanya di PC & saat fullscreen
  const isSpread = isDesktop && isFullscreen;

  // Hitung pasangan halaman (kanan = ganjil, kiri = genap)
  const rightPage = useMemo(() => {
    if (!isSpread) return page;
    return page % 2 === 1 ? page : Math.max(1, page - 1);
  }, [isSpread, page]);

  const leftPage = useMemo(() => {
    if (!isSpread) return null;
    const candidate = rightPage + 1;
    return candidate <= TOTAL_PAGES ? candidate : null;
  }, [isSpread, rightPage]);

  const step = isSpread ? 2 : 1;

  // Simpan halaman terakhir & preload 2 halaman berikutnya
  useEffect(() => {
    try {
      localStorage.setItem(storageKeyLast, String(page));
    } catch {
      // Abaikan
    }

    if (typeof window !== 'undefined') {
      const preloadTargets = [page + 1, page + 2, page - 1, page - 2];
      preloadTargets.forEach((neighbor) => {
        if (neighbor >= 1 && neighbor <= TOTAL_PAGES) {
          const img = new Image();
          img.src = IMAGE_SOURCES[0](neighbor);
        }
      });
    }
  }, [page, storageKeyLast]);

  const currentJuz = useMemo(() => {
    let juz = 1;
    for (let i = 0; i < JUZ_START_PAGES.length; i++) {
      if (page >= JUZ_START_PAGES[i]) juz = i + 1;
    }
    return juz;
  }, [page]);

  const goToPage = useCallback((next: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_PAGES, next));
    setPage(clamped);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowLeft') goToPage(page + step);
      if (e.key === 'ArrowRight') goToPage(page - step);
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, step, goToPage, isFullscreen]);

  const handleToggleBookmark = () => {
    if (bookmarkPage === page) {
      setBookmarkPage(null);
      localStorage.removeItem(storageKeyBookmark);
      onShowToast?.('Tanda baca dihapus');
    } else {
      setBookmarkPage(page);
      localStorage.setItem(storageKeyBookmark, String(page));
      onShowToast?.(`Halaman ${page} ditandai`);
    }
  };

  const isBookmarked =
    bookmarkPage === rightPage || (leftPage !== null && bookmarkPage === leftPage);

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[#FBF8F1] select-none antialiased'
    : 'relative rounded-[26px] bg-[#FBF8F1] border border-stone-200/90 flex flex-col overflow-hidden min-h-[75dvh] select-none antialiased';

  return (
    <div className={containerClass}>
      {/* TOP HUD */}
      <header
        className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-2xs transition-transform duration-200 ${
          showHud ? 'translate-y-0' : '-translate-y-full pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-stone-700 cursor-pointer shrink-0"
              aria-label="Kembali"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <select
            aria-label="Pilih Juz"
            value={currentJuz}
            onChange={(e) => goToPage(JUZ_START_PAGES[Number(e.target.value) - 1])}
            className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-2 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer"
          >
            {JUZ_START_PAGES.map((_, idx) => (
              <option key={idx + 1} value={idx + 1}>
                Juz {idx + 1}
              </option>
            ))}
          </select>

          <select
            aria-label="Surah pilihan"
            value=""
            onChange={(e) => {
              const target = Number(e.target.value);
              if (target) goToPage(target);
            }}
            className="hidden sm:block rounded-xl border border-stone-200 bg-[#FAF9F6] px-2 py-1.5 text-xs font-medium text-stone-700 focus:outline-none cursor-pointer"
          >
            <option value="">Surah...</option>
            {QUICK_SURAHS.map((s) => (
              <option key={s.number} value={s.page}>
                {s.number}. {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-[#2F574D] border-[#2F574D] text-white'
                : 'bg-white border-stone-200 text-stone-600'
            }`}
            title="Tandai halaman"
          >
            {isBookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.max(90, z - 15))}
            className="hidden sm:inline-flex p-2 rounded-xl bg-white border border-stone-200 text-stone-600 cursor-pointer"
            title="Perkecil"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomPct((z) => Math.min(160, z + 15))}
            className="hidden sm:inline-flex p-2 rounded-xl bg-white border border-stone-200 text-stone-600 cursor-pointer"
            title="Perbesar"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 cursor-pointer"
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* AREA BACA UTAMA */}
      <div
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const diff = touchStartX - e.changedTouches[0].clientX;
          if (diff < -45) goToPage(page + step);
          if (diff > 45) goToPage(page - step);
          setTouchStartX(null);
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          if (relX < 0.25) {
            goToPage(page + step);
          } else if (relX > 0.75) {
            goToPage(page - step);
          } else {
            setShowHud((v) => !v);
          }
        }}
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-auto px-1 sm:px-6 py-12"
      >
        {isSpread ? (
          /* MODE 2 HALAMAN DI PC (Kiri = Genap, Kanan = Ganjil) */
          <div className="flex flex-row items-center justify-center h-full w-full max-w-[1280px] gap-0">
            {leftPage ? (
              <MushafPageImage
                pageNumber={leftPage}
                zoomPct={zoomPct}
                isSpread
                side="left"
              />
            ) : (
              <div className="w-1/2" />
            )}
            <MushafPageImage
              pageNumber={rightPage}
              zoomPct={zoomPct}
              isSpread
              side="right"
            />
          </div>
        ) : (
          /* MODE 1 HALAMAN DI MOBILE / NON-FULLSCREEN */
          <MushafPageImage
            pageNumber={page}
            zoomPct={zoomPct}
            isSpread={false}
          />
        )}
      </div>

      {/* BOTTOM HUD */}
      <footer
        className={`absolute bottom-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-md border-t border-stone-200/80 shadow-2xs transition-transform duration-200 ${
          showHud ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        }`}
      >
        <button
          type="button"
          disabled={isSpread ? (leftPage ?? rightPage) >= TOTAL_PAGES : page >= TOTAL_PAGES}
          onClick={() => goToPage(page + step)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#2F574D] disabled:opacity-35 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{Math.min(TOTAL_PAGES, page + step)}</span>
        </button>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
          {isSpread && leftPage ? (
            <span className="px-2 py-1 rounded-lg bg-[#FAF9F6] border border-stone-200 text-stone-800 font-bold">
              Hal {rightPage}–{leftPage}
            </span>
          ) : (
            <input
              type="number"
              min={1}
              max={TOTAL_PAGES}
              value={page}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (val >= 1 && val <= TOTAL_PAGES) setPage(val);
              }}
              className="w-12 rounded-lg border border-stone-200 bg-[#FAF9F6] py-1 text-center font-bold text-stone-800 focus:outline-none"
            />
          )}
          <span className="text-stone-400">/ {TOTAL_PAGES}</span>
          {bookmarkPage && !isBookmarked && (
            <button
              type="button"
              onClick={() => goToPage(bookmarkPage)}
              className="ml-1 rounded-lg bg-[#EEF4F1] text-[#2F574D] px-2 py-1 text-[10px] font-bold cursor-pointer"
            >
              Ke #{bookmarkPage}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goToPage(page - step)}
          className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200 disabled:opacity-35 text-stone-700 px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <span>{Math.max(1, page - step)}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </footer>
    </div>
  );
}