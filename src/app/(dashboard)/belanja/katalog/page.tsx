'use client';

import { useEffect, useMemo, useState } from 'react';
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
  ExternalLink,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Square,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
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
];

export default function KatalogBelanjaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [activePockets, setActivePockets] = useState<BudgetPocketConfig[]>(
    DEFAULT_BUDGET_POCKETS
  );

  // Filter & Pencarian
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPocket, setFilterPocket] = useState<string>('all');
  const [onlyRoutine, setOnlyRoutine] = useState<boolean>(false);

  // Multi-select untuk masukkan ke daftar belanja sekaligus (belanja pekanan/bulanan)
  const [selectedIds, setSelectedIds] = useState<Record<string, number>>({});

  // Modal Tambah / Edit Referensi Katalog (Link afiliasi dikunci oleh sistem pengembang)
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

  const handleLoadMasterSeed = async () => {
    const existingNames = new Set(
      catalogProducts.map((item) => item.name.trim().toLowerCase())
    );
    const now = new Date().toISOString();

    const toInsert = MASTER_CATALOG_SEED.filter(
      (seed) => !existingNames.has(seed.name.trim().toLowerCase())
    ).map((seed) => ({
      id: uuidv4(),
      item_type: 'product' as const,
      name: seed.name,
      category: seed.category,
      default_unit: seed.default_unit,
      estimated_price: seed.estimated_price,
      shopee_keyword: sanitizeShopeeKeyword(seed.shopee_keyword || seed.name),
      shopee_affiliate_url: undefined,
      is_featured: seed.is_featured,
      updated_at: now,
    }));

    if (toInsert.length === 0) {
      showToast('Semua paket katalog lengkap sudah ada');
      return;
    }

    await localDB.catalog_items.bulkAdd(toInsert);
    showToast(`${toInsert.length} barang baru ditambahkan ke katalog`);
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
    setSelectedIds((prev) => {
      const current = prev[id] || 1;
      const nextQty = Math.max(1, current + delta);
      return { ...prev, [id]: nextQty };
    });
  };

  // Tambahkan 1 item langsung ke daftar belanja
  const handleAddSingleToShopping = async (
    item: LocalCatalogItem,
    qty = 1
  ) => {
    if (!profile) return;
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
      // Hanya memakai affiliate_url resmi jika berasal dari seed katalog pengembang
      affiliate_url: item.shopee_affiliate_url || undefined,
      is_restock_routine: Boolean(item.is_featured),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);
    showToast(`"${item.name}" masuk ke daftar belanja`);
  };

  // Masukkan semua item yang dicentang ke daftar belanja sekaligus
  const handleBatchAddToShopping = async () => {
    if (!profile || selectedCount === 0) return;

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
      showToast(`${rowsToAdd.length} kebutuhan dimasukkan ke daftar belanja`);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormCategory(activePockets[0]?.key || 'dapur');
    setFormUnit('pcs');
    setFormPrice('');
    setFormIsFeatured(true);
    setShowModal(true);
  };

  const openEditModal = (item: LocalCatalogItem) => {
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
      showToast(`Referensi "${cleanName}" diperbarui`);
    } else {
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
      showToast(`"${cleanName}" disimpan ke katalog referensi`);
    }

    setShowModal(false);
    setEditingItem(null);
  };

  const handleToggleRoutine = async (item: LocalCatalogItem) => {
    const nextVal = !item.is_featured;
    await localDB.catalog_items.update(item.id, {
      is_featured: nextVal,
      updated_at: new Date().toISOString(),
    });
    showToast(
      nextVal
        ? `"${item.name}" ditandai kebutuhan rutin`
        : `"${item.name}" dilepas dari rutin`
    );
  };

  const handleDeleteCatalogItem = async (item: LocalCatalogItem) => {
    await localDB.catalog_items.delete(item.id);
    setSelectedIds((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    showToast(`"${item.name}" dihapus dari katalog`);
  };

  if (!profile) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-32 md:pb-16 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HERO HEADER */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#3B665A] via-[#4C7A6D] to-[#6E9488] text-white p-5 sm:p-7 shadow-[0_12px_30px_-12px_rgba(45,82,72,0.24)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/belanja"
              className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white transition-colors mb-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Daftar Belanja</span>
            </Link>
            <h1 className="text-xl sm:text-2xl font-medium text-white tracking-tight">
              Katalog Referensi & Kebutuhan Rutin
            </h1>
            <p className="text-xs sm:text-sm font-normal text-white/85">
              {catalogProducts.length} barang tersimpan • Centang beberapa item
              untuk persiapan belanja pekanan atau bulanan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleLoadMasterSeed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>Muat Paket Lengkap</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-4 py-2.5 text-xs font-medium shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Referensi Baru</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. BAR PENCARIAN & FILTER */}
      <section className="rounded-[24px] bg-white p-4 border border-stone-200/75 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari beras, minyak, telur, popok, sabun..."
              className="w-full rounded-xl bg-[#F8F7F4] pl-10 pr-4 py-2 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none border border-transparent focus:border-[#4D7C72]"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyRoutine((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              onlyRoutine
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#F8F7F4] border-transparent text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#B08968]" />
            <span>Kebutuhan Rutin Saja</span>
          </button>
        </div>

        {/* Chip Filter Pos Anggaran */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-stone-100 no-scrollbar">
          <button
            type="button"
            onClick={() => setFilterPocket('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
              filterPocket === 'all'
                ? 'bg-stone-800 text-white'
                : 'bg-[#F8F7F4] text-stone-500 hover:text-stone-800'
            }`}
          >
            Semua Pos ({catalogProducts.length})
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
      </section>

      {/* 3. DAFTAR ITEM REFERENSI */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-[26px] bg-white border border-dashed border-stone-200 p-10 text-center space-y-2">
          <BookOpen
            className="h-8 w-8 text-stone-300 mx-auto"
            strokeWidth={1.5}
          />
          <p className="text-sm font-medium text-stone-700">
            Belum ada item referensi yang cocok
          </p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Tambahkan barang kebutuhan rutin keluarga atau klik Muat Paket Lengkap
            untuk mengisi katalog otomatis.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleLoadMasterSeed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF3EF] text-[#2F5249] px-4 py-2 text-xs font-medium cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Muat Paket Lengkap</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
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
                    : 'border-stone-200/75 hover:border-stone-300'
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
                        className="h-5 w-5 text-[#3B665A] shrink-0 mt-0.5"
                        strokeWidth={1.9}
                      />
                    ) : (
                      <Square
                        className="h-5 w-5 text-stone-300 hover:text-stone-400 shrink-0 mt-0.5"
                        strokeWidth={1.75}
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-stone-800 leading-snug">
                        {item.name}
                      </h3>

                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${pocketCfg.bgLight} ${pocketCfg.textColor}`}
                        >
                          <Tag className="h-2.5 w-2.5" />
                          {pocketCfg.shortLabel}
                        </span>

                        <span className="text-[11px] text-stone-500">
                          Satuan: {item.default_unit}
                        </span>
                      </div>

                      {Number(item.estimated_price) > 0 && (
                        <p className="text-xs font-medium text-[#3B665A] mt-2">
                          ~Rp{' '}
                          {Number(item.estimated_price).toLocaleString('id-ID')}{' '}
                          <span className="text-[11px] font-normal text-stone-400">
                            / {item.default_unit}
                          </span>
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Tombol Rutin, Edit, Hapus */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleRoutine(item)}
                      title={
                        item.is_featured
                          ? 'Kebutuhan Rutin (ketuk untuk lepas)'
                          : 'Tandai sebagai Kebutuhan Rutin'
                      }
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        item.is_featured
                          ? 'text-amber-600 bg-amber-50'
                          : 'text-stone-300 hover:text-amber-600 hover:bg-stone-50'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      title="Edit referensi"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCatalogItem(item)}
                      title="Hapus dari katalog"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Bar Aksi Bawah */}
                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-stone-100">
                  {isSelected ? (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF3EF] px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateSelectedQty(item.id, -1)}
                        className="px-1.5 text-xs font-bold text-[#2F5249] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-xs font-semibold text-[#2F5249] min-w-[2.5rem] text-center">
                        {selectedQty} {item.default_unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateSelectedQty(item.id, 1)}
                        className="px-1.5 text-xs font-bold text-[#2F5249] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddSingleToShopping(item, 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF3EF] hover:bg-[#DFECE6] text-[#2F5249] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Masuk Daftar</span>
                    </button>
                  )}

                  <a
                    href={shopeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 hover:border-[#C46D3B] px-2.5 py-1.5 text-[11px] font-medium text-stone-600 hover:text-[#C46D3B] transition-colors"
                  >
                    <span>Shopee</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. FLOATING ACTION BAR SAAT ADA ITEM YANG DICENTANG */}
      {selectedCount > 0 && (
        <div className="fixed bottom-22 md:bottom-6 left-4 right-4 md:left-auto md:right-8 md:w-[440px] z-40 rounded-2xl bg-[#2F5249] text-white p-3.5 shadow-xl border border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold">
              {selectedCount} barang dipilih
            </p>
            {selectedEstimatedTotal > 0 && (
              <p className="text-[11px] text-emerald-200 truncate">
                Estimasi ~Rp {selectedEstimatedTotal.toLocaleString('id-ID')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="rounded-xl bg-white/12 hover:bg-white/20 px-2.5 py-2 text-xs text-white/90 cursor-pointer"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={handleBatchAddToShopping}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-emerald-50 px-3.5 py-2 text-xs font-semibold shadow-2xs cursor-pointer"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Masukkan ke Daftar</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. MODAL TAMBAH / EDIT REFERENSI KATALOG */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-stone-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-semibold text-stone-800">
                  {editingItem
                    ? 'Edit Referensi Barang'
                    : 'Tambah Referensi Barang'}
                </h3>
                <p className="text-xs text-stone-500">
                  Tersimpan sebagai template kebutuhan keluarga
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCatalogItem} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Misal: Beras Pandan Wangi 5kg, Minyak Goreng 2L"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Pos Anggaran
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                  >
                    {activePockets.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Satuan Default
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-xs font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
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
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Estimasi Harga Satuan (Rp)
                </label>
                <CurrencyInput
                  allowEmpty
                  placeholder="Opsional, misal 75.000"
                  value={formPrice}
                  onValueChange={(val) => setFormPrice(val ? String(val) : '')}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-2xl bg-[#F8F7F4] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsFeatured}
                  onChange={(e) => setFormIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#3B665A]"
                />
                <div className="text-xs">
                  <p className="font-medium text-stone-800">
                    Tampilkan di Rak Kebutuhan Rutin
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Muncul sebagai tombol tambah cepat 1-ketuk di halaman
                    Belanja
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-5 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {editingItem ? 'Simpan Perubahan' : 'Simpan ke Katalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}