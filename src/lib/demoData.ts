import { AppState, DailyLog, WeightRecord } from '../types/schema';
import { addDays, getTodayStr, makeId } from './date';
import { createDietEntryFromFood, createDietEntryFromPreset } from './nutrition';

export function buildDemoData(state: AppState): Pick<AppState, 'dailyLogs' | 'weightRecords' | 'cycleState' | 'isDemoLoaded'> {
  const today = getTodayStr();
  const dailyLogs: Record<string, DailyLog> = {};
  const weightRecords: Record<string, WeightRecord> = {};

  const weights = [53.0, 53.1, 53.0, 53.2, 53.3, 53.2, 53.4];
  const dayPlan: Array<{ dayType: 'training' | 'rest'; templateIdx?: number }> = [
    { dayType: 'training', templateIdx: 0 }, // -6: upper_a
    { dayType: 'training', templateIdx: 1 }, // -5: lower_a
    { dayType: 'rest' },                      // -4: rest
    { dayType: 'training', templateIdx: 2 }, // -3: upper_b
    { dayType: 'training', templateIdx: 3 }, // -2: lower_b
    { dayType: 'rest' },                      // -1: rest
    { dayType: 'rest' },                      //  0: today (leaves room to play with today!)
  ];

  const byId = (id: string) => state.foodLibrary.find((f) => f.id === id);
  const presetById = (id: string) => state.mealPresets.find((p) => p.id === id);

  const milk = byId('food_xuelan_milk');
  const toast = byId('food_sheli_toast');
  const rice = byId('food_nanju_rice');
  const whey = byId('food_whey');
  const banana = byId('food_banana');
  const nuts = byId('food_daily_nuts');
  const chicken = byId('food_chicken_breast');
  const shuizhu = presetById('preset_shuizhu');
  const twoMeat = presetById('preset_2m1v');
  const chickenRice = presetById('preset_chicken_rice');

  for (let i = 0; i < 7; i++) {
    const date = addDays(today, i - 6);
    weightRecords[date] = {
      date,
      weightKg: weights[i],
      note: i === 0 ? '起始晨重' : i === 6 ? '状态不错' : undefined,
    };

    const plan = dayPlan[i];
    const dietEntries = [];
    if (milk) dietEntries.push(createDietEntryFromFood(milk, 'breakfast', 1));
    if (toast) dietEntries.push(createDietEntryFromFood(toast, 'breakfast', 2));
    if (i < 6) {
      if (twoMeat) dietEntries.push(createDietEntryFromPreset(twoMeat, 'lunch'));
      if (rice) dietEntries.push(createDietEntryFromFood(rice, 'snack', plan.dayType === 'training' ? 60 : 30));
      if (banana) dietEntries.push(createDietEntryFromFood(banana, 'snack', 1));
      if (i % 2 === 0 && shuizhu) {
        dietEntries.push(createDietEntryFromPreset(shuizhu, 'dinner'));
      } else if (chickenRice) {
        dietEntries.push(createDietEntryFromPreset(chickenRice, 'dinner'));
      }
      if (whey) dietEntries.push(createDietEntryFromFood(whey, 'snack', 1));
      if (milk && plan.dayType === 'training') dietEntries.push(createDietEntryFromFood(milk, 'snack', 1));
      if (nuts) dietEntries.push(createDietEntryFromFood(nuts, 'snack', 1));
      if (chicken && i % 2 === 1) dietEntries.push(createDietEntryFromFood(chicken, 'dinner', 1));
    }

    const waterEntries =
      i < 6
        ? [
            { id: makeId('w'), ml: 500, timestamp: `${date}T09:00:00` },
            { id: makeId('w'), ml: 500, timestamp: `${date}T12:30:00` },
            { id: makeId('w'), ml: 500, timestamp: `${date}T15:30:00` },
            { id: makeId('w'), ml: 500, timestamp: `${date}T18:30:00` },
            ...(plan.dayType === 'training' ? [{ id: makeId('w'), ml: 500, timestamp: `${date}T20:30:00` }] : []),
          ]
        : [{ id: makeId('w'), ml: 500, timestamp: `${date}T08:30:00` }];

    const log: DailyLog = {
      date,
      dayType: plan.dayType,
      dietEntries,
      waterEntries,
    };

    if (plan.templateIdx != null && state.workoutTemplates[plan.templateIdx]) {
      const tpl = state.workoutTemplates[plan.templateIdx];
      log.workoutSession = {
        id: makeId('ws'),
        templateId: tpl.id,
        templateName: tpl.name,
        status: 'completed',
        startedAt: `${date}T17:30:00`,
        completedAt: `${date}T18:35:00`,
        advancedCycle: true,
        exercises: tpl.exercises.map((ex, exIdx) => {
          const baseWeight = ex.muscleGroup.includes('腿') || ex.muscleGroup.includes('股') || ex.muscleGroup.includes('后链')
            ? 45
            : ex.isCalfSlot
              ? 20
              : ex.muscleGroup === '背'
                ? 35
                : ex.muscleGroup === '胸' || ex.muscleGroup === '上胸'
                  ? 30
                  : 10;
          const hitMax = exIdx === 0;
          return {
            exerciseId: ex.id,
            name: ex.name,
            isCalfSlot: ex.isCalfSlot,
            selectedAlternativeId: ex.isCalfSlot ? 'standing_calf' : undefined,
            sets: Array.from({ length: ex.targetSets }, () => ({
              id: makeId('set'),
              weightKg: baseWeight,
              reps: hitMax ? ex.repRangeMax : ex.repRangeMin + 1,
              completed: true,
            })),
          };
        }),
        abFinisher:
          i === 0 || i === 3
            ? {
                enabled: true,
                completed: true,
                items: state.abFinisherTemplate.map((ab) => ({
                  exerciseId: ab.id,
                  name: ab.name,
                  mode: ab.mode,
                  sets: Array.from({ length: ab.targetSets }, () => ({
                    id: makeId('ab'),
                    value: ab.repRangeMin,
                    completed: true,
                  })),
                })),
              }
            : undefined,
      };
    }

    dailyLogs[date] = log;
  }

  return {
    dailyLogs,
    weightRecords,
    cycleState: { nextTemplateIndex: 0 },
    isDemoLoaded: true,
  };
}
