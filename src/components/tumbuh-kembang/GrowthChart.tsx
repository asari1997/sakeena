'use client';

import { useMemo, useState } from 'react';
import { LocalGrowthRecord } from '@/lib/db/dexie';
import {
  ageInMonthsAtDate,
  classifyGrowthStatus,
  GenderKey,
  GrowthMetricKey,
  interpolateWhoPoint,
  WHO_STANDARDS,
} from '@/config/whoGrowthStandards';

interface GrowthChartProps {
  records: LocalGrowthRecord[];
  gender: GenderKey;
  birthDate: string;
}

const METRIC_CONFIG: Record<
  GrowthMetricKey,
  { label: string; shortLabel: string; unit: string; color: string }
> = {
  weight_kg: {
    label: 'Berat Badan menurut Usia (BB/U)',
    shortLabel: 'BB/U',
    unit: 'kg',
    color: '#1E293B',
  },
  height_cm: {
    label: 'Tinggi/Panjang Badan menurut Usia (TB/U)',
    shortLabel: 'TB/U',
    unit: 'cm',
    color: '#1E3A8A',
  },
  head_circumference_cm: {
    label: 'Lingkar Kepala menurut Usia (LK/U)',
    shortLabel: 'LK/U',
    unit: 'cm',
    color: '#78350F',
  },
};

export function GrowthChart({ records, gender, birthDate }: GrowthChartProps) {
  const [metric, setMetric] = useState<GrowthMetricKey>('weight_kg');
  const [showWhoBands, setShowWhoBands] = useState<boolean>(true);
  const cfg = METRIC_CONFIG[metric];

  const whoRefs = WHO_STANDARDS[metric][gender];
  const maxRefMonth = whoRefs[whoRefs.length - 1].month;

  // Plot data anak berdasarkan usia dalam bulan
  const pointsData = useMemo(() => {
    return [...records]
      .filter((r) => {
        const val = r[metric];
        return typeof val === 'number' && !Number.isNaN(val) && val > 0;
      })
      .map((r) => ({
        date: r.measured_date,
        month: ageInMonthsAtDate(birthDate, r.measured_date),
        value: Number(r[metric]),
      }))
      .sort((a, b) => a.month - b.month);
  }, [records, metric, birthDate]);

  // Status otomatis dari titik pengukuran terakhir
  const latestStatus = useMemo(() => {
    if (pointsData.length === 0) return null;
    const latest = pointsData[pointsData.length - 1];
    const ref = interpolateWhoPoint(whoRefs, latest.month);
    return {
      ...classifyGrowthStatus(metric, latest.value, ref),
      month: latest.month,
      value: latest.value,
    };
  }, [pointsData, whoRefs, metric]);

  // Rentang sumbu X dinamis: tampilkan kurva WHO sampai minimal 12 bulan atau +3 bulan di atas usia anak
  const maxChildMonth =
    pointsData.length > 0 ? pointsData[pointsData.length - 1].month : 0;
  const xMax = Math.min(maxRefMonth, Math.max(12, Math.ceil((maxChildMonth + 3) / 6) * 6));

  const visibleRefs = useMemo(() => {
    const inside = whoRefs.filter((r) => r.month <= xMax);
    if (inside.length === 0 || inside[inside.length - 1].month < xMax) {
      inside.push(interpolateWhoPoint(whoRefs, xMax));
    }
    return inside;
  }, [whoRefs, xMax]);

  const width = 640;
  const height = 250;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const {
    toX,
    toY,
    yTicks,
    xTicks,
    normalBandPath,
    outerBandTopPath,
    outerBandBottomPath,
    medianPath,
    sd2PosPath,
    sd2NegPath,
    childLinePath,
  } = useMemo(() => {
    const allYValues: number[] = [];
    visibleRefs.forEach((r) => allYValues.push(r.sd3neg, r.sd3pos));
    pointsData.forEach((p) => allYValues.push(p.value));

    const rawMin = allYValues.length ? Math.min(...allYValues) : 0;
    const rawMax = allYValues.length ? Math.max(...allYValues) : 10;
    const padY = Math.max((rawMax - rawMin) * 0.08, 0.5);
    const minVal = Math.max(0, Math.floor(rawMin - padY));
    const maxVal = Math.ceil(rawMax + padY);
    const rangeY = Math.max(maxVal - minVal, 1);

    const toX = (m: number) =>
      padLeft + (Math.min(xMax, Math.max(0, m)) / Math.max(xMax, 1)) * chartW;
    const toY = (v: number) =>
      padTop + chartH - ((v - minVal) / rangeY) * chartH;

    const buildLine = (getter: (r: (typeof visibleRefs)[0]) => number) =>
      visibleRefs
        .map((r, i) => `${i === 0 ? 'M' : 'L'} ${toX(r.month).toFixed(1)} ${toY(getter(r)).toFixed(1)}`)
        .join(' ');

    const buildBand = (
      topGetter: (r: (typeof visibleRefs)[0]) => number,
      botGetter: (r: (typeof visibleRefs)[0]) => number
    ) => {
      const top = visibleRefs
        .map((r, i) => `${i === 0 ? 'M' : 'L'} ${toX(r.month).toFixed(1)} ${toY(topGetter(r)).toFixed(1)}`)
        .join(' ');
      const bot = [...visibleRefs]
        .reverse()
        .map((r) => `L ${toX(r.month).toFixed(1)} ${toY(botGetter(r)).toFixed(1)}`)
        .join(' ');
      return `${top} ${bot} Z`;
    };

    const ySteps = 4;
    const yTicks = Array.from({ length: ySteps + 1 }, (_, i) => {
      const ratio = i / ySteps;
      const val = minVal + rangeY * ratio;
      return { val: Number(val.toFixed(1)), y: toY(val) };
    });

    const xStep = xMax <= 12 ? 2 : xMax <= 24 ? 3 : 6;
    const xTicks: number[] = [];
    for (let m = 0; m <= xMax; m += xStep) xTicks.push(m);

    const childLinePath = pointsData
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.month).toFixed(1)} ${toY(p.value).toFixed(1)}`)
      .join(' ');

    return {
      toX,
      toY,
      yTicks,
      xTicks,
      normalBandPath: buildBand((r) => r.sd2pos, (r) => r.sd2neg),
      outerBandTopPath: buildBand((r) => r.sd3pos, (r) => r.sd2pos),
      outerBandBottomPath: buildBand((r) => r.sd2neg, (r) => r.sd3neg),
      medianPath: buildLine((r) => r.median),
      sd2PosPath: buildLine((r) => r.sd2pos),
      sd2NegPath: buildLine((r) => r.sd2neg),
      childLinePath,
    };
  }, [visibleRefs, pointsData, xMax, chartW, chartH]);

  return (
    <div className="rounded-2xl bg-[#F8F7F4] border border-stone-200/75 p-4 space-y-3">
      {/* Header & Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 className="text-xs sm:text-sm font-semibold text-stone-800">
            {cfg.label} — {gender === 'L' ? 'Laki-laki' : 'Perempuan'}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {latestStatus && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${latestStatus.colorClass}`}
              >
                {latestStatus.label}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowWhoBands((v) => !v)}
              className="text-[10px] font-medium text-[#3B665A] hover:underline cursor-pointer"
            >
              {showWhoBands ? 'Sembunyikan Pita WHO' : 'Tampilkan Pita WHO'}
            </button>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-stone-200/80 p-0.5">
          {(Object.keys(METRIC_CONFIG) as GrowthMetricKey[]).map((key) => {
            const active = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3B665A] text-white'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {METRIC_CONFIG[key].shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Canvas SVG */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[340px]"
          role="img"
          aria-label={`Grafik ${cfg.label}`}
        >
          {/* Grid Y */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={t.y}
                x2={width - padRight}
                y2={t.y}
                stroke="#E5E2DC"
                strokeDasharray={idx === 0 ? undefined : '4 4'}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={t.y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#78716C"
              >
                {t.val}
              </text>
            </g>
          ))}

          {/* Pita Referensi WHO / Kemenkes */}
          {showWhoBands && (
            <>
              <path d={outerBandTopPath} fill="rgba(251, 191, 36, 0.16)" />
              <path d={outerBandBottomPath} fill="rgba(248, 113, 113, 0.16)" />
              <path d={normalBandPath} fill="rgba(52, 211, 153, 0.22)" />
              <path
                d={sd2PosPath}
                fill="none"
                stroke="#D97706"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <path
                d={sd2NegPath}
                fill="none"
                stroke="#DC2626"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <path
                d={medianPath}
                fill="none"
                stroke="#059669"
                strokeWidth={1.6}
                strokeDasharray="5 3"
              />
            </>
          )}

          {/* Label Sumbu X (Usia dalam Bulan) */}
          {xTicks.map((m) => (
            <text
              key={m}
              x={toX(m)}
              y={height - 14}
              textAnchor="middle"
              fontSize="10"
              fill="#78716C"
            >
              {m} bln
            </text>
          ))}

          {/* Garis Data Anak */}
          {pointsData.length > 1 && (
            <path
              d={childLinePath}
              fill="none"
              stroke={cfg.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Titik Data Anak */}
          {pointsData.map((p, idx) => (
            <g key={`${p.date}-${idx}`}>
              <circle
                cx={toX(p.month)}
                cy={toY(p.value)}
                r={4.5}
                fill="#FFFFFF"
                stroke={cfg.color}
                strokeWidth={2.5}
              />
              <text
                x={toX(p.month)}
                y={toY(p.value) - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#1C1917"
              >
                {p.value}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Legenda Ringkas */}
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-stone-600 pt-1 border-t border-stone-200/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/50 border border-emerald-600" />
          Normal (-2 s.d. +2 SD)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-emerald-600" />
          Median (0 SD)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/60 border border-amber-600" />
          +2 s.d. +3 SD
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-300/60 border border-rose-600" />
          -3 s.d. -2 SD
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
          <span className="h-2 w-2 rounded-full bg-slate-800" />
          Data Anak
        </span>
      </div>
    </div>
  );
}