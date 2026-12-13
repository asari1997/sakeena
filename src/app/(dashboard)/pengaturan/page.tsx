'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { localDB } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/db/syncEngine';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
  getFamilyActivePockets,
} from '@/config/budgetPockets';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  CalendarClock,
  Check,
  Cloud,
  Copy,
  Download,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
  Wallet,
} from 'lucide-react';

interface MemberProfile {
  memberId: string;
  familyId: string;
  familyName: string;
  inviteCode?: string;
  fullName: string;
  role: string;
}

interface CachedMember {
  id: string;
  full_name: string;
  role: string;
}

export interface RecurringFinanceRule {
  id: string;
  title: string;
  type: 'income' | 'expense';
  pocketKey: string;
  amount: number;
  dayOfMonth: number;
  isActive: boolean;
  lastAppliedMonth?: string;
}

const INCOME_CATEGORIES = [
  { key: 'gaji', shortLabel: 'Gaji Pokok' },
  { key: 'tunjangan', shortLabel: 'Tunjangan & Bonus' },
  { key: 'usaha', shortLabel: 'Usaha & Sampingan' },
  { key: 'investasi', shortLabel: 'Investasi & Bagi Hasil' },
  { key: 'lainnya', shortLabel: 'Pemasukan Lainnya' },
];

const ROLE_OPTIONS = [
  { value: 'husband', label: 'Suami' },
  { value: 'wife', label: 'Istri' },
  { value: 'parent', label: 'Orang Tua' },
  { value: 'admin', label: 'Pengelola Keluarga' },
  { value: 'kid', label: 'Anak' },
];

const ROLE_LABELS: Record<string, string> = {
  parent: 'Orang Tua',
  admin: 'Pengelola Keluarga',
  husband: 'Suami',
  wife: 'Istri',
  kid: 'Anak',
};

const E2EE_KEY_PREFIX = 'sakeena_family_e2ee_key_';

function formatRoleLabel(role: string): string {
  if (!role) return 'Anggota';
  return ROLE_LABELS[role.toLowerCase()] || role;
}

function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export default function PengaturanPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [familyNameInput, setFamilyNameInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Daftar anggota keluarga
  const [members, setMembers] = useState<CachedMember[]>([]);

  // Konfigurasi Pos Anggaran
  const [allPockets] = useState<BudgetPocketConfig[]>(DEFAULT_BUDGET_POCKETS);
  const [activePocketKeys, setActivePocketKeys] = useState<string[]>([]);
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});

  // Rutinitas Pemasukan & Pengeluaran Bulanan
  const [recurringRules, setRecurringRules] = useState<RecurringFinanceRule[]>(
    []
  );
  const [autoApplyRecurring, setAutoApplyRecurring] = useState<boolean>(true);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recPocket, setRecPocket] = useState<string>(
    DEFAULT_BUDGET_POCKETS[0]?.key || 'dapur'
  );
  const [recAmountNum, setRecAmountNum] = useState<number>(0);
  const [recDay, setRecDay] = useState<number>(1);

  // Kunci Enkripsi End-to-End Obrolan Keluarga
  const [e2eeSecret, setE2eeSecret] = useState('');
  const [showE2eeSecret, setShowE2eeSecret] = useState(false);

  // Status UI & Sinkronisasi
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string>('Tersimpan lokal');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  }, []);

  // Helper mencatat transaksi rutinitas ke Dexie localDB
  const recordRuleTransaction = useCallback(
    async (
      rule: RecurringFinanceRule,
      targetProfile: MemberProfile,
      yearMonth: string
    ) => {
      const safeDay = Math.min(28, Math.max(1, rule.dayOfMonth || 1));
      const txDate = `${yearMonth}-${String(safeDay).padStart(2, '0')}`;
      const nowIso = new Date().toISOString();

      await localDB.transactions.put({
        id: crypto.randomUUID(),
        family_id: targetProfile.familyId,
        recorded_by: targetProfile.memberId,
        title: `${rule.title} (Rutin)`,
        description: `${rule.title} (Rutin)`,
        amount: rule.amount,
        type: rule.type,
        category: rule.pocketKey,
        pocket: rule.pocketKey,
        transaction_date: txDate,
        created_at: nowIso,
        updated_at: nowIso,
        deleted_at: null,
        sync_status: 'pending',
      } as never);
    },
    []
  );

  useEffect(() => {
    const raw = localStorage.getItem('sakeena_member_profile');
    if (!raw) return;

    const parsed: MemberProfile = JSON.parse(raw);
    setProfile(parsed);
    setFullNameInput(parsed.fullName || '');
    setRoleInput(parsed.role || '');
    setFamilyNameInput(parsed.familyName || '');

    // Muat anggota keluarga dari cache lokal lebih dulu
    const cachedMembers = localStorage.getItem(
      `sakeena_members_${parsed.familyId}`
    );
    if (cachedMembers) {
      try {
        setMembers(JSON.parse(cachedMembers));
      } catch {
        // Abaikan jika JSON tidak valid
      }
    }

    // Sinkronkan data profil, role, & daftar anggota langsung dari Supabase family_members
    const syncMemberFromSupabase = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const targetMemberId = user?.id || parsed.memberId;
        if (!targetMemberId) return;

        const { data: currentMember } = await supabase
          .from('family_members')
          .select('id, family_id, full_name, role')
          .eq('id', targetMemberId)
          .maybeSingle();

        if (!currentMember?.family_id) return;

        const { data: familyRow } = await supabase
          .from('families')
          .select('name, invite_code')
          .eq('id', currentMember.family_id)
          .maybeSingle();

        const freshProfile: MemberProfile = {
          memberId: currentMember.id,
          familyId: currentMember.family_id,
          familyName: familyRow?.name || parsed.familyName,
          inviteCode: familyRow?.invite_code || parsed.inviteCode,
          fullName: currentMember.full_name || parsed.fullName,
          role: currentMember.role || parsed.role,
        };

        setProfile(freshProfile);
        setFullNameInput(freshProfile.fullName);
        setRoleInput(freshProfile.role);
        setFamilyNameInput(freshProfile.familyName);
        localStorage.setItem(
          'sakeena_member_profile',
          JSON.stringify(freshProfile)
        );

        const { data: allFamilyMembers } = await supabase
          .from('family_members')
          .select('id, full_name, role')
          .eq('family_id', currentMember.family_id);

        if (allFamilyMembers) {
          setMembers(allFamilyMembers as CachedMember[]);
          localStorage.setItem(
            `sakeena_members_${currentMember.family_id}`,
            JSON.stringify(allFamilyMembers)
          );
        }
      } catch {
        // Tetap gunakan cache lokal jika offline
      }
    };

    syncMemberFromSupabase();

    // Muat pos anggaran aktif & limit nominalnya
    const currentActive = getFamilyActivePockets(parsed.familyId);
    const activeKeys = currentActive.map((p) => p.key);
    setActivePocketKeys(activeKeys);
    if (activeKeys.length > 0) {
      setRecPocket(activeKeys[0]);
    }

    const savedLimits = localStorage.getItem(
      `sakeena_pocket_limits_${parsed.familyId}`
    );
    const parsedLimits: Record<string, number> = savedLimits
      ? JSON.parse(savedLimits)
      : {};
    const mergedLimits: Record<string, number> = {};
    for (const p of DEFAULT_BUDGET_POCKETS) {
      mergedLimits[p.key] = parsedLimits[p.key] ?? p.defaultLimit;
    }
    setPocketLimits(mergedLimits);

    // Muat Kunci E2EE Obrolan Keluarga
    const storedSecret =
      localStorage.getItem(`${E2EE_KEY_PREFIX}${parsed.familyId}`) ||
      `sakeena-e2ee-v1-${parsed.familyId}`;
    setE2eeSecret(storedSecret);

    // Muat Rutinitas Pemasukan & Pengeluaran Bulanan
    const autoFlagRaw = localStorage.getItem(
      `sakeena_recurring_auto_${parsed.familyId}`
    );
    const isAutoOn = autoFlagRaw !== 'false';
    setAutoApplyRecurring(isAutoOn);

    const savedRulesRaw = localStorage.getItem(
      `sakeena_recurring_finance_${parsed.familyId}`
    );
    if (savedRulesRaw) {
      try {
        const loadedRules: RecurringFinanceRule[] = JSON.parse(savedRulesRaw);
        const currentYM = getCurrentYearMonth();
        const todayDay = new Date().getDate();

        if (isAutoOn && parsed.role !== 'kid') {
          let autoExecutedCount = 0;
          const updatedRules = loadedRules.map((rule) => {
            if (
              rule.isActive &&
              rule.lastAppliedMonth !== currentYM &&
              todayDay >= rule.dayOfMonth
            ) {
              recordRuleTransaction(rule, parsed, currentYM).catch(() => {});
              autoExecutedCount += 1;
              return { ...rule, lastAppliedMonth: currentYM };
            }
            return rule;
          });

          if (autoExecutedCount > 0) {
            localStorage.setItem(
              `sakeena_recurring_finance_${parsed.familyId}`,
              JSON.stringify(updatedRules)
            );
            setRecurringRules(updatedRules);
            showToast(
              `${autoExecutedCount} rutinitas keuangan bulan ini otomatis dicatat`
            );
          } else {
            setRecurringRules(loadedRules);
          }
        } else {
          setRecurringRules(loadedRules);
        }
      } catch {
        // Abaikan jika JSON tidak valid
      }
    }
  }, [recordRuleTransaction, showToast]);

  const totalMonthlyBudget = useMemo(() => {
    return allPockets
      .filter((p) => activePocketKeys.includes(p.key))
      .reduce((sum, p) => sum + Number(pocketLimits[p.key] || 0), 0);
  }, [allPockets, activePocketKeys, pocketLimits]);

  const recurringSummary = useMemo(() => {
    const activeRules = recurringRules.filter((r) => r.isActive);
    const totalIncome = activeRules
      .filter((r) => r.type === 'income')
      .reduce((acc, r) => acc + r.amount, 0);
    const totalExpense = activeRules
      .filter((r) => r.type === 'expense')
      .reduce((acc, r) => acc + r.amount, 0);
    return { totalIncome, totalExpense, net: totalIncome - totalExpense };
  }, [recurringRules]);

  // Pastikan opsi select peran selalu mencakup nilai asli dari family_members.role
  const availableRoleOptions = useMemo(() => {
    if (!roleInput) return ROLE_OPTIONS;
    const exists = ROLE_OPTIONS.some(
      (opt) => opt.value.toLowerCase() === roleInput.toLowerCase()
    );
    if (exists) return ROLE_OPTIONS;
    return [{ value: roleInput, label: formatRoleLabel(roleInput) }, ...ROLE_OPTIONS];
  }, [roleInput]);

  // Sinkronkan opsi kategori saat user berganti antara Pemasukan Rutin vs Pengeluaran Rutin
  const handleRecTypeChange = (nextType: 'expense' | 'income') => {
    setRecType(nextType);
    if (nextType === 'income') {
      setRecPocket(INCOME_CATEGORIES[0].key);
    } else {
      const firstActivePocket =
        activePocketKeys[0] || allPockets[0]?.key || 'dapur';
      setRecPocket(firstActivePocket);
    }
  };

  const handleRecAmountChange = (rawVal: string) => {
    const digitsOnly = rawVal.replace(/\D/g, '');
    setRecAmountNum(digitsOnly ? Number(digitsOnly) : 0);
  };

  const resolveRecurringCategoryLabel = (rule: RecurringFinanceRule): string => {
    if (rule.type === 'income') {
      return (
        INCOME_CATEGORIES.find((c) => c.key === rule.pocketKey)?.shortLabel ||
        rule.pocketKey
      );
    }
    return (
      allPockets.find((p) => p.key === rule.pocketKey)?.shortLabel ||
      rule.pocketKey
    );
  };

  const handleCopyInviteCode = () => {
    if (!profile?.inviteCode) return;
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    showToast('Kode undangan keluarga tersalin');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyE2eeKey = () => {
    if (!e2eeSecret) return;
    navigator.clipboard.writeText(e2eeSecret);
    setCopiedKey(true);
    showToast('Kunci enkripsi obrolan tersalin');
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleSaveE2eeKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !e2eeSecret.trim()) return;
    localStorage.setItem(
      `${E2EE_KEY_PREFIX}${profile.familyId}`,
      e2eeSecret.trim()
    );
    showToast('Kunci enkripsi E2EE obrolan diperbarui');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !fullNameInput.trim() || savingProfile) return;

    setSavingProfile(true);
    const nextFullName = fullNameInput.trim();
    const nextRole = roleInput || profile.role;
    const nextFamilyName = familyNameInput.trim() || profile.familyName;

    const updatedProfile: MemberProfile = {
      ...profile,
      fullName: nextFullName,
      role: nextRole,
      familyName: nextFamilyName,
    };

    localStorage.setItem(
      'sakeena_member_profile',
      JSON.stringify(updatedProfile)
    );
    setProfile(updatedProfile);

    if (members.length > 0) {
      const nextMembers = members.map((m) =>
        m.id === updatedProfile.memberId
          ? { ...m, full_name: nextFullName, role: nextRole }
          : m
      );
      setMembers(nextMembers);
      localStorage.setItem(
        `sakeena_members_${profile.familyId}`,
        JSON.stringify(nextMembers)
      );
    }

    try {
      await supabase
        .from('family_members')
        .update({ full_name: nextFullName, role: nextRole })
        .eq('id', profile.memberId);

      if (nextFamilyName !== profile.familyName && profile.role !== 'kid') {
        await supabase
          .from('families')
          .update({ name: nextFamilyName })
          .eq('id', profile.familyId);
      }
      showToast('Profil & peran anggota berhasil disimpan');
    } catch {
      showToast('Profil tersimpan di perangkat');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePocketActive = (key: string) => {
    setActivePocketKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) {
          showToast('Minimal satu pos anggaran harus aktif');
          return prev;
        }
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const handleLimitChange = (key: string, rawVal: string) => {
    const numeric = Number(rawVal.replace(/\D/g, '')) || 0;
    setPocketLimits((prev) => ({ ...prev, [key]: numeric }));
  };

  const handleSaveBudgetConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    localStorage.setItem(
      `sakeena_active_pockets_${profile.familyId}`,
      JSON.stringify(activePocketKeys)
    );
    localStorage.setItem(
      `sakeena_pocket_limits_${profile.familyId}`,
      JSON.stringify(pocketLimits)
    );

    showToast('Konfigurasi pagu & pos anggaran disimpan');
  };

  // Simpan daftar rutinitas ke localStorage
  const saveRecurringList = (nextList: RecurringFinanceRule[]) => {
    if (!profile) return;
    setRecurringRules(nextList);
    localStorage.setItem(
      `sakeena_recurring_finance_${profile.familyId}`,
      JSON.stringify(nextList)
    );
  };

  const handleAddRecurringRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !recTitle.trim()) return;

    if (recAmountNum <= 0) {
      showToast('Masukkan nominal rutinitas yang valid');
      return;
    }

    const parsedDay = Math.min(31, Math.max(1, Number(recDay) || 1));

    const newRule: RecurringFinanceRule = {
      id: crypto.randomUUID(),
      title: recTitle.trim(),
      type: recType,
      pocketKey: recPocket,
      amount: recAmountNum,
      dayOfMonth: parsedDay,
      isActive: true,
    };

    saveRecurringList([newRule, ...recurringRules]);
    setRecTitle('');
    setRecAmountNum(0);
    setRecDay(1);
    showToast(
      `Rutinitas ${
        recType === 'income' ? 'pemasukan' : 'pengeluaran'
      } ditambahkan`
    );
  };

  const handleToggleRecurringActive = (id: string) => {
    const nextList = recurringRules.map((r) =>
      r.id === id ? { ...r, isActive: !r.isActive } : r
    );
    saveRecurringList(nextList);
  };

  const handleDeleteRecurringRule = (id: string) => {
    saveRecurringList(recurringRules.filter((r) => r.id !== id));
    showToast('Jadwal rutinitas dihapus');
  };

  const handleApplyRuleNow = async (rule: RecurringFinanceRule) => {
    if (!profile) return;
    const currentYM = getCurrentYearMonth();
    await recordRuleTransaction(rule, profile, currentYM);

    const nextList = recurringRules.map((r) =>
      r.id === rule.id ? { ...r, lastAppliedMonth: currentYM } : r
    );
    saveRecurringList(nextList);
    syncEngine.syncAll(profile.familyId);
    showToast(`"${rule.title}" dicatat ke transaksi bulan ini`);
  };

  const handleToggleAutoApply = (checked: boolean) => {
    if (!profile) return;
    setAutoApplyRecurring(checked);
    localStorage.setItem(
      `sakeena_recurring_auto_${profile.familyId}`,
      String(checked)
    );
    showToast(
      checked
        ? 'Auto-catat bulanan diaktifkan'
        : 'Auto-catat bulanan dinonaktifkan'
    );
  };

  const handleManualSync = async () => {
    if (!profile || isSyncing) return;
    setIsSyncing(true);
    try {
      await syncEngine.syncAll(profile.familyId);
      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncText(`Tersinkron pukul ${nowTime}`);
      showToast('Sinkronisasi data selesai');
    } catch {
      setLastSyncText('Mode offline aktif');
      showToast('Data aman tersimpan di perangkat');
    } finally {
      setIsSyncing(false);
    }
  };

  // Ekspor seluruh data lokal (Dexie + Rutinitas + Impian + Jurnal + Berdua + Pagu) ke JSON
  const handleExportBackup = async () => {
    if (!profile) return;
    try {
      const [shopping, transactions, activities] = await Promise.all([
        localDB.shopping_items
          .where('family_id')
          .equals(profile.familyId)
          .toArray(),
        localDB.transactions
          .where('family_id')
          .equals(profile.familyId)
          .toArray(),
        localDB.family_activities
          .where('family_id')
          .equals(profile.familyId)
          .toArray(),
      ]);

      const backupPayload = {
        app: 'Sakeena',
        exportedAt: new Date().toISOString(),
        familyId: profile.familyId,
        familyName: profile.familyName,
        localSettings: {
          pocketLimits,
          activePocketKeys,
          recurringRules,
          dreams: JSON.parse(
            localStorage.getItem('sakeena_family_dreams_cache_v1') || '[]'
          ),
          journal: JSON.parse(
            localStorage.getItem(`sakeena_journal_${profile.familyId}`) || '[]'
          ),
          berdua: JSON.parse(
            localStorage.getItem(`sakeena_berdua_${profile.familyId}`) || 'null'
          ),
        },
        database: {
          shopping_items: shopping,
          transactions,
          family_activities: activities,
        },
      };

      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStamp = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `cadangan-sakeena-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast('File cadangan JSON berhasil diunduh');
    } catch {
      showToast('Gagal membuat file cadangan');
    }
  };

  // Pulihkan data dari file JSON cadangan
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed?.app !== 'Sakeena' || !parsed?.database) {
          showToast('Format file cadangan tidak dikenali');
          return;
        }

        const { shopping_items, transactions, family_activities } =
          parsed.database;

        if (Array.isArray(shopping_items) && shopping_items.length > 0) {
          await localDB.shopping_items.bulkPut(
            shopping_items.map((item) => ({
              ...item,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }
        if (Array.isArray(transactions) && transactions.length > 0) {
          await localDB.transactions.bulkPut(
            transactions.map((tx) => ({
              ...tx,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }
        if (Array.isArray(family_activities) && family_activities.length > 0) {
          await localDB.family_activities.bulkPut(
            family_activities.map((act) => ({
              ...act,
              family_id: profile.familyId,
              sync_status: 'pending',
            }))
          );
        }

        if (Array.isArray(parsed.localSettings?.recurringRules)) {
          saveRecurringList(parsed.localSettings.recurringRules);
        }
        if (Array.isArray(parsed.localSettings?.dreams)) {
          localStorage.setItem(
            'sakeena_family_dreams_cache_v1',
            JSON.stringify(parsed.localSettings.dreams)
          );
        }
        if (parsed.localSettings?.journal) {
          localStorage.setItem(
            `sakeena_journal_${profile.familyId}`,
            JSON.stringify(parsed.localSettings.journal)
          );
        }
        if (parsed.localSettings?.berdua) {
          localStorage.setItem(
            `sakeena_berdua_${profile.familyId}`,
            JSON.stringify(parsed.localSettings.berdua)
          );
        }

        showToast('Data berhasil dipulihkan');
      } catch {
        showToast('Gagal membaca file cadangan');
      }
    };
    reader.readAsText(file);
  };

  const handleLogout = () => {
    localStorage.removeItem('sakeena_member_profile');
    router.push('/beranda');
    router.refresh();
  };

  if (!profile) return null;

  const isKid = profile.role.toLowerCase() === 'kid';
  const currentYearMonth = getCurrentYearMonth();

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-2xl bg-[#2F5249] text-white px-4 py-2.5 text-xs font-medium shadow-md">
          <Check className="h-3.5 w-3.5 text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Navigasi */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/beranda"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="sm:text-right">
          <h1 className="text-xl sm:text-2xl font-semibold text-stone-800 tracking-tight">
            Pengaturan
          </h1>
          <p className="text-xs font-normal text-stone-500 mt-0.5">
            Kelola profil, rutinitas keuangan, pagu anggaran, enkripsi & cadangan data
          </p>
        </div>
      </div>

      {/* GRID UTAMA 2 KOLOM: Kiri (5 Kolom) & Kanan (7 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* KOLOM KIRI: Kartu Ruang Keluarga, Anggota, Enkripsi E2EE, Sinkronisasi & Sesi */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          {/* Kartu Identitas Ruang Keluarga & Kode Undangan */}
          <section className="rounded-[26px] bg-gradient-to-br from-[#3B665A] to-[#527F72] text-white p-5 sm:p-6 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.25)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-normal text-white/90">
                  <Home className="h-3 w-3" />
                  Ruang Keluarga Aktif
                </span>
                <h2 className="mt-2 text-lg font-semibold text-white">
                  {profile.familyName}
                </h2>
                <p className="text-xs font-normal text-white/80 mt-0.5">
                  Masuk sebagai {profile.fullName} (
                  {formatRoleLabel(profile.role)})
                </p>
              </div>
            </div>

            {profile.inviteCode && (
              <div className="rounded-2xl bg-white/12 border border-white/15 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-normal text-white/75">
                    Kode Undangan Keluarga
                  </p>
                  <p className="text-sm font-semibold tracking-widest text-white mt-0.5">
                    {profile.inviteCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-3 py-2 text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Daftar Anggota Terdaftar */}
            {members.length > 0 && (
              <div className="pt-1 space-y-2">
                <p className="text-[11px] font-normal text-white/80 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span>Anggota Terhubung ({members.length})</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <span
                      key={m.id}
                      className="rounded-full bg-white/15 px-3 py-1 text-xs font-normal text-white"
                    >
                      {m.full_name} • {formatRoleLabel(m.role)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Kartu Kunci Enkripsi E2EE Obrolan */}
          <form
            onSubmit={handleSaveE2eeKey}
            className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <KeyRound className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-stone-800">
                    Kunci Enkripsi Obrolan (E2EE)
                  </h3>
                  <p className="text-[11px] font-normal text-stone-500">
                    Samakan kunci ini di semua perangkat keluarga
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyE2eeKey}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-2.5 py-1.5 text-[11px] font-medium text-stone-700 cursor-pointer"
              >
                {copiedKey ? (
                  <Check className="h-3.5 w-3.5 text-[#3B665A]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showE2eeSecret ? 'text' : 'password'}
                  value={e2eeSecret}
                  onChange={(e) => setE2eeSecret(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] pl-3 pr-9 py-2 text-xs font-mono text-stone-700 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowE2eeSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                >
                  {showE2eeSecret ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-3 py-2 text-xs font-medium text-white shrink-0 cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>

          {/* Kartu Status Sinkronisasi & Sesi */}
          <section className="rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                  <Cloud className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-stone-800">
                    Sinkronisasi Data
                  </h3>
                  <p className="text-[11px] font-normal text-stone-500">
                    {lastSyncText}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#E7ECE9] px-3 py-2 text-xs font-medium text-stone-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-stone-100">
              {!confirmLogout ? (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200/90 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-4 py-2.5 text-xs font-medium text-stone-600 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar dari Perangkat Ini</span>
                </button>
              ) : (
                <div className="rounded-2xl bg-rose-50/70 border border-rose-200/80 p-3.5 space-y-2.5">
                  <p className="text-xs font-normal text-rose-900">
                    Anda perlu memasukkan kode undangan keluarga lagi untuk masuk
                    kembali. Lanjutkan?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(false)}
                      className="rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-stone-600 border border-stone-200 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Ya, Keluar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* KOLOM KANAN: Profil, Rutinitas Keuangan, Pagu Anggaran & Cadangan Data */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Form Profil & Peran Anggota */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <User className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Profil & Peran Anggota
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Nama tampilan anggota, peran di keluarga & nama ruang keluarga
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-stone-800 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Peran Anggota
                </label>
                <select
                  value={roleInput}
                  disabled={isKid}
                  onChange={(e) => setRoleInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-2.5 text-sm font-medium text-stone-800 disabled:opacity-60 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                >
                  {availableRoleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Nama Ruang Keluarga
                </label>
                <input
                  type="text"
                  disabled={isKid}
                  value={familyNameInput}
                  onChange={(e) => setFamilyNameInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#F8F7F4] px-3.5 py-2.5 text-sm font-medium text-stone-800 disabled:opacity-60 focus:bg-white focus:border-[#4D7C72] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
              </button>
            </div>
          </form>

          {/* 2. Pengaturan Rutinitas Pemasukan & Pengeluaran Bulanan (Khusus Orang Tua) */}
          {!isKid && (
            <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                    <Repeat className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-stone-800">
                      Rutinitas Pemasukan & Pengeluaran
                    </h2>
                    <p className="text-xs font-normal text-stone-500">
                      Jadwal gaji, tagihan rutin, SPP & alokasi tetap setiap tanggal tertentu
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoApplyRecurring}
                    onChange={(e) => handleToggleAutoApply(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 accent-[#3B665A] cursor-pointer"
                  />
                  <span>Auto-catat saat tanggal tiba</span>
                </label>
              </div>

              {/* Ringkasan Arus Rutin Bulanan */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#F8F7F4] p-3 border border-stone-200/60">
                  <p className="text-[11px] text-stone-500">Pemasukan Rutin</p>
                  <p className="text-xs sm:text-sm font-semibold text-[#3B665A] mt-0.5">
                    +Rp {recurringSummary.totalIncome.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8F7F4] p-3 border border-stone-200/60">
                  <p className="text-[11px] text-stone-500">Pengeluaran Rutin</p>
                  <p className="text-xs sm:text-sm font-semibold text-rose-700 mt-0.5">
                    -Rp {recurringSummary.totalExpense.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#EBF3EF]/70 p-3 border border-[#3B665A]/15">
                  <p className="text-[11px] text-[#2F5249]">Selisih Bersih</p>
                  <p className="text-xs sm:text-sm font-semibold text-[#2F5249] mt-0.5">
                    {recurringSummary.net >= 0 ? '+' : '-'}Rp{' '}
                    {Math.abs(recurringSummary.net).toLocaleString('id-ID')}
                  </p>
                </div>
              </div>

              {/* Form Tambah Jadwal Rutinitas Baru */}
              <form
                onSubmit={handleAddRecurringRule}
                className="rounded-2xl bg-[#F8F7F4] p-3.5 sm:p-4 border border-stone-200/75 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      Jenis Transaksi
                    </label>
                    <select
                      value={recType}
                      onChange={(e) =>
                        handleRecTypeChange(
                          e.target.value as 'expense' | 'income'
                        )
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 focus:border-[#4D7C72] focus:outline-none"
                    >
                      <option value="expense">Pengeluaran Rutin</option>
                      <option value="income">Pemasukan Rutin</option>
                    </select>
                  </div>

                  <div className="sm:col-span-8">
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      Keterangan Jadwal
                    </label>
                    <input
                      type="text"
                      required
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder={
                        recType === 'income'
                          ? 'Contoh: Gaji Bulanan / Tunjangan / Bagi Hasil'
                          : 'Contoh: Listrik & WiFi / SPP Anak / Cicilan'
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 focus:border-[#4D7C72] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
                  {/* Dropdown Kategori Otomatis: Sumber Pemasukan vs Pos Pengeluaran */}
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      {recType === 'income'
                        ? 'Sumber Pemasukan'
                        : 'Pos Pengeluaran'}
                    </label>
                    <select
                      value={recPocket}
                      onChange={(e) => setRecPocket(e.target.value)}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 focus:border-[#4D7C72] focus:outline-none"
                    >
                      {recType === 'income'
                        ? INCOME_CATEGORIES.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.shortLabel}
                            </option>
                          ))
                        : allPockets.map((p) => (
                            <option key={p.key} value={p.key}>
                              Pos {p.shortLabel}
                            </option>
                          ))}
                    </select>
                  </div>

                  {/* Input Nominal Numeric Terformat Ribuan */}
                  <div className="col-span-1 sm:col-span-4">
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      Nominal (Rp)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-stone-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={
                          recAmountNum > 0
                            ? recAmountNum.toLocaleString('id-ID')
                            : ''
                        }
                        onChange={(e) => handleRecAmountChange(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border border-stone-200 bg-white pl-8 pr-3 py-2 text-right text-xs font-semibold text-stone-800 focus:border-[#4D7C72] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Pemilih Tanggal Rutinitas Setiap Bulan */}
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      Tanggal Rutin
                    </label>
                    <select
                      value={recDay}
                      onChange={(e) => setRecDay(Number(e.target.value))}
                      aria-label="Tanggal rutinitas setiap bulan"
                      className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-medium text-stone-800 focus:border-[#4D7C72] focus:outline-none"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          Tgl {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-3 py-2 text-xs font-medium text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Daftar Rutinitas Terjadwal */}
              {recurringRules.length === 0 ? (
                <p className="text-center text-xs text-stone-400 py-3">
                  Belum ada jadwal pemasukan atau pengeluaran rutin bulanan.
                </p>
              ) : (
                <div className="space-y-2">
                  {recurringRules.map((rule) => {
                    const categoryLabel = resolveRecurringCategoryLabel(rule);
                    const appliedThisMonth =
                      rule.lastAppliedMonth === currentYearMonth;

                    return (
                      <div
                        key={rule.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl p-3.5 border transition-colors ${
                          rule.isActive
                            ? 'bg-white border-stone-200/80'
                            : 'bg-stone-50/60 border-stone-100 opacity-60'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={rule.isActive}
                            onChange={() =>
                              handleToggleRecurringActive(rule.id)
                            }
                            className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#3B665A] cursor-pointer"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {rule.type === 'income' ? (
                                <ArrowUpCircle className="h-3.5 w-3.5 text-[#3B665A]" />
                              ) : (
                                <ArrowDownCircle className="h-3.5 w-3.5 text-rose-600" />
                              )}
                              <span className="text-xs sm:text-sm font-semibold text-stone-800">
                                {rule.title}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  rule.type === 'income'
                                    ? 'bg-[#EBF3EF] text-[#2F5249]'
                                    : 'bg-[#F3F1EC] text-stone-600'
                                }`}
                              >
                                {categoryLabel}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-3 w-3" />
                                Tiap tgl {rule.dayOfMonth}
                              </span>
                              <span>•</span>
                              <span
                                className={`font-semibold ${
                                  rule.type === 'income'
                                    ? 'text-[#3B665A]'
                                    : 'text-stone-700'
                                }`}
                              >
                                {rule.type === 'income' ? '+' : '-'}Rp{' '}
                                {rule.amount.toLocaleString('id-ID')}
                              </span>
                              {appliedThisMonth && (
                                <span className="rounded-full bg-[#EBF3EF] text-[#2F5249] px-2 py-0.5 text-[10px] font-medium">
                                  Tercatat bulan ini
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleApplyRuleNow(rule)}
                            title="Catat transaksi untuk bulan ini sekarang"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#EBF3EF] hover:bg-[#dcebe4] text-[#2F5249] px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <Play className="h-3 w-3" />
                            <span>Catat Bulan Ini</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteRecurringRule(rule.id)}
                            title="Hapus rutinitas"
                            className="p-1.5 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. Konfigurasi Pos Anggaran Bulanan (Khusus Orang Tua) */}
          {!isKid && (
            <form
              onSubmit={handleSaveBudgetConfig}
              className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                    <Wallet className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-stone-800">
                      Pos & Pagu Anggaran Bulanan
                    </h2>
                    <p className="text-xs font-normal text-stone-500">
                      Pilih pos yang digunakan dan tentukan batas pagu bulanan
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F7F5F0] px-3 py-1.5 text-xs">
                  <span className="text-stone-500">Total Pagu: </span>
                  <strong className="font-semibold text-[#3B665A]">
                    Rp {totalMonthlyBudget.toLocaleString('id-ID')}
                  </strong>
                </div>
              </div>

              <div className="space-y-2.5">
                {allPockets.map((pocket) => {
                  const isActive = activePocketKeys.includes(pocket.key);
                  const limitVal =
                    pocketLimits[pocket.key] ?? pocket.defaultLimit;

                  return (
                    <div
                      key={pocket.key}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-3.5 border transition-colors ${
                        isActive
                          ? 'bg-[#F8F7F4] border-stone-200/80'
                          : 'bg-stone-50/50 border-stone-100 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => handleTogglePocketActive(pocket.key)}
                          className="h-4 w-4 rounded border-stone-300 accent-[#3B665A] cursor-pointer"
                        />
                        <div>
                          <p className="text-sm font-medium text-stone-800">
                            {pocket.shortLabel}
                          </p>
                          <p className="text-[11px] font-normal text-stone-500">
                            {pocket.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <span className="text-xs font-normal text-stone-400">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!isActive}
                          value={limitVal.toLocaleString('id-ID')}
                          onChange={(e) =>
                            handleLimitChange(pocket.key, e.target.value)
                          }
                          className="w-32 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-right text-xs font-semibold text-stone-800 disabled:bg-stone-100 focus:border-[#4D7C72] focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B665A] hover:bg-[#31554B] px-4 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Simpan Pagu Anggaran</span>
                </button>
              </div>
            </form>
          )}

          {/* 4. Cadangan & Pemulihan Data Lokal */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-stone-800">
                  Cadangan & Pemulihan Data
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Unduh salinan transaksi, rutinitas, target impian, jurnal & kenangan dalam format JSON
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-medium text-stone-800 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#3B665A]" />
                <span>Unduh Cadangan (.JSON)</span>
              </button>

              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-medium text-stone-800 transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4 text-stone-600" />
                <span>Pulihkan dari File Cadangan</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}