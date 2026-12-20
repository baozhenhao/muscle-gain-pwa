import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Dumbbell,
  Flame,
  History,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { formatDisplayDate, makeId } from '../lib/date';
import {
  calcSessionVolumeKg,
  countCompletedSets,
  findLastExercisePerformance,
  getCompletedWorkoutSessions,
  getNextTemplate,
  getOverloadHint,
} from '../lib/workout';
import { useApp } from '../store/AppContext';
import { SplitId } from '../types/schema';

export function WorkoutView() {
  const {
    state,
    selectedDate,
    currentLog,
    startWorkoutSession,
    updateWorkoutSession,
    completeWorkoutSession,
    resetWorkoutSession,
    startRestTimer,
    setCycleNextIndex,
  } = useApp();

  const [subTab, setSubTab] = useState<'log' | 'history'>('log');
  const session = currentLog.workoutSession;
  const nextSplit = getNextTemplate(state.workoutTemplates, state.cycleState.nextTemplateIndex);
  const completedHistory = useMemo(
    () => getCompletedWorkoutSessions(state.dailyLogs),
    [state.dailyLogs]
  );

  const setProgress = countCompletedSets(session);

  const handleToggleSet = (exIdx: number, setIdx: number, defaultRestSec: number, exName: string) => {
    const currentlyDone = Boolean(session?.exercises[exIdx]?.sets[setIdx]?.completed);
    const becameDone = !currentlyDone;
    updateWorkoutSession((ws) => {
      const nextExercises = ws.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, completed: !s.completed } : s)),
        };
      });
      return { ...ws, exercises: nextExercises };
    });
    if (becameDone) {
      startRestTimer(defaultRestSec || state.settings.defaultRestSec, `${exName} · 休息`);
    }
  };

  const handleUpdateSet = (exIdx: number, setIdx: number, field: 'weightKg' | 'reps', raw: string) => {
    const val = raw === '' ? null : Number(raw);
    updateWorkoutSession((ws) => ({
      ...ws,
      exercises: ws.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, [field]: val != null && Number.isFinite(val) ? val : null } : s)),
        };
      }),
    }));
  };

  const handleAddSet = (exIdx: number) => {
    updateWorkoutSession((ws) => ({
      ...ws,
      exercises: ws.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const lastSet = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: makeId('set'),
              weightKg: lastSet?.weightKg ?? null,
              reps: lastSet?.reps ?? null,
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    updateWorkoutSession((ws) => ({
      ...ws,
      exercises: ws.exercises.map((ex, i) => {
        if (i !== exIdx || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) };
      }),
    }));
  };

  const handleSwitchCalfAlt = (exIdx: number, altId: string, altName: string) => {
    const template = state.workoutTemplates.find((t) => t.id === session?.templateId);
    const exTemplate = template?.exercises[exIdx];
    const lastAlt = exTemplate
      ? findLastExercisePerformance(state.dailyLogs, exTemplate, selectedDate, altId)
      : null;

    updateWorkoutSession((ws) => ({
      ...ws,
      exercises: ws.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          selectedAlternativeId: altId,
          name: altId === 'custom' ? ex.customName || '自定义提踵' : altName,
          sets: lastAlt
            ? ex.sets.map((s, j) => {
                if (s.completed) return s;
                const prev = lastAlt.sets[j] ?? lastAlt.sets[lastAlt.sets.length - 1];
                return {
                  ...s,
                  weightKg: prev?.weightKg ?? s.weightKg,
                  reps: prev?.reps ?? s.reps,
                };
              })
            : ex.sets,
        };
      }),
    }));
  };

  const handleToggleAbFinisher = () => {
    updateWorkoutSession((ws) => {
      const existing = ws.abFinisher;
      if (existing) {
        return { ...ws, abFinisher: { ...existing, enabled: !existing.enabled } };
      }
      return {
        ...ws,
        abFinisher: {
          enabled: true,
          completed: false,
          items: state.abFinisherTemplate.map((ab) => ({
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
    });
  };

  return (
    <div className="space-y-3.5 pb-10">
      {/* Header + Sub-tabs */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">4天上下肢训练</h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">{formatDisplayDate(selectedDate)}</p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
          <button
            type="button"
            onClick={() => setSubTab('log')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              subTab === 'log' ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs' : 'text-[var(--text-muted)]'
            }`}
          >
            打卡
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
              subTab === 'history' ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs' : 'text-[var(--text-muted)]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            历史({completedHistory.length})
          </button>
        </div>
      </header>

      {subTab === 'history' ? (
        <div className="space-y-3">
          {completedHistory.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center text-sm text-[var(--text-muted)]">
              还没有已完成的训练记录，完成一次打卡后会自动归档到这里。
            </div>
          ) : (
            completedHistory.map(({ date, session: ws }) => {
              const vol = calcSessionVolumeKg(ws);
              const prog = countCompletedSets(ws);
              return (
                <div
                  key={ws.id}
                  className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">{formatDisplayDate(date)}</div>
                      <div className="mt-0.5 text-base font-extrabold">{ws.templateName}</div>
                    </div>
                    <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                      {prog.done} 组 · {vol} kg
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {ws.exercises.map((ex) => {
                      const doneSets = ex.sets.filter((s) => s.completed);
                      if (doneSets.length === 0) return null;
                      return (
                        <div key={ex.exerciseId} className="flex items-center justify-between text-xs">
                          <span className="truncate font-medium text-[var(--text)]">
                            {ex.customName || ex.name}
                          </span>
                          <span className="ml-2 shrink-0 tabular-nums text-[var(--text-muted)]">
                            {doneSets
                              .map((s) => `${s.weightKg ?? 0}×${s.reps ?? 0}`)
                              .slice(0, 4)
                              .join(' / ')}
                            {doneSets.length > 4 ? ' …' : ''}
                          </span>
                        </div>
                      );
                    })}
                    {ws.abFinisher?.enabled && ws.abFinisher.completed && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                        <Flame className="h-3 w-3" />
                        已完成腹部加练
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <>
          {/* Rolling 4-day Cycle Bar */}
          <div className="grid grid-cols-4 gap-1.5">
            {state.workoutTemplates.map((tpl, idx) => {
              const isNext = idx === state.cycleState.nextTemplateIndex;
              const isCurrent = session?.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    if (!session) {
                      setCycleNextIndex(idx);
                    }
                  }}
                  className={`rounded-2xl border px-2 py-2 text-center transition ${
                    isCurrent
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-xs'
                      : isNext
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                  }`}
                >
                  <div className="text-xs font-extrabold">{tpl.shortName}</div>
                  <div className="mt-0.5 text-[10px] opacity-85">
                    {isCurrent ? '当前' : isNext ? '下一练' : '循环'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Start Workout Screen */}
          {!session ? (
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--primary)]">
                <Dumbbell className="h-4 w-4" />
                推荐本次训练
              </div>
              <h2 className="mt-1.5 text-2xl font-extrabold">{nextSplit?.name}</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                重点：{nextSplit?.focus} · 共 {nextSplit?.exercises.length ?? 0} 个动作（不绑定星期几，练完自动推进下一分化）
              </p>

              <ul className="mt-4 space-y-1.5">
                {nextSplit?.exercises.map((ex) => (
                  <li
                    key={ex.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold">
                      {ex.name}
                      {ex.isCalfSlot && (
                        <span className="ml-1.5 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                          可替代
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {ex.targetSets}×{ex.repRangeMin}-{ex.repRangeMax}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => startWorkoutSession(nextSplit.id as SplitId)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                开始「{nextSplit?.shortName}」打卡
              </button>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span>临时改练：</span>
                {state.workoutTemplates
                  .filter((t) => t.id !== nextSplit?.id)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => startWorkoutSession(t.id)}
                      className="rounded-lg border border-[var(--border)] px-2 py-0.5 font-semibold text-[var(--text)] active:scale-95"
                    >
                      {t.shortName}
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Session Header Banner */}
              <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold">{session.templateName}</span>
                    {session.status === 'completed' && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                        <CheckCircle2 className="h-3 w-3" />
                        已完成
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                    已完成 {setProgress.done} / {setProgress.total} 组 · 总容量 {calcSessionVolumeKg(session)} kg
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('确定清空当天这次训练记录吗？')) {
                      resetWorkoutSession();
                    }
                  }}
                  aria-label="重置本次训练"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-muted)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Exercise Cards */}
              {session.exercises.map((ex, exIdx) => {
                const tpl = state.workoutTemplates.find((t) => t.id === session.templateId);
                const exTpl = tpl?.exercises.find((e) => e.id === ex.exerciseId) ?? tpl?.exercises[exIdx];
                const last = exTpl
                  ? findLastExercisePerformance(state.dailyLogs, exTpl, selectedDate, ex.selectedAlternativeId)
                  : null;
                const hint = exTpl ? getOverloadHint(last, exTpl) : { type: 'none' as const, message: '' };
                const doneCount = ex.sets.filter((s) => s.completed).length;

                return (
                  <section
                    key={ex.exerciseId}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-[15px] font-extrabold">{ex.customName || ex.name}</h3>
                          {exTpl && (
                            <span className="rounded-lg bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              {exTpl.muscleGroup} · {exTpl.repRangeMin}-{exTpl.repRangeMax}次
                            </span>
                          )}
                        </div>
                        {exTpl?.notes && (
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{exTpl.notes}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--text-muted)]">
                        {doneCount}/{ex.sets.length}
                      </span>
                    </div>

                    {/* Calf Raise Alternative Switcher */}
                    {ex.isCalfSlot && exTpl?.alternatives && exTpl.alternatives.length > 0 && (
                      <div className="mt-2.5 rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/60 p-2.5">
                        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[var(--accent)]">
                          <RefreshCw className="h-3 w-3" />
                          提踵动作一键切换 / 替代
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {exTpl.alternatives.map((alt) => {
                            const active = ex.selectedAlternativeId === alt.id;
                            return (
                              <button
                                key={alt.id}
                                type="button"
                                onClick={() => handleSwitchCalfAlt(exIdx, alt.id, alt.name)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  active
                                    ? 'bg-[var(--accent)] text-white'
                                    : 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)]'
                                }`}
                              >
                                {alt.name}
                              </button>
                            );
                          })}
                        </div>
                        {ex.selectedAlternativeId === 'custom' && (
                          <input
                            type="text"
                            placeholder="输入自定义提踵替代动作名称"
                            value={ex.customName ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateWorkoutSession((ws) => ({
                                ...ws,
                                exercises: ws.exercises.map((item, i) =>
                                  i === exIdx ? { ...item, customName: val, name: val || '自定义提踵' } : item
                                ),
                              }));
                            }}
                            className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                          />
                        )}
                      </div>
                    )}

                    {/* Last Performance & Progressive Overload Hint */}
                    {(last || hint.type !== 'none') && (
                      <div className="mt-2.5 space-y-1">
                        {last && (
                          <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            上次 ({last.date.slice(5)})：
                            {last.sets.map((s) => `${s.weightKg ?? 0}kg×${s.reps ?? 0}`).join(' / ')}
                          </div>
                        )}
                        {hint.type !== 'none' && (
                          <div
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                              hint.type === 'increase'
                                ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                                : 'bg-[var(--surface-muted)] text-[var(--text)]'
                            }`}
                          >
                            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                            {hint.message}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Sets Table */}
                    <div className="mt-3 space-y-2">
                      <div className="grid grid-cols-[32px_1fr_1fr_40px_28px] gap-2 px-1 text-[10px] font-semibold text-[var(--text-muted)]">
                        <span className="text-center">组</span>
                        <span>重量 (kg)</span>
                        <span>次数</span>
                        <span className="text-center">完成</span>
                        <span />
                      </div>
                      {ex.sets.map((s, setIdx) => (
                        <div
                          key={s.id}
                          className={`grid grid-cols-[32px_1fr_1fr_40px_28px] items-center gap-2 rounded-2xl p-1 transition ${
                            s.completed ? 'bg-[var(--primary-soft)]/60' : 'bg-[var(--surface-muted)]/60'
                          }`}
                        >
                          <span className="text-center text-xs font-bold tabular-nums text-[var(--text-muted)]">
                            {setIdx + 1}
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            min="0"
                            placeholder="0"
                            value={s.weightKg ?? ''}
                            onChange={(e) => handleUpdateSet(exIdx, setIdx, 'weightKg', e.target.value)}
                            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-center text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
                          />
                          <input
                            type="number"
                            inputMode="numeric"
                            min="0"
                            placeholder={exTpl ? String(exTpl.repRangeMin) : '10'}
                            value={s.reps ?? ''}
                            onChange={(e) => handleUpdateSet(exIdx, setIdx, 'reps', e.target.value)}
                            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-center text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleSet(
                                exIdx,
                                setIdx,
                                exTpl?.defaultRestSec ?? state.settings.defaultRestSec,
                                ex.customName || ex.name
                              )
                            }
                            aria-label="勾选完成组"
                            className={`flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-90 ${
                              s.completed
                                ? 'bg-[var(--primary)] text-white shadow-xs'
                                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                            }`}
                          >
                            <Check className="h-4 w-4" strokeWidth={2.8} />
                          </button>
                          <button
                            type="button"
                            disabled={ex.sets.length <= 1}
                            onClick={() => handleRemoveSet(exIdx, setIdx)}
                            aria-label="删除组"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] opacity-60 disabled:opacity-20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddSet(exIdx)}
                      className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border)] py-1.5 text-xs font-semibold text-[var(--text-muted)] active:scale-[0.99]"
                    >
                      <Plus className="h-3.5 w-3.5" /> 加一组
                    </button>
                  </section>
                );
              })}

              {/* Optional Ab Finisher Card */}
              <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Flame className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold">腹部加练（可选）</h3>
                      <p className="text-[11px] text-[var(--text-muted)]">任意训练日末尾可勾选加练</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAbFinisher}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      session.abFinisher?.enabled
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                    }`}
                  >
                    {session.abFinisher?.enabled ? '已开启' : '开启加练'}
                  </button>
                </div>

                {session.abFinisher?.enabled && (
                  <div className="mt-3 space-y-2.5">
                    {session.abFinisher.items.map((item, abIdx) => (
                      <div key={item.exerciseId} className="rounded-2xl bg-[var(--surface-muted)] p-3">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-bold">{item.name}</span>
                          <span className="text-[var(--text-muted)]">
                            {item.mode === 'seconds' ? '单位：秒' : '单位：次'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.sets.map((s, sIdx) => (
                            <div key={s.id} className="flex items-center gap-1 rounded-xl bg-[var(--surface)] p-1 border border-[var(--border)]">
                              <input
                                type="number"
                                inputMode="numeric"
                                placeholder={item.mode === 'seconds' ? '45' : '12'}
                                value={s.value ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const val = raw === '' ? null : Number(raw);
                                  updateWorkoutSession((ws) => ({
                                    ...ws,
                                    abFinisher: ws.abFinisher
                                      ? {
                                          ...ws.abFinisher,
                                          items: ws.abFinisher.items.map((it, i) =>
                                            i !== abIdx
                                              ? it
                                              : {
                                                  ...it,
                                                  sets: it.sets.map((st, j) =>
                                                    j === sIdx ? { ...st, value: val } : st
                                                  ),
                                                }
                                          ),
                                        }
                                      : undefined,
                                  }));
                                }}
                                className="w-12 bg-transparent text-center text-xs font-bold tabular-nums outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const started = !Boolean(item.sets[sIdx]?.completed);
                                  updateWorkoutSession((ws) => {
                                    if (!ws.abFinisher) return ws;
                                    const nextItems = ws.abFinisher.items.map((it, i) =>
                                      i !== abIdx
                                        ? it
                                        : {
                                            ...it,
                                            sets: it.sets.map((st, j) =>
                                              j === sIdx ? { ...st, completed: !st.completed } : st
                                            ),
                                          }
                                    );
                                    return {
                                      ...ws,
                                      abFinisher: {
                                        ...ws.abFinisher,
                                        items: nextItems,
                                        completed: nextItems.some((it) => it.sets.some((st) => st.completed)),
                                      },
                                    };
                                  });
                                  if (started) startRestTimer(45, `${item.name} · 休息`);
                                }}
                                className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                                  s.completed
                                    ? 'bg-[var(--accent)] text-white'
                                    : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Complete Workout CTA */}
              <button
                type="button"
                onClick={() => completeWorkoutSession()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                {session.status === 'completed' ? '更新并保存本次训练' : '完成本次训练（自动推进下一分化）'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
