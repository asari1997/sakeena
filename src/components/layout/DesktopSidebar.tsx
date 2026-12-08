'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SAKEENA_NAV_ITEMS } from '@/config/navigation';
import { SyncStatusBadge } from './SyncStatusBadge';
import { Sparkles, Users } from 'lucide-react';

interface DesktopSidebarProps {
  familyName: string;
  memberName: string;
  memberRole: string;
  isOnline: boolean;
  isSyncing: boolean;
  onManualSync: () => void;
}

export function DesktopSidebar({
  familyName,
  memberName,
  memberRole,
  isOnline,
  isSyncing,
  onManualSync,
}: DesktopSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200/80 z-30">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-stone-900">
              Sakeena
            </span>
            <p className="text-[11px] font-medium text-stone-500 leading-none">
              Ruang Keluarga Digital
            </p>
          </div>
        </div>
      </div>

      {/* Info Keluarga Aktif */}
      <div className="px-4 pt-4">
        <div className="rounded-xl bg-[#FAF8F5] p-3 border border-stone-200/70">
          <div className="flex items-center justify-between mb-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-teal-700">
              <Users className="h-3 w-3" /> Keluarga
            </span>
            <SyncStatusBadge
              isOnline={isOnline}
              isSyncing={isSyncing}
              onManualSync={onManualSync}
            />
          </div>
          <p className="text-sm font-semibold text-stone-800 truncate">
            {familyName}
          </p>
        </div>
      </div>

      {/* Menu Navigasi Utama */}
      <nav className="flex-1 space-y-1 px-4 py-5 overflow-y-auto">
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
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900'
              }`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 ${
                  isActive ? 'text-white' : 'text-stone-400'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profil Anggota yang Login */}
      <div className="border-t border-stone-100 p-4">
        <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">
            {memberName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-stone-800">
              {memberName}
            </p>
            <p className="truncate text-xs text-stone-500 capitalize">
              Peran: {memberRole === 'admin' ? 'Orang Tua (Admin)' : memberRole}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}