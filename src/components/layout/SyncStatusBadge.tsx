'use client';

import { CloudCheck, CloudSlash, ArrowsClockwise } from '@phosphor-icons/react';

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
        title="Mode offline aktif. Perubahan tersimpan lokal."
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200/80"
      >
        <CloudSlash size={13} weight="bold" className="shrink-0" />
        <span>Offline</span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#2F5249] border border-[#3B665A]/15">
        <ArrowsClockwise size={13} weight="bold" className="shrink-0 animate-spin" />
        <span>Sinkron...</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onManualSync}
      title="Ketuk untuk sinkronisasi manual"
      className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3B665A] border border-stone-200/80 hover:bg-[#EBF3EF]/60 transition-colors cursor-pointer"
    >
      <CloudCheck size={14} weight="fill" className="shrink-0" />
      <span className="hidden sm:inline">Online</span>
    </button>
  );
}