import type { Metadata, Viewport } from 'next';
import './globals.css';

import { Plus_Jakarta_Sans, Scheherazade_New, Amiri } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

// Gaya Mushaf Utsmani (harakat sangat jelas, lapang, nyaman untuk tadarus & zikir)
const scheherazade = Scheherazade_New({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-arabic-uthmani',
  display: 'swap',
});

// Gaya Naskh Klasik (sangat dekat dengan Traditional Arabic)
const amiri = Amiri({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-arabic-naskh',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sakeena — Ruang Keluarga Digital',
  description: 'Kelola keuangan, menu harian, jadwal, dan kebutuhan belanja keluarga.',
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