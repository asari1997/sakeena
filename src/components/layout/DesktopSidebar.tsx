'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { SAKEENA_NAV_ITEMS } from '@/config/navigation';
import { SyncStatusBadge } from './SyncStatusBadge';
import {
  BookmarkSimple,
  BookOpen,
  CalendarHeart,
  CaretUpDown,
  House,
  SignOut,
  ChatCircleText,
  GearSix,
  UsersThree,
  ShoppingBag,
  Database,
  ShieldCheck,
} from '@phosphor-icons/react';

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '')
  .trim()
  .toLowerCase();

interface DesktopSidebarProps {
  familyName: string;
  memberName: string;
  memberRole: string;
  isOnline: boolean;
  isSyncing: boolean;
  onManualSync: () => void;
  onSignOut?: () => Promise<void> | void;
}

const KID_DESKTOP_NAV_ITEMS = [
  { href: '/beranda', label: 'Beranda', icon: House },
  { href: '/buku', label: 'Buku & Cerita', icon: BookOpen },
  { href: '/obrolan', label: 'Obrolan', icon: ChatCircleText },
  { href: '/ngaji', label: 'Ngaji', icon: BookmarkSimple },
  { href: '/keluarga', label: 'Keluarga', icon: CalendarHeart },
];

const ADMIN_DESKTOP_NAV_ITEMS = [
  { href: '/admin/affiliate', label: 'Affiliate & Konten', icon: ShoppingBag },
  { href: '/admin/katalog', label: 'Katalog Shopee', icon: Database },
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
  const [userEmail, setUserEmail] = useState('');
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUserEmail((data.user?.email || '').trim().toLowerCase());
    });
    return () => {
      active = false;
    };
  }, []);

  const isKidRole = useMemo(() => {
    const normalized = (memberRole || '').trim().toLowerCase();
    return normalized === 'kid' || normalized === 'anak';
  }, [memberRole]);

  const isAdmin = useMemo(() => {
    const normalized = (memberRole || '').trim().toLowerCase();
    if (normalized === 'admin') return true;
    if (ADMIN_EMAIL && userEmail === ADMIN_EMAIL) return true;
    return false;
  }, [memberRole, userEmail]);

  const navItems = useMemo(() => {
    return isKidRole ? KID_DESKTOP_NAV_ITEMS : SAKEENA_NAV_ITEMS;
  }, [isKidRole]);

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
    if (normalized === 'admin') return 'Admin';
    if (normalized === 'kid' || normalized === 'anak') return 'Anak';
    if (normalized === 'husband' || normalized === 'suami') return 'Suami';
    if (normalized === 'wife' || normalized === 'istri') return 'Istri';
    return memberRole;
  }, [memberRole]);

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-stone-200/60 z-30 antialiased">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-6 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F5F1] border border-stone-200/70 p-1 overflow-hidden shrink-0">
          <img
            src="/icons/icon-192x192.png"
            alt="Logo Sakeena"
            className="h-full w-full object-contain"
          />
        </div>
        <span className="text-base font-extrabold tracking-tight text-stone-900">
          Sakeena
        </span>
      </div>

      {/* Info Keluarga Aktif */}
      <div className="px-4 pb-2">
        <div className="rounded-2xl bg-[#F6F5F1] px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UsersThree size={16} weight="duotone" className="text-[#3B665A] shrink-0" />
            <p className="text-xs font-bold text-stone-800 truncate">
              {familyName}
            </p>
          </div>
          <SyncStatusBadge
            isOnline={isOnline}
            isSyncing={isSyncing}
            onManualSync={onManualSync}
          />
        </div>
      </div>

      {/* Menu Navigasi Utama */}
      <nav
        aria-label="Navigasi Utama Desktop"
        className="flex-1 space-y-1 px-4 py-4 overflow-y-auto"
      >
        {navItems.map((item) => {
          const IconComp = item.icon;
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
                  ? 'bg-[#3B665A] text-white font-semibold'
                  : 'text-stone-600 font-medium hover:bg-[#F6F5F1] hover:text-stone-900'
              }`}
            >
              <IconComp
                className={`h-[19px] w-[19px] shrink-0 ${
                  isActive ? 'text-white' : 'text-stone-400'
                }`}
                {...(isKidRole
                  ? { weight: isActive ? 'fill' : 'regular' }
                  : { strokeWidth: isActive ? 2.2 : 1.75 })}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* Menu Khusus Admin (Hanya Desktop) */}
        {isAdmin && (
          <div className="pt-4 mt-4 border-t border-stone-100 space-y-1">
            <div className="flex items-center gap-1.5 px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              <ShieldCheck size={13} weight="fill" className="text-[#3B665A]" />
              <span>Admin</span>
            </div>
            {ADMIN_DESKTOP_NAV_ITEMS.map((item) => {
              const IconComp = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-[#3B665A] text-white font-semibold'
                      : 'text-stone-600 font-medium hover:bg-[#F6F5F1] hover:text-stone-900'
                  }`}
                >
                  <IconComp
                    size={19}
                    weight={isActive ? 'fill' : 'regular'}
                    className={`shrink-0 ${
                      isActive ? 'text-white' : 'text-stone-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {/* Profil Anggota + Popover */}
      <div ref={profileMenuRef} className="relative p-4">
        {menuOpen && (
          <div
            role="menu"
            className="absolute bottom-[calc(100%-6px)] left-4 right-4 rounded-2xl bg-white p-1.5 shadow-lg shadow-stone-900/10 ring-1 ring-stone-200/80 space-y-1 z-40"
          >
            <Link
              href="/pengaturan"
              onClick={() => {
                setMenuOpen(false);
                setConfirmLogout(false);
              }}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-[#F6F5F1] transition-colors"
            >
              <GearSix size={16} weight="regular" className="text-stone-400" />
              <span>Pengaturan</span>
            </Link>

            <div className="h-px bg-stone-100 my-1" />

            {!confirmLogout ? (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <SignOut size={16} weight="regular" />
                <span>Keluar</span>
              </button>
            ) : (
              <div className="rounded-xl bg-rose-50/80 p-2.5 space-y-2">
                <p className="text-[11px] font-medium text-rose-900">
                  Keluar dari {memberName}?
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    disabled={isLoggingOut}
                    className="flex-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-stone-600 ring-1 ring-stone-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {isLoggingOut ? '...' : 'Keluar'}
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
          className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
            menuOpen ? 'bg-[#EBF3EF]/70' : 'hover:bg-[#F6F5F1]'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF3EF] text-sm font-bold text-[#2F5249]">
            {memberName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-stone-800">
              {memberName}
            </p>
            <p className="truncate text-[11px] text-stone-500">
              {formattedRoleLabel}
            </p>
          </div>
          <CaretUpDown size={15} weight="bold" className="text-stone-400 shrink-0" />
        </button>
      </div>
    </aside>
  );
}