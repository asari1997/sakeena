'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { SyncStatusBadge } from '@/components/layout/SyncStatusBadge';
import { AutoReminderBootstrap } from '@/components/pwa/AutoReminderBootstrap';
import { useSakeenaSync } from '@/hooks/useSakeenaSync';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  fullName: string;
  role: string;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    const rawProfile = localStorage.getItem('sakeena_member_profile');
    if (rawProfile) {
      try {
        setProfile(JSON.parse(rawProfile));
      } catch {
        localStorage.removeItem('sakeena_member_profile');
        router.replace('/login');
      }
    } else {
      router.replace('/login');
    }
    setIsCheckingAuth(false);
  }, [router]);

  const { isOnline, isSyncing, triggerSync } = useSakeenaSync(
    profile?.familyId || null
  );

  if (isCheckingAuth || !profile) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F5F1] flex items-center justify-center antialiased">
        <div className="flex items-center gap-2.5 text-[#3B665A] font-medium text-sm">
          <img
            src="/icons/icon-192x192.png"
            alt="Logo Sakeena"
            className="h-6 w-6 object-contain animate-pulse"
          />
          <span>Memuat ruang keluarga...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F1] text-stone-800 selection:bg-[#EBF3EF] selection:text-[#2F5249] antialiased">
      <AutoReminderBootstrap />

      {/* Navigasi Desktop */}
      <DesktopSidebar
        familyName={profile.familyName}
        memberName={profile.fullName}
        memberRole={profile.role}
        isOnline={isOnline}
        isSyncing={isSyncing}
        onManualSync={triggerSync}
      />

      {/* Area Konten Utama */}
      <div className="md:pl-64 lg:pl-72 flex flex-col min-h-[100dvh]">
        {/* Top App Bar Khusus Mobile */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-[#F6F5F1]/90 backdrop-blur-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-stone-200/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200/70 p-1 overflow-hidden shrink-0">
              <img
                src="/icons/icon-192x192.png"
                alt="Logo Sakeena"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-stone-900 leading-tight truncate">
                {profile.familyName}
              </p>
              <p className="text-[11px] text-stone-500 leading-none mt-0.5 truncate">
                {profile.fullName}
              </p>
            </div>
          </div>

          <SyncStatusBadge
            isOnline={isOnline}
            isSyncing={isSyncing}
            onManualSync={triggerSync}
          />
        </header>

        {/* Kanvas Utama — satu-satunya sumber jarak bawah untuk MobileBottomNav */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:py-8">
          {children}
        </main>
      </div>

      {/* Navigasi Bawah Khusus Mobile */}
      <MobileBottomNav />
    </div>
  );
}