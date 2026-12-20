import { AppState } from '../types/schema';
import { createInitialState, SCHEMA_VERSION, STORAGE_KEY } from '../data/defaults';
import { diffDays, getTodayStr } from './date';

export function loadAppState(): AppState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return normalizeImportedState(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: '当前环境不支持本地存储' };
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '保存失败，可能是存储空间已满',
    };
  }
}

export function normalizeImportedState(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('备份文件格式无效：不是有效的 JSON 对象');
  }
  const data = raw as Partial<AppState>;
  const base = createInitialState();

  if (data.schemaVersion != null && data.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`不支持的备份版本：v${String(data.schemaVersion)}`);
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      heightCm: Number(data.profile?.heightCm) || base.profile.heightCm,
      startWeightKg: Number(data.profile?.startWeightKg) || base.profile.startWeightKg,
      targetWeightKg: Number(data.profile?.targetWeightKg) || base.profile.targetWeightKg,
    },
    targets: {
      training: {
        kcal: Number(data.targets?.training?.kcal) || base.targets.training.kcal,
        proteinG: Number(data.targets?.training?.proteinG) || base.targets.training.proteinG,
        waterMl: Number(data.targets?.training?.waterMl) || base.targets.training.waterMl,
      },
      rest: {
        kcal: Number(data.targets?.rest?.kcal) || base.targets.rest.kcal,
        proteinG: Number(data.targets?.rest?.proteinG) || base.targets.rest.proteinG,
        waterMl: Number(data.targets?.rest?.waterMl) || base.targets.rest.waterMl,
      },
    },
    settings: {
      ...base.settings,
      ...(data.settings ?? {}),
    },
    workoutTemplates:
      Array.isArray(data.workoutTemplates) && data.workoutTemplates.length > 0
        ? data.workoutTemplates
        : base.workoutTemplates,
    abFinisherTemplate:
      Array.isArray(data.abFinisherTemplate) && data.abFinisherTemplate.length > 0
        ? data.abFinisherTemplate
        : base.abFinisherTemplate,
    cycleState: {
      nextTemplateIndex:
        typeof data.cycleState?.nextTemplateIndex === 'number'
          ? data.cycleState.nextTemplateIndex
          : 0,
    },
    foodLibrary: Array.isArray(data.foodLibrary) ? data.foodLibrary : base.foodLibrary,
    mealPresets: Array.isArray(data.mealPresets) ? data.mealPresets : base.mealPresets,
    dailyLogs: data.dailyLogs && typeof data.dailyLogs === 'object' ? data.dailyLogs : {},
    weightRecords:
      data.weightRecords && typeof data.weightRecords === 'object' ? data.weightRecords : {},
    isDemoLoaded: Boolean(data.isDemoLoaded),
  };
}

export function validateAndParseBackup(jsonText: string): { ok: true; state: AppState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const hasCoreShape =
      parsed &&
      typeof parsed === 'object' &&
      ('dailyLogs' in parsed || 'weightRecords' in parsed || 'profile' in parsed || 'foodLibrary' in parsed);
    if (!hasCoreShape) {
      return { ok: false, error: '文件内容不是增肌增重助手的有效备份' };
    }
    return { ok: true, state: normalizeImportedState(parsed) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'JSON 解析失败，请检查文件是否完整',
    };
  }
}

export function triggerBackupDownload(state: AppState): void {
  const filename = `bulkup-backup-${getTodayStr()}.json`;
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function isBackupOverdue(state: AppState, todayStr = getTodayStr()): boolean {
  const logCount = Object.keys(state.dailyLogs).length;
  const weightCount = Object.keys(state.weightRecords).length;
  if (logCount + weightCount < 3) return false;

  if (state.settings.dismissedBackupReminderAt) {
    const dismissedDay = state.settings.dismissedBackupReminderAt.slice(0, 10);
    if (diffDays(dismissedDay, todayStr) < 3) return false;
  }

  if (!state.settings.lastBackupAt) {
    return logCount + weightCount >= 7;
  }
  const lastDay = state.settings.lastBackupAt.slice(0, 10);
  return diffDays(lastDay, todayStr) >= 7;
}
