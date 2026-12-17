// src/config/idaiImmunizations.ts

export interface ImmunizationScheduleItem {
  key: string; // cocok dengan child_immunizations.vaccine_key
  name: string;
  doseLabel: string;
  recommendedAgeMonths: number;
  maxRecommendedMonths?: number;
  isMandatory: boolean; // true = Program Dasar Nasional / Rutin Utama
  benefitSummary: string;
}

export const IDAI_IMMUNIZATION_SEED: ImmunizationScheduleItem[] = [
  {
    key: 'hb0',
    name: 'Hepatitis B (HB-0)',
    doseLabel: 'Dosis Lahir',
    recommendedAgeMonths: 0,
    isMandatory: true,
    benefitSummary: 'Mencegah infeksi virus Hepatitis B sejak baru lahir (< 24 jam).',
  },
  {
    key: 'bcg',
    name: 'BCG',
    doseLabel: '1 Dosis',
    recommendedAgeMonths: 1,
    maxRecommendedMonths: 2,
    isMandatory: true,
    benefitSummary: 'Melindungi dari Tuberkulosis (TB) berat seperti TB meningitis.',
  },
  {
    key: 'polio-tetes-0',
    name: 'Polio Tetes (OPV-0)',
    doseLabel: 'Dosis 0',
    recommendedAgeMonths: 0,
    maxRecommendedMonths: 1,
    isMandatory: true,
    benefitSummary: 'Perlindungan awal terhadap virus polio.',
  },
  {
    key: 'dpt-hb-hib-1',
    name: 'DPT-HB-Hib 1',
    doseLabel: 'Dosis 1',
    recommendedAgeMonths: 2,
    isMandatory: true,
    benefitSummary: 'Mencegah Difteri, Pertusis, Tetanus, Hepatitis B, dan Hib.',
  },
  {
    key: 'pcv-1',
    name: 'PCV 1 (Pneumokokus)',
    doseLabel: 'Dosis 1',
    recommendedAgeMonths: 2,
    isMandatory: true,
    benefitSummary: 'Mencegah pneumonia (radang paru) dan radang selaput otak.',
  },
  {
    key: 'rotavirus-1',
    name: 'Rotavirus 1',
    doseLabel: 'Dosis 1',
    recommendedAgeMonths: 2,
    isMandatory: true,
    benefitSummary: 'Mencegah diare berat akibat infeksi rotavirus.',
  },
  {
    key: 'dpt-hb-hib-2',
    name: 'DPT-HB-Hib 2',
    doseLabel: 'Dosis 2',
    recommendedAgeMonths: 3,
    isMandatory: true,
    benefitSummary: 'Dosis lanjutan untuk memperkuat kekebalan DPT-HB-Hib.',
  },
  {
    key: 'polio-tetes-2',
    name: 'Polio Tetes (OPV-2)',
    doseLabel: 'Dosis 2',
    recommendedAgeMonths: 3,
    isMandatory: true,
    benefitSummary: 'Dosis lanjutan perlindungan polio.',
  },
  {
    key: 'dpt-hb-hib-3',
    name: 'DPT-HB-Hib 3 & IPV',
    doseLabel: 'Dosis 3',
    recommendedAgeMonths: 4,
    isMandatory: true,
    benefitSummary: 'Melengkapi imunisasi dasar DPT-HB-Hib dan polio suntik.',
  },
  {
    key: 'pcv-2',
    name: 'PCV 2 (Pneumokokus)',
    doseLabel: 'Dosis 2',
    recommendedAgeMonths: 4,
    isMandatory: true,
    benefitSummary: 'Dosis kedua perlindungan pneumonia.',
  },
  {
    key: 'mr-1',
    name: 'Campak & Rubela (MR 1)',
    doseLabel: 'Dosis 1',
    recommendedAgeMonths: 9,
    isMandatory: true,
    benefitSummary: 'Mencegah penyakit campak dan rubela pada bayi.',
  },
  {
    key: 'pcv-3',
    name: 'PCV 3 (Booster)',
    doseLabel: 'Booster',
    recommendedAgeMonths: 12,
    isMandatory: true,
    benefitSummary: 'Memperpanjang daya tahan terhadap infeksi pneumokokus.',
  },
  {
    key: 'varicella-1',
    name: 'Varicella (Cacar Air)',
    doseLabel: 'Dosis 1',
    recommendedAgeMonths: 12,
    maxRecommendedMonths: 18,
    isMandatory: false,
    benefitSummary: 'Mencegah cacar air berat beserta komplikasinya.',
  },
  {
    key: 'dpt-booster-1',
    name: 'DPT-HB-Hib Booster',
    doseLabel: 'Booster 1',
    recommendedAgeMonths: 18,
    isMandatory: true,
    benefitSummary: 'Penguat kekebalan di usia batita.',
  },
  {
    key: 'mr-2',
    name: 'Campak & Rubela (MR 2)',
    doseLabel: 'Dosis 2',
    recommendedAgeMonths: 18,
    isMandatory: true,
    benefitSummary: 'Booster untuk memastikan perlindungan jangka panjang MR.',
  },
];