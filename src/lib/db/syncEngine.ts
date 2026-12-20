import { RealtimeChannel } from '@supabase/supabase-js';
import { localDB } from './dexie';
import { supabase } from '../supabase/client';

function getDeletedTxIds(familyId: string): Set<string> {
  if (typeof window === 'undefined' || !familyId) return new Set();
  try {
    const raw = localStorage.getItem(`sakeena_deleted_tx_ids_${familyId}`);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

class SakeenaSyncEngine {
  private isSyncing = false;
  private realtimeChannel: RealtimeChannel | null = null;
  private activeFamilyId: string | null = null;

  async syncAll(familyId: string): Promise<{ success: boolean; error?: string }> {
    if (this.isSyncing || typeof window === 'undefined' || !navigator.onLine || !familyId) {
      return { success: false, error: 'Offline, missing familyId, or sync in progress' };
    }

    // Pastikan sesi Supabase Auth aktif sebelum push agar tidak ditolak RLS
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      console.warn('[SakeenaSyncEngine] Unauthenticated: sesi Supabase Auth tidak ditemukan');
      return { success: false, error: 'Unauthenticated' };
    }

    this.isSyncing = true;
    const errors: string[] = [];

    try {
      // 1. PUSH: Kirim perubahan lokal yang berstatus 'pending' khusus familyId aktif
      const pushSteps = [
        () => this.pushShoppingItems(familyId),
        () => this.pushTransactions(familyId),
        () => this.pushFamilyActivities(familyId),
        () => this.pushPantryItems(familyId),
        // Data Tumbuh Kembang Anak (children harus duluan agar foreign key child_id valid)
        () => this.pushChildren(familyId),
        () => this.pushGrowthRecords(familyId),
        () => this.pushChildMilestones(familyId),
        () => this.pushChildImmunizations(familyId),
      ];

      for (const step of pushSteps) {
        const err = await step();
        if (err) errors.push(err);
      }

      // 2. PULL: Tarik pembaruan terbaru dari Supabase ke IndexedDB lokal (lindungi data pending)
      await this.pullFromCloud(familyId);

      // 3. CATALOG SYNC: Tarik katalog master ke cache lokal
      await this.syncCatalogItems();

      if (errors.length > 0) {
        const combined = errors.join(' | ');
        console.error('[SakeenaSyncEngine] Partial push errors:', combined);
        return { success: false, error: combined };
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown sync error';
      console.error('[SakeenaSyncEngine] Sync failed:', message);
      return { success: false, error: message };
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Mendengarkan perubahan real-time dari Supabase untuk familyId tertentu
   * dan langsung memperbarui IndexedDB lokal (useLiveQuery otomatis re-render)
   */
  subscribeRealtime(familyId: string) {
    if (typeof window === 'undefined' || !familyId) return;

    if (this.realtimeChannel && this.activeFamilyId === familyId) {
      return;
    }

    this.unsubscribeRealtime();
    this.activeFamilyId = familyId;

    this.realtimeChannel = supabase
      .channel(`sakeena-family-${familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopping_items',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.shopping_items.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.shopping_items.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.transactions.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            const row = payload.new as any;
            const deletedSet = getDeletedTxIds(familyId);
            if (deletedSet.has(row.id)) return;

            await localDB.transactions.put({
              ...row,
              category: row.budget_pocket || 'dapur',
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'family_activities',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.family_activities.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.family_activities.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pantry_items',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.pantry_items.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.pantry_items.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'children',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.children.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.children.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'growth_records',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.growth_records.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.growth_records.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'child_milestones',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.child_milestones.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.child_milestones.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'child_immunizations',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
            await localDB.child_immunizations.delete(String(payload.old.id));
            return;
          }
          if (payload.new && 'id' in payload.new) {
            await localDB.child_immunizations.put({
              ...(payload.new as any),
              sync_status: 'synced',
            });
          }
        }
      )
      .subscribe();
  }

  unsubscribeRealtime() {
    if (this.realtimeChannel) {
      supabase.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
      this.activeFamilyId = null;
    }
  }

  private async pushShoppingItems(familyId: string): Promise<string | null> {
    const pending = await localDB.shopping_items
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map(({ sync_status, ...rest }) => ({
      ...rest,
      family_id: familyId,
    }));

    const { error } = await supabase
      .from('shopping_items')
      .upsert(payload, { onConflict: 'id' });

    if (!error) {
      await localDB.shopping_items.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushShoppingItems error:', error);
    return `shopping_items: ${error.message}`;
  }

  private async pushTransactions(familyId: string): Promise<string | null> {
    const pending = await localDB.transactions
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item: any) => ({
      id: item.id,
      family_id: familyId,
      recorded_by: item.recorded_by ?? null,
      title: item.title,
      amount: Number(item.amount || 0),
      type: item.type,
      budget_pocket: item.budget_pocket || item.category || 'dapur',
      transaction_date: item.transaction_date,
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    let { error } = await supabase
      .from('transactions')
      .upsert(payload, { onConflict: 'id' });

    if (error && error.message.toLowerCase().includes('foreign key')) {
      const retryPayload = payload.map((item) => ({
        ...item,
        recorded_by: null,
      }));
      const retry = await supabase
        .from('transactions')
        .upsert(retryPayload, { onConflict: 'id' });
      error = retry.error;
    }

    if (!error) {
      await localDB.transactions.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushTransactions error:', error);
    return `transactions: ${error.message}`;
  }

  private async pushFamilyActivities(familyId: string): Promise<string | null> {
    const pending = await localDB.family_activities
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item: any) => ({
      id: item.id,
      family_id: familyId,
      assigned_to: item.assigned_to ?? null,
      title: item.title,
      description: item.description ?? null,
      activity_type: item.activity_type,
      scheduled_date: item.scheduled_date,
      is_completed: Boolean(item.is_completed),
      reward_points: Number(item.reward_points || 0),
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    const { error } = await supabase
      .from('family_activities')
      .upsert(payload, { onConflict: 'id' });

    if (!error) {
      await localDB.family_activities.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushFamilyActivities error:', error);
    return `family_activities: ${error.message}`;
  }

  private async pushPantryItems(familyId: string): Promise<string | null> {
    const pending = await localDB.pantry_items
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item) => ({
      id: item.id,
      family_id: familyId,
      name: item.name,
      quantity_label: item.quantity_label,
      category: item.category,
      is_available: Boolean(item.is_available),
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    const { error } = await supabase
      .from('pantry_items')
      .upsert(payload, { onConflict: 'id' });

    if (!error) {
      await localDB.pantry_items.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushPantryItems error:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return `pantry_items: ${error.message}`;
  }

  private async pushChildren(familyId: string): Promise<string | null> {
    const pending = await localDB.children
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item) => ({
      id: item.id,
      family_id: familyId,
      full_name: item.full_name,
      nickname: item.nickname ?? null,
      gender: item.gender,
      birth_date: item.birth_date,
      birth_weight_kg: item.birth_weight_kg ?? null,
      birth_height_cm: item.birth_height_cm ?? null,
      birth_head_circumference_cm: item.birth_head_circumference_cm ?? null,
      blood_type: item.blood_type ?? null,
      allergy_notes: item.allergy_notes ?? null,
      photo_url: item.photo_url ?? null,
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    const { error } = await supabase
      .from('children')
      .upsert(payload, { onConflict: 'id' });

    if (!error) {
      await localDB.children.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushChildren error:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return `children: ${error.message}`;
  }

  private async pushGrowthRecords(familyId: string): Promise<string | null> {
    const pending = await localDB.growth_records
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item) => ({
      id: item.id,
      family_id: familyId,
      child_id: item.child_id,
      measured_date: item.measured_date,
      weight_kg: item.weight_kg ?? null,
      height_cm: item.height_cm ?? null,
      head_circumference_cm: item.head_circumference_cm ?? null,
      arm_circumference_cm: item.arm_circumference_cm ?? null,
      measurement_position: item.measurement_position || 'berbaring',
      notes: item.notes ?? null,
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    const { error } = await supabase
      .from('growth_records')
      .upsert(payload, { onConflict: 'id' });

    if (!error) {
      await localDB.growth_records.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushGrowthRecords error:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return `growth_records: ${error.message}`;
  }

  private async pushChildMilestones(familyId: string): Promise<string | null> {
    const pending = await localDB.child_milestones
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item) => ({
      id: item.id,
      family_id: familyId,
      child_id: item.child_id,
      milestone_key: item.milestone_key,
      age_group_months: Number(item.age_group_months),
      is_achieved: Boolean(item.is_achieved),
      achieved_date: item.achieved_date ?? null,
      notes: item.notes ?? null,
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    let { error } = await supabase
      .from('child_milestones')
      .upsert(payload, { onConflict: 'child_id,milestone_key' });

    // Fallback jika UNIQUE constraint gabungan belum dibuat di Supabase
    if (error && error.message.toLowerCase().includes('no unique or exclusion constraint')) {
      const retry = await supabase
        .from('child_milestones')
        .upsert(payload, { onConflict: 'id' });
      error = retry.error;
    }

    if (!error) {
      await localDB.child_milestones.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushChildMilestones error:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return `child_milestones: ${error.message}`;
  }

  private async pushChildImmunizations(familyId: string): Promise<string | null> {
    const pending = await localDB.child_immunizations
      .where('sync_status')
      .equals('pending')
      .filter((item) => item.family_id === familyId)
      .toArray();
    if (pending.length === 0) return null;

    const payload = pending.map((item) => ({
      id: item.id,
      family_id: familyId,
      child_id: item.child_id,
      vaccine_key: item.vaccine_key,
      status: item.status || 'belum',
      given_date: item.given_date ?? null,
      vaccine_brand: item.vaccine_brand ?? null,
      location: item.location ?? null,
      batch_number: item.batch_number ?? null,
      side_effect_notes: item.side_effect_notes ?? null,
      updated_at: item.updated_at || new Date().toISOString(),
      deleted_at: item.deleted_at ?? null,
    }));

    let { error } = await supabase
      .from('child_immunizations')
      .upsert(payload, { onConflict: 'child_id,vaccine_key' });

    // Fallback jika UNIQUE constraint gabungan belum dibuat di Supabase
    if (error && error.message.toLowerCase().includes('no unique or exclusion constraint')) {
      const retry = await supabase
        .from('child_immunizations')
        .upsert(payload, { onConflict: 'id' });
      error = retry.error;
    }

    if (!error) {
      await localDB.child_immunizations.bulkUpdate(
        pending.map((item) => ({
          key: item.id,
          changes: { sync_status: 'synced' },
        }))
      );
      return null;
    }

    console.error('[SakeenaSyncEngine] pushChildImmunizations error:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return `child_immunizations: ${error.message}`;
  }

  private async pullFromCloud(familyId: string) {
    const [
      shopRes,
      txRes,
      actRes,
      pantryRes,
      childrenRes,
      growthRes,
      milestonesRes,
      immunizationsRes,
    ] = await Promise.all([
      supabase.from('shopping_items').select('*').eq('family_id', familyId),
      supabase.from('transactions').select('*').eq('family_id', familyId),
      supabase.from('family_activities').select('*').eq('family_id', familyId),
      supabase.from('pantry_items').select('*').eq('family_id', familyId),
      supabase.from('children').select('*').eq('family_id', familyId),
      supabase.from('growth_records').select('*').eq('family_id', familyId),
      supabase.from('child_milestones').select('*').eq('family_id', familyId),
      supabase.from('child_immunizations').select('*').eq('family_id', familyId),
    ]);

    const getPendingIds = async (table: any): Promise<Set<string>> => {
      const rows = await table
        .where('sync_status')
        .equals('pending')
        .filter((item: any) => item.family_id === familyId)
        .toArray();
      return new Set(rows.map((r: any) => r.id));
    };

    if (shopRes.data) {
      const pendingIds = await getPendingIds(localDB.shopping_items);
      await localDB.shopping_items.bulkPut(
        shopRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (txRes.data) {
      const deletedSet = getDeletedTxIds(familyId);
      const pendingIds = await getPendingIds(localDB.transactions);
      await localDB.transactions.bulkPut(
        txRes.data
          .filter((row) => !deletedSet.has(row.id) && !pendingIds.has(row.id))
          .map((row) => ({
            ...row,
            category: row.budget_pocket || 'dapur',
            sync_status: 'synced',
          }))
      );
    }
    if (actRes.data) {
      const pendingIds = await getPendingIds(localDB.family_activities);
      await localDB.family_activities.bulkPut(
        actRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (pantryRes.data) {
      const pendingIds = await getPendingIds(localDB.pantry_items);
      await localDB.pantry_items.bulkPut(
        pantryRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (childrenRes.data) {
      const pendingIds = await getPendingIds(localDB.children);
      await localDB.children.bulkPut(
        childrenRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (growthRes.data) {
      const pendingIds = await getPendingIds(localDB.growth_records);
      await localDB.growth_records.bulkPut(
        growthRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (milestonesRes.data) {
      const pendingIds = await getPendingIds(localDB.child_milestones);
      await localDB.child_milestones.bulkPut(
        milestonesRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (immunizationsRes.data) {
      const pendingIds = await getPendingIds(localDB.child_immunizations);
      await localDB.child_immunizations.bulkPut(
        immunizationsRes.data
          .filter((row) => !pendingIds.has(row.id))
          .map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
  }

  private async syncCatalogItems() {
    const { data, error } = await supabase.from('catalog_items').select('*');
    if (!error && data && data.length > 0) {
      await localDB.catalog_items.bulkPut(data);
    }
  }
}

export const syncEngine = new SakeenaSyncEngine();