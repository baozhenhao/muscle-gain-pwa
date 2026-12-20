import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../data/defaults';
import { isBackupOverdue, validateAndParseBackup } from '../storage';

describe('storage domain logic', () => {
  it('accepts valid exported backup JSON and fills defaults safely', () => {
    const state = createInitialState();
    state.profile.targetWeightKg = 62;
    const res = validateAndParseBackup(JSON.stringify(state));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.profile.targetWeightKg).toBe(62);
      expect(res.state.foodLibrary.length).toBeGreaterThanOrEqual(7);
    }
  });

  it('rejects malformed or unrelated JSON payloads', () => {
    expect(validateAndParseBackup('not json').ok).toBe(false);
    expect(validateAndParseBackup('{"hello":"world"}').ok).toBe(false);
    const wrongVer = { ...createInitialState(), schemaVersion: 99 };
    expect(validateAndParseBackup(JSON.stringify(wrongVer)).ok).toBe(false);
  });

  it('detects backup overdue after 7 days or 7 unbacked records', () => {
    const state = createInitialState();
    expect(isBackupOverdue(state, '2026-12-20')).toBe(false);
    for (let i = 1; i <= 7; i++) {
      const d = `2026-12-${String(i).padStart(2, '0')}`;
      state.weightRecords[d] = { date: d, weightKg: 53 + i * 0.1 };
    }
    expect(isBackupOverdue(state, '2026-12-20')).toBe(true);
    state.settings.lastBackupAt = '2026-12-18T10:00:00Z';
    expect(isBackupOverdue(state, '2026-12-20')).toBe(false);
    state.settings.lastBackupAt = '2026-12-10T10:00:00Z';
    expect(isBackupOverdue(state, '2026-12-20')).toBe(true);
  });
});
