import {
  Home,
  ShoppingCart,
  Wallet,
  UtensilsCrossed,
  CalendarHeart,
  LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  shortLabel: string; // Label singkat agar muat rapi di layar HP kecil
  href: string;
  icon: LucideIcon;
}

export const SAKEENA_NAV_ITEMS: NavItem[] = [
  {
    label: 'Beranda Keluarga',
    shortLabel: 'Beranda',
    href: '/beranda',
    icon: Home,
  },
  {
    label: 'Kebutuhan & Keranjang',
    shortLabel: 'Belanja',
    href: '/belanja',
    icon: ShoppingCart,
  },
  {
    label: 'Keuangan & Pos',
    shortLabel: 'Keuangan',
    href: '/keuangan',
    icon: Wallet,
  },
  {
    label: 'Dapur & Menu Harian',
    shortLabel: 'Dapur',
    href: '/dapur',
    icon: UtensilsCrossed,
  },
  {
    label: 'Jadwal & Keluarga',
    shortLabel: 'Keluarga',
    href: '/keluarga',
    icon: CalendarHeart,
  },
];