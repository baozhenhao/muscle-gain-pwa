import {
  DailyLog,
  DietEntry,
  FoodItem,
  MacroWaterTarget,
  MealPreset,
  MealSlot,
} from '../types/schema';
import { makeId } from './date';

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function createDietEntryFromFood(
  food: FoodItem,
  mealSlot: MealSlot,
  amount: number // servings for unitMode='serving', grams for unitMode='per100g'
): DietEntry {
  const now = new Date().toISOString();
  if (food.unitMode === 'per100g') {
    const grams = Math.max(1, Math.round(amount));
    const factor = grams / 100;
    return {
      id: makeId('diet'),
      mealSlot,
      source: 'food',
      refId: food.id,
      name: food.name,
      amountLabel: `${grams}g`,
      quantity: grams,
      unitMode: 'grams',
      unitKcal: food.kcal,
      unitProteinG: food.proteinG,
      unitCarbsG: food.carbsG,
      unitFatG: food.fatG,
      unitLiquidMl: food.isLiquid ? food.liquidMl : undefined,
      kcal: Math.round(food.kcal * factor),
      proteinG: round1(food.proteinG * factor),
      carbsG: food.carbsG != null ? round1(food.carbsG * factor) : undefined,
      fatG: food.fatG != null ? round1(food.fatG * factor) : undefined,
      liquidMl: food.isLiquid && food.liquidMl ? Math.round(food.liquidMl * factor) : undefined,
      timestamp: now,
    };
  }

  const qty = Math.max(0.5, round1(amount));
  const unitName = food.unitLabel.split(' ')[0] || '份';
  return {
    id: makeId('diet'),
    mealSlot,
    source: 'food',
    refId: food.id,
    name: food.name,
    amountLabel: qty === 1 ? `1${unitName}` : `${qty}${unitName}`,
    quantity: qty,
    unitMode: 'serving',
    unitKcal: food.kcal,
    unitProteinG: food.proteinG,
    unitCarbsG: food.carbsG,
    unitFatG: food.fatG,
    unitLiquidMl: food.isLiquid ? food.liquidMl : undefined,
    kcal: Math.round(food.kcal * qty),
    proteinG: round1(food.proteinG * qty),
    carbsG: food.carbsG != null ? round1(food.carbsG * qty) : undefined,
    fatG: food.fatG != null ? round1(food.fatG * qty) : undefined,
    liquidMl: food.isLiquid && food.liquidMl ? Math.round(food.liquidMl * qty) : undefined,
    timestamp: now,
  };
}

export function createDietEntryFromPreset(preset: MealPreset, mealSlot: MealSlot): DietEntry {
  return {
    id: makeId('diet'),
    mealSlot,
    source: 'preset',
    refId: preset.id,
    name: preset.name,
    amountLabel: '1份',
    quantity: 1,
    unitMode: 'serving',
    unitKcal: preset.kcal,
    unitProteinG: preset.proteinG,
    unitCarbsG: preset.carbsG,
    unitFatG: preset.fatG,
    kcal: Math.round(preset.kcal),
    proteinG: round1(preset.proteinG),
    carbsG: preset.carbsG != null ? round1(preset.carbsG) : undefined,
    fatG: preset.fatG != null ? round1(preset.fatG) : undefined,
    timestamp: new Date().toISOString(),
  };
}

export function scaleDietEntry(entry: DietEntry, nextQty: number): DietEntry {
  if (entry.unitMode === 'grams') {
    const grams = Math.max(5, Math.round(nextQty));
    const factor = grams / 100;
    const baseKcal = entry.unitKcal ?? (entry.quantity > 0 ? (entry.kcal / entry.quantity) * 100 : 0);
    const basePro = entry.unitProteinG ?? (entry.quantity > 0 ? (entry.proteinG / entry.quantity) * 100 : 0);
    const baseCarb = entry.unitCarbsG;
    const baseFat = entry.unitFatG;
    return {
      ...entry,
      quantity: grams,
      amountLabel: `${grams}g`,
      kcal: Math.round(baseKcal * factor),
      proteinG: round1(basePro * factor),
      carbsG: baseCarb != null ? round1(baseCarb * factor) : undefined,
      fatG: baseFat != null ? round1(baseFat * factor) : undefined,
    };
  }

  const qty = Math.max(0.5, round1(nextQty));
  const baseKcal = entry.unitKcal ?? (entry.quantity > 0 ? entry.kcal / entry.quantity : entry.kcal);
  const basePro = entry.unitProteinG ?? (entry.quantity > 0 ? entry.proteinG / entry.quantity : entry.proteinG);
  const baseCarb = entry.unitCarbsG ?? (entry.carbsG != null && entry.quantity > 0 ? entry.carbsG / entry.quantity : undefined);
  const baseFat = entry.unitFatG ?? (entry.fatG != null && entry.quantity > 0 ? entry.fatG / entry.quantity : undefined);
  const baseLiquid = entry.unitLiquidMl ?? (entry.liquidMl != null && entry.quantity > 0 ? entry.liquidMl / entry.quantity : undefined);
  const unitSuffix = entry.amountLabel.replace(/^[\d.]+/, '') || '份';

  return {
    ...entry,
    quantity: qty,
    amountLabel: `${qty}${unitSuffix}`,
    kcal: Math.round(baseKcal * qty),
    proteinG: round1(basePro * qty),
    carbsG: baseCarb != null ? round1(baseCarb * qty) : undefined,
    fatG: baseFat != null ? round1(baseFat * qty) : undefined,
    liquidMl: baseLiquid != null ? Math.round(baseLiquid * qty) : undefined,
  };
}

export interface NutritionSummary {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  hasCarbs: boolean;
  hasFat: boolean;
  directWaterMl: number;
  liquidFoodWaterMl: number;
  totalWaterMl: number;
  kcalGap: number; // positive = remaining deficit, negative = surplus
  proteinGap: number;
  waterGap: number;
  kcalPct: number;
  proteinPct: number;
  waterPct: number;
}

export function computeDailySummary(
  log: DailyLog | undefined,
  target: MacroWaterTarget,
  countLiquidFoodsAsWater: boolean
): NutritionSummary {
  const entries = log?.dietEntries ?? [];
  const waterEntries = log?.waterEntries ?? [];

  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let hasCarbs = false;
  let hasFat = false;
  let liquidFoodWaterMl = 0;

  for (const e of entries) {
    kcal += e.kcal;
    proteinG += e.proteinG;
    if (e.carbsG != null) {
      carbsG += e.carbsG;
      hasCarbs = true;
    }
    if (e.fatG != null) {
      fatG += e.fatG;
      hasFat = true;
    }
    if (e.liquidMl) {
      liquidFoodWaterMl += e.liquidMl;
    }
  }

  const directWaterMl = waterEntries.reduce((sum, w) => sum + w.ml, 0);
  const totalWaterMl = directWaterMl + (countLiquidFoodsAsWater ? liquidFoodWaterMl : 0);

  kcal = Math.round(kcal);
  proteinG = round1(proteinG);
  carbsG = round1(carbsG);
  fatG = round1(fatG);

  return {
    kcal,
    proteinG,
    carbsG,
    fatG,
    hasCarbs,
    hasFat,
    directWaterMl,
    liquidFoodWaterMl,
    totalWaterMl,
    kcalGap: Math.round(target.kcal - kcal),
    proteinGap: round1(target.proteinG - proteinG),
    waterGap: Math.round(target.waterMl - totalWaterMl),
    kcalPct: target.kcal > 0 ? Math.min(100, Math.round((kcal / target.kcal) * 100)) : 0,
    proteinPct: target.proteinG > 0 ? Math.min(100, Math.round((proteinG / target.proteinG) * 100)) : 0,
    waterPct: target.waterMl > 0 ? Math.min(100, Math.round((totalWaterMl / target.waterMl) * 100)) : 0,
  };
}

export interface RescueSuggestion {
  key: string;
  food: FoodItem;
  amount: number;
  label: string;
  detail: string;
  kcal: number;
  proteinG: number;
  reason: string;
}

export function buildRescueSuggestions(
  kcalGap: number,
  proteinGap: number,
  foodLibrary: FoodItem[]
): RescueSuggestion[] {
  if (kcalGap <= 30 && proteinGap <= 3) return [];
  if (foodLibrary.length === 0) return [];

  const candidates: (RescueSuggestion & { score: number })[] = [];

  for (const food of foodLibrary) {
    const amount = food.unitMode === 'per100g' ? food.defaultGrams ?? 60 : 1;
    const factor = food.unitMode === 'per100g' ? amount / 100 : amount;
    const kcal = Math.round(food.kcal * factor);
    const proteinG = round1(food.proteinG * factor);
    const unitName = food.unitMode === 'per100g' ? `${amount}g` : `1${food.unitLabel.split(' ')[0] || '份'}`;

    const needProtein = proteinGap >= 12;
    const needKcal = kcalGap >= 150;

    let score = 0;
    let reason = '补充热量与蛋白';

    if (needProtein && !needKcal) {
      // Strongly prefer lean protein
      const density = kcal > 0 ? proteinG / (kcal / 100) : 0;
      score = proteinG * 3 + density * 2 - Math.max(0, kcal - Math.max(kcalGap, 120)) * 0.08;
      reason = '高效补蛋白';
    } else if (!needProtein && needKcal) {
      // Prefer calorie-dense carbs/fats
      score = Math.min(kcal, kcalGap + 80) * 0.5 + (food.category === 'carb' || food.category === 'fat' ? 60 : 0);
      reason = '快速补热量';
    } else {
      // Need both
      const pMatch = proteinGap > 0 ? Math.min(proteinG / proteinGap, 1.2) : 0;
      const kMatch = kcalGap > 0 ? Math.min(kcal / kcalGap, 1.2) : 0;
      score = pMatch * 65 + kMatch * 55;
      if (food.category === 'dairy') score += 15;
      reason = proteinG >= 15 ? '蛋白主力' : kcal >= 200 ? '碳水补缺' : '均衡加餐';
    }

    candidates.push({
      key: `${food.id}_${amount}`,
      food,
      amount,
      label: `+${unitName} ${food.name}`,
      detail: `+${kcal} kcal · 蛋白 ${proteinG}g`,
      kcal,
      proteinG,
      reason,
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 3).map(({ score: _score, ...rest }) => rest);
}

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};
