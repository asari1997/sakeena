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

export interface LocalChild {
  id: string;
  family_id: string;
  full_name: string;
  nickname?: string | null;
  gender: 'L' | 'P';
  birth_date: string; // format YYYY-MM-DD
  birth_weight_kg?: number | null;
  birth_height_cm?: number | null;
  birth_head_circumference_cm?: number | null;
  blood_type?: string | null;
  allergy_notes?: string | null;
  photo_url?: string | null;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalGrowthRecord {
  id: string;
  family_id: string;
  child_id: string;
  measured_date: string; // format YYYY-MM-DD
  weight_kg?: number | null;
  height_cm?: number | null;
  head_circumference_cm?: number | null;
  arm_circumference_cm?: number | null;
  measurement_position: 'berbaring' | 'berdiri';
  notes?: string | null;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalChildMilestone {
  id: string;
  family_id: string;
  child_id: string;
  milestone_key: string;
  age_group_months: number;
  is_achieved: boolean;
  achieved_date?: string | null;
  notes?: string | null;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalChildImmunization {
  id: string;
  family_id: string;
  child_id: string;
  vaccine_key: string;
  status: 'belum' | 'sudah' | 'terlewat' | 'ditunda';
  given_date?: string | null;
  vaccine_brand?: string | null;
  location?: string | null;
  batch_number?: string | null;
  side_effect_notes?: string | null;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export interface LocalPantryItem {
  id: string;
  family_id: string;
  name: string;
  quantity_label: string;
  category: string;
  is_available: boolean;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

export class SakeenaDatabase extends Dexie {
  shopping_items!: Table<LocalShoppingItem, string>;
  transactions!: Table<LocalTransaction, string>;
  family_activities!: Table<LocalFamilyActivity, string>;
  catalog_items!: Table<LocalCatalogItem, string>;
  children!: Table<LocalChild, string>;
  growth_records!: Table<LocalGrowthRecord, string>;
  child_milestones!: Table<LocalChildMilestone, string>;
  child_immunizations!: Table<LocalChildImmunization, string>;
  pantry_items!: Table<LocalPantryItem, string>;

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

    // Versi 3: Tambah tabel Pantau Tumbuh Kembang Anak
    this.version(3).stores({
      shopping_items: 'id, family_id, status, category, sync_status, updated_at',
      transactions: 'id, family_id, type, budget_pocket, category, transaction_date, sync_status',
      family_activities: 'id, family_id, activity_type, scheduled_date, sync_status',
      catalog_items: 'id, name, category, item_type, is_featured',
      children: 'id, family_id, sync_status',
      growth_records: 'id, family_id, child_id, measured_date, sync_status',
      child_milestones: 'id, family_id, child_id, milestone_key, age_group_months, sync_status',
      child_immunizations: 'id, family_id, child_id, vaccine_key, status, sync_status',
    });

    // Versi 4: Tambah tabel Stok Dapur (pantry_items) untuk integrasi panen Hobi -> /dapur
    this.version(4).stores({
      shopping_items: 'id, family_id, status, category, sync_status, updated_at',
      transactions: 'id, family_id, type, budget_pocket, category, transaction_date, sync_status',
      family_activities: 'id, family_id, activity_type, scheduled_date, sync_status',
      catalog_items: 'id, name, category, item_type, is_featured',
      children: 'id, family_id, sync_status',
      growth_records: 'id, family_id, child_id, measured_date, sync_status',
      child_milestones: 'id, family_id, child_id, milestone_key, age_group_months, sync_status',
      child_immunizations: 'id, family_id, child_id, vaccine_key, status, sync_status',
      pantry_items: 'id, family_id, category, is_available, sync_status',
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