import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { ProgressRing } from '../components/ProgressRing';
import { ModalSheet } from '../components/ModalSheet';
import { addDays, formatDisplayDate, getTodayStr } from '../lib/date';
import { buildRescueSuggestions, computeDailySummary } from '../lib/nutrition';
import { isBackupOverdue, triggerBackupDownload } from '../lib/storage';
import { getSortedWeightRecords } from '../lib/weight';
import { countCompletedSets, getNextTemplate } from '../lib/workout';
import { useApp } from '../store/AppContext';

export function TodayView() {
  const {
    state,
    selectedDate,
    setSelectedDate,
    currentLog,
    setDayType,
    addWater,
    undoWater,
    addFoodEntry,
    upsertWeight,
    setActiveTab,
    markBackupDone,
    dismissBackupReminder,
  } = useApp();

  const [customWaterOpen, setCustomWaterOpen] = useState(false);
  const [customWaterVal, setCustomWaterVal] = useState('300');
  const [weightInput, setWeightInput] = useState('');

  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;

  const target = state.targets[currentLog.dayType];
  const summary = useMemo(
    () => computeDailySummary(currentLog, target, state.settings.countLiquidFoodsAsWater),
    [currentLog, target, state.settings.countLiquidFoodsAsWater]
  );

  const rescueSuggestions = useMemo(
    () => buildRescueSuggestions(summary.kcalGap, summary.proteinGap, state.foodLibrary),
    [summary.kcalGap, summary.proteinGap, state.foodLibrary]
  );

  const nextSplit = getNextTemplate(state.workoutTemplates, state.cycleState.nextTemplateIndex);
  const session = currentLog.workoutSession;
  const setProgress = countCompletedSets(session);

  const sortedWeights = useMemo(() => getSortedWeightRecords(state.weightRecords), [state.weightRecords]);
  const todayWeight = state.weightRecords[selectedDate];
  const latestWeight = todayWeight ?? sortedWeights[sortedWeights.length - 1];
  const startW = state.profile.startWeightKg;
  const goalW = state.profile.targetWeightKg;
  const weightProgressPct =
    goalW > startW && latestWeight
      ? Math.max(0, Math.min(100, Math.round(((latestWeight.weightKg - startW) / (goalW - startW)) * 100)))
      : 0;

  const showBackupBanner = isBackupOverdue(state, todayStr);

  const handleSaveQuickWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(weightInput);
    if (!Number.isFinite(num)) return;
    upsertWeight(selectedDate, num);
    setWeightInput('');
  };

  const handleCustomWater = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = parseInt(customWaterVal, 10);
    if (!Number.isFinite(ml) || ml <= 0) return;
    addWater(ml);
    setCustomWaterOpen(false);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header & Date Selector */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-xl font-extrabold tracking-tight">{formatDisplayDate(selectedDate)}</h1>
            {!isToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="inline-flex items-center gap-0.5 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]"
              >
                <RotateCcw className="h-3 w-3" />
                回今天
              </button>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            下一练循环：<span className="font-semibold text-[var(--primary)]">{nextSplit?.shortName}</span>
            {nextSplit?.focus ? `（${nextSplit.focus}）` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            aria-label="前一天"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            disabled={isToday}
            aria-label="后一天"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] disabled:opacity-35 active:scale-95"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Day Type Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        {(['training', 'rest'] as const).map((type) => {
          const active = currentLog.dayType === type;
          const t = state.targets[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => setDayType(type)}
              className={`rounded-xl px-3 py-2 text-center transition-all ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <div className={`text-sm font-bold ${active ? 'text-[var(--primary)]' : ''}`}>
                {type === 'training' ? '训练日' : '休息日'}
              </div>
              <div className="mt-0.5 text-[11px] tabular-nums opacity-85">
                {t.kcal} kcal · {t.proteinG}g · {t.waterMl}ml
              </div>
            </button>
          );
        })}
      </div>

      {/* Backup reminder */}
      {showBackupBanner && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-[var(--text)]">已有一段时间未备份本地数据</div>
            <div className="mt-1 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerBackupDownload(state);
                  markBackupDone();
                }}
                className="font-bold text-[var(--accent)] underline underline-offset-2"
              >
                立即导出 JSON
              </button>
              <button
                type="button"
                onClick={dismissBackupReminder}
                className="text-[var(--text-muted)]"
              >
                稍后提醒
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissBackupReminder}
            aria-label="关闭提醒"
            className="text-[var(--text-muted)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Calories & Protein Hero Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <Flame className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-bold">热量与蛋白质</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('diet')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--primary)]"
          >
            记饮食 <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-3">
          {/* Calories */}
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">热量 (kcal)</span>
              <span className="text-[11px] font-semibold tabular-nums text-[var(--primary)]">
                {summary.kcalPct}%
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-extrabold leading-none">{summary.kcal}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {target.kcal}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${summary.kcalPct}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] font-medium tabular-nums">
              {summary.kcalGap > 0 ? (
                <span className="text-[var(--accent)]">还差 {summary.kcalGap} kcal</span>
              ) : (
                <span className="text-[var(--primary)]">已达标 (+{Math.abs(summary.kcalGap)})</span>
              )}
            </div>
          </div>

          {/* Protein */}
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">蛋白质 (g)</span>
              <span className="text-[11px] font-semibold tabular-nums text-[var(--accent)]">
                {summary.proteinPct}%
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-extrabold leading-none">{summary.proteinG}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {target.proteinG}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${summary.proteinPct}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] font-medium tabular-nums">
              {summary.proteinGap > 0 ? (
                <span className="text-[var(--accent)]">还差 {summary.proteinGap} g</span>
              ) : (
                <span className="text-[var(--primary)]">已达标 (+{Math.abs(summary.proteinGap)}g)</span>
              )}
            </div>
          </div>
        </div>

        {/* One-tap rescue suggestions */}
        {rescueSuggestions.length > 0 && (
          <div className="mt-3 rounded-2xl border border-[var(--accent)]/20 bg-[var(--accent-soft)]/70 p-2.5">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              缺口快捷补救（点一下记入加餐）
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {rescueSuggestions.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => addFoodEntry(s.food, 'snack', s.amount)}
                  className="shrink-0 rounded-xl border border-[var(--accent)]/25 bg-[var(--surface)] px-2.5 py-1.5 text-left active:scale-95"
                >
                  <div className="text-xs font-bold text-[var(--text)]">{s.label}</div>
                  <div className="text-[10px] tabular-nums text-[var(--text-muted)]">{s.detail}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Water Check-in Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ProgressRing
              percent={summary.waterPct}
              size={60}
              strokeWidth={6}
              color="var(--water)"
              trackColor="var(--water-soft)"
            >
              <Droplets className="h-5 w-5 text-[var(--water)]" />
            </ProgressRing>
            <div>
              <h2 className="text-sm font-bold">每日喝水</h2>
              <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                <span className="text-xl font-extrabold">{summary.totalWaterMl}</span>
                <span className="text-xs text-[var(--text-muted)]">/ {target.waterMl} ml</span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {summary.waterGap > 0 ? (
                  <>距目标还差 <span className="font-semibold text-[var(--water)] tabular-nums">{summary.waterGap} ml</span></>
                ) : (
                  <span className="font-semibold text-[var(--primary)]">今日饮水已达标</span>
                )}
                {state.settings.countLiquidFoodsAsWater && summary.liquidFoodWaterMl > 0 && (
                  <span className="ml-1">（含牛奶等 {summary.liquidFoodWaterMl}ml）</span>
                )}
              </div>
            </div>
          </div>
          {currentLog.waterEntries.length > 0 && (
            <button
              type="button"
              onClick={() => undoWater()}
              title="撤销上一笔"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-muted)] active:scale-95"
            >
              <Undo2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          {[200, 250, 500].map((ml) => (
            <button
              key={ml}
              type="button"
              onClick={() => addWater(ml)}
              className="rounded-xl bg-[var(--water-soft)] py-2 text-xs font-bold tabular-nums text-[var(--water)] active:scale-95"
            >
              +{ml}ml
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomWaterOpen(true)}
            className="inline-flex items-center justify-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] py-2 text-xs font-semibold text-[var(--text)] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            自定义
          </button>
        </div>
      </section>

      {/* Workout & Weight Quick Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Workout Card */}
        <section
          onClick={() => setActiveTab('workout')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setActiveTab('workout')}
          className="cursor-pointer rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs transition active:scale-[0.99]"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <Dumbbell className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-bold">今日训练</h2>
            </div>
            <span className="text-xs font-semibold text-[var(--primary)]">
              {session?.status === 'completed' ? '已完成' : session ? '进行中' : '去打卡'} →
            </span>
          </div>
          {session ? (
            <div className="mt-2.5">
              <div className="text-base font-extrabold">{session.templateName}</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                <span>完成组数 {setProgress.done} / {setProgress.total}</span>
                {session.abFinisher?.enabled && (
                  <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                    + 腹部加练
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-2.5">
              <div className="text-base font-extrabold">
                {currentLog.dayType === 'training' ? `待练：${nextSplit?.shortName}` : '今天安排休息恢复'}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                {currentLog.dayType === 'training'
                  ? `点击开始记录 ${nextSplit?.name ?? '训练'}`
                  : `下次循环为 ${nextSplit?.shortName}，也可临时开练`}
              </div>
            </div>
          )}
        </section>

        {/* Morning Weight Quick Card */}
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text)]">
                <Scale className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-bold">晨起体重</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('weight')}
              className="text-xs font-semibold text-[var(--primary)]"
            >
              折线图 →
            </button>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <div className="tabular-nums">
              <span className="text-2xl font-extrabold">
                {latestWeight ? latestWeight.weightKg.toFixed(1) : '--'}
              </span>
              <span className="ml-1 text-xs text-[var(--text-muted)]">kg</span>
            </div>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              目标 {goalW} kg（{weightProgressPct}%）
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all"
              style={{ width: `${weightProgressPct}%` }}
            />
          </div>
          <form onSubmit={handleSaveQuickWeight} className="mt-2.5 flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="20"
              max="250"
              placeholder={todayWeight ? `已录 ${todayWeight.weightKg.toFixed(1)}kg` : '输入晨重 (kg)'}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm tabular-nums outline-none focus:border-[var(--primary)]"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-bold text-white active:scale-95"
            >
              记录
            </button>
          </form>
        </section>
      </div>

      {/* Custom Water Modal */}
      <ModalSheet open={customWaterOpen} title="自定义饮水量" onClose={() => setCustomWaterOpen(false)}>
        <form onSubmit={handleCustomWater} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">毫升数 (ml)</label>
            <input
              type="number"
              inputMode="numeric"
              min="10"
              max="3000"
              value={customWaterVal}
              onChange={(e) => setCustomWaterVal(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-lg font-bold tabular-nums outline-none focus:border-[var(--primary)]"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[150, 300, 350, 600].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCustomWaterVal(String(v))}
                className="rounded-xl bg-[var(--surface-muted)] py-2 text-xs font-semibold tabular-nums"
              >
                {v}ml
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-white active:scale-[0.98]"
          >
            确认添加
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
