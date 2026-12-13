'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ListMusic,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  HIJAIYAH_LETTERS,
  HijaiyahLetterItem,
} from '@/components/ngaji/ngajiData';

interface HijaiyahModuleProps {
  familyId: string;
  onShowToast: (msg: string) => void;
  onProgressChange?: () => void;
}

type HarakatMode = 'base' | 'fathah' | 'kasrah' | 'dhammah';

const HARAKAT_TABS: { id: HarakatMode; label: string }[] = [
  { id: 'base', label: 'Huruf Asli' },
  { id: 'fathah', label: 'Fathah (a)' },
  { id: 'kasrah', label: 'Kasrah (i)' },
  { id: 'dhammah', label: 'Dhammah (u)' },
];

export default function HijaiyahModule({
  familyId,
  onShowToast,
  onProgressChange,
}: HijaiyahModuleProps) {
  const [harakatMode, setHarakatMode] = useState<HarakatMode>('fathah');
  const [selectedLetterId, setSelectedLetterId] = useState<string>(
    HIJAIYAH_LETTERS[0].id
  );
  const [speakingLetterId, setSpeakingLetterId] = useState<string | null>(null);
  const [isPlayingSequence, setIsPlayingSequence] = useState<boolean>(false);
  const [masteredMap, setMasteredMap] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sequenceCancelRef = useRef<boolean>(false);

  useEffect(() => {
    if (!familyId) return;
    try {
      const raw = localStorage.getItem(`sakeena_ngaji_hijaiyah_${familyId}`);
      if (raw) setMasteredMap(JSON.parse(raw));
    } catch {
      // Abaikan jika tidak valid
    }
  }, [familyId]);

  const stopAudio = useCallback(() => {
    sequenceCancelRef.current = true;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingLetterId(null);
    setIsPlayingSequence(false);
  }, []);

  useEffect(() => {
    return () => stopAudio();
  }, [stopAudio]);

  const getDisplayGlyph = (
    item: HijaiyahLetterItem,
    mode: HarakatMode
  ): { arabic: string; latin: string } => {
    if (mode === 'fathah') return item.fathah;
    if (mode === 'kasrah') return item.kasrah;
    if (mode === 'dhammah') return item.dhammah;
    return { arabic: item.letter, latin: item.name };
  };

  const speakLetterItem = useCallback(
    (
      item: HijaiyahLetterItem,
      modeOverride?: HarakatMode,
      onComplete?: () => void
    ) => {
      const activeMode = modeOverride || harakatMode;
      const glyph = getDisplayGlyph(item, activeMode);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      setSpeakingLetterId(item.id);

      if (activeMode === 'base' && item.audioBaseUrl) {
        const audio = new Audio(item.audioBaseUrl);
        audioRef.current = audio;
        audio.onended = () => {
          setSpeakingLetterId(null);
          onComplete?.();
        };
        audio.onerror = () => {
          setSpeakingLetterId(null);
          onComplete?.();
        };
        audio.play().catch(() => {
          setSpeakingLetterId(null);
          onComplete?.();
        });
        return;
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingLetterId(null);
        onComplete?.();
        return;
      }

      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith('ar')
      );

      const utterance = new SpeechSynthesisUtterance(
        arabicVoice ? glyph.arabic : glyph.latin
      );
      if (arabicVoice) {
        utterance.voice = arabicVoice;
        utterance.lang = arabicVoice.lang;
      } else {
        utterance.lang = 'id-ID';
      }
      utterance.rate = 0.85;
      utterance.pitch = 1.05;
      utterance.onend = () => {
        setSpeakingLetterId(null);
        onComplete?.();
      };
      utterance.onerror = () => {
        setSpeakingLetterId(null);
        onComplete?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [harakatMode]
  );

  const handleSelectAndPlay = (item: HijaiyahLetterItem) => {
    if (isPlayingSequence) stopAudio();
    setSelectedLetterId(item.id);
    speakLetterItem(item);
  };

  const handlePlayAllSequence = async () => {
    if (isPlayingSequence) {
      stopAudio();
      return;
    }

    stopAudio();
    sequenceCancelRef.current = false;
    setIsPlayingSequence(true);

    for (const item of HIJAIYAH_LETTERS) {
      if (sequenceCancelRef.current) break;
      setSelectedLetterId(item.id);

      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          setSpeakingLetterId(null);
          resolve();
        }, 1650);

        speakLetterItem(item, harakatMode, () => {
          clearTimeout(timer);
          setTimeout(resolve, 240);
        });
      });
    }

    if (!sequenceCancelRef.current) {
      onShowToast('Alhamdulillah, selesai melafalkan Alif sampai Ya');
    }
    setSpeakingLetterId(null);
    setIsPlayingSequence(false);
  };

  const toggleMasteredLetter = (letterId: string) => {
    if (!familyId) return;
    setMasteredMap((prev) => {
      const next = { ...prev, [letterId]: !prev[letterId] };
      localStorage.setItem(
        `sakeena_ngaji_hijaiyah_${familyId}`,
        JSON.stringify(next)
      );
      if (next[letterId]) onShowToast('Huruf ditandai sudah hafal');
      onProgressChange?.();
      return next;
    });
  };

  const handleResetProgress = () => {
    if (!familyId) return;
    setMasteredMap({});
    localStorage.removeItem(`sakeena_ngaji_hijaiyah_${familyId}`);
    onProgressChange?.();
    onShowToast('Progres hafalan Hijaiyah diatur ulang');
  };

  const selectedLetter = useMemo(
    () =>
      HIJAIYAH_LETTERS.find((l) => l.id === selectedLetterId) ||
      HIJAIYAH_LETTERS[0],
    [selectedLetterId]
  );

  const masteredCount = useMemo(
    () => Object.values(masteredMap).filter(Boolean).length,
    [masteredMap]
  );

  const activeGlyph = getDisplayGlyph(selectedLetter, harakatMode);
  const isSelectedMastered = Boolean(masteredMap[selectedLetter.id]);

  return (
    <section className="space-y-4">
      {/* BAR HARAKAT & KONTROL RINGKAS */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-white border border-stone-200/80 p-1">
          {HARAKAT_TABS.map((tab) => {
            const active = harakatMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={isPlayingSequence}
                onClick={() => setHarakatMode(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-[#2F574D] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayAllSequence}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              isPlayingSequence
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-white hover:bg-[#F3F8F5] border-stone-200/80 text-stone-700'
            }`}
          >
            {isPlayingSequence ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Berhenti</span>
              </>
            ) : (
              <>
                <ListMusic className="h-3.5 w-3.5 text-[#2F574D]" />
                <span>Putar Alif – Ya</span>
              </>
            )}
          </button>

          {masteredCount > 0 && (
            <button
              type="button"
              onClick={handleResetProgress}
              title="Atur ulang progres"
              className="p-2 rounded-2xl bg-white hover:bg-stone-100 border border-stone-200/80 text-stone-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* KARTU FOKUS HURUF AKTIF (Bersih & Terbuka) */}
      <div className="rounded-[28px] bg-white border border-stone-200/80 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5">
        <button
          type="button"
          onClick={() => speakLetterItem(selectedLetter)}
          className={`flex items-center gap-5 rounded-2xl px-5 py-3 transition-all cursor-pointer ${
            speakingLetterId === selectedLetter.id
              ? 'bg-[#EBF3EF] ring-2 ring-[#2F574D]/25'
              : 'bg-[#FAF9F6] hover:bg-[#F2F6F4]'
          }`}
        >
          <span
            dir="rtl"
            lang="ar"
            className="font-arabic text-6xl sm:text-7xl font-normal text-stone-900 leading-[1.6] select-none"
          >
            {activeGlyph.arabic}
          </span>
          <div className="text-left">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2F574D]">
              <Volume2 className="h-4 w-4" />
              <span>
                {selectedLetter.name} ({activeGlyph.latin})
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1 max-w-xs leading-relaxed">
              {selectedLetter.makhrajSummary}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 w-full sm:w-auto justify-between">
          <button
            type="button"
            onClick={() => toggleMasteredLetter(selectedLetter.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              isSelectedMastered
                ? 'bg-[#2F574D] text-white'
                : 'bg-[#F5F4F0] hover:bg-[#EBF3EF] text-stone-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{isSelectedMastered ? 'Sudah Hafal' : 'Tandai Hafal'}</span>
          </button>

          <span className="text-[11px] text-stone-400">
            Progres: {masteredCount}/{HIJAIYAH_LETTERS.length} huruf hafal
          </span>
        </div>
      </div>

      {/* PAPAN KOTAK HIJAIYAH RTL (Lapang & Tanpa Elemen Ramai) */}
      <div
        dir="rtl"
        lang="ar"
        className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-2.5 sm:gap-3"
      >
        {HIJAIYAH_LETTERS.map((item) => {
          const glyph = getDisplayGlyph(item, harakatMode);
          const isSelected = item.id === selectedLetter.id;
          const isSpeaking = item.id === speakingLetterId;
          const isMastered = Boolean(masteredMap[item.id]);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectAndPlay(item)}
              className={`relative rounded-[22px] border py-4 px-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                isSpeaking
                  ? 'bg-[#2F574D] text-white border-[#23423A] scale-[1.03] shadow-sm'
                  : isSelected
                  ? 'bg-[#EEF5F1] text-[#23423A] border-[#5D8A7B]'
                  : isMastered
                  ? 'bg-white text-stone-800 border-[#B4D1C6]'
                  : 'bg-white hover:bg-[#FAF9F6] text-stone-800 border-stone-200/75'
              }`}
            >
              {isMastered && (
                <span
                  className={`absolute top-2.5 left-2.5 h-1.5 w-1.5 rounded-full ${
                    isSpeaking ? 'bg-amber-300' : 'bg-[#3B665A]'
                  }`}
                />
              )}

              <span
                className={`font-arabic text-4xl sm:text-[42px] font-normal leading-[1.75] select-none ${
                  isSpeaking ? 'text-white' : 'text-stone-900'
                }`}
              >
                {glyph.arabic}
              </span>

              <span
                dir="ltr"
                className={`text-[11px] font-medium ${
                  isSpeaking
                    ? 'text-emerald-100'
                    : isSelected
                    ? 'text-[#2F574D] font-semibold'
                    : 'text-stone-400'
                }`}
              >
                {glyph.latin}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}