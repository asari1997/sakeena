'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SAKEENA_NAV_ITEMS } from '@/config/navigation';

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200/90 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-16 items-center px-1">
        {SAKEENA_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors active:scale-95 ${
                isActive
                  ? 'text-teal-700 font-semibold'
                  : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              <div
                className={`flex items-center justify-center rounded-full px-3 py-1 transition-colors ${
                  isActive ? 'bg-teal-50 text-teal-700' : 'bg-transparent'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-[10px] leading-none tracking-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}