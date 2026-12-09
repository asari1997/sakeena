'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  ArrowLeft,
  User,
  Home,
  Copy,
  Check,
  Wallet,
  Cloud,
  RefreshCw,
  Download,
  Upload,
  LogOut,
  MapPin,
  ShieldCheck,
  Users,
  Save,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode?: string;
  fullName: string;
  role: string;
}

interface CachedMember {
  id: string;
  full_name: string;
  role: string;
}

const ROLE_LABELS: Record<string, string> = {
  parent: 'Orang Tua',
  admin: 'Pengelola Keluarga',
  husband: 'Suami',
  wife: 'Istri',
  kid: 'Anak',
};

export default function PengaturanPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [familyNameInput, setFamilyNameInput] = useState('');
  const [locationInput, setLocationInput] = useState('Sleman, Yogyakarta');

  // Daftar anggota keluarga dari cache lokal
  const [members, setMembers] = useState<CachedMember[]>([]);

  // Konfigurasi Pos Anggaran
  const [allPockets] = useState<BudgetPocketConfig[]>(DEFAULT_BUDGET_POCKETS);
  const [activePocketKeys, setActivePocketKeys] = useState<string[]>([]);
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});

  // Status UI & Sinkronisasi
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string>('Tersimpan lokal');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    setFullNameInput(parsed.fullName || '');
    setFamilyNameInput(parsed.familyName || '');

    // Muat lokasi cuaca
    const savedLoc = localStorage.getItem(
      `sakeena_weather_location_${parsed.familyId}`
    );
    if (savedLoc) setLocationInput(savedLoc);

    // Muat anggota keluarga
    const cachedMembers = localStorage.getItem(
      `sakeena_members_${parsed.familyId}`
    );
    if (cachedMembers) {
      try {
        setMembers(JSON.parse(cachedMembers));
      } catch {
        // Abaikan jika JSON tidak valid
      }
    }

    // Muat pos anggaran aktif & limit nominalnya
    const currentActive = getFamilyActivePockets(parsed.familyId);
    setActivePocketKeys(currentActive.map((p) => p.key));

    const savedLimits = localStorage.getItem(
      `sakeena_pocket_limits_${parsed.familyId}`
    );
    const parsedLimits: Record<string, number> = savedLimits
      ? JSON.parse(savedLimits)
      : {};
    const mergedLimits: Record<string, number> = {};
    for (const p of DEFAULT_BUDGET_POCKETS) {
      mergedLimits[p.key] = parsedLimits[p.key] ?? p.defaultLimit;
    }
    setPocketLimits(mergedLimits);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  const totalMonthlyBudget = useMemo(() => {
    return allPockets
      .filter((p) => activePocketKeys.includes(p.key))
      .reduce((sum, p) => sum + Number(pocketLimits[p.key] || 0), 0);
  }, [allPockets, activePocketKeys, pocketLimits]);

  const handleCopyInviteCode = () => {
    if (!profile?.inviteCode) return;
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    showToast('Kode undangan keluarga tersalin');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSaveProfileAndLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !fullNameInput.trim()) return;

    const updatedProfile: MemberProfile = {
      ...profile,
      fullName: fullNameInput.trim(),
      familyName: familyNameInput.trim() || profile.familyName,
    };

    localStorage.setItem(
      'sakeena_member_profile',
      JSON.stringify(updatedProfile)
    );
    setProfile(updatedProfile);

    if (locationInput.trim()) {
      localStorage.setItem(
        `sakeena_weather_location_${profile.familyId}`,
        locationInput.trim()
      );
      localStorage.removeItem('sakeena_weather_cache');
    }

    showToast('Profil & pengaturan ruang tersimpan');
  };

  const handleTogglePocketActive = (key: string) => {
    setActivePocketKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) {
          showToast('Minimal satu pos anggaran harus aktif');
          return prev;
        }
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const handleLimitChange = (key: string, rawVal: string) => {
    const numeric = Number(rawVal.replace(/\D/g, '')) || 0;
    setPocketLimits((prev) => ({ ...prev, [key]: numeric }));
  };

  const handleSaveBudgetConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    localStorage.setItem(
      `sakeena_active_pockets_${profile.familyId}`,
      JSON.stringify(activePocketKeys)
    );
    localStorage.setItem(
      `sakeena_pocket_limits_${profile.familyId}`,
      JSON.stringify(pocketLimits)
    );

    showToast('Konfigurasi pagu & pos anggaran disimpan');
  };

  const handleManualSync = async () => {
    if (!profile || isSyncing) return;
    setIsSyncing(true);
    try {
      await syncEngine.syncAll(profile.familyId);
      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncText(`Tersinkron pukul ${nowTime}`);
      showToast('Sinkronisasi data selesai');
    } catch {
      setLastSyncText('Mode offline aktif');
      showToast('Data aman tersimpan di perangkat');
    } finally {
      setIsSyncing(false);
    }
  };

  // Ekspor seluruh data lokal (Dexie + Jurnal + Berdua + Pagu) ke JSON
  const handleExportBackup = async () => {
    if (!profile) return;
    try {
      const [shopping, transactions, activities] = await Promise.all([
        localDB.shopping_items.where('family_id').equals(profile.familyId).toArray(),
        localDB.transactions.where('family_id').equals(profile.familyId).toArray(),
        localDB.family_activities
          .where('family_id')
          .equals(profile.familyId)
          .toArray(),
      ]);

      const backupPayload = {
        app: 'Sakeena',
        exportedAt: new Date().toISOString(),
        familyId: profile.familyId,
        familyName: profile.familyName,
        localSettings: {
          pocketLimits,
          activePocketKeys,
          journal: JSON.parse(
            localStorage.getItem(`sakeena_journal_${profile.familyId}`) || '[]'
          ),
          berdua: JSON.parse(
            localStorage.getItem(`sakeena_berdua_${profile.familyId}`) || 'null'
          ),
        },
        database: {
          shopping_items: shopping,
          transactions,
          family_activities: activities,
        },
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStamp = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `cadangan-sakeena-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast('File cadangan JSON berhasil diunduh');
    } catch {
      showToast('Gagal membuat file cadangan');
    }
  };

  // Pulihkan data dari file JSON cadangan
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed?.app !== 'Sakeena' || !parsed?.database) {
          showToast('Format file cadangan tidak dikenali');
          return;
        }

        const { shopping_items, transactions, family_activities } =
          parsed.database;

        if (Array.isArray(shopping_items) && shopping_items.length > 0) {
          await localDB.shopping_items.bulkPut(
            shopping_items.map((item) => ({
              ...item,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }
        if (Array.isArray(transactions) && transactions.length > 0) {
          await localDB.transactions.bulkPut(
            transactions.map((tx) => ({
              ...tx,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }
        if (Array.isArray(family_activities) && family_activities.length > 0) {
          await localDB.family_activities.bulkPut(
            family_activities.map((act) => ({
              ...act,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }

        if (parsed.localSettings?.journal) {
          localStorage.setItem(
            `sakeena_journal_${profile.familyId}`,
            JSON.stringify(parsed.localSettings.journal)
          );
        }
        if (parsed.localSettings?.berdua) {
          localStorage.setItem(
            `sakeena_berdua_${profile.familyId}`,
            JSON.stringify(parsed.localSettings.berdua)
          );
        }

        showToast('Data berhasil dipulihkan');
      } catch {
        showToast('Gagal membaca file cadangan');
      }
    };
    reader.readAsText(file);
  };

  const handleLogout = () => {
    localStorage.removeItem('sakeena_member_profile');
    router.push('/beranda');
    router.refresh();
  };

  if (!profile) return null;

  const isKid = profile.role === 'kid';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="sm:text-right">
          <h1 className="text-xl sm:text-2xl font-semibold text-stone-800 tracking-tight">
            Pengaturan
          </h1>
          <p className="text-xs font-normal text-stone-500 mt-0.5">
            Kelola profil anggota, ruang keluarga, pos dana & cadangan data
          </p>
        </div>
      </div>

      {/* GRID UTAMA 2 KOLOM: Kiri (5 Kolom) & Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* KOLOM KIRI: Kartu Ruang Keluarga, Anggota, Sinkronisasi & Sesi */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          {/* Kartu Identitas Ruang Keluarga & Kode Undangan */}
          <section className="rounded-[26px] bg-gradient-to-br from-[#3B665A] to-[#527F72] text-white p-5 sm:p-6 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.25)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-normal text-white/90">
                  <Home className="h-3 w-3" />
                  Ruang Keluarga Aktif
                </span>
                <h2 className="mt-2 text-lg font-semibold text-white">
                  {profile.familyName}
                </h2>
                <p className="text-xs font-normal text-white/80 mt-0.5">
                  Masuk sebagai {profile.fullName} (
                  {ROLE_LABELS[profile.role] || profile.role})
                </p>
              </div>
            </div>

            {profile.inviteCode && (
              <div className="rounded-2xl bg-white/12 border border-white/15 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-normal text-white/75">
                    Kode Undangan Keluarga
                  </p>
                  <p className="text-sm font-semibold tracking-widest text-white mt-0.5">
                    {profile.inviteCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-3 py-2 text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Daftar Anggota Terdaftar */}
            {members.length > 0 && (
              <div className="pt-1 space-y-2">
                <p className="text-[11px] font-normal text-white/80 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span>Anggota Terhubung ({members.length})</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <span
                      key={m.id}
                      className="rounded-full bg-white/15 px-3 py-1 text-xs font-normal text-white"
                    >
                      {m.full_name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Kartu Status Sinkronisasi & Sesi */}
          <section className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <Cloud className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-stone-800">
                    Sinkronisasi Data
                  </h3>
                  <p className="text-[11px] font-normal text-stone-500">
                    {lastSyncText}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-3 py-2 text-xs font-medium text-stone-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-stone-100">
              {!confirmLogout ? (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200/90 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-4 py-2.5 text-xs font-medium text-stone-600 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar dari Perangkat Ini</span>
                </button>
              ) : (
                <div className="rounded-2xl bg-rose-50/70 border border-rose-200/80 p-3.5 space-y-2.5">
                  <p className="text-xs font-normal text-rose-900">
                    Anda perlu memasukkan kode undangan keluarga lagi untuk masuk kembali. Lanjutkan?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(false)}
                      className="rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-stone-600 border border-stone-200 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Ya, Keluar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* KOLOM KANAN: Pengaturan Profil, Pagu Anggaran & Cadangan Data */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Form Profil & Lokasi Cuaca */}
          <form
            onSubmit={handleSaveProfileAndLocation}
            className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <User className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Profil & Preferensi Beranda
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Nama tampilan anggota serta lokasi prakiraan cuaca harian
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Panggilan Anda
                </label>
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Ruang Keluarga
                </label>
                <input
                  type="text"
                  disabled={isKid}
                  value={familyNameInput}
                  onChange={(e) => setFamilyNameInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-stone-800 disabled:opacity-60 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Label Wilayah Cuaca Beranda
              </label>
              <div className="relative">
                <MapPin className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Misal: Sleman, Yogyakarta"
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] pl-10 pr-3.5 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Simpan Profil</span>
              </button>
            </div>
          </form>

          {/* 2. Konfigurasi Pos Anggaran Bulanan (Khusus Orang Tua) */}
          {!isKid && (
            <form
              onSubmit={handleSaveBudgetConfig}
              className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                    <Wallet className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-stone-800">
                      Pos & Pagu Anggaran Bulanan
                    </h2>
                    <p className="text-xs font-normal text-stone-500">
                      Pilih pos yang digunakan dan tentukan batas pagu bulanan
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F7F5F0] px-3 py-1.5 text-xs">
                  <span className="text-stone-500">Total Pagu: </span>
                  <strong className="font-semibold text-[#3B665A]">
                    Rp {totalMonthlyBudget.toLocaleString('id-ID')}
                  </strong>
                </div>
              </div>

              <div className="space-y-2.5">
                {allPockets.map((pocket) => {
                  const isActive = activePocketKeys.includes(pocket.key);
                  const limitVal = pocketLimits[pocket.key] ?? pocket.defaultLimit;

                  return (
                    <div
                      key={pocket.key}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-3.5 border transition-colors ${
                        isActive
                          ? 'bg-[#F8F7F4] border-stone-200/80'
                          : 'bg-stone-50/50 border-stone-100 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => handleTogglePocketActive(pocket.key)}
                          className="h-4 w-4 rounded border-stone-300 accent-[#3B665A] cursor-pointer"
                        />
                        <div>
                          <p className="text-sm font-medium text-stone-800">
                            {pocket.shortLabel}
                          </p>
                          <p className="text-[11px] font-normal text-stone-500">
                            {pocket.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <span className="text-xs font-normal text-stone-400">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!isActive}
                          value={limitVal.toLocaleString('id-ID')}
                          onChange={(e) =>
                            handleLimitChange(pocket.key, e.target.value)
                          }
                          className="w-32 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-right text-xs font-semibold text-stone-800 disabled:bg-stone-100 focus:border-[#4D7C72] focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Simpan Pagu Anggaran</span>
                </button>
              </div>
            </form>
          )}

          {/* 3. Cadangan & Pemulihan Data Lokal */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Cadangan & Pemulihan Data
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Unduh salinan transaksi, jurnal, dan kenangan berdua dalam format JSON
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-medium text-stone-800 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#3B665A]" />
                <span>Unduh Cadangan (.JSON)</span>
              </button>

              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-medium text-stone-800 transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4 text-stone-600" />
                <span>Pulihkan dari File Cadangan</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}