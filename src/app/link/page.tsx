'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  ArrowSquareOut,
  Check,
  DeviceMobile,
  DownloadSimple,
  MagnifyingGlass,
  ShareNetwork,
  ShoppingBag,
  Sparkle,
  Star,
  X,
  Info,
  CaretRight,
  ShieldCheck,
  Books,
  CookingPot,
  Baby,
  MoonStars,
  SpinnerGap,
} from '@phosphor-icons/react';

type ProductCategory = 'all' | 'ibadah' | 'dapur' | 'anak' | 'rumah';

interface AffiliateProduct {
  id: string;
  title: string;
  category: Exclude<ProductCategory, 'all'>;
  description: string;
  price: string;
  badge?: string | null;
  shopeeUrl: string;
  imageUrl?: string | null;
}

interface SupabaseProductRow {
  id: string;
  title: string;
  category: string;
  description: string | null;
  price: string | number | null;
  badge?: string | null;
  shopee_url: string;
  image_url?: string | null;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const CATEGORIES: Array<{ key: ProductCategory; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'ibadah', label: 'Ibadah' },
  { key: 'dapur', label: 'Dapur & Belanja' },
  { key: 'anak', label: 'Edukasi Anak' },
  { key: 'rumah', label: 'Rumah Tangga' },
];

function normalizeCategory(raw: string): Exclude<ProductCategory, 'all'> {
  const val = (raw || '').toLowerCase();
  if (val === 'ibadah' || val === 'dapur' || val === 'anak' || val === 'rumah') {
    return val;
  }
  return 'rumah';
}

function formatDisplayPrice(raw: string | number | null): string {
  if (raw === null || raw === undefined || raw === '') return 'Cek di Shopee';
  const str = String(raw).trim();

  // Jika formatnya angka murni atau "Rp110000" / "Rp 110000" (satu harga)
  if (/^(rp\.?\s*)?[\d.,]+$/i.test(str)) {
    const digits = str.replace(/\D/g, '');
    const num = Number(digits);
    return num > 0 ? `Rp${num.toLocaleString('id-ID')}` : 'Cek di Shopee';
  }

  // Jika berupa rentang harga, misal "Rp18000 - Rp35000"
  return str.replace(/\d{4,}/g, (match) => Number(match).toLocaleString('id-ID'));
}

function ProductIcon({ category }: { category: Exclude<ProductCategory, 'all'> }) {
  switch (category) {
    case 'ibadah':
      return <MoonStars size={22} weight="duotone" className="text-[#3B665A]" />;
    case 'dapur':
      return <CookingPot size={22} weight="duotone" className="text-[#8C5A3C]" />;
    case 'anak':
      return <Baby size={22} weight="duotone" className="text-[#3D6A8A]" />;
    case 'rumah':
      return <Books size={22} weight="duotone" className="text-[#7D4E7B]" />;
  }
}

export default function SakeenaLinkPage() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [products, setProducts] = useState<AffiliateProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  // Ambil data produk hanya dari tabel affiliate_products di Supabase
  useEffect(() => {
    let isCancelled = false;

    const loadProducts = async () => {
      setLoadingProducts(true);
      setErrorMsg(null);
      try {
        const { data, error } = await supabase
          .from('affiliate_products')
          .select(
            'id, title, category, description, price, badge, shopee_url, image_url'
          )
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });

        if (error) {
          if (!isCancelled) {
            setErrorMsg(error.message);
            setProducts([]);
          }
          return;
        }

        if (!isCancelled) {
          const mapped: AffiliateProduct[] = ((data as SupabaseProductRow[]) || []).map(
            (row) => ({
              id: row.id,
              title: row.title,
              category: normalizeCategory(row.category),
              description:
                row.description || 'Rekomendasi pilihan keluarga Sakeena.',
              price: formatDisplayPrice(row.price),
              badge: row.badge || null,
              shopeeUrl: row.shopee_url,
              imageUrl: row.image_url || null,
            })
          );
          setProducts(mapped);
        }
      } catch (err) {
        if (!isCancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Gagal memuat daftar produk'
          );
          setProducts([]);
        }
      } finally {
        if (!isCancelled) setLoadingProducts(false);
      }
    };

    loadProducts();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Deteksi status PWA & beforeinstallprompt
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari iOS property
      window.navigator.standalone === true;
    if (standalone) {
      setIsInstalled(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      showToast('Alhamdulillah, Sakeena berhasil diinstal!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    setShowIosGuide(true);
  };

  const handleSharePage = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? window.location.href : '';
    const shareData = {
      title: 'Sakeena — Ruang Digital Keluarga',
      text: 'Instal aplikasi Sakeena & cek rekomendasi perlengkapan keluarga pilihan kami.',
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback ke clipboard jika dibatalkan
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Tautan halaman berhasil disalin');
    } catch {
      showToast('Gagal menyalin tautan');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) {
        return false;
      }
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, activeCategory, searchQuery]);

  return (
    <div className="min-h-screen bg-[#F4F1EA] text-stone-800 antialiased pb-16">
      {/* Toast Feedback */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2 text-xs font-semibold shadow-lg whitespace-nowrap">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Khusus Mobile */}
      <div className="lg:hidden bg-gradient-to-b from-[#2F5249] via-[#3B665A] to-[#4D7C72] text-white pt-10 pb-14 px-4 rounded-b-[32px] shadow-sm">
        <div className="max-w-md mx-auto flex flex-col items-center text-center relative">
          <button
            type="button"
            onClick={handleSharePage}
            aria-label="Bagikan halaman"
            title="Bagikan halaman"
            className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
          >
            <ShareNetwork size={17} weight="bold" />
          </button>

          <div className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-white p-1.5 shadow-md mb-3.5 overflow-hidden">
            <img
              src="/icons/icon-192x192.png"
              alt="Logo Sakeena"
              className="h-full w-full rounded-[18px] object-contain"
            />
          </div>

          <h1 className="text-xl font-bold tracking-tight">Sakeena</h1>
          <p className="text-xs text-emerald-100/90 mt-1 max-w-xs leading-relaxed">
            Ruang digital keluarga untuk obrolan privat, jadwal, dzikir, dan
            koordinasi rumah tangga yang lebih tenang.
          </p>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-50 mt-3 border border-white/15">
            <ShieldCheck size={14} weight="fill" className="text-emerald-200" />
            <span>Gratis & Tanpa Iklan di Dalam Aplikasi</span>
          </div>
        </div>
      </div>

      {/* Container Responsif */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 lg:mt-0 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* KOLOM KIRI */}
          <aside className="lg:col-span-4 lg:sticky lg:top-8 space-y-4">
            {/* Kartu Profil Khusus Desktop */}
            <div className="hidden lg:flex flex-col items-center text-center rounded-3xl bg-gradient-to-b from-[#2F5249] via-[#3B665A] to-[#4D7C72] text-white p-6 shadow-md relative">
              <button
                type="button"
                onClick={handleSharePage}
                aria-label="Bagikan halaman"
                title="Bagikan halaman"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
              >
                <ShareNetwork size={17} weight="bold" />
              </button>

              <div className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-white p-1.5 shadow-md mb-3.5 overflow-hidden">
                <img
                  src="/icons/icon-192x192.png"
                  alt="Logo Sakeena"
                  className="h-full w-full rounded-[18px] object-contain"
                />
              </div>

              <h1 className="text-xl font-bold tracking-tight">Sakeena</h1>
              <p className="text-xs text-emerald-100/90 mt-1.5 leading-relaxed">
                Ruang digital keluarga untuk obrolan privat, jadwal, dzikir, dan
                koordinasi rumah tangga yang lebih tenang.
              </p>

              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-50 mt-4 border border-white/15">
                <ShieldCheck size={14} weight="fill" className="text-emerald-200" />
                <span>Gratis & Tanpa Iklan</span>
              </div>
            </div>

            {/* Kartu Instal Aplikasi */}
            <section className="rounded-3xl bg-white p-4 sm:p-5 shadow-md border border-stone-200/80 space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
                  <DeviceMobile size={24} weight="duotone" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-stone-800">
                    Pasang Aplikasi Sakeena
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                    Lebih cepat diakses dari layar utama HP dan mendukung
                    notifikasi obrolan keluarga.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {!isInstalled ? (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] text-white py-2.5 px-4 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <DownloadSimple size={16} weight="bold" />
                    <span>Instal Sekarang</span>
                  </button>
                ) : (
                  <div className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-50 text-[#2F5249] border border-emerald-200 py-2.5 px-4 text-xs font-bold">
                    <Check size={15} weight="bold" />
                    <span>Sudah Terinstal</span>
                  </div>
                )}

                <Link
                  href="/beranda"
                  className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-[#F4F2ED] hover:bg-stone-200/70 text-stone-700 py-2.5 px-4 text-xs font-bold transition-colors"
                >
                  <span>Buka Aplikasi</span>
                  <CaretRight size={14} weight="bold" />
                </Link>
              </div>
            </section>
          </aside>

          {/* KOLOM KANAN: Katalog Produk Affiliate Shopee */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <ShoppingBag
                  size={20}
                  weight="duotone"
                  className="text-[#EE4D2D]"
                />
                <h2 className="text-base font-bold text-stone-800">
                  Rekomendasi Pilihan (Shopee)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                <Sparkle size={13} weight="fill" className="text-amber-500" />
                <span>Link Affiliate • {filteredProducts.length} produk</span>
              </span>
            </div>

            {/* Bar Pencarian + Filter Kategori */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 border border-stone-200/80 shadow-2xs">
                <MagnifyingGlass
                  size={16}
                  weight="bold"
                  className="text-stone-400 shrink-0"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari buku, perlengkapan dapur, mainan edukasi..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    <X size={15} weight="bold" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {CATEGORIES.map((cat) => {
                  const active = activeCategory === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setActiveCategory(cat.key)}
                      className={`rounded-full px-3.5 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2F5249] text-white shadow-2xs'
                          : 'bg-white text-stone-600 border border-stone-200/80 hover:bg-stone-50'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daftar Produk */}
            {loadingProducts ? (
              <div className="flex items-center justify-center py-12 text-stone-500 gap-2 text-xs font-semibold">
                <SpinnerGap size={18} className="animate-spin text-[#3B665A]" />
                <span>Memuat rekomendasi...</span>
              </div>
            ) : errorMsg ? (
              <div className="rounded-3xl bg-rose-50 border border-rose-200 p-6 text-center space-y-1">
                <p className="text-xs sm:text-sm font-bold text-rose-700">
                  Gagal memuat daftar produk
                </p>
                <p className="text-[11px] text-rose-600">{errorMsg}</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-3xl bg-white border border-stone-200/70 p-8 text-center">
                <p className="text-xs sm:text-sm font-semibold text-stone-600">
                  {searchQuery
                    ? `Produk tidak ditemukan untuk pencarian "${searchQuery}".`
                    : 'Belum ada rekomendasi produk aktif saat ini.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredProducts.map((product) => (
                  <a
                    key={product.id}
                    href={product.shopeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-2xl bg-white p-3.5 sm:p-4 border border-stone-200/80 shadow-2xs hover:border-[#3B665A]/45 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="h-14 w-14 rounded-2xl object-cover border border-stone-100 shrink-0 bg-stone-50"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F2ED] shrink-0">
                          <ProductIcon category={product.category} />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs sm:text-[13px] font-bold text-stone-800 group-hover:text-[#2F5249] leading-snug">
                            {product.title}
                          </h3>
                          {product.badge && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[9.5px] font-bold text-amber-700 shrink-0">
                              <Star size={9} weight="fill" />
                              <span>{product.badge}</span>
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-stone-100">
                      <span className="text-xs font-bold text-[#2F5249]">
                        {product.price}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF2EE] text-[#EE4D2D] px-3 py-1 text-[10.5px] font-bold group-hover:bg-[#EE4D2D] group-hover:text-white transition-colors">
                        <span>Cek di Shopee</span>
                        <ArrowSquareOut size={12} weight="bold" />
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {/* Footer Disclosure */}
            <footer className="pt-4 text-center lg:text-left space-y-1">
              <p className="text-[10.5px] text-stone-400 leading-relaxed">
                Pembelian melalui tautan di atas dapat memberikan komisi kecil
                bagi pengelola tanpa menambah biaya bagi Anda. Terima kasih sudah
                berkenan mendukung keberlangsungan Sakeena.
              </p>
              <p className="text-[10.5px] font-semibold text-stone-400">
                © {new Date().getFullYear()} Sakeena SuperApp
              </p>
            </footer>
          </section>
        </div>
      </main>

      {/* Modal Panduan Instalasi Manual (iOS / Browser Lain) */}
      {showIosGuide && (
        <div
          onClick={() => setShowIosGuide(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl border border-stone-200 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <Info size={20} weight="duotone" />
                </div>
                <h3 className="text-sm font-bold text-stone-800">
                  Cara Pasang Sakeena di HP
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-stone-600 leading-relaxed">
              <div className="rounded-2xl bg-[#F4F2ED] p-3">
                <p className="font-bold text-stone-800 mb-1">
                  iPhone / iPad (Safari):
                </p>
                <p>
                  Ketuk ikon <strong>Bagikan (Share)</strong> di bagian bawah
                  browser, lalu pilih <strong>Add to Home Screen</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F2ED] p-3">
                <p className="font-bold text-stone-800 mb-1">
                  Android (Chrome):
                </p>
                <p>
                  Ketuk ikon <strong>titik tiga (⋮)</strong> di pojok kanan
                  atas, lalu pilih <strong>Instal aplikasi</strong> atau{' '}
                  <strong>Tambahkan ke Layar Utama</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full rounded-full bg-[#3B665A] hover:bg-[#2F5249] py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}