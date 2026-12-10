'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalCatalogItem, LocalFamilyActivity } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { sanitizeShopeeKeyword } from '@/lib/affiliate/shopeeBuilder';
import {
  getLocalDateString,
  getRelativeLocalDateString,
} from '@/lib/utils/localDate';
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
  Wand2,
  Users,
  Sparkles,
  RefreshCw,
  ListChecks,
  Clock,
  Wallet,
  Tag,
} from 'lucide-react';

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
  const map = new Map<
    string,
    {
      ing: RecipeIngredient;
      totalQty: number;
      count: number;
    }
  >();

  for (const { recipe, portions } of recipesWithCount) {
    for (const ing of recipe.ingredients) {
      const key = `${ing.name.toLowerCase()}_${ing.unit.toLowerCase()}`;
      const qtyForMeal = ing.qtyPerPerson * portions;
      const existing = map.get(key);
      if (existing) {
        existing.totalQty += qtyForMeal;
        existing.count += 1;
      } else {
        map.set(key, {
          ing,
          totalQty: qtyForMeal,
          count: 1,
        });
      }
    }
  }

  const results: AggregatedGroceryItem[] = [];

  for (const { ing, totalQty, count } of map.values()) {
    const roundedQty = Math.ceil(totalQty);
    const packsNeeded = Math.max(1, Math.ceil(roundedQty / (ing.packSize || 1)));
    const matchedCatalog = findMatchingCatalogProduct(ing, catalogProducts);

    const hasCatalogPrice =
      matchedCatalog && Number(matchedCatalog.estimated_price) > 0;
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
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [mobileDayFilter, setMobileDayFilter] = useState<string>('all');
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [kitchenMonthlyLimit, setKitchenMonthlyLimit] = useState<number>(2000000);

  // Preferensi Dapur Keluarga
  const [familyPortions, setFamilyPortions] = useState<number>(4);
  const [selectedTastes, setSelectedTastes] = useState<TastePreference[]>([
    'ramah_anak',
    'tidak_pedas',
  ]);
  const [excludedKeywords, setExcludedKeywords] = useState<string>('');
  const [selectedSlots, setSelectedSlots] = useState<MealSlot[]>([
    'Sarapan',
    'Makan Siang',
    'Makan Malam',
  ]);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [excludeStaples, setExcludeStaples] = useState<boolean>(true);

  // State Modal Generate Menu Pekanan + Draft Pratinjau Biaya
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [previewDraftMeals, setPreviewDraftMeals] = useState<
    Array<{ dateStr: string; dayName: string; slot: MealSlot; recipe: MealRecipe }>
  >([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // State Modal Rekap Belanja Bahan 1 Pekan
  const [showWeeklyGroceriesModal, setShowWeeklyGroceriesModal] =
    useState<boolean>(false);

  // State Modal Tambah Menu Manual pada Tanggal Tertentu
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [mealSlot, setMealSlot] = useState<MealSlot>('Makan Siang');
  const [dishName, setDishName] = useState('');
  const [missingIngredients, setMissingIngredients] = useState('');

  const todayStr = getLocalDateString();
  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const startDate = weekDays[0].dateStr;
  const endDate = weekDays[6].dateStr;

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const savedLimits = localStorage.getItem(
      `sakeena_pocket_limits_${parsed.familyId}`
    );
    if (savedLimits) {
      const limitsMap = JSON.parse(savedLimits);
      const defaultDapur =
        DEFAULT_BUDGET_POCKETS.find((p) => p.key === 'dapur')?.defaultLimit ||
        2000000;
      setKitchenMonthlyLimit(limitsMap.dapur ?? defaultDapur);
    }

    const savedPref = localStorage.getItem(`sakeena_kitchen_pref_${parsed.familyId}`);
    if (savedPref) {
      try {
        const p = JSON.parse(savedPref);
        if (p.familyPortions) setFamilyPortions(p.familyPortions);
        if (Array.isArray(p.selectedTastes)) setSelectedTastes(p.selectedTastes);
        if (typeof p.excludedKeywords === 'string')
          setExcludedKeywords(p.excludedKeywords);
        if (Array.isArray(p.selectedSlots) && p.selectedSlots.length > 0)
          setSelectedSlots(p.selectedSlots);
      } catch {
        // Abaikan
      }
    }
  }, []);

  const familyId = profile?.familyId || '';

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

  const triggerToast = (message: string) => {
    setAddedFeedback(message);
    setTimeout(() => setAddedFeedback(null), 2600);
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

  const pickRecipeForSlot = (
    slot: MealSlot,
    usedRecipeIdsInWindow: string[]
  ): MealRecipe => {
    const bannedWords = excludedKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    let candidates = MEAL_RECIPES_DB.filter((r) =>
      r.suitableSlots.includes(slot)
    );

    if (bannedWords.length > 0) {
      const safeCandidates = candidates.filter((r) => {
        const haystack = `${r.name} ${r.ingredients
          .map((i) => i.name)
          .join(' ')}`.toLowerCase();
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
    const draft: Array<{
      dateStr: string;
      dayName: string;
      slot: MealSlot;
      recipe: MealRecipe;
    }> = [];

    for (const day of weekDays) {
      for (const slot of selectedSlots) {
        if (!overwriteExisting) {
          const alreadyHasSlot = weeklyMeals.some(
            (m) =>
              m.scheduled_date === day.dateStr &&
              parseMealTitle(m.title).slot === slot
          );
          if (alreadyHasSlot) continue;
        }
        const chosen = pickRecipeForSlot(slot, recentIds.slice(-4));
        recentIds.push(chosen.id);
        draft.push({
          dateStr: day.dateStr,
          dayName: day.dayName,
          slot,
          recipe: chosen,
        });
      }
    }
    setPreviewDraftMeals(draft);
  };

  useEffect(() => {
    if (showGeneratorModal) {
      buildDraftPlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showGeneratorModal,
    selectedTastes,
    excludedKeywords,
    selectedSlots,
    overwriteExisting,
    weekOffset,
  ]);

  const draftCostSummary = useMemo(() => {
    const groceries = calculateGroceriesAndCost(
      previewDraftMeals.map((d) => ({
        recipe: d.recipe,
        portions: familyPortions,
      })),
      [],
      catalogProducts
    );
    const filtered = excludeStaples
      ? groceries.filter((g) => !g.isStaple)
      : groceries;
    const totalCost = filtered.reduce((sum, item) => sum + item.estimatedCost, 0);
    const catalogMatchedCount = filtered.filter(
      (g) => g.priceSource === 'catalog'
    ).length;

    return {
      totalCost,
      itemCount: filtered.length,
      catalogMatchedCount,
    };
  }, [previewDraftMeals, familyPortions, catalogProducts, excludeStaples]);

  const formatRecipeToActivityTitle = (
    slot: MealSlot,
    recipe: MealRecipe,
    portions: number
  ) => {
    const mainIngs = recipe.ingredients
      .filter((i) => !i.isStaple)
      .map((i) => `${i.name} ${Math.ceil(i.qtyPerPerson * portions)}${i.unit}`)
      .join(', ');
    return mainIngs
      ? `[${slot}] ${recipe.name} | Bahan: ${mainIngs}`
      : `[${slot}] ${recipe.name}`;
  };

  const handleSaveGeneratedWeeklyPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setIsGenerating(true);
    const now = new Date().toISOString();

    localStorage.setItem(
      `sakeena_kitchen_pref_${profile.familyId}`,
      JSON.stringify({
        familyPortions,
        selectedTastes,
        excludedKeywords,
        selectedSlots,
      })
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
      triggerToast(
        `${previewDraftMeals.length} menu tersusun (~Rp ${draftCostSummary.totalCost.toLocaleString(
          'id-ID'
        )})`
      );
      setShowWeeklyGroceriesModal(true);
    } else {
      triggerToast('Semua slot sudah terisi. Centang opsi ganti jika ingin acak ulang.');
    }
  };

  const handleSwapSingleMeal = async (meal: LocalFamilyActivity) => {
    if (!profile) return;
    const parsed = parseMealTitle(meal.title);
    const currentRecipe = MEAL_RECIPES_DB.find(
      (r) => r.name.toLowerCase() === parsed.dish.toLowerCase()
    );
    const nextRecipe = pickRecipeForSlot(
      parsed.slot,
      currentRecipe ? [currentRecipe.id] : []
    );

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
      marketplace_keyword:
        item.matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(item.name),
      affiliate_url: item.matchedCatalog?.shopee_affiliate_url || undefined,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    triggerToast(
      `"${item.name}" (~Rp ${item.estimatedCost.toLocaleString(
        'id-ID'
      )}) masuk Keranjang`
    );
  };

  const pushRawIngredientToCart = async (rawIngredient: string) => {
    if (!profile || !rawIngredient.trim()) return;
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
      marketplace_keyword:
        matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(cleanName),
      affiliate_url: matchedCatalog?.shopee_affiliate_url || undefined,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    triggerToast(`"${cleanName}" masuk ke Keranjang Keluarga`);
  };

  const handlePushAllWeeklyGroceries = async () => {
    if (!profile || filteredWeeklyGroceries.length === 0) return;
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
        marketplace_keyword:
          item.matchedCatalog?.shopee_keyword || sanitizeShopeeKeyword(item.name),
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
        ? `${addedCount} bahan (~Rp ${weeklyTotalEstimatedCost.toLocaleString(
            'id-ID'
          )}) masuk Keranjang`
        : 'Semua bahan sudah ada di Keranjang Belanja'
    );
  };

  const openAddModal = (dateStr: string, defaultSlot: MealSlot = 'Makan Siang') => {
    setModalDate(dateStr);
    setMealSlot(defaultSlot);
    setDishName('');
    setMissingIngredients('');
  };

  const handleSelectRecipePreset = (recipe: MealRecipe) => {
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
        await pushRawIngredientToCart(item);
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

  const toggleTastePref = (taste: TastePreference) => {
    setSelectedTastes((prev) =>
      prev.includes(taste) ? prev.filter((t) => t !== taste) : [...prev, taste]
    );
  };

  const toggleSlotPref = (slot: MealSlot) => {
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
    <div className="max-w-6xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Notifikasi Toast */}
      {addedFeedback && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{addedFeedback}</span>
        </div>
      )}

      {/* 1. HERO HEADER HIJAU SAGE KALEM */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-normal text-white/80">
              Perencana Dapur & Estimasi Belanja
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-medium text-white tracking-tight">
              Meal Plan Mingguan
            </h1>
            <div className="text-xs sm:text-sm font-normal text-white/85 mt-1.5 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5 text-white/75" />
                {weekDays[0].dayNumber} {weekDays[0].monthShort} –{' '}
                {weekDays[6].dayNumber} {weekDays[6].monthShort}
              </span>
              <span className="text-white/40">•</span>
              <span className="inline-flex items-center gap-1 font-medium text-white">
                <Users className="h-3.5 w-3.5 text-white/80" />
                {familyPortions} Porsi
              </span>
              {weeklyTotalEstimatedCost > 0 && (
                <>
                  <span className="text-white/40">•</span>
                  <button
                    type="button"
                    onClick={() => setShowWeeklyGroceriesModal(true)}
                    className="inline-flex items-center gap-1 font-medium text-white bg-white/15 hover:bg-white/25 px-2.5 py-0.5 rounded-lg border border-white/15 transition-colors cursor-pointer"
                  >
                    <Wallet className="h-3 w-3 text-emerald-200" />
                    <span>
                      Est. Rp {weeklyTotalEstimatedCost.toLocaleString('id-ID')}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Kontrol Navigasi Pekan & Aksi Otomatis */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGeneratorModal(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2.5 text-xs font-medium shadow-2xs transition-colors cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Generate Menu</span>
            </button>

            {weeklyMeals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowWeeklyGroceriesModal(true)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/15 px-3.5 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span>Rekap Bahan ({filteredWeeklyGroceries.length})</span>
              </button>
            )}

            <div className="flex items-center gap-1 rounded-2xl bg-white/15 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                title="Pekan sebelumnya"
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  weekOffset === 0
                    ? 'bg-white text-[#2F5249]'
                    : 'text-white hover:bg-white/15'
                }`}
              >
                Pekan Ini
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                title="Pekan berikutnya"
                className="p-1.5 rounded-xl text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FILTER HARI CEPAT KHUSUS MOBILE (Agar layar HP ringkas & fokus) */}
      <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setMobileDayFilter('all')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer shrink-0 ${
            mobileDayFilter === 'all'
              ? 'bg-[#3B665A] text-white'
              : 'bg-white text-stone-600 border border-stone-200/80'
          }`}
        >
          Semua Hari
        </button>
        {weekDays.map((d) => {
          const count = weeklyMeals.filter((m) => m.scheduled_date === d.dateStr).length;
          const active = mobileDayFilter === d.dateStr;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() =>
                setMobileDayFilter((prev) => (prev === d.dateStr ? 'all' : d.dateStr))
              }
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#3B665A] text-white'
                  : 'bg-white text-stone-600 border border-stone-200/80'
              }`}
            >
              <span>{d.shortName}</span>
              {count > 0 && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? 'bg-white' : 'bg-[#4D7C72]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 2. GRID KALENDER 7 HARI (Senin - Minggu) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
        {weekDays
          .filter((day) => mobileDayFilter === 'all' || day.dateStr === mobileDayFilter)
          .map((day) => {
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
                className={`flex flex-col rounded-[22px] border transition-colors min-h-[160px] lg:min-h-[230px] ${
                  isToday
                    ? 'bg-white border-[#4D7C72] ring-2 ring-[#4D7C72]/15'
                    : 'bg-white border-stone-200/75'
                }`}
              >
                {/* Header Kolom Hari */}
                <div
                  className={`flex items-center justify-between px-3.5 py-2.5 border-b rounded-t-[21px] ${
                    isToday
                      ? 'bg-[#3B665A] text-white border-[#3B665A]'
                      : 'bg-[#F8F7F4] text-stone-800 border-stone-100'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold leading-tight">{day.dayName}</p>
                    <p
                      className={`text-[11px] font-normal ${
                        isToday ? 'text-white/80' : 'text-stone-500'
                      }`}
                    >
                      {day.dayNumber} {day.monthShort}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAddModal(day.dateStr)}
                    title={`Tambah menu hari ${day.dayName}`}
                    className={`flex h-7 w-7 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      isToday
                        ? 'bg-white/20 text-white hover:bg-white/30'
                        : 'bg-white border border-stone-200/80 text-stone-600 hover:border-[#4D7C72] hover:text-[#3B665A]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Isi Kartu Menu pada Hari Tersebut */}
                <div className="flex-1 p-2.5 space-y-2">
                  {dayMeals.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => openAddModal(day.dateStr)}
                      className="w-full h-full min-h-[96px] lg:min-h-[140px] rounded-2xl border border-dashed border-stone-200/90 flex flex-col items-center justify-center gap-1 text-stone-400 hover:text-[#3B665A] hover:border-[#8AB0A2] hover:bg-[#F3F7F5]/60 transition-colors cursor-pointer p-2"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="text-[11px] font-normal">Isi Menu</span>
                    </button>
                  ) : (
                    dayMeals.map((meal) => {
                      const parsed = parseMealTitle(meal.title);
                      return (
                        <div
                          key={meal.id}
                          className="rounded-2xl bg-[#F8F7F4] p-2.5 border border-stone-200/60 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-medium ${slotBadgeColor(
                                parsed.slot
                              )}`}
                            >
                              {parsed.slot}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSwapSingleMeal(meal)}
                                className="text-stone-400 hover:text-[#3B665A] cursor-pointer p-0.5"
                                title="Acak ganti menu lain"
                              >
                                <RefreshCw className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMeal(meal.id)}
                                className="text-stone-400 hover:text-rose-600 cursor-pointer p-0.5"
                                title="Hapus"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleCooked(meal)}
                            className="flex items-start gap-1.5 text-left w-full cursor-pointer"
                          >
                            {meal.is_completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#3B665A] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-stone-300 shrink-0 mt-0.5" />
                            )}
                            <span
                              className={`text-xs font-medium leading-snug ${
                                meal.is_completed
                                  ? 'line-through text-stone-400'
                                  : 'text-stone-800'
                              }`}
                            >
                              {parsed.dish}
                            </span>
                          </button>

                          {parsed.ingredients.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {parsed.ingredients.slice(0, 3).map((ing, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => pushRawIngredientToCart(ing)}
                                  title="Masukkan ke keranjang belanja"
                                  className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-stone-200/80 px-1.5 py-0.5 text-[10px] font-normal text-stone-600 hover:border-[#4D7C72] hover:text-[#3B665A] cursor-pointer"
                                >
                                  <ShoppingCart className="h-2.5 w-2.5 text-[#3B665A]" />
                                  <span className="truncate max-w-[95px]">{ing}</span>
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

      {/* 3. BAGIAN BAWAH: Restock Cepat Bahan Pokok & Antrean Belanja Dapur */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
        <div className="lg:col-span-8 rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75">
          <div className="flex items-center gap-2 mb-1">
            <PackageOpen className="h-4 w-4 text-[#B08968]" strokeWidth={1.8} />
            <h2 className="text-sm font-semibold text-stone-800">
              Restock Cepat Bahan Pokok Dapur
            </h2>
          </div>
          <p className="text-xs font-normal text-stone-500 mb-3.5">
            Ketuk bahan yang habis untuk langsung masuk ke Keranjang Keluarga beserta estimasi harga katalog.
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
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    alreadyInCart
                      ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#2F5249]'
                      : 'bg-[#F8F7F4] border-stone-200/80 text-stone-700 hover:border-[#8AB0A2] hover:bg-white'
                  }`}
                >
                  {alreadyInCart ? (
                    <Check className="h-3.5 w-3.5 text-[#3B665A]" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-stone-400" />
                  )}
                  <span>{staple}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-[26px] bg-gradient-to-br from-[#3B665A] to-[#527F72] text-white p-5 sm:p-6 flex flex-col justify-between shadow-[0_12px_28px_-12px_rgba(45,82,72,0.22)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/85">
                Antrean Belanja Dapur
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                {activeKitchenCart.length} item
              </span>
            </div>
            <p className="mt-2.5 text-xs font-normal text-white/80 leading-relaxed">
              Siap belanja mingguan? Cek daftar belanja dan langsung checkout bahan dari kalender menu.
            </p>
          </div>

          <Link
            href="/belanja"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white text-[#2F5249] py-2.5 px-4 text-xs font-medium hover:bg-[#F3F7F5] transition-colors"
          >
            <span>Buka Keranjang Belanja</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* MODAL 1: GENERATE MENU PEKANAN + LIVE PREVIEW PERKIRAAN TOTAL BIAYA */}
      {showGeneratorModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <Wand2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-stone-800">
                    Generator Menu Pekanan
                  </h3>
                  <p className="text-xs font-normal text-stone-500">
                    Susun menu 7 hari & hitung biaya belanja otomatis
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGeneratorModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGeneratedWeeklyPlan} className="mt-4 space-y-4">
              {/* Kartu Pratinjau Biaya Belanja Pekanan Real-Time */}
              <div className="rounded-2xl bg-[#F3F7F5] border border-[#CFE2DB] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#3B665A]">
                      Perkiraan Belanja Bahan ({previewDraftMeals.length} Menu)
                    </p>
                    <p className="text-xl sm:text-2xl font-semibold text-stone-800 mt-0.5">
                      Rp {draftCostSummary.totalCost.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={buildDraftPlan}
                    className="inline-flex items-center gap-1 rounded-xl bg-white border border-stone-200 px-2.5 py-1.5 text-[11px] font-medium text-[#2F5249] hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Acak Ulang</span>
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] font-normal text-stone-600 flex-wrap gap-1">
                  <span>
                    {draftCostSummary.itemCount} jenis bahan ({draftCostSummary.catalogMatchedCount} dari katalog)
                  </span>
                  <span
                    className={`font-medium ${
                      draftCostSummary.totalCost <= weeklyBudgetTarget
                        ? 'text-[#3B665A]'
                        : 'text-rose-700'
                    }`}
                  >
                    Acuan pagu pekanan: Rp{' '}
                    {weeklyBudgetTarget.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {/* Jumlah Anggota Keluarga */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Jumlah Anggota Keluarga (Untuk Kalkulasi Porsi)
                </label>
                <div className="flex items-center gap-2">
                  {[2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setFamilyPortions(num)}
                      className={`flex-1 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        familyPortions === num
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-[#F8F7F4] text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {num} Orang
                    </button>
                  ))}
                </div>
              </div>

              {/* Waktu Makan yang Dijadwalkan */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Waktu Makan yang Diisi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MEAL_SLOTS.map((slot) => {
                    const active = selectedSlots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => toggleSlotPref(slot)}
                        className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EBF3EF] text-[#2F5249] border-[#8AB0A2]'
                            : 'bg-[#F8F7F4] text-stone-400 border-stone-200'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferensi Selera & Gizi */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Selera & Karakter Masakan Keluarga
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(TASTE_PREFERENCE_LABELS) as TastePreference[]).map(
                    (key) => {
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
                              : 'bg-[#F8F7F4] border-stone-200/80 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          <p className="text-xs font-medium">{info.label}</p>
                          <p className="text-[10px] font-normal text-stone-500 mt-0.5">
                            {info.desc}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Bahan Pantangan / Alergi */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Bahan Pantangan / Tidak Disukai (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Pisahkan dengan koma, misal: udang, santan, ikan"
                  value={excludedKeywords}
                  onChange={(e) => setExcludedKeywords(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2 text-xs text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              {/* Opsi Tambahan */}
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-normal text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeStaples}
                    onChange={(e) => setExcludeStaples(e.target.checked)}
                    className="rounded border-stone-300 accent-[#3B665A]"
                  />
                  <span>Kecualikan bumbu dasar dapur (kecap, bawang, beras)</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-normal text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overwriteExisting}
                    onChange={(e) => setOverwriteExisting(e.target.checked)}
                    className="rounded border-stone-300 accent-[#3B665A]"
                  />
                  <span>Ganti seluruh jadwal menu yang sudah ada di pekan ini</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowGeneratorModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isGenerating ? 'Menyusun...' : 'Terapkan Menu'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REKAP KEBUTUHAN BAHAN & RINCIAN BIAYA 1 PEKAN */}
      {showWeeklyGroceriesModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[88dvh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Rincian Bahan & Biaya Pekan Ini
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  Total estimasi:{' '}
                  <span className="font-semibold text-[#3B665A]">
                    Rp {weeklyTotalEstimatedCost.toLocaleString('id-ID')}
                  </span>{' '}
                  ({familyPortions} orang)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWeeklyGroceriesModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-2.5 border-b border-stone-100 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-normal text-stone-600 cursor-pointer">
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
                  const targetName = item.matchedCatalog
                    ? item.matchedCatalog.name
                    : item.name;
                  const inCart = activeKitchenCart.some(
                    (c) =>
                      c.item_name.toLowerCase() === targetName.toLowerCase() ||
                      c.item_name.toLowerCase() === item.name.toLowerCase()
                  );
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8F7F4] px-3.5 py-2.5 border border-stone-200/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-medium text-stone-800 truncate">
                            {targetName}
                          </p>
                          {item.priceSource === 'catalog' && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 text-amber-800 px-2 py-0.5 text-[9px] font-medium">
                              <Tag className="h-2.5 w-2.5" />
                              Katalog
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-normal text-stone-500 mt-0.5">
                          Takaran: {item.totalQty} {item.unit} ({item.packsNeeded} pak) •{' '}
                          <span className="font-semibold text-stone-700">
                            ~Rp {item.estimatedCost.toLocaleString('id-ID')}
                          </span>
                        </p>
                      </div>

                      {inCart ? (
                        <span className="text-[10px] font-medium text-[#2F5249] bg-[#EBF3EF] px-2.5 py-1 rounded-lg shrink-0">
                          Di Keranjang
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => pushGroceryItemToCart(item)}
                          className="rounded-lg bg-white border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-[#3B665A] hover:bg-[#F3F7F5] cursor-pointer shrink-0"
                        >
                          + Keranjang
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowWeeklyGroceriesModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handlePushAllWeeklyGroceries}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>
                  Masukkan Semua (~Rp{' '}
                  {weeklyTotalEstimatedCost.toLocaleString('id-ID')})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: TAMBAH MENU MANUAL PADA TANGGAL TERPILIH */}
      {modalDate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Jadwalkan Menu Masakan
                </h3>
                <p className="text-xs font-normal text-stone-500">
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
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Waktu Makan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MEAL_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setMealSlot(slot)}
                      className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        mealSlot === slot
                          ? 'bg-[#3B665A] text-white border-[#3B665A]'
                          : 'bg-[#F8F7F4] text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Pilih Cepat dari Katalog Resep ({familyPortions} Porsi)
                </label>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {MEAL_RECIPES_DB.filter((r) =>
                    r.suitableSlots.includes(mealSlot)
                  )
                    .slice(0, 6)
                    .map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => handleSelectRecipePreset(rec)}
                        className="shrink-0 rounded-2xl bg-[#F8F7F4] hover:bg-[#EBF3EF] border border-stone-200/80 hover:border-[#8AB0A2] px-3 py-1.5 text-left cursor-pointer"
                      >
                        <p className="text-[11px] font-medium text-stone-800">
                          {rec.name}
                        </p>
                        <p className="text-[9px] font-normal text-stone-400 inline-flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" /> {rec.prepMinutes} mnt
                        </p>
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Nama Menu Masakan
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Contoh: Ayam Bakar Madu & Lalapan"
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Bahan yang Perlu Dibeli (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Pisahkan dengan koma, misal: Ayam 500g, Kecap manis"
                  value={missingIngredients}
                  onChange={(e) => setMissingIngredients(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
                <p className="mt-1 text-[11px] font-normal text-stone-400">
                  Otomatis ditambahkan ke daftar belanja keluarga.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalDate(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white cursor-pointer"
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