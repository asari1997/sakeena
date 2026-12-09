export type KidAgeGroup = 'toddler' | 'early_school' | 'upper_school';

export interface RoutineChoreTemplate {
  id: string;
  title: string;
  ageGroups: KidAgeGroup[];
  points: number;
  frequency: 'daily' | 'weekdays' | 'weekend';
  categoryLabel: string;
}

export interface FamilyEventPreset {
  id: string;
  title: string;
  categoryLabel: string;
  defaultOffsetDays: number; // 0 = hari ini, 1 = besok, dst.
}

export const KID_AGE_GROUP_LABELS: Record<
  KidAgeGroup,
  { label: string; desc: string }
> = {
  toddler: {
    label: 'Balita / PAUD (3–6 Thn)',
    desc: 'Kebiasaan dasar & motorik ringan',
  },
  early_school: {
    label: 'SD Awal (7–9 Thn)',
    desc: 'Kemandirian harian & disiplin belajar',
  },
  upper_school: {
    label: 'SD Atas / Remaja (10+ Thn)',
    desc: 'Tanggung jawab rumah & manajemen waktu',
  },
};

export const KID_ROUTINE_TEMPLATES: RoutineChoreTemplate[] = [
  {
    id: 'make-bed',
    title: 'Merapikan bantal & selimut setelah bangun tidur',
    ageGroups: ['toddler', 'early_school', 'upper_school'],
    points: 5,
    frequency: 'daily',
    categoryLabel: 'Kemandirian',
  },
  {
    id: 'brush-teeth-night',
    title: 'Sikat gigi & cuci kaki sebelum tidur',
    ageGroups: ['toddler', 'early_school'],
    points: 5,
    frequency: 'daily',
    categoryLabel: 'Kebersihan',
  },
  {
    id: 'tidy-toys',
    title: 'Mengembalikan mainan & buku ke rak semula',
    ageGroups: ['toddler', 'early_school'],
    points: 10,
    frequency: 'daily',
    categoryLabel: 'Kerapian',
  },
  {
    id: 'reading-quran-book',
    title: 'Membaca buku cerita / mengaji 15 menit',
    ageGroups: ['toddler', 'early_school', 'upper_school'],
    points: 15,
    frequency: 'daily',
    categoryLabel: 'Belajar & Ibadah',
  },
  {
    id: 'prep-school-bag',
    title: 'Menyiapkan buku & seragam sekolah untuk besok',
    ageGroups: ['early_school', 'upper_school'],
    points: 10,
    frequency: 'weekdays',
    categoryLabel: 'Sekolah',
  },
  {
    id: 'put-dirty-laundry',
    title: 'Menaruh pakaian kotor ke keranjang cucian',
    ageGroups: ['toddler', 'early_school', 'upper_school'],
    points: 5,
    frequency: 'daily',
    categoryLabel: 'Kerapian',
  },
  {
    id: 'water-plants-pets',
    title: 'Membantu menyiram tanaman / memberi makan peliharaan',
    ageGroups: ['early_school', 'upper_school'],
    points: 10,
    frequency: 'weekend',
    categoryLabel: 'Tanggung Jawab',
  },
  {
    id: 'help-dining-table',
    title: 'Membawa piring kotor sendiri ke dapur setelah makan',
    ageGroups: ['early_school', 'upper_school'],
    points: 10,
    frequency: 'daily',
    categoryLabel: 'Bantu Orang Tua',
  },
];

export const FAMILY_EVENT_PRESETS: FamilyEventPreset[] = [
  {
    id: 'weekend-clean',
    title: 'Kerja Bakti & Bersih-Bersih Rumah',
    categoryLabel: 'Rumah',
    defaultOffsetDays: 0,
  },
  {
    id: 'family-time',
    title: 'Quality Time Keluarga Tanpa Gadget (1 Jam)',
    categoryLabel: 'Keluarga',
    defaultOffsetDays: 0,
  },
  {
    id: 'monthly-bills',
    title: 'Cek & Bayar Tagihan Listrik, Air & Internet',
    categoryLabel: 'Keuangan',
    defaultOffsetDays: 1,
  },
  {
    id: 'health-check',
    title: 'Cek Stok Obat P3K & Vitamin Keluarga',
    categoryLabel: 'Kesehatan',
    defaultOffsetDays: 2,
  },
];