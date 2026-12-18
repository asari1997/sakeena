import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const jakarta = localFont({
  src: '../../public/fonts/PlusJakartaSans-Variable.ttf',
  variable: '--font-sans',
  display: 'swap',
});

// Gaya Mushaf Utsmani
const scheherazade = localFont({
  src: [
    {
      path: '../../public/fonts/ScheherazadeNew-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../public/fonts/ScheherazadeNew-Bold.ttf',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-arabic-uthmani',
  display: 'swap',
});

// Gaya Naskh Klasik
const amiri = localFont({
  src: [
    {
      path: '../../public/fonts/Amiri-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../public/fonts/Amiri-Bold.ttf',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-arabic-naskh',
  display: 'swap',
});

const SITE_URL = 'https://sakeena.web.id';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Sakeena — Ruang Digital Keluarga Muslim & Pengatur Rumah Tangga',
    template: '%s | Sakeena',
  },
  description:
    'Satu aplikasi tenang untuk keluarga: kelola jadwal sholat Kemenag RI, zikir pagi-petang, obrolan privat suami istri, keuangan rumah tangga, menu harian, dan tumbuh kembang anak. Gratis & offline-ready.',
  keywords: [
    'sakeena app',
    'ruang digital keluarga',
    'aplikasi keluarga muslim',
    'aplikasi keuangan rumah tangga',
    'jadwal sholat kemenag',
    'zikir pagi petang',
    'menu makan keluarga',
    'aplikasi tumbuh kembang anak',
    'keranjang belanja bersama',
  ],
  authors: [{ name: 'Sakeena SuperApp' }],
  creator: 'Sakeena',
  publisher: 'Sakeena',
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: SITE_URL,
    siteName: 'Sakeena SuperApp',
    title: 'Sakeena — Ruang Digital Keluarga Muslim',
    description:
      'Kelola ibadah, obrolan keluarga, keuangan dapur, keranjang belanja, dan kebiasaan baik anak dalam satu ruang yang tenang dan privat.',
    images: [
      {
        url: '/icons/icon-512x512.png',
        width: 512,
        height: 512,
        alt: 'Logo Sakeena SuperApp — Ruang Digital Keluarga',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sakeena — Ruang Digital Keluarga',
    description:
      'Satu ruang tenang untuk ibadah, obrolan privat, keuangan rumah tangga, dan menu harian keluarga.',
    images: ['/icons/icon-512x512.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Sakeena',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3B665A',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Sakeena SuperApp',
  url: SITE_URL,
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Android, iOS, Web',
  description:
    'Ruang digital keluarga muslim untuk mengelola jadwal sholat, zikir, obrolan privat, keuangan rumah tangga, menu harian, keranjang belanja, dan tumbuh kembang anak.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'IDR',
  },
  inLanguage: 'id-ID',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${scheherazade.variable} ${amiri.variable}`}
    >
      <body className="font-sans antialiased bg-[#F6F5F1] text-stone-800 selection:bg-[#3B665A]/20 selection:text-[#2F5249]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}