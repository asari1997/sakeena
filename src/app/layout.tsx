import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const jakarta = localFont({
  src: '../../public/fonts/PlusJakartaSans-Variable.ttf',
  variable: '--font-sans',
  display: 'swap',
});

// Gaya Mushaf Utsmani (harakat sangat jelas, lapang, nyaman untuk tadarus & zikir)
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

// Gaya Naskh Klasik (sangat dekat dengan Traditional Arabic)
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

export const metadata: Metadata = {
  title: 'Sakeena — Ruang Keluarga Digital',
  description:
    'Kelola keuangan, menu harian, jadwal, dan kebutuhan belanja keluarga.',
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
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0F766E',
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
      <body className="font-sans antialiased bg-[#F6F5F1] text-stone-800">
        {children}
      </body>
    </html>
  );
}