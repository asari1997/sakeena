'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import MushafModule from '@/components/ngaji/MushafModule';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Grid,
  Mic,
  Volume2,
} from 'lucide-react';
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

export default function RuangNgajiPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  // null = tampilkan Lobi Menu Bersih; terisi = tampilkan Kanvas Belajar Fokus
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
    icon: typeof Grid;
  }[] = [
    {
      id: 'mushaf',
      title: 'Mushaf 30 Juz',
      subtitle: 'Baca Al-Qur\'an halaman standar Madinah (Utsmani)',
      progressLabel: '604 halaman • Bookmark',
      icon: BookOpen,
    },
    {
      id: 'hijaiyah',
      title: 'Huruf Hijaiyah',
      subtitle: 'Pengenalan Alif sampai Ya beserta bunyi harakat',
      progressLabel: `${masteredHijaiyahCount}/${HIJAIYAH_LETTERS.length} hafal`,
      icon: Grid,
    },
    {
      id: 'iqra',
      title: 'Iqra Interaktif',
      subtitle: 'Latihan membaca bertahap Jilid 1 hingga 6',
      progressLabel: `${doneIqraCount}/${totalIqraRows} baris lulus`,
      icon: BookOpen,
    },
    {
      id: 'makhraj',
      title: 'Makharijul Huruf',
      subtitle: 'Ilustrasi posisi lidah, bibir, dan tenggorokan',
      progressLabel: '11 titik artikulasi',
      icon: Mic,
    },
    {
      id: 'juzamma',
      title: 'Juz Amma & Hafalan',
      subtitle: 'Murotal per ayat dengan pengulangan & uji ingat',
      progressLabel: 'Audio + mode hafalan',
      icon: Volume2,
    },
    {
      id: 'setoran',
      title: 'Buku Setoran',
      subtitle: 'Catatan perkembangan bacaan & bintang anak',
      progressLabel: `${setoranCount} catatan`,
      icon: ClipboardCheck,
    },
  ];

  const currentModuleMeta = MODULE_LIST.find((m) => m.id === activeModule);

  return (
    <div className="max-w-4xl mx-auto pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi Minimalis */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#23423A] text-white px-4 py-2 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TAMPILAN 1: LOBI MENU BERSIH (Ketika belum masuk ke modul) */}
      {activeModule === null ? (
        <div className="space-y-6 pt-1">
          {/* Header Tipis & Tenang */}
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/70">
            <div className="flex items-center gap-3">
              <Link
                href="/beranda"
                aria-label="Kembali ke Beranda"
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-50 transition-colors shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold text-stone-800 tracking-tight">
                  Ruang Ngaji
                </h1>
                <p className="text-xs text-stone-500">
                  {formattedFamilyHeading} • Pilih materi untuk mulai belajar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-stone-500 bg-white border border-stone-200/75 rounded-2xl px-4 py-2.5 self-start sm:self-center">
              <div>
                <span className="text-stone-400">Hijaiyah </span>
                <strong className="font-semibold text-stone-800">
                  {masteredHijaiyahCount}/{HIJAIYAH_LETTERS.length}
                </strong>
              </div>
              <span className="h-3.5 w-px bg-stone-200" />
              <div>
                <span className="text-stone-400">Iqra </span>
                <strong className="font-semibold text-stone-800">
                  {doneIqraCount}/{totalIqraRows}
                </strong>
              </div>
            </div>
          </header>

          {/* Daftar 5 Menu Modul yang Lapang & Jelas */}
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
                  onClick={() => setActiveModule(item.id)}
                  className="group flex items-center justify-between gap-4 rounded-[24px] bg-white hover:bg-[#FAF9F6] border border-stone-200/80 hover:border-[#8AB0A2] p-5 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF4F1] text-[#2F574D] shrink-0 group-hover:bg-[#2F574D] group-hover:text-white transition-colors">
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-stone-800">
                        {item.title}
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                        {item.subtitle}
                      </p>
                      <span className="inline-block mt-2 text-[11px] font-medium text-[#2F574D]">
                        {item.progressLabel}
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 text-stone-300 group-hover:text-[#2F574D] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        /* TAMPILAN 2: KANVAS BELAJAR FOKUS (Bebas Distraksi Menu) */
        <div className="space-y-4">
          {/* Top Bar Ringkas untuk Navigasi Kembali & Ganti Cepat Modul */}
          <header className="sticky top-2 z-20 flex items-center justify-between gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/80 px-3.5 py-2.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveModule(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5F4F0] hover:bg-stone-200/70 px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Menu Ngaji</span>
            </button>

            <div className="text-center min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-stone-800 truncate">
                {currentModuleMeta?.title}
              </h1>
            </div>

            {/* Pemilih Cepat Modul di Pojok Kanan agar tidak perlu bolak-balik jika ingin pindah */}
            <select
              aria-label="Pindah modul belajar"
              value={activeModule}
              onChange={(e) => setActiveModule(e.target.value as NgajiModuleId)}
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-stone-700 focus:outline-none cursor-pointer"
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