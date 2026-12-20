import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AbExerciseTemplate,
  AppSettings,
  AppState,
  DailyLog,
  DailyTargets,
  DayType,
  DietEntry,
  FoodItem,
  MealPreset,
  SplitId,
  TabId,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/schema';
import {
  DEFAULT_AB_FINISHER,
  DEFAULT_FOOD_LIBRARY,
  DEFAULT_MEAL_PRESETS,
  DEFAULT_WORKOUT_TEMPLATES,
} from '../data/defaults';
import { getTodayStr, makeId } from '../lib/date';
import { buildDemoData } from '../lib/demoData';
import { createDietEntryFromFood, createDietEntryFromPreset, scaleDietEntry } from '../lib/nutrition';
import { loadAppState, saveAppState } from '../lib/storage';
import { buildWorkoutSessionFromTemplate, computeNextCycleIndex } from '../lib/workout';

const VALID_TABS: TabId[] = ['today', 'workout', 'diet', 'weight', 'settings'];

function getInitialTab(): TabId {
  if (typeof window === 'undefined') return 'today';
  const h = window.location.hash.replace('#', '') as TabId;
  return VALID_TABS.includes(h) ? h : 'today';
}

function playRestDoneChime() {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([120, 80, 120]);
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}

export interface RestTimerState {
  active: boolean;
  running: boolean;
  remainingSec: number;
  totalSec: number;
  label: string;
}

interface AppContextValue {
  state: AppState;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  currentLog: DailyLog;
  toast: string | null;
  showToast: (msg: string) => void;
  restTimer: RestTimerState;
  startRestTimer: (seconds: number, label?: string) => void;
  toggleRestTimer: () => void;
  adjustRestTimer: (deltaSec: number) => void;
  stopRestTimer: () => void;
  // Day & Water
  setDayType: (dayType: DayType, date?: string) => void;
  addWater: (ml: number, date?: string) => void;
  undoWater: (date?: string) => void;
  // Diet
  addFoodEntry: (food: FoodItem, mealSlot: DietEntry['mealSlot'], amount: number, date?: string) => void;
  addPresetEntry: (preset: MealPreset, mealSlot: DietEntry['mealSlot'], date?: string) => void;
  addCustomDietEntry: (
    entry: { name: string; kcal: number; proteinG: number; carbsG?: number; fatG?: number; mealSlot: DietEntry['mealSlot'] },
    saveAsPreset?: boolean,
    date?: string
  ) => void;
  updateDietEntryQty: (entryId: string, nextQty: number, date?: string) => void;
  deleteDietEntry: (entryId: string, date?: string) => void;
  // Workout
  startWorkoutSession: (templateId: SplitId, date?: string) => void;
  updateWorkoutSession: (updater: (session: WorkoutSession) => WorkoutSession, date?: string) => void;
  completeWorkoutSession: (date?: string) => void;
  resetWorkoutSession: (date?: string) => void;
  // Weight
  upsertWeight: (date: string, weightKg: number, note?: string) => void;
  deleteWeight: (date: string) => void;
  // Settings / Libraries
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateTargets: (targets: DailyTargets) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setWorkoutTemplates: (templates: WorkoutTemplate[]) => void;
  setAbFinisherTemplate: (items: AbExerciseTemplate[]) => void;
  setCycleNextIndex: (idx: number) => void;
  upsertFoodItem: (food: FoodItem) => void;
  deleteFoodItem: (id: string) => void;
  upsertMealPreset: (preset: MealPreset) => void;
  deleteMealPreset: (id: string) => void;
  restoreDefaults: () => void;
  // Backup / Demo
  loadDemo: () => void;
  clearLogsAndWeights: () => void;
  replaceState: (next: AppState) => void;
  markBackupDone: () => void;
  dismissBackupReminder: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function ensureDailyLog(state: AppState, date: string): DailyLog {
  return (
    state.dailyLogs[date] ?? {
      date,
      dayType: 'rest',
      dietEntries: [],
      waterEntries: [],
    }
  );
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTabState] = useState<TabId>(() => getInitialTab());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayStr());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [restTimer, setRestTimer] = useState<RestTimerState>({
    active: false,
    running: false,
    remainingSec: 0,
    totalSec: 90,
    label: '组间休息',
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    const res = saveAppState(state);
    if (!res.ok && res.error) {
      showToast(res.error);
    }
  }, [state, showToast]);

  // Apply theme
  useEffect(() => {
    const apply = () => {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const isDark = state.settings.theme === 'dark' || (state.settings.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#0c1310' : '#059669');
    };
    apply();
    if (state.settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [state.settings.theme]);

  // Hash navigation sync
  const setActiveTab = useCallback((tab: TabId) => {
    setActiveTabState(tab);
    if (window.location.hash !== `#${tab}`) {
      window.history.replaceState(null, '', `#${tab}`);
    }
  }, []);

  useEffect(() => {
    const onHash = () => setActiveTabState(getInitialTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Rest countdown ticker
  useEffect(() => {
    if (!restTimer.active || !restTimer.running) return;
    const id = window.setInterval(() => {
      setRestTimer((prev) => {
        if (!prev.active || !prev.running) return prev;
        if (prev.remainingSec <= 1) {
          playRestDoneChime();
          return { ...prev, running: false, remainingSec: 0, active: false };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restTimer.active, restTimer.running]);

  const startRestTimer = useCallback(
    (seconds: number, label = '组间休息') => {
      if (!state.settings.restTimerEnabled) return;
      const safe = Math.max(10, Math.round(seconds || state.settings.defaultRestSec || 90));
      setRestTimer({ active: true, running: true, remainingSec: safe, totalSec: safe, label });
    },
    [state.settings.restTimerEnabled, state.settings.defaultRestSec]
  );

  const toggleRestTimer = useCallback(() => {
    setRestTimer((prev) => (prev.active ? { ...prev, running: !prev.running } : prev));
  }, []);

  const adjustRestTimer = useCallback((deltaSec: number) => {
    setRestTimer((prev) => {
      if (!prev.active) return prev;
      const nextRem = Math.max(0, prev.remainingSec + deltaSec);
      if (nextRem === 0) return { ...prev, active: false, running: false, remainingSec: 0 };
      return { ...prev, remainingSec: nextRem, totalSec: Math.max(prev.totalSec, nextRem) };
    });
  }, []);

  const stopRestTimer = useCallback(() => {
    setRestTimer((prev) => ({ ...prev, active: false, running: false, remainingSec: 0 }));
  }, []);

  const setDayType = useCallback(
    (dayType: DayType, date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dayType },
          },
        };
      });
      showToast(dayType === 'training' ? '已切换为训练日目标' : '已切换为休息日目标');
    },
    [selectedDate, showToast]
  );

  const addWater = useCallback(
    (ml: number, date = selectedDate) => {
      const amount = Math.round(ml);
      if (amount <= 0) return;
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: {
              ...log,
              waterEntries: [...log.waterEntries, { id: makeId('w'), ml: amount, timestamp: new Date().toISOString() }],
            },
          },
        };
      });
      showToast(`已喝水 +${amount} ml`);
    },
    [selectedDate, showToast]
  );

  const undoWater = useCallback(
    (date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        if (log.waterEntries.length === 0) return prev;
        const next = log.waterEntries.slice(0, -1);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, waterEntries: next },
          },
        };
      });
      showToast('已撤销上一笔饮水');
    },
    [selectedDate, showToast]
  );

  const addFoodEntry = useCallback(
    (food: FoodItem, mealSlot: DietEntry['mealSlot'], amount: number, date = selectedDate) => {
      const entry = createDietEntryFromFood(food, mealSlot, amount);
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dietEntries: [...log.dietEntries, entry] },
          },
        };
      });
      showToast(`已记入 ${entry.name}（+${entry.kcal} kcal）`);
    },
    [selectedDate, showToast]
  );

  const addPresetEntry = useCallback(
    (preset: MealPreset, mealSlot: DietEntry['mealSlot'], date = selectedDate) => {
      const entry = createDietEntryFromPreset(preset, mealSlot);
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dietEntries: [...log.dietEntries, entry] },
          },
        };
      });
      showToast(`已记入 ${preset.name}（+${entry.kcal} kcal）`);
    },
    [selectedDate, showToast]
  );

  const addCustomDietEntry = useCallback(
    (
      input: {
        name: string;
        kcal: number;
        proteinG: number;
        carbsG?: number;
        fatG?: number;
        mealSlot: DietEntry['mealSlot'];
      },
      saveAsPreset = false,
      date = selectedDate
    ) => {
      const entry: DietEntry = {
        id: makeId('diet'),
        mealSlot: input.mealSlot,
        source: 'custom',
        name: input.name.trim(),
        amountLabel: '1份',
        quantity: 1,
        unitMode: 'serving',
        unitKcal: Math.round(input.kcal),
        unitProteinG: Math.round(input.proteinG * 10) / 10,
        unitCarbsG: input.carbsG,
        unitFatG: input.fatG,
        kcal: Math.round(input.kcal),
        proteinG: Math.round(input.proteinG * 10) / 10,
        carbsG: input.carbsG,
        fatG: input.fatG,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        const nextPresets = saveAsPreset
          ? [
              {
                id: makeId('preset'),
                name: entry.name,
                kcal: entry.kcal,
                proteinG: entry.proteinG,
                carbsG: entry.carbsG,
                fatG: entry.fatG,
                tag: '自定义常用',
              },
              ...prev.mealPresets,
            ]
          : prev.mealPresets;
        return {
          ...prev,
          mealPresets: nextPresets,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dietEntries: [...log.dietEntries, entry] },
          },
        };
      });
      showToast(saveAsPreset ? `已记入并保存常用菜：${entry.name}` : `已记入 ${entry.name}`);
    },
    [selectedDate, showToast]
  );

  const updateDietEntryQty = useCallback(
    (entryId: string, nextQty: number, date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        const nextEntries = log.dietEntries.map((e) => (e.id === entryId ? scaleDietEntry(e, nextQty) : e));
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dietEntries: nextEntries },
          },
        };
      });
    },
    [selectedDate]
  );

  const deleteDietEntry = useCallback(
    (entryId: string, date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: { ...log, dietEntries: log.dietEntries.filter((e) => e.id !== entryId) },
          },
        };
      });
      showToast('已删除该条饮食记录');
    },
    [selectedDate, showToast]
  );

  const startWorkoutSession = useCallback(
    (templateId: SplitId, date = selectedDate) => {
      setState((prev) => {
        const tpl = prev.workoutTemplates.find((t) => t.id === templateId) ?? prev.workoutTemplates[0];
        if (!tpl) return prev;
        const log = ensureDailyLog(prev, date);
        const session = buildWorkoutSessionFromTemplate(tpl, prev.abFinisherTemplate, prev.dailyLogs, date);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: {
              ...log,
              dayType: 'training',
              workoutSession: session,
            },
          },
        };
      });
    },
    [selectedDate]
  );

  const updateWorkoutSession = useCallback(
    (updater: (session: WorkoutSession) => WorkoutSession, date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        if (!log.workoutSession) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: {
              ...log,
              workoutSession: updater(log.workoutSession),
            },
          },
        };
      });
    },
    [selectedDate]
  );

  const completeWorkoutSession = useCallback(
    (date = selectedDate) => {
      let nextSplitName = '';
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        if (!log.workoutSession) return prev;
        const ws = log.workoutSession;
        const nextIdx = computeNextCycleIndex(
          prev.workoutTemplates,
          prev.cycleState.nextTemplateIndex,
          ws.templateId,
          ws.advancedCycle
        );
        nextSplitName = prev.workoutTemplates[nextIdx]?.shortName ?? '';
        const completedSession: WorkoutSession = {
          ...ws,
          status: 'completed',
          completedAt: ws.completedAt ?? new Date().toISOString(),
          advancedCycle: true,
          abFinisher: ws.abFinisher?.enabled
            ? {
                ...ws.abFinisher,
                completed: ws.abFinisher.items.some((i) => i.sets.some((s) => s.completed)),
              }
            : ws.abFinisher,
        };
        return {
          ...prev,
          cycleState: { nextTemplateIndex: nextIdx },
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: {
              ...log,
              dayType: 'training',
              workoutSession: completedSession,
            },
          },
        };
      });
      stopRestTimer();
      showToast(nextSplitName ? `训练完成！下一练已推进为「${nextSplitName}」` : '训练已完成打卡');
    },
    [selectedDate, showToast, stopRestTimer]
  );

  const resetWorkoutSession = useCallback(
    (date = selectedDate) => {
      setState((prev) => {
        const log = ensureDailyLog(prev, date);
        const { workoutSession: _removed, ...rest } = log;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [date]: rest,
          },
        };
      });
      showToast('已清除今日训练卡片');
    },
    [selectedDate, showToast]
  );

  const upsertWeight = useCallback(
    (date: string, weightKg: number, note?: string) => {
      const val = Math.round(weightKg * 10) / 10;
      if (!Number.isFinite(val) || val < 20 || val > 250) {
        showToast('请输入合理的体重数值（20–250 kg）');
        return;
      }
      setState((prev) => ({
        ...prev,
        weightRecords: {
          ...prev.weightRecords,
          [date]: { date, weightKg: val, note: note?.trim() || undefined },
        },
      }));
      showToast(`已记录 ${date} 晨重 ${val.toFixed(1)} kg`);
    },
    [showToast]
  );

  const deleteWeight = useCallback(
    (date: string) => {
      setState((prev) => {
        const next = { ...prev.weightRecords };
        delete next[date];
        return { ...prev, weightRecords: next };
      });
      showToast('已删除该条体重记录');
    },
    [showToast]
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateTargets = useCallback((targets: DailyTargets) => {
    setState((prev) => ({ ...prev, targets }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const setWorkoutTemplates = useCallback((workoutTemplates: WorkoutTemplate[]) => {
    setState((prev) => ({ ...prev, workoutTemplates }));
  }, []);

  const setAbFinisherTemplate = useCallback((abFinisherTemplate: AbExerciseTemplate[]) => {
    setState((prev) => ({ ...prev, abFinisherTemplate }));
  }, []);

  const setCycleNextIndex = useCallback((idx: number) => {
    setState((prev) => ({
      ...prev,
      cycleState: { nextTemplateIndex: Math.max(0, idx % Math.max(1, prev.workoutTemplates.length)) },
    }));
  }, []);

  const upsertFoodItem = useCallback((food: FoodItem) => {
    setState((prev) => {
      const exists = prev.foodLibrary.some((f) => f.id === food.id);
      return {
        ...prev,
        foodLibrary: exists ? prev.foodLibrary.map((f) => (f.id === food.id ? food : f)) : [...prev.foodLibrary, food],
      };
    });
  }, []);

  const deleteFoodItem = useCallback((id: string) => {
    setState((prev) => ({ ...prev, foodLibrary: prev.foodLibrary.filter((f) => f.id !== id) }));
  }, []);

  const upsertMealPreset = useCallback((preset: MealPreset) => {
    setState((prev) => {
      const exists = prev.mealPresets.some((p) => p.id === preset.id);
      return {
        ...prev,
        mealPresets: exists ? prev.mealPresets.map((p) => (p.id === preset.id ? preset : p)) : [preset, ...prev.mealPresets],
      };
    });
  }, []);

  const deleteMealPreset = useCallback((id: string) => {
    setState((prev) => ({ ...prev, mealPresets: prev.mealPresets.filter((p) => p.id !== id) }));
  }, []);

  const restoreDefaults = useCallback(() => {
    setState((prev) => ({
      ...prev,
      workoutTemplates: structuredClone(DEFAULT_WORKOUT_TEMPLATES),
      abFinisherTemplate: structuredClone(DEFAULT_AB_FINISHER),
      foodLibrary: structuredClone(DEFAULT_FOOD_LIBRARY),
      mealPresets: structuredClone(DEFAULT_MEAL_PRESETS),
    }));
    showToast('已恢复默认课表、食物库与食堂档位');
  }, [showToast]);

  const loadDemo = useCallback(() => {
    setState((prev) => ({ ...prev, ...buildDemoData(prev) }));
    showToast('已填入 7 天示例数据，可随时清空');
  }, [showToast]);

  const clearLogsAndWeights = useCallback(() => {
    setState((prev) => ({
      ...prev,
      dailyLogs: {},
      weightRecords: {},
      cycleState: { nextTemplateIndex: 0 },
      isDemoLoaded: false,
    }));
    showToast('已清空所有打卡与体重记录');
  }, [showToast]);

  const replaceState = useCallback(
    (next: AppState) => {
      setState(next);
      showToast('已恢复备份数据');
    },
    [showToast]
  );

  const markBackupDone = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupAt: new Date().toISOString(),
        dismissedBackupReminderAt: null,
      },
    }));
    showToast('备份已导出');
  }, [showToast]);

  const dismissBackupReminder = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        dismissedBackupReminderAt: new Date().toISOString(),
      },
    }));
  }, []);

  const currentLog = useMemo(() => ensureDailyLog(state, selectedDate), [state, selectedDate]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      activeTab,
      setActiveTab,
      selectedDate,
      setSelectedDate,
      currentLog,
      toast,
      showToast,
      restTimer,
      startRestTimer,
      toggleRestTimer,
      adjustRestTimer,
      stopRestTimer,
      setDayType,
      addWater,
      undoWater,
      addFoodEntry,
      addPresetEntry,
      addCustomDietEntry,
      updateDietEntryQty,
      deleteDietEntry,
      startWorkoutSession,
      updateWorkoutSession,
      completeWorkoutSession,
      resetWorkoutSession,
      upsertWeight,
      deleteWeight,
      updateProfile,
      updateTargets,
      updateSettings,
      setWorkoutTemplates,
      setAbFinisherTemplate,
      setCycleNextIndex,
      upsertFoodItem,
      deleteFoodItem,
      upsertMealPreset,
      deleteMealPreset,
      restoreDefaults,
      loadDemo,
      clearLogsAndWeights,
      replaceState,
      markBackupDone,
      dismissBackupReminder,
    }),
    [
      state,
      activeTab,
      setActiveTab,
      selectedDate,
      currentLog,
      toast,
      showToast,
      restTimer,
      startRestTimer,
      toggleRestTimer,
      adjustRestTimer,
      stopRestTimer,
      setDayType,
      addWater,
      undoWater,
      addFoodEntry,
      addPresetEntry,
      addCustomDietEntry,
      updateDietEntryQty,
      deleteDietEntry,
      startWorkoutSession,
      updateWorkoutSession,
      completeWorkoutSession,
      resetWorkoutSession,
      upsertWeight,
      deleteWeight,
      updateProfile,
      updateTargets,
      updateSettings,
      setWorkoutTemplates,
      setAbFinisherTemplate,
      setCycleNextIndex,
      upsertFoodItem,
      deleteFoodItem,
      upsertMealPreset,
      deleteMealPreset,
      restoreDefaults,
      loadDemo,
      clearLogsAndWeights,
      replaceState,
      markBackupDone,
      dismissBackupReminder,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
