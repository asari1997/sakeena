'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { sanitizeSearchKeyword } from '@/lib/affiliate/linkBuilder';
import {
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Plus,
  ShoppingCart,
  CheckCircle2,
  Circle,
  Trash2,
  Check,
  X,
  PackageOpen,
  ArrowRight,
  CalendarDays,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

type MealSlot = 'Sarapan' | 'Makan Siang' | 'Makan Malam';
const MEAL_SLOTS: MealSlot[] = ['Sarapan', 'Makan Siang', 'Makan Malam'];

const COMMON_PANTRY_STAPLES = [
  'Beras 5kg',
  'Minyak Goreng 2L',
  'Telur Ayam 1kg',
  'Bawang Merah & Putih',
  'Kecap Manis',
  'Gula & Garam',
  'Saus Tiram',
  'Gas Elpiji',
];

// Helper untuk mendapatkan array 7 tanggal (Senin - Minggu) berdasarkan offset pekan
function getWeekDays(weekOffset: number) {
  const now = new Date();
  const currentDay = now.getDay(); // 0 = Minggu, 1 = Senin, ...
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);

  const dayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

    return {
      dateStr: `${yyyy}-${mm}-${dd}`,
      dayName: dayNames[idx],
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString('id-ID', { month: 'short' }),
    };
  });
}

export default function DapurCalendarPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  // State Modal Tambah Menu pada Tanggal Tertentu
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [mealSlot, setMealSlot] = useState<MealSlot>('Makan Siang');
  const [dishName, setDishName] = useState('');
  const [missingIngredients, setMissingIngredients] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];
  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const startDate = weekDays[0].dateStr;
  const endDate = weekDays[6].dateStr;

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) setProfile(JSON.parse(raw));
  }, []);

  const familyId = profile?.familyId || '';

  // Query Reaktif 1 Pekan Penuh (Senin - Minggu) dari IndexedDB Lokal
  const weeklyMeals = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.family_activities
        .where('family_id')
        .equals(familyId)
        .filter(
          (act) =>
            !act.deleted_at &&
            act.activity_type === 'meal_plan' &&
            act.scheduled_date >= startDate &&
            act.scheduled_date <= endDate
        )
        .toArray();
    },
    [familyId, startDate, endDate],
    []
  );

  // Query Reaktif Item Belanja Pos Dapur yang Sedang Aktif
  const activeKitchenCart = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter(
          (item) =>
            !item.deleted_at &&
            item.category === 'dapur' &&
            item.status !== 'purchased'
        )
        .toArray();
    },
    [familyId],
    []
  );

  const triggerToast = (message: string) => {
    setAddedFeedback(message);
    setTimeout(() => setAddedFeedback(null), 2500);
  };

  const pushIngredientToCart = async (rawIngredient: string) => {
    if (!profile || !rawIngredient.trim()) return;
    const cleanName = rawIngredient.trim();

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: cleanName,
      category: 'dapur',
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

    syncEngine.syncAll(profile.familyId);
    triggerToast(`"${cleanName}" masuk ke Keranjang Keluarga`);
  };

  const openAddModal = (dateStr: string, defaultSlot: MealSlot = 'Makan Siang') => {
    setModalDate(dateStr);
    setMealSlot(defaultSlot);
    setDishName('');
    setMissingIngredients('');
  };

  const handleSaveMealPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim() || !profile || !modalDate) return;

    const now = new Date().toISOString();
    const formattedTitle = missingIngredients.trim()
      ? `[${mealSlot}] ${dishName.trim()} | Bahan: ${missingIngredients.trim()}`
      : `[${mealSlot}] ${dishName.trim()}`;

    await localDB.family_activities.add({
      id: uuidv4(),
      family_id: profile.familyId,
      assigned_to: profile.memberId,
      title: formattedTitle,
      activity_type: 'meal_plan',
      scheduled_date: modalDate,
      is_completed: false,
      reward_points: 0,
      updated_at: now,
      deleted_at: null,
      sync_status: 'pending',
    });

    if (missingIngredients.trim()) {
      const items = missingIngredients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      for (const item of items) {
        await localDB.shopping_items.add({
          id: uuidv4(),
          family_id: profile.familyId,
          added_by: profile.memberId,
          item_name: item,
          category: 'dapur',
          quantity: 1,
          unit: 'pcs',
          estimated_price: 0,
          status: profile.role === 'kid' ? 'requested' : 'approved',
          marketplace_keyword: sanitizeSearchKeyword(item),
          is_restock_routine: false,
          updated_at: now,
          deleted_at: null,
          sync_status: 'pending',
        });
      }
      triggerToast(`Menu ditambahkan & ${items.length} bahan masuk Keranjang`);
    } else {
      triggerToast('Menu berhasil dijadwalkan');
    }

    setModalDate(null);
    syncEngine.syncAll(profile.familyId);
  };

  const handleToggleCooked = async (meal: LocalFamilyActivity) => {
    if (!profile) return;
    await localDB.family_activities.update(meal.id, {
      is_completed: !meal.is_completed,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleDeleteMeal = async (id: string) => {
    if (!profile) return;
    await localDB.family_activities.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const parseMealTitle = (rawTitle: string) => {
    const slotMatch = rawTitle.match(/^\[(Sarapan|Makan Siang|Makan Malam)\]\s*/);
    const slot = (slotMatch?.[1] as MealSlot) || 'Makan Siang';
    const withoutSlot = rawTitle.replace(
      /^\[(Sarapan|Makan Siang|Makan Malam)\]\s*/,
      ''
    );
    const [dish, ingredientsPart] = withoutSlot.split('| Bahan:');
    const ingredients = ingredientsPart
      ? ingredientsPart
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean)
      : [];

    return { slot, dish: dish.trim(), ingredients };
  };

  const slotBadgeColor = (slot: MealSlot) => {
    if (slot === 'Sarapan') return 'bg-amber-100 text-amber-800';
    if (slot === 'Makan Siang') return 'bg-teal-100 text-teal-800';
    return 'bg-indigo-100 text-indigo-800';
  };

  if (!profile) return null;

  return (
    <div className="space-y-6">
      {/* Notifikasi Toast */}
      {addedFeedback && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-teal-900 text-white px-4 py-3 text-xs font-semibold shadow-xl">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{addedFeedback}</span>
        </div>
      )}

      {/* Header Kalender Mingguan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 mb-1">
            <ChefHat className="h-3.5 w-3.5" />
            <span>Kalender Menu Keluarga</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Meal Plan Mingguan
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-stone-400" />
            <span>
              {weekDays[0].dayNumber} {weekDays[0].monthShort} –{' '}
              {weekDays[6].dayNumber} {weekDays[6].monthShort}
            </span>
          </p>
        </div>

        {/* Kontrol Navigasi Pekan */}
        <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1.5 rounded-2xl border border-stone-200/80 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            title="Pekan sebelumnya"
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-teal-700 hover:border-teal-300 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              weekOffset === 0
                ? 'bg-teal-700 text-white shadow-2xs'
                : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            Pekan Ini
          </button>

          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            title="Pekan berikutnya"
            className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-teal-700 hover:border-teal-300 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* GRID KALENDER 7 HARI (Senin - Minggu) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const isToday = day.dateStr === todayStr;
          const dayMeals = weeklyMeals
            .filter((m) => m.scheduled_date === day.dateStr)
            .sort((a, b) => {
              const order = { Sarapan: 1, 'Makan Siang': 2, 'Makan Malam': 3 };
              return (
                order[parseMealTitle(a.title).slot] -
                order[parseMealTitle(b.title).slot]
              );
            });

          return (
            <div
              key={day.dateStr}
              className={`flex flex-col rounded-2xl border transition-all min-h-[210px] ${
                isToday
                  ? 'bg-white border-teal-500 ring-2 ring-teal-500/15 shadow-sm'
                  : 'bg-white border-stone-200/80 shadow-2xs'
              }`}
            >
              {/* Header Kolom Hari */}
              <div
                className={`flex items-center justify-between px-3.5 py-2.5 border-b rounded-t-2xl ${
                  isToday
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-[#FAF8F5] text-stone-800 border-stone-100'
                }`}
              >
                <div>
                  <p className="text-xs font-bold leading-tight">{day.dayName}</p>
                  <p
                    className={`text-[11px] ${
                      isToday ? 'text-teal-100' : 'text-stone-500'
                    }`}
                  >
                    {day.dayNumber} {day.monthShort}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openAddModal(day.dateStr)}
                  title={`Tambah menu hari ${day.dayName}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    isToday
                      ? 'bg-white/20 text-white hover:bg-white/30'
                      : 'bg-white border border-stone-200 text-stone-600 hover:border-teal-500 hover:text-teal-700'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {/* Isi Kartu Menu pada Hari Tersebut */}
              <div className="flex-1 p-2.5 space-y-2">
                {dayMeals.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openAddModal(day.dateStr)}
                    className="w-full h-full min-h-[120px] rounded-xl border border-dashed border-stone-200/90 flex flex-col items-center justify-center gap-1 text-stone-400 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50/30 transition-colors cursor-pointer p-2"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="text-[11px] font-medium">Isi Menu</span>
                  </button>
                ) : (
                  dayMeals.map((meal) => {
                    const parsed = parseMealTitle(meal.title);
                    return (
                      <div
                        key={meal.id}
                        className="group rounded-xl bg-[#FAF8F5] p-2.5 border border-stone-200/70 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${slotBadgeColor(
                              parsed.slot
                            )}`}
                          >
                            {parsed.slot}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteMeal(meal.id)}
                            className="opacity-70 hover:opacity-100 text-stone-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleCooked(meal)}
                          className="flex items-start gap-1.5 text-left w-full cursor-pointer"
                        >
                          {meal.is_completed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-stone-300 shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-xs font-bold leading-snug ${
                              meal.is_completed
                                ? 'line-through text-stone-400'
                                : 'text-stone-800'
                            }`}
                          >
                            {parsed.dish}
                          </span>
                        </button>

                        {/* Tombol Mini Bahan -> Keranjang */}
                        {parsed.ingredients.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {parsed.ingredients.map((ing, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => pushIngredientToCart(ing)}
                                title="Masukkan ke keranjang belanja"
                                className="inline-flex items-center gap-0.5 rounded bg-white border border-stone-200 px-1.5 py-0.5 text-[10px] text-stone-600 hover:border-teal-500 hover:text-teal-700 cursor-pointer"
                              >
                                <ShoppingCart className="h-2.5 w-2.5 text-teal-600" />
                                <span className="truncate max-w-[90px]">{ing}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bagian Bawah: Restock Cepat Bahan Pokok & Pintasan Keranjang */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        <div className="lg:col-span-8 bg-white rounded-3xl p-5 border border-stone-200/80 shadow-xs">
          <div className="flex items-center gap-2 mb-1">
            <PackageOpen className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-stone-900">
              Restock Cepat Bahan Pokok Dapur
            </h2>
          </div>
          <p className="text-xs text-stone-500 mb-3.5">
            Ketuk bahan yang habis untuk langsung masuk ke Keranjang Keluarga.
          </p>

          <div className="flex flex-wrap gap-2">
            {COMMON_PANTRY_STAPLES.map((staple) => {
              const alreadyInCart = activeKitchenCart.some(
                (i) => i.item_name.toLowerCase() === staple.toLowerCase()
              );
              return (
                <button
                  key={staple}
                  type="button"
                  onClick={() => pushIngredientToCart(staple)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                    alreadyInCart
                      ? 'bg-teal-50 border-teal-200 text-teal-800'
                      : 'bg-[#FAF8F5] border-stone-200 text-stone-700 hover:border-teal-500 hover:bg-white'
                  }`}
                >
                  {alreadyInCart ? (
                    <Check className="h-3.5 w-3.5 text-teal-600" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-stone-400" />
                  )}
                  <span>{staple}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-teal-900 text-white rounded-3xl p-5 flex flex-col justify-between shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-teal-200">
                Antrean Belanja Dapur
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold">
                {activeKitchenCart.length} item
              </span>
            </div>
            <p className="mt-2 text-xs text-teal-100/80 leading-relaxed">
              Siap belanja mingguan? Checkout seluruh bahan dari kalender menu langsung ke Shopee atau Tokopedia.
            </p>
          </div>

          <Link
            href="/belanja"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white text-teal-900 py-2.5 px-4 text-xs font-bold hover:bg-teal-50 transition-colors"
          >
            <span>Buka Keranjang Belanja</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* MODAL TAMBAH MENU PADA TANGGAL TERPILIH */}
      {modalDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Jadwalkan Menu Masakan
                </h3>
                <p className="text-xs text-stone-500">
                  Tanggal:{' '}
                  {new Date(modalDate + 'T00:00:00').toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalDate(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMealPlan} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Waktu Makan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MEAL_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setMealSlot(slot)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        mealSlot === slot
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Nama Menu Masakan
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Contoh: Ayam Bakar Madu & Lalapan"
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Bahan yang Perlu Dibeli (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Pisahkan dengan koma, misal: Kecap manis, madu, timun"
                  value={missingIngredients}
                  onChange={(e) => setMissingIngredients(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-stone-400">
                  Otomatis ditambahkan ke daftar belanja keluarga.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalDate(null)}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 cursor-pointer"
                >
                  Simpan ke Kalender
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}