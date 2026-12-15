'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { SAKEENA_NAV_ITEMS } from '@/config/navigation';
import { SyncStatusBadge } from './SyncStatusBadge';
import {
  BookMarked,
  BookOpen,
  CalendarHeart,
  ChevronsUpDown,
  Home,
  LogOut,
  MessageSquareHeart,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';

interface DesktopSidebarProps {
  familyName: string;
  memberName: string;
  memberRole: string;
  isOnline: boolean;
  isSyncing: boolean;
  onManualSync: () => void;
  onSignOut?: () => Promise<void> | void;
}

interface SidebarNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const KID_DESKTOP_NAV_ITEMS: SidebarNavItem[] = [
  { href: '/beranda', label: 'Beranda', icon: Home },
  { href: '/buku', label: 'Buku & Cerita', icon: BookOpen },
  { href: '/obrolan', label: 'Obrolan Keluarga', icon: MessageSquareHeart },
  { href: '/ngaji', label: 'Ngaji & Hafalan', icon: BookMarked },
  { href: '/keluarga', label: 'Jadwal & Keluarga', icon: CalendarHeart },
];

export function DesktopSidebar({
  familyName,
  memberName,
  memberRole,
  isOnline,
  isSyncing,
  onManualSync,
  onSignOut,
}: DesktopSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const isKidRole = useMemo(() => {
    const normalized = (memberRole || '').trim().toLowerCase();
    return normalized === 'kid' || normalized === 'anak';
  }, [memberRole]);

  const navItems = useMemo<SidebarNavItem[]>(() => {
    if (isKidRole) {
      return KID_DESKTOP_NAV_ITEMS;
    }
    return SAKEENA_NAV_ITEMS;
  }, [isKidRole]);

  // Tutup popover saat klik di luar area profil
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
        setConfirmLogout(false);
      }
    };

    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      if (onSignOut) {
        await onSignOut();
      } else {
        await supabase.auth.signOut();
        if (typeof window !== 'undefined') {
          localStorage.removeItem('sakeena_member_profile');
        }
        router.replace('/login');
      }
    } finally {
      setIsLoggingOut(false);
      setMenuOpen(false);
      setConfirmLogout(false);
    }
  };

  const formattedRoleLabel = useMemo(() => {
    const normalized = (memberRole || '').trim().toLowerCase();
    if (normalized === 'admin') return 'Orang Tua (Admin)';
    if (normalized === 'kid' || normalized === 'anak') return 'Anak';
    if (normalized === 'husband' || normalized === 'suami') return 'Suami';
    if (normalized === 'wife' || normalized === 'istri') return 'Istri';
    return memberRole;
  }, [memberRole]);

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
      <nav
        aria-label="Navigasi Utama Desktop"
        className="flex-1 space-y-1 px-4 py-5 overflow-y-auto"
      >
        {navItems.map((item) => {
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

      {/* Profil Anggota yang Login + Popover Menu Keluar */}
      <div ref={profileMenuRef} className="relative border-t border-stone-100 p-4">
        {menuOpen && (
          <div
            role="menu"
            className="absolute bottom-[calc(100%-6px)] left-4 right-4 rounded-2xl bg-white p-1.5 shadow-lg shadow-stone-900/10 ring-1 ring-stone-200/90 space-y-1 z-40"
          >
            <Link
              href="/pengaturan"
              onClick={() => {
                setMenuOpen(false);
                setConfirmLogout(false);
              }}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-[#F8F7F4] transition-colors"
            >
              <Settings className="h-3.5 w-3.5 text-stone-400" />
              <span>Pengaturan Akun</span>
            </Link>

            <div className="h-px bg-stone-100 my-1" />

            {!confirmLogout ? (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50/80 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar dari Akun</span>
              </button>
            ) : (
              <div className="rounded-xl bg-rose-50/70 p-2.5 space-y-2">
                <p className="text-[11px] font-medium text-rose-900 leading-snug">
                  Yakin ingin keluar dari sesi {memberName}?
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    disabled={isLoggingOut}
                    className="flex-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isLoggingOut ? 'Keluar...' : 'Ya, Keluar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setMenuOpen((prev) => !prev);
            setConfirmLogout(false);
          }}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 border text-left transition-colors cursor-pointer ${
            menuOpen
              ? 'bg-[#F3F7F5] border-[#3B665A]/30'
              : 'bg-[#F8F7F4] hover:bg-[#F2F0EA] border-stone-200/60'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF3EF] text-sm font-semibold text-[#2F5249]">
            {memberName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-stone-800">
              {memberName}
            </p>
            <p className="truncate text-[11px] font-normal text-stone-500 capitalize mt-0.5">
              {formattedRoleLabel}
            </p>
          </div>
          <ChevronsUpDown className="h-4 w-4 text-stone-400 shrink-0" />
        </button>
      </div>
    </aside>
  );
}