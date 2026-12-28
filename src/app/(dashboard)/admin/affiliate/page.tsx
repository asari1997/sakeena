'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  ArrowSquareOut,
  Check,
  Copy,
  FileCsv,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  ShoppingBag,
  Sparkle,
  Trash,
  X,
  Eye,
  EyeSlash,
  SpinnerGap,
  Link as LinkIcon,
  Database,
  MagicWand,
  FilmStrip,
  Play,
  UploadSimple,
} from '@phosphor-icons/react';

type ProductCategory = 'ibadah' | 'dapur' | 'anak' | 'rumah';
type ContentStatus = 'ide' | 'scripted' | 'rendered' | 'posted';

interface AffiliateProductRow {
  id: string;
  catalog_item_id: string | null;
  title: string;
  category: ProductCategory;
  description: string;
  price: string;
  badge: string | null;
  shopee_url: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  commission_rate: number;
  estimated_commission: number;
  sold_count: number;
  rating: number;
  content_status: ContentStatus;
  video_url: string | null;
  notes: string | null;
  created_at: string;
}

interface CatalogItemOption {
  id: string;
  name: string;
  category: string;
  estimated_price: number | null;
  shopee_affiliate_url: string | null;
}

interface GeneratedScriptScene {
  duration_sec: number;
  caption: string;
  visual_prompt: string;
}

interface GeneratedScriptData {
  angle: string;
  hook: string;
  voiceover_script: string;
  voice_delivery: string;
  cta: string;
  scenes: GeneratedScriptScene[];
}

const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> = [
  { value: 'ibadah', label: 'Ibadah' },
  { value: 'dapur', label: 'Dapur & Belanja' },
  { value: 'anak', label: 'Edukasi Anak' },
  { value: 'rumah', label: 'Rumah Tangga' },
];

const STATUS_OPTIONS: Array<{
  value: ContentStatus;
  label: string;
  color: string;
}> = [
  { value: 'ide', label: 'Ide', color: 'bg-stone-100 text-stone-700' },
  { value: 'scripted', label: 'Skrip Siap', color: 'bg-amber-50 text-amber-700' },
  { value: 'rendered', label: 'Sudah Render', color: 'bg-sky-50 text-sky-700' },
  { value: 'posted', label: 'Tayang', color: 'bg-emerald-50 text-emerald-700' },
];

const EMPTY_FORM = {
  catalog_item_id: '',
  title: '',
  category: 'rumah' as ProductCategory,
  description: '',
  price: '',
  badge: '',
  shopee_url: '',
  image_url: '',
  commission_rate: '10',
  estimated_commission: '0',
  sold_count: '0',
  content_status: 'ide' as ContentStatus,
  video_url: '',
  notes: '',
  is_active: true,
  sort_order: '0',
};

function parseFirstPrice(priceText: string): number {
  const digits = priceText.replace(/[^0-9]/g, ' ').trim().split(/\s+/)[0];
  return digits ? Number(digits) : 0;
}

function formatRupiah(num: number): string {
  if (!num || Number.isNaN(num)) return 'Rp0';
  return `Rp${Math.round(num).toLocaleString('id-ID')}`;
}

function formatDisplayPrice(raw: string | number | null): string {
  if (raw === null || raw === undefined || raw === '') return 'Cek di Shopee';
  const str = String(raw).trim();
  if (/^(rp\.?\s*)?[\d.,]+$/i.test(str)) {
    const num = Number(str.replace(/\D/g, ''));
    return num > 0 ? `Rp${num.toLocaleString('id-ID')}` : 'Cek di Shopee';
  }
  return str.replace(/\d{4,}/g, (match) => Number(match).toLocaleString('id-ID'));
}

function mapCatalogCategoryToAffiliate(cat: string): ProductCategory {
  const normalized = (cat || '').toLowerCase();
  if (normalized === 'dapur') return 'dapur';
  if (normalized === 'anak') return 'anak';
  if (normalized === 'ibadah') return 'ibadah';
  return 'rumah';
}

function tryParseSavedScript(notes: string | null): GeneratedScriptData | null {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes);
    if (parsed && typeof parsed === 'object' && parsed.voiceover_script) {
      return parsed as GeneratedScriptData;
    }
  } catch {
    // notes berupa teks biasa
  }
  return null;
}

export default function AdminAffiliatePage() {
  const [products, setProducts] = useState<AffiliateProductRow[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItemOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | ContentStatus>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | ProductCategory>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fetchingPreview, setFetchingPreview] = useState(false);

  // State Modal AI Content Studio
  const [studioItem, setStudioItem] = useState<AffiliateProductRow | null>(null);
  const [scriptData, setScriptData] = useState<GeneratedScriptData | null>(null);
  const [audioUrlInput, setAudioUrlInput] = useState('');
  const [generatingScript, setGeneratingScript] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [dispatchingRender, setDispatchingRender] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [affRes, catRes] = await Promise.all([
      supabase
        .from('affiliate_products')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('catalog_items')
        .select('id, name, category, estimated_price, shopee_affiliate_url')
        .eq('item_type', 'product')
        .order('name', { ascending: true }),
    ]);

    if (affRes.error) {
      showToast(`Gagal memuat affiliate: ${affRes.error.message}`);
    } else if (affRes.data) {
      setProducts(affRes.data as AffiliateProductRow[]);
    }

    if (!catRes.error && catRes.data) {
      setCatalogItems(catRes.data as CatalogItemOption[]);
    }

    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpi = useMemo(() => {
    const total = products.length;
    const activeCount = products.filter((p) => p.is_active).length;
    const pendingContent = products.filter((p) => p.content_status !== 'posted').length;
    const avgComm =
      total > 0
        ? (
            products.reduce((sum, p) => sum + Number(p.commission_rate || 0), 0) /
            total
          ).toFixed(1)
        : '0';
    return { total, activeCount, pendingContent, avgComm };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (filterStatus !== 'all' && p.content_status !== filterStatus) return false;
      if (filterCategory !== 'all' && p.category !== filterCategory) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, searchQuery, filterStatus, filterCategory]);

  const availableCatalogOptions = useMemo(() => {
    const usedIds = new Set(
      products
        .filter((p) => p.id !== editingId && p.catalog_item_id)
        .map((p) => p.catalog_item_id as string)
    );
    return catalogItems.filter((c) => !usedIds.has(c.id));
  }, [catalogItems, products, editingId]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (item: AffiliateProductRow) => {
    setEditingId(item.id);
    setForm({
      catalog_item_id: item.catalog_item_id || '',
      title: item.title,
      category: item.category,
      description: item.description,
      price: item.price,
      badge: item.badge || '',
      shopee_url: item.shopee_url,
      image_url: item.image_url || '',
      commission_rate: String(item.commission_rate || 0),
      estimated_commission: String(item.estimated_commission || 0),
      sold_count: String(item.sold_count || 0),
      content_status: item.content_status || 'ide',
      video_url: item.video_url || '',
      notes: item.notes || '',
      is_active: item.is_active,
      sort_order: String(item.sort_order || 0),
    });
    setModalOpen(true);
  };

  const openStudioModal = (item: AffiliateProductRow) => {
    setStudioItem(item);
    setScriptData(tryParseSavedScript(item.notes));
    setAudioUrlInput(item.video_url || '');
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !studioItem) return;

    setUploadingAudio(true);
    let finalUrl = '';
    let providerLabel = '';

    // 1. Coba upload ke Supabase Storage (bucket: affiliate-media)
    const ext = (file.name.split('.').pop() || 'wav').toLowerCase();
    const filePath = `audio/${studioItem.id}_${Date.now()}.${ext}`;

    const { error: sbErr } = await supabase.storage
      .from('affiliate-media')
      .upload(filePath, file, { upsert: true });

    if (!sbErr) {
      const { data } = supabase.storage
        .from('affiliate-media')
        .getPublicUrl(filePath);
      finalUrl = data.publicUrl;
      providerLabel = 'Supabase Storage';
    } else {
      // 2. Fallback otomatis ke GitHub Repo via API route
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('product_id', studioItem.id);

        const ghRes = await fetch('/api/affiliate/upload-audio', {
          method: 'POST',
          body: formData,
        });
        const ghJson = (await ghRes.json()) as {
          ok?: boolean;
          url?: string;
          error?: string;
        };

        if (!ghRes.ok || !ghJson.ok || !ghJson.url) {
          showToast(
            `Upload gagal (Supabase: ${sbErr.message} | GitHub: ${ghJson.error || 'error'})`
          );
          setUploadingAudio(false);
          return;
        }

        finalUrl = ghJson.url;
        providerLabel = 'GitHub (fallback)';
      } catch {
        showToast('Gagal upload ke Supabase maupun GitHub');
        setUploadingAudio(false);
        return;
      }
    }

    setAudioUrlInput(finalUrl);
    await supabase
      .from('affiliate_products')
      .update({ video_url: finalUrl })
      .eq('id', studioItem.id);

    setProducts((prev) =>
      prev.map((p) =>
        p.id === studioItem.id ? { ...p, video_url: finalUrl } : p
      )
    );
    setStudioItem((prev) => (prev ? { ...prev, video_url: finalUrl } : null));

    setUploadingAudio(false);
    showToast(`Audio berhasil diunggah ke ${providerLabel}`);
  };

  const handleGenerateScript = async () => {
    if (!studioItem) return;
    setGeneratingScript(true);
    try {
      const res = await fetch('/api/affiliate/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'script',
          id: studioItem.id,
          title: studioItem.title,
          price: formatDisplayPrice(studioItem.price),
          description: studioItem.description,
          category: studioItem.category,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showToast(json.error || 'Gagal generate skrip dari Gemini');
        return;
      }

      const generated = json.data as GeneratedScriptData;
      setScriptData(generated);

      const serialized = JSON.stringify(generated);
      const { error } = await supabase
        .from('affiliate_products')
        .update({
          notes: serialized,
          content_status: 'scripted',
        })
        .eq('id', studioItem.id);

      if (!error) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === studioItem.id
              ? { ...p, notes: serialized, content_status: 'scripted' }
              : p
          )
        );
        setStudioItem((prev) =>
          prev ? { ...prev, notes: serialized, content_status: 'scripted' } : null
        );
        showToast('Skrip AI siap & disimpan ke produk');
      } else {
        showToast(`Skrip jadi, tapi gagal simpan: ${error.message}`);
      }
    } catch {
      showToast('Koneksi ke /api/affiliate/generate gagal');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleDispatchRender = async () => {
    if (!studioItem || !scriptData) {
      showToast('Generate skrip terlebih dahulu sebelum render');
      return;
    }
    setDispatchingRender(true);
    try {
      const res = await fetch('/api/affiliate/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dispatch',
          id: studioItem.id,
          title: studioItem.title,
          price: formatDisplayPrice(studioItem.price),
          shopee_url: studioItem.shopee_url,
          audio_url: audioUrlInput.trim(),
          script_data: scriptData,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showToast(json.error || 'Gagal mengirim ke GitHub Actions');
        return;
      }

      await supabase
        .from('affiliate_products')
        .update({ content_status: 'rendered' })
        .eq('id', studioItem.id);

      setProducts((prev) =>
        prev.map((p) =>
          p.id === studioItem.id ? { ...p, content_status: 'rendered' } : p
        )
      );
      showToast('Render terkirim ke GitHub Actions!');
    } catch {
      showToast('Gagal memicu workflow GitHub Actions');
    } finally {
      setDispatchingRender(false);
    }
  };

  const handleSelectCatalogItem = (selectedId: string) => {
    if (!selectedId) {
      setForm((prev) => ({ ...prev, catalog_item_id: '' }));
      return;
    }

    const found = catalogItems.find((c) => c.id === selectedId);
    if (!found) return;

    setForm((prev) => ({
      ...prev,
      catalog_item_id: found.id,
      title: found.name,
      category: mapCatalogCategoryToAffiliate(found.category),
      price: found.estimated_price
        ? `Rp${Number(found.estimated_price).toLocaleString('id-ID')}`
        : prev.price,
      shopee_url: found.shopee_affiliate_url || prev.shopee_url,
    }));
  };

  const handleFetchLinkPreview = async () => {
    if (!form.shopee_url.trim()) {
      showToast('Tempel link Shopee terlebih dahulu');
      return;
    }
    setFetchingPreview(true);
    try {
      const res = await fetch('/api/affiliate/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: form.shopee_url.trim() }),
      });
      const json = (await res.json()) as {
        title?: string;
        description?: string;
        image?: string;
        message?: string;
      };
      if (res.ok && (json.title || json.image)) {
        setForm((prev) => ({
          ...prev,
          title: prev.title || json.title || '',
          description: prev.description || json.description || '',
          image_url: prev.image_url || json.image || '',
        }));
        showToast('Metadata link berhasil ditarik');
      } else {
        showToast(json.message || 'Shopee membatasi preview, silakan isi manual');
      }
    } catch {
      showToast('Gagal mengambil preview link, silakan isi manual');
    } finally {
      setFetchingPreview(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.shopee_url.trim()) {
      showToast('Judul dan link Shopee wajib diisi');
      return;
    }

    setSaving(true);
    const cleanTitle = form.title.trim();
    const cleanUrl = form.shopee_url.trim();
    const rate = Number(form.commission_rate) || 0;
    const basePrice = parseFirstPrice(form.price);
    const autoEstComm =
      Number(form.estimated_commission) > 0
        ? Number(form.estimated_commission)
        : Math.round((basePrice * rate) / 100);

    let linkedCatalogId: string | null = form.catalog_item_id || null;

    if (!linkedCatalogId) {
      const existing = catalogItems.find(
        (c) => c.name.trim().toLowerCase() === cleanTitle.toLowerCase()
      );
      if (existing) {
        linkedCatalogId = existing.id;
      } else {
        const { data: createdCat, error: catErr } = await supabase
          .from('catalog_items')
          .insert({
            name: cleanTitle,
            category: form.category === 'ibadah' ? 'rumah' : form.category,
            item_type: 'product',
            default_unit: 'pcs',
            estimated_price: basePrice,
            shopee_keyword: cleanTitle.toLowerCase(),
            shopee_affiliate_url: cleanUrl,
            is_featured: false,
            updated_at: new Date().toISOString(),
          })
          .select('id')
          .single();

        if (!catErr && createdCat) {
          linkedCatalogId = createdCat.id;
        }
      }
    }

    const payload = {
      catalog_item_id: linkedCatalogId,
      title: cleanTitle,
      category: form.category,
      description: form.description.trim() || 'Rekomendasi pilihan keluarga Sakeena.',
      price: formatDisplayPrice(form.price.trim() || 'Cek di Shopee'),
      badge: form.badge.trim() || null,
      shopee_url: cleanUrl,
      image_url: form.image_url.trim() || null,
      commission_rate: rate,
      estimated_commission: autoEstComm,
      sold_count: Number(form.sold_count) || 0,
      content_status: form.content_status,
      video_url: form.video_url.trim() || null,
      notes: form.notes.trim() || null,
      is_active: form.is_active,
      sort_order: Number(form.sort_order) || 0,
    };

    const query = editingId
      ? supabase.from('affiliate_products').update(payload).eq('id', editingId)
      : supabase.from('affiliate_products').insert(payload);

    const { error } = await query;
    setSaving(false);

    if (error) {
      showToast(`Gagal menyimpan: ${error.message}`);
      return;
    }

    setModalOpen(false);
    showToast(
      editingId
        ? 'Produk & katalog diperbarui'
        : 'Produk disimpan & tersinkron ke katalog'
    );
    await loadData();
  };

  const handleToggleActive = async (item: AffiliateProductRow) => {
    const nextVal = !item.is_active;
    setProducts((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, is_active: nextVal } : p))
    );
    const { error } = await supabase
      .from('affiliate_products')
      .update({ is_active: nextVal })
      .eq('id', item.id);

    if (error) {
      showToast(`Gagal mengubah status: ${error.message}`);
      await loadData();
    } else {
      showToast(nextVal ? 'Tampil di /link' : 'Disembunyikan dari /link');
    }
  };

  const handleStatusChange = async (
    item: AffiliateProductRow,
    nextStatus: ContentStatus
  ) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === item.id ? { ...p, content_status: nextStatus } : p
      )
    );
    const { error } = await supabase
      .from('affiliate_products')
      .update({ content_status: nextStatus })
      .eq('id', item.id);

    if (error) {
      showToast(`Gagal update status konten: ${error.message}`);
      await loadData();
    }
  };

  const handleDelete = async (item: AffiliateProductRow) => {
    if (
      !confirm(
        `Hapus "${item.title}" dari daftar affiliate? (Item di catalog_items tetap aman)`
      )
    )
      return;
    const { error } = await supabase
      .from('affiliate_products')
      .delete()
      .eq('id', item.id);

    if (error) {
      showToast(`Gagal menghapus: ${error.message}`);
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== item.id));
    showToast('Produk dihapus dari daftar affiliate');
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        showToast('File CSV kosong atau tidak memiliki data');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const rowsToInsert = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const get = (key: string) => {
          const idx = headers.indexOf(key);
          return idx >= 0 ? cols[idx] || '' : '';
        };
        const rawCat = get('category').toLowerCase();
        const category: ProductCategory =
          rawCat === 'ibadah' || rawCat === 'dapur' || rawCat === 'anak'
            ? rawCat
            : 'rumah';

        const rawPrice = get('price') || 'Cek di Shopee';
        const price = formatDisplayPrice(rawPrice);
        const commissionRate = Number(get('commission_rate')) || 0;
        const estComm = Math.round((parseFirstPrice(price) * commissionRate) / 100);

        return {
          title: get('title') || 'Produk Tanpa Judul',
          category,
          description:
            get('description') || 'Rekomendasi pilihan keluarga Sakeena.',
          price,
          badge: get('badge') || null,
          shopee_url: get('shopee_url') || 'https://shopee.co.id/',
          image_url: get('image_url') || null,
          commission_rate: commissionRate,
          estimated_commission: estComm,
          content_status: 'ide' as ContentStatus,
          is_active: true,
        };
      });

      const { error } = await supabase
        .from('affiliate_products')
        .insert(rowsToInsert);

      if (error) {
        showToast(`Gagal import CSV: ${error.message}`);
        return;
      }

      showToast(`${rowsToInsert.length} produk berhasil diimport`);
      await loadData();
    } catch {
      showToast('Gagal membaca file CSV');
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5 pb-24">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-800 flex items-center gap-2">
            <ShoppingBag size={24} weight="duotone" className="text-[#EE4D2D]" />
            <span>Affiliate Radar &amp; Konten</span>
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Tersinkron otomatis dengan{' '}
            <Link
              href="/admin/katalog"
              className="font-bold text-[#3B665A] hover:underline"
            >
              /admin/katalog
            </Link>{' '}
            dan tayang di halaman{' '}
            <Link
              href="/link"
              target="_blank"
              className="font-bold text-[#3B665A] hover:underline"
            >
              /link
            </Link>
            .
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-stone-200 hover:bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 cursor-pointer"
          >
            <FileCsv size={16} weight="bold" className="text-emerald-600" />
            <span>Import CSV</span>
          </button>

          <Link
            href="/link"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F4F2ED] hover:bg-stone-200/70 px-3.5 py-2 text-xs font-bold text-stone-700"
          >
            <ArrowSquareOut size={15} weight="bold" />
            <span>Lihat /link</span>
          </Link>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] px-4 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
          >
            <Plus size={16} weight="bold" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white p-4 border border-stone-200/80 shadow-2xs">
          <p className="text-[11px] font-semibold text-stone-500">Total Produk</p>
          <p className="text-2xl font-bold text-stone-800 mt-1">{kpi.total}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-stone-200/80 shadow-2xs">
          <p className="text-[11px] font-semibold text-stone-500">Aktif di /link</p>
          <p className="text-2xl font-bold text-[#2F5249] mt-1">{kpi.activeCount}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-stone-200/80 shadow-2xs">
          <p className="text-[11px] font-semibold text-stone-500">Belum Tayang</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{kpi.pendingContent}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-stone-200/80 shadow-2xs">
          <p className="text-[11px] font-semibold text-stone-500">Rata-rata Komisi</p>
          <p className="text-2xl font-bold text-[#EE4D2D] mt-1">{kpi.avgComm}%</p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="flex-1 flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 border border-stone-200/80">
          <MagnifyingGlass size={16} weight="bold" className="text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul produk atau catatan..."
            className="flex-1 bg-transparent text-xs sm:text-sm focus:outline-none"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')}>
              <X size={14} weight="bold" className="text-stone-400" />
            </button>
          )}
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value as 'all' | ProductCategory)}
          className="rounded-2xl bg-white border border-stone-200/80 px-3.5 py-2 text-xs font-semibold text-stone-700"
        >
          <option value="all">Semua Kategori</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'all' | ContentStatus)}
          className="rounded-2xl bg-white border border-stone-200/80 px-3.5 py-2 text-xs font-semibold text-stone-700"
        >
          <option value="all">Semua Status Konten</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Tabel / List Produk */}
      <div className="rounded-3xl bg-white border border-stone-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-14 text-xs text-stone-500 gap-2">
            <SpinnerGap size={18} className="animate-spin text-[#3B665A]" />
            <span>Memuat data affiliate...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <p className="text-sm font-bold text-stone-700">Belum ada produk affiliate</p>
            <p className="text-xs text-stone-500">
              Klik <strong>Tambah Produk</strong> atau <strong>Import CSV</strong> untuk mulai mengisi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8F7F4] border-b border-stone-200/80 text-[11px] font-bold text-stone-500 uppercase">
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-3 py-3">Kategori</th>
                  <th className="px-3 py-3">Harga &amp; Komisi</th>
                  <th className="px-3 py-3">Status Konten</th>
                  <th className="px-3 py-3 text-center">Tampil /link</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {filteredProducts.map((item) => {
                  const hasScript = !!tryParseSavedScript(item.notes);
                  return (
                    <tr key={item.id} className="hover:bg-stone-50/70 transition-colors">
                      <td className="px-4 py-3 min-w-[220px]">
                        <div className="flex items-start gap-2.5">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              className="h-10 w-10 rounded-xl object-cover border border-stone-200 shrink-0"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F2ED] text-[#3B665A] shrink-0">
                              <Sparkle size={18} weight="duotone" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-stone-800 line-clamp-1">
                                {item.title}
                              </p>
                              {item.catalog_item_id && (
                                <span
                                  title="Terhubung dengan catalog_items"
                                  className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-[#2F5249] shrink-0"
                                >
                                  <Database size={9} weight="bold" />
                                  Katalog
                                </span>
                              )}
                              {hasScript && (
                                <span
                                  title="Skrip AI sudah tersedia"
                                  className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 shrink-0"
                                >
                                  <FilmStrip size={9} weight="bold" />
                                  Skrip
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-500 line-clamp-1">
                              {item.badge ? `[${item.badge}] ` : ''}
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10.5px] font-semibold text-stone-600 capitalize">
                          {item.category}
                        </span>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <p className="font-bold text-stone-800">
                          {formatDisplayPrice(item.price)}
                        </p>
                        <p className="text-[10.5px] font-semibold text-[#EE4D2D]">
                          {item.commission_rate || 0}% (≈{' '}
                          {formatRupiah(item.estimated_commission || 0)})
                        </p>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          value={item.content_status || 'ide'}
                          onChange={(e) =>
                            handleStatusChange(item, e.target.value as ContentStatus)
                          }
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold border-0 cursor-pointer ${
                            STATUS_OPTIONS.find((s) => s.value === item.content_status)
                              ?.color || 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold cursor-pointer ${
                            item.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {item.is_active ? (
                            <>
                              <Eye size={13} weight="bold" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <EyeSlash size={13} weight="bold" />
                              <span>Hidden</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openStudioModal(item)}
                            title="Studio Konten AI (Gemini + GitHub Actions)"
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
                          >
                            <MagicWand size={16} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(item.shopee_url);
                              showToast('Link Shopee disalin');
                            }}
                            title="Salin link Shopee"
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/60 cursor-pointer"
                          >
                            <Copy size={15} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit produk"
                            className="p-1.5 rounded-lg text-[#3B665A] hover:bg-[#EBF3EF] cursor-pointer"
                          >
                            <PencilSimple size={15} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Hapus produk"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash size={15} weight="bold" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal AI Content Studio (Gemini Agent + Dispatch GitHub Actions) */}
      {studioItem && (
        <div
          onClick={() => setStudioItem(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/50 backdrop-blur-xs p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full mb-1">
                  <MagicWand size={13} weight="fill" />
                  <span>Studio Konten AI (Anti-AI Slop)</span>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-stone-800">
                  {studioItem.title}
                </h2>
                <p className="text-[11px] text-stone-500">
                  {formatDisplayPrice(studioItem.price)} • Komisi{' '}
                  {studioItem.commission_rate}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStudioItem(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleGenerateScript}
                disabled={generatingScript}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] px-4 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {generatingScript ? (
                  <SpinnerGap size={15} className="animate-spin" />
                ) : (
                  <MagicWand size={15} weight="bold" />
                )}
                <span>
                  {generatingScript
                    ? 'Meracik skrip...'
                    : scriptData
                      ? 'Generate Ulang Skrip'
                      : 'Generate Skrip Gemini'}
                </span>
              </button>
            </div>

            {scriptData ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-2xl bg-[#F4F2ED] p-3.5 space-y-2">
                  <p className="font-bold text-[#2F5249]">
                    Angle: <span className="font-normal text-stone-700">{scriptData.angle}</span>
                  </p>
                  <p className="font-bold text-[#2F5249]">
                    Hook 3 Detik: <span className="font-normal text-stone-700">&ldquo;{scriptData.hook}&rdquo;</span>
                  </p>
                  <p className="font-bold text-[#2F5249]">
                    CTA Halus: <span className="font-normal text-stone-700">{scriptData.cta}</span>
                  </p>
                </div>

                {/* Instruksi Google AI Studio TTS */}
                <div className="rounded-2xl border border-stone-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-stone-800">
                      Instruksi Gaya Suara (Google AI Studio TTS)
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(scriptData.voice_delivery);
                        showToast('Instruksi suara disalin');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3B665A] hover:underline cursor-pointer"
                    >
                      <Copy size={12} weight="bold" />
                      Salin
                    </button>
                  </div>
                  <p className="text-stone-600 leading-relaxed">
                    {scriptData.voice_delivery}
                  </p>
                </div>

                {/* Naskah Voiceover */}
                <div className="rounded-2xl border border-stone-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-stone-800">
                      Naskah Voiceover (Siap Paste ke TTS)
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(scriptData.voiceover_script);
                        showToast('Naskah voiceover disalin');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3B665A] hover:underline cursor-pointer"
                    >
                      <Copy size={12} weight="bold" />
                      Salin
                    </button>
                  </div>
                  <p className="text-stone-700 whitespace-pre-wrap leading-relaxed bg-stone-50 rounded-xl p-3">
                    {scriptData.voiceover_script}
                  </p>
                </div>

                {/* Storyboard Scenes */}
                <div className="space-y-1.5">
                  <p className="font-bold text-stone-800">
                    Storyboard ({scriptData.scenes.length} Adegan)
                  </p>
                  <div className="space-y-2">
                    {scriptData.scenes.map((scene, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-stone-200/80 p-3 bg-white flex gap-3"
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EBF3EF] text-[#2F5249] font-bold shrink-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="font-bold text-stone-800">
                            {scene.caption}{' '}
                            <span className="text-stone-400 font-normal">
                              ({scene.duration_sec}s)
                            </span>
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {scene.visual_prompt}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upload Audio (Supabase → Fallback GitHub) & Kirim ke GitHub Actions */}
                <div className="rounded-2xl bg-[#EBF3EF]/60 border border-[#3B665A]/20 p-3.5 space-y-2.5">
                  <label className="block font-bold text-[#2F5249]">
                    Audio TTS (.wav / .mp3 — otomatis ke Supabase, fallback ke GitHub)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={audioUrlInput}
                      onChange={(e) => setAudioUrlInput(e.target.value)}
                      placeholder="https://... (atau klik Upload .wav)"
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#3B665A]"
                    />
                    <label
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 cursor-pointer shrink-0 ${
                        uploadingAudio ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <input
                        type="file"
                        accept="audio/wav,audio/mpeg,audio/mp3,audio/*"
                        onChange={handleUploadAudio}
                        className="hidden"
                      />
                      {uploadingAudio ? (
                        <SpinnerGap size={14} className="animate-spin text-[#3B665A]" />
                      ) : (
                        <UploadSimple size={14} weight="bold" className="text-[#3B665A]" />
                      )}
                      <span>{uploadingAudio ? 'Mengunggah...' : 'Upload .wav'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleDispatchRender}
                      disabled={dispatchingRender || uploadingAudio}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EE4D2D] hover:bg-[#d94324] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {dispatchingRender ? (
                        <SpinnerGap size={14} className="animate-spin" />
                      ) : (
                        <Play size={14} weight="fill" />
                      )}
                      <span>
                        {dispatchingRender
                          ? 'Mengirim...'
                          : 'Render GitHub Actions'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-stone-50 border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
                Belum ada skrip AI untuk produk ini. Klik{' '}
                <strong>Generate Skrip Gemini</strong> di atas untuk membuat
                konsep video anti-AI slop otomatis.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Produk */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/50 backdrop-blur-xs p-3 sm:p-4"
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl border border-stone-200 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-800">
                {editingId ? 'Edit Produk Affiliate' : 'Tambah Produk Affiliate'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="space-y-1 rounded-2xl bg-[#F4F2ED] p-3">
              <label className="text-[11px] font-bold text-[#2F5249] flex items-center gap-1.5">
                <Database size={13} weight="bold" />
                <span>Tautkan ke Catalog Items (Opsional)</span>
              </label>
              <select
                value={form.catalog_item_id}
                onChange={(e) => handleSelectCatalogItem(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#3B665A]"
              >
                <option value="">
                  — Buat baru otomatis di catalog_items —
                </option>
                {availableCatalogOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-600">
                Link Affiliate Shopee *
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={form.shopee_url}
                  onChange={(e) => setForm({ ...form, shopee_url: e.target.value })}
                  placeholder="https://s.shopee.co.id/..."
                  className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs focus:outline-none focus:border-[#3B665A]"
                />
                <button
                  type="button"
                  onClick={handleFetchLinkPreview}
                  disabled={fetchingPreview}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F4F2ED] hover:bg-stone-200/70 px-3 py-2 text-[11px] font-bold text-stone-700 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <LinkIcon size={14} weight="bold" />
                  <span>{fetchingPreview ? '...' : 'Tarik Info'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-600">
                Judul Produk *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: SAMONO Blender Tangan 250W Low Watt"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:outline-none focus:border-[#3B665A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  Kategori
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as ProductCategory })
                  }
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  Badge (Opsional)
                </label>
                <input
                  type="text"
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="Terlaris / Hemat"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  Harga (Teks / Estimasi)
                </label>
                <input
                  type="text"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="Rp85.000"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  Komisi (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.commission_rate}
                  onChange={(e) =>
                    setForm({ ...form, commission_rate: e.target.value })
                  }
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-600">
                Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Alasan singkat kenapa produk ini cocok untuk keluarga..."
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  URL Foto Produk (Opsional)
                </label>
                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-600">
                  Status Konten
                </label>
                <select
                  value={form.content_status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      content_status: e.target.value as ContentStatus,
                    })
                  }
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs bg-white"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="rounded border-stone-300 text-[#3B665A]"
              />
              <span>Tampilkan langsung di halaman /link</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-stone-500 hover:bg-stone-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#3B665A] hover:bg-[#2F5249] px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}