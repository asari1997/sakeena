'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { localDB, LocalCatalogItem } from '@/lib/db/dexie';
import { sanitizeShopeeKeyword } from '@/lib/affiliate/shopeeBuilder';
import {
  ShieldAlert,
  ShieldCheck,
  Plus,
  Search,
  Link2,
  Check,
  ExternalLink,
  Trash2,
  Star,
  Loader2,
  Save,
} from 'lucide-react';

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '').trim().toLowerCase();

export default function AdminKatalogPage() {
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<'checking' | 'authorized' | 'unauthorized'>('checking');
  const [userEmail, setUserEmail] = useState<string>('');

  const [items, setItems] = useState<LocalCatalogItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'missing_link' | 'featured'>('all');

  // State edit inline untuk kolom shopee_affiliate_url & estimated_price
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // State form tambah item katalog baru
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
    const { data, error } = await supabase
      .from('catalog_items')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (!error && data) {
      setItems(data);
      await localDB.catalog_items.bulkPut(data);

      const initialLinks: Record<string, string> = {};
      const initialPrices: Record<string, string> = {};
      data.forEach((row) => {
        initialLinks[row.id] = row.shopee_affiliate_url || '';
        initialPrices[row.id] = String(row.estimated_price || 0);
      });
      setLinkDrafts(initialLinks);
      setPriceDrafts(initialPrices);
    }
    setLoadingData(false);
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (filterMode === 'missing_link') {
        return item.item_type === 'product' && !item.shopee_affiliate_url;
      }
      if (filterMode === 'featured') {
        return item.is_featured;
      }
      return true;
    });
  }, [items, searchQuery, filterMode]);

  const missingLinkCount = useMemo(
    () =>
      items.filter((i) => i.item_type === 'product' && !i.shopee_affiliate_url)
        .length,
    [items]
  );

  const handleSaveRow = async (item: LocalCatalogItem) => {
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
      showToast(`Gagal menyimpan: ${error.message}`);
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
      showToast(`Shortlink & harga "${item.name}" tersimpan`);
    }
    setSavingId(null);
  };

  const handleToggleFeatured = async (item: LocalCatalogItem) => {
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
      showToast(`"${data.name}" ditambahkan ke katalog master`);
    }
    setAddingNew(false);
  };

  const handleDeleteCatalogItem = async (item: LocalCatalogItem) => {
    const { error } = await supabase
      .from('catalog_items')
      .delete()
      .eq('id', item.id);

    if (!error) {
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      await localDB.catalog_items.delete(item.id);
      showToast(`"${item.name}" dihapus dari katalog`);
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-stone-500">
        <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
        <p className="text-xs font-semibold">Memverifikasi otoritas administrator...</p>
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className="max-w-md mx-auto mt-16 bg-white rounded-3xl p-8 border border-rose-200 text-center space-y-3 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-stone-900">Akses Dibatasi</h1>
        <p className="text-xs text-stone-500 leading-relaxed">
          Halaman kurasi katalog hanya dapat diakses oleh administrator aplikasi ({userEmail || 'akun tidak dikenal'}). Mengalihkan kembali ke Beranda...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-teal-900 text-white px-4 py-3 text-xs font-semibold shadow-xl">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Admin */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 mb-1">
            <ShieldCheck className="h-4 w-4" />
            <span>Admin Kurator Katalog ({userEmail})</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Manajemen Shortlink Shopee
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Tempelkan shortlink resmi <code className="text-orange-600 font-semibold">https://s.shopee.co.id/...</code> pada setiap produk unggulan.
          </p>
        </div>

        <div className="rounded-2xl bg-orange-50 border border-orange-200/80 px-4 py-2.5 self-start sm:self-auto">
          <p className="text-[11px] font-medium text-orange-800">
            Produk Belum Punya Shortlink
          </p>
          <p className="text-lg font-extrabold text-orange-950">
            {missingLinkCount} <span className="text-xs font-semibold">item</span>
          </p>
        </div>
      </div>

      {/* Form Tambah Item Katalog Baru */}
      <form
        onSubmit={handleAddCatalogItem}
        className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs space-y-3"
      >
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Tambah Item Katalog Baru
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <input
              type="text"
              required
              placeholder="Nama produk / pengeluaran (misal: Minyak Goreng 2L)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-3">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-xs font-semibold text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="dapur">Pos Dapur</option>
              <option value="anak">Pos Anak</option>
              <option value="rumah">Pos Rumah</option>
              <option value="kesehatan">Pos Kesehatan</option>
              <option value="tagihan">Tagihan</option>
              <option value="tabungan">Tabungan</option>
            </select>

            <select
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as 'product' | 'expense_only')
              }
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-xs font-semibold text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="product">Produk Shopee</option>
              <option value="expense_only">Pengeluaran Non-Shopee</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-2">
            <input
              type="text"
              placeholder="Satuan (pouch)"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
            <input
              type="number"
              placeholder="Harga (Rp)"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <input
              type="url"
              placeholder="https://s.shopee.co.id/..."
              value={newAffiliateUrl}
              onChange={(e) => setNewAffiliateUrl(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-xs text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={newFeatured}
              onChange={(e) => setNewFeatured(e.target.checked)}
              className="rounded border-stone-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Tampilkan di rak &quot;Tambah Cepat Rutin&quot;</span>
          </label>

          <button
            type="submit"
            disabled={addingNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{addingNew ? 'Menyimpan...' : 'Tambah ke Katalog'}</span>
          </button>
        </div>
      </form>

      {/* Bar Pencarian & Filter Daftar Katalog */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <input
            type="text"
            placeholder="Cari nama barang atau kategori..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white pl-9 pr-4 py-2 text-xs sm:text-sm text-stone-900 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
              filterMode === 'all'
                ? 'bg-teal-700 text-white'
                : 'bg-white text-stone-600 border border-stone-200'
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('missing_link')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
              filterMode === 'missing_link'
                ? 'bg-orange-600 text-white'
                : 'bg-white text-stone-600 border border-stone-200'
            }`}
          >
            Belum Ada Shortlink ({missingLinkCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('featured')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
              filterMode === 'featured'
                ? 'bg-amber-500 text-white'
                : 'bg-white text-stone-600 border border-stone-200'
            }`}
          >
            Unggulan
          </button>
        </div>
      </div>

      {/* Daftar Item Katalog dengan Edit Inline Shortlink */}
      {loadingData ? (
        <div className="py-12 text-center text-xs text-stone-500">
          Memuat katalog dari Supabase...
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const currentLink = linkDrafts[item.id] ?? '';
            const currentPrice = priceDrafts[item.id] ?? '0';
            const hasChanges =
              currentLink !== (item.shopee_affiliate_url || '') ||
              Number(currentPrice) !== Number(item.estimated_price || 0);

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                {/* Info Produk */}
                <div className="flex items-start gap-2.5 lg:w-1/3">
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(item)}
                    title="Tandai sebagai produk unggulan"
                    className="mt-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        item.is_featured
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-stone-300 hover:text-amber-400'
                      }`}
                    />
                  </button>
                  <div>
                    <p className="text-sm font-bold text-stone-900">
                      {item.name}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5">
                      <span className="capitalize font-semibold text-teal-700">
                        {item.category}
                      </span>
                      <span>•</span>
                      <span>Satuan: {item.default_unit}</span>
                      {item.shopee_affiliate_url && (
                        <span className="rounded bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[10px] font-bold">
                          Shortlink Aktif
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Kolom Input Harga & Shortlink Shopee */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:flex-1">
                  <div className="sm:w-32">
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
                      className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs font-semibold text-stone-800 focus:bg-white focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {item.item_type === 'product' ? (
                    <div className="relative flex-1">
                      <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
                      <input
                        type="url"
                        placeholder="Tempel shortlink https://s.shopee.co.id/..."
                        value={currentLink}
                        onChange={(e) =>
                          setLinkDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-stone-200 bg-stone-50/70 pl-8 pr-3 py-2 text-xs text-stone-800 focus:bg-white focus:border-orange-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="flex-1 text-xs text-stone-400 italic px-2">
                      Pos pengeluaran rutin (non-Shopee)
                    </div>
                  )}

                  {/* Tombol Simpan, Test Link & Hapus */}
                  <div className="flex items-center gap-1.5 justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveRow(item)}
                      disabled={savingId === item.id || !hasChanges}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        hasChanges
                          ? 'bg-teal-700 text-white hover:bg-teal-800 shadow-2xs'
                          : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{savingId === item.id ? '...' : 'Simpan'}</span>
                    </button>

                    {currentLink && (
                      <a
                        href={currentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Uji buka shortlink"
                        className="p-2 rounded-xl bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteCatalogItem(item)}
                      title="Hapus dari katalog"
                      className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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