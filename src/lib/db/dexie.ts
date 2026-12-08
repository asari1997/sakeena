import Dexie, { Table } from 'dexie';

export type SyncStatus = 'synced' | 'pending' | 'error';

export interface LocalShoppingItem {
  id: string; // UUIDv4
  family_id: string;
  added_by: string;
  item_name: string;
  category: string;
  quantity: number;
  unit: string;
  estimated_price: number;
  status: 'requested' | 'approved' | 'in_cart' | 'purchased';
  marketplace_keyword?: string;
  affiliate_url?: string;
  is_restock_routine: boolean;
  restock_interval_days?: number;
  updated_at: string;
  deleted_at?: string | null;
  // Metadata khusus sinkronisasi lokal
  sync_status: SyncStatus;
}

export interface LocalTransaction {
  id: string;
  family_id: string;
  recorded_by: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  budget_pocket: string;
  transaction_date: string;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalFamilyActivity {
  id: string;
  family_id: string;
  assigned_to?: string;
  title: string;
  activity_type: 'meal_plan' | 'schedule' | 'kid_chore';
  scheduled_date: string;
  is_completed: boolean;
  reward_points: number;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export class SakeenaDatabase extends Dexie {
  shopping_items!: Table<LocalShoppingItem, string>;
  transactions!: Table<LocalTransaction, string>;
  family_activities!: Table<LocalFamilyActivity, string>;

  constructor() {
    super('SakeenaLocalDB');
    
    // Indexing hanya pada kolom yang sering di-filter atau di-sort
    this.version(1).stores({
      shopping_items: 'id, family_id, status, category, sync_status, updated_at',
      transactions: 'id, family_id, budget_pocket, transaction_date, sync_status, updated_at',
      family_activities: 'id, family_id, scheduled_date, activity_type, sync_status, updated_at',
    });
  }
}

export const localDB = new SakeenaDatabase();