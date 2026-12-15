'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CalendarHeart,
  Home,
  MessageSquareHeart,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { localDB } from '@/lib/db/dexie';

interface BottomNavItem {
  href: string;
  shortLabel: string;
  icon: LucideIcon;
}

const PARENT_NAV_ITEMS: BottomNavItem[] = [
  { href: '/beranda', shortLabel: 'Beranda', icon: Home },
  { href: '/belanja', shortLabel: 'Belanja', icon: ShoppingBag },
  { href: '/keuangan', shortLabel: 'Keuangan', icon: Wallet },
  { href: '/dapur', shortLabel: 'Dapur', icon: UtensilsCrossed },
  { href: '/pengaturan', shortLabel: 'Akun', icon: Settings },
];

const KID_NAV_ITEMS: BottomNavItem[] = [
  { href: '/beranda', shortLabel: 'Beranda', icon: Home },
  { href: '/buku', shortLabel: 'Buku', icon: BookOpen },
  { href: '/obrolan', shortLabel: 'Obrolan', icon: MessageSquareHeart },
  { href: '/keluarga', shortLabel: 'Keluarga', icon: CalendarHeart },
  { href: '/pengaturan', shortLabel: 'Akun', icon: Settings },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const [familyId, setFamilyId] = useState<string>('');
  const [memberRole, setMemberRole] = useState<string>('');

  useEffect(() => {
    const syncMemberProfile = () => {
      const raw = localStorage.getItem('sakeena_member_profile');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.familyId) setFamilyId(parsed.familyId);
        if (parsed?.role) setMemberRole(String(parsed.role).toLowerCase());
      } catch {
        // Abaikan jika JSON tidak valid
      }
    };

    syncMemberProfile();

    // Pantau jika pengguna berganti anggota/role di perangkat yang sama
    window.addEventListener('storage', syncMemberProfile);
    window.addEventListener('focus', syncMemberProfile);
    return () => {
      window.removeEventListener('storage', syncMemberProfile);
      window.removeEventListener('focus', syncMemberProfile);
    };
  }, []);

  const isKidRole = memberRole === 'kid' || memberRole === 'anak';

  const navItems = useMemo(
    () => (isKidRole ? KID_NAV_ITEMS : PARENT_NAV_ITEMS),
    [isKidRole]
  );

  const pendingCartCount = useLiveQuery(
    async () => {
      if (!familyId || isKidRole) return 0;
      return await localDB.shopping_items
        .where('family_id')
        .equals(familyId)
        .filter((item) => !item.deleted_at && item.status !== 'purchased')
        .count();
    },
    [familyId, isKidRole],
    0
  );

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] antialiased">
      <nav
        aria-label="Navigasi Utama Mobile"
        className="pointer-events-auto mx-auto max-w-md rounded-[26px] bg-white/92 backdrop-blur-xl border border-stone-200/80 shadow-[0_10px_28px_-10px_rgba(45,82,72,0.14)] px-1.5 py-1.5"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            const showCartBadge =
              item.href === '/belanja' && pendingCartCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className="group relative flex flex-col items-center justify-center py-1 rounded-2xl transition-colors duration-200 active:scale-95 select-none"
              >
                <div
                  className={`relative flex items-center justify-center h-9 w-12 rounded-2xl transition-colors duration-200 ${
                    isActive
                      ? 'bg-[#3B665A] text-white'
                      : 'text-stone-400 group-hover:text-stone-700 group-hover:bg-[#F8F7F4]'
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    strokeWidth={isActive ? 2 : 1.75}
                  />

                  {showCartBadge && (
                    <span
                      className={`absolute -top-1 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-semibold leading-none ring-2 ${
                        isActive
                          ? 'bg-white text-[#2F5249] ring-[#3B665A]'
                          : 'bg-[#3B665A] text-white ring-white'
                      }`}
                    >
                      {pendingCartCount > 9 ? '9+' : pendingCartCount}
                    </span>
                  )}
                </div>

                <span
                  className={`mt-1 text-[10px] leading-none tracking-tight transition-colors duration-200 ${
                    isActive
                      ? 'font-medium text-[#2F5249]'
                      : 'font-normal text-stone-400 group-hover:text-stone-600'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}