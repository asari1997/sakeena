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
    <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200/75 z-30 antialiased">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3EF] border border-[#3B665A]/15 p-0.5 overflow-hidden shrink-0">
            <img
              src="/icons/icon-192x192.png"
              alt="Logo Sakeena"
              className="h-full w-full object-contain scale-110"
            />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-stone-800 block leading-tight">
              Sakeena
            </span>
            <p className="text-[11px] font-normal text-stone-500 mt-0.5">
              Ruang Keluarga Digital
            </p>
          </div>
        </div>
      </div>

      {/* Info Keluarga Aktif */}
      <div className="px-4 pt-4">
        <div className="rounded-2xl bg-[#F8F7F4] p-3.5 border border-stone-200/65">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#3B665A]">
              <Users className="h-3 w-3" strokeWidth={1.9} />
              <span>Keluarga</span>
            </span>
            <SyncStatusBadge
              isOnline={isOnline}
              isSyncing={isSyncing}
              onManualSync={onManualSync}
            />
          </div>
          <p className="text-sm font-medium text-stone-800 truncate">
            {familyName}
          </p>
        </div>
      </div>

      {/* Menu Navigasi Utama */}
      <nav aria-label="Navigasi Utama Desktop" className="flex-1 space-y-1 px-4 py-5 overflow-y-auto">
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
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-colors ${
                isActive
                  ? 'bg-[#3B665A] text-white font-medium'
                  : 'text-stone-600 font-normal hover:bg-[#F8F7F4] hover:text-stone-800'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? 'text-white' : 'text-stone-400'
                }`}
                strokeWidth={isActive ? 2 : 1.75}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profil Anggota yang Login */}
      <div className="border-t border-stone-100 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-[#F8F7F4] px-3 py-2.5 border border-stone-200/60">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF3EF] text-sm font-semibold text-[#2F5249]">
            {memberName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-stone-800">
              {memberName}
            </p>
            <p className="truncate text-[11px] font-normal text-stone-500 capitalize mt-0.5">
              {memberRole === 'admin'
                ? 'Orang Tua (Admin)'
                : memberRole === 'kid'
                ? 'Anak'
                : memberRole}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}