export type MakhrajOrganZone =
  | 'halq_pangkal'
  | 'halq_tengah'
  | 'halq_ujung'
  | 'lisan_pangkal'
  | 'lisan_tengah'
  | 'lisan_sisi'
  | 'lisan_ujung_gusi'
  | 'lisan_ujung_gigi'
  | 'lisan_desis'
  | 'syafatain';

export interface HijaiyahLetterItem {
  id: string;
  order: number;
  letter: string;
  name: string;
  fathah: { arabic: string; latin: string };
  kasrah: { arabic: string; latin: string };
  dhammah: { arabic: string; latin: string };
  makhrajSummary: string;
  organZone: MakhrajOrganZone;
  audioBaseUrl?: string; // Opsional: /audio/hijaiyah/01-alif.mp3
}

export interface IqraRowItem {
  id: string;
  arabicSegments: string[];
  latinGuide: string;
  tip: string;
  audioFile?: string;
}

export interface IqraJilid {
  jilid: number;
  title: string;
  subtitle: string;
  focusSkill: string;
  rows: IqraRowItem[];
}

export interface MakhrajItem {
  id: string;
  organZone: MakhrajOrganZone;
  arabic: string;
  name: string;
  articulationPoint: string;
  pronunciationTip: string;
  examples: string[];
  audioFile?: string;
}

export interface SurahAyah {
  number: number;
  arabic: string;
  transliteration: string;
  translation: string;
  audioUrl?: string;
}

export interface JuzAmmaSurah {
  number: number;
  name: string;
  arabicName: string;
  meaning: string;
  ayahCount: number;
  ayahs: SurahAyah[];
}

export const HIJAIYAH_LETTERS: HijaiyahLetterItem[] = [
  {
    id: 'hj-01',
    order: 1,
    letter: 'ا',
    name: 'Alif',
    fathah: { arabic: 'اَ', latin: 'A' },
    kasrah: { arabic: 'اِ', latin: 'I' },
    dhammah: { arabic: 'اُ', latin: 'U' },
    makhrajSummary: 'Rongga mulut & tenggorokan (Al-Jauf / Pangkal Tenggorokan)',
    organZone: 'halq_pangkal',
  },
  {
    id: 'hj-02',
    order: 2,
    letter: 'ب',
    name: 'Ba',
    fathah: { arabic: 'بَ', latin: 'Ba' },
    kasrah: { arabic: 'بِ', latin: 'Bi' },
    dhammah: { arabic: 'بُ', latin: 'Bu' },
    makhrajSummary: 'Merapatkan kedua bibir bagian dalam (Asy-Syafatain)',
    organZone: 'syafatain',
  },
  {
    id: 'hj-03',
    order: 3,
    letter: 'ت',
    name: 'Ta',
    fathah: { arabic: 'تَ', latin: 'Ta' },
    kasrah: { arabic: 'تِ', latin: 'Ti' },
    dhammah: { arabic: 'تُ', latin: 'Tu' },
    makhrajSummary: 'Ujung lidah menyentuh pangkal gigi seri atas',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-04',
    order: 4,
    letter: 'ث',
    name: 'Tsa',
    fathah: { arabic: 'ثَ', latin: 'Tsa' },
    kasrah: { arabic: 'ثِ', latin: 'Tsi' },
    dhammah: { arabic: 'ثُ', latin: 'Tsu' },
    makhrajSummary: 'Ujung lidah sedikit keluar menyentuh ujung gigi seri atas',
    organZone: 'lisan_ujung_gigi',
  },
  {
    id: 'hj-05',
    order: 5,
    letter: 'ج',
    name: 'Jim',
    fathah: { arabic: 'جَ', latin: 'Ja' },
    kasrah: { arabic: 'جِ', latin: 'Ji' },
    dhammah: { arabic: 'جُ', latin: 'Ju' },
    makhrajSummary: 'Tengah lidah menempel ke langit-langit tengah (Wasathul Lisan)',
    organZone: 'lisan_tengah',
  },
  {
    id: 'hj-06',
    order: 6,
    letter: 'ح',
    name: 'Ha',
    fathah: { arabic: 'حَ', latin: 'Ha' },
    kasrah: { arabic: 'حِ', latin: 'Hi' },
    dhammah: { arabic: 'حُ', latin: 'Hu' },
    makhrajSummary: 'Tengah tenggorokan, suara bersih tanpa serak (Wasathul Halqi)',
    organZone: 'halq_tengah',
  },
  {
    id: 'hj-07',
    order: 7,
    letter: 'خ',
    name: 'Kho',
    fathah: { arabic: 'خَ', latin: 'Kho' },
    kasrah: { arabic: 'خِ', latin: 'Khi' },
    dhammah: { arabic: 'خُ', latin: 'Khu' },
    makhrajSummary: 'Ujung tenggorokan dekat pangkal lidah, berdesis lembut',
    organZone: 'halq_ujung',
  },
  {
    id: 'hj-08',
    order: 8,
    letter: 'د',
    name: 'Dal',
    fathah: { arabic: 'دَ', latin: 'Da' },
    kasrah: { arabic: 'دِ', latin: 'Di' },
    dhammah: { arabic: 'دُ', latin: 'Du' },
    makhrajSummary: 'Ujung lidah menekan pangkal gigi seri atas',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-09',
    order: 9,
    letter: 'ذ',
    name: 'Dzal',
    fathah: { arabic: 'ذَ', latin: 'Dza' },
    kasrah: { arabic: 'ذِ', latin: 'Dzi' },
    dhammah: { arabic: 'ذُ', latin: 'Dzu' },
    makhrajSummary: 'Ujung lidah menyentuh ujung gigi seri atas dengan lembut',
    organZone: 'lisan_ujung_gigi',
  },
  {
    id: 'hj-10',
    order: 10,
    letter: 'ر',
    name: 'Ro',
    fathah: { arabic: 'رَ', latin: 'Ro' },
    kasrah: { arabic: 'رِ', latin: 'Ri' },
    dhammah: { arabic: 'رُ', latin: 'Ru' },
    makhrajSummary: 'Ujung lidah menyentuh gusi atas dengan getaran ringan satu kali',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-11',
    order: 11,
    letter: 'ز',
    name: 'Zay',
    fathah: { arabic: 'زَ', latin: 'Za' },
    kasrah: { arabic: 'زِ', latin: 'Zi' },
    dhammah: { arabic: 'زُ', latin: 'Zu' },
    makhrajSummary: 'Ujung lidah di belakang gigi seri bawah, berdesis tajam',
    organZone: 'lisan_desis',
  },
  {
    id: 'hj-12',
    order: 12,
    letter: 'س',
    name: 'Sin',
    fathah: { arabic: 'سَ', latin: 'Sa' },
    kasrah: { arabic: 'سِ', latin: 'Si' },
    dhammah: { arabic: 'سُ', latin: 'Su' },
    makhrajSummary: 'Ujung lidah dekat gigi seri bawah dengan desis tipis',
    organZone: 'lisan_desis',
  },
  {
    id: 'hj-13',
    order: 13,
    letter: 'ش',
    name: 'Syin',
    fathah: { arabic: 'شَ', latin: 'Sya' },
    kasrah: { arabic: 'شِ', latin: 'Syi' },
    dhammah: { arabic: 'شُ', latin: 'Syu' },
    makhrajSummary: 'Tengah lidah diangkat mendekati langit-langit tengah (menyebar)',
    organZone: 'lisan_tengah',
  },
  {
    id: 'hj-14',
    order: 14,
    letter: 'ص',
    name: 'Shod',
    fathah: { arabic: 'صَ', latin: 'Sho' },
    kasrah: { arabic: 'صِ', latin: 'Shi' },
    dhammah: { arabic: 'صُ', latin: 'Shu' },
    makhrajSummary: 'Ujung lidah dekat gigi seri bawah disertai pangkal lidah terangkat (tebal)',
    organZone: 'lisan_desis',
  },
  {
    id: 'hj-15',
    order: 15,
    letter: 'ض',
    name: 'Dhod',
    fathah: { arabic: 'ضَ', latin: 'Dho' },
    kasrah: { arabic: 'ضِ', latin: 'Dhi' },
    dhammah: { arabic: 'ضُ', latin: 'Dhu' },
    makhrajSummary: 'Sisi lidah menekan gigi geraham atas bagian dalam',
    organZone: 'lisan_sisi',
  },
  {
    id: 'hj-16',
    order: 16,
    letter: 'ط',
    name: 'Tho',
    fathah: { arabic: 'طَ', latin: 'Tho' },
    kasrah: { arabic: 'طِ', latin: 'Thi' },
    dhammah: { arabic: 'طُ', latin: 'Thu' },
    makhrajSummary: 'Ujung lidah menekan pangkal gigi seri atas dengan bunyi tebal',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-17',
    order: 17,
    letter: 'ظ',
    name: 'Zho',
    fathah: { arabic: 'ظَ', latin: 'Zho' },
    kasrah: { arabic: 'ظِ', latin: 'Zhi' },
    dhammah: { arabic: 'ظُ', latin: 'Zhu' },
    makhrajSummary: 'Ujung lidah menyentuh ujung gigi seri atas dengan pangkal lidah naik',
    organZone: 'lisan_ujung_gigi',
  },
  {
    id: 'hj-18',
    order: 18,
    letter: 'ع',
    name: '‘Ain',
    fathah: { arabic: 'عَ', latin: '‘A' },
    kasrah: { arabic: 'عِ', latin: '‘I' },
    dhammah: { arabic: 'عُ', latin: '‘U' },
    makhrajSummary: 'Tengah tenggorokan ditekan lembut (Wasathul Halqi)',
    organZone: 'halq_tengah',
  },
  {
    id: 'hj-19',
    order: 19,
    letter: 'غ',
    name: 'Ghoin',
    fathah: { arabic: 'غَ', latin: 'Gho' },
    kasrah: { arabic: 'غِ', latin: 'Ghi' },
    dhammah: { arabic: 'غُ', latin: 'Ghu' },
    makhrajSummary: 'Ujung tenggorokan bagian atas dengan getaran halus',
    organZone: 'halq_ujung',
  },
  {
    id: 'hj-20',
    order: 20,
    letter: 'ف',
    name: 'Fa',
    fathah: { arabic: 'فَ', latin: 'Fa' },
    kasrah: { arabic: 'فِ', latin: 'Fi' },
    dhammah: { arabic: 'فُ', latin: 'Fu' },
    makhrajSummary: 'Ujung gigi seri atas menyentuh bibir bawah bagian dalam',
    organZone: 'syafatain',
  },
  {
    id: 'hj-21',
    order: 21,
    letter: 'ق',
    name: 'Qof',
    fathah: { arabic: 'قَ', latin: 'Qo' },
    kasrah: { arabic: 'قِ', latin: 'Qi' },
    dhammah: { arabic: 'قُ', latin: 'Qu' },
    makhrajSummary: 'Pangkal lidah menempel ke langit-langit lunak bagian belakang',
    organZone: 'lisan_pangkal',
  },
  {
    id: 'hj-22',
    order: 22,
    letter: 'ك',
    name: 'Kaf',
    fathah: { arabic: 'كَ', latin: 'Ka' },
    kasrah: { arabic: 'كِ', latin: 'Ki' },
    dhammah: { arabic: 'كُ', latin: 'Ku' },
    makhrajSummary: 'Pangkal lidah menempel ke langit-langit keras (sedikit di depan Qof)',
    organZone: 'lisan_pangkal',
  },
  {
    id: 'hj-23',
    order: 23,
    letter: 'ل',
    name: 'Lam',
    fathah: { arabic: 'لَ', latin: 'La' },
    kasrah: { arabic: 'لِ', latin: 'Li' },
    dhammah: { arabic: 'لُ', latin: 'Lu' },
    makhrajSummary: 'Ujung tepi lidah menyentuh gusi gigi seri atas',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-24',
    order: 24,
    letter: 'م',
    name: 'Mim',
    fathah: { arabic: 'مَ', latin: 'Ma' },
    kasrah: { arabic: 'مِ', latin: 'Mi' },
    dhammah: { arabic: 'مُ', latin: 'Mu' },
    makhrajSummary: 'Merapatkan kedua bibir bagian luar disertai dengung ringan',
    organZone: 'syafatain',
  },
  {
    id: 'hj-25',
    order: 25,
    letter: 'ن',
    name: 'Nun',
    fathah: { arabic: 'نَ', latin: 'Na' },
    kasrah: { arabic: 'نِ', latin: 'Ni' },
    dhammah: { arabic: 'نُ', latin: 'Nu' },
    makhrajSummary: 'Ujung lidah menyentuh gusi atas sedikit di bawah makhraj Lam',
    organZone: 'lisan_ujung_gusi',
  },
  {
    id: 'hj-26',
    order: 26,
    letter: 'و',
    name: 'Waw',
    fathah: { arabic: 'وَ', latin: 'Wa' },
    kasrah: { arabic: 'وِ', latin: 'Wi' },
    dhammah: { arabic: 'وُ', latin: 'Wu' },
    makhrajSummary: 'Memonyongkan kedua bibir membentuk lingkaran tanpa menutup rapat',
    organZone: 'syafatain',
  },
  {
    id: 'hj-27',
    order: 27,
    letter: 'هـ',
    name: 'Ha Besar',
    fathah: { arabic: 'هَ', latin: 'Ha' },
    kasrah: { arabic: 'هِ', latin: 'Hi' },
    dhammah: { arabic: 'هُ', latin: 'Hu' },
    makhrajSummary: 'Pangkal tenggorokan bagian terdalam (Aqshal Halqi)',
    organZone: 'halq_pangkal',
  },
  {
    id: 'hj-28',
    order: 28,
    letter: 'ء',
    name: 'Hamzah',
    fathah: { arabic: 'أَ', latin: 'A' },
    kasrah: { arabic: 'إِ', latin: 'I' },
    dhammah: { arabic: 'أُ', latin: 'U' },
    makhrajSummary: 'Pangkal tenggorokan (pita suara menutup lalu terbuka tegas)',
    organZone: 'halq_pangkal',
  },
  {
    id: 'hj-29',
    order: 29,
    letter: 'ي',
    name: 'Ya',
    fathah: { arabic: 'يَ', latin: 'Ya' },
    kasrah: { arabic: 'يِ', latin: 'Yi' },
    dhammah: { arabic: 'يُ', latin: 'Yu' },
    makhrajSummary: 'Tengah lidah diangkat ke arah langit-langit tengah',
    organZone: 'lisan_tengah',
  },
];

// ... IQRA_CURRICULUM tetap sama persis seperti file Anda ...

export const MAKHRAJ_GUIDE: MakhrajItem[] = [
  {
    id: 'mk-alif-ha-hamzah',
    organZone: 'halq_pangkal',
    arabic: 'ء / هـ',
    name: 'Hamzah & Ha Besar',
    articulationPoint: 'Pangkal Tenggorokan (Aqshal Halqi)',
    pronunciationTip: 'Keluar dari bagian terdalam tenggorokan, terasa getaran di pangkal leher.',
    examples: ['اَ', 'اِ', 'اُ', 'هَ', 'هِ', 'هُ'],
  },
  {
    id: 'mk-ain-ha',
    organZone: 'halq_tengah',
    arabic: 'ع / ح',
    name: '‘Ain & Ha Kecil',
    articulationPoint: 'Tengah Tenggorokan (Wasathul Halqi)',
    pronunciationTip: 'Ha bersih seperti mengembuskan napas lega; ‘Ain ditekan lembut di tengah tenggorokan.',
    examples: ['عَ', 'عِ', 'عُ', 'حَ', 'حِ', 'حُ'],
  },
  {
    id: 'mk-ghoin-kho',
    organZone: 'halq_ujung',
    arabic: 'غ / خ',
    name: 'Ghoin & Kho',
    articulationPoint: 'Ujung Tenggorokan (Adnal Halqi)',
    pronunciationTip: 'Keluar dari tenggorokan atas dekat pangkal lidah, bersuara tebal dan berdesis lembut.',
    examples: ['غَ', 'غِ', 'غُ', 'خَ', 'خِ', 'خُ'],
  },
  {
    id: 'mk-qof-kaf',
    organZone: 'lisan_pangkal',
    arabic: 'ق / ك',
    name: 'Qof & Kaf',
    articulationPoint: 'Pangkal Lidah & Langit-Langit',
    pronunciationTip: 'Qof ditempelkan ke langit-langit lunak (tebal); Kaf sedikit lebih maju ke langit-langit keras.',
    examples: ['قَ', 'قِ', 'قُ', 'كَ', 'كِ', 'كُ'],
  },
  {
    id: 'mk-jim-syin-ya',
    organZone: 'lisan_tengah',
    arabic: 'ج / ش / ي',
    name: 'Jim, Syin & Ya',
    articulationPoint: 'Tengah Lidah (Wasathul Lisan)',
    pronunciationTip: 'Tengah lidah diangkat menyentuh/mendekati langit-langit bagian tengah.',
    examples: ['جَ', 'شَ', 'يَ'],
  },
  {
    id: 'mk-dhod',
    organZone: 'lisan_sisi',
    arabic: 'ض',
    name: 'Dhod',
    articulationPoint: 'Sisi Lidah & Gigi Geraham Atas',
    pronunciationTip: 'Sisi kiri atau kanan lidah menekan dinding dalam gigi geraham atas dengan tebal.',
    examples: ['ضَ', 'ضِ', 'ضُ', 'اَضْ'],
  },
  {
    id: 'mk-lam-nun-ro',
    organZone: 'lisan_ujung_gusi',
    arabic: 'ل / ن / ر',
    name: 'Lam, Nun & Ro',
    articulationPoint: 'Ujung Lidah & Gusi Atas',
    pronunciationTip: 'Ujung lidah menyentuh gusi gigi seri atas; Ro disertai getaran ringan satu kali.',
    examples: ['لَ', 'نَ', 'رَ'],
  },
  {
    id: 'mk-tho-dal-ta',
    organZone: 'lisan_ujung_gusi',
    arabic: 'ط / د / ت',
    name: 'Tho, Dal & Ta',
    articulationPoint: 'Ujung Lidah & Pangkal Gigi Seri Atas',
    pronunciationTip: 'Tho dibaca tebal dengan pangkal lidah terangkat; Ta disertai sedikit hembusan napas.',
    examples: ['طَ', 'دَ', 'تَ'],
  },
  {
    id: 'mk-zho-dzal-tsa',
    organZone: 'lisan_ujung_gigi',
    arabic: 'ظ / ذ / ث',
    name: 'Zho, Dzal & Tsa',
    articulationPoint: 'Ujung Lidah & Ujung Gigi Seri Atas',
    pronunciationTip: 'Keluarkan sedikit ujung lidah agar menyentuh ujung gigi seri atas.',
    examples: ['ظَ', 'ذَ', 'ثَ'],
  },
  {
    id: 'mk-shod-zay-sin',
    organZone: 'lisan_desis',
    arabic: 'ص / ز / س',
    name: 'Shod, Zay & Sin',
    articulationPoint: 'Ujung Lidah & Gigi Seri Bawah (Shafir)',
    pronunciationTip: 'Suara berdesis melewati celah gigi seri atas dan bawah; Shod dibaca tebal.',
    examples: ['صَ', 'زَ', 'سَ'],
  },
  {
    id: 'mk-fa-waw-ba-mim',
    organZone: 'syafatain',
    arabic: 'ف / و / ب / م',
    name: 'Fa, Waw, Ba & Mim',
    articulationPoint: 'Dua Bibir (Asy-Syafatain)',
    pronunciationTip: 'Fa: gigi seri atas menyentuh bibir bawah bagian dalam. Ba & Mim: merapatkan dua bibir.',
    examples: ['فَ', 'وَ', 'بَ', 'مَ'],
  },
];

// ... JUZ_AMMA_SURAHS tetap sama persis seperti file Anda ...
export const IQRA_CURRICULUM: IqraJilid[] = [
  {
    jilid: 1,
    title: 'Iqra 1',
    subtitle: 'Pengenalan Huruf Tunggal Berharakat Fathah',
    focusSkill: 'Bacaan pendek tegas, tidak dipanjangkan (1 harakat)',
    rows: [
      {
        id: 'iq1-1',
        arabicSegments: ['اَ', 'بَ', 'اَ بَ', 'بَ اَ بَ'],
        latinGuide: 'a • ba • a ba • ba a ba',
        tip: 'Ucapkan pendek dan putus-putus, jangan menyeret suara.',
      },
      {
        id: 'iq1-2',
        arabicSegments: ['تَ', 'ثَ', 'بَ تَ ثَ', 'ثَ تَ بَ'],
        latinGuide: 'ta • tsa • ba ta tsa • tsa ta ba',
        tip: 'Tsa (ثَ) diucapkan dengan ujung lidah menyentuh ujung gigi seri atas.',
      },
      {
        id: 'iq1-3',
        arabicSegments: ['جَ', 'حَ', 'خَ', 'جَ حَ خَ'],
        latinGuide: 'ja • ha • kho • ja ha kho',
        tip: 'Bedakan Ha bersih dari tengah tenggorokan (حَ) dan Kho berdesis halus (خَ).',
      },
      {
        id: 'iq1-4',
        arabicSegments: ['دَ', 'ذَ', 'رَ', 'زَ'],
        latinGuide: 'da • dza • ro • za',
        tip: 'Ro dibaca tebal; Zay berdesis tajam seperti lebah.',
      },
      {
        id: 'iq1-5',
        arabicSegments: ['سَ', 'شَ', 'صَ', 'ضَ'],
        latinGuide: 'sa • sya • sho • dho',
        tip: 'Shod dan Dhod diucapkan dengan pangkal lidah terangkat (tebal).',
      },
    ],
  },
  {
    jilid: 2,
    title: 'Iqra 2',
    subtitle: 'Huruf Sambung & Bacaan Panjang (Mad Thabi’i)',
    focusSkill: 'Membedakan huruf pendek (1 ketuk) dan panjang Alif (2 ketuk)',
    rows: [
      {
        id: 'iq2-1',
        arabicSegments: ['بَتَ', 'ثَبَ', 'نَبَتَ', 'تَبَثَ'],
        latinGuide: 'bata • tsaba • nabata • tabatsa',
        tip: 'Perhatikan jumlah titik di atas atau di bawah badan huruf sambung.',
      },
      {
        id: 'iq2-2',
        arabicSegments: ['جَحَا', 'خَبَا', 'سَمَا', 'قَالَا'],
        latinGuide: 'jahaa • khobaa • samaa • qoolaa',
        tip: 'Huruf yang diikuti Alif mati diayun sepanjang 2 ketukan.',
      },
      {
        id: 'iq2-3',
        arabicSegments: ['كَتَبَ', 'فَتَحَ', 'جَعَلَ', 'ذَهَبَ'],
        latinGuide: 'kataba • fataha • ja’ala • dzahaba',
        tip: 'Semua huruf pendek 1 ketuk, jaga ritme ketukan tetap rata.',
      },
      {
        id: 'iq2-4',
        arabicSegments: ['مَالِكِ', 'صَابِرَ', 'خَالِدَ', 'عَابِدَ'],
        latinGuide: 'maaliki • shoobiro • khoolida • ‘aabida',
        tip: 'Huruf pertama panjang 2 ketuk, dua huruf berikutnya pendek.',
      },
    ],
  },
  {
    jilid: 3,
    title: 'Iqra 3',
    subtitle: 'Harakat Kasrah (ـِ), Dhammah (ـُ), dan Ya / Waw Sukun',
    focusSkill: 'Kejelasan vokal i dan u serta ayunan panjang 2 harakat',
    rows: [
      {
        id: 'iq3-1',
        arabicSegments: ['بِ', 'بُ', 'بَ بِ بُ', 'تِ تُ تَ'],
        latinGuide: 'bi • bu • ba bi bu • ti tu ta',
        tip: 'Saat Dhammah (u), monyongkan kedua bibir dengan sempurna.',
      },
      {
        id: 'iq3-2',
        arabicSegments: ['عَلِمَ', 'شَهِدَ', 'حَمِدَ', 'سَمِعَ'],
        latinGuide: '‘alima • syahida • hamida • sami’a',
        tip: 'Huruf tengah berharakat Kasrah dibaca jelas tanpa dipanjangkan.',
      },
      {
        id: 'iq3-3',
        arabicSegments: ['كُتِبَ', 'رُزِقَ', 'خُلِقَ', 'ذُكِرَ'],
        latinGuide: 'kutiba • ruziqa • khuliqa • dzukira',
        tip: 'Perhatikan perpindahan harakat u – i – a dengan tempo stabil.',
      },
      {
        id: 'iq3-4',
        arabicSegments: ['فِيْهَا', 'قِيْلَ', 'يَقُوْلُ', 'نُوْرٌ'],
        latinGuide: 'fiihaa • qiila • yaquulu • nuurun',
        tip: 'Kasrah bertemu Ya sukun dan Dhammah bertemu Waw sukun dibaca 2 ketuk.',
      },
    ],
  },
  {
    jilid: 4,
    title: 'Iqra 4',
    subtitle: 'Tanwin (ـً ـٍ ـٌ), Huruf Sukun, dan Qalqalah',
    focusSkill: 'Pantulan Qalqalah (ب ج د ط ق) & ketegasan huruf mati',
    rows: [
      {
        id: 'iq4-1',
        arabicSegments: ['عَلِيْمًا', 'حَكِيْمٍ', 'غَفُوْرٌ', 'رَحِيْمٌ'],
        latinGuide: '‘aliiman • hakiimin • ghofuurun • rohiimun',
        tip: 'Bunyi tanwin terdengar jelas seperti huruf Nun mati di akhir.',
      },
      {
        id: 'iq4-2',
        arabicSegments: ['اَبْ', 'اَجْ', 'اَدْ', 'اَطْ', 'اَقْ'],
        latinGuide: 'ab • aj • ad • ath • aq',
        tip: 'Lima huruf Qalqalah wajib memantul saat bertanda sukun.',
      },
      {
        id: 'iq4-3',
        arabicSegments: ['اَلْحَمْدُ', 'اَلْعَالَمِيْنَ', 'يَعْلَمُوْنَ', 'مُسْلِمُوْنَ'],
        latinGuide: 'alhamdu • al’aalamiina • ya’lamuuna • muslimuuna',
        tip: 'Lam sukun (اَلْ) tidak boleh memantul, tahan sejenak aliran suaranya.',
      },
      {
        id: 'iq4-4',
        arabicSegments: ['بَيْتٍ', 'خَوْفٍ', 'يَوْمَ', 'قَوْلًا'],
        latinGuide: 'baitin • khoufin • yauma • qoulan',
        tip: 'Fathah bertemu Ya atau Waw sukun dibaca lunak (Huruf Layyin).',
      },
    ],
  },
  {
    jilid: 5,
    title: 'Iqra 5',
    subtitle: 'Tasydid (ـّ), Alif Lam Syamsiyah, dan Cara Waqaf',
    focusSkill: 'Penekanan huruf bertasydid & mematikan huruf akhir saat berhenti',
    rows: [
      {
        id: 'iq5-1',
        arabicSegments: ['رَبَّنَا', 'اِنَّا', 'ثُمَّ', 'حَقًّا'],
        latinGuide: 'robbanaa • innaa • tsumma • haqqon',
        tip: 'Nun dan Mim bertasydid (اِنَّ / ثُمَّ) ditahan dengungnya ±2 ketuk.',
      },
      {
        id: 'iq5-2',
        arabicSegments: ['وَالشَّمْسِ', 'وَالضُّحٰى', 'وَاللَّيْلِ', 'وَالنَّهَارِ'],
        latinGuide: 'wasysyamsi • wadhdhuhaa • wallaili • wannahaari',
        tip: 'Alif Lam Syamsiyah langsung melebur ke huruf bertasydid setelahnya.',
      },
      {
        id: 'iq5-3',
        arabicSegments: ['يَعْمَلُوْنَ ⬅ يَعْمَلُوْنْ', 'رَحِيْمًا ⬅ رَحِيْمَا'],
        latinGuide: 'ya’maluuna -> ya’maluun • rohiiman -> rohiimaa',
        tip: 'Fathatain di akhir kalimat dibaca panjang 2 ketuk saat berhenti (Mad Iwadh).',
      },
      {
        id: 'iq5-4',
        arabicSegments: ['رَحْمَةٌ ⬅ رَحْمَهْ', 'اَلْقَارِعَةُ ⬅ اَلْقَارِعَهْ'],
        latinGuide: 'rohmatun -> rohmah • alqoori’atu -> alqoori’ah',
        tip: 'Ta Marbuthah (ة) berubah menjadi bunyi Ha sukun (هْ) jika berhenti.',
      },
    ],
  },
  {
    jilid: 6,
    title: 'Iqra 6',
    subtitle: 'Hukum Nun Mati / Tanwin, Mim Mati, dan Tanda Waqaf Al-Qur’an',
    focusSkill: 'Idgham, Ikhfa, Iqlab, serta pengenalan tanda berhenti ayat',
    rows: [
      {
        id: 'iq6-1',
        arabicSegments: ['مَنْ يَّعْمَلْ', 'مِنْ رَّبِّهِمْ', 'مِنْ بَعْدِ'],
        latinGuide: 'may-ya’mal • mir-robbihim • mim-ba’di',
        tip: 'Nun mati bertemu Ba berubah menjadi bunyi Mim samar disertai dengung (Iqlab).',
      },
      {
        id: 'iq6-2',
        arabicSegments: ['مِنْ شَرِّ', 'اَنْفُسَكُمْ', 'كُنْتُمْ'],
        latinGuide: 'min syarri • anfusakum • kuntum',
        tip: 'Ikhfa Haqiqi: samarkan bunyi Nun mati menuju makhraj huruf berikutnya.',
      },
      {
        id: 'iq6-3',
        arabicSegments: ['تَرْمِيْهِمْ بِحِجَارَةٍ', 'لَهُمْ مَّغْفِرَةٌ'],
        latinGuide: 'tarmiihim-bihijaarotin • lahum-maghfirotun',
        tip: 'Mim mati bertemu Ba (Ikhfa Syafawi) dan bertemu Mim (Idgham Mimi) didengungkan.',
      },
      {
        id: 'iq6-4',
        arabicSegments: ['ذٰلِكَ الْكِتٰبُ لَا رَيْبَ ۛ فِيْهِ ۛ هُدًى لِّلْمُتَّقِيْنَ'],
        latinGuide: 'dzaalikal-kitaabu laa roiba fiih, hudal-lilmuttaqiin',
        tip: 'Tanda titik tiga (ۛ ۛ) boleh berhenti di salah satunya saja.',
      },
    ],
  },
];

export const JUZ_AMMA_SURAHS: JuzAmmaSurah[] = [
  {
    number: 1,
    name: 'Al-Fatihah',
    arabicName: 'الفاتحة',
    meaning: 'Pembukaan',
    ayahCount: 7,
    ayahs: [
      {
        number: 1,
        arabic: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
        transliteration: 'Bismillaahir-rohmaanir-rohiim',
        translation: 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.',
        audioUrl: '/audio/murotal/001001.mp3',
      },
      {
        number: 2,
        arabic: 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَۙ',
        transliteration: 'Alhamdu lillaahi robbil-‘aalamiin',
        translation: 'Segala puji bagi Allah, Tuhan seluruh alam,',
        audioUrl: '/audio/murotal/001002.mp3',
      },
      {
        number: 3,
        arabic: 'الرَّحْمٰنِ الرَّحِيْمِۙ',
        transliteration: 'Ar-rohmaanir-rohiim',
        translation: 'Yang Maha Pengasih, Maha Penyayang,',
        audioUrl: '/audio/murotal/001003.mp3',
      },
      {
        number: 4,
        arabic: 'مٰلِكِ يَوْمِ الدِّيْنِۗ',
        transliteration: 'Maaliki yaumid-diin',
        translation: 'Pemilik hari pembalasan.',
        audioUrl: '/audio/murotal/001004.mp3',
      },
      {
        number: 5,
        arabic: 'اِيَّاكَ نَعْبُدُ وَاِيَّاكَ نَسْتَعِيْنُۗ',
        transliteration: 'Iyyaaka na’budu wa iyyaaka nasta’iin',
        translation: 'Hanya kepada Engkaulah kami menyembah dan hanya kepada Engkaulah kami mohon pertolongan.',
        audioUrl: '/audio/murotal/001005.mp3',
      },
      {
        number: 6,
        arabic: 'اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيْمَۙ',
        transliteration: 'Ihdinash-shiroothol-mustaqiim',
        translation: 'Tunjukilah kami jalan yang lurus,',
        audioUrl: '/audio/murotal/001006.mp3',
      },
      {
        number: 7,
        arabic: 'صِرَاطَ الَّذِيْنَ اَنْعَمْتَ عَلَيْهِمْ ەۙ غَيْرِ الْمَغْضُوْبِ عَلَيْهِمْ وَلَا الضَّاۤلِّيْنَ',
        transliteration: 'Shiroothol-ladziina an’amta ‘alaihim ghoiril-maghdhuubi ‘alaihim wa ladh-dhooolliin',
        translation: '(yaitu) jalan orang-orang yang telah Engkau beri nikmat kepadanya; bukan (jalan) mereka yang dimurkai, dan bukan (pula jalan) mereka yang sesat.',
        audioUrl: '/audio/murotal/001007.mp3',
      },
    ],
  },
  {
    number: 112,
    name: 'Al-Ikhlas',
    arabicName: 'الإخلاص',
    meaning: 'Kemurnian Keesaan Allah',
    ayahCount: 4,
    ayahs: [
      {
        number: 1,
        arabic: 'قُلْ هُوَ اللّٰهُ اَحَدٌۚ',
        transliteration: 'Qul huwallaahu ahad',
        translation: 'Katakanlah (Muhammad), “Dialah Allah, Yang Maha Esa.',
        audioUrl: '/audio/murotal/112001.mp3',
      },
      {
        number: 2,
        arabic: 'اَللّٰهُ الصَّمَدُۚ',
        transliteration: 'Allaahush-shomad',
        translation: 'Allah tempat meminta segala sesuatu.',
        audioUrl: '/audio/murotal/112002.mp3',
      },
      {
        number: 3,
        arabic: 'لَمْ يَلِدْ وَلَمْ يُوْلَدْۙ',
        transliteration: 'Lam yalid wa lam yuulad',
        translation: '(Allah) tidak beranak dan tidak pula diperanakkan.',
        audioUrl: '/audio/murotal/112003.mp3',
      },
      {
        number: 4,
        arabic: 'وَلَمْ يَكُنْ لَّهٗ كُفُوًا اَحَدٌ',
        transliteration: 'Wa lam yakul-lahuu kufuwan ahad',
        translation: 'Dan tidak ada sesuatu yang setara dengan Dia.”',
        audioUrl: '/audio/murotal/112004.mp3',
      },
    ],
  },
  {
    number: 113,
    name: 'Al-Falaq',
    arabicName: 'الفلق',
    meaning: 'Waktu Subuh',
    ayahCount: 5,
    ayahs: [
      {
        number: 1,
        arabic: 'قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِۙ',
        transliteration: 'Qul a’uudzu birobbil-falaq',
        translation: 'Katakanlah, “Aku berlindung kepada Tuhan yang menguasai subuh (fajar),',
        audioUrl: '/audio/murotal/113001.mp3',
      },
      {
        number: 2,
        arabic: 'مِنْ شَرِّ مَا خَلَقَۙ',
        transliteration: 'Min syarri maa kholaq',
        translation: 'dari kejahatan (makhluk yang) Dia ciptakan,',
        audioUrl: '/audio/murotal/113002.mp3',
      },
      {
        number: 3,
        arabic: 'وَمِنْ شَرِّ غَاسِقٍ اِذَا وَقَبَۙ',
        transliteration: 'Wa min syarri ghoosiqin idzaa waqob',
        translation: 'dan dari kejahatan malam apabila telah gelap gulita,',
        audioUrl: '/audio/murotal/113003.mp3',
      },
      {
        number: 4,
        arabic: 'وَمِنْ شَرِّ النَّفّٰثٰتِ فِى الْعُقَدِۙ',
        transliteration: 'Wa min syarrin-naffaatsaati fil-‘uqod',
        translation: 'dan dari kejahatan (perempuan-perempuan) penyihir yang meniup pada buhul-buhul (talinya),',
        audioUrl: '/audio/murotal/113004.mp3',
      },
      {
        number: 5,
        arabic: 'وَمِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ',
        transliteration: 'Wa min syarri haasidin idzaa hasad',
        translation: 'dan dari kejahatan orang yang dengki apabila dia dengki.”',
        audioUrl: '/audio/murotal/113005.mp3',
      },
    ],
  },
  {
    number: 114,
    name: 'An-Nas',
    arabicName: 'الناس',
    meaning: 'Manusia',
    ayahCount: 6,
    ayahs: [
      {
        number: 1,
        arabic: 'قُلْ اَعُوْذُ بِرَبِّ النَّاسِۙ',
        transliteration: 'Qul a’uudzu birobin-naas',
        translation: 'Katakanlah, “Aku berlindung kepada Tuhannya manusia,',
        audioUrl: '/audio/murotal/114001.mp3',
      },
      {
        number: 2,
        arabic: 'مَلِكِ النَّاسِۙ',
        transliteration: 'Malikin-naas',
        translation: 'Raja manusia,',
        audioUrl: '/audio/murotal/114002.mp3',
      },
      {
        number: 3,
        arabic: 'اِلٰهِ النَّاسِۙ',
        transliteration: 'Ilaahin-naas',
        translation: 'Sembahan manusia,',
        audioUrl: '/audio/murotal/114003.mp3',
      },
      {
        number: 4,
        arabic: 'مِنْ شَرِّ الْوَسْوَاسِ ەۙ الْخَنَّاسِۖ',
        transliteration: 'Min syarril-waswaasil-khonnaas',
        translation: 'dari kejahatan (bisikan) setan yang bersembunyi,',
        audioUrl: '/audio/murotal/114004.mp3',
      },
      {
        number: 5,
        arabic: 'الَّذِيْ يُوَسْوِسُ فِيْ صُدُوْرِ النَّاسِۙ',
        transliteration: 'Alladzii yuwaswisu fii shuduurin-naas',
        translation: 'yang membisikkan (kejahatan) ke dalam dada manusia,',
        audioUrl: '/audio/murotal/114005.mp3',
      },
      {
        number: 6,
        arabic: 'مِنَ الْجِنَّةِ وَالنَّاسِ',
        transliteration: 'Minal-jinnati wan-naas',
        translation: 'dari (golongan) jin dan manusia.”',
        audioUrl: '/audio/murotal/114006.mp3',
      },
    ],
  },
  {
    number: 108,
    name: 'Al-Kautsar',
    arabicName: 'الكوثر',
    meaning: 'Nikmat yang Banyak',
    ayahCount: 3,
    ayahs: [
      {
        number: 1,
        arabic: 'اِنَّآ اَعْطَيْنٰكَ الْكَوْثَرَۗ',
        transliteration: 'Innaa a’thoinaakal-kautsar',
        translation: 'Sungguh, Kami telah memberimu (Muhammad) nikmat yang banyak.',
        audioUrl: '/audio/murotal/108001.mp3',
      },
      {
        number: 2,
        arabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْۗ',
        transliteration: 'Fasholli lirobbika wanhar',
        translation: 'Maka laksanakanlah salat karena Tuhanmu, dan berkurbanlah (sebagai ibadah dan mendekatkan diri kepada Allah).',
        audioUrl: '/audio/murotal/108002.mp3',
      },
      {
        number: 3,
        arabic: 'اِنَّ شَانِئَكَ هُوَ الْاَبْتَرُ',
        transliteration: 'Inna syaani’aka huwal-abtar',
        translation: 'Sungguh, orang-orang yang membencimu dialah yang terputus (dari rahmat Allah).',
        audioUrl: '/audio/murotal/108003.mp3',
      },
    ],
  },
];