'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ListMusic,
  Mic,
  Pause,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  IQRA_CURRICULUM,
  JUZ_AMMA_SURAHS,
  MAKHRAJ_GUIDE,
  SurahAyah,
} from '@/components/ngaji/ngajiData';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

interface SetoranRecord {
  id: string;
  dateLabel: string;
  childName: string;
  materialTitle: string;
  mentorName: string;
  rating: 'Lancar' | 'Perlu Mengulang' | 'Bintang Hafalan';
  note: string;
}

type NgajiTab = 'iqra' | 'makhraj' | 'juzamma' | 'setoran';

export default function RuangNgajiPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activeTab, setActiveTab] = useState<NgajiTab>('iqra');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State Iqra 1-6
  const [selectedJilid, setSelectedJilid] = useState<number>(1);
  const [completedRows, setCompletedRows] = useState<Record<string, boolean>>({});
  const [showLatinHint, setShowLatinHint] = useState<boolean>(true);

  // State Juz Amma & Audio Player
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(1);
  const [loopCount, setLoopCount] = useState<1 | 3 | 5>(3);
  const [playingAyahKey, setPlayingAyahKey] = useState<string | null>(null);
  const [remainingLoops, setRemainingLoops] = useState<number>(0);
  const [isPlayingAll, setIsPlayingAll] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playAllCancelRef = useRef<boolean>(false);

  // State Catatan Setoran Orang Tua
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [childName, setChildName] = useState<string>('');
  const [materialTitle, setMaterialTitle] = useState<string>('Iqra 1 — Baris 1–3');
  const [rating, setRating] = useState<SetoranRecord['rating']>('Lancar');
  const [note, setNote] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const savedRows = localStorage.getItem(
      `sakeena_ngaji_iqra_${parsed.familyId}`
    );
    if (savedRows) {
      try {
        setCompletedRows(JSON.parse(savedRows));
      } catch {
        // Abaikan jika korup
      }
    }

    const savedSetoran = localStorage.getItem(
      `sakeena_ngaji_setoran_${parsed.familyId}`
    );
    if (savedSetoran) {
      try {
        setSetoranList(JSON.parse(savedSetoran));
      } catch {
        // Abaikan
      }
    }
  }, []);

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
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopMurotal]);

  const toggleIqraRowDone = (rowId: string) => {
    if (!profile) return;
    setCompletedRows((prev) => {
      const next = { ...prev, [rowId]: !prev[rowId] };
      localStorage.setItem(
        `sakeena_ngaji_iqra_${profile.familyId}`,
        JSON.stringify(next)
      );
      if (next[rowId]) {
        showToast('Baris latihan ditandai lulus oleh orang tua');
      }
      return next;
    });
  };

  const speakGuideTip = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'id-ID';
    u.rate = 0.94;
    window.speechSynthesis.speak(u);
  };

  // Putar satu ayat saja (sesuai loopCount)
  const playAyahAudio = (surahNum: number, ayah: SurahAyah) => {
    const key = `${surahNum}-${ayah.number}`;
    if (playingAyahKey === key && !isPlayingAll) {
      stopMurotal();
      return;
    }

    stopMurotal();

    if (!ayah.audioUrl) {
      showToast('File murotal belum tersedia pada ayat ini');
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
      showToast('Gagal memuat audio ayat');
    };

    audio.play().catch(() => {
      stopMurotal();
      showToast('Tidak dapat memutar audio murotal');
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

      // Gulir lembut ke ayat yang sedang dibaca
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
            showToast(`Audio ayat ${ayah.number} tidak dapat diputar`);
          }
          playAllCancelRef.current = true;
          break;
        }
      }
    }

    if (!playAllCancelRef.current) {
      showToast('Alhamdulillah, selesai memutar seluruh surat');
    }

    setPlayingAyahKey(null);
    setRemainingLoops(0);
    setIsPlayingAll(false);
  };

  const handleAddSetoran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !childName.trim() || !materialTitle.trim()) return;

    const nowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const newItem: SetoranRecord = {
      id: `setoran-${Date.now()}`,
      dateLabel: nowStr,
      childName: childName.trim(),
      materialTitle: materialTitle.trim(),
      mentorName: profile.fullName,
      rating,
      note: note.trim(),
    };

    const nextList = [newItem, ...setoranList];
    setSetoranList(nextList);
    localStorage.setItem(
      `sakeena_ngaji_setoran_${profile.familyId}`,
      JSON.stringify(nextList)
    );
    setNote('');
    showToast('Catatan setoran ngaji tersimpan');
  };

  const handleDeleteSetoran = (id: string) => {
    if (!profile) return;
    const nextList = setoranList.filter((item) => item.id !== id);
    setSetoranList(nextList);
    localStorage.setItem(
      `sakeena_ngaji_setoran_${profile.familyId}`,
      JSON.stringify(nextList)
    );
  };

  if (!profile) return null;

  const activeJilid =
    IQRA_CURRICULUM.find((j) => j.jilid === selectedJilid) || IQRA_CURRICULUM[0];
  const activeSurah =
    JUZ_AMMA_SURAHS.find((s) => s.number === selectedSurahNum) ||
    JUZ_AMMA_SURAHS[0];

  const totalIqraRows = IQRA_CURRICULUM.reduce(
    (sum, j) => sum + j.rows.length,
    0
  );
  const doneIqraRows = Object.values(completedRows).filter(Boolean).length;

  // Hindari duplikasi kata "Keluarga" jika familyName sudah diawali "Keluarga"
  const formattedFamilyHeading = /^keluarga\s+/i.test(profile.familyName.trim())
    ? profile.familyName.trim()
    : `Keluarga ${profile.familyName.trim()}`;

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#23423A] text-white px-4 py-2.5 text-xs font-medium shadow-lg">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER RUANG NGAJI */}
      <header className="rounded-[28px] bg-gradient-to-br from-[#23423A] via-[#2F574D] to-[#477367] text-white p-5 sm:p-7 shadow-[0_14px_34px_-12px_rgba(35,62,55,0.28)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Link
              href="/beranda"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-medium text-white transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Beranda</span>
            </Link>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-emerald-100 leading-snug">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-200" />
                <span>
                  &ldquo;Sebaik-baik kalian adalah yang belajar Al-Qur&apos;an dan
                  mengajarkannya&rdquo;
                </span>
              </span>
              <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight">
                Ruang Ngaji {formattedFamilyHeading}
              </h1>
              <p className="mt-0.5 text-xs text-white/85">
                Belajar Iqra 1–6 bertahap, makhraj huruf, dan hafalan Juz Amma
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-black/15 border border-white/15 px-4 py-2.5 text-right shrink-0">
            <p className="text-[11px] text-emerald-100/80">Progres Iqra</p>
            <p className="text-base sm:text-lg font-bold tabular-nums">
              {doneIqraRows} / {totalIqraRows} Baris Lulus
            </p>
          </div>
        </div>
      </header>

      {/* NAVIGASI 4 TAB UTAMA */}
      <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-2 rounded-[24px] border border-stone-200/80 shadow-xs">
        {[
          { id: 'iqra', label: 'Iqra 1 – 6', icon: BookOpen },
          { id: 'makhraj', label: 'Makhraj Huruf', icon: Mic },
          { id: 'juzamma', label: 'Juz Amma', icon: Volume2 },
          { id: 'setoran', label: 'Catatan Setoran', icon: ClipboardCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                stopMurotal();
                setActiveTab(tab.id as NgajiTab);
              }}
              className={`flex items-center justify-center gap-2 rounded-2xl py-3 px-3 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#2F574D] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-[#F8F7F4]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: KURIKULUM IQRA 1 - 6 */}
      {activeTab === 'iqra' && (
        <section className="space-y-4">
          {/* Pemilih Jilid 1 - 6 */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {IQRA_CURRICULUM.map((item) => {
              const active = item.jilid === selectedJilid;
              const jilidDone = item.rows.filter(
                (r) => completedRows[r.id]
              ).length;
              return (
                <button
                  key={item.jilid}
                  type="button"
                  onClick={() => setSelectedJilid(item.jilid)}
                  className={`rounded-2xl p-3 border text-center transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EBF3EF] border-[#2F574D] text-[#23423A] shadow-2xs'
                      : 'bg-white border-stone-200/80 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <p className="text-sm font-bold">{item.title}</p>
                  <p className="text-[11px] opacity-75 mt-0.5">
                    {jilidDone}/{item.rows.length} baris
                  </p>
                </button>
              );
            })}
          </div>

          {/* Kartu Header Jilid Aktif */}
          <div className="rounded-[26px] bg-white border border-stone-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-stone-800">
                {activeJilid.title}: {activeJilid.subtitle}
              </h2>
              <p className="text-xs text-[#2F574D] font-medium mt-0.5">
                Kunci bacaan: {activeJilid.focusSkill}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowLatinHint((s) => !s)}
              className="self-start sm:self-center rounded-xl bg-[#F8F7F4] border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              {showLatinHint ? 'Sembunyikan Latin' : 'Tampilkan Latin'}
            </button>
          </div>

          {/* Baris Latihan Membaca (Font Mushaf Utsmani: .font-arabic) */}
          <div className="space-y-3">
            {activeJilid.rows.map((row, index) => {
              const isDone = Boolean(completedRows[row.id]);
              return (
                <div
                  key={row.id}
                  className={`rounded-[26px] border p-5 transition-all ${
                    isDone
                      ? 'bg-[#F3F8F5] border-[#7EA698]'
                      : 'bg-white border-stone-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-bold text-stone-500">
                      Latihan Baris {index + 1}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakGuideTip(row.tip)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#FAF8F6] hover:bg-stone-100 border border-stone-200 px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#2F574D]" />
                        <span>Tips Baca</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleIqraRowDone(row.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isDone
                            ? 'bg-[#2F574D] text-white'
                            : 'bg-[#EBF3EF] text-[#23423A] hover:bg-[#DCECE4]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isDone ? 'Lulus' : 'Tandai Lulus'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Kotak Teks Arab RTL menggunakan .font-arabic (Scheherazade New) */}
                  <div
                    dir="rtl"
                    lang="ar"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-2"
                  >
                    {row.arabicSegments.map((seg, sIdx) => (
                      <div
                        key={sIdx}
                        className="font-arabic rounded-2xl bg-[#FAF8F6] border border-stone-200/70 py-4 px-3 text-center text-3xl sm:text-[42px] font-normal text-stone-900 leading-[2.1] select-none"
                      >
                        {seg}
                      </div>
                    ))}
                  </div>

                  {showLatinHint && (
                    <p className="mt-2.5 text-center text-xs sm:text-sm font-semibold text-[#2F574D]">
                      {row.latinGuide}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-stone-500 bg-[#FAF8F6] rounded-xl px-3 py-2">
                    💡 {row.tip}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: PANDUAN PELAFALAN MAKHRAJ HURUF */}
      {activeTab === 'makhraj' && (
        <section className="space-y-4">
          <div className="rounded-[24px] bg-[#EBF3EF] border border-[#C5DDD4] p-4 text-xs sm:text-sm text-[#23423A] leading-relaxed">
            Panduan tempat keluarnya huruf Hijaiyah (<strong>Makharijul Huruf</strong>)
            untuk membantu Ayah dan Ibu mencontohkan bunyi huruf yang tepat sebelum
            anak berlatih melafalkannya.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MAKHRAJ_GUIDE.map((item) => (
              <div
                key={item.id}
                className="rounded-[26px] bg-white border border-stone-200/80 p-5 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-lg bg-[#EBF3EF] text-[#2F574D] px-2.5 py-1 text-[11px] font-bold">
                      {item.articulationPoint}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-stone-800">
                      {item.name}
                    </h3>
                  </div>

                  {/* Gaya Naskh Klasik (.font-arabic-naskh / Amiri) untuk huruf utama */}
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic-naskh rounded-2xl bg-[#FAF8F6] border border-stone-200 px-4 py-2 text-3xl sm:text-4xl font-bold text-[#23423A] leading-normal"
                  >
                    {item.arabic}
                  </div>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed">
                  {item.pronunciationTip}
                </p>

                {/* Contoh harakat memakai .font-arabic (Mushaf Utsmani) */}
                <div
                  dir="rtl"
                  lang="ar"
                  className="flex flex-wrap items-center gap-2 pt-1"
                >
                  {item.examples.map((ex, i) => (
                    <span
                      key={i}
                      className="font-arabic rounded-xl bg-[#FAF8F6] border border-stone-200/80 px-3.5 py-1.5 text-2xl sm:text-3xl font-normal text-stone-800 leading-[1.9]"
                    >
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: JUZ AMMA & HAFALAN SURAT PENDEK */}
      {activeTab === 'juzamma' && (
        <section className="space-y-4">
          {/* Pemilih Surat, Pengulangan per Ayat & Putar Semua */}
          <div className="rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {JUZ_AMMA_SURAHS.map((s) => {
                  const active = s.number === selectedSurahNum;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => {
                        stopMurotal();
                        setSelectedSurahNum(s.number);
                      }}
                      className={`rounded-2xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#2F574D] text-white border-[#2F574D]'
                          : 'bg-[#F8F7F4] text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {s.number}. {s.name}
                    </button>
                  );
                })}
              </div>

              {/* Pengatur Loop per Ayat & Tombol Putar Semua */}
              <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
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
          </div>

          {/* Header Surat Aktif */}
          <div className="rounded-[26px] bg-gradient-to-r from-[#2F574D] to-[#477367] text-white p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold">
                Surat {activeSurah.name}
              </h2>
              <p className="text-xs text-white/80">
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

          {/* Daftar Ayat */}
          <div className="space-y-3">
            {activeSurah.ayahs.map((ayah) => {
              const key = `${activeSurah.number}-${ayah.number}`;
              const isPlaying = playingAyahKey === key;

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
                  <div className="flex items-center justify-between gap-2">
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
                            Bacaan ke-{loopCount - remainingLoops} dari{' '}
                            {loopCount}
                          </span>
                        </span>
                      )}
                    </div>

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
                            {remainingLoops > 0
                              ? `(Sisa ${remainingLoops}x)`
                              : ''}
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
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: CATATAN SETORAN ORANG TUA */}
      {activeTab === 'setoran' && (
        <section className="space-y-5">
          <form
            onSubmit={handleAddSetoran}
            className="rounded-[28px] bg-white border border-stone-200/80 p-5 sm:p-6 space-y-4 shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-bold text-stone-800">
                Catat Setoran Ngaji Anak
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Nama Anak
                </label>
                <input
                  type="text"
                  required
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="Misal: Kakak / Adik"
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Bacaan / Hafalan
                </label>
                <input
                  type="text"
                  required
                  value={materialTitle}
                  onChange={(e) => setMaterialTitle(e.target.value)}
                  placeholder="Misal: Iqra 2 Hal. 5 / Al-Ikhlas"
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Penilaian Pendamping
                </label>
                <select
                  value={rating}
                  onChange={(e) =>
                    setRating(e.target.value as SetoranRecord['rating'])
                  }
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-semibold text-stone-800 focus:bg-white focus:outline-none"
                >
                  <option value="Lancar">Lancar (Lanjut Halaman)</option>
                  <option value="Bintang Hafalan">Bintang Hafalan</option>
                  <option value="Perlu Mengulang">Perlu Mengulang Pelan</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan singkat orang tua (opsional, misal: sudah bagus panjang pendeknya)..."
                className="flex-1 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2F574D] hover:bg-[#23423A] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Catatan</span>
              </button>
            </div>
          </form>

          {/* Riwayat Setoran */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 px-1">
              Riwayat Setoran Keluarga ({setoranList.length})
            </h3>

            {setoranList.length === 0 ? (
              <div className="rounded-[24px] bg-white border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
                Belum ada catatan setoran. Setelah menyimak bacaan anak, catat
                perkembangannya di formulir atas.
              </div>
            ) : (
              setoranList.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl bg-white border border-stone-200/80 p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-stone-800">
                        {rec.childName}
                      </span>
                      <span className="text-xs text-stone-400">•</span>
                      <span className="text-xs font-semibold text-[#2F574D]">
                        {rec.materialTitle}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rec.rating === 'Perlu Mengulang'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#EBF3EF] text-[#23423A]'
                        }`}
                      >
                        {rec.rating}
                      </span>
                    </div>

                    {rec.note && (
                      <p className="text-xs text-stone-600">{rec.note}</p>
                    )}

                    <p className="text-[11px] text-stone-400">
                      Disimak oleh {rec.mentorName} • {rec.dateLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteSetoran(rec.id)}
                    title="Hapus catatan"
                    className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}