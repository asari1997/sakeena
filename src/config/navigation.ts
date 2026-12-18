import {
  House,
  ShoppingCart,
  Wallet,
  ForkKnife,
  CalendarHeart,
  type Icon,
} from '@phosphor-icons/react';

export interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: Icon;
}

export const SAKEENA_NAV_ITEMS: NavItem[] = [
  {
    label: 'Beranda',
    shortLabel: 'Beranda',
    href: '/beranda',
    icon: House,
  },
  {
    label: 'Belanja & Keranjang',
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
    label: 'Dapur & Menu',
    shortLabel: 'Dapur',
    href: '/dapur',
    icon: ForkKnife,
  },
  {
    label: 'Jadwal & Keluarga',
    shortLabel: 'Keluarga',
    href: '/keluarga',
    icon: CalendarHeart,
  },
];