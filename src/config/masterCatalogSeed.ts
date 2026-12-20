export interface CatalogSeedItem {
  name: string;
  category: 'dapur' | 'rumah' | 'anak' | 'kesehatan' | 'tagihan' | 'kendaraan';
  subGroup: string;
  default_unit: string;
  estimated_price: number;
  shopee_keyword: string;
  is_featured: boolean; // true = muncul di Rak Kebutuhan Rutin
}

// Versi INTI (Offline Seed) - Kebutuhan pokok harian yang paling sering dibeli
// Item pelengkap/lanjutan dikelola di tabel `catalog_items` Supabase
export const MASTER_CATALOG_SEED: CatalogSeedItem[] = [
  // ===================== DAPUR: INTI =====================
  { name: 'Beras Pandan Wangi 5kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'sak', estimated_price: 78000, shopee_keyword: 'beras pandan wangi 5kg', is_featured: true },
  { name: 'Minyak Goreng 2L', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 38000, shopee_keyword: 'minyak goreng 2 liter', is_featured: true },
  { name: 'Telur Ayam Negeri 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'kg', estimated_price: 29000, shopee_keyword: 'telur ayam negeri 1kg', is_featured: true },
  { name: 'Gula Pasir 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'kg', estimated_price: 18000, shopee_keyword: 'gula pasir 1kg', is_featured: true },
  { name: 'Garam Dapur 500gr', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 6000, shopee_keyword: 'garam dapur beryodium 500gr', is_featured: true },
  { name: 'Tepung Terigu 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'kg', estimated_price: 13000, shopee_keyword: 'tepung terigu serbaguna 1kg', is_featured: true },
  { name: 'Gas LPG 3kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'tabung', estimated_price: 20000, shopee_keyword: 'gas lpg 3kg', is_featured: true },
  { name: 'Air Galon Isi Ulang', category: 'dapur', subGroup: 'Bahan', default_unit: 'galon', estimated_price: 20000, shopee_keyword: 'air galon isi ulang', is_featured: true },
  { name: 'Bawang Merah', category: 'dapur', subGroup: 'Bumbu', default_unit: 'kg', estimated_price: 40000, shopee_keyword: 'bawang merah segar', is_featured: true },
  { name: 'Bawang Putih', category: 'dapur', subGroup: 'Bumbu', default_unit: 'kg', estimated_price: 42000, shopee_keyword: 'bawang putih kating', is_featured: true },
  { name: 'Kecap Manis Refill 520ml', category: 'dapur', subGroup: 'Bumbu', default_unit: 'pack', estimated_price: 24000, shopee_keyword: 'kecap manis refill 520ml', is_featured: true },
  { name: 'Saus Tiram 270ml', category: 'dapur', subGroup: 'Bumbu', default_unit: 'botol', estimated_price: 22000, shopee_keyword: 'saus tiram 270ml', is_featured: true },
  { name: 'Kaldu Jamur / Ayam Bubuk', category: 'dapur', subGroup: 'Bumbu', default_unit: 'pack', estimated_price: 15000, shopee_keyword: 'kaldu jamur ayam bubuk', is_featured: true },
  { name: 'Ayam Potong Segar', category: 'dapur', subGroup: 'Protein', default_unit: 'kg', estimated_price: 38000, shopee_keyword: 'ayam potong segar 1kg', is_featured: true },
  { name: 'Tempe Papan', category: 'dapur', subGroup: 'Protein', default_unit: 'papan', estimated_price: 6000, shopee_keyword: 'tempe papan segar', is_featured: true },
  { name: 'Tahu Putih / Kuning', category: 'dapur', subGroup: 'Protein', default_unit: 'pack', estimated_price: 8000, shopee_keyword: 'tahu putih kuning segar', is_featured: true },
  { name: 'Susu UHT Full Cream 1L', category: 'dapur', subGroup: 'Sarapan', default_unit: 'pcs', estimated_price: 20000, shopee_keyword: 'susu uht full cream 1 liter', is_featured: true },

  // ===================== RUMAH: INTI =====================
  { name: 'Sabun Cuci Piring 750ml', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 15000, shopee_keyword: 'sabun cuci piring refill 750ml', is_featured: true },
  { name: 'Deterjen Cair 750ml', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 22000, shopee_keyword: 'deterjen cair refill', is_featured: true },
  { name: 'Pewangi & Pelembut Pakaian', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 19000, shopee_keyword: 'pewangi pakaian refill', is_featured: true },
  { name: 'Pembersih Lantai 750ml', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 14000, shopee_keyword: 'pembersih lantai refill', is_featured: true },
  { name: 'Tisu Wajah 250s', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 13000, shopee_keyword: 'tisu wajah 250 sheets', is_featured: true },
  { name: 'Sabun Mandi Cair Refill 800ml', category: 'rumah', subGroup: 'Perawatan Diri', default_unit: 'pack', estimated_price: 35000, shopee_keyword: 'sabun mandi cair refill 800ml', is_featured: true },
  { name: 'Sampo Keluarga 340ml', category: 'rumah', subGroup: 'Perawatan Diri', default_unit: 'botol', estimated_price: 34000, shopee_keyword: 'sampo keluarga anti ketombe', is_featured: true },
  { name: 'Pasta Gigi Dewasa', category: 'rumah', subGroup: 'Perawatan Diri', default_unit: 'pcs', estimated_price: 15000, shopee_keyword: 'pasta gigi dewasa', is_featured: true },

  // ===================== ANAK: INTI =====================
  { name: 'Popok / Diapers Anak', category: 'anak', subGroup: 'Rutin', default_unit: 'pack', estimated_price: 68000, shopee_keyword: 'popok celana anak', is_featured: true },
  { name: 'Tisu Basah Non-Alkohol', category: 'anak', subGroup: 'Rutin', default_unit: 'pack', estimated_price: 16000, shopee_keyword: 'tisu basah bayi non alkohol', is_featured: true },
  { name: 'Susu Pertumbuhan Anak', category: 'anak', subGroup: 'Rutin', default_unit: 'box', estimated_price: 98000, shopee_keyword: 'susu pertumbuhan anak', is_featured: true },

  // ===================== KESEHATAN: INTI =====================
  { name: 'Parasetamol / Obat Demam', category: 'kesehatan', subGroup: 'Obat', default_unit: 'pack', estimated_price: 10000, shopee_keyword: 'paracetamol obat demam', is_featured: true },
  { name: 'Minyak Telon / Kayu Putih 150ml', category: 'kesehatan', subGroup: 'Rutin', default_unit: 'botol', estimated_price: 38000, shopee_keyword: 'minyak telon 150ml', is_featured: true },

  // ===================== TAGIHAN: INTI =====================
  { name: 'Token Listrik PLN', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 200000, shopee_keyword: 'token listrik pln', is_featured: true },
  { name: 'Tagihan Air PDAM', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 100000, shopee_keyword: 'tagihan pdam', is_featured: true },
  { name: 'Internet Rumah / WiFi', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 300000, shopee_keyword: 'router wifi dual band', is_featured: true },

  // ===================== KENDARAAN: INTI =====================
  { name: 'Oli Mesin Motor Matic 800ml', category: 'kendaraan', subGroup: 'Perawatan', default_unit: 'botol', estimated_price: 55000, shopee_keyword: 'oli mesin motor matic 800ml', is_featured: true },
];