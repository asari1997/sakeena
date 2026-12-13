'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Square,
  Volume2,
} from 'lucide-react';
import { JUZ_AMMA_SURAHS, SurahAyah } from '@/components/ngaji/ngajiData';

interface JuzAmmaModuleProps {
  onShowToast: (msg: string) => void;
}

export default function JuzAmmaModule({ onShowToast }: JuzAmmaModuleProps) {
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(
    JUZ_AMMA_SURAHS[0]?.number || 1
  );
  const [loopCount, setLoopCount] = useState<1 | 3 | 5>(3);
  const [playingAyahKey, setPlayingAyahKey] = useState<string | null>(null);
  const [remainingLoops, setRemainingLoops] = useState<number>(0);
  const [isPlayingAll, setIsPlayingAll] = useState<boolean>(false);

  // Mode Uji Hafalan: sembunyikan teks Arab & transliterasi, dan buka per ayat saat dibutuhkan
  const [memorizeMode, setMemorizeMode] = useState<boolean>(false);
  const [revealedAyahs, setRevealedAyahs] = useState<Record<string, boolean>>(
    {}
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playAllCancelRef = useRef<boolean>(false);

  const stopMurotal = useCallback(() => {
    playAllCancelRef.current = true;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingAyahKey(null);
    setRemainingLoops(0);
    setIsPlayingAll(false);
  }, []);

  useEffect(() => {
    return () => {
      stopMurotal();
    };
  }, [stopMurotal]);

  const activeSurah = useMemo(
    () =>
      JUZ_AMMA_SURAHS.find((s) => s.number === selectedSurahNum) ||
      JUZ_AMMA_SURAHS[0],
    [selectedSurahNum]
  );

  const handleSelectSurah = (surahNum: number) => {
    stopMurotal();
    setSelectedSurahNum(surahNum);
    setRevealedAyahs({});
  };

  const toggleRevealAyah = (key: string) => {
    setRevealedAyahs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Putar satu ayat saja sesuai loopCount
  const playAyahAudio = (surahNum: number, ayah: SurahAyah) => {
    const key = `${surahNum}-${ayah.number}`;
    if (playingAyahKey === key && !isPlayingAll) {
      stopMurotal();
      return;
    }

    stopMurotal();

    if (!ayah.audioUrl) {
      onShowToast('File murotal belum tersedia pada ayat ini');
      return;
    }

    const audio = new Audio(ayah.audioUrl);
    audioRef.current = audio;
    setPlayingAyahKey(key);
    let loopsLeft = loopCount - 1;
    setRemainingLoops(loopsLeft);

    audio.onended = () => {
      if (loopsLeft > 0) {
        loopsLeft -= 1;
        setRemainingLoops(loopsLeft);
        audio.currentTime = 0;
        audio.play().catch(() => stopMurotal());
      } else {
        setPlayingAyahKey(null);
        setRemainingLoops(0);
      }
    };

    audio.onerror = () => {
      stopMurotal();
      onShowToast('Gagal memuat audio ayat');
    };

    audio.play().catch(() => {
      stopMurotal();
      onShowToast('Tidak dapat memutar audio murotal');
    });
  };

  // Putar seluruh surat secara berurutan, setiap ayat diulang sesuai loopCount
  const playAllSurahAyahs = async (surahNum: number, ayahs: SurahAyah[]) => {
    if (isPlayingAll) {
      stopMurotal();
      return;
    }

    stopMurotal();
    playAllCancelRef.current = false;
    setIsPlayingAll(true);

    const repeatsPerAyah = loopCount;

    for (let i = 0; i < ayahs.length; i++) {
      if (playAllCancelRef.current) break;

      const ayah = ayahs[i];
      if (!ayah.audioUrl) continue;

      const key = `${surahNum}-${ayah.number}`;
      setPlayingAyahKey(key);

      const el = document.getElementById(`ayah-card-${key}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      for (let rep = 0; rep < repeatsPerAyah; rep++) {
        if (playAllCancelRef.current) break;

        setRemainingLoops(repeatsPerAyah - 1 - rep);

        const playedOk = await new Promise<boolean>((resolve) => {
          const audio = new Audio(ayah.audioUrl);
          audioRef.current = audio;

          audio.onended = () => resolve(true);
          audio.onerror = () => resolve(false);

          audio.play().catch(() => resolve(false));
        });

        if (!playedOk || playAllCancelRef.current) {
          if (!playedOk && !playAllCancelRef.current) {
            onShowToast(`Audio ayat ${ayah.number} tidak dapat diputar`);
          }
          playAllCancelRef.current = true;
          break;
        }
      }
    }

    if (!playAllCancelRef.current) {
      onShowToast('Alhamdulillah, selesai memutar seluruh surat');
    }

    setPlayingAyahKey(null);
    setRemainingLoops(0);
    setIsPlayingAll(false);
  };

  return (
    <section className="space-y-4">
      {/* KONTROL SURAT, LOOP HAFALAN & PUTAR SEMUA */}
      <div className="rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {JUZ_AMMA_SURAHS.map((s) => {
            const active = s.number === selectedSurahNum;
            return (
              <button
                key={s.number}
                type="button"
                onClick={() => handleSelectSurah(s.number)}
                className={`rounded-2xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#2F574D] text-white border-[#2F574D] shadow-2xs'
                    : 'bg-[#F8F7F4] text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {s.number}. {s.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100">
          {/* Pengatur Ulang Ayat & Mode Uji Hafalan */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#FAF8F6] border border-stone-200/80 rounded-2xl px-3 py-1.5">
              <Repeat className="h-3.5 w-3.5 text-stone-500" />
              <span className="text-xs font-medium text-stone-500">
                Ulang Ayat:
              </span>
              {([1, 3, 5] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  disabled={isPlayingAll}
                  onClick={() => setLoopCount(cnt)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                    loopCount === cnt
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-white text-stone-600'
                  }`}
                >
                  {cnt}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMemorizeMode((m) => !m);
                setRevealedAyahs({});
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                memorizeMode
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-[#FAF8F6] hover:bg-stone-100 border-stone-200/80 text-stone-700'
              }`}
            >
              {memorizeMode ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-amber-700" />
                  <span>Tampilkan Semua Ayat</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-stone-500" />
                  <span>Mode Uji Hafalan</span>
                </>
              )}
            </button>
          </div>

          {/* Tombol Putar Semua Ayat */}
          <button
            type="button"
            onClick={() =>
              playAllSurahAyahs(activeSurah.number, activeSurah.ayahs)
            }
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold shadow-xs transition-all cursor-pointer ${
              isPlayingAll
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-[#2F574D] hover:bg-[#23423A] text-white'
            }`}
          >
            {isPlayingAll ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Hentikan Semua</span>
              </>
            ) : (
              <>
                <ListMusic className="h-4 w-4" />
                <span>Putar Semua ({loopCount}x / ayat)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* HEADER SURAT AKTIF */}
      <div className="rounded-[26px] bg-gradient-to-r from-[#2F574D] to-[#477367] text-white p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold">
            Surat {activeSurah.name}
          </h2>
          <p className="text-xs text-white/85 mt-0.5">
            {activeSurah.meaning} • {activeSurah.ayahCount} Ayat
            {isPlayingAll &&
              ` • Sedang memutar otomatis (${loopCount}x per ayat)`}
          </p>
        </div>
        <span
          dir="rtl"
          lang="ar"
          className="font-arabic-naskh text-3xl sm:text-5xl font-bold leading-normal"
        >
          {activeSurah.arabicName}
        </span>
      </div>

      {/* DAFTAR AYAT */}
      <div className="space-y-3">
        {activeSurah.ayahs.map((ayah) => {
          const key = `${activeSurah.number}-${ayah.number}`;
          const isPlaying = playingAyahKey === key;
          const isHidden = memorizeMode && !revealedAyahs[key];

          return (
            <div
              id={`ayah-card-${key}`}
              key={ayah.number}
              className={`rounded-[26px] border p-5 space-y-3 transition-all ${
                isPlaying
                  ? 'bg-[#F3F8F5] border-[#2F574D] ring-2 ring-[#2F574D]/20 shadow-xs'
                  : 'bg-white border-stone-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      isPlaying
                        ? 'bg-[#2F574D] text-white'
                        : 'bg-[#EBF3EF] text-[#23423A]'
                    }`}
                  >
                    {ayah.number}
                  </span>

                  {isPlaying && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold">
                      <Volume2 className="h-3 w-3 animate-pulse" />
                      <span>
                        Bacaan ke-{loopCount - remainingLoops} dari {loopCount}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {memorizeMode && (
                    <button
                      type="button"
                      onClick={() => toggleRevealAyah(key)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F6] hover:bg-stone-100 border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 cursor-pointer"
                    >
                      {isHidden ? (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[#2F574D]" />
                          <span>Intip Ayat</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#2F574D]" />
                          <span>Sembunyikan</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => playAyahAudio(activeSurah.number, ayah)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      isPlaying
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#EBF3EF] text-[#23423A] hover:bg-[#DCECE4]'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>
                          Berhenti{' '}
                          {remainingLoops > 0 ? `(Sisa ${remainingLoops}x)` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>Putar Ayat ({loopCount}x)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isHidden ? (
                <div className="rounded-2xl bg-[#FAF8F6] border border-dashed border-stone-200 py-6 px-4 text-center space-y-1">
                  <p className="text-xs font-semibold text-stone-600">
                    Ayat {ayah.number} disembunyikan untuk menguji hafalan
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Dengarkan murotal atau ketuk &ldquo;Intip Ayat&rdquo; untuk
                    mencocokkan bacaan
                  </p>
                </div>
              ) : (
                <>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-right text-3xl sm:text-[38px] font-normal text-stone-900 leading-[2.4] pt-2"
                  >
                    {ayah.arabic}
                  </p>

                  <div className="pt-2 border-t border-stone-100 space-y-1">
                    <p className="text-xs font-semibold text-[#2F574D]">
                      {ayah.transliteration}
                    </p>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {ayah.translation}
                    </p>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}