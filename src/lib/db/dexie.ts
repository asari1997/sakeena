import Dexie, { type Table } from 'dexie';

export type SyncStatus = 'synced' | 'pending' | 'error';

export interface LocalShoppingItem {
  id: string;
  family_id: string;
  added_by: string;
  item_name: string;
  category: string;
  quantity: number;
  unit: string;
  estimated_price: number;
  status: 'requested' | 'approved' | 'in_cart' | 'purchased';
  marketplace_keyword: string;
  affiliate_url?: string;
  is_restock_routine: boolean;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalTransaction {
  id: string;
  family_id: string;
  recorded_by: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  budget_pocket?: string;
  category?: string;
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
  description?: string | null;
  activity_type: 'meal_plan' | 'kid_chore' | 'schedule';
  scheduled_date: string;
  is_completed: boolean;
  reward_points: number;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalCatalogItem {
  id: string;
  name: string;
  category: string;
  item_type: 'product' | 'expense_only';
  default_unit: string;
  estimated_price: number;
  shopee_keyword: string;
  shopee_affiliate_url?: string | null;
  is_featured: boolean;
  updated_at: string;
}

export class SakeenaDatabase extends Dexie {
  shopping_items!: Table<LocalShoppingItem, string>;
  transactions!: Table<LocalTransaction, string>;
  family_activities!: Table<LocalFamilyActivity, string>;
  catalog_items!: Table<LocalCatalogItem, string>;

  constructor() {
    super('SakeenaOfflineDB');

    this.version(1).stores({
      shopping_items: 'id, family_id, status, category, sync_status, updated_at',
      transactions: 'id, family_id, type, budget_pocket, transaction_date, sync_status',
      family_activities: 'id, family_id, activity_type, scheduled_date, sync_status',
    });

    this.version(2).stores({
      shopping_items: 'id, family_id, status, category, sync_status, updated_at',
      transactions: 'id, family_id, type, budget_pocket, category, transaction_date, sync_status',
      family_activities: 'id, family_id, activity_type, scheduled_date, sync_status',
      catalog_items: 'id, name, category, item_type, is_featured',
    });

    // Jaga kompatibilitas antara field `category` dan `budget_pocket` saat tulis & baca
    this.transactions.hook('creating', (_primKey, obj) => {
      const pocket = obj.category || obj.budget_pocket || 'dapur';
      obj.category = pocket;
      obj.budget_pocket = pocket;
    });

    this.transactions.hook('reading', (obj) => {
      if (obj) {
        const pocket = obj.category || obj.budget_pocket || 'dapur';
        obj.category = pocket;
        obj.budget_pocket = pocket;
      }
      return obj;
    });
  }
}

export const localDB = new SakeenaDatabase();