import { describe, expect, it } from 'vitest';
import { DEFAULT_FOOD_LIBRARY, DEFAULT_TARGETS } from '../../data/defaults';
import {
  buildRescueSuggestions,
  computeDailySummary,
  createDietEntryFromFood,
  scaleDietEntry,
} from '../nutrition';
import { DailyLog } from '../../types/schema';

describe('nutrition domain logic', () => {
  it('calculates serving-based and per-100g food entries accurately', () => {
    const milk = DEFAULT_FOOD_LIBRARY.find((f) => f.id === 'food_xuelan_milk')!;
    const rice = DEFAULT_FOOD_LIBRARY.find((f) => f.id === 'food_nanju_rice')!;

    const milkEntry = createDietEntryFromFood(milk, 'breakfast', 2);
    expect(milkEntry.kcal).toBe(322);
    expect(milkEntry.proteinG).toBe(16);
    expect(milkEntry.carbsG).toBe(24);
    expect(milkEntry.fatG).toBe(18);
    expect(milkEntry.liquidMl).toBe(500);

    const rice60 = createDietEntryFromFood(rice, 'snack', 60);
    expect(rice60.kcal).toBe(232); // Math.round(386 * 0.6)
    expect(rice60.proteinG).toBe(3.5); // 5.8 * 0.6 = 3.48 -> 3.5
    expect(rice60.carbsG).toBe(53.6); // 89.3 * 0.6 = 53.58 -> 53.6
    expect(rice60.amountLabel).toBe('60g');

    const scaled = scaleDietEntry(rice60, 30);
    expect(scaled.kcal).toBe(116);
    expect(scaled.proteinG).toBe(1.7);
    expect(scaled.amountLabel).toBe('30g');
  });

  it('computes daily summary with optional liquid-food water counting', () => {
    const milk = DEFAULT_FOOD_LIBRARY.find((f) => f.id === 'food_xuelan_milk')!;
    const log: DailyLog = {
      date: '2026-12-20',
      dayType: 'training',
      dietEntries: [createDietEntryFromFood(milk, 'breakfast', 2)],
      waterEntries: [{ id: 'w1', ml: 500, timestamp: '2026-12-20T09:00:00Z' }],
    };

    const offSummary = computeDailySummary(log, DEFAULT_TARGETS.training, false);
    expect(offSummary.totalWaterMl).toBe(500);
    expect(offSummary.liquidFoodWaterMl).toBe(500);
    expect(offSummary.waterGap).toBe(2000);
    expect(offSummary.kcalGap).toBe(2650 - 322);
    expect(offSummary.proteinGap).toBe(84);

    const onSummary = computeDailySummary(log, DEFAULT_TARGETS.training, true);
    expect(onSummary.totalWaterMl).toBe(1000);
    expect(onSummary.waterGap).toBe(1500);
  });

  it('prioritizes high-protein foods when only protein gap remains', () => {
    const suggestions = buildRescueSuggestions(100, 24, DEFAULT_FOOD_LIBRARY);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(['food_whey', 'food_chicken_breast']).toContain(suggestions[0].food.id);
  });

  it('prioritizes calorie-dense carbs/fats when only calorie gap remains', () => {
    const suggestions = buildRescueSuggestions(300, 2, DEFAULT_FOOD_LIBRARY);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(['food_nanju_rice', 'food_daily_nuts', 'food_sheli_toast']).toContain(suggestions[0].food.id);
  });

  it('returns empty rescue suggestions when targets are already met', () => {
    expect(buildRescueSuggestions(0, 0, DEFAULT_FOOD_LIBRARY)).toEqual([]);
    expect(buildRescueSuggestions(-120, -10, DEFAULT_FOOD_LIBRARY)).toEqual([]);
  });
});
