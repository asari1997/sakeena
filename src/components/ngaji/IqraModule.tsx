'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  List,
  Maximize2,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import {
  IQRA_CURRICULUM,
  IqraJilid,
  IqraRowItem,
} from '@/components/ngaji/ngajiData';

interface IqraModuleProps {
  familyId: string;
  onShowToast: (msg: string) => void;
  onProgressChange?: () => void;
}

type ViewMode = 'focus' | 'all';

export default function IqraModule({
  familyId,
  onShowToast,
  onProgressChange,
}: IqraModuleProps) {
  const [selectedJilid, setSelectedJilid] = useState<number>(1);
  const [completedRows, setCompletedRows] = useState<Record<string, boolean>>(
    {}
  );
  const [showLatinHint, setShowLatinHint] = useState<boolean>(true);
  // Default 'focus' agar anak fokus membaca 1 baris tanpa distraksi baris lain
  const [viewMode, setViewMode] = useState<ViewMode>('focus');
  const [focusRowIndex, setFocusRowIndex] = useState<number>(0);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!familyId) return;
    try {
      const saved = localStorage.getItem(`sakeena_ngaji_iqra_${familyId}`);
      if (saved) setCompletedRows(JSON.parse(saved));
    } catch {
      // Abaikan jika korup
    }
  }, [familyId]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingKey(null);
  }, []);

  useEffect(() => {
    return () => stopAudio();
  }, [stopAudio]);

  const activeJilid: IqraJilid = useMemo(() => {
    return (
      IQRA_CURRICULUM.find((j) => j.jilid === selectedJilid) ||
      IQRA_CURRICULUM[0]
    );
  }, [selectedJilid]);

  const handleSelectJilid = (jilidNumber: number) => {
    stopAudio();
    setSelectedJilid(jilidNumber);
    setFocusRowIndex(0);
  };

  const toggleRowDone = (rowId: string, autoAdvance = false) => {
    if (!familyId) return;
    setCompletedRows((prev) => {
      const nextValue = !prev[rowId];
      const next = { ...prev, [rowId]: nextValue };
      localStorage.setItem(
        `sakeena_ngaji_iqra_${familyId}`,
        JSON.stringify(next)
      );
      if (nextValue) {
        onShowToast('Baris ditandai lulus');
        if (
          autoAdvance &&
          viewMode === 'focus' &&
          focusRowIndex < activeJilid.rows.length - 1
        ) {
          setTimeout(() => setFocusRowIndex((i) => i + 1), 280);
        }
      }
      onProgressChange?.();
      return next;
    });
  };

  const handleResetJilidProgress = () => {
    if (!familyId) return;
    setCompletedRows((prev) => {
      const next = { ...prev };
      for (const row of activeJilid.rows) delete next[row.id];
      localStorage.setItem(
        `sakeena_ngaji_iqra_${familyId}`,
        JSON.stringify(next)
      );
      onProgressChange?.();
      onShowToast(`Progres ${activeJilid.title} diatur ulang`);
      return next;
    });
  };

  const speakGuideTip = (row: IqraRowItem) => {
    stopAudio();
    if (row.audioFile) {
      const audio = new Audio(row.audioFile);
      audioRef.current = audio;
      setSpeakingKey(`tip-${row.id}`);
      audio.onended = () => setSpeakingKey(null);
      audio.onerror = () => setSpeakingKey(null);
      audio.play().catch(() => setSpeakingKey(null));
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSpeakingKey(`tip-${row.id}`);
    const utterance = new SpeechSynthesisUtterance(row.tip);
    utterance.lang = 'id-ID';
    utterance.rate = 0.94;
    utterance.onend = () => setSpeakingKey(null);
    utterance.onerror = () => setSpeakingKey(null);
    window.speechSynthesis.speak(utterance);
  };

  const speakArabicSegment = (segmentText: string, segKey: string) => {
    stopAudio();
    const cleanText = segmentText.replace(/⬅/g, ' , ');

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSpeakingKey(segKey);
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith('ar')
    );

    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (arabicVoice) {
      utterance.voice = arabicVoice;
      utterance.lang = arabicVoice.lang;
    } else {
      utterance.lang = 'ar-SA';
    }
    utterance.rate = 0.8;
    utterance.onend = () => setSpeakingKey(null);
    utterance.onerror = () => setSpeakingKey(null);
    window.speechSynthesis.speak(utterance);
  };

  const jilidCompletedCount = useMemo(
    () => activeJilid.rows.filter((r) => completedRows[r.id]).length,
    [activeJilid, completedRows]
  );

  const displayedRows = useMemo(() => {
    if (viewMode === 'focus') {
      const safeIdx = Math.min(focusRowIndex, activeJilid.rows.length - 1);
      return [{ row: activeJilid.rows[safeIdx], originalIndex: safeIdx }];
    }
    return activeJilid.rows.map((row, idx) => ({ row, originalIndex: idx }));
  }, [viewMode, focusRowIndex, activeJilid]);

  return (
    <section className="space-y-4">
      {/* BAR PEMILIH JILID RINGKAS & KONTROL */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white border border-stone-200/80 p-1">
          {IQRA_CURRICULUM.map((item) => {
            const active = item.jilid === selectedJilid;
            return (
              <button
                key={item.jilid}
                type="button"
                onClick={() => handleSelectJilid(item.jilid)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F574D] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                Iqra {item.jilid}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() =>
              setViewMode((m) => (m === 'focus' ? 'all' : 'focus'))
            }
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200/80 px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
          >
            {viewMode === 'focus' ? (
              <>
                <List className="h-3.5 w-3.5 text-[#2F574D]" />
                <span>Lihat Semua Baris</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-[#2F574D]" />
                <span>Fokus 1 Baris</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowLatinHint((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200/80 px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
          >
            {showLatinHint ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-stone-400" />
                <span>Sembunyikan Latin</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-[#2F574D]" />
                <span>Tampilkan Latin</span>
              </>
            )}
          </button>

          {jilidCompletedCount > 0 && (
            <button
              type="button"
              onClick={handleResetJilidProgress}
              title={`Atur ulang progres ${activeJilid.title}`}
              className="p-2 rounded-2xl bg-white hover:bg-stone-100 border border-stone-200/80 text-stone-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* SUBHEADER JILID MINIMALIS */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-500">
        <div>
          <strong className="font-semibold text-stone-800">
            {activeJilid.subtitle}
          </strong>{' '}
          <span className="hidden sm:inline">— {activeJilid.focusSkill}</span>
        </div>
        <span>
          Lulus: <strong className="text-[#2F574D]">{jilidCompletedCount}</strong>/
          {activeJilid.rows.length} baris
        </span>
      </div>

      {/* KANVAS BACAAN */}
      <div className="space-y-3.5">
        {displayedRows.map(({ row, originalIndex }) => {
          const isDone = Boolean(completedRows[row.id]);
          const isTipSpeaking = speakingKey === `tip-${row.id}`;
          const colCount = row.arabicSegments.length;

          return (
            <div
              key={row.id}
              className={`rounded-[30px] border p-5 sm:p-8 transition-all space-y-5 ${
                isDone
                  ? 'bg-[#F5FAF7] border-[#96BCAE]'
                  : 'bg-white border-stone-200/80'
              }`}
            >
              {/* Baris Atas Minimalis */}
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span className="font-medium text-stone-500">
                  Baris {originalIndex + 1} dari {activeJilid.rows.length}
                </span>

                <button
                  type="button"
                  onClick={() => speakGuideTip(row)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    isTipSpeaking
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-[#F6F5F1] hover:bg-stone-200/70 text-stone-600'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#2F574D]" />
                  <span>Panduan Baca</span>
                </button>
              </div>

              {/* Kotak Bacaan Arab Besar & Lapang */}
              <div
                dir="rtl"
                lang="ar"
                className={`grid gap-3 py-2 ${
                  colCount <= 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : colCount === 3
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : colCount === 5
                    ? 'grid-cols-2 sm:grid-cols-5'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {row.arabicSegments.map((seg, sIdx) => {
                  const segKey = `${row.id}-seg-${sIdx}`;
                  const isSegSpeaking = speakingKey === segKey;

                  return (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => speakArabicSegment(seg, segKey)}
                      className={`font-arabic rounded-3xl border py-6 sm:py-8 px-3 text-center text-4xl sm:text-5xl font-normal leading-[2.1] select-none transition-all cursor-pointer ${
                        isSegSpeaking
                          ? 'bg-[#2F574D] text-white border-[#23423A] scale-[1.02]'
                          : 'bg-[#FAF9F6] hover:bg-[#F0F6F3] text-stone-900 border-stone-200/60'
                      }`}
                    >
                      {seg}
                    </button>
                  );
                })}
              </div>

              {/* Panduan Latin & Catatan */}
              <div className="text-center space-y-1.5">
                {showLatinHint && (
                  <p className="text-sm sm:text-base font-semibold text-[#2F574D]">
                    {row.latinGuide}
                  </p>
                )}
                <p className="text-xs text-stone-500 max-w-xl mx-auto">
                  {row.tip}
                </p>
              </div>

              {/* Tombol Evaluasi Orang Tua */}
              <div className="pt-2 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => toggleRowDone(row.id, true)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isDone
                      ? 'bg-[#2F574D] text-white'
                      : 'bg-[#EBF3EF] hover:bg-[#DCECE4] text-[#23423A]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isDone
                      ? 'Sudah Lulus Baris Ini'
                      : viewMode === 'focus' &&
                        focusRowIndex < activeJilid.rows.length - 1
                      ? 'Tandai Lulus & Lanjut'
                      : 'Tandai Lulus'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* NAVIGASI ANTAR BARIS (MODE FOKUS) */}
      {viewMode === 'focus' && (
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={focusRowIndex <= 0}
            onClick={() => {
              stopAudio();
              setFocusRowIndex((i) => Math.max(0, i - 1));
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-stone-200/80 px-4 py-2.5 text-xs font-semibold text-stone-700 disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Sebelumnya</span>
          </button>

          <div className="flex items-center gap-1.5">
            {activeJilid.rows.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                aria-label={`Baris ${idx + 1}`}
                onClick={() => {
                  stopAudio();
                  setFocusRowIndex(idx);
                }}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === focusRowIndex
                    ? 'w-6 bg-[#2F574D]'
                    : completedRows[r.id]
                    ? 'w-2 bg-[#8AB0A2]'
                    : 'w-2 bg-stone-300'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={focusRowIndex >= activeJilid.rows.length - 1}
            onClick={() => {
              stopAudio();
              setFocusRowIndex((i) =>
                Math.min(activeJilid.rows.length - 1, i + 1)
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-stone-200/80 px-4 py-2.5 text-xs font-semibold text-stone-700 disabled:opacity-35 cursor-pointer"
          >
            <span>Berikutnya</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}