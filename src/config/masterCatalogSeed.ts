export interface CatalogSeedItem {
  name: string;
  category: 'dapur' | 'rumah' | 'anak' | 'kesehatan' | 'tagihan' | 'kendaraan';
  subGroup: string;
  default_unit: string;
  estimated_price: number;
  shopee_keyword: string;
  is_featured: boolean; // true = muncul di Rak Kebutuhan Rutin
}

export const MASTER_CATALOG_SEED: CatalogSeedItem[] = [
  // ===================== DAPUR: BAHAN =====================
  { name: 'Beras Pandan Wangi 5kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'sak', estimated_price: 78000, shopee_keyword: 'beras 5kg', is_featured: true },
  { name: 'Minyak Goreng 2L', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 36000, shopee_keyword: 'minyak goreng 2 liter', is_featured: true },
  { name: 'Telur Ayam Negeri 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'kg', estimated_price: 28000, shopee_keyword: 'telur ayam 1kg', is_featured: true },
  { name: 'Gula Pasir 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 18000, shopee_keyword: 'gula pasir 1kg', is_featured: true },
  { name: 'Garam Halus 500gr', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 7000, shopee_keyword: 'garam dapur beryodium', is_featured: true },
  { name: 'Bawang Merah 500gr', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 20000, shopee_keyword: 'bawang merah segar', is_featured: true },
  { name: 'Bawang Putih 500gr', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 22000, shopee_keyword: 'bawang putih kating', is_featured: true },
  { name: 'Kecap Manis Refill 550ml', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 24000, shopee_keyword: 'kecap manis refill', is_featured: true },
  { name: 'Saus Tiram 270ml', category: 'dapur', subGroup: 'Bahan', default_unit: 'botol', estimated_price: 18000, shopee_keyword: 'saus tiram', is_featured: false },
  { name: 'Tepung Terigu 1kg', category: 'dapur', subGroup: 'Bahan', default_unit: 'pack', estimated_price: 14000, shopee_keyword: 'tepung terigu serbaguna', is_featured: false },

  // ===================== DAPUR: ALAT =====================
  { name: 'Kompor Gas 2 Tungku', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 350000, shopee_keyword: 'kompor gas 2 tungku rinnai', is_featured: false },
  { name: 'Rice Cooker Digital 1.8L', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 450000, shopee_keyword: 'rice cooker digital 1.8 liter', is_featured: false },
  { name: 'Air Fryer Low Watt 4L', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 480000, shopee_keyword: 'air fryer low watt 4 liter', is_featured: false },
  { name: 'Blender & Chopper Multifungsi', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 280000, shopee_keyword: 'blender chopper multifungsi', is_featured: false },
  { name: 'Wajan Anti Lengket 28cm', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 165000, shopee_keyword: 'wajan anti lengket granite 28cm', is_featured: false },
  { name: 'Set Pisau Dapur & Talenan', category: 'dapur', subGroup: 'Alat', default_unit: 'pack', estimated_price: 95000, shopee_keyword: 'set pisau dapur stainless', is_featured: false },
  { name: 'Timbangan Dapur Digital', category: 'dapur', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 55000, shopee_keyword: 'timbangan dapur digital', is_featured: false },

  // ===================== RUMAH: HABIS PAKAI =====================
  { name: 'Sabun Cuci Piring Refill 750ml', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 17000, shopee_keyword: 'sabun cuci piring refill', is_featured: true },
  { name: 'Deterjen Cair 1L', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 28000, shopee_keyword: 'deterjen cair refill', is_featured: true },
  { name: 'Pewangi & Pelembut Pakaian', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 22000, shopee_keyword: 'pewangi pakaian refill', is_featured: true },
  { name: 'Pembersih Lantai 800ml', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 18000, shopee_keyword: 'pembersih lantai refill', is_featured: true },
  { name: 'Tisu Wajah Pack 4 pcs', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 38000, shopee_keyword: 'tisu wajah multipack', is_featured: true },
  { name: 'Plastik Sampah Roll', category: 'rumah', subGroup: 'Habis Pakai', default_unit: 'pack', estimated_price: 15000, shopee_keyword: 'plastik sampah roll', is_featured: false },

  // ===================== RUMAH: ALAT & ELEKTRONIK =====================
  { name: 'AC Inverter 1/2 PK', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 3400000, shopee_keyword: 'ac inverter setengah pk', is_featured: false },
  { name: 'Kipas Angin Stand Fan', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 290000, shopee_keyword: 'kipas angin berdiri stand fan', is_featured: false },
  { name: 'Vacuum Cleaner Cordless', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 650000, shopee_keyword: 'vacuum cleaner cordless portable', is_featured: false },
  { name: 'Setrika Uap / Kering', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 240000, shopee_keyword: 'setrika philips anti lengket', is_featured: false },
  { name: 'Stopkontak Surge Protector', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 85000, shopee_keyword: 'stop kontak surge protector', is_featured: false },
  { name: 'Dispenser Galon Bawah', category: 'rumah', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 1450000, shopee_keyword: 'dispenser galon bawah low watt', is_featured: false },

  // ===================== ANAK: KEBUTUHAN, MAINAN & BUKU =====================
  { name: 'Popok Celana Anak (1 Pack)', category: 'anak', subGroup: 'Rutin', default_unit: 'pack', estimated_price: 85000, shopee_keyword: 'popok celana anak', is_featured: true },
  { name: 'Tisu Basah Non-Alkohol', category: 'anak', subGroup: 'Rutin', default_unit: 'pack', estimated_price: 18000, shopee_keyword: 'tisu basah bayi non alkohol', is_featured: true },
  { name: 'Buku Cerita Edukasi Anak', category: 'anak', subGroup: 'Buku', default_unit: 'pcs', estimated_price: 45000, shopee_keyword: 'buku cerita anak edukasi bergambar', is_featured: false },
  { name: 'Buku Mewarnai & Krayon Washable', category: 'anak', subGroup: 'Buku', default_unit: 'pack', estimated_price: 38000, shopee_keyword: 'krayon washable buku mewarnai anak', is_featured: false },
  { name: 'Mainan Balok Susun / Lego Edukasi', category: 'anak', subGroup: 'Mainan', default_unit: 'pack', estimated_price: 95000, shopee_keyword: 'mainan balok susun edukasi anak', is_featured: false },
  { name: 'Sepeda Anak / Balance Bike', category: 'anak', subGroup: 'Mainan', default_unit: 'pcs', estimated_price: 380000, shopee_keyword: 'balance bike sepeda anak', is_featured: false },

  // ===================== KESEHATAN: VITAMIN, OBAT & P3K =====================
  { name: 'Kotak P3K Lengkap Darurat', category: 'kesehatan', subGroup: 'P3K', default_unit: 'pack', estimated_price: 75000, shopee_keyword: 'kotak p3k lengkap rumah', is_featured: false },
  { name: 'Termometer Digital Infrared', category: 'kesehatan', subGroup: 'Alat', default_unit: 'pcs', estimated_price: 95000, shopee_keyword: 'termometer digital bayi infrared', is_featured: false },
  { name: 'Bundling Obat Darurat (Plester, Antiseptik, Kasa)', category: 'kesehatan', subGroup: 'P3K', default_unit: 'pack', estimated_price: 55000, shopee_keyword: 'plester kasa antiseptik p3k', is_featured: false },
  { name: 'Vitamin D3 + C Dewasa', category: 'kesehatan', subGroup: 'Vitamin', default_unit: 'botol', estimated_price: 85000, shopee_keyword: 'vitamin d3 c dewasa', is_featured: true },
  { name: 'Multivitamin Anak Sirup', category: 'kesehatan', subGroup: 'Vitamin', default_unit: 'botol', estimated_price: 48000, shopee_keyword: 'multivitamin anak nafsu makan', is_featured: true },
  { name: 'Minyak Telon / Kayu Putih 150ml', category: 'kesehatan', subGroup: 'Rutin', default_unit: 'botol', estimated_price: 38000, shopee_keyword: 'minyak telon 150ml', is_featured: true },
  { name: 'Masker Medis Box 50 pcs', category: 'kesehatan', subGroup: 'Rutin', default_unit: 'dus', estimated_price: 25000, shopee_keyword: 'masker medis 3ply box', is_featured: false },

  // ===================== TAGIHAN & UTILITAS =====================
  { name: 'Token Listrik PLN', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 200000, shopee_keyword: 'token listrik pln', is_featured: true },
  { name: 'Tagihan Air PDAM', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 100000, shopee_keyword: 'tagihan pdam', is_featured: true },
  { name: 'Internet Rumah / WiFi', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 300000, shopee_keyword: 'router wifi dual band', is_featured: true },
  { name: 'Iuran BPJS Kesehatan', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 150000, shopee_keyword: 'bpjs kesehatan', is_featured: true },
  { name: 'Pulsa / Paket Data Keluarga', category: 'tagihan', subGroup: 'Rutin', default_unit: 'pcs', estimated_price: 100000, shopee_keyword: 'paket data internet', is_featured: true },

  // ===================== KENDARAAN: MOTOR / SEPEDA LISTRIK & AKSESORIS =====================
  { name: 'Sepeda Listrik Dewasa / Keluarga', category: 'kendaraan', subGroup: 'Unit', default_unit: 'pcs', estimated_price: 3800000, shopee_keyword: 'sepeda listrik dewasa uwinfly exotic', is_featured: false },
  { name: 'Boncengan Anak Depan / Belakang Motor', category: 'kendaraan', subGroup: 'Aksesoris', default_unit: 'pcs', estimated_price: 165000, shopee_keyword: 'kursi boncengan anak motor matic', is_featured: false },
  { name: 'Keranjang Depan Sepeda Listrik', category: 'kendaraan', subGroup: 'Aksesoris', default_unit: 'pcs', estimated_price: 65000, shopee_keyword: 'keranjang sepeda listrik besi', is_featured: false },
  { name: 'Jas Hujan Setelan Dewasa Tebal', category: 'kendaraan', subGroup: 'Aksesoris', default_unit: 'pcs', estimated_price: 120000, shopee_keyword: 'jas hujan setelan tebal anti rembes', is_featured: false },
  { name: 'Helm Anak SNI', category: 'kendaraan', subGroup: 'Aksesoris', default_unit: 'pcs', estimated_price: 95000, shopee_keyword: 'helm anak sni', is_featured: false },
  { name: 'Gembok Cakram / Kunci Anti Maling', category: 'kendaraan', subGroup: 'Aksesoris', default_unit: 'pcs', estimated_price: 55000, shopee_keyword: 'gembok cakram motor anti maling', is_featured: false },
  { name: 'Oli Mesin Motor Matic 800ml', category: 'kendaraan', subGroup: 'Perawatan', default_unit: 'botol', estimated_price: 55000, shopee_keyword: 'oli mesin motor matic 800ml', is_featured: true },
  { name: 'Pompa Ban Portable Elektrik', category: 'kendaraan', subGroup: 'Perawatan', default_unit: 'pcs', estimated_price: 185000, shopee_keyword: 'pompa ban portable elektrik', is_featured: false },
];