import { supabase } from '@/lib/supabase/client';
import {
  BudgetPocketConfig,
  DEFAULT_BUDGET_POCKETS,
} from '@/config/budgetPockets';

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

export interface FamilyFinanceConfig {
  activePocketKeys: string[];
  pocketLimits: Record<string, number>;
  recurringRules: RecurringFinanceRule[];
  autoApplyRecurring: boolean;
}

let lastCloudFinanceSyncError: string | null = null;

export function getLastCloudFinanceSyncError(): string | null {
  return lastCloudFinanceSyncError;
}

function getDefaultLimits(): Record<string, number> {
  const limits: Record<string, number> = {};
  for (const p of DEFAULT_BUDGET_POCKETS) {
    limits[p.key] = p.defaultLimit;
  }
  return limits;
}

function normalizeRecurringRules(raw: unknown): RecurringFinanceRule[] {
  if (Array.isArray(raw)) {
    return raw as RecurringFinanceRule[];
  }
  // Tangani jika terlanjur tersimpan dalam bentuk objek { rules: [...] }
  if (raw && typeof raw === 'object' && 'rules' in raw) {
    const nested = (raw as { rules?: unknown }).rules;
    if (Array.isArray(nested)) {
      return nested as RecurringFinanceRule[];
    }
  }
  return [];
}

function normalizeActiveKeys(raw: unknown, fallback: string[]): string[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  return fallback;
}

export function readLocalFinanceConfig(familyId: string): FamilyFinanceConfig {
  const defaultKeys = DEFAULT_BUDGET_POCKETS.map((p) => p.key);
  const defaultLimits = getDefaultLimits();

  if (typeof window === 'undefined' || !familyId) {
    return {
      activePocketKeys: defaultKeys,
      pocketLimits: defaultLimits,
      recurringRules: [],
      autoApplyRecurring: true,
    };
  }

  try {
    const rawActive = localStorage.getItem(`sakeena_active_pockets_${familyId}`);
    const rawLimits = localStorage.getItem(`sakeena_pocket_limits_${familyId}`);
    const rawRules = localStorage.getItem(`sakeena_recurring_finance_${familyId}`);
    const rawAuto = localStorage.getItem(`sakeena_recurring_auto_${familyId}`);

    const parsedActive = rawActive ? JSON.parse(rawActive) : defaultKeys;
    const parsedLimits = rawLimits ? JSON.parse(rawLimits) : {};
    const parsedRulesRaw = rawRules ? JSON.parse(rawRules) : [];

    // Pulihkan flag autoApply jika sebelumnya sempat tersimpan di dalam objek rules
    let inferredAuto = rawAuto !== 'false';
    if (
      rawAuto === null &&
      parsedRulesRaw &&
      typeof parsedRulesRaw === 'object' &&
      !Array.isArray(parsedRulesRaw) &&
      'autoApply' in parsedRulesRaw
    ) {
      inferredAuto = Boolean((parsedRulesRaw as { autoApply?: unknown }).autoApply);
    }

    return {
      activePocketKeys: normalizeActiveKeys(parsedActive, defaultKeys),
      pocketLimits: {
        ...defaultLimits,
        ...(parsedLimits && typeof parsedLimits === 'object' ? parsedLimits : {}),
      },
      recurringRules: normalizeRecurringRules(parsedRulesRaw),
      autoApplyRecurring: inferredAuto,
    };
  } catch {
    return {
      activePocketKeys: defaultKeys,
      pocketLimits: defaultLimits,
      recurringRules: [],
      autoApplyRecurring: true,
    };
  }
}

export function writeLocalFinanceConfig(
  familyId: string,
  config: FamilyFinanceConfig
) {
  if (typeof window === 'undefined' || !familyId) return;

  const safeConfig: FamilyFinanceConfig = {
    activePocketKeys: normalizeActiveKeys(
      config.activePocketKeys,
      DEFAULT_BUDGET_POCKETS.map((p) => p.key)
    ),
    pocketLimits: config.pocketLimits || getDefaultLimits(),
    recurringRules: normalizeRecurringRules(config.recurringRules),
    autoApplyRecurring: Boolean(config.autoApplyRecurring),
  };

  localStorage.setItem(
    `sakeena_active_pockets_${familyId}`,
    JSON.stringify(safeConfig.activePocketKeys)
  );
  localStorage.setItem(
    `sakeena_pocket_limits_${familyId}`,
    JSON.stringify(safeConfig.pocketLimits)
  );
  localStorage.setItem(
    `sakeena_recurring_finance_${familyId}`,
    JSON.stringify(safeConfig.recurringRules)
  );
  localStorage.setItem(
    `sakeena_recurring_auto_${familyId}`,
    String(safeConfig.autoApplyRecurring)
  );
}

async function ensureSupabaseAuthSession(): Promise<string | null> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.id) return user.id;

    const { data: anonData } = await supabase.auth.signInAnonymously();
    return anonData?.user?.id || null;
  } catch {
    return null;
  }
}

export async function pullFamilyFinanceConfig(
  familyId: string
): Promise<FamilyFinanceConfig> {
  const localCfg = readLocalFinanceConfig(familyId);
  if (!familyId) return localCfg;

  await ensureSupabaseAuthSession();

  const { data, error } = await supabase
    .from('family_finance_settings')
    .select('*')
    .eq('family_id', familyId)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      lastCloudFinanceSyncError = `${error.code || 'PULL_ERR'}: ${error.message}`;
    }
    // Jika belum ada di cloud tapi lokal sudah punya data, dorong sekali ke cloud
    if (
      localCfg.recurringRules.length > 0 ||
      localStorage.getItem(`sakeena_pocket_limits_${familyId}`)
    ) {
      await pushFamilyFinanceConfig(familyId, localCfg);
    }
    return localCfg;
  }

  lastCloudFinanceSyncError = null;
  const defaultLimits = getDefaultLimits();
  const cloudActive = normalizeActiveKeys(
    data.active_pockets,
    localCfg.activePocketKeys
  );

  const merged: FamilyFinanceConfig = {
    activePocketKeys: cloudActive,
    pocketLimits: {
      ...defaultLimits,
      ...((data.pocket_limits && typeof data.pocket_limits === 'object'
        ? data.pocket_limits
        : {}) as Record<string, number>),
    },
    recurringRules: normalizeRecurringRules(data.recurring_rules),
    autoApplyRecurring:
      typeof data.auto_apply_recurring === 'boolean'
        ? data.auto_apply_recurring
        : true,
  };

  writeLocalFinanceConfig(familyId, merged);
  return merged;
}

export async function pushFamilyFinanceConfig(
  familyId: string,
  config: FamilyFinanceConfig,
  updatedBy?: string
): Promise<boolean> {
  const safeConfig: FamilyFinanceConfig = {
    activePocketKeys: normalizeActiveKeys(
      config.activePocketKeys,
      DEFAULT_BUDGET_POCKETS.map((p) => p.key)
    ),
    pocketLimits: config.pocketLimits || getDefaultLimits(),
    recurringRules: normalizeRecurringRules(config.recurringRules),
    autoApplyRecurring: Boolean(config.autoApplyRecurring),
  };

  writeLocalFinanceConfig(familyId, safeConfig);
  if (!familyId) return false;

  const authUserId = await ensureSupabaseAuthSession();

  const { error } = await supabase.from('family_finance_settings').upsert(
    {
      family_id: familyId,
      active_pockets: safeConfig.activePocketKeys,
      pocket_limits: safeConfig.pocketLimits,
      recurring_rules: safeConfig.recurringRules,
      auto_apply_recurring: safeConfig.autoApplyRecurring,
      updated_at: new Date().toISOString(),
      updated_by: updatedBy ?? authUserId ?? null,
    },
    { onConflict: 'family_id' }
  );

  if (error) {
    lastCloudFinanceSyncError = `${error.code || 'PUSH_ERR'}: ${error.message}`;
    return false;
  }

  lastCloudFinanceSyncError = null;
  return true;
}

export function resolveActivePocketObjects(
  activeKeys: string[]
): BudgetPocketConfig[] {
  const safeKeys = Array.isArray(activeKeys) ? activeKeys : [];
  const matched = DEFAULT_BUDGET_POCKETS.filter((p) =>
    safeKeys.includes(p.key)
  );
  return matched.length > 0 ? matched : DEFAULT_BUDGET_POCKETS;
}