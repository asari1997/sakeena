// src/config/whoGrowthStandards.ts

export type GrowthMetricKey = 'weight_kg' | 'height_cm' | 'head_circumference_cm';
export type GenderKey = 'L' | 'P';

export interface WhoRefPoint {
  month: number;
  sd3neg: number; // -3 SD
  sd2neg: number; // -2 SD
  median: number; //  0 SD (Median)
  sd2pos: number; // +2 SD
  sd3pos: number; // +3 SD
}

// Titik referensi standar WHO / Permenkes (KMS) — disederhanakan pada bulan kunci & diinterpolasi
export const WHO_STANDARDS: Record<
  GrowthMetricKey,
  Record<GenderKey, WhoRefPoint[]>
> = {
  weight_kg: {
    L: [
      { month: 0, sd3neg: 2.1, sd2neg: 2.5, median: 3.3, sd2pos: 4.4, sd3pos: 5.0 },
      { month: 1, sd3neg: 2.9, sd2neg: 3.4, median: 4.5, sd2pos: 5.8, sd3pos: 6.6 },
      { month: 2, sd3neg: 3.8, sd2neg: 4.3, median: 5.6, sd2pos: 7.1, sd3pos: 8.0 },
      { month: 3, sd3neg: 4.4, sd2neg: 5.0, median: 6.4, sd2pos: 8.0, sd3pos: 9.0 },
      { month: 4, sd3neg: 4.9, sd2neg: 5.6, median: 7.0, sd2pos: 8.7, sd3pos: 9.7 },
      { month: 5, sd3neg: 5.3, sd2neg: 6.0, median: 7.5, sd2pos: 9.3, sd3pos: 10.4 },
      { month: 6, sd3neg: 5.7, sd2neg: 6.4, median: 7.9, sd2pos: 9.8, sd3pos: 10.9 },
      { month: 9, sd3neg: 6.4, sd2neg: 7.1, median: 8.9, sd2pos: 11.0, sd3pos: 12.3 },
      { month: 12, sd3neg: 6.9, sd2neg: 7.7, median: 9.6, sd2pos: 12.0, sd3pos: 13.3 },
      { month: 18, sd3neg: 7.8, sd2neg: 8.8, median: 10.9, sd2pos: 13.7, sd3pos: 15.3 },
      { month: 24, sd3neg: 8.6, sd2neg: 9.7, median: 12.2, sd2pos: 15.3, sd3pos: 17.1 },
      { month: 30, sd3neg: 9.4, sd2neg: 10.5, median: 13.3, sd2pos: 16.9, sd3pos: 19.0 },
      { month: 36, sd3neg: 10.0, sd2neg: 11.3, median: 14.3, sd2pos: 18.3, sd3pos: 20.7 },
    ],
    P: [
      { month: 0, sd3neg: 2.0, sd2neg: 2.4, median: 3.2, sd2pos: 4.2, sd3pos: 4.8 },
      { month: 1, sd3neg: 2.7, sd2neg: 3.2, median: 4.2, sd2pos: 5.5, sd3pos: 6.2 },
      { month: 2, sd3neg: 3.4, sd2neg: 3.9, median: 5.1, sd2pos: 6.6, sd3pos: 7.5 },
      { month: 3, sd3neg: 4.0, sd2neg: 4.5, median: 5.8, sd2pos: 7.5, sd3pos: 8.5 },
      { month: 4, sd3neg: 4.4, sd2neg: 5.0, median: 6.4, sd2pos: 8.2, sd3pos: 9.3 },
      { month: 5, sd3neg: 4.8, sd2neg: 5.4, median: 6.9, sd2pos: 8.8, sd3pos: 10.0 },
      { month: 6, sd3neg: 5.1, sd2neg: 5.7, median: 7.3, sd2pos: 9.3, sd3pos: 10.6 },
      { month: 9, sd3neg: 5.8, sd2neg: 6.5, median: 8.2, sd2pos: 10.5, sd3pos: 12.0 },
      { month: 12, sd3neg: 6.3, sd2neg: 7.0, median: 8.9, sd2pos: 11.5, sd3pos: 13.1 },
      { month: 18, sd3neg: 7.2, sd2neg: 8.1, median: 10.2, sd2pos: 13.2, sd3pos: 15.1 },
      { month: 24, sd3neg: 8.1, sd2neg: 9.0, median: 11.5, sd2pos: 14.8, sd3pos: 17.0 },
      { month: 30, sd3neg: 8.8, sd2neg: 9.9, median: 12.7, sd2pos: 16.5, sd3pos: 18.9 },
      { month: 36, sd3neg: 9.6, sd2neg: 10.8, median: 13.9, sd2pos: 18.1, sd3pos: 20.9 },
    ],
  },
  height_cm: {
    L: [
      { month: 0, sd3neg: 44.2, sd2neg: 46.1, median: 49.9, sd2pos: 53.7, sd3pos: 55.6 },
      { month: 3, sd3neg: 55.3, sd2neg: 57.3, median: 61.4, sd2pos: 65.5, sd3pos: 67.6 },
      { month: 6, sd3neg: 61.2, sd2neg: 63.3, median: 67.6, sd2pos: 71.9, sd3pos: 74.0 },
      { month: 9, sd3neg: 65.2, sd2neg: 67.5, median: 72.0, sd2pos: 76.5, sd3pos: 78.7 },
      { month: 12, sd3neg: 68.6, sd2neg: 71.0, median: 75.7, sd2pos: 80.5, sd3pos: 82.9 },
      { month: 18, sd3neg: 74.2, sd2neg: 76.9, median: 82.3, sd2pos: 87.7, sd3pos: 90.4 },
      { month: 24, sd3neg: 78.7, sd2neg: 81.7, median: 87.8, sd2pos: 93.9, sd3pos: 97.0 },
      { month: 30, sd3neg: 81.7, sd2neg: 85.1, median: 91.9, sd2pos: 98.7, sd3pos: 102.1 },
      { month: 36, sd3neg: 85.0, sd2neg: 88.7, median: 96.1, sd2pos: 103.5, sd3pos: 107.2 },
    ],
    P: [
      { month: 0, sd3neg: 43.6, sd2neg: 45.4, median: 49.1, sd2pos: 52.9, sd3pos: 54.7 },
      { month: 3, sd3neg: 53.5, sd2neg: 55.6, median: 59.8, sd2pos: 64.0, sd3pos: 66.1 },
      { month: 6, sd3neg: 58.9, sd2neg: 61.2, median: 65.7, sd2pos: 70.3, sd3pos: 72.5 },
      { month: 9, sd3neg: 62.9, sd2neg: 65.3, median: 70.1, sd2pos: 75.0, sd3pos: 77.4 },
      { month: 12, sd3neg: 66.3, sd2neg: 68.9, median: 74.0, sd2pos: 79.2, sd3pos: 81.7 },
      { month: 18, sd3neg: 72.0, sd2neg: 74.9, median: 80.7, sd2pos: 86.5, sd3pos: 89.4 },
      { month: 24, sd3neg: 76.7, sd2neg: 80.0, median: 86.4, sd2pos: 92.9, sd3pos: 96.1 },
      { month: 30, sd3neg: 80.0, sd2neg: 83.6, median: 90.7, sd2pos: 97.7, sd3pos: 101.3 },
      { month: 36, sd3neg: 83.6, sd2neg: 87.4, median: 95.1, sd2pos: 102.7, sd3pos: 106.5 },
    ],
  },
  head_circumference_cm: {
    L: [
      { month: 0, sd3neg: 30.7, sd2neg: 31.9, median: 34.5, sd2pos: 37.0, sd3pos: 38.3 },
      { month: 3, sd3neg: 37.0, sd2neg: 38.1, median: 40.5, sd2pos: 42.9, sd3pos: 44.1 },
      { month: 6, sd3neg: 39.7, sd2neg: 40.9, median: 43.3, sd2pos: 45.8, sd3pos: 47.0 },
      { month: 9, sd3neg: 41.2, sd2neg: 42.4, median: 45.0, sd2pos: 47.5, sd3pos: 48.8 },
      { month: 12, sd3neg: 42.2, sd2neg: 43.5, median: 46.1, sd2pos: 48.6, sd3pos: 49.9 },
      { month: 18, sd3neg: 43.4, sd2neg: 44.7, median: 47.4, sd2pos: 50.0, sd3pos: 51.4 },
      { month: 24, sd3neg: 44.2, sd2neg: 45.5, median: 48.3, sd2pos: 51.0, sd3pos: 52.3 },
    ],
    P: [
      { month: 0, sd3neg: 30.3, sd2neg: 31.5, median: 33.9, sd2pos: 36.2, sd3pos: 37.4 },
      { month: 3, sd3neg: 35.8, sd2neg: 37.1, median: 39.5, sd2pos: 42.0, sd3pos: 43.3 },
      { month: 6, sd3neg: 38.3, sd2neg: 39.6, median: 42.2, sd2pos: 44.8, sd3pos: 46.1 },
      { month: 9, sd3neg: 39.8, sd2neg: 41.2, median: 43.8, sd2pos: 46.5, sd3pos: 47.8 },
      { month: 12, sd3neg: 40.8, sd2neg: 42.2, median: 44.9, sd2pos: 47.6, sd3pos: 49.0 },
      { month: 18, sd3neg: 42.1, sd2neg: 43.5, median: 46.2, sd2pos: 49.0, sd3pos: 50.4 },
      { month: 24, sd3neg: 43.0, sd2neg: 44.4, median: 47.2, sd2pos: 50.0, sd3pos: 51.4 },
    ],
  },
};

/** Hitung usia tepat dalam bulan (desimal) pada tanggal ukur tertentu */
export function ageInMonthsAtDate(birthDateStr: string, targetDateStr: string): number {
  const birth = new Date(birthDateStr).getTime();
  const target = new Date(targetDateStr).getTime();
  if (Number.isNaN(birth) || Number.isNaN(target)) return 0;
  const diffDays = (target - birth) / (1000 * 60 * 60 * 24);
  return Math.max(0, Number((diffDays / 30.4375).toFixed(2)));
}

/** Interpolasi linear referensi WHO pada bulan tertentu */
export function interpolateWhoPoint(
  refs: WhoRefPoint[],
  month: number
): WhoRefPoint {
  if (month <= refs[0].month) return refs[0];
  if (month >= refs[refs.length - 1].month) return refs[refs.length - 1];

  for (let i = 0; i < refs.length - 1; i++) {
    const a = refs[i];
    const b = refs[i + 1];
    if (month >= a.month && month <= b.month) {
      const t = (month - a.month) / (b.month - a.month);
      return {
        month,
        sd3neg: a.sd3neg + (b.sd3neg - a.sd3neg) * t,
        sd2neg: a.sd2neg + (b.sd2neg - a.sd2neg) * t,
        median: a.median + (b.median - a.median) * t,
        sd2pos: a.sd2pos + (b.sd2pos - a.sd2pos) * t,
        sd3pos: a.sd3pos + (b.sd3pos - a.sd3pos) * t,
      };
    }
  }
  return refs[refs.length - 1];
}

/** Klasifikasi status sederhana untuk ditampilkan sebagai badge */
export function classifyGrowthStatus(
  metric: GrowthMetricKey,
  value: number,
  ref: WhoRefPoint
): { label: string; colorClass: string } {
  if (value < ref.sd3neg) {
    return {
      label: metric === 'height_cm' ? 'Sangat Pendek (< -3 SD)' : 'Sangat Kurang (< -3 SD)',
      colorClass: 'bg-rose-100 text-rose-800',
    };
  }
  if (value < ref.sd2neg) {
    return {
      label: metric === 'height_cm' ? 'Pendek (-3 s.d. -2 SD)' : 'Kurang (-3 s.d. -2 SD)',
      colorClass: 'bg-amber-100 text-amber-800',
    };
  }
  if (value <= ref.sd2pos) {
    return {
      label: 'Normal (-2 s.d. +2 SD)',
      colorClass: 'bg-emerald-100 text-emerald-800',
    };
  }
  if (value <= ref.sd3pos) {
    return {
      label: 'Di Atas Rata-rata (+2 s.d. +3 SD)',
      colorClass: 'bg-sky-100 text-sky-800',
    };
  }
  return {
    label: 'Tinggi / Lebih (> +3 SD)',
    colorClass: 'bg-indigo-100 text-indigo-800',
  };
}