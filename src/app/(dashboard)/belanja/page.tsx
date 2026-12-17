'use client';

import { useEffect, useMemo, useState } from 'react';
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
  ExternalLink,
  CheckCircle2,
  Trash2,
  ThumbsUp,
  Sparkles,
  Tag,
  Search,
  Check,
  Minus,
  RotateCcw,
  X,
  BookOpen,
  Copy,
  ListChecks,
  LayoutGrid,
  Circle,
} from 'lucide-react';
import { CurrencyInput } from '@/components/ui/CurrencyInput';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

export default function BelanjaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [filterTab, setFilterTab] = useState<'active' | 'requested' | 'purchased'>('active');
  const [filterPocket, setFilterPocket] = useState<string>('all');
  const [searchListQuery, setSearchListQuery] = useState<string>('');
  const [mobileFormOpen, setMobileFormOpen] = useState<boolean>(false);

  // Mode Tampilan: 'card' (default) vs 'compact' (ceklis ringkas untuk toko fisik/grosir)
  const [viewMode, setViewMode] = useState<'card' | 'compact'>('card');
  const [copiedList, setCopiedList] = useState<boolean>(false);

  // Pos Anggaran Aktif Milik Keluarga (Sinkron dengan Keuangan)
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );

  // Form tambah kebutuhan lengkap
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('dapur');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [selectedAffiliateUrl, setSelectedAffiliateUrl] = useState<string | undefined>(
    undefined
  );
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal Konfirmasi Harga Aktual saat "Selesai Beli"
  const [purchasingItem, setPurchasingItem] = useState<LocalShoppingItem | null>(null);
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

  // Query Reaktif Item Belanja Keluarga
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

  // Query Reaktif Katalog Produk Shopee dari Dexie.js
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

  // Saran Autocomplete saat mengetik nama barang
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
      if (filterTab === 'requested' && item.status !== 'requested') return false;
      if (filterTab === 'purchased' && item.status !== 'purchased') return false;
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

  // Salin ringkasan daftar belanja aktif siap kirim ke Obrolan Keluarga / WhatsApp
  const handleCopyShoppingList = async () => {
    const itemsToCopy = allItems.filter((item) => {
      if (item.status === 'purchased') return false;
      if (filterPocket !== 'all' && item.category !== filterPocket) return false;
      return true;
    });

    if (itemsToCopy.length === 0) {
      showToast('Tidak ada item aktif untuk disalin');
      return;
    }

    // Kelompokkan per pos anggaran agar rapi saat belanja di toko fisik/grosir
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
      showToast('Daftar belanja tersalin! Siap ditempel ke Obrolan / WA');
      setTimeout(() => setCopiedList(false), 2200);
    } catch {
      showToast('Gagal menyalin daftar belanja');
    }
  };

  const handleSelectCatalogSuggestion = (catalogItem: LocalCatalogItem) => {
    setItemName(catalogItem.name);
    const validPocket = activePockets.some((p) => p.key === catalogItem.category)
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
    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';
    const validPocket = activePockets.some((p) => p.key === catalogItem.category)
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
    showToast(`"${catalogItem.name}" masuk ke daftar belanja`);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !profile) return;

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
        ? `Titipan "${cleanName}" terkirim ke orang tua`
        : `"${cleanName}" ditambahkan ke daftar belanja`
    );
    syncEngine.syncAll(profile.familyId);
  };

  const handleAdjustQuantity = async (item: LocalShoppingItem, delta: number) => {
    if (!profile) return;
    const nextQty = Math.max(1, Number(item.quantity || 1) + delta);
    if (nextQty === item.quantity) return;

    await localDB.shopping_items.update(item.id, {
      quantity: nextQty,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleApproveRequest = async (id: string) => {
    if (!profile) return;
    await localDB.shopping_items.update(id, {
      status: 'approved',
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    showToast('Titipan anak disetujui');
    syncEngine.syncAll(profile.familyId);
  };

  const openPurchaseModal = (item: LocalShoppingItem) => {
    const estTotal = Number(item.estimated_price || 0) * Number(item.quantity || 1);
    setPurchasingItem(item);
    setActualTotalCost(estTotal > 0 ? String(estTotal) : '');
  };

  const handleConfirmPurchased = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !purchasingItem) return;

    const now = new Date().toISOString();
    const finalAmount = Number(actualTotalCost) || 0;

    await localDB.shopping_items.update(purchasingItem.id, {
      status: 'purchased',
      updated_at: now,
      sync_status: 'pending',
    });

    // Integrasi otomatis ke Daftar Stok Dapur (/dapur) jika kategori dapur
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
          ? 'Terbeli, tercatat di Keuangan & masuk Stok Dapur'
          : 'Terbeli & otomatis tercatat ke Pos Keuangan'
      );
    } else {
      showToast(
        isKitchenItem
          ? 'Item ditandai terbeli & masuk Stok Dapur'
          : 'Item ditandai sudah dibeli'
      );
    }

    setPurchasingItem(null);
    setActualTotalCost('');
    syncEngine.syncAll(profile.familyId);
  };

  const handleReorderItem = async (item: LocalShoppingItem) => {
    if (!profile) return;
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
    showToast(`"${item.item_name}" dimasukkan kembali ke daftar aktif`);
    syncEngine.syncAll(profile.familyId);
  };

  const handleSoftDelete = async (id: string) => {
    if (!profile) return;
    await localDB.shopping_items.update(id, {
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER HIJAU SAGE KALEM */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-normal text-white/80">
              Daftar Kebutuhan Rumah Tangga
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-medium text-white tracking-tight">
              Belanja & Keranjang Keluarga
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-normal text-white/85">
              {activeCount} kebutuhan aktif • Estimasi total{' '}
              <span className="font-semibold text-white">
                Rp {totalEstimatedActive.toLocaleString('id-ID')}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {/* Tombol Salin List untuk Toko Fisik / Chat Obrolan */}
            <button
              type="button"
              onClick={handleCopyShoppingList}
              title="Salin daftar belanja aktif untuk dikirim ke Obrolan atau dibawa ke toko fisik"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {copiedList ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-200" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin List</span>
                </>
              )}
            </button>

            <Link
              href="/belanja/katalog"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/15 px-3.5 py-2 text-xs font-medium text-white transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Katalog</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileFormOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] px-3.5 py-2 text-xs font-medium shadow-2xs cursor-pointer"
            >
              {mobileFormOpen ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{profile.role === 'kid' ? 'Titip Beli' : 'Tambah'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 2. GRID UTAMA 2 KOLOM: Form + Rutin Kiri (4 Kolom) & Daftar Belanja Kanan (8 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        {/* KOLOM KIRI: Form Tambah Kebutuhan + Rak Kebutuhan Rutin */}
        <div
          className={`lg:col-span-4 lg:sticky lg:top-8 space-y-5 ${
            mobileFormOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Form Tambah Kebutuhan */}
          <form
            onSubmit={handleAddItem}
            className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5"
          >
            <div>
              <h2 className="text-sm font-semibold text-stone-800">
                {profile.role === 'kid'
                  ? 'Titip Kebutuhan ke Ayah & Ibu'
                  : 'Catat Kebutuhan Baru'}
              </h2>
              <p className="text-[11px] font-normal text-stone-500 mt-0.5">
                Ketik nama barang untuk saran harga otomatis dari katalog
              </p>
            </div>

            <div className="relative">
              <label className="block text-[11px] font-medium text-stone-600 mb-1">
                Nama Barang
              </label>
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Misal: Beras 5kg, Popok, Minyak..."
                  value={itemName}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  onChange={(e) => {
                    setItemName(e.target.value);
                    setSelectedAffiliateUrl(undefined);
                    setShowSuggestions(true);
                  }}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] pl-8.5 pr-3 py-2.5 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              {/* Dropdown Saran Katalog Master */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white border border-stone-200 shadow-lg overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#F8F7F4] border-b border-stone-100 text-[10px] font-medium text-stone-500">
                    Pilih dari Katalog
                  </div>
                  {suggestions.map((sug) => {
                    const sugPocket = getPocketInfo(sug.category);
                    return (
                      <button
                        key={sug.id}
                        type="button"
                        onMouseDown={() => handleSelectCatalogSuggestion(sug)}
                        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#F3F7F5] transition-colors border-b border-stone-100 last:border-b-0 cursor-pointer"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-medium text-stone-800 truncate">
                            {sug.name}
                          </p>
                          <p className="text-[10px] font-normal text-stone-500">
                            Pos {sugPocket.shortLabel} • {sug.default_unit}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#3B665A] shrink-0">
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
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Jumlah ({unit})
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Pos Anggaran
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-2.5 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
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
              <label className="block text-[11px] font-medium text-stone-600 mb-1">
                Estimasi Harga Satuan (Rp)
              </label>
              <CurrencyInput
                allowEmpty
                placeholder="Opsional"
                value={estimatedPrice}
                onValueChange={(val) => setEstimatedPrice(val ? String(val) : '')}
                className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-sm font-normal text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] py-2.5 px-4 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{profile.role === 'kid' ? 'Kirim Titipan' : 'Simpan ke Daftar'}</span>
            </button>
          </form>

          {/* Rak Cepat Kebutuhan Rutin Keluarga */}
          {featuredProducts.length > 0 && (
            <div className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#B08968]" strokeWidth={1.8} />
                <h2 className="text-xs font-semibold text-stone-800">
                  Kebutuhan Rutin Keluarga
                </h2>
              </div>

              <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                {featuredProducts.slice(0, 6).map((prod) => {
                  const prodPocket = getPocketInfo(prod.category);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => handleQuickAddFeatured(prod)}
                      className="shrink-0 lg:shrink flex items-center justify-between gap-2.5 rounded-2xl bg-[#F8F7F4] hover:bg-[#EEF4F1] border border-stone-200/70 hover:border-[#8AB0A2] px-3 py-2.5 text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-stone-800 truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] font-normal text-stone-500">
                          ~Rp {Number(prod.estimated_price).toLocaleString('id-ID')} •{' '}
                          {prodPocket.shortLabel}
                        </p>
                      </div>
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white border border-stone-200/80 text-[#3B665A] shrink-0">
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* KOLOM KANAN: Filter Status, Mode Ringkas Toko Fisik & Daftar Belanja */}
        <div className="lg:col-span-8 space-y-4">
          {/* Bar Filter Status, Mode Tampilan, Pencarian & Pos Anggaran */}
          <div className="rounded-[24px] bg-white p-4 border border-stone-200/75 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {/* Tab Status */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setFilterTab('active')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'active'
                      ? 'bg-[#3B665A] text-white'
                      : 'bg-[#F5F3EE] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  Aktif ({activeCount})
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab('requested')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'requested'
                      ? 'bg-amber-700 text-white'
                      : 'bg-[#F5F3EE] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  <span>Titipan Anak</span>
                  {requestedCount > 0 && (
                    <span className="rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-semibold">
                      {requestedCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab('purchased')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    filterTab === 'purchased'
                      ? 'bg-stone-800 text-white'
                      : 'bg-[#F5F3EE] text-stone-600 hover:bg-stone-200/70'
                  }`}
                >
                  Sudah Dibeli
                </button>
              </div>

              {/* Switch Mode Ringkas (Toko Fisik) + Cari */}
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex rounded-xl bg-[#F5F3EE] p-0.5 shrink-0"
                  title="Ganti tampilan kartu atau ceklis ringkas untuk belanja di toko fisik"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('card')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      viewMode === 'card'
                        ? 'bg-white text-stone-800 shadow-2xs'
                        : 'text-stone-500 hover:text-stone-700'
                    }`}
                  >
                    <LayoutGrid className="h-3 w-3" />
                    <span>Kartu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('compact')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      viewMode === 'compact'
                        ? 'bg-white text-[#2F5249] shadow-2xs'
                        : 'text-stone-500 hover:text-stone-700'
                    }`}
                  >
                    <ListChecks className="h-3 w-3" />
                    <span>Daftar</span>
                  </button>
                </div>

                <div className="relative flex-1 sm:w-40">
                  <Search
                    className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={searchListQuery}
                    onChange={(e) => setSearchListQuery(e.target.value)}
                    placeholder="Cari..."
                    className="w-full rounded-xl bg-[#F8F7F4] pl-8 pr-3 py-1.5 text-xs font-normal text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-stone-200"
                  />
                </div>
              </div>
            </div>

            {/* Chip Filter Pos Anggaran */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setFilterPocket('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                  filterPocket === 'all'
                    ? 'bg-stone-800 text-white'
                    : 'bg-[#F8F7F4] text-stone-500 hover:text-stone-800'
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
                  className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                    filterPocket === p.key
                      ? 'bg-[#EBF3EF] text-[#2F5249] border border-[#B5CFC6]'
                      : 'bg-[#F8F7F4] text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {p.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Daftar Item Belanja */}
          {filteredItems.length === 0 ? (
            <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-2">
              <ShoppingBag
                className="h-8 w-8 text-stone-300 mx-auto"
                strokeWidth={1.5}
              />
              <p className="text-sm font-medium text-stone-700">
                Belum ada item di tampilan ini
              </p>
              <p className="text-xs font-normal text-stone-500 max-w-sm mx-auto">
                Tambahkan kebutuhan baru atau pilih dari kebutuhan rutin keluarga.
              </p>
              <button
                type="button"
                onClick={() => setMobileFormOpen(true)}
                className="lg:hidden mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Kebutuhan</span>
              </button>
            </div>
          ) : viewMode === 'compact' ? (
            /* MODE TOKO FISIK / GROSIR: Daftar Ceklis Ringkas 1-Baris per Item */
            <div className="rounded-[24px] bg-white border border-stone-200/75 divide-y divide-stone-100 overflow-hidden">
              {filteredItems.map((item) => {
                const pocketCfg = getPocketInfo(item.category);
                const subtotal =
                  Number(item.estimated_price || 0) * Number(item.quantity || 1);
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
                        <CheckCircle2
                          className="h-5 w-5 text-[#3B665A] shrink-0"
                          strokeWidth={1.85}
                        />
                      ) : (
                        <Circle
                          className="h-5 w-5 text-stone-300 hover:text-[#3B665A] shrink-0"
                          strokeWidth={1.85}
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium truncate ${
                            isPurchased
                              ? 'line-through text-stone-400'
                              : 'text-stone-800'
                          }`}
                        >
                          {item.item_name}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5">
                          <span className="font-medium text-stone-600">
                            {item.quantity} {item.unit}
                          </span>
                          <span>•</span>
                          <span>{pocketCfg.shortLabel}</span>
                          {subtotal > 0 && (
                            <>
                              <span>•</span>
                              <span>~Rp {subtotal.toLocaleString('id-ID')}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isPurchased && (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3EE] px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item, -1)}
                            className="p-0.5 text-stone-500 hover:text-stone-800 cursor-pointer"
                            aria-label="Kurangi"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="text-[11px] font-semibold text-stone-700 min-w-[1.25rem] text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustQuantity(item, 1)}
                            className="p-0.5 text-stone-500 hover:text-stone-800 cursor-pointer"
                            aria-label="Tambah"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(item.id)}
                        title="Hapus item"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* MODE KARTU LENGKAP */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredItems.map((item) => {
                const pocketCfg = getPocketInfo(item.category);
                const shopeeUrl = buildShopeeAffiliateUrl(
                  item.marketplace_keyword || item.item_name,
                  item.affiliate_url,
                  item.category
                );
                const subtotal =
                  Number(item.estimated_price || 0) * Number(item.quantity || 1);

                return (
                  <div
                    key={item.id}
                    className="rounded-[24px] bg-white p-4 sm:p-5 border border-stone-200/75 hover:border-stone-300/90 transition-colors flex flex-col justify-between gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3
                            className={`text-sm sm:text-base font-semibold leading-snug ${
                              item.status === 'purchased'
                                ? 'line-through text-stone-400'
                                : 'text-stone-800'
                            }`}
                          >
                            {item.item_name}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${pocketCfg.bgLight} ${pocketCfg.textColor}`}
                          >
                            <Tag className="h-2.5 w-2.5" />
                            {pocketCfg.shortLabel}
                          </span>
                          {item.status === 'requested' && (
                            <span className="rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 px-2 py-0.5 text-[10px] font-medium">
                              Titipan Anak
                            </span>
                          )}
                        </div>

                        {/* Stepper Jumlah + Estimasi Harga */}
                        <div className="flex items-center gap-3 mt-3 flex-wrap">
                          {item.status !== 'purchased' ? (
                            <div className="inline-flex items-center gap-1 rounded-xl bg-[#F5F3EE] p-1">
                              <button
                                type="button"
                                onClick={() => handleAdjustQuantity(item, -1)}
                                className="p-1 rounded-lg bg-white text-stone-600 hover:text-[#3B665A] transition-colors cursor-pointer"
                                aria-label="Kurangi jumlah"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="px-2 text-xs font-medium text-stone-800">
                                {item.quantity} {item.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAdjustQuantity(item, 1)}
                                className="p-1 rounded-lg bg-white text-stone-600 hover:text-[#3B665A] transition-colors cursor-pointer"
                                aria-label="Tambah jumlah"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-normal text-stone-500">
                              Jumlah: {item.quantity} {item.unit}
                            </span>
                          )}

                          {subtotal > 0 && (
                            <span className="text-xs font-normal text-stone-500">
                              ~Rp{' '}
                              <strong className="font-semibold text-stone-700">
                                {subtotal.toLocaleString('id-ID')}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSoftDelete(item.id)}
                        title="Hapus item"
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    {/* Tombol Aksi Bawah */}
                    {item.status !== 'purchased' ? (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
                        {item.status === 'requested' && profile.role !== 'kid' ? (
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(item.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 text-xs font-medium hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                            <span>Setujui</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPurchaseModal(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF3EF] text-[#2F5249] hover:bg-[#DFECE6] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Selesai Beli</span>
                          </button>
                        )}

                        <a
                          href={shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C46D3B] hover:bg-[#B05E30] px-3.5 py-1.5 text-xs font-medium text-white transition-colors"
                        >
                          <span>Shopee</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.8} />
                        </a>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end pt-3 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => handleReorderItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] text-[#2F5249] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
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

      {/* MODAL KONFIRMASI SELESAI BELI & CATAT PENGELUARAN */}
      {purchasingItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  Konfirmasi Selesai Beli
                </h3>
                <p className="text-xs font-normal text-stone-500">
                  {purchasingItem.item_name} ({purchasingItem.quantity}{' '}
                  {purchasingItem.unit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPurchasingItem(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchased} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Total Harga Beli Aktual (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="Isi 0 jika tidak ingin dicatat ke Keuangan"
                  value={actualTotalCost}
                  onChange={(e) => setActualTotalCost(e.target.value)}
                  autoFocus
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-semibold text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
                <p className="text-[11px] font-normal text-stone-500 mt-1.5">
                  Otomatis masuk ke{' '}
                  <span className="font-medium text-[#3B665A]">
                    {getPocketInfo(purchasingItem.category).label}
                  </span>{' '}
                  di halaman Keuangan.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPurchasingItem(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  Simpan & Terbeli
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}