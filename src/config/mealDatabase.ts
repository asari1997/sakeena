export type MealSlot = 'Sarapan' | 'Makan Siang' | 'Makan Malam';

export type TastePreference =
  | 'ramah_anak'
  | 'ekonomis'
  | 'cepat_masak'
  | 'tinggi_protein'
  | 'tidak_pedas'
  | 'sayur_sehat';

export interface RecipeIngredient {
  name: string;
  qtyPerPerson: number; // Takaran per 1 orang anggota keluarga
  unit: string;
  isStaple?: boolean; // Bumbu dasar dapur
  catalogKeywords: string[]; // Kata kunci pencocokan ke localDB.catalog_items
  packSize: number; // Ukuran kemasan jual rata-rata (dalam satuan `unit`)
  fallbackPackPrice: number; // Harga acuan per kemasan jika belum ada di catalog_items
}

export interface MealRecipe {
  id: string;
  name: string;
  suitableSlots: MealSlot[];
  tags: TastePreference[];
  prepMinutes: number;
  ingredients: RecipeIngredient[];
}

export const TASTE_PREFERENCE_LABELS: Record<
  TastePreference,
  { label: string; desc: string }
> = {
  ramah_anak: { label: 'Ramah Anak', desc: 'Tekstur lembut & disukai anak-anak' },
  tidak_pedas: { label: 'Tidak Pedas', desc: 'Bebas cabai rawit' },
  ekonomis: { label: 'Hemat Anggaran', desc: 'Bahan terjangkau sehari-hari' },
  cepat_masak: { label: 'Praktis (<20 mnt)', desc: 'Cocok untuk pagi/hari sibuk' },
  tinggi_protein: { label: 'Tinggi Protein', desc: 'Ayam, ikan, telur, tahu/tempe' },
  sayur_sehat: { label: 'Banyak Sayur', desc: 'Kaya serat & kuah segar' },
};

export const MEAL_RECIPES_DB: MealRecipe[] = [
  {
    id: 'nasi-goreng-telur',
    name: 'Nasi Goreng Telur & Sayur',
    suitableSlots: ['Sarapan', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'ekonomis', 'cepat_masak'],
    prepMinutes: 15,
    ingredients: [
      {
        name: 'Telur Ayam',
        qtyPerPerson: 1,
        unit: 'butir',
        catalogKeywords: ['telur'],
        packSize: 16, // ~1 kg isi 16 butir
        fallbackPackPrice: 28000,
      },
      {
        name: 'Wortel & Buncis',
        qtyPerPerson: 40,
        unit: 'gram',
        catalogKeywords: ['wortel', 'buncis', 'sayur'],
        packSize: 500,
        fallbackPackPrice: 12000,
      },
      {
        name: 'Bawang Putih & Merah',
        qtyPerPerson: 15,
        unit: 'gram',
        isStaple: true,
        catalogKeywords: ['bawang'],
        packSize: 250,
        fallbackPackPrice: 14000,
      },
      {
        name: 'Kecap Manis',
        qtyPerPerson: 15,
        unit: 'ml',
        isStaple: true,
        catalogKeywords: ['kecap'],
        packSize: 520,
        fallbackPackPrice: 21000,
      },
    ],
  },
  {
    id: 'roti-bakar-telur-orak-arik',
    name: 'Roti Panggang & Telur Orak-Arik',
    suitableSlots: ['Sarapan'],
    tags: ['ramah_anak', 'tidak_pedas', 'cepat_masak', 'tinggi_protein'],
    prepMinutes: 10,
    ingredients: [
      {
        name: 'Roti Tawar',
        qtyPerPerson: 2,
        unit: 'lembar',
        catalogKeywords: ['roti tawar', 'roti'],
        packSize: 10,
        fallbackPackPrice: 16000,
      },
      {
        name: 'Telur Ayam',
        qtyPerPerson: 1,
        unit: 'butir',
        catalogKeywords: ['telur'],
        packSize: 16,
        fallbackPackPrice: 28000,
      },
      {
        name: 'Mentega / Margarin',
        qtyPerPerson: 15,
        unit: 'gram',
        isStaple: true,
        catalogKeywords: ['margarin', 'mentega', 'blue band'],
        packSize: 200,
        fallbackPackPrice: 11000,
      },
      {
        name: 'Susu UHT',
        qtyPerPerson: 125,
        unit: 'ml',
        catalogKeywords: ['susu uht', 'susu'],
        packSize: 1000,
        fallbackPackPrice: 19500,
      },
    ],
  },
  {
    id: 'bubur-ayam-kampung',
    name: 'Bubur Ayam Kuah Kuning',
    suitableSlots: ['Sarapan'],
    tags: ['ramah_anak', 'tidak_pedas', 'tinggi_protein'],
    prepMinutes: 25,
    ingredients: [
      {
        name: 'Daging Ayam Fillet',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['ayam fillet', 'dada ayam', 'ayam'],
        packSize: 500,
        fallbackPackPrice: 26000,
      },
      {
        name: 'Beras',
        qtyPerPerson: 60,
        unit: 'gram',
        isStaple: true,
        catalogKeywords: ['beras'],
        packSize: 5000,
        fallbackPackPrice: 74000,
      },
      {
        name: 'Daun Bawang & Seledri',
        qtyPerPerson: 10,
        unit: 'gram',
        catalogKeywords: ['daun bawang', 'seledri'],
        packSize: 100,
        fallbackPackPrice: 5000,
      },
      {
        name: 'Kerupuk Udang',
        qtyPerPerson: 15,
        unit: 'gram',
        catalogKeywords: ['kerupuk'],
        packSize: 250,
        fallbackPackPrice: 12000,
      },
    ],
  },
  {
    id: 'omelet-sayur-keju',
    name: 'Omelet Sayur & Kentang',
    suitableSlots: ['Sarapan', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'cepat_masak', 'tinggi_protein'],
    prepMinutes: 15,
    ingredients: [
      {
        name: 'Telur Ayam',
        qtyPerPerson: 1.5,
        unit: 'butir',
        catalogKeywords: ['telur'],
        packSize: 16,
        fallbackPackPrice: 28000,
      },
      {
        name: 'Kentang',
        qtyPerPerson: 75,
        unit: 'gram',
        catalogKeywords: ['kentang'],
        packSize: 500,
        fallbackPackPrice: 11000,
      },
      {
        name: 'Keju Cheddar',
        qtyPerPerson: 15,
        unit: 'gram',
        catalogKeywords: ['keju'],
        packSize: 160,
        fallbackPackPrice: 14500,
      },
    ],
  },
  {
    id: 'sop-ayam-wortel-kentang',
    name: 'Sup Ayam Kampung, Wortel & Kentang',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'sayur_sehat', 'tinggi_protein'],
    prepMinutes: 30,
    ingredients: [
      {
        name: 'Daging Ayam Potong',
        qtyPerPerson: 120,
        unit: 'gram',
        catalogKeywords: ['ayam potong', 'ayam'],
        packSize: 1000,
        fallbackPackPrice: 38000,
      },
      {
        name: 'Wortel',
        qtyPerPerson: 50,
        unit: 'gram',
        catalogKeywords: ['wortel'],
        packSize: 500,
        fallbackPackPrice: 9000,
      },
      {
        name: 'Kentang',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['kentang'],
        packSize: 500,
        fallbackPackPrice: 11000,
      },
    ],
  },
  {
    id: 'ayam-kecap-mentega',
    name: 'Ayam Goreng Mentega Kecap',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'tinggi_protein'],
    prepMinutes: 25,
    ingredients: [
      {
        name: 'Daging Ayam Potong',
        qtyPerPerson: 130,
        unit: 'gram',
        catalogKeywords: ['ayam potong', 'ayam'],
        packSize: 1000,
        fallbackPackPrice: 38000,
      },
      {
        name: 'Bawang Bombay',
        qtyPerPerson: 25,
        unit: 'gram',
        catalogKeywords: ['bawang bombay', 'bombay'],
        packSize: 250,
        fallbackPackPrice: 10000,
      },
      {
        name: 'Kecap Manis',
        qtyPerPerson: 20,
        unit: 'ml',
        isStaple: true,
        catalogKeywords: ['kecap'],
        packSize: 520,
        fallbackPackPrice: 21000,
      },
    ],
  },
  {
    id: 'sayur-bayam-jagung-tempe',
    name: 'Sayur Bening Bayam Jagung & Tempe Goreng',
    suitableSlots: ['Makan Siang'],
    tags: ['ramah_anak', 'tidak_pedas', 'ekonomis', 'sayur_sehat', 'cepat_masak'],
    prepMinutes: 20,
    ingredients: [
      {
        name: 'Bayam Segar',
        qtyPerPerson: 75,
        unit: 'gram',
        catalogKeywords: ['bayam'],
        packSize: 250,
        fallbackPackPrice: 5000,
      },
      {
        name: 'Jagung Manis',
        qtyPerPerson: 50,
        unit: 'gram',
        catalogKeywords: ['jagung'],
        packSize: 500,
        fallbackPackPrice: 8500,
      },
      {
        name: 'Tempe Papan',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['tempe'],
        packSize: 400,
        fallbackPackPrice: 7000,
      },
    ],
  },
  {
    id: 'ikan-nila-goreng-sayur-asem',
    name: 'Ikan Nila Goreng & Sayur Asem',
    suitableSlots: ['Makan Siang'],
    tags: ['tinggi_protein', 'sayur_sehat', 'ekonomis'],
    prepMinutes: 30,
    ingredients: [
      {
        name: 'Ikan Nila Segar',
        qtyPerPerson: 150,
        unit: 'gram',
        catalogKeywords: ['ikan nila', 'ikan'],
        packSize: 1000,
        fallbackPackPrice: 36000,
      },
      {
        name: 'Paket Sayur Asem',
        qtyPerPerson: 80,
        unit: 'gram',
        catalogKeywords: ['sayur asem', 'sayur'],
        packSize: 400,
        fallbackPackPrice: 8000,
      },
      {
        name: 'Tahu Putih',
        qtyPerPerson: 50,
        unit: 'gram',
        catalogKeywords: ['tahu'],
        packSize: 400,
        fallbackPackPrice: 7000,
      },
    ],
  },
  {
    id: 'capcay-kuah-bakso-ayam',
    name: 'Capcay Kuah Sayur & Bakso Ayam',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'sayur_sehat', 'cepat_masak'],
    prepMinutes: 20,
    ingredients: [
      {
        name: 'Bakso Ayam / Sapi',
        qtyPerPerson: 4,
        unit: 'butir',
        catalogKeywords: ['bakso'],
        packSize: 25,
        fallbackPackPrice: 28000,
      },
      {
        name: 'Sawi Putih & Brokoli',
        qtyPerPerson: 80,
        unit: 'gram',
        catalogKeywords: ['brokoli', 'sawi', 'capcay'],
        packSize: 500,
        fallbackPackPrice: 15000,
      },
      {
        name: 'Saus Tiram',
        qtyPerPerson: 10,
        unit: 'ml',
        isStaple: true,
        catalogKeywords: ['saus tiram'],
        packSize: 270,
        fallbackPackPrice: 14000,
      },
    ],
  },
  {
    id: 'soto-ayam-bening',
    name: 'Soto Ayam Bening & Tauge',
    suitableSlots: ['Sarapan', 'Makan Siang'],
    tags: ['tidak_pedas', 'tinggi_protein', 'sayur_sehat'],
    prepMinutes: 35,
    ingredients: [
      {
        name: 'Daging Ayam Potong',
        qtyPerPerson: 100,
        unit: 'gram',
        catalogKeywords: ['ayam potong', 'ayam'],
        packSize: 1000,
        fallbackPackPrice: 38000,
      },
      {
        name: 'Tauge & Kol',
        qtyPerPerson: 40,
        unit: 'gram',
        catalogKeywords: ['tauge', 'kol'],
        packSize: 300,
        fallbackPackPrice: 6000,
      },
      {
        name: 'Soun / Bihun',
        qtyPerPerson: 30,
        unit: 'gram',
        catalogKeywords: ['soun', 'bihun'],
        packSize: 250,
        fallbackPackPrice: 9500,
      },
    ],
  },
  {
    id: 'tumis-buncis-tahu-telur',
    name: 'Tumis Buncis Tahu & Telur Dadar',
    suitableSlots: ['Makan Malam'],
    tags: ['ekonomis', 'cepat_masak', 'tidak_pedas', 'sayur_sehat'],
    prepMinutes: 15,
    ingredients: [
      {
        name: 'Buncis Segar',
        qtyPerPerson: 70,
        unit: 'gram',
        catalogKeywords: ['buncis'],
        packSize: 500,
        fallbackPackPrice: 9500,
      },
      {
        name: 'Tahu Putih',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['tahu'],
        packSize: 400,
        fallbackPackPrice: 7000,
      },
      {
        name: 'Telur Ayam',
        qtyPerPerson: 1,
        unit: 'butir',
        catalogKeywords: ['telur'],
        packSize: 16,
        fallbackPackPrice: 28000,
      },
    ],
  },
  {
    id: 'semur-daging-tahu-kentang',
    name: 'Semur Bola Daging, Tahu & Kentang',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'tinggi_protein'],
    prepMinutes: 35,
    ingredients: [
      {
        name: 'Daging Sapi Giling',
        qtyPerPerson: 90,
        unit: 'gram',
        catalogKeywords: ['daging sapi', 'daging giling'],
        packSize: 500,
        fallbackPackPrice: 65000,
      },
      {
        name: 'Kentang',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['kentang'],
        packSize: 500,
        fallbackPackPrice: 11000,
      },
      {
        name: 'Tahu Putih',
        qtyPerPerson: 40,
        unit: 'gram',
        catalogKeywords: ['tahu'],
        packSize: 400,
        fallbackPackPrice: 7000,
      },
    ],
  },
  {
    id: 'pepes-tahu-jamur-sayur-lodeh',
    name: 'Sayur Lodeh & Tahu Tempe Bacem',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ekonomis', 'sayur_sehat', 'tidak_pedas'],
    prepMinutes: 30,
    ingredients: [
      {
        name: 'Labu Siam & Kacang Panjang',
        qtyPerPerson: 80,
        unit: 'gram',
        catalogKeywords: ['labu siam', 'kacang panjang', 'sayur lodeh'],
        packSize: 500,
        fallbackPackPrice: 9000,
      },
      {
        name: 'Santan Instan',
        qtyPerPerson: 35,
        unit: 'ml',
        catalogKeywords: ['santan', 'kara'],
        packSize: 200,
        fallbackPackPrice: 10500,
      },
      {
        name: 'Tempe Papan',
        qtyPerPerson: 60,
        unit: 'gram',
        catalogKeywords: ['tempe'],
        packSize: 400,
        fallbackPackPrice: 7000,
      },
    ],
  },
  {
    id: 'udang-saus-tiram-brokoli',
    name: 'Tumis Brokoli Udang Saus Tiram',
    suitableSlots: ['Makan Siang', 'Makan Malam'],
    tags: ['ramah_anak', 'tidak_pedas', 'tinggi_protein', 'cepat_masak'],
    prepMinutes: 20,
    ingredients: [
      {
        name: 'Udang Kupas',
        qtyPerPerson: 90,
        unit: 'gram',
        catalogKeywords: ['udang'],
        packSize: 500,
        fallbackPackPrice: 48000,
      },
      {
        name: 'Brokoli Segar',
        qtyPerPerson: 75,
        unit: 'gram',
        catalogKeywords: ['brokoli'],
        packSize: 500,
        fallbackPackPrice: 16000,
      },
      {
        name: 'Saus Tiram',
        qtyPerPerson: 12,
        unit: 'ml',
        isStaple: true,
        catalogKeywords: ['saus tiram'],
        packSize: 270,
        fallbackPackPrice: 14000,
      },
    ],
  },
];