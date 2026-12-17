import { v4 as uuidv4 } from 'uuid';

export interface PantryStockItem {
  id: string;
  name: string;
  qtyLabel: string;
  category: 'pokok' | 'protein' | 'sayur_buah' | 'bumbu' | 'lainnya';
  status: 'tersedia' | 'menipis' | 'habis';
  updatedAt: string;
}

export function getPantryStorageKey(familyId: string) {
  return `sakeena_pantry_stock_${familyId}`;
}

export function readPantryStock(familyId: string): PantryStockItem[] {
  if (typeof window === 'undefined' || !familyId) return [];
  try {
    const raw = localStorage.getItem(getPantryStorageKey(familyId));
    return raw ? (JSON.parse(raw) as PantryStockItem[]) : [];
  } catch {
    return [];
  }
}

export function savePantryStock(familyId: string, items: PantryStockItem[]) {
  if (typeof window === 'undefined' || !familyId) return;
  localStorage.setItem(getPantryStorageKey(familyId), JSON.stringify(items));
}

function guessPantryCategory(name: string): PantryStockItem['category'] {
  const n = name.toLowerCase();
  if (/beras|minyak|gula|tepung|mie|roti|gas|elpiji/.test(n)) return 'pokok';
  if (/ayam|telur|ikan|daging|sapi|udang|tahu|tempe|sosis|susu/.test(n)) return 'protein';
  if (/bayam|kangkung|sawi|wortel|tomat|cabai|buncis|pisang|apel|jeruk|sayur|buah|jagung/.test(n)) return 'sayur_buah';
  if (/bawang|kecap|saus|garam|lada|merica|kaldu|santan|kunyit|jahe|lengkuas|ketumbar/.test(n)) return 'bumbu';
  return 'lainnya';
}

/**
 * Dipanggil dari /belanja saat item dapur selesai dibeli:
 * - Jika nama barang sudah ada di stok dapur → status otomatis jadi 'tersedia' & qtyLabel diperbarui
 * - Jika belum ada → otomatis dibuatkan item baru di stok dapur
 */
export function upsertPurchasedItemToPantry(
  familyId: string,
  itemName: string,
  quantity: number,
  unit: string
) {
  if (!familyId || !itemName.trim()) return;
  const current = readPantryStock(familyId);
  const cleanName = itemName.trim();
  const qtyText = `${quantity || 1} ${unit || 'pcs'}`.trim();
  const now = new Date().toISOString();

  const existingIdx = current.findIndex(
    (p) =>
      p.name.toLowerCase() === cleanName.toLowerCase() ||
      cleanName.toLowerCase().includes(p.name.toLowerCase()) ||
      p.name.toLowerCase().includes(cleanName.toLowerCase())
  );

  let next: PantryStockItem[];
  if (existingIdx >= 0) {
    next = current.map((item, idx) =>
      idx === existingIdx
        ? { ...item, qtyLabel: qtyText, status: 'tersedia', updatedAt: now }
        : item
    );
  } else {
    next = [
      {
        id: uuidv4(),
        name: cleanName,
        qtyLabel: qtyText,
        category: guessPantryCategory(cleanName),
        status: 'tersedia',
        updatedAt: now,
      },
      ...current,
    ];
  }

  savePantryStock(familyId, next);
}