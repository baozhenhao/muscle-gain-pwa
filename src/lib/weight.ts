import { WeightRecord } from '../types/schema';
import { diffDays, formatShortDate } from './date';

export type WeightRange = '7d' | '30d' | '90d' | 'all';

export interface WeightChartPoint {
  date: string;
  label: string;
  weightKg: number;
  ma7: number;
  note?: string;
}

export interface WeightPaceInfo {
  kgPerWeek: number | null;
  status: 'slow' | 'ideal' | 'fast' | 'insufficient';
  label: string;
  hint: string;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getSortedWeightRecords(records: Record<string, WeightRecord>): WeightRecord[] {
  return Object.values(records).sort((a, b) => a.date.localeCompare(b.date));
}

export function computeWeightSeries(records: Record<string, WeightRecord>): WeightChartPoint[] {
  const sorted = getSortedWeightRecords(records);
  return sorted.map((rec, i) => {
    // 7-day calendar window [rec.date - 6 days, rec.date]
    let sum = 0;
    let count = 0;
    for (let j = i; j >= 0; j--) {
      const gap = diffDays(sorted[j].date, rec.date);
      if (gap >= 0 && gap <= 6) {
        sum += sorted[j].weightKg;
        count += 1;
      } else if (gap > 6) {
        break;
      }
    }
    return {
      date: rec.date,
      label: formatShortDate(rec.date),
      weightKg: round1(rec.weightKg),
      ma7: round2(count > 0 ? sum / count : rec.weightKg),
      note: rec.note,
    };
  });
}

export function filterWeightSeries(series: WeightChartPoint[], range: WeightRange): WeightChartPoint[] {
  if (range === 'all' || series.length === 0) return series;
  const days = range === '7d' ? 6 : range === '30d' ? 29 : 89;
  const anchor = series[series.length - 1].date;
  return series.filter((pt) => diffDays(pt.date, anchor) <= days);
}

export function computeWeeklyGainPace(series: WeightChartPoint[]): WeightPaceInfo {
  if (series.length < 2) {
    return {
      kgPerWeek: null,
      status: 'insufficient',
      label: '数据不足',
      hint: '再记几天晨起体重即可估算周增重速度',
    };
  }

  const latestDate = series[series.length - 1].date;
  const totalSpan = diffDays(series[0].date, latestDate);

  // If we have >= 10 days span, compare recent 7-day average vs preceding 7-day average
  const recent = series.filter((p) => {
    const gap = diffDays(p.date, latestDate);
    return gap >= 0 && gap <= 6;
  });
  const prev = series.filter((p) => {
    const gap = diffDays(p.date, latestDate);
    return gap >= 7 && gap <= 13;
  });

  let kgPerWeek: number;
  if (recent.length >= 2 && prev.length >= 2) {
    const recentAvg = recent.reduce((s, p) => s + p.weightKg, 0) / recent.length;
    const prevAvg = prev.reduce((s, p) => s + p.weightKg, 0) / prev.length;
    kgPerWeek = recentAvg - prevAvg;
  } else {
    if (totalSpan < 3) {
      return {
        kgPerWeek: null,
        status: 'insufficient',
        label: '样本累积中',
        hint: '至少跨越 3 天记录即可计算趋势',
      };
    }
    // Simple linear regression slope over available window (up to 14 days)
    const windowPts = series.filter((p) => diffDays(p.date, latestDate) <= 13);
    const pts = windowPts.length >= 2 ? windowPts : series;
    const t0 = pts[0].date;
    const xs = pts.map((p) => diffDays(t0, p.date));
    const ys = pts.map((p) => p.weightKg);
    const n = xs.length;
    const xMean = xs.reduce((a, b) => a + b, 0) / n;
    const yMean = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - xMean) * (ys[i] - yMean);
      den += (xs[i] - xMean) ** 2;
    }
    const slopePerDay = den > 0 ? num / den : 0;
    kgPerWeek = slopePerDay * 7;
  }

  const rounded = round2(kgPerWeek);
  if (rounded < 0.15) {
    return {
      kgPerWeek: rounded,
      status: 'slow',
      label: '偏慢',
      hint: '可考虑每天再多补 150–250 kcal（如南巨米粉或牛奶）',
    };
  }
  if (rounded <= 0.45) {
    return {
      kgPerWeek: rounded,
      status: 'ideal',
      label: '理想精益增重',
      hint: '增重节奏很稳，继续保持当前热量与训练渐进',
    };
  }
  return {
    kgPerWeek: rounded,
    status: 'fast',
    label: '偏快',
    hint: '若腰围涨得较快，可略微收紧 100–150 kcal',
  };
}
