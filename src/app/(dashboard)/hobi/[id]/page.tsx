'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase/client';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import { getLocalDateString } from '@/lib/utils/localDate';
import {
  buildShopeeAffiliateUrl,
  sanitizeShopeeKeyword,
} from '@/lib/affiliate/shopeeBuilder';
import {
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  HOBBY_CATEGORIES,
  HOBBY_SPECIFIC_FIELDS,
  HobbyCategoryKey,
  HobbySupplyPreset,
} from '@/config/hobbyModules';
import {
  ArrowLeft,
  Check,
  CheckCircle,
  CaretDown,
  CaretUp,
  Compass,
  ArrowSquareOut,
  Leaf,
  Plus,
  ArrowsClockwise,
  ShieldCheck,
  ShoppingBag,
  Basket,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';

interface HobbyProject {
  id: string;
  family_id: string;
  owner_id: string;
  category: HobbyCategoryKey;
  title: string;
  subtitle: string;
  is_shared: boolean;
  status: 'aktif' | 'jeda' | 'selesai';
  start_date: string;
  target_value: number;
  target_unit: string;
  routine_label: string;
  last_care_date?: string | null;
  created_at: string;
}

interface HobbyLog {
  id: string;
  project_id: string;
  family_id: string;
  member_id: string;
  log_type: 'perawatan' | 'panen' | 'latihan' | 'catatan';
  note: string;
  metric_value: number;
  metric_unit: string;
  expense_amount: number;
  log_date: string;
  metadata?: Record<string, string>;
  created_at: string;
}

interface HobbySupplyItem {
  id: string;
  project_id: string;
  family_id: string;
  added_by: string;
  item_name: string;
  quantity: number;
  unit: string;
  estimated_price: number;
  shopee_keyword: string;
  custom_affiliate_url: string;
  is_in_shopping_list: boolean;
  is_acquired: boolean;
}

interface MemberProfile {
  memberId: string;
  familyId: string;
  fullName: string;
  role: string;
}

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

export default function HobbyWorkspacePage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id || '';

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [project, setProject] = useState<HobbyProject | null>(null);
  const [logs, setLogs] = useState<HobbyLog[]>([]);
  const [supplies, setSupplies] = useState<HobbySupplyItem[]>([]);
  const [activePhaseIndex, setActivePhaseIndex] = useState<number>(0);
  const [showPillars, setShowPillars] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Form Jurnal Kerja
  const [logType, setLogType] = useState<'perawatan' | 'panen' | 'latihan'>('perawatan');
  const [logNote, setLogNote] = useState<string>('');
  const [logMetric, setLogMetric] = useState<string>('');
  const [metaValues, setMetaValues] = useState<Record<string, string>>({});
  const [sendHarvestToKitchen, setSendHarvestToKitchen] = useState<boolean>(true);

  // Form Tambah Keperluan Hobi
  const [supplyName, setSupplyName] = useState<string>('');
  const [supplyQty, setSupplyQty] = useState<string>('1');
  const [supplyUnit, setSupplyUnit] = useState<string>('pcs');
  const [supplyPrice, setSupplyPrice] = useState<string>('');

  const todayStr = useMemo(() => getLocalDateString(), []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!projectId) return;

    const cachedProjects = localStorage.getItem('sakeena_hobby_projects_v1');
    if (cachedProjects) {
      try {
        const list = JSON.parse(cachedProjects) as HobbyProject[];
        const found = list.find((p) => p.id === projectId);
        if (found) setProject(found);
      } catch {}
    }

    const [{ data: remoteProj }, { data: remoteLogs }, { data: remoteSupplies }] =
      await Promise.all([
        supabase
          .from('hobby_projects')
          .select('*')
          .eq('id', projectId)
          .maybeSingle(),
        supabase
          .from('hobby_logs')
          .select('*')
          .eq('project_id', projectId)
          .order('log_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('hobby_supplies')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),
      ]);

    if (remoteProj) setProject(remoteProj as HobbyProject);
    if (remoteLogs) setLogs(remoteLogs as HobbyLog[]);
    if (remoteSupplies) setSupplies(remoteSupplies as HobbySupplyItem[]);
  }, [projectId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem('sakeena_member_profile');
    if (raw) {
      try {
        setProfile(JSON.parse(raw));
      } catch {}
    }

    const savedPhase = localStorage.getItem(`sakeena_hobby_phase_${projectId}`);
    if (savedPhase) setActivePhaseIndex(Number(savedPhase) || 0);

    loadWorkspaceData();
  }, [projectId, loadWorkspaceData]);

  const handleSelectPhase = (idx: number) => {
    triggerHaptic(8);
    setActivePhaseIndex(idx);
    localStorage.setItem(`sakeena_hobby_phase_${projectId}`, String(idx));
    showToast('Tahapan proyek diperbarui');
  };

  const handleAddWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !project) return;

    triggerHaptic(12);
    const metricNum = Math.max(0, Number(logMetric) || 0);
    const cleanNote =
      logNote.trim() ||
      (logType === 'panen'
        ? `Panen ${project.title}`
        : `Aktivitas ${project.title}`);

    const cleanedMeta: Record<string, string> = {};
    Object.entries(metaValues).forEach(([k, v]) => {
      if (v && v.trim() !== '') cleanedMeta[k] = v.trim();
    });

    const created: HobbyLog = {
      id: uuidv4(),
      project_id: project.id,
      family_id: profile.familyId,
      member_id: profile.memberId,
      log_type: logType,
      note: cleanNote,
      metric_value: metricNum,
      metric_unit: project.target_unit || '',
      expense_amount: 0,
      log_date: todayStr,
      metadata: cleanedMeta,
      created_at: new Date().toISOString(),
    };

    setLogs((prev) => [created, ...prev]);
    setLogNote('');
    setLogMetric('');
    setMetaValues({});

    await supabase.from('hobby_logs').insert(created);

    if (
      sendHarvestToKitchen &&
      logType === 'panen' &&
      (project.category === 'berkebun' ||
        project.category === 'beternak' ||
        project.category === 'kuliner_artisan')
    ) {
      try {
        await localDB.pantry_items.add({
          id: uuidv4(),
          family_id: profile.familyId,
          name: cleanNote,
          quantity_label:
            metricNum > 0
              ? `${metricNum} ${project.target_unit || 'porsi'}`
              : 'Hasil panen/olahan rumah',
          category: project.category === 'beternak' ? 'protein' : 'sayur_buah',
          is_available: true,
          updated_at: new Date().toISOString(),
          deleted_at: null,
          sync_status: 'pending',
        });
        syncEngine.syncAll(profile.familyId);
        showToast('Catatan tersimpan & hasil masuk ke Stok Dapur');
        return;
      } catch {}
    }

    showToast('Progres proyek tercatat');
  };

  const handleAddSupplyItem = async (
    name: string,
    qty: number,
    unit: string,
    price: number,
    keyword?: string
  ) => {
    if (!profile || !project || !name.trim()) return;
    triggerHaptic(8);

    const item: HobbySupplyItem = {
      id: uuidv4(),
      project_id: project.id,
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: name.trim(),
      quantity: Math.max(1, qty),
      unit: unit.trim() || 'pcs',
      estimated_price: Math.max(0, price),
      shopee_keyword: keyword || sanitizeShopeeKeyword(name),
      custom_affiliate_url: '',
      is_in_shopping_list: false,
      is_acquired: false,
    };

    setSupplies((prev) => [item, ...prev]);
    showToast(`"${item.item_name}" masuk ke daftar keperluan hobi`);

    await supabase.from('hobby_supplies').insert(item);
  };

  const handleSubmitSupplyForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplyName.trim()) return;
    await handleAddSupplyItem(
      supplyName,
      Number(supplyQty) || 1,
      supplyUnit,
      Number(supplyPrice) || 0
    );
    setSupplyName('');
    setSupplyQty('1');
    setSupplyPrice('');
  };

  const handlePushToShoppingList = async (supply: HobbySupplyItem) => {
    if (!profile || !project) return;
    triggerHaptic(10);
    const def = HOBBY_CATEGORIES[project.category] || HOBBY_CATEGORIES.berkebun;

    const activePockets = getFamilyActivePockets(profile.familyId);
    const rumahPocket =
      activePockets.find(
        (p) =>
          p.key === 'rumah' ||
          p.key === 'hunian' ||
          p.shortLabel.toLowerCase().includes('rumah') ||
          p.label.toLowerCase().includes('rumah')
      ) ||
      activePockets.find((p) => p.key === 'lainnya') ||
      activePockets[0] ||
      DEFAULT_BUDGET_POCKETS[0];

    const affiliateUrl = buildShopeeAffiliateUrl(
      supply.shopee_keyword || supply.item_name,
      supply.custom_affiliate_url,
      def.subId
    );

    const initialStatus = profile.role === 'kid' ? 'requested' : 'approved';

    await localDB.shopping_items.add({
      id: uuidv4(),
      family_id: profile.familyId,
      added_by: profile.memberId,
      item_name: `${supply.item_name} (Hobi: ${project.title})`,
      category: rumahPocket.key,
      quantity: supply.quantity || 1,
      unit: supply.unit || 'pcs',
      estimated_price: Number(supply.estimated_price || 0),
      status: initialStatus,
      marketplace_keyword:
        supply.shopee_keyword || sanitizeShopeeKeyword(supply.item_name),
      affiliate_url: affiliateUrl,
      is_restock_routine: false,
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    });

    syncEngine.syncAll(profile.familyId);

    setSupplies((prev) =>
      prev.map((s) =>
        s.id === supply.id ? { ...s, is_in_shopping_list: true } : s
      )
    );
    await supabase
      .from('hobby_supplies')
      .update({ is_in_shopping_list: true })
      .eq('id', supply.id);

    showToast(
      `"${supply.item_name}" masuk ke Pos ${rumahPocket.shortLabel} di Menu Belanja`
    );
  };

  const handleToggleSupplyAcquired = async (supply: HobbySupplyItem) => {
    triggerHaptic(8);
    const nextVal = !supply.is_acquired;
    setSupplies((prev) =>
      prev.map((s) =>
        s.id === supply.id ? { ...s, is_acquired: nextVal } : s
      )
    );
    await supabase
      .from('hobby_supplies')
      .update({ is_acquired: nextVal })
      .eq('id', supply.id);
  };

  const handleDeleteSupply = async (id: string) => {
    triggerHaptic(10);
    setSupplies((prev) => prev.filter((s) => s.id !== id));
    await supabase.from('hobby_supplies').delete().eq('id', id);
  };

  const totalMetric = useMemo(
    () => logs.reduce((sum, item) => sum + Number(item.metric_value || 0), 0),
    [logs]
  );

  if (!project) {
    return (
      <div className="max-w-5xl mx-auto p-6 text-center space-y-3">
        <p className="text-sm text-stone-500">Memuat ruang kerja proyek...</p>
        <Link
          href="/hobi"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B665A]"
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Kembali ke Daftar Hobi</span>
        </Link>
      </div>
    );
  }

  const def = HOBBY_CATEGORIES[project.category] || HOBBY_CATEGORIES.berkebun;
  const specificFields = HOBBY_SPECIFIC_FIELDS[project.category] || [];

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-28 md:pb-12 antialiased">
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-full bg-stone-900/90 text-white px-4 py-2 text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Header Ruang Kerja Proyek */}
      <section className="rounded-[28px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#5F8A7D] text-white p-5 sm:p-7 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Link
                href="/hobi"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-semibold text-white transition-colors"
              >
                <ArrowLeft size={13} weight="bold" />
                <span>Semua Hobi</span>
              </Link>
              <span className="text-xs text-emerald-100/85">{def.label}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {project.title}
            </h1>
            {project.subtitle && (
              <p className="text-xs sm:text-sm text-emerald-50/85">
                {project.subtitle}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-white/12 border border-white/20 px-4 py-3 text-right shrink-0">
            <p className="text-[11px] text-emerald-100/80">
              Akumulasi {def.metricLabel}
            </p>
            <p className="text-xl font-bold tabular-nums">
              {totalMetric} / {project.target_value} {project.target_unit}
            </p>
          </div>
        </div>
      </section>

      {/* Pelacak Fase & Pilar Tata Kelola */}
      <section className="rounded-3xl bg-white p-4 sm:p-5 ring-1 ring-stone-200/80 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-stone-800">
            Tahapan Pengerjaan ({def.label})
          </p>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setShowPillars((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F5F1] hover:bg-[#EBF3EF] text-[#2F5249] px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer active:scale-95"
          >
            <Compass size={14} weight="duotone" />
            <span>Panduan & Pilar</span>
            {showPillars ? (
              <CaretUp size={12} weight="bold" />
            ) : (
              <CaretDown size={12} weight="bold" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {def.phases.map((phaseName, idx) => {
            const isCurrent = idx === activePhaseIndex;
            const isPassed = idx < activePhaseIndex;
            return (
              <button
                key={phaseName}
                type="button"
                onClick={() => handleSelectPhase(idx)}
                className={`rounded-2xl p-3 text-left transition-all cursor-pointer border active:scale-[0.98] ${
                  isCurrent
                    ? 'bg-[#EBF3EF] border-[#3B665A] text-[#2F5249]'
                    : isPassed
                    ? 'bg-stone-50 border-stone-200 text-stone-500'
                    : 'bg-white border-stone-200/70 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Tahap {idx + 1}
                </span>
                <p className="text-xs font-bold mt-0.5">{phaseName}</p>
              </button>
            );
          })}
        </div>

        {showPillars && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
            <div className="rounded-2xl bg-[#F6F5F1] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <ShieldCheck size={16} weight="duotone" className="text-[#3B665A]" />
                <span>Tata Kelola & SOP</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-stone-600 list-disc pl-4 leading-relaxed">
                {def.pillars.governance.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[#F3F8F5] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2F5249]">
                <Leaf size={16} weight="duotone" className="text-emerald-700" />
                <span>Keberlanjutan</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-stone-600 list-disc pl-4 leading-relaxed">
                {def.pillars.sustainability.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-amber-50/60 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <ArrowsClockwise size={16} weight="duotone" className="text-amber-700" />
                <span>Keberlangsungan</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-stone-600 list-disc pl-4 leading-relaxed">
                {def.pillars.continuity.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Grid Utama 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* KOLOM KIRI: CATAT AKTIVITAS & RIWAYAT */}
        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={handleAddWorkLog}
            className="rounded-3xl bg-white p-5 ring-1 ring-stone-200/80 space-y-3.5"
          >
            <h2 className="text-sm font-bold text-stone-900">
              Catat Aktivitas & Progres ({def.label})
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {def.quickLogs.map((ql) => (
                <button
                  key={ql.label}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setLogType(ql.type);
                    setLogNote(ql.placeholderNote);
                  }}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    logType === ql.type && logNote === ql.placeholderNote
                      ? 'bg-[#3B665A] text-white'
                      : 'bg-[#F6F5F1] hover:bg-[#EBF3EF] text-stone-700'
                  }`}
                >
                  + {ql.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-8">
                <input
                  type="text"
                  required
                  placeholder="Tulis catatan aktivitas, kondisi, atau hasil..."
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder={`Jumlah (${project.target_unit})`}
                  value={logMetric}
                  onChange={(e) => setLogMetric(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F5F1] px-4 text-sm text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {specificFields.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {specificFields.map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.colSpan === 'full' ? 'sm:col-span-2' : 'sm:col-span-1'
                    }
                  >
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      {field.label}
                    </label>
                    {field.type === 'select' ? (
                      <select
                        value={metaValues[field.key] || ''}
                        onChange={(e) =>
                          setMetaValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[40px] rounded-2xl bg-[#F6F5F1] px-3 text-xs font-semibold text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
                      >
                        <option value="">Pilih {field.label}...</option>
                        {field.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        placeholder={field.placeholder}
                        value={metaValues[field.key] || ''}
                        onChange={(e) =>
                          setMetaValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[40px] rounded-2xl bg-[#F6F5F1] px-3.5 text-xs text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {logType === 'panen' &&
              (project.category === 'berkebun' ||
                project.category === 'beternak' ||
                project.category === 'kuliner_artisan') && (
                <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendHarvestToKitchen}
                    onChange={(e) => setSendHarvestToKitchen(e.target.checked)}
                    className="rounded border-stone-300 accent-[#3B665A]"
                  />
                  <Basket size={15} weight="duotone" className="text-[#3B665A]" />
                  <span>Otomatis masukkan hasil panen ke Stok Dapur (/dapur)</span>
                </label>
              )}

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] rounded-full bg-[#3B665A] hover:bg-[#31554B] px-6 text-xs font-bold text-white transition-all cursor-pointer active:scale-95"
            >
              Simpan Catatan Proyek
            </button>
          </form>

          {/* Riwayat Catatan Proyek */}
          <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200/80 space-y-3">
            <h3 className="text-sm font-bold text-stone-900">
              Linimasa Pengerjaan ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-stone-400 py-4 text-center">
                Belum ada catatan pengerjaan pada wadah proyek ini.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {logs.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-stone-800">
                        {item.note}
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {item.log_date} • {item.log_type}
                      </p>
                      {item.metadata && Object.keys(item.metadata).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {Object.entries(item.metadata)
                            .filter(([, val]) => val && String(val).trim() !== '')
                            .map(([k, val]) => (
                              <span
                                key={k}
                                className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600"
                              >
                                {String(val)}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                    {item.metric_value > 0 && (
                      <span className="rounded-full bg-[#EBF3EF] text-[#2F5249] px-2.5 py-0.5 text-xs font-bold tabular-nums shrink-0">
                        +{item.metric_value} {item.metric_unit}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* KOLOM KANAN: KEPERLUAN HOBI */}
        <aside className="lg:col-span-5 rounded-3xl bg-white p-5 ring-1 ring-stone-200/80 space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-900">
                Keperluan & Perlengkapan
              </h2>
              <p className="text-[11px] text-stone-500">
                Masuk Pos Rumah di Belanja atau cek Shopee
              </p>
            </div>
            <Link
              href="/belanja"
              className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] hover:bg-[#DFECE6] text-[#2F5249] px-3 py-1.5 text-[11px] font-bold transition-colors shrink-0"
            >
              <ShoppingBag size={13} weight="bold" />
              <span>Belanja</span>
            </Link>
          </div>

          <form onSubmit={handleSubmitSupplyForm} className="space-y-2">
            <input
              type="text"
              required
              placeholder="Pupuk Organik, Sekam..."
              value={supplyName}
              onChange={(e) => setSupplyName(e.target.value)}
              className="w-full min-h-[42px] rounded-2xl bg-[#F6F5F1] px-4 text-xs text-stone-800 ring-1 ring-stone-200 focus:bg-white focus:ring-2 focus:ring-[#3B665A] focus:outline-none"
            />
            <div className="grid grid-cols-12 gap-2">
              <input
                type="number"
                min="1"
                value={supplyQty}
                onChange={(e) => setSupplyQty(e.target.value)}
                className="col-span-3 min-h-[40px] rounded-2xl bg-[#F6F5F1] px-3 text-xs text-stone-800 ring-1 ring-stone-200 tabular-nums"
              />
              <input
                type="text"
                placeholder="pcs"
                value={supplyUnit}
                onChange={(e) => setSupplyUnit(e.target.value)}
                className="col-span-3 min-h-[40px] rounded-2xl bg-[#F6F5F1] px-3 text-xs text-stone-800 ring-1 ring-stone-200"
              />
              <input
                type="number"
                min="0"
                step="1000"
                placeholder="Est. Harga"
                value={supplyPrice}
                onChange={(e) => setSupplyPrice(e.target.value)}
                className="col-span-4 min-h-[40px] rounded-2xl bg-[#F6F5F1] px-3 text-xs text-stone-800 ring-1 ring-stone-200 tabular-nums"
              />
              <button
                type="submit"
                className="col-span-2 flex items-center justify-center rounded-2xl bg-[#3B665A] hover:bg-[#31554B] text-white cursor-pointer active:scale-95"
                title="Tambah keperluan"
              >
                <Plus size={16} weight="bold" />
              </button>
            </div>
          </form>

          {supplies.length > 0 && (
            <div className="divide-y divide-stone-100 border-t border-stone-100 pt-2">
              {supplies.map((sup) => {
                const shopeeUrl = buildShopeeAffiliateUrl(
                  sup.shopee_keyword || sup.item_name,
                  sup.custom_affiliate_url,
                  def.subId
                );

                return (
                  <div key={sup.id} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSupplyAcquired(sup)}
                        className="flex items-start gap-2 text-left cursor-pointer"
                      >
                        <CheckCircle
                          size={18}
                          weight={sup.is_acquired ? 'fill' : 'regular'}
                          className={`mt-0.5 shrink-0 ${
                            sup.is_acquired
                              ? 'text-[#3B665A]'
                              : 'text-stone-300'
                          }`}
                        />
                        <div>
                          <p
                            className={`text-xs font-bold ${
                              sup.is_acquired
                                ? 'line-through text-stone-400'
                                : 'text-stone-800'
                            }`}
                          >
                            {sup.item_name}
                          </p>
                          <p className="text-[10.5px] text-stone-500 tabular-nums">
                            {sup.quantity} {sup.unit}
                            {sup.estimated_price > 0 &&
                              ` • ~Rp ${Number(
                                sup.estimated_price
                              ).toLocaleString('id-ID')}`}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSupply(sup.id)}
                        className="p-1.5 rounded-full text-stone-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash size={14} weight="bold" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-6">
                      <button
                        type="button"
                        disabled={sup.is_in_shopping_list}
                        onClick={() => handlePushToShoppingList(sup)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer active:scale-95 ${
                          sup.is_in_shopping_list
                            ? 'bg-emerald-50 text-emerald-700 cursor-default'
                            : 'bg-[#F6F5F1] hover:bg-[#EBF3EF] text-[#2F5249]'
                        }`}
                      >
                        {sup.is_in_shopping_list ? (
                          <>
                            <Check size={12} weight="bold" />
                            <span>Masuk Pos Rumah</span>
                          </>
                        ) : (
                          <>
                            <Plus size={12} weight="bold" />
                            <span>Pos Rumah</span>
                          </>
                        )}
                      </button>

                      <a
                        href={shopeeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-[#C46D3B] hover:bg-[#B05E30] px-3 py-1 text-[11px] font-bold text-white transition-colors"
                      >
                        <span>Shopee</span>
                        <ArrowSquareOut size={12} weight="bold" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Rekomendasi Perlengkapan */}
          <div className="pt-2 border-t border-stone-100 space-y-2">
            <p className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
              <Sparkle size={14} weight="fill" className="text-amber-500" />
              <span>Rekomendasi {def.label}</span>
            </p>
            <div className="space-y-1.5">
              {def.supplyPresets.map((preset: HobbySupplyPreset) => {
                const presetShopeeUrl = buildShopeeAffiliateUrl(
                  preset.shopeeKeyword,
                  null,
                  def.subId
                );
                return (
                  <div
                    key={preset.name}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F5F1] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold text-stone-800 truncate">
                        {preset.name}
                      </p>
                      <p className="text-[10px] text-stone-500 tabular-nums">
                        ~Rp {preset.estimatedPrice.toLocaleString('id-ID')} /{' '}
                        {preset.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleAddSupplyItem(
                            preset.name,
                            1,
                            preset.unit,
                            preset.estimatedPrice,
                            preset.shopeeKeyword
                          )
                        }
                        title="Simpan ke daftar keperluan"
                        className="rounded-full bg-white ring-1 ring-stone-200 hover:ring-[#3B665A] p-1.5 text-[#3B665A] cursor-pointer active:scale-90"
                      >
                        <Plus size={13} weight="bold" />
                      </button>
                      <a
                        href={presetShopeeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Lihat produk di Shopee"
                        className="rounded-full bg-[#C46D3B] hover:bg-[#B05E30] p-1.5 text-white"
                      >
                        <ArrowSquareOut size={13} weight="bold" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}