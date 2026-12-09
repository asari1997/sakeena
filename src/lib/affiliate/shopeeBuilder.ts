const SHOPEE_AFF_ID = process.env.NEXT_PUBLIC_SHOPEE_AFFILIATE_ID || '';

/**
 * Membersihkan nama barang menjadi kata kunci pencarian Shopee yang bersih
 */
export function sanitizeShopeeKeyword(rawName: string): string {
  return rawName
    .replace(/\(.*?\)/g, '') // Hapus catatan dalam tanda kurung
    .replace(/[^a-zA-Z0-9\s\-]/g, ' ') // Hapus simbol khusus
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Menghasilkan URL tujuan Shopee yang terhubung dengan Shopee Affiliate ID & Sub-ID kategori
 */
export function buildShopeeAffiliateUrl(
  itemName: string,
  customAffiliateUrl?: string | null,
  categorySubId: string = 'general'
): string {
  // 1. Jika item memiliki link kurasi khusus (misal shortlink s.shopee.co.id produk XTRA Komisi), gunakan langsung
  if (customAffiliateUrl && customAffiliateUrl.startsWith('http')) {
    return customAffiliateUrl;
  }

  // 2. Fallback ke universal search redirector Shopee Affiliate
  const keyword = sanitizeShopeeKeyword(itemName);
  const destinationUrl = `https://shopee.co.id/search?keyword=${encodeURIComponent(
    keyword
  )}`;

  if (SHOPEE_AFF_ID) {
    const cleanSubId = `sakeena_${categorySubId.replace(/[^a-zA-Z0-9]/g, '')}`;
    return `https://s.shopee.co.id/an_redir?origin_link=${encodeURIComponent(
      destinationUrl
    )}&affiliate_id=${SHOPEE_AFF_ID}&sub_id=${cleanSubId}`;
  }

  return destinationUrl;
}