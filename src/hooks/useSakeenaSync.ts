'use client';

import { useEffect, useState, useCallback } from 'react';
import { syncEngine } from '@/lib/db/syncEngine';

export function useSakeenaSync(familyId: string | null) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const triggerSync = useCallback(async () => {
    if (!familyId || !navigator.onLine) return;
    setIsSyncing(true);
    await syncEngine.syncAll(familyId);
    setIsSyncing(false);
  }, [familyId]);

  useEffect(() => {
    if (!familyId) return;

    // Jalankan sync awal & aktifkan Supabase Realtime
    triggerSync();
    syncEngine.subscribeRealtime(familyId);

    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Periodic background sync tiap 30 detik sebagai fallback jika event terlewat
    const interval = setInterval(triggerSync, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
      syncEngine.unsubscribeRealtime();
    };
  }, [familyId, triggerSync]);

  return { isOnline, isSyncing, triggerSync };
}