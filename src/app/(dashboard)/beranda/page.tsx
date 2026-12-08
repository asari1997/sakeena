'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { sanitizeSearchKeyword } from '@/lib/affiliate/linkBuilder';
import {
  ShoppingCart,
  Wallet,
  UtensilsCrossed,
  CalendarHeart,
  Copy,
  Check,
  Plus,
  ArrowRight,
  ExternalLink,
  Sparkles,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  fullName: string;
  role: string;
}

export default function BerandaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [quickItem, setQuickItem] = useState('');
  const [quickCategory, setQuickCategory] = useState('dapur');

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) setProfile(JSON.parse(raw));
  }, []);

  const familyId = profile?.familyId || '';
  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthPrefix = todayStr.slice(0, 7); // YYYY-MM

  // Query Reaktif dari IndexedDB Lokal (Instan & Offline-Ready)
  const activeShoppingItems = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const items = await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter((item) => !item.deleted_at && item.status !== 'purchased')
        .toArray();
      return items.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    },
    [familyId],
    []
  );

  const monthlyExpenses = useLiveQuery(
    async () => {
      if (!familyId) return 0;
      const txs = await localDB.transactions
        .where('family_id')
        .equals(familyId)
        .filter(
          (tx) =>
            !tx.deleted_at &&
            tx.type === 'expense' &&
            tx.transaction_date.startsWith(currentMonthPrefix)
        )
        .toArray();
      return txs.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    },
    [familyId, currentMonthPrefix],
    0
  );

  const todayActivities = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter((act) => !act.deleted_at && act.scheduled_date === todayStr)
        .toArray();
    },
    [familyId, todayStr],
    []
  );

  const handleCopyInviteCode = () => {
    if (!profile?.inviteCode) return;
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleQuickAddShopping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickItem.trim() || !profile) return;

    const cleanName = quickItem.trim();
    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: cleanName,
      category: quickCategory,
      quantity: 1,
      unit: 'pcs',
      estimated_price: 0,
      status: profile.role === 'kid' ? 'requested' : 'approved',
      marketplace_keyword: sanitizeSearchKeyword(cleanName),
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setQuickItem('');
    // Trigger push sync di latar belakang tanpa memblokir UI
    syncEngine.syncAll(profile.familyId);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Header Sapaan & Kartu Kode Undangan */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{profile.familyName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            {getGreeting()}, {profile.fullName}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Pantau kebutuhan rumah, anggaran, dan jadwal keluarga hari ini.
          </p>
        </div>

        {/* Widget Kode Undangan Keluarga */}
        {profile.inviteCode && (
          <div className="flex items-center justify-between md:justify-end gap-3 rounded-2xl bg-[#FAF8F5] px-4 py-3 border border-stone-200/80">
            <div>
              <p className="text-[11px] font-medium text-stone-500">
                Kode Undang Pasangan / Anak
              </p>
              <p className="text-base font-mono font-bold tracking-widest text-teal-800">
                {profile.inviteCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyInviteCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-stone-700 border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Tersalin</span>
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
      </div>

      {/* 3 Kartu Statistik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/belanja"
          className="group rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:border-teal-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-stone-400 group-hover:text-teal-700 group-hover:translate-x-0.5 transition-all" />
          </div>
          <p className="mt-4 text-xs font-medium text-stone-500">
            Daftar Kebutuhan Aktif
          </p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {activeShoppingItems.length}{' '}
            <span className="text-sm font-normal text-stone-500">item</span>
          </p>
        </Link>

        <Link
          href="/keuangan"
          className="group rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:border-amber-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Wallet className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-stone-400 group-hover:text-amber-700 group-hover:translate-x-0.5 transition-all" />
          </div>
          <p className="mt-4 text-xs font-medium text-stone-500">
            Pengeluaran Bulan Ini
          </p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            Rp {monthlyExpenses.toLocaleString('id-ID')}
          </p>
        </Link>

        <Link
          href="/keluarga"
          className="group rounded-2xl bg-white p-5 border border-stone-200/80 shadow-xs hover:border-rose-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <CalendarHeart className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-stone-400 group-hover:text-rose-700 group-hover:translate-x-0.5 transition-all" />
          </div>
          <p className="mt-4 text-xs font-medium text-stone-500">
            Agenda & Menu Hari Ini
          </p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {todayActivities.length}{' '}
            <span className="text-sm font-normal text-stone-500">kegiatan</span>
          </p>
        </Link>
      </div>

      {/* Grid 2 Kolom: Quick Add Kebutuhan & Ringkasan Keranjang */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Tambah Cepat Kebutuhan */}
        <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs h-fit">
          <h2 className="text-base font-bold text-stone-900">
            Catat Cepat Kebutuhan Rumah
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Otomatis tersimpan meski offline & sinkron ke HP pasangan.
          </p>

          <form onSubmit={handleQuickAddShopping} className="mt-4 space-y-3">
            <div>
              <input
                type="text"
                required
                placeholder="Misal: Beras 5kg, Minyak Goreng, Susu Anak..."
                value={quickItem}
                onChange={(e) => setQuickItem(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-xs font-semibold text-stone-700 focus:bg-white focus:border-teal-600 focus:outline-none"
              >
                <option value="dapur">Pos Dapur</option>
                <option value="anak">Pos Anak</option>
                <option value="rumah">Kebutuhan Rumah</option>
                <option value="kesehatan">Kesehatan</option>
              </select>

              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah</span>
              </button>
            </div>
          </form>
        </div>

        {/* Kolom Kanan: Antrean Keranjang Keluarga Terbaru */}
        <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Antrean Belanja Keluarga
              </h2>
              <p className="text-xs text-stone-500">
                5 kebutuhan terbaru yang menunggu dibeli
              </p>
            </div>
            <Link
              href="/belanja"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {activeShoppingItems.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-stone-200 p-8 text-center">
              <UtensilsCrossed className="h-7 w-7 text-stone-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-stone-700">
                Daftar kebutuhan masih kosong
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Tambahkan barang habis pakai di dapur atau titipan anak di kolom sebelah.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeShoppingItems.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl bg-[#FAF8F5] px-4 py-3 border border-stone-200/70"
                >
                  <div>
                    <p className="text-sm font-semibold text-stone-800">
                      {item.item_name}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-teal-700">
                        {item.category}
                      </span>
                      {item.status === 'requested' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Titipan Anak
                        </span>
                      )}
                    </div>
                  </div>
                  <Link
                    href="/belanja"
                    className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 border border-stone-200 hover:bg-teal-50 transition-colors"
                  >
                    Kelola
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}