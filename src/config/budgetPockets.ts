export interface BudgetPocketConfig {
  key: string;
  label: string;
  shortLabel: string;
  description?: string;
  color: string;
  bgLight: string;
  textColor: string;
  defaultLimit: number;
  allowInShopping: boolean; // Tampil di dropdown Belanja
  isSystemDefault?: boolean;
}

export const DEFAULT_BUDGET_POCKETS: BudgetPocketConfig[] = [
  {
    key: 'dapur',
    label: 'Pos Dapur & Makan',
    shortLabel: 'Dapur',
    description: 'Belanja bahan masakan, lauk harian, buah, dan kebutuhan dapur.',
    color: 'bg-teal-600',
    bgLight: 'bg-teal-50',
    textColor: 'text-teal-800',
    defaultLimit: 2500000,
    allowInShopping: true,
    isSystemDefault: true,
  },
  {
    key: 'anak',
    label: 'Pos Kebutuhan Anak',
    shortLabel: 'Anak',
    description: 'Susu, popok, perlengkapan sekolah, buku, dan kebutuhan buah hati.',
    color: 'bg-amber-500',
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-800',
    defaultLimit: 1500000,
    allowInShopping: true,
    isSystemDefault: true,
  },
  {
    key: 'rumah',
    label: 'Pos Kebutuhan Rumah',
    shortLabel: 'Rumah',
    description: 'Sabun, deterjen, perlengkapan kebersihan, dan perawatan rumah.',
    color: 'bg-emerald-600',
    bgLight: 'bg-emerald-50',
    textColor: 'text-emerald-800',
    defaultLimit: 1000000,
    allowInShopping: true,
    isSystemDefault: true,
  },
  {
    key: 'kesehatan',
    label: 'Pos Kesehatan',
    shortLabel: 'Kesehatan',
    description: 'Vitamin keluarga, obat-obatan ringan, dan pemeriksaan kesehatan.',
    color: 'bg-rose-500',
    bgLight: 'bg-rose-50',
    textColor: 'text-rose-800',
    defaultLimit: 500000,
    allowInShopping: true,
    isSystemDefault: true,
  },
  {
    key: 'tagihan',
    label: 'Listrik, Air & Internet',
    shortLabel: 'Tagihan',
    description: 'Token listrik PLN, tagihan air PDAM, WiFi, dan pulsa.',
    color: 'bg-indigo-600',
    bgLight: 'bg-indigo-50',
    textColor: 'text-indigo-800',
    defaultLimit: 1200000,
    allowInShopping: false,
    isSystemDefault: true,
  },
  {
    key: 'kendaraan',
    label: 'Transportasi & BBM',
    shortLabel: 'Kendaraan',
    description: 'Bahan bakar kendaraan, servis rutin, parkir, dan tol.',
    color: 'bg-sky-600',
    bgLight: 'bg-sky-50',
    textColor: 'text-sky-800',
    defaultLimit: 800000,
    allowInShopping: true,
    isSystemDefault: true,
  },
  {
    key: 'sedekah',
    label: 'Sedekah, Zakat & Sosial',
    shortLabel: 'Sedekah',
    description: 'Infaq rutin, zakat, santunan, dan kebutuhan sosial keluarga.',
    color: 'bg-lime-600',
    bgLight: 'bg-lime-50',
    textColor: 'text-lime-800',
    defaultLimit: 500000,
    allowInShopping: false,
    isSystemDefault: true,
  },
  {
    key: 'tabungan',
    label: 'Tabungan & Dana Darurat',
    shortLabel: 'Tabungan',
    description: 'Alokasi tabungan masa depan dan cadangan darurat keluarga.',
    color: 'bg-stone-700',
    bgLight: 'bg-stone-100',
    textColor: 'text-stone-800',
    defaultLimit: 2000000,
    allowInShopping: false,
    isSystemDefault: true,
  },
  {
    key: 'cicilan',
    label: 'Cicilan & Hutang',
    shortLabel: 'Cicilan',
    description: 'Angsuran rumah, kendaraan, atau kewajiban tetap bulanan',
    color: 'bg-amber-600',
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-800',
    defaultLimit: 1500000,
    allowInShopping: false, // Tidak muncul di pilihan kategori daftar belanja
    isSystemDefault: false,
  },
];

// Template Opsi Pemasukan & Pengeluaran Rutin Bawaan Aplikasi (User tinggal pilih/centang)
export interface RoutinePresetItem {
  id: string;
  title: string;
  type: 'income' | 'expense';
  pocketKey: string;
  defaultAmount: number;
}

export const SYSTEM_ROUTINE_PRESETS: RoutinePresetItem[] = [
  // Opsi Pemasukan Rutin
  { id: 'inc-gaji', title: 'Gaji Bulanan Utama', type: 'income', pocketKey: 'pemasukan', defaultAmount: 7500000 },
  { id: 'inc-pasangan', title: 'Gaji / Penghasilan Pasangan', type: 'income', pocketKey: 'pemasukan', defaultAmount: 4500000 },
  { id: 'inc-tunjangan', title: 'Tunjangan / Bonus Bulanan', type: 'income', pocketKey: 'pemasukan', defaultAmount: 1500000 },
  { id: 'inc-usaha', title: 'Hasil Usaha / Sampingan', type: 'income', pocketKey: 'pemasukan', defaultAmount: 2000000 },

  // Opsi Pengeluaran Rutin
  { id: 'exp-pln', title: 'Token Listrik / Tagihan PLN', type: 'expense', pocketKey: 'tagihan', defaultAmount: 350000 },
  { id: 'exp-pdam', title: 'Tagihan Air PDAM', type: 'expense', pocketKey: 'tagihan', defaultAmount: 120000 },
  { id: 'exp-wifi', title: 'Internet WiFi Rumah', type: 'expense', pocketKey: 'tagihan', defaultAmount: 300000 },
  { id: 'exp-spp', title: 'SPP Sekolah / Les Anak', type: 'expense', pocketKey: 'anak', defaultAmount: 350000 },
  { id: 'exp-bbm', title: 'Isi BBM / Transportasi Rutin', type: 'expense', pocketKey: 'kendaraan', defaultAmount: 400000 },
  { id: 'exp-sedekah', title: 'Infaq & Sedekah Rutin', type: 'expense', pocketKey: 'sedekah', defaultAmount: 300000 },
  { id: 'exp-darurat', title: 'Setoran Tabungan & Dana Darurat', type: 'expense', pocketKey: 'tabungan', defaultAmount: 1000000 },
];

/**
 * Helper untuk mengambil daftar Pos Anggaran aktif milik keluarga tertentu
 * (Menggabungkan bawaan sistem yang tidak dinonaktifkan + pos kustom keluarga)
 */
export function getFamilyActivePockets(familyId: string): BudgetPocketConfig[] {
  if (typeof window === 'undefined' || !familyId) return DEFAULT_BUDGET_POCKETS;

  try {
    const rawCustom = localStorage.getItem(`sakeena_custom_pockets_${familyId}`);
    const rawDisabled = localStorage.getItem(`sakeena_disabled_pockets_${familyId}`);

    const customPockets: BudgetPocketConfig[] = rawCustom ? JSON.parse(rawCustom) : [];
    const disabledKeys: string[] = rawDisabled ? JSON.parse(rawDisabled) : [];

    const activeDefaults = DEFAULT_BUDGET_POCKETS.filter(
      (p) => !disabledKeys.includes(p.key)
    );

    return [...activeDefaults, ...customPockets];
  } catch {
    return DEFAULT_BUDGET_POCKETS;
  }
}