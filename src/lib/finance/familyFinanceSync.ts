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

function getDefaultLimits(): Record<string, number> {
  const limits: Record<string, number> = {};
  for (const p of DEFAULT_BUDGET_POCKETS) {
    limits[p.key] = p.defaultLimit;
  }
  return limits;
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

    const parsedLimits = rawLimits ? JSON.parse(rawLimits) : {};
    return {
      activePocketKeys: rawActive ? JSON.parse(rawActive) : defaultKeys,
      pocketLimits: { ...defaultLimits, ...parsedLimits },
      recurringRules: rawRules ? JSON.parse(rawRules) : [],
      autoApplyRecurring: rawAuto !== 'false',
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
  localStorage.setItem(
    `sakeena_active_pockets_${familyId}`,
    JSON.stringify(config.activePocketKeys)
  );
  localStorage.setItem(
    `sakeena_pocket_limits_${familyId}`,
    JSON.stringify(config.pocketLimits)
  );
  localStorage.setItem(
    `sakeena_recurring_finance_${familyId}`,
    JSON.stringify(config.recurringRules)
  );
  localStorage.setItem(
    `sakeena_recurring_auto_${familyId}`,
    String(config.autoApplyRecurring)
  );
}

export async function pullFamilyFinanceConfig(
  familyId: string
): Promise<FamilyFinanceConfig> {
  const localCfg = readLocalFinanceConfig(familyId);
  if (!familyId) return localCfg;

  const { data, error } = await supabase
    .from('family_finance_settings')
    .select('*')
    .eq('family_id', familyId)
    .maybeSingle();

  if (error || !data) {
    // Jika belum ada di cloud tapi lokal sudah punya data, dorong sekali ke cloud
    if (
      localCfg.recurringRules.length > 0 ||
      localStorage.getItem(`sakeena_pocket_limits_${familyId}`)
    ) {
      await pushFamilyFinanceConfig(familyId, localCfg);
    }
    return localCfg;
  }

  const defaultLimits = getDefaultLimits();
  const cloudActive =
    Array.isArray(data.active_pockets) && data.active_pockets.length > 0
      ? (data.active_pockets as string[])
      : localCfg.activePocketKeys;

  const merged: FamilyFinanceConfig = {
    activePocketKeys: cloudActive,
    pocketLimits: {
      ...defaultLimits,
      ...((data.pocket_limits as Record<string, number>) || {}),
    },
    recurringRules: Array.isArray(data.recurring_rules)
      ? (data.recurring_rules as RecurringFinanceRule[])
      : [],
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
  writeLocalFinanceConfig(familyId, config);
  if (!familyId) return false;

  const { error } = await supabase.from('family_finance_settings').upsert(
    {
      family_id: familyId,
      active_pockets: config.activePocketKeys,
      pocket_limits: config.pocketLimits,
      recurring_rules: config.recurringRules,
      auto_apply_recurring: config.autoApplyRecurring,
      updated_at: new Date().toISOString(),
      updated_by: updatedBy ?? null,
    },
    { onConflict: 'family_id' }
  );

  return !error;
}

export function resolveActivePocketObjects(
  activeKeys: string[]
): BudgetPocketConfig[] {
  const matched = DEFAULT_BUDGET_POCKETS.filter((p) =>
    activeKeys.includes(p.key)
  );
  return matched.length > 0 ? matched : DEFAULT_BUDGET_POCKETS;
}