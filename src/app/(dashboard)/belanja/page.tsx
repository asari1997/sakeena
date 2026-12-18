'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalCatalogItem, LocalShoppingItem } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { upsertPurchasedItemToPantry } from '@/lib/kitchen/pantrySync';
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
  Plus,
  ShoppingBag,
  ArrowSquareOut,
  CheckCircle,
  Trash,
  ThumbsUp,
  Sparkle,
  Tag,
  MagnifyingGlass,
  Check,
  Minus,
  ArrowCounterClockwise,
  X,
  BookOpen,
  Copy,
  ListChecks,
  SquaresFour,
  Circle,
} from '@phosphor-icons/react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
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
  maxWidthClass = 'max-w-sm',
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

export default function BelanjaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [filterTab, setFilterTab] = useState<
    'active' | 'requested' | 'purchased'
  >('active');
  const [filterPocket, setFilterPocket] = useState<string>('all');
  const [searchListQuery, setSearchListQuery] = useState<string>('');
  const [mobileFormOpen, setMobileFormOpen] = useState<boolean>(false);

  // Mode Tampilan: 'card' vs 'compact' (ceklis ringkas untuk toko fisik/grosir)
  const [viewMode, setViewMode] = useState<'card' | 'compact'>('card');
  const [copiedList, setCopiedList] = useState<boolean>(false);

  // Pos Anggaran Aktif Milik Keluarga
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );

  // Form tambah kebutuhan lengkap
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('dapur');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [selectedAffiliateUrl, setSelectedAffiliateUrl] = useState<
    string | undefined
  >(undefined);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal Konfirmasi Harga Aktual saat "Selesai Beli"
  const [purchasingItem, setPurchasingItem] =
    useState<LocalShoppingItem | null>(null);
  const [actualTotalCost, setActualTotalCost] = useState<string>('');

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);

    const pockets = getFamilyActivePockets(parsed.familyId);
    setActivePockets(pockets);
    if (pockets.length > 0) {
      setCategory(pockets[0].key);
    }
  }, []);

  const familyId = profile?.familyId || '';

  const allItems = useLiveQuery(
    async () => {
      if (!familyId) return [];
      const rows = await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter((item) => !item.deleted_at)
        .toArray();
      return rows.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    },
    [familyId],
    []
  );

  const catalogProducts = useLiveQuery(
    async () => {
      return await localDB.catalog_items
        .filter((item) => item.item_type === 'product')
        .toArray();
    },
    [],
    []
  );

  const featuredProducts = useMemo(
    () => catalogProducts.filter((item) => item.is_featured),
    [catalogProducts]
  );

  const suggestions = useMemo(() => {
    const query = itemName.trim().toLowerCase();
    if (!query || query.length < 2) return [];
    return catalogProducts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(query) ||
          c.shopee_keyword.toLowerCase().includes(query)
      )
      .slice(0, 6);
  }, [itemName, catalogProducts]);

  const filteredItems = useMemo(() => {
    const q = searchListQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filterTab === 'requested' && item.status !== 'requested')
        return false;
      if (filterTab === 'purchased' && item.status !== 'purchased')
        return false;
      if (
        filterTab === 'active' &&
        item.status !== 'approved' &&
        item.status !== 'in_cart' &&
        item.status !== 'requested'
      ) {
        return false;
      }

      if (filterPocket !== 'all' && item.category !== filterPocket) {
        return false;
      }

      if (q && !item.item_name.toLowerCase().includes(q)) {
        return false;
      }

      return true;
    });
  }, [allItems, filterTab, filterPocket, searchListQuery]);

  const requestedCount = useMemo(
    () => allItems.filter((i) => i.status === 'requested').length,
    [allItems]
  );

  const activeCount = useMemo(
    () => allItems.filter((i) => i.status !== 'purchased').length,
    [allItems]
  );

  const totalEstimatedActive = useMemo(
    () =>
      allItems
        .filter((i) => i.status !== 'purchased')
        .reduce(
          (sum, i) =>
            sum + Number(i.estimated_price || 0) * Number(i.quantity || 1),
          0
        ),
    [allItems]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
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

  const handleCopyShoppingList = async () => {
    triggerHaptic(10);
    const itemsToCopy = allItems.filter((item) => {
      if (item.status === 'purchased') return false;
      if (filterPocket !== 'all' && item.category !== filterPocket)
        return false;
      return true;
    });

    if (itemsToCopy.length === 0) {
      showToast('Tidak ada item aktif untuk disalin');
      return;
    }

    const grouped = new Map<string, LocalShoppingItem[]>();
    for (const item of itemsToCopy) {
      const list = grouped.get(item.category) || [];
      list.push(item);
      grouped.set(item.category, list);
    }

    const dateLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const lines: string[] = [
      `🛒 *Daftar Belanja Keluarga* (${dateLabel})`,
      filterPocket !== 'all'
        ? `Pos: ${getPocketInfo(filterPocket).shortLabel}`
        : '',
      '',
    ].filter((line, idx) => idx !== 1 || line !== '');

    let totalEst = 0;

    grouped.forEach((groupItems, pocketKey) => {
      const pocketName = getPocketInfo(pocketKey).shortLabel;
      lines.push(`*${pocketName}:*`);
      for (const it of groupItems) {
        const qtyStr = `${it.quantity} ${it.unit}`;
        const est = Number(it.estimated_price || 0) * Number(it.quantity || 1);
        totalEst += est;
        const estSuffix =
          est > 0 ? ` (~Rp ${est.toLocaleString('id-ID')})` : '';
        lines.push(`☐ ${it.item_name} — ${qtyStr}${estSuffix}`);
      }
      lines.push('');
    });

    lines.push(`Total: ${itemsToCopy.length} item`);
    if (totalEst > 0) {
      lines.push(`Estimasi dana: ~Rp ${totalEst.toLocaleString('id-ID')}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopiedList(true);
      showToast('Daftar tersalin, siap ditempel');
      setTimeout(() => setCopiedList(false), 2200);
    } catch {
      showToast('Gagal menyalin daftar');
    }
  };

  const handleSelectCatalogSuggestion = (catalogItem: LocalCatalogItem) => {
    setItemName(catalogItem.name);
    const validPocket = activePockets.some(
      (p) => p.key === catalogItem.category
    )
      ? catalogItem.category
      : activePockets[0]?.key || 'dapur';
    setCategory(validPocket);
    setUnit(catalogItem.default_unit || 'pcs');
    setEstimatedPrice(String(catalogItem.estimated_price || ''));
    setSelectedAffiliateUrl(catalogItem.shopee_affiliate_url || undefined);
    setShowSuggestions(false);
  };

  const handleQuickAddFeatured = async (catalogItem: LocalCatalogItem) => {
    if (!profile) return;
    triggerHaptic(10);
    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';
    const validPocket = activePockets.some(
      (p) => p.key === catalogItem.category
    )
      ? catalogItem.category
      : activePockets[0]?.key || 'dapur';

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: catalogItem.name,
      category: validPocket,
      quantity: 1,
      unit: catalogItem.default_unit || 'pcs',
      estimated_price: Number(catalogItem.estimated_price || 0),
      status: initialStatus,
      marketplace_keyword:
        catalogItem.shopee_keyword || sanitizeShopeeKeyword(catalogItem.name),
      affiliate_url: catalogItem.shopee_affiliate_url || undefined,
      is_restock_routine: true,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    showToast(`"${catalogItem.name}" ditambahkan`);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !profile) return;

    triggerHaptic(12);
    const cleanName = itemName.trim();
    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: cleanName,
      category,
      quantity: Number(quantity) || 1,
      unit: unit || 'pcs',
      estimated_price: Number(estimatedPrice) || 0,
      status: initialStatus,
      marketplace_keyword: sanitizeShopeeKeyword(cleanName),
      affiliate_url: selectedAffiliateUrl,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setItemName('');
    setQuantity('1');
    setUnit('pcs');
    setEstimatedPrice('');
    setSelectedAffiliateUrl(undefined);
    setShowSuggestions(false);
    setMobileFormOpen(false);
    showToast(
      profile.role === 'kid'
        ? `Titipan "${cleanName}" terkirim`
        : `"${cleanName}" ditambahkan`
    );
    syncEngine.syncAll(profile.familyId);
  };

  const handleAdjustQuantity = async (
    item: LocalShoppingItem,
    delta: number
  ) => {
    if (!profile) return;
    const nextQty = Math.max(1, Number(item.quantity || 1) + delta);
    if (nextQty === item.quantity) return;

    triggerHaptic(6);
    await localDB.shopping_items.update(item.id, {
      quantity: nextQty,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleApproveRequest = async (id: string) => {
    if (!profile) return;
    triggerHaptic(10);
    await localDB.shopping_items.update(id, {
      status: 'approved',
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    showToast('Titipan disetujui');
    syncEngine.syncAll(profile.familyId);
  };

  const openPurchaseModal = (item: LocalShoppingItem) => {
    triggerHaptic(8);
    const estTotal =
      Number(item.estimated_price || 0) * Number(item.quantity || 1);
    setPurchasingItem(item);
    setActualTotalCost(estTotal > 0 ? String(estTotal) : '');
  };

  const handleConfirmPurchased = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !purchasingItem) return;

    triggerHaptic(14);
    const now = new Date().toISOString();
    const finalAmount = Number(actualTotalCost) || 0;

    await localDB.shopping_items.update(purchasingItem.id, {
      status: 'purchased',
      updated_at: now,
      sync_status: 'pending',
    });

    const isKitchenItem = purchasingItem.category === 'dapur';
    if (isKitchenItem) {
      upsertPurchasedItemToPantry(
        profile.familyId,
        purchasingItem.item_name,
        purchasingItem.quantity,
        purchasingItem.unit
      );
    }

    if (finalAmount > 0) {
      await localDB.transactions.add({
        id: uuidv4(),
        family_id: profile.familyId,
        recorded_by: profile.memberId,
        title: `Belanja: ${purchasingItem.item_name} (${purchasingItem.quantity} ${purchasingItem.unit})`,
        amount: finalAmount,
        type: 'expense',
        category: purchasingItem.category,
        transaction_date: now.split('T')[0],
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      });
      showToast(
        isKitchenItem
          ? 'Tercatat di Keuangan & Stok Dapur'
          : 'Tercatat ke Pos Keuangan'
      );
    } else {
      showToast(
        isKitchenItem ? 'Masuk Stok Dapur' : 'Ditandai sudah dibeli'
      );
    }

    setPurchasingItem(null);
    setActualTotalCost('');
    syncEngine.syncAll(profile.familyId);
  };

  const handleReorderItem = async (item: LocalShoppingItem) => {
    if (!profile) return;
    triggerHaptic(10);
    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: item.item_name,
      category: item.category,
      quantity: item.quantity || 1,
      unit: item.unit || 'pcs',
      estimated_price: item.estimated_price || 0,
      status: profile.role === 'kid' ? 'requested' : 'approved',
      marketplace_keyword: item.marketplace_keyword,
      affiliate_url: item.affiliate_url,
      is_restock_routine: true,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });
    showToast(`"${item.item_name}" masuk daftar aktif`);
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    triggerHaptic(10);
    await localDB.shopping_items.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-5 md:space-y-6 pb-8 antialiased">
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
          <div>
            <p className="text-xs font-medium text-emerald-100/85">
              Daftar Kebutuhan Keluarga
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white tracking-tight">
              Belanja & Keranjang
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85 tabular-nums">
              {activeCount} item aktif • Est.{' '}
              <span className="font-bold text-white">
                Rp {totalEstimatedActive.toLocaleString('id-ID')}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleCopyShoppingList}
              title="Salin daftar belanja aktif"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-all cursor-pointer active:scale-95"
            >
              {copiedList ? (
                <>
                  <Check size={14} weight="bold" className="text-emerald-200" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy size={14} weight="bold" />
                  <span>Salin</span>
                </>
              )}
            </button>

            <Link
              href="/belanja/katalog"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/14 hover:bg-white/22 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-all active:scale-95"
            >
              <BookOpen size={14} weight="bold" />
              <span>Katalog</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setMobileFormOpen((prev) => !prev);
              }}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] px-4 py-2 text-xs font-bold shadow-xs cursor-pointer active:scale-95"
            >
              {mobileFormOpen ? (
                <>
                  <X size={14} weight="bold" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Plus size={14} weight="bold" />
                  <span>{profile.role === 'kid' ? 'Titip' : 'Tambah'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 2. GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
        {/* KOLOM KIRI: Form + Kebutuhan Rutin */}
        <div
          className={`lg:col-span-4 lg:sticky lg:top-8 space-y-5 ${
            mobileFormOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <form
            onSubmit={handleAddItem}
            className="rounded-[26px] bg-white p-5 border border-stone-200/70 space-y-3.5"
          >
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                {profile.role === 'kid'
                  ? 'Titip Kebutuhan'
                  : 'Catat Kebutuhan'}
              </h2>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Ketik untuk saran harga otomatis dari katalog
              </p>
            </div>

            <div className="relative">
              <div className="relative">
                <MagnifyingGlass
                  size={15}
                  weight="bold"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Beras 5kg, Popok, Minyak..."
                  value={itemName}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  onChange={(e) => {
                    setItemName(e.target.value);
                    setSelectedAffiliateUrl(undefined);
                    setShowSuggestions(true);
                  }}
                  className="w-full min-h-[46px] rounded-2xl border border-stone-200 bg-[#F6F5F1] pl-9 pr-3.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                />
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                  {suggestions.map((sug) => {
                    const sugPocket = getPocketInfo(sug.category);
                    return (
                      <button
                        key={sug.id}
                        type="button"
                        onMouseDown={() => handleSelectCatalogSuggestion(sug)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-[#F6F5F1] border-b border-stone-100 last:border-b-0 cursor-pointer"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-semibold text-stone-800 truncate">
                            {sug.name}
                          </p>
                          <p className="text-[10px] text-stone-500">
                            {sugPocket.shortLabel} • {sug.default_unit}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#3B665A] shrink-0 tabular-nums">
                          ~Rp {Number(sug.estimated_price).toLocaleString('id-ID')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                  Jumlah ({unit})
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                  Pos
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-2.5 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
                >
                  {activePockets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                Estimasi Satuan (Rp)
              </label>
              <CurrencyInput
                allowEmpty
                placeholder="Opsional"
                value={estimatedPrice}
                onValueChange={(val) =>
                  setEstimatedPrice(val ? String(val) : '')
                }
                className="w-full min-h-[42px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-sm text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 text-xs font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus size={15} weight="bold" />
              <span>
                {profile.role === 'kid' ? 'Kirim Titipan' : 'Simpan ke Daftar'}
              </span>
            </button>
          </form>

          {/* Rak Kebutuhan Rutin */}
          {featuredProducts.length > 0 && (
            <div className="rounded-[26px] bg-white p-5 border border-stone-200/70 space-y-3">
              <div className="flex items-center gap-1.5">
                <Sparkle size={16} weight="fill" className="text-[#B08968]" />
                <h2 className="text-xs font-bold text-stone-900">
                  Kebutuhan Rutin
                </h2>
              </div>

              <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 no-scrollbar">
                {featuredProducts.slice(0, 6).map((prod) => {
                  const prodPocket = getPocketInfo(prod.category);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => handleQuickAddFeatured(prod)}
                      className="shrink-0 lg:shrink flex items-center justify-between gap-2.5 rounded-2xl bg-[#F6F5F1] hover:bg-[#EBF3EF] px-3.5 py-2.5 text-left transition-colors cursor-pointer active:scale-[0.98]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-800 truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-stone-500 tabular-nums">
                          ~Rp {Number(prod.estimated_price).toLocaleString('id-ID')}{' '}
                          • {prodPocket.shortLabel}
                        </p>
                      </div>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#3B665A] shrink-0 shadow-2xs">
                        <Plus size={14} weight="bold" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* KOLOM KANAN: Filter & Daftar */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-[24px] bg-white p-4 border border-stone-200/70 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {/* Tab Status */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setFilterTab('active')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'active'
                      ? 'bg-[#3B665A] text-white'
                      : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  Aktif ({activeCount})
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab('requested')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'requested'
                      ? 'bg-amber-700 text-white'
                      : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  <span>Titipan</span>
                  {requestedCount > 0 && (
                    <span className="rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.2 text-[10px] font-bold">
                      {requestedCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab('purchased')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'purchased'
                      ? 'bg-stone-800 text-white'
                      : 'bg-[#F6F5F1] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  Terbeli
                </button>
              </div>

              {/* Switch Mode & Search */}
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full bg-[#F6F5F1] p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('card')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      viewMode === 'card'
                        ? 'bg-white text-stone-800 shadow-2xs'
                        : 'text-stone-500'
                    }`}
                  >
                    <SquaresFour size={13} weight="bold" />
                    <span>Kartu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('compact')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      viewMode === 'compact'
                        ? 'bg-white text-[#2F5249] shadow-2xs'
                        : 'text-stone-500'
                    }`}
                  >
                    <ListChecks size={13} weight="bold" />
                    <span>Daftar</span>
                  </button>
                </div>

                <div className="relative flex-1 sm:w-40">
                  <MagnifyingGlass
                    size={14}
                    weight="bold"
                    className="text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="text"
                    value={searchListQuery}
                    onChange={(e) => setSearchListQuery(e.target.value)}
                    placeholder="Cari..."
                    className="w-full rounded-full bg-[#F6F5F1] pl-8 pr-3 py-1.5 text-xs text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-stone-200"
                  />
                </div>
              </div>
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
                Semua Pos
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
          </div>

          {/* Daftar Item */}
          {filteredItems.length === 0 ? (
            <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-2">
              <ShoppingBag
                size={32}
                weight="duotone"
                className="text-stone-300 mx-auto"
              />
              <p className="text-sm font-semibold text-stone-700">
                Belum ada item
              </p>
              <button
                type="button"
                onClick={() => setMobileFormOpen(true)}
                className="lg:hidden mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-4 py-2 text-xs font-bold text-white cursor-pointer active:scale-95"
              >
                <Plus size={14} weight="bold" />
                <span>Tambah Kebutuhan</span>
              </button>
            </div>
          ) : viewMode === 'compact' ? (
            /* MODE TOKO FISIK */
            <div className="rounded-[24px] bg-white border border-stone-200/70 divide-y divide-stone-100 overflow-hidden">
              {filteredItems.map((item) => {
                const pocketCfg = getPocketInfo(item.category);
                const subtotal =
                  Number(item.estimated_price || 0) *
                  Number(item.quantity || 1);
                const isPurchased = item.status === 'purchased';

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        isPurchased
                          ? handleReorderItem(item)
                          : openPurchaseModal(item)
                      }
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {isPurchased ? (
                        <CheckCircle
                          size={22}
                          weight="fill"
                          className="text-[#3B665A] shrink-0"
                        />
                      ) : (
                        <Circle
                          size={22}
                          weight="regular"
                          className="text-stone-300 hover:text-[#3B665A] shrink-0"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isPurchased
                              ? 'line-through text-stone-400'
                              : 'text-stone-800'
                          }`}
                        >
                          {item.item_name}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5 tabular-nums">
                          <span className="font-medium text-stone-600">
                            {item.quantity} {item.unit}
                          </span>
                          <span>•</span>
                          <span>{pocketCfg.shortLabel}</span>
                          {subtotal > 0 && (
                            <>
                              <span>•</span>
                              <span>
                                ~Rp {subtotal.toLocaleString('id-ID')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isPurchased && (
                        <div className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F1] px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item, -1)}
                            className="p-0.5 text-stone-500 hover:text-stone-800 cursor-pointer"
                            aria-label="Kurangi"
                          >
                            <Minus size={12} weight="bold" />
                          </button>
                          <span className="text-[11px] font-bold text-stone-700 min-w-[1.25rem] text-center tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item, 1)}
                            className="p-0.5 text-stone-500 hover:text-stone-800 cursor-pointer"
                            aria-label="Tambah"
                          >
                            <Plus size={12} weight="bold" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(item.id)}
                        title="Hapus"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full cursor-pointer active:scale-90"
                      >
                        <Trash size={15} weight="bold" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* MODE KARTU */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredItems.map((item) => {
                const pocketCfg = getPocketInfo(item.category);
                const shopeeUrl = buildShopeeAffiliateUrl(
                  item.marketplace_keyword || item.item_name,
                  item.affiliate_url,
                  item.category
                );
                const subtotal =
                  Number(item.estimated_price || 0) *
                  Number(item.quantity || 1);

                return (
                  <div
                    key={item.id}
                    className="rounded-[24px] bg-white p-4 sm:p-5 border border-stone-200/70 hover:border-stone-300 transition-colors flex flex-col justify-between gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <h3
                          className={`text-sm sm:text-base font-bold leading-snug ${
                            item.status === 'purchased'
                              ? 'line-through text-stone-400'
                              : 'text-stone-800'
                          }`}
                        >
                          {item.item_name}
                        </h3>

                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pocketCfg.bgLight} ${pocketCfg.textColor}`}
                          >
                            <Tag size={11} weight="fill" />
                            {pocketCfg.shortLabel}
                          </span>
                          {item.status === 'requested' && (
                            <span className="rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                              Titipan
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-3 flex-wrap">
                          {item.status !== 'purchased' ? (
                            <div className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F1] p-1">
                              <button
                                type="button"
                                onClick={() => handleAdjustQuantity(item, -1)}
                                className="p-1 rounded-full bg-white text-stone-600 hover:text-[#3B665A] cursor-pointer active:scale-90"
                                aria-label="Kurangi"
                              >
                                <Minus size={12} weight="bold" />
                              </button>
                              <span className="px-2 text-xs font-bold text-stone-800 tabular-nums">
                                {item.quantity} {item.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAdjustQuantity(item, 1)}
                                className="p-1 rounded-full bg-white text-stone-600 hover:text-[#3B665A] cursor-pointer active:scale-90"
                                aria-label="Tambah"
                              >
                                <Plus size={12} weight="bold" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-stone-500">
                              {item.quantity} {item.unit}
                            </span>
                          )}

                          {subtotal > 0 && (
                            <span className="text-xs text-stone-500 tabular-nums">
                              ~Rp{' '}
                              <strong className="font-bold text-stone-700">
                                {subtotal.toLocaleString('id-ID')}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(item.id)}
                        title="Hapus"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full hover:bg-rose-50 cursor-pointer shrink-0 active:scale-90"
                      >
                        <Trash size={16} weight="bold" />
                      </button>
                    </div>

                    {item.status !== 'purchased' ? (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
                        {item.status === 'requested' &&
                        profile.role !== 'kid' ? (
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(item.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-1.5 text-xs font-bold hover:bg-amber-100 cursor-pointer active:scale-95"
                          >
                            <ThumbsUp size={14} weight="fill" />
                            <span>Setujui</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPurchaseModal(item)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] text-[#2F5249] hover:bg-[#DFECE6] px-3.5 py-1.5 text-xs font-bold cursor-pointer active:scale-95"
                          >
                            <CheckCircle size={14} weight="fill" />
                            <span>Selesai</span>
                          </button>
                        )}

                        <a
                          href={shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#C46D3B] hover:bg-[#B05E30] px-4 py-1.5 text-xs font-bold text-white transition-colors active:scale-95"
                        >
                          <span>Shopee</span>
                          <ArrowSquareOut size={13} weight="bold" />
                        </a>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end pt-3 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => handleReorderItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F5F1] hover:bg-[#EBF3EF] text-[#2F5249] px-3.5 py-1.5 text-xs font-bold cursor-pointer active:scale-95"
                        >
                          <ArrowCounterClockwise size={14} weight="bold" />
                          <span>Beli Lagi</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM SHEET: KONFIRMASI SELESAI BELI */}
      <SwipeableSheet
        open={Boolean(purchasingItem)}
        onClose={() => setPurchasingItem(null)}
      >
        {purchasingItem && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Selesai Beli
                </h3>
                <p className="text-xs text-stone-500">
                  {purchasingItem.item_name} ({purchasingItem.quantity}{' '}
                  {purchasingItem.unit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPurchasingItem(null)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchased} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  Total Harga Aktual (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="Isi 0 jika tidak dicatat ke Keuangan"
                  value={actualTotalCost}
                  onChange={(e) => setActualTotalCost(e.target.value)}
                  autoFocus
                  className="w-full min-h-[48px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm font-bold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                />
                <p className="text-[11px] text-stone-500 mt-1.5">
                  Masuk ke{' '}
                  <span className="font-semibold text-[#3B665A]">
                    {getPocketInfo(purchasingItem.category).label}
                  </span>{' '}
                  di Keuangan.
                </p>
              </div>

              <button
                type="submit"
                className="w-full min-h-[50px] rounded-full bg-[#3B665A] hover:bg-[#31554B] text-sm font-bold text-white transition-all cursor-pointer active:scale-[0.98]"
              >
                Simpan & Terbeli
              </button>
            </form>
          </>
        )}
      </SwipeableSheet>
    </div>
  );
}