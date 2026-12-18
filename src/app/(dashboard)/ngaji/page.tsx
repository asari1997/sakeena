'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import MushafModule from '@/components/ngaji/MushafModule';
import {
  ArrowLeft,
  BookOpenText,
  Check,
  CaretLeft,
  CaretRight,
  ClipboardText,
  SquaresFour,
  Microphone,
  SpeakerHigh,
  GraduationCap,
} from '@phosphor-icons/react';
import { HIJAIYAH_LETTERS, IQRA_CURRICULUM } from '@/components/ngaji/ngajiData';
import HijaiyahModule from '@/components/ngaji/HijaiyahModule';
import IqraModule from '@/components/ngaji/IqraModule';
import MakhrajModule from '@/components/ngaji/MakhrajModule';
import JuzAmmaModule from '@/components/ngaji/JuzAmmaModule';
import SetoranModule from '@/components/ngaji/SetoranModule';

export interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  role: string;
}

export type NgajiModuleId =
  | 'mushaf'
  | 'hijaiyah'
  | 'iqra'
  | 'makhraj'
  | 'juzamma'
  | 'setoran';

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

export default function RuangNgajiPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activeModule, setActiveModule] = useState<NgajiModuleId | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [masteredHijaiyahCount, setMasteredHijaiyahCount] = useState<number>(0);
  const [doneIqraCount, setDoneIqraCount] = useState<number>(0);
  const [setoranCount, setSetoranCount] = useState<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const refreshProgressSummary = useCallback((familyId: string) => {
    try {
      const rawHijaiyah = localStorage.getItem(
        `sakeena_ngaji_hijaiyah_${familyId}`
      );
      if (rawHijaiyah) {
        const parsed = JSON.parse(rawHijaiyah) as Record<string, boolean>;
        setMasteredHijaiyahCount(Object.values(parsed).filter(Boolean).length);
      }

      const rawIqra = localStorage.getItem(`sakeena_ngaji_iqra_${familyId}`);
      if (rawIqra) {
        const parsed = JSON.parse(rawIqra) as Record<string, boolean>;
        setDoneIqraCount(Object.values(parsed).filter(Boolean).length);
      }

      const rawSetoran = localStorage.getItem(
        `sakeena_ngaji_setoran_${familyId}`
      );
      if (rawSetoran) {
        const parsed = JSON.parse(rawSetoran) as unknown[];
        setSetoranCount(Array.isArray(parsed) ? parsed.length : 0);
      }
    } catch {
      // Abaikan jika localStorage kosong
    }
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    refreshProgressSummary(parsed.familyId);
  }, [refreshProgressSummary]);

  if (!profile) return null;

  const totalIqraRows = IQRA_CURRICULUM.reduce(
    (sum, j) => sum + j.rows.length,
    0
  );

  const formattedFamilyHeading = /^keluarga\s+/i.test(profile.familyName.trim())
    ? profile.familyName.trim()
    : `Keluarga ${profile.familyName.trim()}`;

  const MODULE_LIST: {
    id: NgajiModuleId;
    title: string;
    subtitle: string;
    progressLabel: string;
    icon: typeof SquaresFour;
  }[] = [
    {
      id: 'mushaf',
      title: 'Mushaf 30 Juz',
      subtitle: "Baca Al-Qur'an halaman standar Madinah (Utsmani)",
      progressLabel: '604 halaman • Bookmark',
      icon: BookOpenText,
    },
    {
      id: 'hijaiyah',
      title: 'Huruf Hijaiyah',
      subtitle: 'Pengenalan Alif sampai Ya beserta bunyi harakat',
      progressLabel: `${masteredHijaiyahCount}/${HIJAIYAH_LETTERS.length} hafal`,
      icon: SquaresFour,
    },
    {
      id: 'iqra',
      title: 'Iqra Interaktif',
      subtitle: 'Latihan membaca bertahap Jilid 1 hingga 6',
      progressLabel: `${doneIqraCount}/${totalIqraRows} baris lulus`,
      icon: GraduationCap,
    },
    {
      id: 'makhraj',
      title: 'Makharijul Huruf',
      subtitle: 'Ilustrasi posisi lidah, bibir, dan tenggorokan',
      progressLabel: '11 titik artikulasi',
      icon: Microphone,
    },
    {
      id: 'juzamma',
      title: 'Juz Amma & Hafalan',
      subtitle: 'Murotal per ayat dengan pengulangan & uji ingat',
      progressLabel: 'Audio + mode hafalan',
      icon: SpeakerHigh,
    },
    {
      id: 'setoran',
      title: 'Buku Setoran',
      subtitle: 'Catatan perkembangan bacaan & bintang anak',
      progressLabel: `${setoranCount} catatan`,
      icon: ClipboardText,
    },
  ];

  const currentModuleMeta = MODULE_LIST.find((m) => m.id === activeModule);

  return (
    <div className="max-w-4xl mx-auto pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TAMPILAN 1: LOBI MENU BERSIH */}
      {activeModule === null ? (
        <div className="space-y-6">
          {/* Hero Header */}
          <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Link
                  href="/beranda"
                  aria-label="Kembali ke Beranda"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 border border-white/15 text-white transition-colors shrink-0 mt-0.5"
                >
                  <ArrowLeft size={16} weight="bold" />
                </Link>
                <div>
                  <p className="text-xs text-white/80">
                    Pembelajaran Al-Qur&apos;an Keluarga
                  </p>
                  <h1 className="mt-0.5 text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Ruang Ngaji
                  </h1>
                  <p className="mt-0.5 text-xs text-white/80">
                    {formattedFamilyHeading} • Pilih materi untuk mulai belajar
                  </p>
                </div>
              </div>
            </div>

            {/* Ringkasan Progres 3 Metrik */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-1">
              <div className="rounded-2xl bg-white/12 border border-white/10 p-3 sm:p-4">
                <p className="text-[11px] text-white/80">Hijaiyah</p>
                <p className="mt-1 text-base sm:text-lg font-bold text-white tabular-nums">
                  {masteredHijaiyahCount}
                  <span className="text-xs font-normal text-white/75">
                    /{HIJAIYAH_LETTERS.length}
                  </span>
                </p>
              </div>

              <div className="rounded-2xl bg-white/12 border border-white/10 p-3 sm:p-4">
                <p className="text-[11px] text-white/80">Baris Iqra</p>
                <p className="mt-1 text-base sm:text-lg font-bold text-white tabular-nums">
                  {doneIqraCount}
                  <span className="text-xs font-normal text-white/75">
                    /{totalIqraRows}
                  </span>
                </p>
              </div>

              <div className="rounded-2xl bg-white/18 border border-white/15 p-3 sm:p-4">
                <p className="text-[11px] text-white/85">Setoran</p>
                <p className="mt-1 text-base sm:text-lg font-bold text-white tabular-nums">
                  {setoranCount}
                  <span className="text-xs font-normal text-white/80">
                    {' '}
                    catatan
                  </span>
                </p>
              </div>
            </div>
          </section>

          {/* Daftar 6 Menu Modul */}
          <nav
            aria-label="Daftar Modul Ngaji"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {MODULE_LIST.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setActiveModule(item.id);
                  }}
                  className="group flex items-center justify-between gap-4 rounded-[24px] bg-white hover:bg-[#FAF9F6] border border-stone-200/80 hover:border-[#8AB0A2] p-5 text-left transition-all cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF4F1] text-[#2F574D] shrink-0 group-hover:bg-[#3B665A] group-hover:text-white transition-colors">
                      <Icon size={22} weight="duotone" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-stone-800">
                        {item.title}
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                        {item.subtitle}
                      </p>
                      <span className="inline-block mt-2 rounded-full bg-[#F3F7F5] px-2.5 py-0.5 text-[11px] font-bold text-[#2F574D] tabular-nums">
                        {item.progressLabel}
                      </span>
                    </div>
                  </div>

                  <CaretRight
                    size={16}
                    weight="bold"
                    className="text-stone-300 group-hover:text-[#3B665A] group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        /* TAMPILAN 2: KANVAS BELAJAR FOKUS */
        <div className="space-y-4">
          {/* Top Bar Ringkas */}
          <header className="sticky top-2 z-20 flex items-center justify-between gap-3 rounded-full bg-white/95 backdrop-blur-md border border-stone-200/80 px-2.5 py-2 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setActiveModule(null);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F1] hover:bg-stone-200/70 px-3.5 py-1.5 text-xs font-bold text-stone-700 transition-colors cursor-pointer shrink-0"
            >
              <CaretLeft size={14} weight="bold" />
              <span>Menu</span>
            </button>

            <div className="text-center min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-stone-800 truncate">
                {currentModuleMeta?.title}
              </h1>
            </div>

            <select
              aria-label="Pindah modul belajar"
              value={activeModule}
              onChange={(e) => {
                triggerHaptic(6);
                setActiveModule(e.target.value as NgajiModuleId);
              }}
              className="rounded-full border border-stone-200 bg-[#F6F5F1] px-3 py-1.5 text-xs font-semibold text-stone-700 focus:outline-none cursor-pointer shrink-0"
            >
              {MODULE_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </header>

          {/* Konten Modul Aktif */}
          <main>
            {activeModule === 'mushaf' && (
              <MushafModule
                familyId={profile.familyId}
                onShowToast={showToast}
                onClose={() => setActiveModule(null)}
              />
            )}

            {activeModule === 'hijaiyah' && (
              <HijaiyahModule
                familyId={profile.familyId}
                onShowToast={showToast}
                onProgressChange={() => refreshProgressSummary(profile.familyId)}
              />
            )}

            {activeModule === 'iqra' && (
              <IqraModule
                familyId={profile.familyId}
                onShowToast={showToast}
                onProgressChange={() => refreshProgressSummary(profile.familyId)}
              />
            )}

            {activeModule === 'makhraj' && (
              <MakhrajModule onShowToast={showToast} />
            )}

            {activeModule === 'juzamma' && (
              <JuzAmmaModule onShowToast={showToast} />
            )}

            {activeModule === 'setoran' && (
              <SetoranModule
                familyId={profile.familyId}
                mentorName={profile.fullName}
                onShowToast={showToast}
                onProgressChange={() => refreshProgressSummary(profile.familyId)}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}