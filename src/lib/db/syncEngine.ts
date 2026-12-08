import { localDB, LocalShoppingItem, LocalTransaction, LocalFamilyActivity } from './dexie';
import { supabase } from '../supabase/client';

type SyncableTable = 'shopping_items' | 'transactions' | 'family_activities';

const TABLES: SyncableTable[] = ['shopping_items', 'transactions', 'family_activities'];

class SakeenaSyncEngine {
  private isSyncing = false;
  private realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

  /**
   * 1. PUSH: Kirim semua perubahan lokal yang statusnya 'pending' ke Supabase
   */
  async pushLocalChanges(familyId: string): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    for (const tableName of TABLES) {
      const table = localDB.table(tableName);
      const pendingRecords = await table
        .where('sync_status')
        .equals('pending')
        .and((item) => item.family_id === familyId)
        .toArray();

      if (pendingRecords.length === 0) continue;

      // Hapus field internal 'sync_status' sebelum dikirim ke PostgreSQL Supabase
      const payload = pendingRecords.map(({ sync_status, ...rest }) => rest);

      const { error } = await supabase
        .from(tableName)
        .upsert(payload, { onConflict: 'id' });

      if (!error) {
        // Tandai data lokal sebagai 'synced'
        const syncedIds = pendingRecords.map((r) => r.id);
        await table.where('id').anyOf(syncedIds).modify({ sync_status: 'synced' });
      } else {
        console.error(`[Sakeena Sync] Gagal push tabel ${tableName}:`, error.message);
      }
    }
  }

  /**
   * 2. PULL: Ambil perubahan terbaru dari cloud sejak terakhir kali sinkronisasi
   */
  async pullRemoteChanges(familyId: string): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    for (const tableName of TABLES) {
      const lastSyncKey = `sakeena_last_sync_${tableName}_${familyId}`;
      const lastSyncTime = localStorage.getItem(lastSyncKey) || '1970-01-01T00:00:00.000Z';

      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('family_id', familyId)
        .gt('updated_at', lastSyncTime)
        .order('updated_at', { ascending: true });

      if (error || !data || data.length === 0) continue;

      const table = localDB.table(tableName);

      await localDB.transaction('rw', table, async () => {
        for (const remoteItem of data) {
          const localItem = await table.get(remoteItem.id);

          // Jika lokal masih punya perubahan 'pending' yang lebih baru, jangan ditimpa
          if (
            localItem &&
            localItem.sync_status === 'pending' &&
            new Date(localItem.updated_at) > new Date(remoteItem.updated_at)
          ) {
            continue;
          }

          await table.put({
            ...remoteItem,
            sync_status: 'synced',
          });
        }
      });

      // Simpan timestamp item terbaru sebagai acuan delta sync berikutnya
      const newestTimestamp = data[data.length - 1].updated_at;
      localStorage.setItem(lastSyncKey, newestTimestamp);
    }
  }

  /**
   * 3. FULL DELTA SYNC: Jalankan Push lalu Pull secara berurutan
   */
  async syncAll(familyId: string): Promise<boolean> {
    if (this.isSyncing || !familyId) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

    this.isSyncing = true;
    try {
      await this.pushLocalChanges(familyId);
      await this.pullRemoteChanges(familyId);
      return true;
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * 4. REALTIME LISTENER: Sinkronisasi instan saat anggota keluarga lain mengubah data
   */
  subscribeRealtime(familyId: string): void {
    this.unsubscribeRealtime();

    this.realtimeChannel = supabase
      .channel(`family-sync-${familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          filter: `family_id=eq.${familyId}`,
        },
        async (payload) => {
          const tableName = payload.table as SyncableTable;
          if (!TABLES.includes(tableName)) return;

          const record = payload.new as
            | LocalShoppingItem
            | LocalTransaction
            | LocalFamilyActivity;
          if (!record || !record.id) return;

          const table = localDB.table(tableName);
          const existing = await table.get(record.id);

          if (
            !existing ||
            existing.sync_status !== 'pending' ||
            new Date(record.updated_at) >= new Date(existing.updated_at)
          ) {
            await table.put({
              ...record,
              sync_status: 'synced',
            });
          }
        }
      )
      .subscribe();
  }

  unsubscribeRealtime(): void {
    if (this.realtimeChannel) {
      supabase.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
  }
}

export const syncEngine = new SakeenaSyncEngine();