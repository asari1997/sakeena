'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CalendarHeart,
  House,
  ChatCircleText,
  User,
  ShoppingBag,
  ForkKnife,
  Wallet,
  type Icon,
} from '@phosphor-icons/react';
import { localDB } from '@/lib/db/dexie';

interface BottomNavItem {
  href: string;
  shortLabel: string;
  icon: Icon;
}

const PARENT_NAV_ITEMS: BottomNavItem[] = [
  { href: '/beranda', shortLabel: 'Beranda', icon: House },
  { href: '/belanja', shortLabel: 'Belanja', icon: ShoppingBag },
  { href: '/keuangan', shortLabel: 'Keuangan', icon: Wallet },
  { href: '/dapur', shortLabel: 'Dapur', icon: ForkKnife },
  { href: '/pengaturan', shortLabel: 'Akun', icon: User },
];

const KID_NAV_ITEMS: BottomNavItem[] = [
  { href: '/beranda', shortLabel: 'Beranda', icon: House },
  { href: '/buku', shortLabel: 'Buku', icon: BookOpen },
  { href: '/obrolan', shortLabel: 'Obrolan', icon: ChatCircleText },
  { href: '/keluarga', shortLabel: 'Keluarga', icon: CalendarHeart },
  { href: '/pengaturan', shortLabel: 'Akun', icon: User },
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
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] antialiased">
      <nav
        aria-label="Navigasi Utama Mobile"
        className="pointer-events-auto mx-auto max-w-md rounded-full bg-white/95 backdrop-blur-xl border border-stone-200/75 shadow-[0_8px_30px_-8px_rgba(45,82,72,0.12)] px-2 py-2"
      >
        <div className="grid grid-cols-5 items-center">
          {navItems.map((item) => {
            const IconComp = item.icon;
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
                className="relative flex flex-col items-center justify-center py-1 transition-transform active:scale-95 select-none"
              >
                <div className="relative flex items-center justify-center">
                  <IconComp
                    size={22}
                    weight={isActive ? 'fill' : 'regular'}
                    className={
                      isActive ? 'text-[#3B665A]' : 'text-stone-400'
                    }
                  />

                  {showCartBadge && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3B665A] px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
                      {pendingCartCount > 9 ? '9+' : pendingCartCount}
                    </span>
                  )}
                </div>

                <span
                  className={`mt-1 text-[10px] leading-none tracking-tight ${
                    isActive
                      ? 'font-bold text-[#3B665A]'
                      : 'font-medium text-stone-400'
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