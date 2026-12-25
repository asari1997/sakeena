// src/components/buku/storybookData.ts

export type StoryCategory = 'teladan' | 'fabel' | 'sains' | 'adab';

export interface StoryPage {
  pageNumber: number;
  illustrationEmoji: string;
  secondaryEmojis: string[];
  bgGradient: string;
  title?: string;
  sceneBadge?: string;        // Efek suara/suasana ala komik (misal: "Byuur... Wush!")
  narrationText: string;      // Naskah utama yang dibacakan narator
  interactivePrompt?: string; // Ajakan interaktif untuk anak di tiap halaman
  imageUrl?: string;          // Path gambar profesional: /images/stories/{id}-p{page}.webp
  imagePromptHint?: string;   // Panduan prompt jika ingin men-generate gambar AI
  audioUrl?: string;          // Path audio ElevenLabs: /audio/storybook/{id}-p{page}.mp3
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
  teladan: { label: 'Kisah Nabi & Teladan' },
  fabel: { label: 'Fabel Nusantara' },
  sains: { label: 'Alam & Sains' },
  adab: { label: 'Adab & Doa' },
};

export const STORYBOOK_LIBRARY: StorybookItem[] = [
  // ===========================================================================
  // CERITA 1: KISAH NABI ADAM & HAWA (6 HALAMAN KOMPREHENSIF & INTERAKTIF)
  // ===========================================================================
  {
    id: 'nabi-adam',
    title: 'Nabi Adam, Hawa & Taman Surga',
    subtitle: 'Kisah Manusia Pertama & Keindahan Meminta Maaf',
    category: 'teladan',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🌿',
    coverGradient: 'from-[#234E42] via-[#346B5C] to-[#568F7E]',
    moralLesson:
      'Setiap manusia bisa berbuat salah. Yang paling disayang Allah adalah hamba yang segera mengakui kesalahan, meminta maaf dengan tulus, dan tidak menyalahkan orang lain.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🌍',
        secondaryEmojis: ['✨', '🌤️', '🌊'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Bumi Indah yang Belum Berpenghuni',
        sceneBadge: 'MasyaAllah... Indahnya!',
        narrationText:
          'Sebelum ada manusia di bumi, Allah menciptakan langit yang luas, matahari yang hangat, gunung-gunung tinggi, dan lautan biru yang tenang. Lalu, Allah menciptakan manusia pertama dari tanah yang subur, bernama Nabi Adam alaihissalam.',
        interactivePrompt:
          'Coba lihat ke luar jendela atau sebutkan: ciptaan Allah apa saja yang ada di langit?',
        imageUrl: '/images/stories/nabi-adam-p1.webp',
        imagePromptHint:
          'Breathtaking untouched primordial earth landscape at golden sunrise, lush green valleys, crystal rivers, soft rays of light through clouds, serene watercolor storybook illustration',
        audioUrl: '/audio/storybook/nabi-adam-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '📚',
        secondaryEmojis: ['🦋', '🕊️', '🌳'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Nabi Adam Belajar Nama Semua Benda',
        sceneBadge: 'Pohon, Sungai, Burung!',
        narrationText:
          'Allah mengajari Nabi Adam nama-nama seluruh benda di alam semesta. Ketika para malaikat bertanya, Nabi Adam dapat menyebutkan nama pohon, batu, sungai, hingga burung-burung yang terbang di angkasa dengan sangat cerdas!',
        interactivePrompt:
          'Yuk tunjuk 3 benda di dekatmu sekarang dan sebutkan namanya dengan lantang!',
        imageUrl: '/images/stories/nabi-adam-p2.webp',
        imagePromptHint:
          'Peaceful garden meadow with diverse birds, butterflies, streams, and ancient trees under warm morning light, gentle silhouette of a figure admiring nature from afar, storybook gouache art',
        audioUrl: '/audio/storybook/nabi-adam-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🌺',
        secondaryEmojis: ['⛲', '🍎', '✨'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-teal-50/70',
        title: 'Tinggal di Surga Bersama Hawa',
        sceneBadge: 'Alhamdulillah, Tenangnya...',
        narrationText:
          'Di dalam surga yang penuh taman bunga dan sungai mengalir, Nabi Adam merasa sendiri. Maka Allah menciptakan Hawa sebagai teman hidup yang penuh kasih sayang. Allah berpesan: "Nikmatilah semua buah di surga ini, tetapi jangan dekati satu pohon itu."',
        interactivePrompt:
          'Kalau kamu punya teman bermain di taman yang indah, rasa syukur apa yang kita ucapkan?',
        imageUrl: '/images/stories/nabi-adam-p3.webp',
        imagePromptHint:
          'Lush paradise garden with glowing fountains, blooming flowers, fruit trees, and golden pathways, dreamy soft watercolor children book art',
        audioUrl: '/audio/storybook/nabi-adam-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🌳',
        secondaryEmojis: ['🍃', '🌫️', '⚠️'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-rose-50/60',
        title: 'Bisikan Rayuan Iblis',
        sceneBadge: 'Ssttt... Jangan Terkecoh!',
        narrationText:
          'Namun Iblis yang iri tidak suka melihat Adam dan Hawa bahagia. Iblis membisikkan rayuan palsu agar mereka memakan buah dari pohon terlarang itu. Karena lupa akan pesan Allah, Nabi Adam dan Hawa pun memetik dan mencicipinya.',
        interactivePrompt:
          'Jika ada yang mengajak melanggar aturan Allah atau orang tua, kita harus berani bilang apa?',
        imageUrl: '/images/stories/nabi-adam-p4.webp',
        imagePromptHint:
          'Mysterious glowing forbidden tree at dusk in a lush garden, swirling mist and falling golden leaves, dramatic yet gentle storybook illustration',
        audioUrl: '/audio/storybook/nabi-adam-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '🤲',
        secondaryEmojis: ['💧', '🤍', '🌧️'],
        bgGradient: 'from-indigo-50 via-[#FAF8F4] to-sky-50/70',
        title: 'Menyesal & Berdoa Memohon Ampun',
        sceneBadge: 'Rabbanaa Zhalamnaa Anfusanaa...',
        narrationText:
          'Seketika itu juga, Nabi Adam dan Hawa sadar telah berbuat salah. Mereka tidak mencari-cari alasan, melainkan menangis penuh penyesalan dan berdoa: "Ya Tuhan kami, kami telah menzalimi diri kami sendiri. Jika Engkau tidak mengampuni kami, niscaya kami termasuk orang yang merugi."',
        interactivePrompt:
          'Yuk tirukan kalimat memohon ampun kepada Allah: "Astaghfirullahal azhiim."',
        imageUrl: '/images/stories/nabi-adam-p5.webp',
        imagePromptHint:
          'Soft twilight sky with gentle rain and a beam of warm hopeful light breaking through clouds over quiet hills, emotional watercolor storybook illustration',
        audioUrl: '/audio/storybook/nabi-adam-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🌱',
        secondaryEmojis: ['☀️', '🏡', '💚'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/70',
        title: 'Allah Maha Pengampun & Awal Kehidupan Bumi',
        sceneBadge: 'Alhamdulillah, Allah Memaafkan!',
        narrationText:
          'Allah Yang Maha Pengampun menerima taubat Nabi Adam dan Hawa dengan penuh kasih sayang. Mereka pun diturunkan ke bumi untuk merawat alam, bercocok tanam, dan memulai keluarga besar umat manusia yang taat kepada Allah.',
        interactivePrompt:
          'Apa pelajaran terbaik yang kamu dapat dari kisah Nabi Adam dan Hawa hari ini?',
        imageUrl: '/images/stories/nabi-adam-p6.webp',
        imagePromptHint:
          'Bright sunny morning on earth with green rolling hills, newly sprouted plants, clear stream, and rainbow on the horizon, uplifting children book illustration',
        audioUrl: '/audio/storybook/nabi-adam-p6.mp3',
      },
    ],
  },

  // ===========================================================================
  // CERITA 2: BAHTERA BESAR NABI NUH (6 HALAMAN KOMPREHENSIF & INTERAKTIF)
  // ===========================================================================
  {
    id: 'nabi-nuh',
    title: 'Bahtera Besar Nabi Nuh',
    subtitle: 'Kesabaran Dakwah & Pertolongan Allah',
    category: 'teladan',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🚢',
    coverGradient: 'from-[#2F574D] via-[#3F6E62] to-[#5B8A7E]',
    moralLesson:
      'Kesabaran dalam berbuat kebaikan dan ketaatan kepada perintah Allah akan selalu mendatangkan pertolongan dan keselamatan, meskipun orang lain menertawakan kita.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🗣️',
        secondaryEmojis: ['☀️', '🏘️', '💛'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-orange-50/60',
        title: 'Kesabaran Nabi Nuh Mengajak Kebaikan',
        sceneBadge: 'Sabar & Pantang Menyerah!',
        narrationText:
          'Ratusan tahun lamanya, Nabi Nuh alaihissalam mengajak kaumnya dengan penuh kelembutan agar hanya menyembah Allah dan meninggalkan patung-patung batu. Meski banyak yang menutup telinga dan mengejeknya, Nabi Nuh tetap bersabar dan terus berdoa.',
        interactivePrompt:
          'Kalau ada teman yang belum mau diajak berbuat baik, kita harus tetap bersikap bagaimana?',
        imageUrl: '/images/stories/nabi-nuh-p1.webp',
        imagePromptHint:
          'Ancient desert hillside village at warm sunset, olive trees, peaceful atmosphere, warm storybook watercolor illustration without showing faces',
        audioUrl: '/audio/storybook/nabi-nuh-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🪵',
        secondaryEmojis: ['🔨', '🌲', '💪'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Membangun Bahtera Raksasa di Atas Bukit',
        sceneBadge: 'Tok! Tok! Tok! Suara Palu Kayu',
        narrationText:
          'Allah lalu memerintahkan Nabi Nuh membuat kapal kayu raksasa di atas bukit yang jauh dari laut. Nabi Nuh dan pengikutnya memotong kayu, memaku papan, dan menambalnya dengan tekun. Orang-orang yang lewat tertawa heran, "Mana mungkin ada kapal di atas bukit?"',
        interactivePrompt:
          'Yuk tirukan gerakan dan suara palu saat membangun kapal: "Tok! Tok! Tok!"',
        imageUrl: '/images/stories/nabi-nuh-p2.webp',
        imagePromptHint:
          'Giant wooden ark under construction on a green hilltop far from the sea, stacks of timber, warm afternoon sunlight, detailed children storybook gouache art',
        audioUrl: '/audio/storybook/nabi-nuh-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🐘',
        secondaryEmojis: ['🦒', '🐇', '🕊️'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-teal-50/60',
        title: 'Hewan-Hewan Datang Berpasangan',
        sceneBadge: 'Tap! Tap! Berbaris Rapi',
        narrationText:
          'Ketika kapal bertingkat tiga itu selesai, datanglah tanda dari Allah. Semua jenis hewan berjalan berpasangan menuju jembatan kapal! Ada gajah, jerapah, kelinci, singa, hingga burung-burung yang terbang tertib masuk ke dalam bahtera.',
        interactivePrompt:
          'Coba sebutkan 3 hewan yang kamu bayangkan ikut naik ke dalam kapal Nabi Nuh!',
        imageUrl: '/images/stories/nabi-nuh-p3.webp',
        imagePromptHint:
          'Pairs of gentle animals including elephants, giraffes, deer, and white doves walking peacefully up a wooden ramp into a huge wooden ark, golden hour storybook art',
        audioUrl: '/audio/storybook/nabi-nuh-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🌧️',
        secondaryEmojis: ['🌊', '🚢', '⛈️'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-indigo-50/60',
        title: 'Hujan Lebat & Gelombang Setinggi Gunung',
        sceneBadge: 'Byuur! Wushhh!',
        narrationText:
          'Setelah pintu kapal ditutup atas perintah Allah, langit mencurahkan hujan sangat lebat dan mata air memancar deras dari bumi. Air bah menggenangi daratan. Namun di dalam bahtera, Nabi Nuh dan seluruh penumpangnya tetap hangat, aman, dan terus berdzikir kepada Allah.',
        interactivePrompt:
          'Yuk ucapkan kalimat perlindungan saat hujan lebat: "Bismillaahi majreehaa wa mursaahaa."',
        imageUrl: '/images/stories/nabi-nuh-p4.webp',
        imagePromptHint:
          'A sturdy giant wooden ark sailing safely across dramatic ocean waves under heavy rain clouds with a warm golden glow from its cabin windows, storybook art',
        audioUrl: '/audio/storybook/nabi-nuh-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '🕊️',
        secondaryEmojis: ['🌿', '🌤️', '🌊'],
        bgGradient: 'from-cyan-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Burung Merpati & Ranting Zaitun',
        sceneBadge: 'Kecipak... Air Mulai Surut!',
        narrationText:
          'Beberapa waktu kemudian, Allah memerintahkan langit berhenti hujan dan bumi menyerap kembali airnya. Nabi Nuh melepaskan seekor burung merpati dari jendela kapal. Tak lama kemudian, merpati itu kembali membawa sehelai daun zaitun hijau di paruhnya!',
        interactivePrompt:
          'Menurutmu, mengapa Nabi Nuh gembira saat melihat daun hijau yang dibawa merpati?',
        imageUrl: '/images/stories/nabi-nuh-p5.webp',
        imagePromptHint:
          'A white dove flying back toward a wooden ark window carrying a fresh green olive branch in its beak over calming blue waters, soft sunlight, watercolor storybook style',
        audioUrl: '/audio/storybook/nabi-nuh-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🌈',
        secondaryEmojis: ['⛰️', '🌿', '🤲'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Berlabuh di Bukit Judi & Bersyukur',
        sceneBadge: 'Alhamdulillaahi Rabbil Aalamiin!',
        narrationText:
          'Bahtera pun berlabuh dengan selamat di puncak Bukit Judi, dihiasi pelangi warna-warni di langit biru. Nabi Nuh dan seluruh penumpang turun ke bumi yang bersih sambil sujud bersyukur kepada Allah Yang Maha Penyelamat.',
        interactivePrompt:
          'Yuk bersama-sama ucapkan syukur: "Alhamdulillaahi Rabbil Aalamiin!"',
        imageUrl: '/images/stories/nabi-nuh-p6.webp',
        imagePromptHint:
          'The wooden ark resting peacefully on Mount Judi surrounded by lush green meadows, animals stepping onto fresh grass under a vibrant rainbow, joyful watercolor illustration',
        audioUrl: '/audio/storybook/nabi-nuh-p6.mp3',
      },
    ],
  },

  // ===========================================================================
  // CERITA 3: PETUALANGAN DINO KECIL DI LEMBAH HIJAU (6 HALAMAN)
  // ===========================================================================
  {
    id: 'dino-kecil',
    title: 'Petualangan Dino Kecil di Lembah Hijau',
    subtitle: 'Belajar Berbagi, Tolong-Menolong & Bersyukur',
    category: 'adab',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🦕',
    coverGradient: 'from-[#2D5A27] via-[#4A7C44] to-[#6B9E65]',
    moralLesson:
      'Setiap makhluk adalah ciptaan Allah yang hebat. Saling berbagi, tolong-menolong tanpa membeda-bedakan, dan selalu bersyukur akan membuat hidup kita penuh berkah dan kebahagiaan.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🦕',
        secondaryEmojis: ['🌿', '🏞️', '☀️'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Pagi Cerah di Lembah Hijau',
        sceneBadge: 'MasyaAllah, Indahnya Ciptaan Allah!',
        narrationText:
          'Di sebuah lembah hijau yang sejuk dan penuh air terjun jernih, hiduplah Bree si Brachiosaurus kecil bersama Ibunya. Setiap pagi, mereka berjalan menyusuri padang bunga sambil mengagumi indahnya langit dan pepohonan yang diciptakan Allah.',
        interactivePrompt:
          'Saat melihat pemandangan yang indah, kalimat pujian apa yang sebaiknya kita ucapkan? Yuk ucapkan: "MasyaAllah!"',
        imageUrl: '/images/stories/dino-kecil-p1.webp',
        imagePromptHint:
          'Studio Ghibli inspired watercolor storybook illustration of a gentle baby green Brachiosaurus and its large tan mother walking together in a lush prehistoric valley with waterfalls, flowers, and warm morning sunbeams, faceless stylized characters without eyes, soft painterly texture',
        audioUrl: '/audio/storybook/dino-kecil-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🍃',
        secondaryEmojis: ['🌳', '😋', '🦒'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Sarapan Daun Segar & Bertemu Teman',
        sceneBadge: 'Kress... Kress... Bismillah!',
        narrationText:
          'Perut Bree mulai berbunyi. Dengan lehernya yang panjang, Ibu Bree meraih daun-daun hijau paling segar di pucuk pohon tinggi. Tak lupa Bree membaca "Bismillah" sebelum makan. Tiba-tiba, terdengar suara isak tangis pelan dari balik semak pakis.',
        interactivePrompt:
          'Sebelum makan dan minum, jangan lupa kita membaca apa? Yuk ucapkan bersama: "Bismillahirrahmanirrahim!"',
        imageUrl: '/images/stories/dino-kecil-p2.webp',
        imagePromptHint:
          'Studio Ghibli style watercolor illustration of a mother and baby Brachiosaurus eating fresh green leaves from tall prehistoric trees, warm sunlight filtering through canopy, faceless characters without eyes, peaceful nature background',
        audioUrl: '/audio/storybook/dino-kecil-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🦖',
        secondaryEmojis: ['🥺', '🌿', '🤝'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/60',
        title: 'Berbagi dengan Tiko si Triceratops',
        sceneBadge: 'Indahnya Saling Berbagi!',
        narrationText:
          'Ternyata itu Tiko, si bayi Triceratops bertanduk tiga yang sedang kelaparan karena tubuhnya terlalu pendek untuk menjangkau daun-daun lembut di atas pohon. Dengan senang hati, Bree mendorong tumpukan daun segar miliknya untuk dimakan bersama Tiko.',
        interactivePrompt:
          'Bagaimana perasaanmu jika bisa berbagi makanan atau mainan dengan teman yang membutuhkan?',
        imageUrl: '/images/stories/dino-kecil-p3.webp',
        imagePromptHint:
          'Studio Ghibli watercolor storybook art showing a baby green Brachiosaurus sharing a pile of fresh green leaves with a cute small baby Triceratops in a sunny prehistoric clearing with ferns and wildflowers, faceless stylized dinosaurs without eyes',
        audioUrl: '/audio/storybook/dino-kecil-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🪨',
        secondaryEmojis: ['💦', '💪', '🦕'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-teal-50/60',
        title: 'Bekerja Sama Menyingkirkan Batu Besar',
        sceneBadge: 'Satu, Dua, Tiga... Dorong!',
        narrationText:
          'Saat hendak minum di tepi sungai, mereka melihat batu besar jatuh menutup aliran air menuju kolam kecil tempat ikan-ikan berenang. Bree menggunakan lehernya untuk mengungkit, sementara Tiko mendorong batu itu sekuat tenaga hingga aliran air kembali lancar!',
        interactivePrompt:
          'Yuk ikuti gerakan Bree dan Tiko mendorong batu bersama-sama! Kenapa pekerjaan berat terasa ringan jika dilakukan bersama?',
        imageUrl: '/images/stories/dino-kecil-p4.webp',
        imagePromptHint:
          'Studio Ghibli style watercolor illustration of a baby Brachiosaurus and a baby Triceratops working together to push a large mossy boulder away from a crystal clear forest stream, splashing water, faceless characters without eyes, warm daylight',
        audioUrl: '/audio/storybook/dino-kecil-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '⛈️',
        secondaryEmojis: ['🌧️', '⛰️', '🤲'],
        bgGradient: 'from-slate-100 via-[#FAF8F4] to-sky-50/60',
        title: 'Berteduh Saat Hujan Turun',
        sceneBadge: 'Allahumma Shayyiban Nafi’an',
        narrationText:
          'Sore harinya, awan mendung berkumpul dan hujan turun dengan deras. Bree, Ibu Bree, dan Tiko segera berteduh di bawah gua batu yang hangat dan kering. Sambil memandangi rintik hujan yang menyirami tanaman, mereka berdoa memohon keberkahan kepada Allah.',
        interactivePrompt:
          'Saat hujan turun, yuk kita baca doa turun hujan: "Allahumma shayyiban nafi’an" (Ya Allah, turunkanlah hujan yang bermanfaat).',
        imageUrl: '/images/stories/dino-kecil-p5.webp',
        imagePromptHint:
          'Studio Ghibli inspired watercolor art of a mother Brachiosaurus, baby Brachiosaurus, and baby Triceratops sheltering warmly inside a cozy rocky cavern looking out at gentle rain falling over the lush green valley, faceless characters without eyes',
        audioUrl: '/audio/storybook/dino-kecil-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🌅',
        secondaryEmojis: ['🌈', '🦕', '💖'],
        bgGradient: 'from-orange-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Senja Indah & Hati yang Penuh Syukur',
        sceneBadge: 'Alhamdulillaahi Rabbil Aalamiin!',
        narrationText:
          'Hujan pun reda, menyisakan langit senja keemasan dengan pelangi lembut di kejauhan. Lembah hijau tampak semakin segar dan bersih. Bree dan Tiko berpelukan gembira sebelum pulang, bersyukur kepada Allah atas persahabatan dan nikmat hari ini.',
        interactivePrompt:
          'Sebelum tidur atau mengakhiri hari, yuk ucapkan syukur atas semua kebaikan hari ini: "Alhamdulillaahi Rabbil Aalamiin!"',
        imageUrl: '/images/stories/dino-kecil-p6.webp',
        imagePromptHint:
          'Studio Ghibli watercolor storybook illustration at golden sunset after rain, a mother and baby Brachiosaurus with a baby Triceratops standing peacefully on a flower-filled hill overlooking a misty valley and faint rainbow, faceless characters without eyes',
        audioUrl: '/audio/storybook/dino-kecil-p6.mp3',
      },
    ],
  },

  // ===========================================================================
  // CERITA 4: NADINE & PETUALANGAN MALAM PENUH CAHAYA (6 HALAMAN)
  // ===========================================================================
  {
    id: 'nadine-petualangan-malam',
    title: 'Nadine & Petualangan Malam Penuh Cahaya',
    subtitle: 'Berani Tidak Takut Gelap & Mengagumi Alam Semesta',
    category: 'sains',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '6 Menit',
    coverEmoji: '🌙',
    coverGradient: 'from-[#1E293B] via-[#2A3F5F] to-[#3B5B82]',
    moralLesson:
      'Gelapnya malam bukanlah sesuatu yang menakutkan karena Allah selalu menjaga kita. Setiap hewan malam, bulan, bintang, dan planet memiliki tugas dan keindahannya sendiri sebagai tanda kebesaran Allah.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🌌',
        secondaryEmojis: ['👧', '👨', '✨'],
        bgGradient: 'from-indigo-950/10 via-[#FAF8F4] to-sky-50/60',
        title: 'Melangkah Berani Bersama Ayah di Senja Malam',
        sceneBadge: 'Bismillah... Aku Berani!',
        narrationText:
          'Saat matahari terbenam dan bayangan malam mulai turun, Nadine menggenggam erat tangan Ayah di halaman rumah. Dulu Nadine sedikit ragu saat gelap datang, tetapi Ayah berbisik lembut: "Malam itu indah, Nak. Allah menciptakan malam untuk beristirahat dan memunculkan cahaya-cahaya istimewa." Sambil membaca Bismillah, Nadine melangkah penuh berani.',
        interactivePrompt:
          'Saat suasana mulai gelap, apa yang bisa kita ucapkan agar hati terasa tenang dan berani? Yuk ucapkan: "Bismillahirrahmanirrahim!"',
        imageUrl: '/images/stories/nadine-petualangan-malam-p1.webp',
        imagePromptHint:
          'Studio Ghibli inspired watercolor storybook illustration of a young girl named Nadine holding her father hand walking out into a peaceful garden at twilight, soft lantern glow, faceless stylized characters without eyes, gentle painterly texture',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🪲',
        secondaryEmojis: ['✨', '🌿', '💛'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Lentera Kecil Kunang-Kunang di Semak',
        sceneBadge: 'Klip... Klip... Cahaya Hangat!',
        narrationText:
          'Di dekat semak dan pepohonan rimbun, cahaya kuning kecil berkedip-kedip menari di udara. Itu kunang-kunang! Tubuh kecil mereka bisa memancarkan cahaya sendiri di tengah gelap. Nadine tersenyum kagum karena gelapnya malam justru membuat cahaya kunang-kunang terlihat begitu terang dan indah.',
        interactivePrompt:
          'Coba gerakkan jari-jarimu seperti kunang-kunang yang berkedip pelan di udara: "Klip... klip... bersinar!"',
        imageUrl: '/images/stories/nadine-petualangan-malam-p2.webp',
        imagePromptHint:
          'Studio Ghibli style watercolor illustration of a little girl and her father watching glowing golden fireflies dancing above green bushes and grass at night, soft warm light, faceless characters without eyes, dreamy storybook art',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🦇',
        secondaryEmojis: ['🦉', '🌲', '🌙'],
        bgGradient: 'from-slate-100 via-[#FAF8F4] to-indigo-50/60',
        title: 'Kelelawar Gesit & Burung Hantu Bijak',
        sceneBadge: 'Wush... Hoot-Hoot... Tenang!',
        narrationText:
          'Di atas pepohonan, kelelawar terbang lincah mencari buah dan serangga dengan panduan suara pantulannya, sementara seekor burung hantu bertengger tenang dengan penglihatan tajam di malam hari. Ayah menjelaskan bahwa hewan-hewan ini tidak takut gelap karena memang diciptakan Allah untuk aktif di malam hari.',
        interactivePrompt:
          'Suara apa yang biasa terdengar dari burung hantu di malam hari? Yuk tirukan pelan-pelan: "Huuu... huuu..."',
        imageUrl: '/images/stories/nadine-petualangan-malam-p3.webp',
        imagePromptHint:
          'Studio Ghibli watercolor storybook art of a little girl and her father looking up at a calm owl perched on a tree branch and bats gliding gently across a moonlit sky over forest trees, faceless characters without eyes',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🌕',
        secondaryEmojis: ['☁️', '🌊', '🤍'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-indigo-100/60',
        title: 'Bulan Bersinar Lembut Menyinari Bumi',
        sceneBadge: 'MasyaAllah, Indahnya Rembulan!',
        narrationText:
          'Nadine mendongak ke langit dan melihat bulan bersinar lembut, memantulkan cahaya hangat ke awan tipis dan pepohonan. Bulan tidak menyilaukan seperti matahari di siang hari, melainkan memberi ketenangan agar bumi terasa teduh dan damai.',
        interactivePrompt:
          'Kalau kamu melihat bulan di langit malam, kata pujian apa yang indah untuk diucapkan? Yuk ucapkan: "MasyaAllah!"',
        imageUrl: '/images/stories/nadine-petualangan-malam-p4.webp',
        imagePromptHint:
          'Studio Ghibli style watercolor illustration of a luminous full moon shining softly through wispy clouds over a quiet meadow where a girl and her father stand admiring the night sky, faceless characters without eyes',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '⭐',
        secondaryEmojis: ['🪐', '🌌', '🔭'],
        bgGradient: 'from-indigo-50 via-[#FAF8F4] to-purple-50/60',
        title: 'Gugusan Bintang & Planet di Angkasa Luas',
        sceneBadge: 'Subhanallah, Luasnya Semesta!',
        narrationText:
          'Semakin lama memandang ke atas, semakin banyak gugusan bintang berkelap-kelip seperti taburan mutiara. Ayah juga bercerita tentang planet-planet yang berputar teratur pada garis edarnya di angkasa raya—seperti Saturnus dengan cincin indahnya—semuanya berjalan tertib atas izin dan pengaturan Allah.',
        interactivePrompt:
          'Coba sebutkan: benda langit apa saja yang tadi Nadine lihat di angkasa malam? (Bulan, bintang, dan planet!)',
        imageUrl: '/images/stories/nadine-petualangan-malam-p5.webp',
        imagePromptHint:
          'Studio Ghibli inspired watercolor illustration of a starry night sky with sparkling constellations and a distant ringed planet softly visible in the cosmos above a girl and her father on a gentle hill, faceless characters without eyes',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🏡',
        secondaryEmojis: ['💖', '🌙', '🤲'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-indigo-50/70',
        title: 'Hati Berani & Penuh Syukur Menjelang Tidur',
        sceneBadge: 'Alhamdulillaahi Rabbil Aalamiin!',
        narrationText:
          'Kini gelap malam tidak lagi membuat Nadine takut. Ia tahu bahwa di setiap gelap selalu ada cahaya, penjagaan, dan keajaiban ciptaan Allah. Sebelum kembali ke kamar dan beristirahat, Nadine memeluk Ayah sambil bersyukur dengan hati yang hangat dan berani.',
        interactivePrompt:
          'Yuk ucapkan syukur atas semua keindahan malam dan keberanian hari ini: "Alhamdulillaahi Rabbil Aalamiin!"',
        imageUrl: '/images/stories/nadine-petualangan-malam-p6.webp',
        imagePromptHint:
          'Studio Ghibli watercolor storybook illustration of a girl and her father walking peacefully back toward a warm cozy house porch under a starry moonlit sky, soft golden windows, faceless characters without eyes',
        audioUrl: '/audio/storybook/nadine-petualangan-malam-p6.mp3',
      },
    ],
  },

  // ===========================================================================
  // CERITA 5: NADINE & AYAH BELAJAR MENANAM DI HALAMAN RUMAH (6 HALAMAN)
  // ===========================================================================
  {
    id: 'nadine-berkebun',
    title: 'Nadine & Ayah Belajar Menanam di Halaman Rumah',
    subtitle: 'Merawat Bumi, Menyayangi Makhluk Hidup & Bersyukur',
    category: 'sains',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🌱',
    coverGradient: 'from-[#2D5A27] via-[#4C7C44] to-[#74A566]',
    moralLesson:
      'Sabar merawat, menyayangi makhluk hidup, dan selalu bersyukur akan membuat usaha kita berbuah manis.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🪴',
        secondaryEmojis: ['🦋', '🦗', '☀️'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Menyiapkan Media Tanam di Halaman Rumah',
        sceneBadge: 'Bismillah... Yuk Menanam!',
        narrationText:
          'Pagi yang cerah menyambut Nadine dan Ayah di halaman rumah. Di atas tikar kecil dan meja kayu, mereka mulai menyiapkan media tanam: mencampur tanah subur, kompos, dan sekop kecil ke dalam pot-pot tanah liat. Di sela kesibukan mereka, kupu-kupu menari pelan dan seekor belalang hijau mengintip dari balik daun. Nadine tersenyum senang karena belajar merawat bumi bersama Ayah terasa begitu seru.',
        interactivePrompt:
          'Coba tebak, hewan kecil apa saja yang ada di dekat Nadine dan Ayah pada gambar ini? Yuk tunjuk kupu-kupunya, lalu tirukan gerakan sayapnya pelan-pelan ya!',
        imageUrl: '/images/stories/nadine-berkebun-p1.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache and textured digital art style, soft pastel gradients, rounded simplified faceless characters without eyes or nose details, Nadine and her father kneeling beside a small wooden table and sacks of soil and compost in a sunny front yard with butterflies and a green grasshopper, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🚿',
        secondaryEmojis: ['🌱', '🦋', '🦗'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Menebar Benih & Menyiram Penuh Kasih',
        sceneBadge: 'Kricik... Kricik... Segar!',
        narrationText:
          'Setelah tanah subur dan kompos siap di dalam pot, Nadine dan Ayah menebar benih-benih kecil dengan hati-hati lalu menyiramnya perlahan menggunakan gembor perak. Butiran air berkilau tertimpa sinar matahari pagi, seolah menyapa tunas-tunas yang mulai mengintip. Kupu-kupu berterbangan di sekitar bunga, sementara belalang hijau ikut memperhatikan dari balik daun.',
        interactivePrompt:
          'Coba tirukan suara air yang menyiram tanaman pelan-pelan: "Kricik... kricik..." Menurut Adik, setelah disiram, apa yang dibutuhkan tanaman agar tumbuh subur?',
        imageUrl: '/images/stories/nadine-berkebun-p2.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and her father in the sunny front yard gently watering freshly planted terracotta pots and seedlings with a silver watering can, soft droplets, butterflies, and a green grasshopper on a leaf, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🌿',
        secondaryEmojis: ['🪵', '🦋', '🦗'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-teal-50/60',
        title: 'Pindah Tanam Penuh Hati-Hati',
        sceneBadge: 'MasyaAllah, Akarnya Kuat!',
        narrationText:
          'Beberapa hari kemudian, benih-benih itu sudah tumbuh menjadi bibit hijau yang kuat. Kini saatnya pindah tanam! Dengan sangat hati-hati agar akarnya tidak terluka, Nadine memindahkan bibit ke pot tanah liat yang lebih besar, sementara Ayah menggali lubang di kotak kayu menggunakan sekop kecil. Kupu-kupu menari di atas bunga dan belalang hijau ikut mengawasi dari balik daun.',
        interactivePrompt:
          'Menurut Adik, kenapa kita harus berhati-hati saat memindahkan bibit tanaman? Yuk ikut ucapkan: "MasyaAllah, akarnya kuat sekali!"',
        imageUrl: '/images/stories/nadine-berkebun-p3.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and her father transplanting young green seedlings carefully from small pots into larger terracotta pots and a raised wooden planter box with a small trowel, butterflies, and a green grasshopper, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🦋',
        secondaryEmojis: ['🦗', '🌸', '💛'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/60',
        title: 'Bermain Bersama Kupu-Kupu & Belalang',
        sceneBadge: 'Lembut & Menyayangi Makhluk!',
        narrationText:
          'Setelah tanaman tertanam rapi, Nadine dan Ayah beristirahat sejenak sambil bermain di halaman. Kupu-kupu berwarna-warni menari riang di sekitar tangan Nadine, sementara seekor belalang hijau melompat ramah di dekat pot tanah liat dan kotak kayu. Ayah berpesan agar mereka selalu menyayangi makhluk hidup tanpa menyakiti sayap atau kakinya.',
        interactivePrompt:
          'Yuk hitung bersama, ada berapa kupu-kupu yang menari di dekat Nadine? Dan ingat, saat bermain dengan hewan kecil, kita harus lembut ya!',
        imageUrl: '/images/stories/nadine-berkebun-p4.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and her father joyfully playing in the sunny front yard garden with colorful butterflies fluttering around Nadine hands and a green grasshopper hopping near planted pots, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '✂️',
        secondaryEmojis: ['🌺', '🦋', '🦗'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Merawat Tunas yang Mulai Tumbuh Subur',
        sceneBadge: 'MasyaAllah, Subur Sekali!',
        narrationText:
          'Hari demi hari berlalu, tanaman di pot tanah liat dan kotak kayu tumbuh semakin tinggi dan rimbun. Nadine memeriksa daun-daun hijau dengan penuh rasa ingin tahu, sementara Ayah memangkas daun kering dengan gunting kecil agar tanaman tetap sehat. Kupu-kupu beterbangan di sekitar bunga-bunga yang mekar, dan seekor belalang hijau ikut beristirahat di balik daun.',
        interactivePrompt:
          'Coba perhatikan, apa yang sedang dilakukan Ayah pada tanaman itu? Betul, merapikan daun kering supaya tanaman makin sehat! Yuk kita ucapkan: "MasyaAllah, subur sekali!"',
        imageUrl: '/images/stories/nadine-berkebun-p5.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and her father tending taller thriving green plants and blooming flowers in terracotta pots and wooden planter box, pruning a dry leaf with small scissors, butterflies, and a green grasshopper, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🧺',
        secondaryEmojis: ['🍅', '🥬', '🤲'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Panen Penuh Syukur di Halaman Rumah',
        sceneBadge: 'Alhamdulillaahi Rabbil Aalamiin!',
        narrationText:
          'Tibalah hari yang paling dinantikan! Sayuran hijau, tomat segar, dan bunga-bunga bermekaran siap dipanen. Nadine memegang keranjang anyaman penuh hasil panen dengan wajah berseri, sementara Ayah memetik daun segar dari kotak kayu. Kupu-kupu ikut menari merayakan panen, dan belalang hijau tampak damai di balik daun.',
        interactivePrompt:
          'Yuk ucapkan syukur bersama-sama: "Alhamdulillaahi Rabbil Aalamiin!" Menurut Adik, apa yang paling seru dari belajar menanam bersama Ayah?',
        imageUrl: '/images/stories/nadine-berkebun-p6.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and her father harvesting fresh green vegetables, tomatoes, and blooming flowers into a woven basket beside a wooden planter box in golden afternoon sunlight, butterflies, and a green grasshopper, no text',
        audioUrl: '/audio/storybook/nadine-berkebun-p6.mp3',
      },
    ],
  },
  // ===========================================================================
  // CERITA 6: KANCIL & PAK TANI: BELAJAR MEMINTA IZIN (6 HALAMAN)
  // ===========================================================================
  {
    id: 'kancil-pak-tani',
    title: 'Kancil & Pak Tani: Belajar Meminta Izin',
    subtitle: 'Kisah Jujur, Amanah & Menghargai Hasil Kerja Keras',
    category: 'fabel',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🥒',
    coverGradient: 'from-[#2F5D3A] via-[#4C7F52] to-[#7BA56E]',
    moralLesson:
      'Mengambil milik orang lain tanpa izin adalah perbuatan yang tidak baik. Dengan jujur, meminta izin secara sopan, dan mau membantu, Allah akan memberi rezeki yang berkah serta teman yang menyayangi kita.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🥒',
        secondaryEmojis: ['☀️', '🌾', '🦌'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Kebun Mentimun Hijau di Tepi Hutan',
        sceneBadge: 'MasyaAllah, Segarnya!',
        narrationText:
          'Di pinggir hutan yang asri, terdapat kebun mentimun milik Pak Tani yang dirawat dengan penuh kesabaran. Pagi itu, Kiki si Kancil berjalan melintasi pagar bambu sambil perutnya berbunyi lapar. Melihat deretan mentimun hijau yang ranum dan segar, Kiki berhenti sejenak dan menatap kebun itu dengan kagum.',
        interactivePrompt:
          'Saat melewati kebun milik orang lain yang sedang berbuah, bolehkah kita langsung memetiknya? Yuk jawab bersama!',
        imageUrl: '/images/stories/kancil-pak-tani-p1.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache and textured digital art style, soft pastel gradients, rounded simplified faceless characters without eyes or nose details, a cute little brown mouse deer (kancil) standing outside a bamboo fence admiring a lush Indonesian rural cucumber garden at sunny morning, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🤔',
        secondaryEmojis: ['🪵', '🌿', '⚠️'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Tergoda & Mengingat Pesan Kebaikan',
        sceneBadge: 'Ssttt... Tahan Diri!',
        narrationText:
          'Kiki sempat tergoda untuk menyelinap masuk lewat celah pagar bambu. Namun langkahnya terhenti ketika ia teringat nasihat Ibunya: "Mengambil barang milik orang lain tanpa izin itu tidak disukai Allah." Kiki menarik napas pelan, lalu memilih mundur dan mencari Pak Tani yang sedang merapikan gubuk kayu di ujung kebun.',
        interactivePrompt:
          'Bagus sekali Kiki menahan diri! Kalau kita ingin sesuatu milik teman atau orang lain, kita harus melakukan apa dulu?',
        imageUrl: '/images/stories/kancil-pak-tani-p2.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the little brown kancil pausing thoughtfully outside the bamboo fence of a cucumber garden, looking toward a traditional Indonesian wooden hut (gubuk) in the distance under soft morning light, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🙏',
        secondaryEmojis: ['👨‍🌾', '👒', '💬'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Menyapa & Meminta Izin dengan Sopan',
        sceneBadge: 'Assalamu’alaikum, Pak Tani!',
        narrationText:
          'Dengan langkah tenang dan sopan, Kiki mendekati gubuk bambu. "Assalamu’alaikum, Pak Tani," sapanya ramah. Pak Tani yang mengenakan caping tersenyum hangat menjawab salamnya. Kiki lalu berkata jujur bahwa ia lapar dan ingin meminta izin, bukan mengambil diam-diam.',
        interactivePrompt:
          'Yuk tirukan cara Kiki menyapa dengan sopan: "Assalamu’alaikum, Pak Tani. Bolehkah saya meminta izin?"',
        imageUrl: '/images/stories/kancil-pak-tani-p3.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, a kind Indonesian farmer wearing a woven conical hat (caping) and earth-toned clothes greeting the polite little kancil in front of a small bamboo garden hut, warm welcoming atmosphere, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🤝',
        secondaryEmojis: ['🐦', '🧺', '💪'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Membantu Menjaga Kebun dari Burung Pipit',
        sceneBadge: 'Satu, Dua, Tiga... Semangat!',
        narrationText:
          'Pak Tani sangat senang melihat kejujuran Kiki. Ia pun mengajak Kiki bekerja sama: "Bagaimana kalau Kiki bantu merapikan ranting dan menghalau burung pipit yang hinggap di daun?" Dengan riang, Kiki berlari lincah di antara bedengan mentimun sambil menggoyangkan lonceng bambu kecil hingga burung-burung terbang menjauh.',
        interactivePrompt:
          'Coba gerakkan tanganmu seolah menggoyangkan lonceng bambu: "Klinting... klinting!" Wah, seru sekali membantu Pak Tani!',
        imageUrl: '/images/stories/kancil-pak-tani-p4.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the joyful kancil helping the farmer inside the lush cucumber garden, gently shooing away small sparrows flying above green vines while the farmer tends plants nearby with a woven basket, sunny daytime, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '🎁',
        secondaryEmojis: ['🥒', '😊', '🌿'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/60',
        title: 'Hadiah Manis untuk Anak yang Amanah',
        sceneBadge: 'Terima Kasih, Pak Tani!',
        narrationText:
          'Saat matahari mulai condong ke barat, pekerjaan mereka pun selesai. Pak Tani memetik beberapa buah mentimun hijau yang paling segar dan menyerahkannya di dalam keranjang anyaman kecil untuk Kiki. Kiki menerimanya dengan kedua kaki depan sambil mengucapkan terima kasih dengan penuh rasa hormat.',
        interactivePrompt:
          'Kalau ada yang memberi kita hadiah atau makanan, ucapan apa yang harus kita sampaikan? Betul: "Jazakallahu khairan" atau "Terima kasih!"',
        imageUrl: '/images/stories/kancil-pak-tani-p5.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the Indonesian farmer in a caping handing a small woven bamboo basket filled with fresh green cucumbers to the grateful little kancil near the wooden hut at golden afternoon, soft warm light, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🌅',
        secondaryEmojis: ['🦌', '💖', '🤲'],
        bgGradient: 'from-orange-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Pulang Membawa Berkah & Rasa Syukur',
        sceneBadge: 'Alhamdulillaahi Rabbil Aalamiin!',
        narrationText:
          'Kiki melangkah pulang menuju hutan dengan hati yang lega dan gembira. Tidak hanya kenyang, ia juga mendapatkan sahabat baru dan merasakan betapa nikmatnya rezeki yang didapat dengan cara jujur dan halal. Sebelum makan bersama keluarganya, Kiki tak lupa membaca Bismillah dan bersyukur kepada Allah.',
        interactivePrompt:
          'Yuk ucapkan syukur bersama-sama: "Alhamdulillaahi Rabbil Aalamiin!" Apa sifat baik Kiki yang ingin Adik tiru hari ini?',
        imageUrl: '/images/stories/kancil-pak-tani-p6.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the happy kancil carrying a small basket of fresh cucumbers walking along a grassy path back toward the peaceful green forest at warm golden sunset, waving back to the farmer in the distance, no text',
        audioUrl: '/audio/storybook/kancil-pak-tani-p6.mp3',
      },
    ],
  },
  // ===========================================================================
  // CERITA 7: SEMUT & BELALANG: IKHTIAR SEBELUM MUSIM HUJAN (6 HALAMAN)
  // ===========================================================================
  {
    id: 'semut-belalang',
    title: 'Semut & Belalang: Ikhtiar Sebelum Musim Hujan',
    subtitle: 'Kisah Kerja Keras, Disiplin Waktu & Saling Berbagi',
    category: 'fabel',
    ageRange: 'Usia 3–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '🐜',
    coverGradient: 'from-[#8A5A32] via-[#B4783E] to-[#D9A760]',
    moralLesson:
      'Berusaha dan bersiap-siap sebelum datangnya kesulitan adalah tanda anak yang bijak. Jangan suka menunda pekerjaan, dan tetaplah mau berbagi kebaikan kepada teman yang sedang kesusahan.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🐜',
        secondaryEmojis: ['☀️', '🌾', '🍃'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/70',
        title: 'Barisan Semut di Taman Tropis',
        sceneBadge: 'Satu, Dua... Angkat Bersama!',
        narrationText:
          'Di sebuah taman hijau yang hangat saat musim kemarau, tampak barisan semut kecil berjalan rapi. Sejak pagi, mereka bergotong royong mengumpulkan biji-bijian dan remah makanan menuju sarang di bawah akar pohon. Mereka tahu, sebentar lagi musim hujan akan datang dan jalanan taman akan menjadi becek.',
        interactivePrompt:
          'Coba lihat semut-semut kecil itu! Mereka bekerja bersama-sama dengan rapi. Kalau di rumah, pekerjaan apa yang seru dilakukan bersama?',
        imageUrl: '/images/stories/semut-belalang-p1.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache and textured digital art style, soft pastel gradients, rounded simplified faceless characters, a neat line of cute little brown ants carrying tiny grains and seeds along a sunny tropical Indonesian garden path toward a cozy tree-root mound under warm golden morning sky, no text',
        audioUrl: '/audio/storybook/semut-belalang-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '🦗',
        secondaryEmojis: ['🎵', '🌿', '😄'],
        bgGradient: 'from-lime-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Belalang yang Suka Menunda',
        sceneBadge: 'Nanti Saja Ah...',
        narrationText:
          'Di atas daun pandan yang teduh, Bela si Belalang hijau asyik bersantai sambil menggesek kakinya mengeluarkan bunyi riang. Melihat semut yang sibuk, Bela berkata, "Buat apa buru-buru? Matahari masih terang kok! Nanti saja mengumpulkan makanannya." Semut pun mengingatkan dengan lembut agar Bela mulai bersiap sebelum hujan turun.',
        interactivePrompt:
          'Menurut Adik-adik, apakah baik kalau kita suka menunda-nunda pekerjaan dengan berkata "nanti saja"? Yuk jawab bersama!',
        imageUrl: '/images/stories/semut-belalang-p2.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, a relaxed green grasshopper lounging happily on a wide tropical pandan leaf in a sunny garden, watching the hardworking brown ants pass below carrying seeds, warm pastel daylight, no text',
        audioUrl: '/audio/storybook/semut-belalang-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🌧️',
        secondaryEmojis: ['☁️', '💨', '🍂'],
        bgGradient: 'from-slate-100 via-[#F4F6F8] to-sky-100/70',
        title: 'Musim Hujan pun Tiba',
        sceneBadge: 'Tik... Tik... Byur!',
        narrationText:
          'Hari berganti hari, awan gelap mulai berkumpul di langit. Tak lama kemudian, hujan deras turun membasahi seluruh taman! Daun-daun basah kuyup dan tanah berubah menjadi genangan air. Bela si Belalang kedinginan dan perutnya mulai lapar karena tidak ada lagi biji kering yang bisa dicari di luar.',
        interactivePrompt:
          'Coba dengarkan suara hujan: "Tik... tik... tik!" Kalau hujan deras turun di luar, bagaimana perasaan Bela sekarang?',
        imageUrl: '/images/stories/semut-belalang-p3.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, gentle tropical rain falling over the lush garden, muted cool blue-grey pastel sky, the little green grasshopper shivering slightly while sheltering under a big drooping taro leaf surrounded by puddles, no text',
        audioUrl: '/audio/storybook/semut-belalang-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🚪',
        secondaryEmojis: ['🏠', '🐜', '🙏'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Mengetuk Pintu Sarang Semut',
        sceneBadge: 'Assalamu’alaikum, Semut...',
        narrationText:
          'Dengan langkah pelan, Bela berjalan menuju akar pohon beringin dan mengetuk pintu sarang semut. "Assalamu’alaikum, Semut. Maafkan aku dulu tidak mendengar nasihatmu. Bolehkah aku berteduh sebentar?" Semut membukakan pintu dengan ramah dan segera mengajak Bela masuk ke dalam rumah yang hangat.',
        interactivePrompt:
          'Wah, baik sekali ya Semut mau membukakan pintu! Bela juga berani meminta maaf karena kesalahannya.',
        imageUrl: '/images/stories/semut-belalang-p4.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the wet little green grasshopper politely knocking at the cozy round wooden doorway of the ants underground home beneath gnarled tree roots, a kind brown ant welcoming him in as soft rain falls outside, warm lantern glow from inside, no text',
        audioUrl: '/audio/storybook/semut-belalang-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '🥣',
        secondaryEmojis: ['🤝', '💖', '✨'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-orange-50/60',
        title: 'Hangatnya Berbagi Makanan',
        sceneBadge: 'MasyaAllah, Baik Sekali!',
        narrationText:
          'Bukannya mengejek, para semut justru membagikan biji-bijian hangat yang telah mereka simpan selama musim kemarau. Sambil makan bersama, Bela merasa sangat bersyukur dan berterima kasih. Ia belajar dua hal besar hari itu: pentingnya berusaha lebih awal dan indahnya saling membantu saat teman kesulitan.',
        interactivePrompt:
          'Siapa yang suka berbagi makanan atau mainan dengan teman? Kalau ada teman yang kesulitan, kita sebaiknya membantu ya!',
        imageUrl: '/images/stories/semut-belalang-p5.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, inside the warm cozy earthen burrow of the ants lit by soft amber light, the friendly brown ants sharing small wooden bowls of seeds and grains with the grateful green grasshopper, heartwarming atmosphere, no text',
        audioUrl: '/audio/storybook/semut-belalang-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🌈',
        secondaryEmojis: ['☀️', '🐜', '🦗'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/70',
        title: 'Bekerja Sama Saat Cerah Kembali',
        sceneBadge: 'Alhamdulillah, Semangat Baru!',
        narrationText:
          'Ketika hujan reda dan matahari kembali bersinar cerah, Bela tidak lagi bermalas-malasan. Ia mengajak para semut mengumpulkan makanan bersama-sama sambil tetap bernyanyi riang di sela waktu istirahat. Kini mereka menjadi sahabat baik yang selalu bersiap dan saling mengingatkan dalam kebaikan.',
        interactivePrompt:
          'Yuk ucapkan syukur bersama: "Alhamdulillah!" Pekerjaan apa yang akan Adik lakukan hari ini tanpa ditunda-tunda?',
        imageUrl: '/images/stories/semut-belalang-p6.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, a bright sunny morning after the rain with a soft pastel rainbow in the distance, the green grasshopper happily working alongside the brown ants carrying seeds together in the fresh green tropical garden, no text',
        audioUrl: '/audio/storybook/semut-belalang-p6.mp3',
      },
    ],
  },

  // ===========================================================================
  // CERITA 8: NADINE, NOURA & 3 KATA AJAIB (6 HALAMAN)
  // ===========================================================================
  {
    id: 'nadine-noura-kata-ajaib',
    title: 'Nadine, Noura & 3 Kata Ajaib',
    subtitle: 'Belajar Maaf, Tolong & Terima Kasih Bersama Kakak-Adik',
    category: 'adab',
    ageRange: 'Usia 2–9 Tahun',
    durationLabel: '5 Menit',
    coverEmoji: '💖',
    coverGradient: 'from-[#9D5C63] via-[#C17C74] to-[#E3A69A]',
    moralLesson:
      'Tiga kata ajaib—Maaf, Tolong, dan Terima Kasih—membuat hati menjadi lembut, bermain terasa lebih nyaman, dan kasih sayang kakak-adik semakin erat.',
    pages: [
      {
        pageNumber: 1,
        illustrationEmoji: '🧱',
        secondaryEmojis: ['👧', '🧒', '☀️'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-rose-50/60',
        title: 'Menara Balok di Pagi Hari',
        sceneBadge: 'Bismillah... Yuk Main!',
        narrationText:
          'Pagi yang cerah di ruang tengah rumah, Nadine dan Noura sedang asyik bermain balok kayu warna-warni. Dengan penuh semangat, Nadine menyusun balok satu per satu hingga menjadi menara yang tinggi sekali. Noura yang duduk di dekatnya tampak takjub melihat menara buatan Kakak Nadine.',
        interactivePrompt:
          'Coba lihat, warna balok apa saja yang sedang disusun Nadine? Yuk kita hitung bersama dari satu sampai lima!',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p1.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache and textured digital art style, soft pastel gradients, rounded simplified faceless characters without eyes or nose details, two Indonesian sisters Nadine (older) and Noura (younger) sitting on a cozy woven rug in a sunlit living room building a tall colorful wooden block tower, warm homey atmosphere, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p1.mp3',
      },
      {
        pageNumber: 2,
        illustrationEmoji: '💥',
        secondaryEmojis: ['😮', '🧸', '💛'],
        bgGradient: 'from-rose-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Ups! Menaranya Tergoyang',
        sceneBadge: 'Bruk... Ups, Tidak Sengaja!',
        narrationText:
          'Saat Noura menggeser tubuhnya untuk mengambil boneka kecil, lengannya tidak sengaja menyenggol menara balok Nadine. Bruk! Balok-balok itu pun jatuh berserakan di atas karpet. Noura terkejut dan wajahnya mulai cemberut karena takut Kakak Nadine akan marah.',
        interactivePrompt:
          'Wah, menaranya roboh karena tidak sengaja! Kalau kamu jadi Nadine, kira-kira bagaimana sebaiknya kita bersikap?',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p2.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the colorful wooden block tower tumbling down onto the living room rug as little sister Noura accidentally bumps it while reaching for a plush toy, older sister Nadine looking surprised but gentle, soft pastel daylight, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p2.mp3',
      },
      {
        pageNumber: 3,
        illustrationEmoji: '🙏',
        secondaryEmojis: ['🤍', '🤗', '✨'],
        bgGradient: 'from-sky-50 via-[#FAF8F4] to-emerald-50/60',
        title: 'Kata Ajaib Pertama: Maaf',
        sceneBadge: 'Maaf ya, Kakak Nadine...',
        narrationText:
          'Nadine menarik napas pelan agar hatinya tetap tenang. Ia tidak marah dan tidak berteriak. Dengan lembut, Nadine memeluk Noura. Noura pun berani mengucapkan kata ajaib pertama: "Maaf ya, Kakak Nadine, Noura tidak sengaja." Nadine tersenyum dan menjawab, "Iya Dik, Kakak maafkan."',
        interactivePrompt:
          'Yuk ucapkan kata ajaib pertama bersama-sama dengan lembut: "Maaf ya, aku tidak sengaja." Hebat sekali!',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p3.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, older sister Nadine gently hugging little sister Noura on the cozy rug next to scattered wooden blocks, warm forgiving gesture, calm pastel tones, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p3.mp3',
      },
      {
        pageNumber: 4,
        illustrationEmoji: '🤝',
        secondaryEmojis: ['🧺', '🧱', '💪'],
        bgGradient: 'from-emerald-50 via-[#FAF8F4] to-amber-50/60',
        title: 'Kata Ajaib Kedua: Tolong',
        sceneBadge: 'Tolong Bantu ya, Dik!',
        narrationText:
          'Kini saatnya merapikan dan membangun kembali bersama-sama. Nadine mengucapkan kata ajaib kedua dengan sopan: "Noura, tolong ambilkan balok yang berwarna biru ya." Dengan senang hati, Noura mengambil balok biru dan balok kuning lalu menyerahkannya kepada Kakak Nadine.',
        interactivePrompt:
          'Kalau kita butuh bantuan ayah, ibu, kakak, atau adik, kata ajaib apa yang harus diucapkan? Betul sekali: "Tolong!"',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p4.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and Noura smilingly working together on the living room rug picking up scattered wooden blocks and passing a blue block neatly to rebuild, soft sunny morning light, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p4.mp3',
      },
      {
        pageNumber: 5,
        illustrationEmoji: '🌟',
        secondaryEmojis: ['🏰', '😊', '💖'],
        bgGradient: 'from-amber-50 via-[#FAF8F4] to-yellow-50/60',
        title: 'Kata Ajaib Ketiga: Terima Kasih',
        sceneBadge: 'Terima Kasih, Noura!',
        narrationText:
          'Tidak lama kemudian, menara balok yang baru sudah berdiri bahkan lebih kokoh dan indah dari sebelumnya! Nadine memandang adiknya dengan bangga lalu mengucapkan kata ajaib ketiga: "Terima kasih sudah membantu Kakak ya, Noura." Noura pun bertepuk tangan gembira.',
        interactivePrompt:
          'Yuk tirukan kata ajaib ketiga dengan ceria: "Terima kasih!" Wah, hati jadi terasa hangat ya mendengarnya.',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p5.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, the two sisters happily admiring their newly rebuilt tall wooden block castle together on the rug, little sister Noura clapping softly while Nadine gives a gentle thumbs up, cozy joyful atmosphere, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p5.mp3',
      },
      {
        pageNumber: 6,
        illustrationEmoji: '🤲',
        secondaryEmojis: ['🏡', '💖', '🌸'],
        bgGradient: 'from-rose-50 via-[#FAF8F4] to-emerald-50/70',
        title: 'Doa Kebaikan untuk Keluarga',
        sceneBadge: 'Alhamdulillah, Akur Selalu!',
        narrationText:
          'Selesai bermain, Nadine dan Noura duduk manis berdampingan sambil mengangkat tangan. Mereka bersyukur bisa bermain dengan rukun dan saling menyayangi. Bersama-sama, mereka membaca doa kebaikan: "Rabbanaa aatinaa fid-dunyaa hasanah, wa fil-aakhirati hasanah, wa qinaa adzaaban-naar."',
        interactivePrompt:
          'Yuk sebutkan lagi 3 kata ajaib yang kita pelajari hari ini: Maaf, Tolong, dan Terima Kasih! Jangan lupa dipraktikkan di rumah ya.',
        imageUrl: '/images/stories/nadine-noura-kata-ajaib-p6.webp',
        imagePromptHint:
          'Children storybook illustration in flat gouache faceless style, Nadine and Noura sitting side by side peacefully on the sunlit woven rug raising both hands together in a gentle prayer (dua), tidy living room with stacked wooden blocks behind them, soft warm pastel glow, no text',
        audioUrl: '/audio/storybook/nadine-noura-kata-ajaib-p6.mp3',
      },
    ],
  },
];