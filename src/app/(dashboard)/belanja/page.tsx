'use client';

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { localDB, LocalShoppingItem } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import {
  buildAffiliateUrl,
  MarketplacePlatform,
  sanitizeSearchKeyword,
} from '@/lib/affiliate/linkBuilder';
import {
  Plus,
  ShoppingBag,
  ExternalLink,
  CheckCircle2,
  Trash2,
  ThumbsUp,
  Store,
  Tag,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

export default function BelanjaPage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [platform, setPlatform] = useState<MarketplacePlatform>('shopee');
  const [filterTab, setFilterTab] = useState<'active' | 'requested' | 'purchased'>('active');

  // Form tambah kebutuhan lengkap
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('dapur');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [estimatedPrice, setEstimatedPrice] = useState('');

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) setProfile(JSON.parse(raw));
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

  const filteredItems = allItems.filter((item) => {
    if (filterTab === 'requested') return item.status === 'requested';
    if (filterTab === 'purchased') return item.status === 'purchased';
    return item.status === 'approved' || item.status === 'in_cart' || item.status === 'requested';
  });

  const requestedCount = allItems.filter((i) => i.status === 'requested').length;

  const totalEstimatedActive = allItems
    .filter((i) => i.status !== 'purchased')
    .reduce((sum, i) => sum + Number(i.estimated_price || 0), 0);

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
      marketplace_keyword: sanitizeSearchKeyword(cleanName),
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    setItemName('');
    setQuantity('1');
    setEstimatedPrice('');
    syncEngine.syncAll(profile.familyId);
  };

  const handleApproveRequest = async (id: string) => {
    if (!profile) return;
    await localDB.shopping_items.update(id, {
      status: 'approved',
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncEngine.syncAll(profile.familyId);
  };

  const handleMarkPurchased = async (item: LocalShoppingItem) => {
    if (!profile) return;
    const now = new Date().toISOString();

    await localDB.shopping_items.update(item.id, {
      status: 'purchased',
      updated_at: now,
      sync_status: 'pending',
    });

    // Jika ada estimasi harga > 0, otomatis catat ke pos pengeluaran keuangan
    if (item.estimated_price > 0) {
      await localDB.transactions.add({
        id: uuidv4(),
        family_id: profile.familyId,
        recorded_by: profile.memberId,
        title: `Belanja: ${item.item_name}`,
        amount: item.estimated_price,
        type: 'expense',
        budget_pocket: item.category,
        transaction_date: now.split('T')[0],
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      });
    }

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
    <div className="space-y-6">
      {/* Header & Pemilih Marketplace Tujuan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Kebutuhan & Keranjang Keluarga
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Estimasi total keranjang aktif:{' '}
            <span className="font-bold text-stone-800">
              Rp {totalEstimatedActive.toLocaleString('id-ID')}
            </span>
          </p>
        </div>

        {/* Toggle Platform Marketplace Affiliate */}
        <div className="flex items-center gap-2 bg-[#FAF8F5] p-1.5 rounded-2xl border border-stone-200/80 self-start sm:self-auto">
          <span className="text-xs font-medium text-stone-500 pl-2 inline-flex items-center gap-1">
            <Store className="h-3.5 w-3.5" /> Tujuan:
          </span>
          <button
            type="button"
            onClick={() => setPlatform('shopee')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              platform === 'shopee'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Shopee
          </button>
          <button
            type="button"
            onClick={() => setPlatform('tokopedia')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              platform === 'tokopedia'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Tokopedia
          </button>
        </div>
      </div>

      {/* Form Tambah Kebutuhan */}
      <form
        onSubmit={handleAddItem}
        className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <div className="sm:col-span-5">
          <label className="block text-[11px] font-semibold text-stone-500 mb-1">
            Nama Barang / Kebutuhan
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Sabun Cuci Cair 1.5L"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:col-span-3">
          <div>
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Jumlah
            </label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">
              Pos Anggaran
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="dapur">Dapur</option>
              <option value="anak">Anak</option>
              <option value="rumah">Rumah</option>
              <option value="kesehatan">Kesehatan</option>
            </select>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-stone-500 mb-1">
            Estimasi (Rp)
          </label>
          <input
            type="number"
            min="0"
            step="500"
            placeholder="Opsional"
            value={estimatedPrice}
            onChange={(e) => setEstimatedPrice(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2 flex items-end">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 px-4 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{profile.role === 'kid' ? 'Titip' : 'Simpan'}</span>
          </button>
        </div>
      </form>

      {/* Filter Tab */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterTab('active')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
            filterTab === 'active'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          Daftar Belanja Aktif
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('requested')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
            filterTab === 'requested'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          <span>Titipan Anak</span>
          {requestedCount > 0 && (
            <span className="rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-bold">
              {requestedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('purchased')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
            filterTab === 'purchased'
              ? 'bg-stone-800 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          Sudah Dibeli
        </button>
      </div>

      {/* Daftar Kartu Item Belanja */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-stone-200 p-12 text-center">
          <ShoppingBag className="h-9 w-9 text-stone-300 mx-auto mb-3" />
          <p className="text-base font-semibold text-stone-700">
            Belum ada item di kategori ini
          </p>
          <p className="text-xs text-stone-500 mt-1">
            Catat kebutuhan baru di atas untuk langsung menyinkronkannya ke seluruh anggota keluarga.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredItems.map((item) => {
            const affiliateCheckoutUrl = buildAffiliateUrl(
              item.item_name,
              platform,
              item.affiliate_url
            );

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`text-base font-bold ${
                          item.status === 'purchased'
                            ? 'line-through text-stone-400'
                            : 'text-stone-900'
                        }`}
                      >
                        {item.item_name}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                        <Tag className="h-3 w-3" />
                        {item.category}
                      </span>
                    </div>

                    <p className="text-xs text-stone-500 mt-1">
                      Jumlah: <span className="font-semibold text-stone-700">{item.quantity} {item.unit}</span>
                      {item.estimated_price > 0 && (
                        <>
                          {' '}• Estimasi:{' '}
                          <span className="font-semibold text-stone-700">
                            Rp {Number(item.estimated_price).toLocaleString('id-ID')}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSoftDelete(item.id)}
                    title="Hapus item"
                    className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Tombol Aksi Bawah */}
                {item.status !== 'purchased' && (
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
                    {item.status === 'requested' && profile.role === 'admin' ? (
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 text-amber-900 px-3 py-2 text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span>Setujui Titipan</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMarkPurchased(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-2 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Selesai Beli</span>
                      </button>
                    )}

                    {/* Tombol Checkout Affiliate Marketplace */}
                    <a
                      href={affiliateCheckoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-90 ${
                        platform === 'shopee' ? 'bg-orange-500' : 'bg-emerald-600'
                      }`}
                    >
                      <span>
                        Cari & Beli di {platform === 'shopee' ? 'Shopee' : 'Tokopedia'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}