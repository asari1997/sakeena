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
} from '@/config/budgetPockets';
import {
  FamilyFinanceConfig,
  getLastCloudFinanceSyncError,
  pullFamilyFinanceConfig,
  pushFamilyFinanceConfig,
  readLocalFinanceConfig,
  RecurringFinanceRule,
} from '@/lib/finance/familyFinanceSync';
import {
  WarningCircle,
  ArrowCircleDown,
  ArrowLeft,
  ArrowCircleUp,
  CalendarBlank,
  Check,
  Cloud,
  Copy,
  DownloadSimple,
  Eye,
  EyeSlash,
  House,
  Key,
  SignOut,
  Play,
  Plus,
  ArrowsClockwise,
  Repeat,
  FloppyDisk,
  ShieldCheck,
  Trash,
  UploadSimple,
  User,
  Users,
  Wallet,
  Database,
} from '@phosphor-icons/react';

type MobileTab = 'akun' | 'keuangan' | 'data';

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
  anak: 'Anak',
};

const E2EE_KEY_PREFIX = 'sakeena_family_e2ee_key_';

function triggerHaptic(ms = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Abaikan jika browser memblokir
    }
  }
}

function isKidRole(role?: string): boolean {
  const normalized = (role || '').trim().toLowerCase();
  return normalized === 'kid' || normalized === 'anak';
}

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
  const [mobileTab, setMobileTab] = useState<MobileTab>('akun');

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [familyNameInput, setFamilyNameInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [members, setMembers] = useState<CachedMember[]>([]);

  const [allPockets] = useState<BudgetPocketConfig[]>(DEFAULT_BUDGET_POCKETS);
  const [activePocketKeys, setActivePocketKeys] = useState<string[]>([]);
  const [pocketLimits, setPocketLimits] = useState<Record<string, number>>({});
  const [savingBudget, setSavingBudget] = useState(false);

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

  const [e2eeSecret, setE2eeSecret] = useState('');
  const [showE2eeSecret, setShowE2eeSecret] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string>('Tersinkron cloud');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const recordRuleTransaction = useCallback(
    async (
      rule: RecurringFinanceRule,
      targetProfile: MemberProfile,
      yearMonth: string
    ) => {
      const safeDay = Math.min(28, Math.max(1, rule.dayOfMonth || 1));
      const txDate = `${yearMonth}-${String(safeDay).padStart(2, '0')}`;
      const nowIso = new Date().toISOString();
      const resolvedPocket =
        rule.type === 'income' ? 'pemasukan' : rule.pocketKey;

      await localDB.transactions.put({
        id: crypto.randomUUID(),
        family_id: targetProfile.familyId,
        recorded_by: targetProfile.memberId,
        title: `${rule.title} (Rutin)`,
        amount: rule.amount,
        type: rule.type,
        category: resolvedPocket,
        budget_pocket: resolvedPocket,
        transaction_date: txDate,
        updated_at: nowIso,
        deleted_at: null,
        sync_status: 'pending',
      });
    },
    []
  );

  const applyFinanceConfigToState = useCallback(
    (cfg: FamilyFinanceConfig) => {
      const safeActiveKeys = Array.isArray(cfg.activePocketKeys)
        ? cfg.activePocketKeys
        : DEFAULT_BUDGET_POCKETS.map((p) => p.key);
      const safeRules = Array.isArray(cfg.recurringRules)
        ? cfg.recurringRules
        : [];

      setActivePocketKeys(safeActiveKeys);
      setPocketLimits(cfg.pocketLimits || {});
      setRecurringRules(safeRules);
      setAutoApplyRecurring(
        typeof cfg.autoApplyRecurring === 'boolean'
          ? cfg.autoApplyRecurring
          : true
      );

      if (safeActiveKeys.length > 0) {
        setRecPocket((prev) =>
          safeActiveKeys.includes(prev) ? prev : safeActiveKeys[0]
        );
      }
    },
    []
  );

  const syncConfigToCloudWithStatus = useCallback(
    async (
      familyId: string,
      cfg: FamilyFinanceConfig,
      memberId?: string
    ): Promise<boolean> => {
      const ok = await pushFamilyFinanceConfig(familyId, cfg, memberId);
      const errDetail = getLastCloudFinanceSyncError();
      setCloudSyncError(errDetail);

      if (ok) {
        const nowTime = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setLastSyncText(`Tersinkron ${nowTime}`);
      } else {
        setLastSyncText('Gagal sinkron');
      }
      return ok;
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

    const initialLocalCfg = readLocalFinanceConfig(parsed.familyId);
    applyFinanceConfigToState(initialLocalCfg);

    const storedSecret =
      localStorage.getItem(`${E2EE_KEY_PREFIX}${parsed.familyId}`) ||
      `sakeena-e2ee-v1-${parsed.familyId}`;
    setE2eeSecret(storedSecret);

    const syncMemberFromSupabase = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const targetMemberId = parsed.memberId || user?.id;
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

    const syncFinanceSettingsAndAutoApply = async () => {
      const cloudCfg = await pullFamilyFinanceConfig(parsed.familyId);
      setCloudSyncError(getLastCloudFinanceSyncError());
      applyFinanceConfigToState(cloudCfg);

      const currentYM = getCurrentYearMonth();
      const todayDay = new Date().getDate();
      const safeRules = Array.isArray(cloudCfg.recurringRules)
        ? cloudCfg.recurringRules
        : [];

      if (
        cloudCfg.autoApplyRecurring &&
        !isKidRole(parsed.role) &&
        safeRules.length > 0
      ) {
        let autoExecutedCount = 0;
        const updatedRules = safeRules.map((rule) => {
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
          const nextCfg: FamilyFinanceConfig = {
            ...cloudCfg,
            recurringRules: updatedRules,
          };
          setRecurringRules(updatedRules);
          await syncConfigToCloudWithStatus(
            parsed.familyId,
            nextCfg,
            parsed.memberId
          );
          syncEngine.syncAll(parsed.familyId);
          showToast(
            `${autoExecutedCount} rutinitas keuangan bulan ini otomatis dicatat`
          );
        }
      }
    };

    syncMemberFromSupabase();
    syncFinanceSettingsAndAutoApply();

    const channel = supabase
      .channel(`pengaturan-finance-${parsed.familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'family_finance_settings',
          filter: `family_id=eq.${parsed.familyId}`,
        },
        async () => {
          const latest = await pullFamilyFinanceConfig(parsed.familyId);
          applyFinanceConfigToState(latest);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    applyFinanceConfigToState,
    recordRuleTransaction,
    showToast,
    syncConfigToCloudWithStatus,
  ]);

  const totalMonthlyBudget = useMemo(() => {
    return allPockets
      .filter((p) => activePocketKeys.includes(p.key))
      .reduce((sum, p) => sum + Number(pocketLimits[p.key] || 0), 0);
  }, [allPockets, activePocketKeys, pocketLimits]);

  const recurringSummary = useMemo(() => {
    const safeList = Array.isArray(recurringRules) ? recurringRules : [];
    const activeRules = safeList.filter((r) => r.isActive);
    const totalIncome = activeRules
      .filter((r) => r.type === 'income')
      .reduce((acc, r) => acc + r.amount, 0);
    const totalExpense = activeRules
      .filter((r) => r.type === 'expense')
      .reduce((acc, r) => acc + r.amount, 0);
    return { totalIncome, totalExpense, net: totalIncome - totalExpense };
  }, [recurringRules]);

  const availableRoleOptions = useMemo(() => {
    if (!roleInput) return ROLE_OPTIONS;
    const exists = ROLE_OPTIONS.some(
      (opt) => opt.value.toLowerCase() === roleInput.toLowerCase()
    );
    if (exists) return ROLE_OPTIONS;
    return [
      { value: roleInput, label: formatRoleLabel(roleInput) },
      ...ROLE_OPTIONS,
    ];
  }, [roleInput]);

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
    triggerHaptic(8);
    navigator.clipboard.writeText(profile.inviteCode);
    setCopiedCode(true);
    showToast('Kode undangan keluarga tersalin');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyE2eeKey = () => {
    if (!e2eeSecret) return;
    triggerHaptic(8);
    navigator.clipboard.writeText(e2eeSecret);
    setCopiedKey(true);
    showToast('Kunci enkripsi obrolan tersalin');
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleSaveE2eeKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !e2eeSecret.trim()) return;
    triggerHaptic(10);
    localStorage.setItem(
      `${E2EE_KEY_PREFIX}${profile.familyId}`,
      e2eeSecret.trim()
    );
    showToast('Kunci enkripsi E2EE obrolan diperbarui');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !fullNameInput.trim() || savingProfile) return;

    triggerHaptic(10);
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

      if (nextFamilyName !== profile.familyName && !isKidRole(profile.role)) {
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
    triggerHaptic(6);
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

  const handleSaveBudgetConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || savingBudget) return;

    triggerHaptic(10);
    setSavingBudget(true);
    const nextCfg: FamilyFinanceConfig = {
      activePocketKeys,
      pocketLimits,
      recurringRules,
      autoApplyRecurring,
    };

    const ok = await syncConfigToCloudWithStatus(
      profile.familyId,
      nextCfg,
      profile.memberId
    );
    setSavingBudget(false);
    showToast(
      ok
        ? 'Konfigurasi pagu disimpan & disinkronkan ke cloud'
        : 'Pagu tersimpan lokal, gagal unggah ke cloud'
    );
  };

  const saveRecurringList = async (
    nextList: RecurringFinanceRule[],
    nextAutoFlag = autoApplyRecurring
  ): Promise<boolean> => {
    if (!profile) return false;
    setRecurringRules(nextList);

    const nextCfg: FamilyFinanceConfig = {
      activePocketKeys,
      pocketLimits,
      recurringRules: nextList,
      autoApplyRecurring: nextAutoFlag,
    };

    return await syncConfigToCloudWithStatus(
      profile.familyId,
      nextCfg,
      profile.memberId
    );
  };

  const handleAddRecurringRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !recTitle.trim()) return;

    if (recAmountNum <= 0) {
      showToast('Masukkan nominal rutinitas yang valid');
      return;
    }

    triggerHaptic(10);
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

    const synced = await saveRecurringList([newRule, ...recurringRules]);
    setRecTitle('');
    setRecAmountNum(0);
    setRecDay(1);
    showToast(
      synced
        ? `Rutinitas ${
            recType === 'income' ? 'pemasukan' : 'pengeluaran'
          } disimpan ke cloud`
        : 'Tersimpan lokal, gagal unggah ke cloud'
    );
  };

  const handleToggleRecurringActive = async (id: string) => {
    triggerHaptic(6);
    const nextList = recurringRules.map((r) =>
      r.id === id ? { ...r, isActive: !r.isActive } : r
    );
    await saveRecurringList(nextList);
  };

  const handleDeleteRecurringRule = async (id: string) => {
    triggerHaptic(12);
    const synced = await saveRecurringList(
      recurringRules.filter((r) => r.id !== id)
    );
    showToast(
      synced
        ? 'Jadwal rutinitas dihapus dari cloud'
        : 'Jadwal dihapus secara lokal'
    );
  };

  const handleApplyRuleNow = async (rule: RecurringFinanceRule) => {
    if (!profile) return;
    triggerHaptic(10);
    const currentYM = getCurrentYearMonth();
    await recordRuleTransaction(rule, profile, currentYM);

    const nextList = recurringRules.map((r) =>
      r.id === rule.id ? { ...r, lastAppliedMonth: currentYM } : r
    );
    await saveRecurringList(nextList);
    syncEngine.syncAll(profile.familyId);
    showToast(`"${rule.title}" dicatat ke transaksi bulan ini`);
  };

  const handleToggleAutoApply = async (checked: boolean) => {
    if (!profile) return;
    triggerHaptic(6);
    setAutoApplyRecurring(checked);
    await saveRecurringList(recurringRules, checked);
    showToast(
      checked
        ? 'Auto-catat bulanan diaktifkan'
        : 'Auto-catat bulanan dinonaktifkan'
    );
  };

  const handleManualSync = async () => {
    if (!profile || isSyncing) return;
    triggerHaptic(10);
    setIsSyncing(true);
    try {
      await syncEngine.syncAll(profile.familyId);
      const currentCfg: FamilyFinanceConfig = {
        activePocketKeys,
        pocketLimits,
        recurringRules,
        autoApplyRecurring,
      };
      const pushed = await syncConfigToCloudWithStatus(
        profile.familyId,
        currentCfg,
        profile.memberId
      );

      if (pushed) {
        const latestFinance = await pullFamilyFinanceConfig(profile.familyId);
        applyFinanceConfigToState(latestFinance);
        showToast('Sinkronisasi data & pengaturan selesai');
      } else {
        showToast('Gagal mengunggah ke cloud — cek info di bawah');
      }
    } catch {
      setLastSyncText('Mode offline');
      showToast('Data aman tersimpan di perangkat');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportBackup = async () => {
    if (!profile) return;
    triggerHaptic(10);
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
          autoApplyRecurring,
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

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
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

        const nextActiveKeys = Array.isArray(
          parsed.localSettings?.activePocketKeys
        )
          ? parsed.localSettings.activePocketKeys
          : activePocketKeys;
        const nextLimits = parsed.localSettings?.pocketLimits
          ? { ...pocketLimits, ...parsed.localSettings.pocketLimits }
          : pocketLimits;
        const nextRules = Array.isArray(parsed.localSettings?.recurringRules)
          ? parsed.localSettings.recurringRules
          : recurringRules;
        const nextAuto =
          typeof parsed.localSettings?.autoApplyRecurring === 'boolean'
            ? parsed.localSettings.autoApplyRecurring
            : autoApplyRecurring;

        const restoredCfg: FamilyFinanceConfig = {
          activePocketKeys: nextActiveKeys,
          pocketLimits: nextLimits,
          recurringRules: nextRules,
          autoApplyRecurring: nextAuto,
        };
        applyFinanceConfigToState(restoredCfg);
        await syncConfigToCloudWithStatus(
          profile.familyId,
          restoredCfg,
          profile.memberId
        );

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

        syncEngine.syncAll(profile.familyId);
        triggerHaptic(14);
        showToast('Data berhasil dipulihkan & disinkronkan');
      } catch {
        showToast('Gagal membaca file cadangan');
      }
    };
    reader.readAsText(file);
  };

  const handleLogout = () => {
    triggerHaptic(14);
    localStorage.removeItem('sakeena_member_profile');
    router.push('/');
    router.refresh();
  };

  if (!profile) return null;

  const isKid = isKidRole(profile.role);
  const currentYearMonth = getCurrentYearMonth();
  const safeRecurringRules = Array.isArray(recurringRules)
    ? recurringRules
    : [];

  return (
    <div className="max-w-5xl mx-auto space-y-5 lg:space-y-6 pb-28 md:pb-12 antialiased">
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-8 z-50 flex items-center gap-2 rounded-full bg-[#2F5249] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          <Check size={14} weight="bold" className="text-emerald-200" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER MOBILE: Native Tab Title (tanpa tombol Back) */}
      <header className="lg:hidden space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-800 tracking-tight">
              Pengaturan Akun
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              {profile.familyName} • {formatRoleLabel(profile.role)}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold border ${
              cloudSyncError
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-[#EBF3EF] border-[#3B665A]/15 text-[#2F5249]'
            }`}
          >
            <Cloud size={13} weight="fill" />
            <span>{lastSyncText}</span>
          </span>
        </div>

        {/* Mobile Segmented Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-200/60 p-1">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setMobileTab('akun');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
              mobileTab === 'akun'
                ? 'bg-white text-[#2F5249] shadow-xs'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <User size={14} weight={mobileTab === 'akun' ? 'fill' : 'bold'} />
            <span>Akun</span>
          </button>
          {!isKid && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setMobileTab('keuangan');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                mobileTab === 'keuangan'
                  ? 'bg-white text-[#2F5249] shadow-xs'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Wallet
                size={14}
                weight={mobileTab === 'keuangan' ? 'fill' : 'bold'}
              />
              <span>Keuangan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setMobileTab('data');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
              mobileTab === 'data'
                ? 'bg-white text-[#2F5249] shadow-xs'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Database
              size={14}
              weight={mobileTab === 'data' ? 'fill' : 'bold'}
            />
            <span>Data</span>
          </button>
        </div>
      </header>

      {/* HEADER DESKTOP */}
      <div className="hidden lg:flex items-center justify-between gap-3">
        <Link
          href="/beranda"
          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200/80 px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 transition-colors"
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Beranda</span>
        </Link>

        <div className="text-right">
          <h1 className="text-2xl font-bold text-stone-800 tracking-tight">
            Pengaturan Akun & Keluarga
          </h1>
          <p className="text-xs font-normal text-stone-500 mt-0.5">
            Kelola profil, rutinitas keuangan, pagu anggaran, enkripsi & cadangan data
          </p>
        </div>
      </div>

      {/* GRID UTAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* KOLOM KIRI */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-5">
          {/* Kartu Identitas Ruang Keluarga — tampil di Mobile tab 'akun' & Desktop */}
          <section
            className={`${
              mobileTab === 'akun' ? 'block' : 'hidden lg:block'
            } rounded-[26px] bg-gradient-to-br from-[#2F5249] via-[#3B665A] to-[#527F72] text-white p-5 sm:p-6 shadow-[0_12px_28px_-12px_rgba(45,82,72,0.28)] space-y-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-white/95">
                  <House size={13} weight="fill" />
                  Ruang Keluarga Aktif
                </span>
                <h2 className="mt-2.5 text-lg font-bold text-white">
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
                  <p className="text-sm font-bold tracking-widest text-white mt-0.5 font-mono">
                    {profile.inviteCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#2F5249] hover:bg-[#F3F7F5] px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer shrink-0 active:scale-95"
                >
                  {copiedCode ? (
                    <>
                      <Check size={14} weight="bold" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} weight="bold" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {members.length > 0 && (
              <div className="pt-1 space-y-2">
                <p className="text-[11px] font-medium text-white/85 flex items-center gap-1.5">
                  <Users size={14} weight="duotone" />
                  <span>Anggota Terhubung ({members.length})</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <span
                      key={m.id}
                      className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white"
                    >
                      {m.full_name} • {formatRoleLabel(m.role)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Kartu Kunci Enkripsi E2EE — tampil di Mobile tab 'data' & Desktop */}
          <form
            onSubmit={handleSaveE2eeKey}
            className={`${
              mobileTab === 'data' ? 'block' : 'hidden lg:block'
            } rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-3.5 shadow-2xs`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
                  <Key size={18} weight="duotone" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-stone-800 truncate">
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
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F1EC] hover:bg-[#E7ECE9] px-3 py-1.5 text-[11px] font-semibold text-stone-700 cursor-pointer shrink-0"
              >
                {copiedKey ? (
                  <Check size={13} weight="bold" className="text-[#3B665A]" />
                ) : (
                  <Copy size={13} weight="bold" />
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
                    <EyeSlash size={15} weight="bold" />
                  ) : (
                    <Eye size={15} weight="bold" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#3B665A] hover:bg-[#31554B] px-4 py-2 text-xs font-bold text-white shrink-0 cursor-pointer active:scale-95 transition-all"
              >
                Simpan
              </button>
            </div>
          </form>

          {/* Kartu Sinkronisasi — tampil di Mobile tab 'data' & Desktop */}
          <section
            className={`${
              mobileTab === 'data' ? 'block' : 'hidden lg:block'
            } rounded-[26px] bg-white p-5 border border-stone-200/75 space-y-4 shadow-2xs`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A] shrink-0">
                  <Cloud size={18} weight="duotone" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-stone-800">
                    Sinkronisasi Data
                  </h3>
                  <p className="text-[11px] font-normal text-stone-500 truncate">
                    {lastSyncText}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F1EC] hover:bg-[#E7ECE9] px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <ArrowsClockwise
                  size={14}
                  weight="bold"
                  className={isSyncing ? 'animate-spin' : ''}
                />
                <span>{isSyncing ? 'Sinkron...' : 'Sinkronkan'}</span>
              </button>
            </div>

            {cloudSyncError && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-3 flex items-start gap-2 text-[11px] text-amber-900">
                <WarningCircle
                  size={16}
                  weight="fill"
                  className="text-amber-600 shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="font-bold">Info Sinkronisasi Cloud:</p>
                  <p className="break-words mt-0.5">{cloudSyncError}</p>
                </div>
              </div>
            )}

            {/* Logout Desktop (di mobile ada di tab Akun) */}
            <div className="hidden lg:block pt-3 border-t border-stone-100">
              {!confirmLogout ? (
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200/90 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-4 py-2.5 text-xs font-semibold text-stone-600 transition-colors cursor-pointer"
                >
                  <SignOut size={15} weight="bold" />
                  <span>Keluar dari Perangkat Ini</span>
                </button>
              ) : (
                <div className="rounded-2xl bg-rose-50/70 border border-rose-200/80 p-3.5 space-y-2.5">
                  <p className="text-xs font-medium text-rose-900">
                    Yakin ingin keluar dari perangkat ini?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(false)}
                      className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-600 border border-stone-200 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Ya, Keluar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* KOLOM KANAN */}
        <div className="lg:col-span-7 space-y-5 lg:space-y-6">
          {/* 1. Form Profil & Peran Anggota — tampil di Mobile tab 'akun' & Desktop */}
          <form
            onSubmit={handleSaveProfile}
            className={`${
              mobileTab === 'akun' ? 'block' : 'hidden lg:block'
            } rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4 shadow-2xs`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <User size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="text-base font-bold text-stone-800">
                  Profil & Peran Anggota
                </h2>
                <p className="text-xs font-normal text-stone-500">
                  Nama tampilan anggota, peran di keluarga & nama ruang keluarga
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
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
                <label className="block text-xs font-semibold text-stone-600 mb-1">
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
                <label className="block text-xs font-semibold text-stone-600 mb-1">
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2.5 text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <FloppyDisk size={15} weight="bold" />
                <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
              </button>
            </div>
          </form>

          {/* Logout Mobile (khusus tab Akun) */}
          <div
            className={`${
              mobileTab === 'akun' ? 'block lg:hidden' : 'hidden'
            }`}
          >
            {!confirmLogout ? (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white border border-stone-200/80 hover:bg-rose-50 hover:text-rose-700 px-4 py-3.5 text-xs font-bold text-rose-600 shadow-2xs transition-colors cursor-pointer"
              >
                <SignOut size={16} weight="bold" />
                <span>Keluar dari Perangkat Ini</span>
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-50 border border-rose-200/80 p-4 space-y-3">
                <p className="text-xs font-medium text-rose-900">
                  Yakin ingin keluar dari perangkat ini?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-stone-600 border border-stone-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Ya, Keluar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Rutinitas Pemasukan & Pengeluaran Bulanan — tampil di Mobile tab 'keuangan' & Desktop */}
          {!isKid && (
            <section
              className={`${
                mobileTab === 'keuangan' ? 'block' : 'hidden lg:block'
              } rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4 shadow-2xs`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                    <Repeat size={18} weight="duotone" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-stone-800">
                      Rutinitas Pemasukan & Pengeluaran
                    </h2>
                    <p className="text-xs font-normal text-stone-500">
                      Jadwal gaji, tagihan rutin, SPP & cicilan setiap tanggal tertentu
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 cursor-pointer select-none">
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
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-[#F8F7F4] p-2.5 sm:p-3 border border-stone-200/60">
                  <p className="text-[10px] sm:text-[11px] text-stone-500">
                    Pemasukan
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#3B665A] mt-0.5 tabular-nums">
                    +Rp {recurringSummary.totalIncome.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F8F7F4] p-2.5 sm:p-3 border border-stone-200/60">
                  <p className="text-[10px] sm:text-[11px] text-stone-500">
                    Pengeluaran
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-rose-700 mt-0.5 tabular-nums">
                    -Rp {recurringSummary.totalExpense.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#EBF3EF]/70 p-2.5 sm:p-3 border border-[#3B665A]/15">
                  <p className="text-[10px] sm:text-[11px] text-[#2F5249]">
                    Selisih
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#2F5249] mt-0.5 tabular-nums">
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
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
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
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                      Keterangan Jadwal
                    </label>
                    <input
                      type="text"
                      required
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder={
                        recType === 'income'
                          ? 'Contoh: Gaji Bulanan / Tunjangan'
                          : 'Contoh: Listrik & WiFi / SPP Anak'
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 focus:border-[#4D7C72] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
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

                  <div className="col-span-1 sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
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
                        className="w-full rounded-xl border border-stone-200 bg-white pl-8 pr-3 py-2 text-right text-xs font-bold text-stone-800 focus:border-[#4D7C72] focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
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
                      className="w-full inline-flex items-center justify-center gap-1 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-3 py-2 text-xs font-bold text-white cursor-pointer active:scale-95 transition-all"
                    >
                      <Plus size={14} weight="bold" />
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Daftar Rutinitas Terjadwal */}
              {safeRecurringRules.length === 0 ? (
                <p className="text-center text-xs text-stone-400 py-3">
                  Belum ada jadwal pemasukan atau pengeluaran rutin bulanan.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/75 overflow-hidden">
                  {safeRecurringRules.map((rule) => {
                    const categoryLabel = resolveRecurringCategoryLabel(rule);
                    const appliedThisMonth =
                      rule.lastAppliedMonth === currentYearMonth;

                    return (
                      <div
                        key={rule.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 transition-colors ${
                          rule.isActive
                            ? 'bg-white'
                            : 'bg-stone-50/70 opacity-60'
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
                                <ArrowCircleUp
                                  size={16}
                                  weight="fill"
                                  className="text-[#3B665A]"
                                />
                              ) : (
                                <ArrowCircleDown
                                  size={16}
                                  weight="fill"
                                  className="text-rose-600"
                                />
                              )}
                              <span className="text-xs sm:text-sm font-bold text-stone-800">
                                {rule.title}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
                                <CalendarBlank size={12} weight="bold" />
                                Tiap tgl {rule.dayOfMonth}
                              </span>
                              <span>•</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  rule.type === 'income'
                                    ? 'text-[#3B665A]'
                                    : 'text-stone-700'
                                }`}
                              >
                                {rule.type === 'income' ? '+' : '-'}Rp{' '}
                                {rule.amount.toLocaleString('id-ID')}
                              </span>
                              {appliedThisMonth && (
                                <span className="rounded-full bg-[#EBF3EF] text-[#2F5249] px-2 py-0.5 text-[10px] font-semibold">
                                  Tercatat
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleApplyRuleNow(rule)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] hover:bg-[#dcebe4] text-[#2F5249] px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <Play size={11} weight="fill" />
                            <span>Catat</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteRecurringRule(rule.id)}
                            title="Hapus rutinitas"
                            className="p-2 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash size={15} weight="bold" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. Pos & Pagu Anggaran Bulanan — tampil di Mobile tab 'keuangan' & Desktop */}
          {!isKid && (
            <form
              onSubmit={handleSaveBudgetConfig}
              className={`${
                mobileTab === 'keuangan' ? 'block' : 'hidden lg:block'
              } rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4 shadow-2xs`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#3B665A]">
                    <Wallet size={18} weight="duotone" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-stone-800">
                      Pos & Pagu Anggaran Bulanan
                    </h2>
                    <p className="text-xs font-normal text-stone-500">
                      Tersinkron otomatis antara perangkat suami & istri
                    </p>
                  </div>
                </div>

                <div className="rounded-full bg-[#F7F5F0] px-3.5 py-1.5 text-xs tabular-nums">
                  <span className="text-stone-500">Total Pagu: </span>
                  <strong className="font-bold text-[#3B665A]">
                    Rp {totalMonthlyBudget.toLocaleString('id-ID')}
                  </strong>
                </div>
              </div>

              <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/75 overflow-hidden">
                {allPockets.map((pocket) => {
                  const isActive = activePocketKeys.includes(pocket.key);
                  const limitVal =
                    pocketLimits[pocket.key] ?? pocket.defaultLimit;

                  return (
                    <div
                      key={pocket.key}
                      className={`flex items-center justify-between gap-3 p-3.5 transition-colors ${
                        isActive ? 'bg-white' : 'bg-stone-50/70 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => handleTogglePocketActive(pocket.key)}
                          className="h-4 w-4 rounded border-stone-300 accent-[#3B665A] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-800 truncate">
                            {pocket.shortLabel}
                          </p>
                          <p className="text-[11px] font-normal text-stone-500 truncate">
                            {pocket.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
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
                          className="w-28 sm:w-32 rounded-xl border border-stone-200 bg-[#F8F7F4] px-3 py-1.5 text-right text-xs font-bold text-stone-800 disabled:bg-stone-100 focus:bg-white focus:border-[#4D7C72] focus:outline-none tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingBudget}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3B665A] hover:bg-[#31554B] px-5 py-2.5 text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                >
                  <FloppyDisk size={15} weight="bold" />
                  <span>
                    {savingBudget ? 'Menyimpan...' : 'Simpan Pagu Anggaran'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* 4. Cadangan & Pemulihan Data Lokal — tampil di Mobile tab 'data' & Desktop */}
          <section
            className={`${
              mobileTab === 'data' ? 'block' : 'hidden lg:block'
            } rounded-[26px] bg-white p-5 sm:p-6 border border-stone-200/75 space-y-4 shadow-2xs`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F1EC] text-stone-700">
                <ShieldCheck size={18} weight="duotone" />
              </span>
              <div>
                <h2 className="text-base font-bold text-stone-800">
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
                className="flex items-center justify-center gap-2 rounded-full bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-bold text-stone-800 transition-colors cursor-pointer"
              >
                <DownloadSimple size={16} weight="bold" className="text-[#3B665A]" />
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
                className="flex items-center justify-center gap-2 rounded-full bg-[#F8F7F4] hover:bg-[#F0EFEA] border border-stone-200/80 px-4 py-3 text-xs font-bold text-stone-800 transition-colors cursor-pointer"
              >
                <UploadSimple size={16} weight="bold" className="text-stone-600" />
                <span>Pulihkan dari File Cadangan</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}