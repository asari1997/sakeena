'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { localDB, LocalCatalogItem } from '@/lib/db/dexie';
import { sanitizeShopeeKeyword } from '@/lib/affiliate/shopeeBuilder';
import {
  ShieldWarning,
  ShieldCheck,
  Plus,
  MagnifyingGlass,
  LinkSimple,
  Check,
  ArrowSquareOut,
  Trash,
  Star,
  ArrowsClockwise,
  FloppyDisk,
  CaretDown,
  CaretUp,
  Megaphone,
  ShoppingBag,
} from '@phosphor-icons/react';

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '')
  .trim()
  .toLowerCase();

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function mapCatalogCategoryToAffiliate(cat: string): 'ibadah' | 'dapur' | 'anak' | 'rumah' {
  const normalized = (cat || '').toLowerCase();
  if (normalized === 'dapur') return 'dapur';
  if (normalized === 'anak') return 'anak';
  if (normalized === 'ibadah') return 'ibadah';
  return 'rumah';
}

export default function AdminKatalogPage() {
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<
    'checking' | 'authorized' | 'unauthorized'
  >('checking');
  const [userEmail, setUserEmail] = useState<string>('');

  const [items, setItems] = useState<LocalCatalogItem[]>([]);
  const [affiliatedCatalogIds, setAffiliatedCatalogIds] = useState<Set<string>>(
    new Set()
  );
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<
    'all' | 'missing_link' | 'featured' | 'affiliated'
  >('all');

  // State edit inline
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State form tambah item
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('dapur');
  const [newType, setNewType] = useState<'product' | 'expense_only'>('product');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newPrice, setNewPrice] = useState('');
  const [newAffiliateUrl, setNewAffiliateUrl] = useState('');
  const [newFeatured, setNewFeatured] = useState(true);
  const [addingNew, setAddingNew] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  useEffect(() => {
    const checkAccessAndLoad = async () => {
      const { data } = await supabase.auth.getUser();
      const email = (data.user?.email || '').trim().toLowerCase();
      setUserEmail(email);

      if (!email || !ADMIN_EMAIL || email !== ADMIN_EMAIL) {
        setAuthStatus('unauthorized');
        setTimeout(() => router.replace('/beranda'), 2000);
        return;
      }

      setAuthStatus('authorized');
      await fetchCatalogFromSupabase();
    };

    checkAccessAndLoad();
  }, [router]);

  const fetchCatalogFromSupabase = async () => {
    setLoadingData(true);
    const [catRes, affRes] = await Promise.all([
      supabase
        .from('catalog_items')
        .select('*')
        .order('category', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('affiliate_products')
        .select('catalog_item_id')
        .not('catalog_item_id', 'is', null),
    ]);

    if (!catRes.error && catRes.data) {
      setItems(catRes.data);
      await localDB.catalog_items.bulkPut(catRes.data);

      const initialLinks: Record<string, string> = {};
      const initialPrices: Record<string, string> = {};
      catRes.data.forEach((row) => {
        initialLinks[row.id] = row.shopee_affiliate_url || '';
        initialPrices[row.id] = String(row.estimated_price || 0);
      });
      setLinkDrafts(initialLinks);
      setPriceDrafts(initialPrices);
    }

    if (!affRes.error && affRes.data) {
      const ids = new Set(
        affRes.data
          .map((row) => row.catalog_item_id as string)
          .filter(Boolean)
      );
      setAffiliatedCatalogIds(ids);
    }

    setLoadingData(false);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (filterMode === 'missing_link') {
        return item.item_type === 'product' && !item.shopee_affiliate_url;
      }
      if (filterMode === 'featured') {
        return item.is_featured;
      }
      if (filterMode === 'affiliated') {
        return affiliatedCatalogIds.has(item.id);
      }
      return true;
    });
  }, [items, searchQuery, filterMode, affiliatedCatalogIds]);

  const missingLinkCount = useMemo(
    () =>
      items.filter((i) => i.item_type === 'product' && !i.shopee_affiliate_url)
        .length,
    [items]
  );

  const handleSaveRow = async (item: LocalCatalogItem) => {
    triggerHaptic(10);
    setSavingId(item.id);
    const cleanUrl = (linkDrafts[item.id] || '').trim() || null;
    const numericPrice = Number(priceDrafts[item.id]) || 0;
    const now = new Date().toISOString();

    const { error } = await supabase
      .from('catalog_items')
      .update({
        shopee_affiliate_url: cleanUrl,
        estimated_price: numericPrice,
        updated_at: now,
      })
      .eq('id', item.id);

    if (error) {
      showToast(`Gagal: ${error.message}`);
    } else {
      const updatedItem: LocalCatalogItem = {
        ...item,
        shopee_affiliate_url: cleanUrl,
        estimated_price: numericPrice,
        updated_at: now,
      };
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? updatedItem : row))
      );
      await localDB.catalog_items.put(updatedItem);
      showToast(`"${item.name}" tersimpan`);
    }
    setSavingId(null);
  };

  const handlePromoteToAffiliate = async (item: LocalCatalogItem) => {
    const cleanUrl = (linkDrafts[item.id] || item.shopee_affiliate_url || '').trim();
    if (!cleanUrl) {
      showToast('Isi & simpan link Shopee dulu sebelum dikirim ke /link');
      return;
    }

    triggerHaptic(12);
    setPromotingId(item.id);
    const numericPrice = Number(priceDrafts[item.id] ?? item.estimated_price) || 0;

    // Pastikan catalog_items ikut punya link terbaru terlebih dahulu
    if (cleanUrl !== (item.shopee_affiliate_url || '')) {
      await supabase
        .from('catalog_items')
        .update({
          shopee_affiliate_url: cleanUrl,
          estimated_price: numericPrice,
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id);
    }

    const { error } = await supabase.from('affiliate_products').insert({
      catalog_item_id: item.id,
      title: item.name,
      category: mapCatalogCategoryToAffiliate(item.category),
      description: 'Rekomendasi pilihan keluarga Sakeena.',
      price:
        numericPrice > 0
          ? `Rp${numericPrice.toLocaleString('id-ID')}`
          : 'Cek di Shopee',
      shopee_url: cleanUrl,
      commission_rate: 10,
      estimated_commission: Math.round(numericPrice * 0.1),
      content_status: 'ide',
      is_active: true,
    });

    if (error) {
      showToast(`Gagal mengirim ke /link: ${error.message}`);
    } else {
      setAffiliatedCatalogIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
      showToast(`"${item.name}" dikirim ke /admin/affiliate & /link`);
    }
    setPromotingId(null);
  };

  const handleToggleFeatured = async (item: LocalCatalogItem) => {
    triggerHaptic(8);
    const nextFeatured = !item.is_featured;
    const now = new Date().toISOString();

    const { error } = await supabase
      .from('catalog_items')
      .update({ is_featured: nextFeatured, updated_at: now })
      .eq('id', item.id);

    if (!error) {
      const updatedItem = { ...item, is_featured: nextFeatured, updated_at: now };
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? updatedItem : row))
      );
      await localDB.catalog_items.put(updatedItem);
    }
  };

  const handleAddCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    triggerHaptic(12);
    setAddingNew(true);

    const payload = {
      name: newName.trim(),
      category: newCategory,
      item_type: newType,
      default_unit: newUnit.trim() || 'pcs',
      estimated_price: Number(newPrice) || 0,
      shopee_keyword: sanitizeShopeeKeyword(newName.trim()),
      shopee_affiliate_url: newAffiliateUrl.trim() || null,
      is_featured: newType === 'product' ? newFeatured : false,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('catalog_items')
      .insert(payload)
      .select()
      .single();

    if (error) {
      showToast(`Gagal menambah: ${error.message}`);
    } else if (data) {
      setItems((prev) => [data, ...prev]);
      setLinkDrafts((prev) => ({
        ...prev,
        [data.id]: data.shopee_affiliate_url || '',
      }));
      setPriceDrafts((prev) => ({
        ...prev,
        [data.id]: String(data.estimated_price || 0),
      }));
      await localDB.catalog_items.put(data);
      setNewName('');
      setNewPrice('');
      setNewAffiliateUrl('');
      setShowAddForm(false);
      showToast(`"${data.name}" ditambahkan`);
    }
    setAddingNew(false);
  };

  const handleDeleteCatalogItem = async (item: LocalCatalogItem) => {
    triggerHaptic(12);
    const { error } = await supabase
      .from('catalog_items')
      .delete()
      .eq('id', item.id);

    if (!error) {
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      await localDB.catalog_items.delete(item.id);
      showToast(`"${item.name}" dihapus`);
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-stone-500">
        <ArrowsClockwise size={28} weight="bold" className="animate-spin text-[#3B665A]" />
        <p className="text-xs font-semibold">Memverifikasi akses admin...</p>
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className="max-w-md mx-auto mt-16 bg-white rounded-[28px] p-8 border border-rose-200 text-center space-y-3 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldWarning size={26} weight="duotone" />
        </div>
        <h1 className="text-lg font-bold text-stone-900">Akses Dibatasi</h1>
        <p className="text-xs text-stone-500 leading-relaxed">
          Khusus administrator ({userEmail || 'akun tidak dikenal'}). Mengalihkan ke Beranda...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-8 antialiased">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Admin */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-[26px] border border-stone-200/70">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B665A] mb-1">
            <ShieldCheck size={16} weight="fill" />
            <span>Kurator Katalog • {userEmail}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Shortlink Shopee
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Kelola tautan <code className="text-orange-600 font-semibold">s.shopee.co.id</code>, harga estimasi, &amp; kirim item terpilih ke{' '}
            <Link href="/admin/affiliate" className="font-bold text-[#3B665A] hover:underline">
              /admin/affiliate
            </Link>
            .
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <Link
            href="/admin/affiliate"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F2ED] hover:bg-stone-200/70 px-3.5 py-2.5 text-xs font-bold text-stone-700 transition-colors"
          >
            <ShoppingBag size={15} weight="duotone" className="text-[#EE4D2D]" />
            <span>Affiliate ({affiliatedCatalogIds.size})</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-bold text-white transition-all active:scale-95 cursor-pointer"
          >
            <Plus size={15} weight="bold" />
            <span>Tambah</span>
            {showAddForm ? (
              <CaretUp size={13} weight="bold" />
            ) : (
              <CaretDown size={13} weight="bold" />
            )}
          </button>
        </div>
      </div>

      {/* Form Tambah Item Katalog Baru (Collapsible) */}
      {showAddForm && (
        <form
          onSubmit={handleAddCatalogItem}
          className="bg-white p-5 rounded-[26px] border border-stone-200/70 space-y-3.5"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Item Katalog Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <input
                type="text"
                required
                placeholder="Nama produk (mis: Minyak Goreng 2L)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-4 text-sm text-stone-900 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-3">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-900 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                <option value="dapur">Dapur</option>
                <option value="anak">Anak</option>
                <option value="rumah">Rumah</option>
                <option value="kesehatan">Kesehatan</option>
                <option value="tagihan">Tagihan</option>
                <option value="tabungan">Tabungan</option>
              </select>

              <select
                value={newType}
                onChange={(e) =>
                  setNewType(e.target.value as 'product' | 'expense_only')
                }
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-900 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              >
                <option value="product">Shopee</option>
                <option value="expense_only">Non-Shopee</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-2">
              <input
                type="text"
                placeholder="Satuan"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs text-stone-900 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
              <input
                type="number"
                placeholder="Harga"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs text-stone-900 focus:bg-white focus:border-[#3B665A] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <input
                type="url"
                placeholder="https://s.shopee.co.id/..."
                value={newAffiliateUrl}
                onChange={(e) => setNewAffiliateUrl(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-stone-200 bg-[#F6F5F1] px-3.5 text-xs text-stone-900 focus:bg-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newFeatured}
                onChange={(e) => setNewFeatured(e.target.checked)}
                className="rounded border-stone-300 text-[#3B665A] focus:ring-[#3B665A]"
              />
              <span>Tampil di Tambah Cepat</span>
            </label>

            <button
              type="submit"
              disabled={addingNew}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3B665A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#31554B] disabled:opacity-60 transition-all cursor-pointer active:scale-95"
            >
              <FloppyDisk size={15} weight="bold" />
              <span>{addingNew ? 'Menyimpan...' : 'Simpan Item'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlass
            size={16}
            weight="bold"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            type="text"
            placeholder="Cari produk atau kategori..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] rounded-full border border-stone-200/80 bg-white pl-10 pr-4 text-xs sm:text-sm text-stone-900 focus:border-[#3B665A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              filterMode === 'all'
                ? 'bg-[#3B665A] text-white'
                : 'bg-white text-stone-600 border border-stone-200/80'
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('missing_link')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              filterMode === 'missing_link'
                ? 'bg-orange-600 text-white'
                : 'bg-white text-stone-600 border border-stone-200/80'
            }`}
          >
            Tanpa Link ({missingLinkCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('affiliated')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              filterMode === 'affiliated'
                ? 'bg-[#EE4D2D] text-white'
                : 'bg-white text-stone-600 border border-stone-200/80'
            }`}
          >
            Di /link ({affiliatedCatalogIds.size})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('featured')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              filterMode === 'featured'
                ? 'bg-amber-500 text-white'
                : 'bg-white text-stone-600 border border-stone-200/80'
            }`}
          >
            Unggulan
          </button>
        </div>
      </div>

      {/* List Katalog */}
      {loadingData ? (
        <div className="py-12 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
          <ArrowsClockwise size={16} weight="bold" className="animate-spin text-[#3B665A]" />
          <span>Memuat katalog...</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const currentLink = linkDrafts[item.id] ?? '';
            const currentPrice = priceDrafts[item.id] ?? '0';
            const hasChanges =
              currentLink !== (item.shopee_affiliate_url || '') ||
              Number(currentPrice) !== Number(item.estimated_price || 0);
            const isAffiliated = affiliatedCatalogIds.has(item.id);

            return (
              <div
                key={item.id}
                className={`bg-white rounded-[22px] p-4 border transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  hasChanges
                    ? 'border-[#3B665A]/50 bg-[#F9FCFA]'
                    : 'border-stone-200/70'
                }`}
              >
                {/* Info Produk */}
                <div className="flex items-start gap-2.5 lg:w-1/3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(item)}
                    title="Tandai unggulan"
                    className="mt-0.5 cursor-pointer shrink-0 active:scale-90 transition-transform"
                  >
                    <Star
                      size={18}
                      weight={item.is_featured ? 'fill' : 'regular'}
                      className={
                        item.is_featured
                          ? 'text-amber-400'
                          : 'text-stone-300 hover:text-amber-400'
                      }
                    />
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {item.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 mt-0.5">
                      <span className="capitalize font-semibold text-[#3B665A]">
                        {item.category}
                      </span>
                      <span>•</span>
                      <span>{item.default_unit}</span>
                      {item.shopee_affiliate_url && (
                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                          Link Aktif
                        </span>
                      )}
                      {isAffiliated && (
                        <span className="rounded-full bg-orange-50 text-[#EE4D2D] border border-orange-200/80 px-2 py-0.5 text-[10px] font-bold">
                          Di /link
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Input Harga & Shortlink */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:flex-1">
                  <div className="sm:w-28 shrink-0">
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={currentPrice}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      aria-label="Harga estimasi"
                      className="w-full min-h-[38px] rounded-xl border border-stone-200 bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-800 focus:bg-white focus:border-[#3B665A] focus:outline-none tabular-nums"
                    />
                    <p className="text-[10px] font-semibold text-stone-500 mt-0.5 px-1 tabular-nums">
                      Rp{(Number(currentPrice) || 0).toLocaleString('id-ID')}
                    </p>
                  </div>

                  {item.item_type === 'product' ? (
                    <div className="relative flex-1 min-w-0">
                      <LinkSimple
                        size={14}
                        weight="bold"
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                      />
                      <input
                        type="url"
                        placeholder="https://s.shopee.co.id/..."
                        value={currentLink}
                        onChange={(e) =>
                          setLinkDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[38px] rounded-xl border border-stone-200 bg-[#F6F5F1] pl-8 pr-3 text-xs text-stone-800 focus:bg-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="flex-1 text-xs text-stone-400 italic px-2">
                      Non-Shopee
                    </div>
                  )}

                  {/* Aksi */}
                  <div className="flex items-center gap-1.5 justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSaveRow(item)}
                      disabled={savingId === item.id || !hasChanges}
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        hasChanges
                          ? 'bg-[#3B665A] text-white hover:bg-[#31554B]'
                          : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      <FloppyDisk size={14} weight="bold" />
                      <span>{savingId === item.id ? '...' : 'Simpan'}</span>
                    </button>

                    {item.item_type === 'product' && !isAffiliated && (
                      <button
                        type="button"
                        onClick={() => handlePromoteToAffiliate(item)}
                        disabled={promotingId === item.id}
                        title="Kirim ke /admin/affiliate & /link"
                        className="inline-flex items-center gap-1 rounded-full bg-orange-50 text-[#EE4D2D] border border-orange-200 px-3 py-2 text-[11px] font-bold hover:bg-orange-100 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        <Megaphone size={13} weight="bold" />
                        <span>{promotingId === item.id ? '...' : 'Ke /link'}</span>
                      </button>
                    )}

                    {currentLink && (
                      <a
                        href={currentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Uji shortlink"
                        className="p-2 rounded-full bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100 active:scale-95"
                      >
                        <ArrowSquareOut size={15} weight="bold" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteCatalogItem(item)}
                      title="Hapus"
                      className="p-2 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer active:scale-95"
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}