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
    if (this.isSyncing || typeof window === 'undefined' || !navigator.onLine) {
      return { success: false, error: 'Offline or sync in progress' };
    }

    this.isSyncing = true;
    try {
      // 1. PUSH: Kirim perubahan lokal yang berstatus 'pending' ke Supabase
      await this.pushShoppingItems();
      await this.pushTransactions();
      await this.pushFamilyActivities();

      // 2. PULL: Tarik pembaruan terbaru dari Supabase ke IndexedDB lokal
      await this.pullFromCloud(familyId);

      // 3. CATALOG SYNC: Tarik katalog master ke cache lokal
      await this.syncCatalogItems();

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
      .subscribe();
  }

  unsubscribeRealtime() {
    if (this.realtimeChannel) {
      supabase.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
      this.activeFamilyId = null;
    }
  }

  private async pushShoppingItems() {
    const pending = await localDB.shopping_items
      .where('sync_status')
      .equals('pending')
      .toArray();
    if (pending.length === 0) return;

    const payload = pending.map(({ sync_status, ...rest }) => rest);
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
    } else {
      console.error('[SakeenaSyncEngine] pushShoppingItems error:', error.message);
    }
  }

  private async pushTransactions() {
    const pending = await localDB.transactions
      .where('sync_status')
      .equals('pending')
      .toArray();
    if (pending.length === 0) return;

    // Whitelist kolom sesuai skema asli tabel `transactions` di Supabase (tanpa category & created_at)
    const payload = pending.map((item: any) => ({
      id: item.id,
      family_id: item.family_id,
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

    // Fallback jika recorded_by terkena foreign key constraint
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
    } else {
      console.error('[SakeenaSyncEngine] pushTransactions error:', error.message);
    }
  }

  private async pushFamilyActivities() {
    const pending = await localDB.family_activities
      .where('sync_status')
      .equals('pending')
      .toArray();
    if (pending.length === 0) return;

    const payload = pending.map(({ sync_status, ...rest }) => rest);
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
    } else {
      console.error('[SakeenaSyncEngine] pushFamilyActivities error:', error.message);
    }
  }

  private async pullFromCloud(familyId: string) {
    const [shopRes, txRes, actRes] = await Promise.all([
      supabase.from('shopping_items').select('*').eq('family_id', familyId),
      supabase.from('transactions').select('*').eq('family_id', familyId),
      supabase.from('family_activities').select('*').eq('family_id', familyId),
    ]);

    if (shopRes.data) {
      await localDB.shopping_items.bulkPut(
        shopRes.data.map((row) => ({ ...row, sync_status: 'synced' }))
      );
    }
    if (txRes.data) {
      const deletedSet = getDeletedTxIds(familyId);
      await localDB.transactions.bulkPut(
        txRes.data
          .filter((row) => !deletedSet.has(row.id))
          .map((row) => ({
            ...row,
            category: row.budget_pocket || 'dapur',
            sync_status: 'synced',
          }))
      );
    }
    if (actRes.data) {
      await localDB.family_activities.bulkPut(
        actRes.data.map((row) => ({ ...row, sync_status: 'synced' }))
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