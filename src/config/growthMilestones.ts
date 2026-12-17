// src/config/growthMilestones.ts

export type MilestoneDomain =
  | 'motorik_kasar'
  | 'motorik_halus'
  | 'bahasa'
  | 'sosial';

export interface MilestoneReferenceItem {
  key: string; // cocok dengan child_milestones.milestone_key
  ageGroupMonths: number; // 3, 6, 9, 12, 18, 24, 36
  domain: MilestoneDomain;
  title: string;
  stimulationTip: string;
}

export const MILESTONE_DOMAIN_LABELS: Record<
  MilestoneDomain,
  { label: string; bgLight: string; textColor: string }
> = {
  motorik_kasar: {
    label: 'Motorik Kasar',
    bgLight: 'bg-emerald-50',
    textColor: 'text-emerald-800',
  },
  motorik_halus: {
    label: 'Motorik Halus',
    bgLight: 'bg-sky-50',
    textColor: 'text-sky-800',
  },
  bahasa: {
    label: 'Bahasa',
    bgLight: 'bg-amber-50',
    textColor: 'text-amber-800',
  },
  sosial: {
    label: 'Sosial & Mandiri',
    bgLight: 'bg-rose-50',
    textColor: 'text-rose-800',
  },
};

export const MILESTONE_AGE_GROUPS = [3, 6, 9, 12, 18, 24, 36] as const;

export const GROWTH_MILESTONES_SEED: MilestoneReferenceItem[] = [
  // ===== 3 BULAN =====
  {
    key: 'm3-angkat-kepala',
    ageGroupMonths: 3,
    domain: 'motorik_kasar',
    title: 'Mengangkat kepala dan dada saat tengkurap',
    stimulationTip: 'Lakukan tummy time 2–3 kali sehari sambil diajak bicara dari depan.',
  },
  {
    key: 'm3-genggam-benda',
    ageGroupMonths: 3,
    domain: 'motorik_halus',
    title: 'Membuka dan menutup telapak tangan, mulai menggenggam mainan ringan',
    stimulationTip: 'Sentuhkan kerincingan kecil ke telapak tangan bayi.',
  },
  {
    key: 'm3-mengoceh',
    ageGroupMonths: 3,
    domain: 'bahasa',
    title: 'Mengeluarkan suara "ooh", "aah" (cooing) & menoleh ke arah suara',
    stimulationTip: 'Ajak ngobrol santai dan tirukan suara ocehan bayi.',
  },
  {
    key: 'm3-senyum-sosial',
    ageGroupMonths: 3,
    domain: 'sosial',
    title: 'Tersenyum balik saat diajak bicara atau ditatap',
    stimulationTip: 'Sering tersenyum dan lakukan kontak mata dekat saat mengasuh.',
  },

  // ===== 6 BULAN =====
  {
    key: 'm6-berguling',
    ageGroupMonths: 6,
    domain: 'motorik_kasar',
    title: 'Berguling dari telentang ke tengkurap dan sebaliknya',
    stimulationTip: 'Letakkan mainan berwarna cerah sedikit di samping tubuhnya.',
  },
  {
    key: 'm6-meraih-benda',
    ageGroupMonths: 6,
    domain: 'motorik_halus',
    title: 'Meraih benda dengan kedua tangan & memindahkan antar tangan',
    stimulationTip: 'Berikan mainan aman berbagai tekstur untuk dieksplorasi.',
  },
  {
    key: 'm6-babbling',
    ageGroupMonths: 6,
    domain: 'bahasa',
    title: 'Mengoceh suku kata seperti "ba-ba", "ma-ma", atau "da-da"',
    stimulationTip: 'Sebutkan nama benda yang sedang dipegang bayi berulang kali.',
  },
  {
    key: 'm6-kenal-wajah',
    ageGroupMonths: 6,
    domain: 'sosial',
    title: 'Mengenali wajah orang terdekat & tertawa saat diajak bermain',
    stimulationTip: 'Ajak main cilukba untuk melatih interaksi dan emosi ceria.',
  },

  // ===== 9 BULAN =====
  {
    key: 'm9-duduk-mandiri',
    ageGroupMonths: 9,
    domain: 'motorik_kasar',
    title: 'Duduk sendiri tanpa disangga & mulai merangkak',
    stimulationTip: 'Sediakan alas bermain datar yang aman dan beri ruang bergerak.',
  },
  {
    key: 'm9-menjimpit',
    ageGroupMonths: 9,
    domain: 'motorik_halus',
    title: 'Mengambil benda kecil dengan jari telunjuk dan ibu jari (pincer grasp)',
    stimulationTip: 'Latih dengan finger food lembut berukuran pas di genggaman.',
  },
  {
    key: 'm9-paham-nama',
    ageGroupMonths: 9,
    domain: 'bahasa',
    title: 'Menoleh saat namanya dipanggil & paham kata "tidak"',
    stimulationTip: 'Panggil namanya dengan nada hangat dari berbagai arah.',
  },
  {
    key: 'm9-dadah',
    ageGroupMonths: 9,
    domain: 'sosial',
    title: 'Meniru gerakan seperti melambaikan tangan ("dadah") atau tepuk tangan',
    stimulationTip: 'Biasakan melambaikan tangan saat berpamitan.',
  },

  // ===== 12 BULAN =====
  {
    key: 'm12-berdiri-berpegangan',
    ageGroupMonths: 12,
    domain: 'motorik_kasar',
    title: 'Berdiri berpegangan & mulai berjalan dituntun atau merambat',
    stimulationTip: 'Gunakan furnitur kokoh atau push walker untuk latihan keseimbangan.',
  },
  {
    key: 'm12-tumpuk-kubus',
    ageGroupMonths: 12,
    domain: 'motorik_halus',
    title: 'Memasukkan benda ke wadah & menumpuk 2 balok',
    stimulationTip: 'Ajak bermain memasukkan bola atau balok ke dalam keranjang.',
  },
  {
    key: 'm12-kata-bermakna',
    ageGroupMonths: 12,
    domain: 'bahasa',
    title: 'Mengucapkan 1–3 kata bermakna (misal: Mama, Papa, Mimik)',
    stimulationTip: 'Kurangi screen time dan perbanyak membaca buku bergambar.',
  },
  {
    key: 'm12-minum-gelas',
    ageGroupMonths: 12,
    domain: 'sosial',
    title: 'Mulai belajar minum dari gelas kecil dengan bantuan',
    stimulationTip: 'Berikan gelas kecil berisi sedikit air saat jam makan.',
  },

  // ===== 18 BULAN =====
  {
    key: 'm18-jalan-lancar',
    ageGroupMonths: 18,
    domain: 'motorik_kasar',
    title: 'Berjalan sendiri dengan lancar tanpa terjatuh',
    stimulationTip: 'Ajak jalan santai di luar rumah atau bermain bola di halaman.',
  },
  {
    key: 'm18-coret-kertas',
    ageGroupMonths: 18,
    domain: 'motorik_halus',
    title: 'Mencoret-coret kertas dengan krayon besar',
    stimulationTip: 'Sediakan kertas kosong dan krayon tebal yang aman untuk balita.',
  },
  {
    key: 'm18-kosakata-10',
    ageGroupMonths: 18,
    domain: 'bahasa',
    title: 'Menyebut 10–20 kata & menunjuk bagian tubuh saat ditanya',
    stimulationTip: 'Ajak bernyanyi lagu bagian tubuh sambil menunjuk mata, hidung, tangan.',
  },
  {
    key: 'm18-makan-sendok',
    ageGroupMonths: 18,
    domain: 'sosial',
    title: 'Belajar makan sendiri menggunakan sendok meskipun masih berantakan',
    stimulationTip: 'Beri sendok anak di jam makan dan puji usahanya.',
  },

  // ===== 24 BULAN =====
  {
    key: 'm24-lari-tendang',
    ageGroupMonths: 24,
    domain: 'motorik_kasar',
    title: 'Berlari ringan, menendang bola, & naik tangga berpegangan',
    stimulationTip: 'Ajak bermain kejar-kejaran pelan atau menendang bola bersama.',
  },
  {
    key: 'm24-balik-halaman',
    ageGroupMonths: 24,
    domain: 'motorik_halus',
    title: 'Membalik halaman buku satu per satu & menumpuk 4–6 balok',
    stimulationTip: 'Bacakan audio storybook atau board book sebelum tidur.',
  },
  {
    key: 'm24-kalimat-2kata',
    ageGroupMonths: 24,
    domain: 'bahasa',
    title: 'Merangkai 2 kata menjadi kalimat pendek (misal: "Mau minum")',
    stimulationTip: 'Ulangi ucapan anak dengan kalimat lengkap yang jelas.',
  },
  {
    key: 'm24-bermain-sejajar',
    ageGroupMonths: 24,
    domain: 'sosial',
    title: 'Mulai meniru aktivitas orang tua & bermain di dekat teman sebaya',
    stimulationTip: 'Libatkan anak merapikan mainan sendiri setelah selesai bermain.',
  },

  // ===== 36 BULAN =====
  {
    key: 'm36-lompat-sepeda',
    ageGroupMonths: 36,
    domain: 'motorik_kasar',
    title: 'Melompat dengan dua kaki & mulai mengayuh sepeda roda tiga',
    stimulationTip: 'Latih keseimbangan lewat permainan lompat garis atau balance bike.',
  },
  {
    key: 'm36-gambar-lingkaran',
    ageGroupMonths: 36,
    domain: 'motorik_halus',
    title: 'Meniru gambar garis lurus/lingkaran & memegang pensil lebih stabil',
    stimulationTip: 'Ajak bermain puzzle sederhana atau meronce manik besar.',
  },
  {
    key: 'm36-cerita-pendek',
    ageGroupMonths: 36,
    domain: 'bahasa',
    title: 'Berbicara kalimat 3–4 kata & mulai bercerita sederhana',
    stimulationTip: 'Ajukan pertanyaan terbuka setelah membaca buku cerita bersama.',
  },
  {
    key: 'm36-pakai-baju',
    ageGroupMonths: 36,
    domain: 'sosial',
    title: 'Mulai melepas/memakai baju sendiri & antre menunggu giliran',
    stimulationTip: 'Berikan baju yang mudah dipakai agar anak terbiasa mandiri.',
  },
];