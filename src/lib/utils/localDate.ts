/**
 * Mengembalikan tanggal lokal perangkat dalam format YYYY-MM-DD
 * (tidak tergeser oleh konversi UTC / GMT+0).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mengembalikan prefiks bulan lokal YYYY-MM.
 */
export function getLocalYearMonth(date: Date = new Date()): string {
  return getLocalDateString(date).slice(0, 7);
}

/**
 * Mengembalikan string tanggal & jam lokal format YYYY-MM-DDTHH:00
 * untuk dicocokkan langsung dengan response Open-Meteo (timezone=auto).
 */
export function getLocalHourPrefix(date: Date = new Date()): string {
  const datePart = getLocalDateString(date);
  const hour = String(date.getHours()).padStart(2, '0');
  return `${datePart}T${hour}`;
}

/**
 * Menggeser tanggal lokal sebanyak N hari (misal +1 untuk besok, -1 untuk kemarin).
 */
export function getRelativeLocalDateString(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getLocalDateString(d);
}