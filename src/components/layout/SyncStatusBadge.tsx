'use client';

import { CloudCheck, CloudOff, RefreshCw } from 'lucide-react';

interface SyncStatusBadgeProps {
  isOnline: boolean;
  isSyncing: boolean;
  onManualSync?: () => void;
}

export function SyncStatusBadge({
  isOnline,
  isSyncing,
  onManualSync,
}: SyncStatusBadgeProps) {
  if (!isOnline) {
    return (
      <div
        title="Mode Offline aktif. Semua perubahan disimpan aman di perangkat."
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
        <span>Offline • Lokal</span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 border border-teal-200">
        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
        <span>Sinkronisasi...</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onManualSync}
      title="Klik untuk sinkronisasi manual"
      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/90 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
    >
      <CloudCheck className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Tersinkron</span>
      <span className="sm:hidden">Online</span>
    </button>
  );
}