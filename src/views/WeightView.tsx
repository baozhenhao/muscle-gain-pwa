import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Scale, Target, Trash2, TrendingUp } from 'lucide-react';
import { getTodayStr } from '../lib/date';
import {
  computeWeeklyGainPace,
  computeWeightSeries,
  filterWeightSeries,
  WeightChartPoint,
  WeightRange,
} from '../lib/weight';
import { useApp } from '../store/AppContext';

const RANGES: Array<{ id: WeightRange; label: string }> = [
  { id: '7d', label: '7天' },
  { id: '30d', label: '30天' },
  { id: '90d', label: '90天' },
  { id: 'all', label: '全部' },
];

export function WeightView() {
  const { state, upsertWeight, deleteWeight } = useApp();
  const [date, setDate] = useState(() => getTodayStr());
  const [weightInput, setWeightInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [range, setRange] = useState<WeightRange>('30d');
  const [includeGoalLine, setIncludeGoalLine] = useState(false);

  const fullSeries = useMemo(() => computeWeightSeries(state.weightRecords), [state.weightRecords]);
  const visibleSeries = useMemo(() => filterWeightSeries(fullSeries, range), [fullSeries, range]);
  const pace = useMemo(() => computeWeeklyGainPace(fullSeries), [fullSeries]);

  const latest = fullSeries[fullSeries.length - 1];
  const startW = state.profile.startWeightKg;
  const goalW = state.profile.targetWeightKg;
  const deltaFromStart = latest ? Math.round((latest.weightKg - startW) * 10) / 10 : null;
  const remainingToGoal = latest ? Math.round((goalW - latest.weightKg) * 10) / 10 : Math.round((goalW - startW) * 10) / 10;

  const shouldShowGoal = includeGoalLine || range === '90d' || range === 'all';

  const yDomain = useMemo<[number, number]>(() => {
    if (visibleSeries.length === 0) return [startW - 1, Math.min(goalW, startW + 3)];
    let min = Infinity;
    let max = -Infinity;
    for (const pt of visibleSeries) {
      min = Math.min(min, pt.weightKg, pt.ma7);
      max = Math.max(max, pt.weightKg, pt.ma7);
    }
    if (shouldShowGoal) {
      max = Math.max(max, goalW + 0.5);
      min = Math.min(min, Math.min(startW, min) - 0.5);
    } else {
      min -= 0.6;
      max += 0.6;
    }
    return [Math.floor(min * 2) / 2, Math.ceil(max * 2) / 2];
  }, [visibleSeries, shouldShowGoal, goalW, startW]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(weightInput);
    if (!Number.isFinite(num)) return;
    upsertWeight(date, num, noteInput);
    setWeightInput('');
    setNoteInput('');
  };

  const paceBadgeStyle =
    pace.status === 'ideal'
      ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
      : pace.status === 'slow'
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : pace.status === 'fast'
          ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]';

  return (
    <div className="space-y-3.5 pb-10">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold tracking-tight">晨起体重趋势</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          建议每天起床排空后、进食前称重，波动看 7 日移动均线最准
        </p>
      </header>

      {/* Weight Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-2.5"
      >
        <div className="grid grid-cols-[126px_1fr] gap-2">
          <input
            type="date"
            value={date}
            max={getTodayStr()}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 text-xs font-semibold tabular-nums outline-none focus:border-[var(--primary)]"
          />
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="20"
            max="250"
            required
            placeholder={
              state.weightRecords[date]
                ? `已录 ${state.weightRecords[date].weightKg.toFixed(1)}kg（可改）`
                : '晨重 kg，如 53.2'
            }
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="可选备注（如：昨晚睡得好/吃多了）"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
          />
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white active:scale-95"
          >
            保存体重
          </button>
        </div>
      </form>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="text-[10px] font-medium text-[var(--text-muted)]">最新体重</div>
          <div className="mt-1 text-lg font-extrabold tabular-nums">
            {latest ? latest.weightKg.toFixed(1) : '--'}
            <span className="ml-0.5 text-[11px] font-medium text-[var(--text-muted)]">kg</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="text-[10px] font-medium text-[var(--text-muted)]">较起始 {startW}kg</div>
          <div
            className={`mt-1 text-lg font-extrabold tabular-nums ${
              deltaFromStart != null && deltaFromStart > 0 ? 'text-[var(--primary)]' : ''
            }`}
          >
            {deltaFromStart != null ? `${deltaFromStart >= 0 ? '+' : ''}${deltaFromStart.toFixed(1)}` : '--'}
            <span className="ml-0.5 text-[11px] font-medium text-[var(--text-muted)]">kg</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center gap-0.5 text-[10px] font-medium text-[var(--text-muted)]">
            <Target className="h-3 w-3" /> 距目标 {goalW}kg
          </div>
          <div className="mt-1 text-lg font-extrabold tabular-nums">
            {remainingToGoal > 0 ? remainingToGoal.toFixed(1) : '达成'}
            {remainingToGoal > 0 && (
              <span className="ml-0.5 text-[11px] font-medium text-[var(--text-muted)]">kg</span>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Pace Badge Card */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${paceBadgeStyle}`}>
          <TrendingUp className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold">近 7 天周增重速度</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${paceBadgeStyle}`}>
              {pace.kgPerWeek != null ? `${pace.kgPerWeek >= 0 ? '+' : ''}${pace.kgPerWeek.toFixed(2)} kg/周 · ` : ''}
              {pace.label}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{pace.hint}</p>
        </div>
      </div>

      {/* Line Chart Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-[var(--surface-muted)] p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  range === r.id ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs' : 'text-[var(--text-muted)]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setIncludeGoalLine((v) => !v)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              shouldShowGoal
                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            {shouldShowGoal ? `已显示目标线 ${goalW}kg` : `显示目标线 ${goalW}kg`}
          </button>
        </div>

        {visibleSeries.length === 0 ? (
          <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/40 text-center">
            <Scale className="h-8 w-8 text-[var(--text-muted)] opacity-50" />
            <div className="text-xs font-medium text-[var(--text-muted)]">
              还没有晨起体重记录
              <br />
              可在上方录入，或到「我的」页一键填入 7 天示例数据预览
            </div>
          </div>
        ) : (
          <>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visibleSeries} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={yDomain}
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as WeightChartPoint;
                      return (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg">
                          <div className="font-bold text-[var(--text)]">{pt.date}</div>
                          <div className="mt-0.5 tabular-nums text-[var(--primary)]">
                            原始体重：{pt.weightKg.toFixed(1)} kg
                          </div>
                          <div className="tabular-nums text-[var(--water)]">
                            7日均线：{pt.ma7.toFixed(2)} kg
                          </div>
                          {pt.note && <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">{pt.note}</div>}
                        </div>
                      );
                    }}
                  />
                  {shouldShowGoal && (
                    <ReferenceLine
                      y={goalW}
                      stroke="var(--accent)"
                      strokeDasharray="4 4"
                      label={{
                        value: `目标 ${goalW}kg`,
                        position: 'insideTopRight',
                        fill: 'var(--accent)',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="原始体重"
                    stroke="var(--primary)"
                    strokeWidth={2.4}
                    dot={{ r: 3.5, fill: 'var(--primary)', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: 'var(--primary)' }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="ma7"
                    name="7日均线"
                    stroke="var(--water)"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-4 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--primary)]" /> 原始晨重
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded bg-[var(--water)]" /> 7日移动均线
              </span>
              {shouldShowGoal && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-3.5 border-t border-dashed border-[var(--accent)]" /> 目标线
                </span>
              )}
            </div>
          </>
        )}
      </section>

      {/* Records List */}
      {fullSeries.length > 0 && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
          <h2 className="mb-2 text-sm font-extrabold">记录明细（{fullSeries.length} 条）</h2>
          <div className="divide-y divide-[var(--border)]">
            {[...fullSeries].reverse().slice(0, 20).map((pt) => (
              <div key={pt.date} className="flex items-center justify-between py-2.5 first:pt-1 last:pb-0">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">{pt.date}</span>
                    <span className="text-sm font-extrabold tabular-nums">{pt.weightKg.toFixed(1)} kg</span>
                    <span className="text-[10px] tabular-nums text-[var(--water)]">均 {pt.ma7.toFixed(2)}</span>
                  </div>
                  {pt.note && <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{pt.note}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteWeight(pt.date)}
                  aria-label="删除体重记录"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
