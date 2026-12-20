'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import {
  localDB,
  LocalCatalogItem,
  LocalFamilyActivity,
  LocalPantryItem,
} from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { sanitizeShopeeKeyword } from '@/lib/affiliate/shopeeBuilder';
import { getLocalDateString } from '@/lib/utils/localDate';
import {
  MEAL_RECIPES_DB,
  MealRecipe,
  MealSlot,
  RecipeIngredient,
  TASTE_PREFERENCE_LABELS,
  TastePreference,
} from '@/config/mealDatabase';
import { DEFAULT_BUDGET_POCKETS } from '@/config/budgetPockets';
import {
  CaretLeft,
  CaretRight,
  Plus,
  ShoppingCart,
  CheckCircle,
  Circle,
  Trash,
  Check,
  X,
  Package,
  ArrowRight,
  CalendarBlank,
  MagicWand,
  Users,
  Sparkle,
  ArrowsClockwise,
  ListChecks,
  Clock,
  Wallet,
  Tag,
  Stack,
  Warning,
} from '@phosphor-icons/react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

interface AggregatedGroceryItem {
  name: string;
  totalQty: number;
  unit: string;
  packsNeeded: number;
  estimatedCost: number;
  unitPackPrice: number;
  priceSource: 'catalog' | 'estimate';
  matchedCatalog?: LocalCatalogItem;
  isStaple: boolean;
  count: number;
}

type PantryCategory = 'pokok' | 'protein' | 'sayur_buah' | 'bumbu' | 'lainnya';
type PantryStatus = 'tersedia' | 'menipis' | 'habis';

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

const PANTRY_CATEGORY_LABELS: Record<PantryCategory, string> = {
  pokok: 'Bahan Pokok',
  protein: 'Protein & Lauk',
  sayur_buah: 'Sayur & Buah',
  bumbu: 'Bumbu Dapur',
  lainnya: 'Lainnya',
};

function guessPantryCategory(name: string): PantryCategory {
  const lower = name.toLowerCase();
  if (/beras|minyak|tepung|gula|mie|bihun|gas|elpiji/.test(lower)) return 'pokok';
  if (/ayam|telur|ikan|daging|udang|tahu|tempe|susu/.test(lower)) return 'protein';
  if (/sayur|bayam|kangkung|tomat|cabai|wortel|buah|pisang|jeruk|apel|sawi|kubis/.test(lower))
    return 'sayur_buah';
  if (/bawang|kecap|garam|gula|saus|merica|lada|ketumbar|kunyit|jahe|santan|kaldu/.test(lower))
    return 'bumbu';
  return 'lainnya';
}

function getStatusFromItem(item: LocalPantryItem): PantryStatus {
  const label = (item.quantity_label || '').toLowerCase();
  if (!item.is_available) {
    return label.includes('menipis') ? 'menipis' : 'habis';
  }
  if (label.includes('menipis')) return 'menipis';
  return 'tersedia';
}

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function SwipeableSheet({
  open,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) setDragY(0);
  }, [open]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const diff = e.touches[0].clientY - startYRef.current;
    if (diff > 0) setDragY(diff);
  };

  const handleTouchEnd = () => {
    if (dragY > 95) {
      triggerHaptic(10);
      onClose();
    }
    setDragY(0);
    startYRef.current = null;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition:
            dragY > 0
              ? 'none'
              : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
        className={`w-full ${maxWidthClass} rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[88dvh] overflow-y-auto flex flex-col`}
      >
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex justify-center py-2 -mt-1 mb-2 touch-none cursor-grab active:cursor-grabbing shrink-0"
        >
          <div className="h-1.5 w-11 rounded-full bg-stone-300" />
        </div>
        {children}
      </div>
    </div>
  );
}

function getWeekDays(weekOffset: number) {
  const now = new Date();
  const currentDay = now.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);

  const dayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const shortNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

    return {
      dateStr: `${yyyy}-${mm}-${dd}`,
      dayName: dayNames[idx],
      shortName: shortNames[idx],
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString('id-ID', { month: 'short' }),
    };
  });
}

function findMatchingCatalogProduct(
  ing: Pick<RecipeIngredient, 'name' | 'catalogKeywords'>,
  catalogProducts: LocalCatalogItem[]
): LocalCatalogItem | undefined {
  const keywords = [ing.name.toLowerCase(), ...ing.catalogKeywords.map((k) => k.toLowerCase())];

  return catalogProducts.find((prod) => {
    const target = `${prod.name} ${prod.shopee_keyword}`.toLowerCase();
    return keywords.some((kw) => kw.length >= 3 && target.includes(kw));
  });
}

function calculateGroceriesAndCost(
  recipesWithCount: Array<{ recipe: MealRecipe; portions: number }>,
  manualIngredients: string[],
  catalogProducts: LocalCatalogItem[]
): AggregatedGroceryItem[] {
  const map = new Map<string, { ing: RecipeIngredient; totalQty: number; count: number }>();

  for (const { recipe, portions } of recipesWithCount) {
    for (const ing of recipe.ingredients) {
      const key = `${ing.name.toLowerCase()}_${ing.unit.toLowerCase()}`;
      const qtyForMeal = ing.qtyPerPerson * portions;
      const existing = map.get(key);
      if (existing) {
        existing.totalQty += qtyForMeal;
        existing.count += 1;
      } else {
        map.set(key, { ing, totalQty: qtyForMeal, count: 1 });
      }
    }
  }

  const results: AggregatedGroceryItem[] = [];

  for (const { ing, totalQty, count } of map.values()) {
    const roundedQty = Math.ceil(totalQty);
    const packsNeeded = Math.max(1, Math.ceil(roundedQty / (ing.packSize || 1)));
    const matchedCatalog = findMatchingCatalogProduct(ing, catalogProducts);

    const hasCatalogPrice = matchedCatalog && Number(matchedCatalog.estimated_price) > 0;
    const unitPackPrice = hasCatalogPrice
      ? Number(matchedCatalog.estimated_price)
      : ing.fallbackPackPrice;

    results.push({
      name: ing.name,
      totalQty: roundedQty,
      unit: ing.unit,
      packsNeeded,
      unitPackPrice,
      estimatedCost: packsNeeded * unitPackPrice,
      priceSource: hasCatalogPrice ? 'catalog' : 'estimate',
      matchedCatalog,
      isStaple: Boolean(ing.isStaple),
      count,
    });
  }

  for (const rawIng of manualIngredients) {
    const clean = rawIng.trim();
    if (!clean) continue;
    const matchedCatalog = catalogProducts.find((p) =>
      p.name.toLowerCase().includes(clean.toLowerCase())
    );
    const unitPackPrice =
      matchedCatalog && Number(matchedCatalog.estimated_price) > 0
        ? Number(matchedCatalog.estimated_price)
        : 15000;

    results.push({
      name: clean,
      totalQty: 1,
      unit: matchedCatalog?.default_unit || 'pcs',
      packsNeeded: 1,
      unitPackPrice,
      estimatedCost: unitPackPrice,
      priceSource: matchedCatalog ? 'catalog' : 'estimate',
      matchedCatalog,
      isStaple: false,
      count: 1,
    });
  }

  return results.sort((a, b) => b.estimatedCost - a.estimatedCost);
}

export default function DapurCalendarPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'menu' | 'stok'>('menu');
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [dayWindowStart, setDayWindowStart] = useState<number>(0);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [kitchenMonthlyLimit, setKitchenMonthlyLimit] = useState<number>(2000000);

  // State Filter & Form Stok Dapur (Cloud-synced via Dexie)
  const [stockFilter, setStockFilter] = useState<'all' | 'menipis_habis' | PantryCategory>('all');
  const [newStockName, setNewStockName] = useState('');
  const [newStockQty, setNewStockQty] = useState('');
  const [newStockCat, setNewStockCat] = useState<PantryCategory>('pokok');
  const [newStockStatus, setNewStockStatus] = useState<PantryStatus>('tersedia');

  // Preferensi Dapur Keluarga
  const [familyPortions, setFamilyPortions] = useState<number>(4);
  const [selectedTastes, setSelectedTastes] = useState<TastePreference[]>(['ramah_anak', 'tidak_pedas']);
  const [excludedKeywords, setExcludedKeywords] = useState<string>('');
  const [selectedSlots, setSelectedSlots] = useState<MealSlot[]>(['Sarapan', 'Makan Siang', 'Makan Malam']);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [excludeStaples, setExcludeStaples] = useState<boolean>(true);

  // Modal State
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [previewDraftMeals, setPreviewDraftMeals] = useState<
    Array<{ dateStr: string; dayName: string; slot: MealSlot; recipe: MealRecipe }>
  >([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [showWeeklyGroceriesModal, setShowWeeklyGroceriesModal] = useState<boolean>(false);
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [mealSlot, setMealSlot] = useState<MealSlot>('Makan Siang');
  const [dishName, setDishName] = useState('');
  const [missingIngredients, setMissingIngredients] = useState('');

  const todayStr = getLocalDateString();
  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const startDate = weekDays[0].dateStr;
  const endDate = weekDays[6].dateStr;

  const visibleDays = useMemo(
    () => weekDays.slice(dayWindowStart, dayWindowStart + 3),
    [weekDays, dayWindowStart]
  );

  useEffect(() => {
    const todayIdx = weekDays.findIndex((d) => d.dateStr === todayStr);
    if (todayIdx >= 0) {
      setDayWindowStart(Math.min(4, Math.max(0, todayIdx)));
    } else {
      setDayWindowStart(0);
    }
  }, [weekOffset, weekDays, todayStr]);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const savedLimits = localStorage.getItem(`sakeena_pocket_limits_${parsed.familyId}`);
    if (savedLimits) {
      const limitsMap = JSON.parse(savedLimits);
      const defaultDapur =
        DEFAULT_BUDGET_POCKETS.find((p) => p.key === 'dapur')?.defaultLimit || 2000000;
      setKitchenMonthlyLimit(limitsMap.dapur ?? defaultDapur);
    }

    const savedPref = localStorage.getItem(`sakeena_kitchen_pref_${parsed.familyId}`);
    if (savedPref) {
      try {
        const p = JSON.parse(savedPref);
        if (p.familyPortions) setFamilyPortions(p.familyPortions);
        if (Array.isArray(p.selectedTastes)) setSelectedTastes(p.selectedTastes);
        if (typeof p.excludedKeywords === 'string') setExcludedKeywords(p.excludedKeywords);
        if (Array.isArray(p.selectedSlots) && p.selectedSlots.length > 0) setSelectedSlots(p.selectedSlots);
      } catch {}
    }

    // Sinkronkan & dengarkan realtime agar stok dapur lintas akun selalu terbaru
    syncEngine.syncAll(parsed.familyId);
    syncEngine.subscribeRealtime(parsed.familyId);
  }, []);

  const familyId = profile?.familyId || '';

  // Stok Dapur langsung dari Dexie (tersinkron ke Supabase lintas akun satu keluarga)
  const pantryItems = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const rows = await localDB.pantry_items
        .where('family_id')
        .equals(familyId)
        .filter((item) => !item.deleted_at)
        .toArray();
      return rows.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
    },
    [familyId],
    []
  );

  const catalogProducts = useLiveQuery(
    async () =>
      await localDB.catalog_items
        .filter((item) => item.item_type === 'product')
        .toArray(),
    [],
    []
  );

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

  const purchasedKitchenItems = useLiveQuery(
    async () => {
      if (!familyId) return [];
      return await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter(
          (item) =>
            !item.deleted_at &&
            item.category === 'dapur' &&
            item.status === 'purchased'
        )
        .toArray();
    },
    [familyId],
    []
  );

  const triggerToast = (message: string) => {
    setAddedFeedback(message);
    setTimeout(() => setAddedFeedback(null), 2600);
  };

  // Tarik riwayat belanja dapur ("purchased") -> simpan ke localDB.pantry_items + sync ke Supabase
  const handleSyncPurchasedToPantry = async () => {
    triggerHaptic(10);
    if (!profile || purchasedKitchenItems.length === 0) {
      triggerToast('Belum ada riwayat pembelian dapur');
      return;
    }

    const now = new Date().toISOString();
    let addedCount = 0;

    for (const item of purchasedKitchenItems) {
      const existing = pantryItems.find(
        (p) => p.name.toLowerCase() === item.item_name.toLowerCase()
      );
      const qtyLabel = `${item.quantity || 1} ${item.unit || 'pcs'}`.trim();

      if (existing) {
        await localDB.pantry_items.update(existing.id, {
          quantity_label: qtyLabel,
          is_available: true,
          updated_at: now,
          sync_status: 'pending',
        });
      } else {
        await localDB.pantry_items.add({
          id: uuidv4(),
          family_id: profile.familyId,
          name: item.item_name,
          quantity_label: qtyLabel,
          category: guessPantryCategory(item.item_name),
          is_available: true,
          updated_at: now,
          deleted_at: null,
          sync_status: 'pending',
        });
        addedCount += 1;
      }
    }

    await syncEngine.syncAll(profile.familyId);
    triggerToast(
      addedCount > 0
        ? `${addedCount} item baru masuk & tersinkron ke Stok Dapur`
        : 'Stok dapur diperbarui & tersinkron'
    );
  };

  const handlePrev3Days = () => {
    triggerHaptic(6);
    if (dayWindowStart > 0) {
      setDayWindowStart((s) => Math.max(0, s - 1));
    } else {
      setWeekOffset((w) => w - 1);
      setDayWindowStart(4);
    }
  };

  const handleNext3Days = () => {
    triggerHaptic(6);
    if (dayWindowStart < 4) {
      setDayWindowStart((s) => Math.min(4, s + 1));
    } else {
      setWeekOffset((w) => w + 1);
      setDayWindowStart(0);
    }
  };

  const parseMealTitle = (rawTitle: string) => {
    const slotMatch = rawTitle.match(/^\[(Sarapan|Makan Siang|Makan Malam)\]\s*/);
    const slot = (slotMatch?.[1] as MealSlot) || 'Makan Siang';
    const withoutSlot = rawTitle.replace(/^\[(Sarapan|Makan Siang|Makan Malam)\]\s*/, '');
    const [dish, ingredientsPart] = withoutSlot.split('| Bahan:');
    const ingredients = ingredientsPart
      ? ingredientsPart.split(',').map((i) => i.trim()).filter(Boolean)
      : [];

    return { slot, dish: dish.trim(), ingredients };
  };

  const aggregatedWeeklyGroceries = useMemo(() => {
    const matchedRecipes: Array<{ recipe: MealRecipe; portions: number }> = [];
    const manualList: string[] = [];

    for (const meal of weeklyMeals) {
      const parsed = parseMealTitle(meal.title);
      const found = MEAL_RECIPES_DB.find(
        (r) => r.name.toLowerCase() === parsed.dish.toLowerCase()
      );
      if (found) {
        matchedRecipes.push({ recipe: found, portions: familyPortions });
      } else {
        manualList.push(...parsed.ingredients);
      }
    }

    return calculateGroceriesAndCost(matchedRecipes, manualList, catalogProducts);
  }, [weeklyMeals, familyPortions, catalogProducts]);

  const filteredWeeklyGroceries = useMemo(() => {
    if (!excludeStaples) return aggregatedWeeklyGroceries;
    return aggregatedWeeklyGroceries.filter((item) => !item.isStaple);
  }, [aggregatedWeeklyGroceries, excludeStaples]);

  const weeklyTotalEstimatedCost = useMemo(
    () => filteredWeeklyGroceries.reduce((sum, i) => sum + i.estimatedCost, 0),
    [filteredWeeklyGroceries]
  );

  const lowStockCount = useMemo(
    () =>
      pantryItems.filter((i) => {
        const s = getStatusFromItem(i);
        return s === 'menipis' || s === 'habis';
      }).length,
    [pantryItems]
  );

  const filteredPantryItems = useMemo(() => {
    return pantryItems.filter((item) => {
      if (stockFilter === 'all') return true;
      if (stockFilter === 'menipis_habis') {
        const s = getStatusFromItem(item);
        return s === 'menipis' || s === 'habis';
      }
      return item.category === stockFilter;
    });
  }, [pantryItems, stockFilter]);

  const handleAddPantryStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newStockName.trim()) return;
    triggerHaptic(10);

    const baseQty = newStockQty.trim() || '1 porsi';
    const qtyLabel =
      newStockStatus === 'menipis' ? `${baseQty} (menipis)` : baseQty;

    await localDB.pantry_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      name: newStockName.trim(),
      quantity_label: qtyLabel,
      category: newStockCat,
      is_available: newStockStatus === 'tersedia',
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    setNewStockName('');
    setNewStockQty('');
    triggerToast('Item ditambahkan & disinkronkan ke keluarga');
  };

  const handleCyclePantryStatus = async (item: LocalPantryItem) => {
    if (!profile) return;
    triggerHaptic(8);
    const current = getStatusFromItem(item);
    const nextStatus: PantryStatus =
      current === 'tersedia'
        ? 'menipis'
        : current === 'menipis'
        ? 'habis'
        : 'tersedia';

    const cleanQty = (item.quantity_label || '1 porsi')
      .replace(/\s*\(menipis\)\s*/gi, '')
      .trim();

    await localDB.pantry_items.update(item.id, {
      quantity_label:
        nextStatus === 'menipis' ? `${cleanQty} (menipis)` : cleanQty,
      is_available: nextStatus === 'tersedia',
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
  };

  const handleDeletePantryStock = async (id: string) => {
    if (!profile) return;
    triggerHaptic(10);
    await localDB.pantry_items.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
    triggerToast('Item dihapus dari Stok Dapur');
  };

  const pickRecipeForSlot = (
    slot: MealSlot,
    usedRecipeIdsInWindow: string[]
  ): MealRecipe => {
    const bannedWords = excludedKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    let candidates = MEAL_RECIPES_DB.filter((r) => r.suitableSlots.includes(slot));

    if (bannedWords.length > 0) {
      const safeCandidates = candidates.filter((r) => {
        const haystack = `${r.name} ${r.ingredients.map((i) => i.name).join(' ')}`.toLowerCase();
        return !bannedWords.some((word) => haystack.includes(word));
      });
      if (safeCandidates.length > 0) candidates = safeCandidates;
    }

    const scored = candidates.map((r) => {
      const tasteMatches = r.tags.filter((t) => selectedTastes.includes(t)).length;
      const recentlyUsedPenalty = usedRecipeIdsInWindow.includes(r.id) ? -3 : 0;
      const jitter = Math.random() * 1.8;
      return { recipe: r, score: tasteMatches * 2 + recentlyUsedPenalty + jitter };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.recipe || MEAL_RECIPES_DB[0];
  };

  const buildDraftPlan = () => {
    const recentIds: string[] = [];
    const draft: Array<{ dateStr: string; dayName: string; slot: MealSlot; recipe: MealRecipe }> = [];

    for (const day of weekDays) {
      for (const slot of selectedSlots) {
        if (!overwriteExisting) {
          const alreadyHasSlot = weeklyMeals.some(
            (m) => m.scheduled_date === day.dateStr && parseMealTitle(m.title).slot === slot
          );
          if (alreadyHasSlot) continue;
        }
        const chosen = pickRecipeForSlot(slot, recentIds.slice(-4));
        recentIds.push(chosen.id);
        draft.push({ dateStr: day.dateStr, dayName: day.dayName, slot, recipe: chosen });
      }
    }
    setPreviewDraftMeals(draft);
  };

  useEffect(() => {
    if (showGeneratorModal) buildDraftPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGeneratorModal, selectedTastes, excludedKeywords, selectedSlots, overwriteExisting, weekOffset]);

  const draftCostSummary = useMemo(() => {
    const groceries = calculateGroceriesAndCost(
      previewDraftMeals.map((d) => ({ recipe: d.recipe, portions: familyPortions })),
      [],
      catalogProducts
    );
    const filtered = excludeStaples ? groceries.filter((g) => !g.isStaple) : groceries;
    const totalCost = filtered.reduce((sum, item) => sum + item.estimatedCost, 0);
    const catalogMatchedCount = filtered.filter((g) => g.priceSource === 'catalog').length;

    return { totalCost, itemCount: filtered.length, catalogMatchedCount };
  }, [previewDraftMeals, familyPortions, catalogProducts, excludeStaples]);

  const formatRecipeToActivityTitle = (slot: MealSlot, recipe: MealRecipe, portions: number) => {
    const mainIngs = recipe.ingredients
      .filter((i) => !i.isStaple)
      .map((i) => `${i.name} ${Math.ceil(i.qtyPerPerson * portions)}${i.unit}`)
      .join(', ');
    return mainIngs ? `[${slot}] ${recipe.name} | Bahan: ${mainIngs}` : `[${slot}] ${recipe.name}`;
  };

  const handleSaveGeneratedWeeklyPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    triggerHaptic(14);
    setIsGenerating(true);
    const now = new Date().toISOString();

    localStorage.setItem(
      `sakeena_kitchen_pref_${profile.familyId}`,
      JSON.stringify({ familyPortions, selectedTastes, excludedKeywords, selectedSlots })
    );

    if (overwriteExisting && weeklyMeals.length > 0) {
      for (const oldMeal of weeklyMeals) {
        await localDB.family_activities.update(oldMeal.id, {
          deleted_at: now,
          updated_at: now,
          sync_status: 'pending',
        });
      }
    }

    for (const item of previewDraftMeals) {
      await localDB.family_activities.add({
        id: uuidv4(),
        family_id: profile.familyId,
        assigned_to: profile.memberId,
        title: formatRecipeToActivityTitle(item.slot, item.recipe, familyPortions),
        activity_type: 'meal_plan',
        scheduled_date: item.dateStr,
        is_completed: false,
        reward_points: 0,
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      });
    }

    syncEngine.syncAll(profile.familyId);
    setIsGenerating(false);
    setShowGeneratorModal(false);

    if (previewDraftMeals.length > 0) {
      triggerToast(`${previewDraftMeals.length} menu tersusun`);
      setShowWeeklyGroceriesModal(true);
    } else {
      triggerToast('Semua slot sudah terisi');
    }
  };

  const handleSwapSingleMeal = async (meal: LocalFamilyActivity) => {
    if (!profile) return;
    triggerHaptic(8);
    const parsed = parseMealTitle(meal.title);
    const currentRecipe = MEAL_RECIPES_DB.find((r) => r.name.toLowerCase() === parsed.dish.toLowerCase());
    const nextRecipe = pickRecipeForSlot(parsed.slot, currentRecipe ? [currentRecipe.id] : []);

    await localDB.family_activities.update(meal.id, {
      title: formatRecipeToActivityTitle(parsed.slot, nextRecipe, familyPortions),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
    triggerToast(`Diganti ke "${nextRecipe.name}"`);
  };

  const pushGroceryItemToCart = async (item: AggregatedGroceryItem) => {
    if (!profile) return;
    triggerHaptic(10);

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: item.matchedCatalog ? item.matchedCatalog.name : item.name,
      category: 'dapur',
      quantity: item.packsNeeded,
      unit: item.matchedCatalog?.default_unit || 'pak',
      estimated_price: item.unitPackPrice,
      status: profile.role === 'kid' ? 'requested' : 'approved',
      marketplace_keyword: item.matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(item.name),
      affiliate_url: item.matchedCatalog?.shopee_affiliate_url || undefined,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    triggerToast(`"${item.name}" masuk Keranjang`);
  };

  const pushRawIngredientToCart = async (rawIngredient: string) => {
    if (!profile || !rawIngredient.trim()) return;
    triggerHaptic(8);
    const cleanName = rawIngredient.trim();
    const matchedCatalog = catalogProducts.find(
      (p) =>
        cleanName.toLowerCase().includes(p.name.toLowerCase()) ||
        p.name.toLowerCase().includes(cleanName.toLowerCase())
    );

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: cleanName,
      category: 'dapur',
      quantity: 1,
      unit: matchedCatalog?.default_unit || 'pcs',
      estimated_price: Number(matchedCatalog?.estimated_price || 0),
      status: profile.role === 'kid' ? 'requested' : 'approved',
      marketplace_keyword: matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(cleanName),
      affiliate_url: matchedCatalog?.shopee_affiliate_url || undefined,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    triggerToast(`"${cleanName}" masuk Keranjang`);
  };

  const handlePushAllWeeklyGroceries = async () => {
    if (!profile || filteredWeeklyGroceries.length === 0) return;
    triggerHaptic(14);
    const now = new Date().toISOString();
    let addedCount = 0;

    for (const item of filteredWeeklyGroceries) {
      const targetName = item.matchedCatalog ? item.matchedCatalog.name : item.name;
      const alreadyExists = activeKitchenCart.some(
        (c) =>
          c.item_name.toLowerCase() === targetName.toLowerCase() ||
          c.item_name.toLowerCase() === item.name.toLowerCase()
      );
      if (alreadyExists) continue;

      await localDB.shopping_items.add({
        id: uuidv4(),
        family_id: profile.familyId,
        added_by: profile.memberId,
        item_name: targetName,
        category: 'dapur',
        quantity: item.packsNeeded,
        unit: item.matchedCatalog?.default_unit || 'pak',
        estimated_price: item.unitPackPrice,
        status: profile.role === 'kid' ? 'requested' : 'approved',
        marketplace_keyword: item.matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(item.name),
        affiliate_url: item.matchedCatalog?.shopee_affiliate_url || undefined,
        is_restock_routine: false,
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      });
      addedCount += 1;
    }

    syncEngine.syncAll(profile.familyId);
    setShowWeeklyGroceriesModal(false);
    triggerToast(
      addedCount > 0
        ? `${addedCount} bahan masuk Keranjang`
        : 'Semua bahan sudah di Keranjang'
    );
  };

  const openAddModal = (dateStr: string, defaultSlot: MealSlot = 'Makan Siang') => {
    triggerHaptic(8);
    setModalDate(dateStr);
    setMealSlot(defaultSlot);
    setDishName('');
    setMissingIngredients('');
  };

  const handleSelectRecipePreset = (recipe: MealRecipe) => {
    triggerHaptic(6);
    setDishName(recipe.name);
    const ingStr = recipe.ingredients
      .filter((i) => !i.isStaple)
      .map((i) => `${i.name} ${Math.ceil(i.qtyPerPerson * familyPortions)}${i.unit}`)
      .join(', ');
    setMissingIngredients(ingStr);
  };

  const handleSaveMealPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim() || !profile || !modalDate) return;

    triggerHaptic(12);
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
      const items = missingIngredients.split(',').map((s) => s.trim()).filter(Boolean);
      for (const item of items) {
        await pushRawIngredientToCart(item);
      }
      triggerToast(`Menu & ${items.length} bahan masuk Keranjang`);
    } else {
      triggerToast('Menu dijadwalkan');
    }

    setModalDate(null);
    syncEngine.syncAll(profile.familyId);
  };

  const handleToggleCooked = async (meal: LocalFamilyActivity) => {
    if (!profile) return;
    triggerHaptic(8);
    await localDB.family_activities.update(meal.id, {
      is_completed: !meal.is_completed,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleDeleteMeal = async (id: string) => {
    if (!profile) return;
    triggerHaptic(10);
    await localDB.family_activities.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const toggleTastePref = (taste: TastePreference) => {
    triggerHaptic(6);
    setSelectedTastes((prev) =>
      prev.includes(taste) ? prev.filter((t) => t !== taste) : [...prev, taste]
    );
  };

  const toggleSlotPref = (slot: MealSlot) => {
    triggerHaptic(6);
    setSelectedSlots((prev) => {
      if (prev.includes(slot) && prev.length === 1) return prev;
      return prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot];
    });
  };

  const slotBadgeColor = (slot: MealSlot) => {
    if (slot === 'Sarapan') return 'bg-amber-50 text-amber-800';
    if (slot === 'Makan Siang') return 'bg-[#EBF3EF] text-[#2F5249]';
    return 'bg-stone-100 text-stone-700';
  };

  if (!profile) return null;

  const weeklyBudgetTarget = Math.round(kitchenMonthlyLimit / 4);

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {/* Notifikasi Toast */}
      {addedFeedback && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{addedFeedback}</span>
        </div>
      )}

      {/* 1. HERO HEADER */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-100/85">
              Perencana Dapur, Stok & Estimasi Belanja
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white tracking-tight">
              Dapur & Meal Plan
            </h1>
            <div className="text-xs sm:text-sm text-white/85 mt-1.5 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarBlank size={14} weight="bold" className="text-white/75" />
                {weekDays[0].dayNumber} {weekDays[0].monthShort} –{' '}
                {weekDays[6].dayNumber} {weekDays[6].monthShort}
              </span>
              <span className="text-white/40">•</span>
              <span className="inline-flex items-center gap-1 font-semibold text-white">
                <Users size={14} weight="bold" className="text-white/80" />
                {familyPortions} Porsi
              </span>
              {weeklyTotalEstimatedCost > 0 && (
                <>
                  <span className="text-white/40">•</span>
                  <button
                    type="button"
                    onClick={() => setShowWeeklyGroceriesModal(true)}
                    className="inline-flex items-center gap-1 font-semibold text-white bg-white/15 hover:bg-white/25 px-2.5 py-0.5 rounded-full border border-white/15 transition-colors cursor-pointer tabular-nums"
                  >
                    <Wallet size={13} weight="bold" className="text-emerald-200" />
                    <span>Est. Rp {weeklyTotalEstimatedCost.toLocaleString('id-ID')}</span>
                  </button>
                </>
              )}
              {lowStockCount > 0 && (
                <>
                  <span className="text-white/40">•</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('stok')}
                    className="inline-flex items-center gap-1 font-semibold text-amber-100 bg-amber-500/25 hover:bg-amber-500/35 px-2.5 py-0.5 rounded-full border border-amber-200/30 transition-colors cursor-pointer"
                  >
                    <Warning size={13} weight="fill" />
                    <span>{lowStockCount} menipis</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowGeneratorModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2.5 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <MagicWand size={15} weight="bold" />
              <span>Generate Menu</span>
            </button>

            {weeklyMeals.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setShowWeeklyGroceriesModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer active:scale-95"
              >
                <ListChecks size={15} weight="bold" />
                <span>Rekap ({filteredWeeklyGroceries.length})</span>
              </button>
            )}

            <div className="flex items-center gap-1 rounded-full bg-white/14 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                title="Pekan sebelumnya"
                className="p-1.5 rounded-full text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <CaretLeft size={14} weight="bold" />
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  weekOffset === 0 ? 'bg-white text-[#2F5249]' : 'text-white hover:bg-white/15'
                }`}
              >
                Pekan Ini
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                title="Pekan berikutnya"
                className="p-1.5 rounded-full text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <CaretRight size={14} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SWITCHER UTAMA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-full bg-white p-1 border border-stone-200/80 shadow-2xs">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setActiveTab('menu');
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'menu'
                ? 'bg-[#3B665A] text-white'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            <CalendarBlank size={14} weight="bold" />
            <span>Menu Sepekan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setActiveTab('stok');
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'stok'
                ? 'bg-[#3B665A] text-white'
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            <Stack size={14} weight="bold" />
            <span>Stok Dapur ({pantryItems.length})</span>
            {lowStockCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  activeTab === 'stok'
                    ? 'bg-amber-300 text-stone-900'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {lowStockCount}
              </span>
            )}
          </button>
        </div>

        <Link
          href="/belanja"
          className="inline-flex items-center gap-2 rounded-full bg-white border border-stone-200/80 hover:border-[#3B665A] px-4 py-2 text-xs font-bold text-[#2F5249] transition-colors active:scale-95"
        >
          <ShoppingCart size={15} weight="duotone" className="text-[#3B665A]" />
          <span>Antrean Dapur ({activeKitchenCart.length})</span>
          <ArrowRight size={14} weight="bold" />
        </Link>
      </div>

      {/* TAB 1: MENU MASAK */}
      {activeTab === 'menu' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-stone-200/80 px-4 py-3 shadow-2xs">
            <button
              type="button"
              onClick={handlePrev3Days}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#F6F5F1] hover:bg-[#EBF3EF] hover:border-[#8AB0A2] hover:text-[#2F5249] px-3.5 py-1.5 text-xs font-bold text-stone-700 transition-colors cursor-pointer active:scale-95"
            >
              <CaretLeft size={14} weight="bold" />
              <span>Prev</span>
            </button>

            <div className="text-center">
              <p className="text-xs sm:text-sm font-bold text-stone-800">
                {visibleDays[0]?.dayName}, {visibleDays[0]?.dayNumber} {visibleDays[0]?.monthShort} –{' '}
                {visibleDays[visibleDays.length - 1]?.dayName}, {visibleDays[visibleDays.length - 1]?.dayNumber}{' '}
                {visibleDays[visibleDays.length - 1]?.monthShort}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNext3Days}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#F6F5F1] hover:bg-[#EBF3EF] hover:border-[#8AB0A2] hover:text-[#2F5249] px-3.5 py-1.5 text-xs font-bold text-stone-700 transition-colors cursor-pointer active:scale-95"
            >
              <span>Next</span>
              <CaretRight size={14} weight="bold" />
            </button>
          </div>

          {/* DESKTOP: MATRIKS 3 HARI × WAKTU MAKAN */}
          <div className="hidden lg:block rounded-[26px] bg-white border border-stone-200/80 overflow-hidden shadow-2xs">
            <div className="grid grid-cols-[140px_repeat(3,minmax(0,1fr))] border-b border-stone-200/80 bg-[#F6F5F1]">
              <div className="px-5 py-4 flex items-center text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Waktu Makan
              </div>
              {visibleDays.map((day) => {
                const isToday = day.dateStr === todayStr;
                return (
                  <div
                    key={day.dateStr}
                    className={`px-5 py-3.5 border-l border-stone-200/70 flex items-center justify-between ${
                      isToday ? 'bg-[#3B665A] text-white' : 'text-stone-800'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold leading-tight">{day.dayName}</p>
                      <p className={`text-xs mt-0.5 ${isToday ? 'text-emerald-100' : 'text-stone-500'}`}>
                        {day.dayNumber} {day.monthShort}
                      </p>
                    </div>
                    {isToday && (
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                        Hari Ini
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {MEAL_SLOTS.map((slot, slotIdx) => (
              <div
                key={slot}
                className={`grid grid-cols-[140px_repeat(3,minmax(0,1fr))] ${
                  slotIdx < MEAL_SLOTS.length - 1 ? 'border-b border-stone-100' : ''
                }`}
              >
                <div className="px-5 py-5 bg-[#FCFBF9] flex flex-col justify-start">
                  <span
                    className={`inline-flex self-start rounded-full px-3 py-1 text-xs font-bold ${slotBadgeColor(
                      slot
                    )}`}
                  >
                    {slot}
                  </span>
                </div>

                {visibleDays.map((day) => {
                  const isToday = day.dateStr === todayStr;
                  const slotMeals = weeklyMeals.filter(
                    (m) => m.scheduled_date === day.dateStr && parseMealTitle(m.title).slot === slot
                  );

                  return (
                    <div
                      key={`${slot}-${day.dateStr}`}
                      className={`p-4 border-l border-stone-100 min-h-[140px] flex flex-col gap-2.5 ${
                        isToday ? 'bg-[#F4F8F6]/50' : 'bg-white'
                      }`}
                    >
                      {slotMeals.map((meal) => {
                        const parsed = parseMealTitle(meal.title);
                        return (
                          <div
                            key={meal.id}
                            className="group rounded-2xl bg-[#F6F5F1] hover:bg-[#F3F7F5] border border-stone-200/70 hover:border-[#8AB0A2] p-3.5 space-y-2 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleCooked(meal)}
                                className="flex items-start gap-2 text-left cursor-pointer"
                              >
                                {meal.is_completed ? (
                                  <CheckCircle size={18} weight="fill" className="text-[#3B665A] shrink-0 mt-0.5" />
                                ) : (
                                  <Circle size={18} weight="regular" className="text-stone-300 shrink-0 mt-0.5" />
                                )}
                                <span
                                  className={`text-sm font-bold leading-snug ${
                                    meal.is_completed ? 'line-through text-stone-400' : 'text-stone-800'
                                  }`}
                                >
                                  {parsed.dish}
                                </span>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleSwapSingleMeal(meal)}
                                  title="Acak ganti menu"
                                  className="p-1.5 rounded-full text-stone-400 hover:text-[#3B665A] hover:bg-white cursor-pointer"
                                >
                                  <ArrowsClockwise size={14} weight="bold" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMeal(meal.id)}
                                  title="Hapus menu"
                                  className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-white cursor-pointer"
                                >
                                  <Trash size={14} weight="bold" />
                                </button>
                              </div>
                            </div>

                            {parsed.ingredients.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {parsed.ingredients.map((ing, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => pushRawIngredientToCart(ing)}
                                    title={`Tambah ${ing} ke keranjang`}
                                    className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200/80 px-2.5 py-0.5 text-[11px] text-stone-600 hover:border-[#4D7C72] hover:text-[#3B665A] cursor-pointer"
                                  >
                                    <ShoppingCart size={11} weight="bold" className="text-[#3B665A]" />
                                    <span>{ing}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => openAddModal(day.dateStr, slot)}
                        className={`mt-auto w-full rounded-xl border border-dashed py-2 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          slotMeals.length === 0
                            ? 'h-full min-h-[88px] border-stone-200 text-stone-400 hover:border-[#4D7C72] hover:text-[#3B665A] hover:bg-[#F3F7F5]/60'
                            : 'border-transparent text-stone-400 hover:border-stone-300 hover:text-[#3B665A] hover:bg-stone-50'
                        }`}
                      >
                        <Plus size={14} weight="bold" />
                        <span>Tambah Menu</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* MOBILE / TABLET: 3 KARTU HARI */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {visibleDays.map((day) => {
              const isToday = day.dateStr === todayStr;
              const dayMeals = weeklyMeals
                .filter((m) => m.scheduled_date === day.dateStr)
                .sort((a, b) => {
                  const order = { Sarapan: 1, 'Makan Siang': 2, 'Makan Malam': 3 };
                  return order[parseMealTitle(a.title).slot] - order[parseMealTitle(b.title).slot];
                });

              return (
                <div
                  key={day.dateStr}
                  className={`flex flex-col rounded-[22px] border transition-colors ${
                    isToday ? 'bg-white border-[#4D7C72] ring-2 ring-[#4D7C72]/15' : 'bg-white border-stone-200/75'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between px-4 py-3 border-b rounded-t-[21px] ${
                      isToday ? 'bg-[#3B665A] text-white border-[#3B665A]' : 'bg-[#F6F5F1] text-stone-800 border-stone-100'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold leading-tight">{day.dayName}</p>
                      <p className={`text-xs ${isToday ? 'text-white/80' : 'text-stone-500'}`}>
                        {day.dayNumber} {day.monthShort}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openAddModal(day.dateStr)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer active:scale-90 ${
                        isToday
                          ? 'bg-white/20 text-white hover:bg-white/30'
                          : 'bg-white border border-stone-200/80 text-stone-600'
                      }`}
                    >
                      <Plus size={16} weight="bold" />
                    </button>
                  </div>

                  <div className="p-3 space-y-2.5">
                    {dayMeals.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => openAddModal(day.dateStr)}
                        className="w-full min-h-[88px] rounded-2xl border border-dashed border-stone-200/90 flex flex-col items-center justify-center gap-1 text-stone-400 hover:text-[#3B665A] cursor-pointer p-2"
                      >
                        <Plus size={16} weight="bold" />
                        <span className="text-xs font-medium">Isi Menu</span>
                      </button>
                    ) : (
                      dayMeals.map((meal) => {
                        const parsed = parseMealTitle(meal.title);
                        return (
                          <div
                            key={meal.id}
                            className="rounded-2xl bg-[#F6F5F1] p-3 border border-stone-200/60 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${slotBadgeColor(
                                  parsed.slot
                                )}`}
                              >
                                {parsed.slot}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSwapSingleMeal(meal)}
                                  className="text-stone-400 hover:text-[#3B665A] cursor-pointer p-1"
                                >
                                  <ArrowsClockwise size={14} weight="bold" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMeal(meal.id)}
                                  className="text-stone-400 hover:text-rose-600 cursor-pointer p-1"
                                >
                                  <Trash size={14} weight="bold" />
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleCooked(meal)}
                              className="flex items-start gap-2 text-left w-full cursor-pointer"
                            >
                              {meal.is_completed ? (
                                <CheckCircle size={18} weight="fill" className="text-[#3B665A] shrink-0 mt-0.5" />
                              ) : (
                                <Circle size={18} weight="regular" className="text-stone-300 shrink-0 mt-0.5" />
                              )}
                              <span
                                className={`text-xs sm:text-sm font-semibold leading-snug ${
                                  meal.is_completed ? 'line-through text-stone-400' : 'text-stone-800'
                                }`}
                              >
                                {parsed.dish}
                              </span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: DAFTAR STOK DAPUR (Tersinkron ke Supabase lintas akun satu keluarga) */}
      {activeTab === 'stok' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleAddPantryStock}
            className="lg:col-span-4 rounded-[26px] bg-white p-5 border border-stone-200/80 space-y-3.5 lg:sticky lg:top-6"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                <Plus size={16} weight="bold" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">Tambah Stok Dapur</h2>
                <p className="text-[11px] text-stone-500">Tersinkron ke seluruh anggota keluarga</p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Nama Bahan
              </label>
              <input
                type="text"
                required
                placeholder="Ayam Fillet, Santan, Cabai Rawit..."
                value={newStockName}
                onChange={(e) => setNewStockName(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] border border-stone-200 px-3.5 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Jumlah
                </label>
                <input
                  type="text"
                  placeholder="500 gr"
                  value={newStockQty}
                  onChange={(e) => setNewStockQty(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl bg-[#F6F5F1] border border-stone-200 px-3 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Status
                </label>
                <select
                  value={newStockStatus}
                  onChange={(e) => setNewStockStatus(e.target.value as PantryStatus)}
                  className="w-full min-h-[42px] rounded-2xl bg-[#F6F5F1] border border-stone-200 px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                >
                  <option value="tersedia">Tersedia</option>
                  <option value="menipis">Menipis</option>
                  <option value="habis">Habis</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Kategori
              </label>
              <select
                value={newStockCat}
                onChange={(e) => setNewStockCat(e.target.value as PantryCategory)}
                className="w-full min-h-[42px] rounded-2xl bg-[#F6F5F1] border border-stone-200 px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                {(Object.keys(PANTRY_CATEGORY_LABELS) as PantryCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {PANTRY_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-full bg-[#3B665A] hover:bg-[#31554B] text-xs font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
            >
              Simpan ke Stok
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { key: 'all', label: `Semua (${pantryItems.length})` },
                  { key: 'menipis_habis', label: `Menipis (${lowStockCount})` },
                  ...(Object.keys(PANTRY_CATEGORY_LABELS) as PantryCategory[]).map(
                    (k) => ({ key: k, label: PANTRY_CATEGORY_LABELS[k] })
                  ),
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStockFilter(f.key as typeof stockFilter)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      stockFilter === f.key
                        ? 'bg-[#3B665A] text-white'
                        : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {purchasedKitchenItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleSyncPurchasedToPantry}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] hover:bg-[#DCE9E3] text-[#2F5249] px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowsClockwise size={14} weight="bold" />
                  <span>Tarik Riwayat ({purchasedKitchenItems.length})</span>
                </button>
              )}
            </div>

            <div className="rounded-[26px] bg-white border border-stone-200/80 p-4 sm:p-5">
              {filteredPantryItems.length === 0 ? (
                <div className="text-center py-8 space-y-2.5">
                  <p className="text-xs text-stone-400">
                    Belum ada stok dapur pada filter ini.
                  </p>
                  {purchasedKitchenItems.length > 0 && stockFilter === 'all' && (
                    <button
                      type="button"
                      onClick={handleSyncPurchasedToPantry}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] hover:bg-[#DCE9E3] text-[#2F5249] px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <ArrowsClockwise size={14} weight="bold" />
                      <span>Tarik {purchasedKitchenItems.length} item dari Riwayat Belanja</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredPantryItems.map((item) => {
                    const status = getStatusFromItem(item);
                    const cat = (item.category in PANTRY_CATEGORY_LABELS
                      ? item.category
                      : 'lainnya') as PantryCategory;

                    const statusBadge =
                      status === 'tersedia'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                        : status === 'menipis'
                        ? 'bg-amber-50 text-amber-800 border-amber-200/70'
                        : 'bg-rose-50 text-rose-700 border-rose-200/70';

                    const inCart = activeKitchenCart.some(
                      (c) => c.item_name.toLowerCase() === item.name.toLowerCase()
                    );

                    const displayQty = (item.quantity_label || '1 porsi')
                      .replace(/\s*\(menipis\)\s*/gi, '')
                      .trim();

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-[#F6F5F1] border border-stone-200/70 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-stone-800">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-stone-500 mt-0.5">
                              {displayQty} • {PANTRY_CATEGORY_LABELS[cat]}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeletePantryStock(item.id)}
                            className="p-1.5 rounded-full text-stone-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer active:scale-90"
                            title="Hapus stok"
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCyclePantryStatus(item)}
                            title="Ketuk untuk ubah status"
                            className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold capitalize cursor-pointer active:scale-95 ${statusBadge}`}
                          >
                            {status}
                          </button>

                          {inCart ? (
                            <span className="text-[10.5px] font-semibold text-[#2F5249] bg-[#EBF3EF] px-2.5 py-1 rounded-full">
                              Di Keranjang
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => pushRawIngredientToCart(item.name)}
                              className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 hover:border-[#3B665A] px-2.5 py-1 text-[10.5px] font-bold text-[#3B665A] cursor-pointer active:scale-95"
                            >
                              <ShoppingCart size={12} weight="bold" />
                              <span>Restock</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. RESTOCK CEPAT BAHAN POKOK */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
        <div className="lg:col-span-8 rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75">
          <div className="flex items-center gap-2 mb-1">
            <Package size={18} weight="duotone" className="text-[#B08968]" />
            <h2 className="text-sm font-bold text-stone-900">
              Restock Cepat Bahan Pokok
            </h2>
          </div>
          <p className="text-xs text-stone-500 mb-3.5">
            Ketuk bahan yang habis untuk masuk ke Keranjang Keluarga.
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
                  onClick={() => pushRawIngredientToCart(staple)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                    alreadyInCart
                      ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#2F5249]'
                      : 'bg-[#F6F5F1] border-stone-200/80 text-stone-700 hover:border-[#8AB0A2] hover:bg-white'
                  }`}
                >
                  {alreadyInCart ? (
                    <Check size={14} weight="bold" className="text-[#3B665A]" />
                  ) : (
                    <Plus size={14} weight="bold" className="text-stone-400" />
                  )}
                  <span>{staple}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-[26px] bg-gradient-to-br from-[#2F5249] to-[#4A786B] text-white p-5 sm:p-6 flex flex-col justify-between shadow-[0_12px_28px_-12px_rgba(45,82,72,0.22)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/85">
                Antrean Belanja Dapur
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                {activeKitchenCart.length} item
              </span>
            </div>
            <p className="mt-2.5 text-xs text-white/80 leading-relaxed">
              Checkout bahan dari kalender menu maupun stok dapur.
            </p>
          </div>

          <Link
            href="/belanja"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#2F5249] py-2.5 px-4 text-xs font-bold hover:bg-[#F3F7F5] transition-colors active:scale-95"
          >
            <span>Buka Keranjang</span>
            <ArrowRight size={14} weight="bold" />
          </Link>
        </div>
      </div>

      {/* SHEET 1: GENERATE MENU PEKANAN */}
      <SwipeableSheet
        open={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
              <MagicWand size={18} weight="duotone" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Generator Menu
              </h3>
              <p className="text-xs text-stone-500">
                Susun menu 7 hari & hitung biaya otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGeneratorModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSaveGeneratedWeeklyPlan} className="mt-4 space-y-4">
          <div className="rounded-2xl bg-[#F3F7F5] border border-[#CFE2DB] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#3B665A]">
                  Perkiraan Belanja ({previewDraftMeals.length} Menu)
                </p>
                <p className="text-xl sm:text-2xl font-bold text-stone-900 mt-0.5 tabular-nums">
                  Rp {draftCostSummary.totalCost.toLocaleString('id-ID')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  buildDraftPlan();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 px-3 py-1.5 text-[11px] font-bold text-[#2F5249] hover:bg-stone-50 cursor-pointer active:scale-95"
              >
                <ArrowsClockwise size={13} weight="bold" />
                <span>Acak</span>
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-stone-600 flex-wrap gap-1">
              <span>
                {draftCostSummary.itemCount} bahan ({draftCostSummary.catalogMatchedCount} katalog)
              </span>
              <span
                className={`font-bold tabular-nums ${
                  draftCostSummary.totalCost <= weeklyBudgetTarget ? 'text-[#3B665A]' : 'text-rose-700'
                }`}
              >
                Pagu/pek: Rp {weeklyBudgetTarget.toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Jumlah Porsi
            </label>
            <div className="flex items-center gap-2">
              {[2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setFamilyPortions(num);
                  }}
                  className={`flex-1 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    familyPortions === num
                      ? 'bg-[#3B665A] text-white border-[#3B665A]'
                      : 'bg-[#F6F5F1] text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {num} Org
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Waktu Makan
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MEAL_SLOTS.map((slot) => {
                const active = selectedSlots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleSlotPref(slot)}
                    className={`py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EBF3EF] text-[#2F5249] border-[#8AB0A2]'
                        : 'bg-[#F6F5F1] text-stone-400 border-stone-200'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Selera Masakan
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TASTE_PREFERENCE_LABELS) as TastePreference[]).map((key) => {
                const info = TASTE_PREFERENCE_LABELS[key];
                const active = selectedTastes.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleTastePref(key)}
                    className={`p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EBF3EF]/80 border-[#4D7C72] text-[#2F5249]'
                        : 'bg-[#F6F5F1] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <p className="text-xs font-bold">{info.label}</p>
                    <p className="text-[10px] text-stone-500 mt-0.5">{info.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Pantangan (Opsional)
            </label>
            <input
              type="text"
              placeholder="udang, santan, ikan"
              value={excludedKeywords}
              onChange={(e) => setExcludedKeywords(e.target.value)}
              className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-xs text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeStaples}
                onChange={(e) => setExcludeStaples(e.target.checked)}
                className="rounded border-stone-300 accent-[#3B665A]"
              />
              <span>Kecualikan bumbu dasar (kecap, bawang, beras)</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="rounded border-stone-300 accent-[#3B665A]"
              />
              <span>Ganti jadwal menu pekan ini yang sudah ada</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white cursor-pointer disabled:opacity-60 active:scale-[0.98]"
          >
            <Sparkle size={16} weight="fill" />
            <span>{isGenerating ? 'Menyusun...' : 'Terapkan Menu'}</span>
          </button>
        </form>
      </SwipeableSheet>

      {/* SHEET 2: REKAP BAHAN & RINCIAN BIAYA */}
      <SwipeableSheet
        open={showWeeklyGroceriesModal}
        onClose={() => setShowWeeklyGroceriesModal(false)}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100 shrink-0">
          <div>
            <h3 className="text-base font-bold text-stone-900">
              Rincian Bahan Pekan Ini
            </h3>
            <p className="text-xs text-stone-500 tabular-nums">
              Est.{' '}
              <span className="font-bold text-[#3B665A]">
                Rp {weeklyTotalEstimatedCost.toLocaleString('id-ID')}
              </span>{' '}
              ({familyPortions} org)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowWeeklyGroceriesModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <div className="py-2.5 border-b border-stone-100 shrink-0">
          <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeStaples}
              onChange={(e) => setExcludeStaples(e.target.checked)}
              className="rounded border-stone-300 accent-[#3B665A]"
            />
            <span>Sembunyikan bumbu dasar dapur</span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2">
          {filteredWeeklyGroceries.length === 0 ? (
            <p className="text-xs text-stone-400 text-center py-8">
              Tidak ada daftar bahan yang perlu dibeli.
            </p>
          ) : (
            filteredWeeklyGroceries.map((item, idx) => {
              const targetName = item.matchedCatalog ? item.matchedCatalog.name : item.name;
              const inCart = activeKitchenCart.some(
                (c) =>
                  c.item_name.toLowerCase() === targetName.toLowerCase() ||
                  c.item_name.toLowerCase() === item.name.toLowerCase()
              );
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F5F1] px-3.5 py-2.5 border border-stone-200/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-bold text-stone-800 truncate">{targetName}</p>
                      {item.priceSource === 'catalog' && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 text-amber-800 px-2 py-0.5 text-[9px] font-bold">
                          <Tag size={9} weight="fill" />
                          Katalog
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-stone-500 mt-0.5 tabular-nums">
                      {item.totalQty} {item.unit} ({item.packsNeeded} pak) •{' '}
                      <span className="font-bold text-stone-700">
                        ~Rp {item.estimatedCost.toLocaleString('id-ID')}
                      </span>
                    </p>
                  </div>

                  {inCart ? (
                    <span className="text-[10px] font-bold text-[#2F5249] bg-[#EBF3EF] px-2.5 py-1 rounded-full shrink-0">
                      Di Keranjang
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pushGroceryItemToCart(item)}
                      className="rounded-full bg-white border border-stone-200 px-3 py-1 text-[11px] font-bold text-[#3B665A] hover:bg-[#F3F7F5] cursor-pointer shrink-0 active:scale-95"
                    >
                      + Keranjang
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={handlePushAllWeeklyGroceries}
          className="mt-2 w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 text-xs font-bold text-white cursor-pointer shrink-0 active:scale-[0.98]"
        >
          <ShoppingCart size={15} weight="bold" />
          <span className="tabular-nums">
            Masukkan Semua (~Rp {weeklyTotalEstimatedCost.toLocaleString('id-ID')})
          </span>
        </button>
      </SwipeableSheet>

      {/* SHEET 3: TAMBAH MENU MANUAL */}
      <SwipeableSheet
        open={Boolean(modalDate)}
        onClose={() => setModalDate(null)}
      >
        {modalDate && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Jadwalkan Menu
                </h3>
                <p className="text-xs text-stone-500">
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
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={20} weight="bold" />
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
                      className={`py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        mealSlot === slot
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-[#F6F5F1] text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Resep Cepat ({familyPortions} Porsi)
                </label>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {MEAL_RECIPES_DB.filter((r) => r.suitableSlots.includes(mealSlot))
                    .slice(0, 6)
                    .map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => handleSelectRecipePreset(rec)}
                        className="shrink-0 rounded-2xl bg-[#F6F5F1] hover:bg-[#EBF3EF] border border-stone-200/80 hover:border-[#8AB0A2] px-3 py-1.5 text-left cursor-pointer active:scale-95"
                      >
                        <p className="text-[11px] font-bold text-stone-800">{rec.name}</p>
                        <p className="text-[9px] text-stone-400 inline-flex items-center gap-1">
                          <Clock size={10} weight="bold" /> {rec.prepMinutes} mnt
                        </p>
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
                  placeholder="Ayam Bakar Madu & Lalapan"
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Bahan yang Perlu Dibeli (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Ayam 500g, Kecap manis"
                  value={missingIngredients}
                  onChange={(e) => setMissingIngredients(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-stone-400">
                  Otomatis masuk ke daftar belanja keluarga.
                </p>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white cursor-pointer active:scale-[0.98]"
              >
                Simpan ke Kalender
              </button>
            </form>
          </>
        )}
      </SwipeableSheet>
    </div>
  );
}