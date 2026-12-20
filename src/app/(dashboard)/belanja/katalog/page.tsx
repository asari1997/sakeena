'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalCatalogItem } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { MASTER_CATALOG_SEED } from '@/config/masterCatalogSeed';
import {
  buildShopeeAffiliateUrl,
  sanitizeShopeeKeyword,
} from '@/lib/affiliate/shopeeBuilder';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckSquare,
  ArrowSquareOut,
  PencilSimple,
  Plus,
  MagnifyingGlass,
  ShoppingCart,
  Sparkle,
  Square,
  Tag,
  Trash,
  X,
  Minus,
  Broom,
} from '@phosphor-icons/react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

const UNIT_OPTIONS = [
  'pcs',
  'kg',
  'gram',
  'liter',
  'ml',
  'pack',
  'dus',
  'sak',
  'botol',
  'ikat',
  'papan',
  'box',
  'kaleng',
  'galon',
  'tabung',
];

// Normalisasi nama/keyword untuk mencegah duplikat (beda spasi, tanda baca, kapitalisasi)
function normalizeItemName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
        className={`w-full ${maxWidthClass} rounded-t-[2rem] sm:rounded-[2rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:p-6 shadow-2xl border border-stone-200/80 max-h-[88dvh] overflow-y-auto`}
      >
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex justify-center py-2 -mt-1 mb-2 touch-none cursor-grab active:cursor-grabbing"
        >
          <div className="h-1.5 w-11 rounded-full bg-stone-300" />
        </div>
        {children}
      </div>
    </div>
  );
}

export default function KatalogBelanjaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );

  // Filter & Pencarian
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPocket, setFilterPocket] = useState<string>('all');
  const [onlyRoutine, setOnlyRoutine] = useState<boolean>(false);

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<Record<string, number>>({});

  // Modal Tambah / Edit Referensi Katalog
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<LocalCatalogItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('dapur');
  const [formUnit, setFormUnit] = useState('pcs');
  const [formPrice, setFormPrice] = useState('');
  const [formIsFeatured, setFormIsFeatured] = useState(true);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;
    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const pockets = getFamilyActivePockets(parsed.familyId);
    setActivePockets(pockets);
    if (pockets.length > 0) {
      setFormCategory(pockets[0].key);
    }
  }, []);

  const catalogProducts = useLiveQuery(
    async () => {
      const items = await localDB.catalog_items
        .filter((item) => item.item_type === 'product')
        .toArray();
      return items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    },
    [],
    []
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  // Harus berada di atas duplicateCount agar tidak memicu ReferenceError
  const resolveValidCategory = useCallback(
    (cat: string) => {
      if (activePockets.some((p) => p.key === cat)) return cat;
      const fallbackMap: Record<string, string> = {
        rumah: 'rumah_tangga',
        anak: 'anak',
        kesehatan: 'kesehatan',
      };
      const mapped = fallbackMap[cat];
      if (mapped && activePockets.some((p) => p.key === mapped)) return mapped;
      return activePockets[0]?.key || cat || 'dapur';
    },
    [activePockets]
  );

  // Deteksi apakah ada item duplikat di katalog lokal (berdasarkan nama ATAU kategori+keyword)
  const duplicateCount = useMemo(() => {
    const seenNames = new Set<string>();
    const seenKeywords = new Set<string>();
    let count = 0;

    for (const item of catalogProducts) {
      const nameKey = normalizeItemName(item.name);
      const kwNorm = normalizeItemName(item.shopee_keyword || '');
      const kwKey = kwNorm
        ? `${resolveValidCategory(item.category)}::${kwNorm}`
        : '';

      if (seenNames.has(nameKey) || (kwKey && seenKeywords.has(kwKey))) {
        count += 1;
      } else {
        seenNames.add(nameKey);
        if (kwKey) seenKeywords.add(kwKey);
      }
    }
    return count;
  }, [catalogProducts, resolveValidCategory]);

  const handleRemoveDuplicates = async () => {
    triggerHaptic(12);
    const seenNames = new Set<string>();
    const seenKeywords = new Set<string>();
    const idsToDelete: string[] = [];

    for (const item of catalogProducts) {
      const nameKey = normalizeItemName(item.name);
      const kwNorm = normalizeItemName(item.shopee_keyword || '');
      const kwKey = kwNorm
        ? `${resolveValidCategory(item.category)}::${kwNorm}`
        : '';

      if (seenNames.has(nameKey) || (kwKey && seenKeywords.has(kwKey))) {
        idsToDelete.push(item.id);
      } else {
        seenNames.add(nameKey);
        if (kwKey) seenKeywords.add(kwKey);
      }
    }

    if (idsToDelete.length === 0) {
      showToast('Tidak ada barang duplikat');
      return;
    }

    await localDB.catalog_items.bulkDelete(idsToDelete);
    showToast(`${idsToDelete.length} barang duplikat dibersihkan`);
  };

  const handleLoadMasterSeed = async () => {
    triggerHaptic(12);
    const existingNames = new Set<string>();
    const existingKeywords = new Set<string>();

    for (const item of catalogProducts) {
      existingNames.add(normalizeItemName(item.name));
      const kwNorm = normalizeItemName(item.shopee_keyword || '');
      if (kwNorm) {
        existingKeywords.add(
          `${resolveValidCategory(item.category)}::${kwNorm}`
        );
      }
    }

    const now = new Date().toISOString();
    const toInsert = [];

    for (const seed of MASTER_CATALOG_SEED) {
      const normName = normalizeItemName(seed.name);
      const resolvedCat = resolveValidCategory(seed.category);
      const seedKwNorm = normalizeItemName(seed.shopee_keyword || seed.name);
      const kwKey = `${resolvedCat}::${seedKwNorm}`;

      // Lewati jika nama sudah ada ATAU kategori + shopee_keyword sudah ada dari Supabase
      if (existingNames.has(normName) || existingKeywords.has(kwKey)) {
        continue;
      }

      existingNames.add(normName);
      existingKeywords.add(kwKey);

      toInsert.push({
        id: uuidv4(),
        item_type: 'product' as const,
        name: seed.name,
        category: resolvedCat,
        default_unit: seed.default_unit,
        estimated_price: seed.estimated_price,
        shopee_keyword: sanitizeShopeeKeyword(seed.shopee_keyword || seed.name),
        shopee_affiliate_url: undefined,
        is_featured: seed.is_featured,
        updated_at: now,
      });
    }

    if (toInsert.length === 0) {
      showToast('Semua paket katalog lengkap sudah ada');
      return;
    }

    await localDB.catalog_items.bulkAdd(toInsert);
    showToast(`${toInsert.length} barang baru ditambahkan`);
  };

  const getPocketInfo = (key: string) => {
    return (
      activePockets.find((p) => p.key === key) ||
      DEFAULT_BUDGET_POCKETS.find((p) => p.key === key) || {
        key,
        label: key,
        shortLabel: key,
        color: 'bg-stone-600',
        bgLight: 'bg-stone-100',
        textColor: 'text-stone-700',
        defaultLimit: 1000000,
        allowInShopping: true,
      }
    );
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogProducts.filter((item) => {
      if (filterPocket !== 'all' && item.category !== filterPocket) return false;
      if (onlyRoutine && !item.is_featured) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.shopee_keyword.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catalogProducts, searchQuery, filterPocket, onlyRoutine]);

  const selectedCount = useMemo(
    () => Object.keys(selectedIds).length,
    [selectedIds]
  );

  const selectedEstimatedTotal = useMemo(() => {
    let total = 0;
    for (const [id, qty] of Object.entries(selectedIds)) {
      const found = catalogProducts.find((c) => c.id === id);
      if (found) {
        total += Number(found.estimated_price || 0) * qty;
      }
    }
    return total;
  }, [selectedIds, catalogProducts]);

  const toggleSelectItem = (id: string) => {
    triggerHaptic(6);
    setSelectedIds((prev) => {
      const next = { ...prev };
      if (next[id]) {
        delete next[id];
      } else {
        next[id] = 1;
      }
      return next;
    });
  };

  const updateSelectedQty = (id: string, delta: number) => {
    triggerHaptic(6);
    setSelectedIds((prev) => {
      const current = prev[id] || 1;
      const nextQty = Math.max(1, current + delta);
      return { ...prev, [id]: nextQty };
    });
  };

  const handleAddSingleToShopping = async (
    item: LocalCatalogItem,
    qty = 1
  ) => {
    if (!profile) return;
    triggerHaptic(10);
    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';
    const validPocket = activePockets.some((p) => p.key === item.category)
      ? item.category
      : activePockets[0]?.key || 'dapur';

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: item.name,
      category: validPocket,
      quantity: qty,
      unit: item.default_unit || 'pcs',
      estimated_price: Number(item.estimated_price || 0),
      status: initialStatus,
      marketplace_keyword:
        item.shopee_keyword || sanitizeShopeeKeyword(item.name),
      affiliate_url: item.shopee_affiliate_url || undefined,
      is_restock_routine: Boolean(item.is_featured),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    showToast(`"${item.name}" masuk daftar belanja`);
  };

  const handleBatchAddToShopping = async () => {
    if (!profile || selectedCount === 0) return;
    triggerHaptic(14);

    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';
    const now = new Date().toISOString();
    const rowsToAdd = [];

    for (const [id, qty] of Object.entries(selectedIds)) {
      const item = catalogProducts.find((c) => c.id === id);
      if (!item) continue;

      const validPocket = activePockets.some((p) => p.key === item.category)
        ? item.category
        : activePockets[0]?.key || 'dapur';

      rowsToAdd.push({
        id: uuidv4(),
        family_id: profile.familyId,
        added_by: profile.memberId,
        item_name: item.name,
        category: validPocket,
        quantity: qty,
        unit: item.default_unit || 'pcs',
        estimated_price: Number(item.estimated_price || 0),
        status: initialStatus as 'requested' | 'approved',
        marketplace_keyword:
          item.shopee_keyword || sanitizeShopeeKeyword(item.name),
        affiliate_url: item.shopee_affiliate_url || undefined,
        is_restock_routine: Boolean(item.is_featured),
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending' as const,
      });
    }

    if (rowsToAdd.length > 0) {
      await localDB.shopping_items.bulkAdd(rowsToAdd);
      syncEngine.syncAll(profile.familyId);
      setSelectedIds({});
      showToast(`${rowsToAdd.length} barang masuk daftar belanja`);
    }
  };

  const openCreateModal = () => {
    triggerHaptic(8);
    setEditingItem(null);
    setFormName('');
    setFormCategory(activePockets[0]?.key || 'dapur');
    setFormUnit('pcs');
    setFormPrice('');
    setFormIsFeatured(true);
    setShowModal(true);
  };

  const openEditModal = (item: LocalCatalogItem) => {
    triggerHaptic(6);
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category || activePockets[0]?.key || 'dapur');
    setFormUnit(item.default_unit || 'pcs');
    setFormPrice(item.estimated_price ? String(item.estimated_price) : '');
    setFormIsFeatured(Boolean(item.is_featured));
    setShowModal(true);
  };

  const handleSaveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    triggerHaptic(12);

    const cleanName = formName.trim();
    const priceNum = Number(formPrice) || 0;
    const now = new Date().toISOString();

    if (editingItem) {
      await localDB.catalog_items.update(editingItem.id, {
        name: cleanName,
        category: formCategory,
        default_unit: formUnit || 'pcs',
        estimated_price: priceNum,
        shopee_keyword: sanitizeShopeeKeyword(cleanName),
        is_featured: formIsFeatured,
        updated_at: now,
      });
      showToast(`"${cleanName}" diperbarui`);
    } else {
      const normalized = normalizeItemName(cleanName);
      const exists = catalogProducts.some(
        (c) => normalizeItemName(c.name) === normalized
      );
      if (exists) {
        showToast(`"${cleanName}" sudah ada di katalog`);
        return;
      }

      await localDB.catalog_items.add({
        id: uuidv4(),
        item_type: 'product',
        name: cleanName,
        category: formCategory,
        default_unit: formUnit || 'pcs',
        estimated_price: priceNum,
        shopee_keyword: sanitizeShopeeKeyword(cleanName),
        shopee_affiliate_url: undefined,
        is_featured: formIsFeatured,
        updated_at: now,
      });
      showToast(`"${cleanName}" disimpan ke katalog`);
    }

    setShowModal(false);
    setEditingItem(null);
  };

  const handleToggleRoutine = async (item: LocalCatalogItem) => {
    triggerHaptic(8);
    const nextVal = !item.is_featured;
    await localDB.catalog_items.update(item.id, {
      is_featured: nextVal,
      updated_at: new Date().toISOString(),
    });
    showToast(
      nextVal
        ? `"${item.name}" ditandai rutin`
        : `"${item.name}" dilepas dari rutin`
    );
  };

  const handleDeleteCatalogItem = async (item: LocalCatalogItem) => {
    triggerHaptic(10);
    await localDB.catalog_items.delete(item.id);
    setSelectedIds((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    showToast(`"${item.name}" dihapus`);
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-5 md:space-y-6 pb-28 md:pb-16 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/belanja"
              className="inline-flex items-center gap-1.5 text-xs text-emerald-100/85 hover:text-white transition-colors mb-1"
            >
              <ArrowLeft size={14} weight="bold" />
              <span>Daftar Belanja</span>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Katalog Referensi
            </h1>
            <p className="text-xs sm:text-sm text-white/85">
              {catalogProducts.length} barang • Centang untuk belanja sekaligus
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {duplicateCount > 0 && (
              <button
                type="button"
                onClick={handleRemoveDuplicates}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-200/30 text-amber-100 px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer active:scale-95"
              >
                <Broom size={15} weight="bold" />
                <span>Hapus {duplicateCount} Duplikat</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLoadMasterSeed}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 border border-white/15 text-white px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer active:scale-95"
            >
              <Sparkle size={15} weight="fill" />
              <span>Paket Lengkap</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2.5 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <Plus size={15} weight="bold" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. BAR PENCARIAN & FILTER */}
      <section className="rounded-[24px] bg-white p-4 border border-stone-200/70 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <MagnifyingGlass
              size={16}
              weight="bold"
              className="text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari beras, minyak, telur, popok, obat..."
              className="w-full min-h-[42px] rounded-full bg-[#F6F5F1] pl-10 pr-4 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-[#3B665A]"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyRoutine((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold border transition-colors cursor-pointer shrink-0 active:scale-95 ${
              onlyRoutine
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#F6F5F1] border-transparent text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Sparkle size={14} weight="fill" className="text-[#B08968]" />
            <span>Rutin Saja</span>
          </button>
        </div>

        {/* Chip Filter Pos */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-stone-100 no-scrollbar">
          <button
            type="button"
            onClick={() => setFilterPocket('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
              filterPocket === 'all'
                ? 'bg-stone-800 text-white'
                : 'bg-[#F6F5F1] text-stone-500 hover:text-stone-800'
            }`}
          >
            Semua ({catalogProducts.length})
          </button>

          {activePockets.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() =>
                setFilterPocket((prev) => (prev === p.key ? 'all' : p.key))
              }
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                filterPocket === p.key
                  ? 'bg-[#EBF3EF] text-[#2F5249] border border-[#B5CFC6]'
                  : 'bg-[#F6F5F1] text-stone-500 hover:text-stone-800'
              }`}
            >
              {p.shortLabel}
            </button>
          ))}
        </div>
      </section>

      {/* 3. DAFTAR ITEM REFERENSI */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-2">
          <BookOpen
            size={32}
            weight="duotone"
            className="text-stone-300 mx-auto"
          />
          <p className="text-sm font-semibold text-stone-700">
            Belum ada item referensi
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleLoadMasterSeed}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] text-[#2F5249] px-4 py-2 text-xs font-bold cursor-pointer active:scale-95"
            >
              <Sparkle size={14} weight="fill" />
              <span>Muat Paket Lengkap</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-4 py-2 text-xs font-bold text-white cursor-pointer active:scale-95"
            >
              <Plus size={14} weight="bold" />
              <span>Tambah Referensi</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredProducts.map((item) => {
            const pocketCfg = getPocketInfo(item.category);
            const isSelected = Boolean(selectedIds[item.id]);
            const selectedQty = selectedIds[item.id] || 1;
            const shopeeUrl = buildShopeeAffiliateUrl(
              item.shopee_keyword || item.name,
              item.shopee_affiliate_url,
              item.category
            );

            return (
              <div
                key={item.id}
                className={`rounded-[24px] bg-white p-4 border transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#3B665A] ring-2 ring-[#3B665A]/15 bg-[#FAFDFB]'
                    : 'border-stone-200/70 hover:border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSelectItem(item.id)}
                    className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {isSelected ? (
                      <CheckSquare
                        size={20}
                        weight="fill"
                        className="text-[#3B665A] shrink-0 mt-0.5"
                      />
                    ) : (
                      <Square
                        size={20}
                        weight="regular"
                        className="text-stone-300 hover:text-stone-400 shrink-0 mt-0.5"
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-stone-800 leading-snug">
                        {item.name}
                      </h3>

                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${pocketCfg.bgLight} ${pocketCfg.textColor}`}
                        >
                          <Tag size={10} weight="fill" />
                          {pocketCfg.shortLabel}
                        </span>

                        <span className="text-[11px] text-stone-500">
                          {item.default_unit}
                        </span>
                      </div>

                      {Number(item.estimated_price) > 0 && (
                        <p className="text-xs font-bold text-[#3B665A] mt-2 tabular-nums">
                          ~Rp{' '}
                          {Number(item.estimated_price).toLocaleString('id-ID')}{' '}
                          <span className="text-[11px] font-normal text-stone-400">
                            / {item.default_unit}
                          </span>
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Aksi Cepat */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleRoutine(item)}
                      title={
                        item.is_featured ? 'Rutin (lepas)' : 'Tandai rutin'
                      }
                      className={`p-1.5 rounded-full transition-colors cursor-pointer active:scale-90 ${
                        item.is_featured
                          ? 'text-amber-600 bg-amber-50'
                          : 'text-stone-300 hover:text-amber-600 hover:bg-stone-50'
                      }`}
                    >
                      <Sparkle
                        size={14}
                        weight={item.is_featured ? 'fill' : 'regular'}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      title="Edit"
                      className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer active:scale-90"
                    >
                      <PencilSimple size={14} weight="bold" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCatalogItem(item)}
                      title="Hapus"
                      className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer active:scale-90"
                    >
                      <Trash size={14} weight="bold" />
                    </button>
                  </div>
                </div>

                {/* Bar Aksi Bawah */}
                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-stone-100">
                  {isSelected ? (
                    <div className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] p-1">
                      <button
                        type="button"
                        onClick={() => updateSelectedQty(item.id, -1)}
                        className="p-1 rounded-full bg-white text-[#2F5249] cursor-pointer active:scale-90"
                        aria-label="Kurangi"
                      >
                        <Minus size={11} weight="bold" />
                      </button>
                      <span className="text-xs font-bold text-[#2F5249] min-w-[2.5rem] text-center tabular-nums">
                        {selectedQty} {item.default_unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateSelectedQty(item.id, 1)}
                        className="p-1 rounded-full bg-white text-[#2F5249] cursor-pointer active:scale-90"
                        aria-label="Tambah"
                      >
                        <Plus size={11} weight="bold" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddSingleToShopping(item, 1)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] hover:bg-[#DFECE6] text-[#2F5249] px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer active:scale-95"
                    >
                      <Plus size={13} weight="bold" />
                      <span>Masuk Daftar</span>
                    </button>
                  )}

                  <a
                    href={shopeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-stone-200 hover:border-[#C46D3B] px-3 py-1.5 text-[11px] font-semibold text-stone-600 hover:text-[#C46D3B] transition-colors active:scale-95"
                  >
                    <span>Shopee</span>
                    <ArrowSquareOut size={12} weight="bold" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. FLOATING ACTION BAR */}
      {selectedCount > 0 && (
        <div className="fixed bottom-22 md:bottom-6 left-4 right-4 md:left-auto md:right-8 md:w-[420px] z-40 rounded-full bg-[#2F5249] text-white pl-5 pr-2 py-2 shadow-xl border border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold">
              {selectedCount} barang dipilih
            </p>
            {selectedEstimatedTotal > 0 && (
              <p className="text-[11px] text-emerald-200 truncate tabular-nums">
                ~Rp {selectedEstimatedTotal.toLocaleString('id-ID')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="rounded-full bg-white/12 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white/90 cursor-pointer active:scale-95"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={handleBatchAddToShopping}
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-emerald-50 px-4 py-2 text-xs font-bold shadow-2xs cursor-pointer active:scale-95"
            >
              <ShoppingCart size={14} weight="bold" />
              <span>Masukkan</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. SWIPEABLE BOTTOM SHEET: TAMBAH / EDIT REFERENSI */}
      <SwipeableSheet open={showModal} onClose={() => setShowModal(false)}>
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <h3 className="text-base font-bold text-stone-900">
              {editingItem ? 'Edit Referensi' : 'Tambah Referensi'}
            </h3>
            <p className="text-xs text-stone-500">
              Template kebutuhan rutin keluarga
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(false)}
            className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSaveCatalogItem} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Nama Barang
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Beras Pandan Wangi 5kg, Minyak 2L..."
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Pos
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                {activePockets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Satuan
              </label>
              <select
                value={formUnit}
                onChange={(e) => setFormUnit(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Estimasi Satuan (Rp)
            </label>
            <CurrencyInput
              allowEmpty
              placeholder="Opsional, misal 75.000"
              value={formPrice}
              onValueChange={(val) => setFormPrice(val ? String(val) : '')}
              className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl bg-[#F6F5F1] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formIsFeatured}
              onChange={(e) => setFormIsFeatured(e.target.checked)}
              className="h-4 w-4 rounded accent-[#3B665A]"
            />
            <div className="text-xs">
              <p className="font-semibold text-stone-800">
                Tampil di Kebutuhan Rutin
              </p>
              <p className="text-[11px] text-stone-500">
                Tombol tambah cepat 1-ketuk di Belanja
              </p>
            </div>
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
          >
            {editingItem ? 'Simpan Perubahan' : 'Simpan ke Katalog'}
          </button>
        </form>
      </SwipeableSheet>
    </div>
  );
}