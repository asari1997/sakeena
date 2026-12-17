export type HobbyCategoryKey =
  | 'berkebun'
  | 'beternak'
  | 'olahraga'
  | 'membaca'
  | 'kriya_diy'
  | 'kuliner_artisan'
  | 'tanaman_hias'
  | 'kreatif_konten';

export interface HobbySupplyPreset {
  name: string;
  unit: string;
  estimatedPrice: number;
  shopeeKeyword: string;
  sustainabilityNote?: string;
}

export interface HobbyGovernancePillars {
  governance: string[]; // Tata kelola, SOP & pembagian peran
  sustainability: string[]; // Keberlanjutan ekosistem, minim limbah & hemat biaya
  continuity: string[]; // Keberlangsungan jangka panjang, regenerasi & mitigasi macet
}

export interface HobbyCategoryDefinition {
  key: HobbyCategoryKey;
  label: string;
  shortDesc: string;
  subId: string; // Sub-ID Shopee Affiliate (sakeena_<subId>)
  badgeBg: string;
  badgeText: string;
  metricLabel: string;
  defaultUnit: string;
  defaultRoutine: string;
  phases: string[];
  pillars: HobbyGovernancePillars;
  quickLogs: Array<{
    label: string;
    type: 'perawatan' | 'panen' | 'latihan';
    placeholderNote: string;
  }>;
  supplyPresets: HobbySupplyPreset[];
}

export const HOBBY_CATEGORIES: Record<HobbyCategoryKey, HobbyCategoryDefinition> = {
  berkebun: {
    key: 'berkebun',
    label: 'Berkebun & Urban Farming',
    shortDesc: 'Sayuran halaman, tanaman buah, hidroponik, dan kebun dapur mandiri',
    subId: 'hobikebun',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    metricLabel: 'Target Panen Bulanan',
    defaultUnit: 'kg',
    defaultRoutine: 'Siram pagi/sore, cek kelembaban media & pupuk organik mingguan',
    phases: [
      '1. Olah Media & Semai',
      '2. Pindah Tanam & Adaptasi',
      '3. Perawatan Vegetatif & Nutrisi',
      '4. Masa Panen & Regenerasi',
    ],
    pillars: {
      governance: [
        'Jadwal siram terjadwal (pagi 06.30 & sore 17.00) dengan pembagian piket keluarga.',
        'Pencatatan tanggal semai, pindah tanam, dan dosis pupuk organik per bedengan/pot.',
        'Inspeksi hama daun setiap 3 hari sekali sebelum menyebar ke tanaman lain.',
      ],
      sustainability: [
        'Olah sisa dapur (kulit buah, sayur, ampas kopi) menjadi kompos & pupuk organik cair (POC).',
        'Gunakan mulsa organik (sekam/daun kering) untuk menekan penguapan air hingga 40%.',
        'Pakai pestisida nabati (bawang putih, mimba, atau sabun kalium) tanpa residu kimia keras.',
      ],
      continuity: [
        'Sisihkan 1–2 buah terbaik tiap siklus panen untuk dipanen bijinya sebagai benih mandiri.',
        'Terapkan rotasi tanaman (daun → buah → umbi/kacang) agar unsur hara tanah tidak jenuh.',
        'Tanam bertahap tiap 2 pekan (succession planting) agar panen dapur tidak terputus.',
      ],
    },
    quickLogs: [
      { label: 'Siram & Cek Kelembaban', type: 'perawatan', placeholderNote: 'Penyiraman rutin pagi/sore & cek drainase' },
      { label: 'Pupuk Organik / POC', type: 'perawatan', placeholderNote: 'Pemberian pupuk kompos / POC & penyiangan gulma' },
      { label: 'Semprot Pestisida Nabati', type: 'perawatan', placeholderNote: 'Pengendalian kutu daun / ulat secara organik' },
      { label: 'Catat Hasil Panen', type: 'panen', placeholderNote: 'Panen sayuran segar untuk stok dapur' },
    ],
    supplyPresets: [
      { name: 'Media Tanam Organik Siap Pakai (Sekam + Kompos)', unit: 'karung', estimatedPrice: 18000, shopeeKeyword: 'media tanam organik siap pakai sekam bakar', sustainabilityNote: 'Dapat dipakai ulang dengan tambahan kompos' },
      { name: 'Pupuk Organik Cair (POC) Sayur & Buah 1L', unit: 'botol', estimatedPrice: 35000, shopeeKeyword: 'pupuk organik cair tanaman sayur buah 1 liter' },
      { name: 'Paket Benih Sayuran Unggul (15 Jenis + Polybag)', unit: 'paket', estimatedPrice: 25000, shopeeKeyword: 'paket benih sayuran lengkap unggul' },
      { name: 'Sprayer Semprotan Tanaman Tekanan 2 Liter', unit: 'pcs', estimatedPrice: 28000, shopeeKeyword: 'semprotan tanaman 2 liter sprayer' },
      { name: 'Tali Ajir & Klip Penyangga Tanaman Rambat', unit: 'set', estimatedPrice: 15000, shopeeKeyword: 'klip penyangga tanaman rambat ajir' },
      { name: 'pH & TDS Meter Digital Air Nutrisi', unit: 'pcs', estimatedPrice: 65000, shopeeKeyword: 'tds ph meter digital hidroponik' },
    ],
  },

  beternak: {
    key: 'beternak',
    label: 'Beternak & Akuakultur',
    shortDesc: 'Ayam petelur rumahan, kolam ikan nila/lele, kelinci, atau burung',
    subId: 'hobiternak',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    metricLabel: 'Target Produksi Bulanan',
    defaultUnit: 'butir',
    defaultRoutine: 'Pakan pagi & sore, ganti air bersih, cek probiotik & alas kandang',
    phases: [
      '1. Sanitasi & Siapkan Kandang/Kolam',
      '2. Adaptasi Bibit & Pakan Awal',
      '3. Pemeliharaan & Produksi Aktif',
      '4. Panen & Peremajaan Siklus',
    ],
    pillars: {
      governance: [
        'SOP pemberian pakan terukur (gram/ekor/hari) untuk mencegah pemborosan dan obesitas ternak.',
        'Log harian jumlah produksi (telur/panen) serta pemantauan nafsu makan dan kesehatan.',
        'Pembersihan tempat minum setiap hari agar bebas lumut dan bakteri patogen.',
      ],
      sustainability: [
        'Sistem alas kandang kering fermentasi (deep litter sekam + probiotik) agar bebas bau & lalat.',
        'Integrasi limbah kolam/kotoran ternak menjadi pupuk cair bagi kebun halaman (zero-waste).',
        'Budidaya pakan alternatif mandiri (azolla, maggot BSF, atau hijauan pekarangan) untuk tekan biaya pakan 30%.',
      ],
      continuity: [
        'Catat umur produktif indukan/petelur dan jadwalkan peremajaan bibit sebelum masa afkir.',
        'Sediakan kotak P3K ternak (probiotik, elektrolit, antiseptik) untuk penanganan dini saat cuaca ekstrem.',
        'Desain kandang/kolam modular yang mudah dibersihkan dalam 15 menit agar tidak melelahkan.',
      ],
    },
    quickLogs: [
      { label: 'Pakan & Air Minum', type: 'perawatan', placeholderNote: 'Pemberian pakan rutin & ganti air minum bersih' },
      { label: 'Probiotik & Alas Kandang', type: 'perawatan', placeholderNote: 'Semprot probiotik & pembersihan area kandang/kolam' },
      { label: 'Panen Telur / Ikan', type: 'panen', placeholderNote: 'Panen telur segar / hasil kolam harian' },
    ],
    supplyPresets: [
      { name: 'Probiotik EM4 Peternakan & Perikanan 1L', unit: 'botol', estimatedPrice: 28000, shopeeKeyword: 'em4 peternakan perikanan 1 liter', sustainabilityNote: 'Menghilangkan bau amonia kandang secara alami' },
      { name: 'Tempat Minum & Pakan Otomatis Unggas', unit: 'set', estimatedPrice: 26000, shopeeKeyword: 'tempat minum ayam otomatis gantung' },
      { name: 'Vitamin & Elektrolit Anti Stres Ternak', unit: 'sachet', estimatedPrice: 15000, shopeeKeyword: 'vitachick vitamin ayam unggas' },
      { name: 'Aerator Pompa Udara Kolam Ikan Hemat Listrik', unit: 'pcs', estimatedPrice: 55000, shopeeKeyword: 'aerator pompa udara kolam ikan 2 lubang' },
      { name: 'Bibit Azolla Microphylla Pakan Hijauan Alami', unit: 'paket', estimatedPrice: 20000, shopeeKeyword: 'bibit azolla microphylla pakan ikan ayam' },
    ],
  },

  olahraga: {
    key: 'olahraga',
    label: 'Olahraga & Kebugaran',
    shortDesc: 'Lari pagi, jalan cepat keluarga, bersepeda, atau latihan kekuatan',
    subId: 'hobiolahraga',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-800',
    metricLabel: 'Target Jarak Mingguan',
    defaultUnit: 'km',
    defaultRoutine: 'Latihan aerobik 3x sepekan + mobilitas & pemulihan otot',
    phases: [
      '1. Bangun Ritme & Adaptasi Sendi',
      '2. Peningkatan Daya Tahan (Base)',
      '3. Konsistensi & Variasi Rute',
      '4. Tantangan Target & Pemulihan',
    ],
    pillars: {
      governance: [
        'Kunci jadwal latihan di kalender pagi sebelum aktivitas kerja/rumah dimulai.',
        'Aturan kenaikan volume maksimal 10% per minggu untuk mencegah cedera lutut/shin splint.',
        'Pemanasan dinamis 5 menit sebelum mulai dan pendinginan 5 menit setelah selesai.',
      ],
      sustainability: [
        'Pilih rute lari/sepeda langsung dari depan rumah (zero-commute) agar hemat waktu dan bebas emisi.',
        'Gunakan botol minum isi ulang (reusable) menggantikan botol plastik sekali pakai.',
        'Rotasi 2 pasang sepatu bila rutin berlari >25 km/minggu agar bantalan busa pulih & awet lebih lama.',
      ],
      continuity: [
        'Terapkan aturan "tidak boleh bolos 2 kali berturut-turut"; cukup jalan cepat 15 menit saat sibuk.',
        'Ganti sepatu lari setiap 600–800 km pemakaian untuk menjaga perlindungan sendi jangka panjang.',
        'Jadwalkan pekan ringan (deload week) setiap minggu ke-4 agar tubuh segar dan tidak jenuh.',
      ],
    },
    quickLogs: [
      { label: 'Catat Sesi Lari / Jalan', type: 'latihan', placeholderNote: 'Lari pagi santai zona nyaman' },
      { label: 'Bersepeda / Kardio', type: 'latihan', placeholderNote: 'Gowes akhir pekan / kardio 40 menit' },
      { label: 'Stretching & Core', type: 'perawatan', placeholderNote: 'Peregangan & penguatan otot kaki/inti' },
    ],
    supplyPresets: [
      { name: 'Kaus Kaki Lari Anti Lepuh (Breathable Cushioned)', unit: 'pasang', estimatedPrice: 29000, shopeeKeyword: 'kaos kaki lari running anti slip tebal' },
      { name: 'Running Waist Bag / Sabuk Lari Anti Guncang', unit: 'pcs', estimatedPrice: 45000, shopeeKeyword: 'tas pinggang lari running belt waterproof' },
      { name: 'Botol Minum Olahraga BPA-Free 750ml', unit: 'pcs', estimatedPrice: 38000, shopeeKeyword: 'botol minum olahraga bpa free 750ml' },
      { name: 'Foam Roller Pemulihan Otot Kaki & Punggung', unit: 'pcs', estimatedPrice: 68000, shopeeKeyword: 'foam roller olahraga pijat otot' },
      { name: 'Matras Olahraga / Yoga TPE Anti Slip 6mm', unit: 'pcs', estimatedPrice: 85000, shopeeKeyword: 'matras yoga tpe anti slip 6mm' },
    ],
  },

  membaca: {
    key: 'membaca',
    label: 'Membaca & Literasi Keluarga',
    shortDesc: 'Target baca buku nonfiksi/fiksi, jurnal ilmu, dan waktu baca anak',
    subId: 'hobibaca',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-800',
    metricLabel: 'Target Halaman Mingguan',
    defaultUnit: 'halaman',
    defaultRoutine: 'Baca minimal 20 menit sebelum tidur tanpa gawai',
    phases: [
      '1. Kurasi Daftar Bacaan',
      '2. Membaca Aktif & Catat Poin',
      '3. Ringkasan & Diskusi Keluarga',
      '4. Arsip & Implementasi Ilmu',
    ],
    pillars: {
      governance: [
        'Sediakan keranjang buku di ruang keluarga dan batasi maksimal 2 buku aktif bersamaan agar tuntas.',
        'Tulis 3 poin pelajaran utama setelah menamatkan satu buku sebagai arsip keluarga.',
        'Sesi baca nyaring (read-aloud) 15 menit bersama anak sebelum tidur.',
      ],
      sustainability: [
        'Prioritaskan peminjaman perpustakaan, tukar buku antar teman, atau beli buku preloved terawat.',
        'Rawat rak buku dengan penyerap lembab agar koleksi buku awet diwariskan ke anak.',
      ],
      continuity: [
        'Selalu bawa 1 buku di tas untuk mengisi waktu tunggu (kereta, antrean) menggantikan scrolling.',
        'Boleh berhenti membaca buku yang tidak relevan setelah 30 halaman dan ganti dengan judul yang lebih bermanfaat.',
      ],
    },
    quickLogs: [
      { label: 'Catat Halaman Dibaca', type: 'latihan', placeholderNote: 'Membaca bab baru & menandai kutipan penting' },
      { label: 'Baca Bersama Anak', type: 'perawatan', placeholderNote: 'Sesi mendongeng / membaca buku cerita anak' },
    ],
    supplyPresets: [
      { name: 'Lampu Baca Jepit LED Rechargeable Warm Light', unit: 'pcs', estimatedPrice: 35000, shopeeKeyword: 'lampu baca buku jepit led rechargeable' },
      { name: 'Sticky Notes Transparan & Pembatas Halaman', unit: 'set', estimatedPrice: 15000, shopeeKeyword: 'sticky notes transparan pembatas buku' },
      { name: 'Book Stand Penyangga Buku Meja Lipat', unit: 'pcs', estimatedPrice: 32000, shopeeKeyword: 'book stand penyangga buku baca' },
      { name: 'Penyerap Lembab Lemari & Rak Buku (Dehumidifier)', unit: 'pcs', estimatedPrice: 14000, shopeeKeyword: 'penyerap lembab lemari anti jamur' },
    ],
  },

  kriya_diy: {
    key: 'kriya_diy',
    label: 'Kriya, 3D Print & DIY Rumah',
    shortDesc: 'Perbaikan rumah, 3D printing, elektronika IoT, dan kerajinan tangan',
    subId: 'hobidiy',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    metricLabel: 'Target Jam Berkarya',
    defaultUnit: 'jam',
    defaultRoutine: 'Kalibrasi alat, rapi meja kerja & dokumentasi desain',
    phases: [
      '1. Desain & Daftar Material (BOM)',
      '2. Fabrikasi / Perakitan',
      '3. Uji Fungsi & Penyempurnaan',
      '4. Dokumentasi & Pemakaian',
    ],
    pillars: {
      governance: [
        'Buat daftar komponen (Bill of Materials) sebelum belanja agar tidak membeli part ganda.',
        'Simpan baut, sensor, dan perkakas kecil dalam kotak berlabel berdasarkan kategori.',
        'Pastikan ventilasi ruangan dan alat pelindung (kacamata/masker) siap saat menyolder atau memotong.',
      ],
      sustainability: [
        'Kumpulkan sisa filamen 3D print, potongan kayu, dan kabel bekas untuk proyek prototipe berikutnya.',
        'Perbaiki perabot rumah tangga yang rusak secara mandiri untuk memperpanjang usia pakai barang.',
      ],
      continuity: [
        'Simpan file desain (STL/CAD/skematik) dalam folder terstruktur agar mudah dicetak ulang jika rusak.',
        'Bersihkan nozzle, mata bor, dan meja kerja 5 menit sebelum menutup sesi agar siap pakai kapan saja.',
      ],
    },
    quickLogs: [
      { label: 'Sesi Perakitan / Printing', type: 'latihan', placeholderNote: 'Mencetak komponen & uji kecocokan dimensi' },
      { label: 'Kalibrasi & Rapikan Alat', type: 'perawatan', placeholderNote: 'Kalibrasi alat & merapikan kotak komponen' },
    ],
    supplyPresets: [
      { name: 'Kotak Organizer Sekat Komponen & Baut 24 Slot', unit: 'pcs', estimatedPrice: 38000, shopeeKeyword: 'kotak organizer komponen sekat 24' },
      { name: 'Filamen 3D Printer PLA+ 1.75mm 1kg', unit: 'roll', estimatedPrice: 145000, shopeeKeyword: 'filamen 3d printer pla plus 1kg' },
      { name: 'Set Obeng Presisi Magnetik 32-in-1 Elektronik', unit: 'set', estimatedPrice: 35000, shopeeKeyword: 'set obeng presisi magnetik 32 in 1' },
      { name: 'Jangka Sorong Digital (Digital Caliper) 150mm', unit: 'pcs', estimatedPrice: 55000, shopeeKeyword: 'jangka sorong digital caliper 150mm' },
    ],
  },

  tanaman_hias: {
    key: 'tanaman_hias',
    label: 'Tanaman Hias & Estetika Teras',
    shortDesc: 'Koleksi aroid, anggrek, kaktus, terarium, dan penataan taman teduh',
    subId: 'hobitanaman',
    badgeBg: 'bg-lime-50',
    badgeText: 'text-lime-800',
    metricLabel: 'Target Perbanyakan / Pot',
    defaultUnit: 'pot',
    defaultRoutine: 'Cek kelembaban media, lap daun & pupuk slow-release bulanan',
    phases: [
      '1. Aklimatisasi & Repotting',
      '2. Stabilisasi Akar & Tunas Baru',
      '3. Pemupukan & Penataan Cahaya',
      '4. Perbanyakan (Propagasi)',
    ],
    pillars: {
      governance: [
        'Kelompokkan tanaman berdasarkan kebutuhan air (siram 2 hari sekali vs seminggu sekali) agar tidak busuk akar.',
        'Cek bagian bawah daun setiap pekan untuk mencegah kutu putih/tungau.',
      ],
      sustainability: [
        'Gunakan campuran media poros lokal (pakis cacah, andam, sekam fermentasi, cocopeat) yang tahan lama.',
        'Gunakan pot terakota atau pot daur ulang yang seragam untuk estetika teras.',
      ],
      continuity: [
        'Lakukan propagasi (stek batang/pisah anakan) sebagai cadangan genetik koleksi favorit.',
        'Ganti media tanam (repotting) tiap 8–12 bulan sekali saat media mulai memadat.',
      ],
    },
    quickLogs: [
      { label: 'Siram & Bersihkan Daun', type: 'perawatan', placeholderNote: 'Penyiraman terukur & lap debu daun' },
      { label: 'Propagasi / Repotting', type: 'panen', placeholderNote: 'Memisahkan anakan tanaman ke pot baru' },
    ],
    supplyPresets: [
      { name: 'Pupuk Slow Release Dekastar (Osmocote) 500gr', unit: 'pack', estimatedPrice: 36000, shopeeKeyword: 'pupuk dekastar slow release tanaman hias' },
      { name: 'Media Tanam Aroid Poros (Andam + Sekam + Perlite)', unit: 'karung', estimatedPrice: 24000, shopeeKeyword: 'media tanam aroid poros perlite' },
      { name: 'Gunting Pangkas Tanaman (Pruning Shears) Stainless', unit: 'pcs', estimatedPrice: 32000, shopeeKeyword: 'gunting dahan ranting tanaman stainless' },
    ],
  },

  kuliner_artisan: {
    key: 'kuliner_artisan',
    label: 'Kuliner Artisan & Fermentasi',
    shortDesc: 'Sourdough, tempe/yoghurt rumahan, racik kopi, dan eksperimen resep sehat',
    subId: 'hobikuliner',
    badgeBg: 'bg-orange-50',
    badgeText: 'text-orange-800',
    metricLabel: 'Target Kreasi Bulanan',
    defaultUnit: 'batch',
    defaultRoutine: 'Sterilisasi wadah kaca, catat takaran resep & waktu fermentasi',
    phases: [
      '1. Persiapan Bahan & Starter',
      '2. Proses Fermentasi / Racik',
      '3. Uji Rasa & Evaluasi Tekstur',
      '4. Dokumentasi Resep Keluarga',
    ],
    pillars: {
      governance: [
        'Selalu gunakan timbangan digital (gram) agar setiap batch berhasil konsisten.',
        'Beri label tanggal pembuatan pada setiap toples fermentasi atau bumbu racikan.',
      ],
      sustainability: [
        'Manfaatkan hasil panen kebun/ternak sendiri (cabai, rempah, telur) menjadi produk olahan tahan simpan.',
        'Gunakan toples kaca kedap udara yang bisa disterilkan berulang kali.',
      ],
      continuity: [
        'Pelihara biang/starter (ragi alami/kefir/yoghurt) di kulkas dan beri makan terjadwal.',
        'Simpan catatan rasio bahan terbaik sebagai resep warisan dapur keluarga.',
      ],
    },
    quickLogs: [
      { label: 'Buat Batch Baru', type: 'panen', placeholderNote: 'Membuat batch olahan rumahan sehat' },
      { label: 'Rawat Starter & Sterilisasi', type: 'perawatan', placeholderNote: 'Memberi makan starter & sterilisasi toples' },
    ],
    supplyPresets: [
      { name: 'Timbangan Dapur Digital Presisi 0.1gr', unit: 'pcs', estimatedPrice: 45000, shopeeKeyword: 'timbangan dapur digital presisi 0.1 gram' },
      { name: 'Toples Kaca Kedap Udara (Airtight Jar) 1000ml', unit: 'pcs', estimatedPrice: 28000, shopeeKeyword: 'toples kaca kedap udara 1000ml' },
      { name: 'Termometer Makanan Digital Jarum (Probe)', unit: 'pcs', estimatedPrice: 32000, shopeeKeyword: 'termometer makanan digital probe' },
    ],
  },

  kreatif_konten: {
    key: 'kreatif_konten',
    label: 'Dokumentasi & Konten Edukasi',
    shortDesc: 'Berbagi catatan berkebun, rute lari, atau edukasi keluarga secara konsisten',
    subId: 'hobikonten',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-800',
    metricLabel: 'Target Karya Bulanan',
    defaultUnit: 'karya',
    defaultRoutine: 'Kumpulkan bahan dokumentasi saat beraktivitas & edit terstruktur',
    phases: [
      '1. Kumpul Ide & Aset Mentah',
      '2. Penyusunan Naskah / Visual',
      '3. Penyuntingan & Publikasi',
      '4. Evaluasi & Arsip Aset',
    ],
    pillars: {
      governance: [
        'Gunakan format template standar (hook, isi ringkas, kesimpulan) agar produksi tidak menyita waktu keluarga.',
        'Pisahkan folder aset mentah, proyek aktif, dan hasil akhir per bulan.',
      ],
      sustainability: [
        'Dokumentasikan aktivitas nyata sehari-hari (kebun, lari, DIY) sehingga tidak perlu membuat konten artifisial.',
        'Daur ulang 1 topik utama menjadi beberapa format (tulisan ringkas, infografis, dan video pendek).',
      ],
      continuity: [
        'Simpan 2–3 stok draf cadangan agar jadwal publikasi tetap jalan saat sedang sibuk bekerja.',
      ],
    },
    quickLogs: [
      { label: 'Publikasi Karya Baru', type: 'panen', placeholderNote: 'Selesai menyusun & mempublikasikan catatan edukasi' },
      { label: 'Kumpul Stok Visual / Ide', type: 'perawatan', placeholderNote: 'Merekam progres harian & merapikan folder aset' },
    ],
    supplyPresets: [
      { name: 'Tripod Mini & Holder HP Meja Fleksibel', unit: 'pcs', estimatedPrice: 35000, shopeeKeyword: 'tripod mini holder hp meja fleksibel' },
      { name: 'Clip-On Microphone Wireless Type-C / Lightning', unit: 'set', estimatedPrice: 89000, shopeeKeyword: 'mic wireless clip on hp type c' },
      { name: 'Lampu Fill Light LED Mini Rechargeable', unit: 'pcs', estimatedPrice: 48000, shopeeKeyword: 'lampu fill light led mini kamera hp' },
    ],
  },
};

export interface HobbyLogFieldConfig {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  placeholder?: string;
  options?: string[];
  colSpan?: 'full' | 'half';
}

export const HOBBY_SPECIFIC_FIELDS: Record<HobbyCategoryKey, HobbyLogFieldConfig[]> = {
  berkebun: [
    {
      key: 'sub_activity',
      label: 'Jenis Kegiatan',
      type: 'select',
      options: ['Semai Benih', 'Pindah Tanam', 'Penyiraman', 'Pemupukan / POC', 'Pengendalian Hama', 'Panen'],
      colSpan: 'half',
    },
    {
      key: 'location',
      label: 'Bedengan / Media',
      type: 'text',
      placeholder: 'Misal: Bedengan A / Polybag',
      colSpan: 'half',
    },
    {
      key: 'plant_condition',
      label: 'Kondisi Tanaman',
      type: 'select',
      options: ['Subur & Sehat', 'Tumbuh Normal', 'Agak Layu / Stres', 'Gejala Hama / Jamur'],
      colSpan: 'half',
    },
    {
      key: 'dosage_param',
      label: 'Dosis / pH / TDS',
      type: 'text',
      placeholder: 'Misal: POC 10ml/L atau TDS 900',
      colSpan: 'half',
    },
  ],
  beternak: [
    {
      key: 'sub_activity',
      label: 'Jenis Kegiatan',
      type: 'select',
      options: ['Pakan & Air Minum', 'Bersih Kandang / Kolam', 'Probiotik / Vitamin', 'Cek Kesehatan', 'Panen / Ambil Telur'],
      colSpan: 'half',
    },
    {
      key: 'population',
      label: 'Jumlah Populasi (Ekor)',
      type: 'number',
      placeholder: 'Misal: 12',
      colSpan: 'half',
    },
    {
      key: 'feed_dose',
      label: 'Jenis & Takaran Pakan',
      type: 'text',
      placeholder: 'Misal: Pakan layer 400gr',
      colSpan: 'half',
    },
    {
      key: 'env_condition',
      label: 'Kondisi Kandang / Air',
      type: 'select',
      options: ['Kering & Bebas Bau', 'Normal', 'Lembab / Perlu Kuras', 'Perlu Karantina'],
      colSpan: 'half',
    },
  ],
  olahraga: [
    {
      key: 'session_type',
      label: 'Tipe Latihan',
      type: 'select',
      options: ['Easy Run / Jalan Santai', 'Long Run', 'Tempo / Interval', 'Bersepeda', 'Strength / Core'],
      colSpan: 'half',
    },
    {
      key: 'duration_min',
      label: 'Durasi (Menit)',
      type: 'number',
      placeholder: 'Misal: 35',
      colSpan: 'half',
    },
    {
      key: 'intensity',
      label: 'Intensitas / Rasa Tubuh',
      type: 'select',
      options: ['Ringan (Zona 2)', 'Sedang (Nyaman)', 'Berat (Tantangan)', 'Pemulihan'],
      colSpan: 'half',
    },
    {
      key: 'gear',
      label: 'Sepatu / Perlengkapan',
      type: 'text',
      placeholder: 'Misal: Sepatu utama / Sepeda lipat',
      colSpan: 'half',
    },
  ],
  membaca: [
    {
      key: 'book_title',
      label: 'Judul Buku',
      type: 'text',
      placeholder: 'Misal: Atomic Habits',
      colSpan: 'full',
    },
    {
      key: 'page_range',
      label: 'Rentang Halaman',
      type: 'text',
      placeholder: 'Misal: Hal 45 – 72',
      colSpan: 'half',
    },
    {
      key: 'takeaway',
      label: 'Tipe Catatan',
      type: 'select',
      options: ['Insight Utama', 'Kutipan Favorit', 'Ringkasan Bab', 'Baca Bersama Anak'],
      colSpan: 'half',
    },
  ],
  kriya_diy: [
    {
      key: 'sub_activity',
      label: 'Tahap Kerja',
      type: 'select',
      options: ['Desain CAD / Skematik', '3D Printing / Potong', 'Perakitan', 'Uji Fungsi', 'Perawatan Alat'],
      colSpan: 'half',
    },
    {
      key: 'material_used',
      label: 'Material Dipakai',
      type: 'text',
      placeholder: 'Misal: PLA+ 45gr, baut M3',
      colSpan: 'half',
    },
  ],
  tanaman_hias: [
    {
      key: 'sub_activity',
      label: 'Jenis Perawatan',
      type: 'select',
      options: ['Siram Terukur', 'Lap Daun', 'Pupuk Slow-Release', 'Repotting', 'Propagasi / Stek'],
      colSpan: 'half',
    },
    {
      key: 'plant_condition',
      label: 'Kondisi Daun & Akar',
      type: 'select',
      options: ['Tunas Baru Aktif', 'Stabil & Segar', 'Perlu Ganti Media', 'Gejala Hama'],
      colSpan: 'half',
    },
  ],
  kuliner_artisan: [
    {
      key: 'sub_activity',
      label: 'Tahap Kreasi',
      type: 'select',
      options: ['Siapkan Starter / Biang', 'Racik & Timbang', 'Fermentasi', 'Uji Rasa & Evaluasi'],
      colSpan: 'half',
    },
    {
      key: 'batch_code',
      label: 'Label / Tanggal Batch',
      type: 'text',
      placeholder: 'Misal: Batch #04 - 17 Des',
      colSpan: 'half',
    },
  ],
  kreatif_konten: [
    {
      key: 'sub_activity',
      label: 'Tahap Produksi',
      type: 'select',
      options: ['Riset Ide', 'Rekam / Foto', 'Editing', 'Publikasi'],
      colSpan: 'half',
    },
    {
      key: 'platform',
      label: 'Platform Tujuan',
      type: 'select',
      options: ['Instagram', 'TikTok / Reels', 'YouTube', 'Blog / Arsip Keluarga'],
      colSpan: 'half',
    },
  ],
};

export const HOBBY_CATEGORY_LIST = Object.values(HOBBY_CATEGORIES);