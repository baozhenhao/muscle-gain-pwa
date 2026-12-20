import { describe, expect, it } from 'vitest';
import { DEFAULT_AB_FINISHER, DEFAULT_WORKOUT_TEMPLATES } from '../../data/defaults';
import {
  computeNextCycleIndex,
  findLastExercisePerformance,
  getOverloadHint,
} from '../workout';
import { DailyLog } from '../../types/schema';

describe('workout domain logic', () => {
  it('advances 4-day rolling cycle idempotently without double skipping', () => {
    expect(computeNextCycleIndex(DEFAULT_WORKOUT_TEMPLATES, 0, 'upper_a', false)).toBe(1);
    expect(computeNextCycleIndex(DEFAULT_WORKOUT_TEMPLATES, 1, 'lower_a', false)).toBe(2);
    expect(computeNextCycleIndex(DEFAULT_WORKOUT_TEMPLATES, 3, 'lower_b', false)).toBe(0);
    // Already advanced session should not advance again when edited
    expect(computeNextCycleIndex(DEFAULT_WORKOUT_TEMPLATES, 1, 'upper_a', true)).toBe(1);
  });

  it('triggers overload increase hint when all target sets hit max reps', () => {
    const upperA = DEFAULT_WORKOUT_TEMPLATES[0];
    const bench = upperA.exercises[0]; // 4x6-8, +2.5kg

    const logs: Record<string, DailyLog> = {
      '2026-12-18': {
        date: '2026-12-18',
        dayType: 'training',
        dietEntries: [],
        waterEntries: [],
        workoutSession: {
          id: 'ws1',
          templateId: 'upper_a',
          templateName: upperA.name,
          status: 'completed',
          startedAt: '2026-12-18T17:00:00Z',
          exercises: [
            {
              exerciseId: bench.id,
              name: bench.name,
              sets: Array.from({ length: 4 }, (_, i) => ({
                id: `s${i}`,
                weightKg: 40,
                reps: 8,
                completed: true,
              })),
            },
          ],
        },
      },
    };

    const last = findLastExercisePerformance(logs, bench, '2026-12-20');
    expect(last?.allHitMax).toBe(true);
    const hint = getOverloadHint(last, bench);
    expect(hint.type).toBe('increase');
    expect(hint.message).toContain('+2.5kg');
    expect(hint.message).toContain('42.5kg');
  });

  it('matches calf raise performance by selected alternative when available', () => {
    const lowerA = DEFAULT_WORKOUT_TEMPLATES[1];
    const calf = lowerA.exercises.find((e) => e.isCalfSlot)!;

    const logs: Record<string, DailyLog> = {
      '2026-12-15': {
        date: '2026-12-15',
        dayType: 'training',
        dietEntries: [],
        waterEntries: [],
        workoutSession: {
          id: 'ws_calf',
          templateId: 'lower_a',
          templateName: lowerA.name,
          status: 'completed',
          startedAt: '2026-12-15T17:00:00Z',
          exercises: [
            {
              exerciseId: calf.id,
              name: '台阶徒手单脚提踵',
              isCalfSlot: true,
              selectedAlternativeId: 'step_bw_calf',
              sets: [
                { id: 's1', weightKg: 0, reps: 15, completed: true },
              ],
            },
          ],
        },
      },
    };

    const matched = findLastExercisePerformance(logs, calf, '2026-12-20', 'step_bw_calf');
    expect(matched?.exerciseName).toBe('台阶徒手单脚提踵');
    const unmatched = findLastExercisePerformance(logs, calf, '2026-12-20', 'seated_calf');
    expect(unmatched).toBeNull();
    expect(DEFAULT_AB_FINISHER.length).toBeGreaterThan(0);
  });
});
