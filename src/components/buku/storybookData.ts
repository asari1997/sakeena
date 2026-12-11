export type StoryCategory = 'teladan' | 'fabel' | 'sains' | 'adab';

export interface StoryPage {
  pageNumber: number;
  illustrationEmoji: string;
  secondaryEmojis: string[];
  bgGradient: string;
  title?: string;
  narrationText: string;
  audioUrl?: string; // Opsional: letakkan di public/audio/stories/{storyId}-p{page}.mp3
}

export interface StorybookItem {
  id: string;
  title: string;
  subtitle: string;
  category: StoryCategory;
  ageRange: string;
  durationLabel: string;
  coverEmoji: string;
  coverGradient: string;
  moralLesson: string;
  pages: StoryPage[];
}

export const STORY_CATEGORY_LABELS: Record<
  StoryCategory | 'all',
  { label: string }
> = {
  all: { label: 'Semua Cerita' },
  teladan: { label: 'Kisah Teladan' },
  fabel: { label: 'Fabel Nusantara' },
  sains: { label: 'Alam & Sains' },
  adab: { label: 'Adab & Doa' },
};

export const STORYBOOK_LIBRARY: StorybookItem[] = [
  {
    id: 'nabi-nuh',
    title: 'Bahtera Besar Nabi Nuh',
    subtitle: 'Kesabaran & Ketaatan kepada Allah',
    category: 'teladan',
    ageRange: 'Usia 3–8 Tahun',
    durationLabel: '4 Menit',
    coverEmoji: '🚢',
    coverGradient: 'from-[#2F574D] via-[#3F6E62] to-[#5B8A7E]',
    moralLesson:
      'Kesabaran dalam berbuat kebaikan dan ketaatan kepada perintah Allah akan selalu mendatangkan pertolongan dan keselamatan.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🪵',
        secondaryEmojis: ['🔨', '🌲', '☀️'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Perintah Membuat Kapal Besar',
        narrationText:
          'Dahulu kala, Nabi Nuh alaihissalam mendapat perintah dari Allah untuk membuat sebuah kapal kayu yang sangat besar di atas bukit yang jauh dari laut.',
        audioUrl: '/audio/stories/nabi-nuh-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🐘',
        secondaryEmojis: ['🦒', '🐇', '🕊️'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-teal-50/60',
        title: 'Hewan-Hewan Datang Berpasangan',
        narrationText:
          'Setelah bahtera selesai dibuat, Allah memerintahkan Nabi Nuh mengajak orang-orang beriman serta membawa setiap jenis hewan secara berpasangan ke dalam kapal.',
        audioUrl: '/audio/stories/nabi-nuh-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🌧️',
        secondaryEmojis: ['🌊', '🚢', '⛈️'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-indigo-50/60',
        title: 'Hujan Lebat & Gelombang Tinggi',
        narrationText:
          'Langit pun menurunkan hujan sangat deras dan air memancar dari bumi. Bahtera Nabi Nuh berlayar dengan tenang di atas ombak besar karena penjagaan Allah.',
        audioUrl: '/audio/stories/nabi-nuh-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🌈',
        secondaryEmojis: ['⛰️', '🌿', '🕊️'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Pelangi & Rasa Syukur',
        narrationText:
          'Ketika hujan reda dan air surut, bahtera berlabuh dengan selamat di Bukit Judi. Nabi Nuh dan seluruh penumpangnya bersyukur kepada Allah atas keselamatan mereka.',
        audioUrl: '/audio/stories/nabi-nuh-p4.mp3',
      },
    ],
  },
  {
    id: 'kancil-timun',
    title: 'Kancil & Kebun Timun Pak Tani',
    subtitle: 'Fabel Nusantara tentang Kejujuran',
    category: 'fabel',
    ageRange: 'Usia 3–7 Tahun',
    durationLabel: '3 Menit',
    coverEmoji: '🦌',
    coverGradient: 'from-amber-600 via-orange-600 to-amber-700',
    moralLesson:
      'Mengambil milik orang lain tanpa izin adalah perbuatan tidak baik. Meminta maaf dan membantu dengan tulus jauh lebih mulia.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🥒',
        secondaryEmojis: ['🌱', '☀️', '🏡'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Kebun Timun yang Segar',
        narrationText:
          'Di pinggir hutan yang rimbun, Pak Tani merawat kebun timun dengan penuh kasih sayang. Buah timunnya tumbuh hijau, segar, dan renyah.',
        audioUrl: '/audio/stories/kancil-timun-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🦌',
        secondaryEmojis: ['👀', '🥒', '🌿'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-orange-50/60',
        title: 'Kancil yang Tergoda',
        narrationText:
          'Suatu siang yang terik, Kancil berjalan melewati pagar kebun. Ia tergoda melihat timun-timun segar dan memakannya tanpa meminta izin kepada Pak Tani.',
        audioUrl: '/audio/stories/kancil-timun-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🤝',
        secondaryEmojis: ['🧑‍🌾', '🦌', '💧'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Berani Mengaku & Meminta Maaf',
        narrationText:
          'Kancil menyadari kesalahannya. Ia menemui Pak Tani, meminta maaf dengan jujur, lalu menawarkan diri membantu menyiram tanaman di kebun setiap pagi.',
        audioUrl: '/audio/stories/kancil-timun-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🧺',
        secondaryEmojis: ['🥒', '😊', '🌳'],
        bgGradient: 'from-teal-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Hadiah Panen untuk Kancil',
        narrationText:
          'Pak Tani memaafkan Kancil karena kejujurannya. Sejak hari itu mereka bersahabat baik, dan Pak Tani selalu berbagi hasil panen timun dengan Kancil.',
        audioUrl: '/audio/stories/kancil-timun-p4.mp3',
      },
    ],
  },
  {
    id: 'kebun-kecil',
    title: 'Rahasia Kebun di Belakang Rumah',
    subtitle: 'Belajar Ekosistem Ikan, Tanaman & Lebah',
    category: 'sains',
    ageRange: 'Usia 4–9 Tahun',
    durationLabel: '4 Menit',
    coverEmoji: '🌻',
    coverGradient: 'from-teal-700 via-emerald-700 to-[#23423A]',
    moralLesson:
      'Semua makhluk ciptaan Allah saling membantu—air kolam menyuburkan tanaman, dan bunga memberi madu bagi lebah.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🐟',
        secondaryEmojis: ['💧', '🌿', '🪨'],
        bgGradient: 'from-cyan-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Air Kolam yang Menyuburkan',
        narrationText:
          'Di kebun kecil belakang rumah, ikan-ikan berenang lincah di dalam kolam. Air kolam yang kaya nutrisi mengalir naik menyiram sayuran hijau di atasnya.',
        audioUrl: '/audio/stories/kebun-kecil-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🍓',
        secondaryEmojis: ['🍇', '☀️', '🍃'],
        bgGradient: 'from-rose-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Cahaya Matahari & Buah Manis',
        narrationText:
          'Daun-daun stroberi dan anggur menangkap hangatnya sinar matahari pagi untuk memasak makanan, sehingga buahnya tumbuh manis dan segar.',
        audioUrl: '/audio/stories/kebun-kecil-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🐝',
        secondaryEmojis: ['🌻', '🌼', '✨'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/70',
        title: 'Sahabat Kecil Penyerbuk Bunga',
        narrationText:
          'Lebah-lebah kecil hinggap dari satu bunga ke bunga lainnya. Sambil mencari nektar, lebah membantu serbuk sari bertemu agar bunga berubah menjadi buah.',
        audioUrl: '/audio/stories/kebun-kecil-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🧺',
        secondaryEmojis: ['👨‍👩‍👧‍👦', '🥗', '💚'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-teal-50/70',
        title: 'Panen Bersama Keluarga',
        narrationText:
          'Merawat kebun setiap hari mengajarkan kita menyayangi alam. Saat panen tiba, sayur dan buah segar pun dinikmati bersama seluruh keluarga.',
        audioUrl: '/audio/stories/kebun-kecil-p4.mp3',
      },
    ],
  },
  {
    id: 'adab-tidur',
    title: 'Persiapan Tidur Anak Shalih',
    subtitle: 'Rutinitas Tenang & Doa Sebelum Terlelap',
    category: 'adab',
    ageRange: 'Usia 2–7 Tahun',
    durationLabel: '3 Menit',
    coverEmoji: '🌙',
    coverGradient: 'from-indigo-800 via-slate-800 to-indigo-950',
    moralLesson:
      'Tidur lebih awal dengan berwudhu, mengibaskan tempat tidur, dan berdoa membuat tidur kita nyenyak serta bernilai ibadah.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🪥',
        secondaryEmojis: ['💧', '🧼', '✨'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-indigo-50/60',
        title: 'Menggosok Gigi & Berwudhu',
        narrationText:
          'Malam telah tiba, bintang mulai berkelip di langit. Sebelum naik ke tempat tidur, kita menggosok gigi, mencuci kaki, dan berwudhu agar tubuh bersih dan segar.',
        audioUrl: '/audio/stories/adab-tidur-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🛏️',
        secondaryEmojis: ['🧸', '🌙', '⭐'],
        bgGradient: 'from-indigo-50 via-[#FAF8F4] to-purple-50/60',
        title: 'Mengibaskan Seprei & Berbaring Kanan',
        narrationText:
          'Kita kibaskan seprei dan bantal perlahan sambil membaca Bismillah, lalu berbaring miring ke sebelah kanan seperti teladan Rasulullah shallallahu alaihi wasallam.',
        audioUrl: '/audio/stories/adab-tidur-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🤲',
        secondaryEmojis: ['💫', '🤍', '🌌'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-indigo-50/60',
        title: 'Membaca Surat Pendek & Doa Tidur',
        narrationText:
          'Kita baca Ayat Kursi, Surat Al-Ikhlas, Al-Falaq, dan An-Nas, lalu berdoa: Bismikallaahumma ahyaa wa bismika amuut. Selamat beristirahat dengan tenang.',
        audioUrl: '/audio/stories/adab-tidur-p3.mp3',
      },
    ],
  },
];