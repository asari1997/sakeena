export type MarketplacePlatform = 'shopee' | 'tokopedia';

const SHOPEE_AFF_ID = process.env.NEXT_PUBLIC_SHOPEE_AFFILIATE_ID || '';
const TOKOPEDIA_TAG = process.env.NEXT_PUBLIC_TOKOPEDIA_AFFILIATE_TAG || 'sakeena_app';

/**
 * Membersihkan nama item belanja menjadi kata kunci pencarian yang bersih
 */
export function sanitizeSearchKeyword(rawName: string): string {
  return rawName
    .replace(/\(.*?\)/g, '') // Hapus catatan dalam kurung
    .replace(/[^a-zA-Z0-9\s\-]/g, ' ') // Hapus simbol khusus
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Membangun tautan belanja berparameter Affiliate resmi + Sub-ID kategori
 */
export function buildAffiliateUrl(
  itemName: string,
  platform: MarketplacePlatform = 'shopee',
  customAffiliateUrl?: string,
  categorySubId: string = 'general'
): string {
  // Jika item memiliki tautan kurasi khusus (misal dari Shopee Custom Link), gunakan langsung
  if (customAffiliateUrl && customAffiliateUrl.startsWith('http')) {
    return customAffiliateUrl;
  }

  const keyword = sanitizeSearchKeyword(itemName);
  const encodedKeyword = encodeURIComponent(keyword);

  if (platform === 'shopee') {
    const destinationUrl = `https://shopee.co.id/search?keyword=${encodedKeyword}`;

    // Jika Affiliate ID sudah diatur di .env.local, bungkus dengan redirector resmi Shopee Affiliate
    if (SHOPEE_AFF_ID) {
      const cleanSubId = `sakeena_${categorySubId.replace(/[^a-zA-Z0-9]/g, '')}`;
      return `https://s.shopee.co.id/an_redir?origin_link=${encodeURIComponent(
        destinationUrl
      )}&affiliate_id=${SHOPEE_AFF_ID}&sub_id=${cleanSubId}`;
    }

    return destinationUrl;
  }

  return `https://www.tokopedia.com/search?st=product&q=${encodedKeyword}&utm_source=affiliate&utm_medium=sakeena&utm_campaign=${TOKOPEDIA_TAG}`;
}