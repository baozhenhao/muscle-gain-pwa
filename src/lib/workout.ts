import {
  AbExerciseTemplate,
  DailyLog,
  ExerciseLog,
  ExerciseTemplate,
  SetLog,
  SplitId,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/schema';
import { makeId } from './date';

export interface LastPerformance {
  date: string;
  exerciseName: string;
  sets: SetLog[];
  maxWeight: number | null;
  bestReps: number | null;
  allHitMax: boolean;
  allHitMin: boolean;
}

export function getCompletedWorkoutSessions(
  dailyLogs: Record<string, DailyLog>,
  excludeDate?: string
): { date: string; session: WorkoutSession }[] {
  return Object.values(dailyLogs)
    .filter(
      (log) =>
        log.workoutSession &&
        log.workoutSession.status === 'completed' &&
        (!excludeDate || log.date !== excludeDate)
    )
    .map((log) => ({ date: log.date, session: log.workoutSession! }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function findLastExercisePerformance(
  dailyLogs: Record<string, DailyLog>,
  template: ExerciseTemplate,
  excludeDate?: string,
  selectedAlternativeId?: string
): LastPerformance | null {
  const history = getCompletedWorkoutSessions(dailyLogs, excludeDate);

  for (const item of history) {
    const found = item.session.exercises.find((ex) => {
      if (ex.exerciseId !== template.id) return false;
      if (template.isCalfSlot && selectedAlternativeId && ex.selectedAlternativeId) {
        return ex.selectedAlternativeId === selectedAlternativeId;
      }
      return true;
    });
    if (!found) continue;
    const completedSets = found.sets.filter((s) => s.completed && s.reps != null && s.reps > 0);
    if (completedSets.length === 0) continue;

    let maxWeight: number | null = null;
    let bestReps: number | null = null;
    for (const s of completedSets) {
      if (s.weightKg != null && (maxWeight == null || s.weightKg > maxWeight)) {
        maxWeight = s.weightKg;
      }
      if (s.reps != null && (bestReps == null || s.reps > bestReps)) {
        bestReps = s.reps;
      }
    }

    const allHitMax =
      completedSets.length >= template.targetSets &&
      completedSets.every((s) => (s.reps ?? 0) >= template.repRangeMax);
    const allHitMin = completedSets.every((s) => (s.reps ?? 0) >= template.repRangeMin);

    return {
      date: item.date,
      exerciseName: found.customName || found.name,
      sets: completedSets,
      maxWeight,
      bestReps,
      allHitMax,
      allHitMin,
    };
  }

  return null;
}

export function getOverloadHint(
  last: LastPerformance | null,
  template: ExerciseTemplate
): { type: 'increase' | 'push' | 'none'; message: string } {
  if (!last) return { type: 'none', message: '' };
  if (last.allHitMax) {
    const inc = template.incrementKg || 2.5;
    const nextW = last.maxWeight != null ? `（可试 ${(last.maxWeight + inc).toFixed(last.maxWeight % 1 === 0 && inc % 1 === 0 ? 0 : 1)}kg）` : '';
    return {
      type: 'increase',
      message: `上次做满 ${template.repRangeMax} 次，建议加重 +${inc}kg${nextW}`,
    };
  }
  if (last.allHitMin) {
    return {
      type: 'push',
      message: `上次已达 ${template.repRangeMin} 次下限，今天可稳步冲刺 ${template.repRangeMax} 次`,
    };
  }
  return { type: 'none', message: '' };
}

export function buildWorkoutSessionFromTemplate(
  template: WorkoutTemplate,
  abTemplates: AbExerciseTemplate[],
  dailyLogs: Record<string, DailyLog>,
  currentDate: string
): WorkoutSession {
  const exercises: ExerciseLog[] = template.exercises.map((ex) => {
    const defaultAltId = ex.isCalfSlot && ex.alternatives?.length ? ex.alternatives[0].id : undefined;
    const last = findLastExercisePerformance(dailyLogs, ex, currentDate, defaultAltId);
    const sets: SetLog[] = Array.from({ length: ex.targetSets }, (_, i) => {
      const prevSet = last?.sets[i] ?? last?.sets[last.sets.length - 1];
      return {
        id: makeId('set'),
        weightKg: prevSet?.weightKg ?? null,
        reps: prevSet?.reps ?? null,
        completed: false,
      };
    });
    return {
      exerciseId: ex.id,
      name: ex.name,
      isCalfSlot: ex.isCalfSlot,
      selectedAlternativeId: defaultAltId,
      sets,
    };
  });

  return {
    id: makeId('ws'),
    templateId: template.id,
    templateName: template.name,
    status: 'in_progress',
    startedAt: new Date().toISOString(),
    advancedCycle: false,
    exercises,
    abFinisher: {
      enabled: false,
      completed: false,
      items: abTemplates.map((ab) => ({
        exerciseId: ab.id,
        name: ab.name,
        mode: ab.mode,
        sets: Array.from({ length: ab.targetSets }, () => ({
          id: makeId('abset'),
          value: ab.mode === 'seconds' ? ab.repRangeMin : null,
          completed: false,
        })),
      })),
    },
  };
}

export function getNextTemplate(templates: WorkoutTemplate[], nextIndex: number): WorkoutTemplate {
  const safeIdx = templates.length > 0 ? ((nextIndex % templates.length) + templates.length) % templates.length : 0;
  return templates[safeIdx];
}

export function computeNextCycleIndex(
  templates: WorkoutTemplate[],
  currentNextIndex: number,
  completedTemplateId: SplitId,
  alreadyAdvanced?: boolean
): number {
  if (alreadyAdvanced || templates.length === 0) return currentNextIndex;
  const completedIdx = templates.findIndex((t) => t.id === completedTemplateId);
  if (completedIdx === -1) return (currentNextIndex + 1) % templates.length;
  return (completedIdx + 1) % templates.length;
}

export function countCompletedSets(session: WorkoutSession | undefined): { done: number; total: number } {
  if (!session) return { done: 0, total: 0 };
  let done = 0;
  let total = 0;
  for (const ex of session.exercises) {
    total += ex.sets.length;
    done += ex.sets.filter((s) => s.completed).length;
  }
  return { done, total };
}

export function calcSessionVolumeKg(session: WorkoutSession): number {
  let vol = 0;
  for (const ex of session.exercises) {
    for (const s of ex.sets) {
      if (s.completed && s.weightKg != null && s.reps != null) {
        vol += s.weightKg * s.reps;
      }
    }
  }
  return Math.round(vol);
}
