import { describe, expect, it } from 'vitest';
import { computeWeeklyGainPace, computeWeightSeries, filterWeightSeries } from '../weight';
import { WeightRecord } from '../../types/schema';

describe('weight domain logic', () => {
  it('computes 7-day calendar window moving average accurately', () => {
    const records: Record<string, WeightRecord> = {
      '2026-12-01': { date: '2026-12-01', weightKg: 53.0 },
      '2026-12-02': { date: '2026-12-02', weightKg: 53.4 },
      '2026-12-09': { date: '2026-12-09', weightKg: 53.8 }, // gap > 6 days
    };

    const series = computeWeightSeries(records);
    expect(series[0].ma7).toBe(53.0);
    expect(series[1].ma7).toBe(53.2);
    expect(series[2].ma7).toBe(53.8); // window resets because Dec 1 & 2 are >= 7 days prior
  });

  it('classifies ideal lean bulk weekly pace from two 7-day windows', () => {
    const records: Record<string, WeightRecord> = {};
    // Week 1 avg 53.0
    for (let d = 1; d <= 7; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      records[date] = { date, weightKg: 53.0 };
    }
    // Week 2 avg 53.3 (+0.3 kg/week -> ideal)
    for (let d = 8; d <= 14; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      records[date] = { date, weightKg: 53.3 };
    }

    const series = computeWeightSeries(records);
    expect(filterWeightSeries(series, '7d')).toHaveLength(7);
    const pace = computeWeeklyGainPace(series);
    expect(pace.kgPerWeek).toBe(0.3);
    expect(pace.status).toBe('ideal');
  });

  it('returns insufficient pace for single record', () => {
    const series = computeWeightSeries({ '2026-12-20': { date: '2026-12-20', weightKg: 53.2 } });
    const pace = computeWeeklyGainPace(series);
    expect(pace.status).toBe('insufficient');
    expect(pace.kgPerWeek).toBeNull();
  });
});
