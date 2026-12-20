import { useMemo, useState } from 'react';
import { Minus, Plus, Sparkles, Trash2, UtensilsCrossed } from 'lucide-react';
import { ModalSheet } from '../components/ModalSheet';
import { formatDisplayDate } from '../lib/date';
import {
  buildRescueSuggestions,
  computeDailySummary,
  MEAL_SLOT_LABELS,
} from '../lib/nutrition';
import { useApp } from '../store/AppContext';
import { FoodItem, MealSlot } from '../types/schema';

const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function DietView() {
  const {
    state,
    selectedDate,
    currentLog,
    setDayType,
    addFoodEntry,
    addPresetEntry,
    addCustomDietEntry,
    updateDietEntryQty,
    deleteDietEntry,
  } = useApp();

  const [activeSlot, setActiveSlot] = useState<MealSlot>('lunch');
  const [gramFood, setGramFood] = useState<FoodItem | null>(null);
  const [customGrams, setCustomGrams] = useState('60');
  const [customMealOpen, setCustomMealOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [saveAsPreset, setSaveAsPreset] = useState(true);

  const target = state.targets[currentLog.dayType];
  const summary = useMemo(
    () => computeDailySummary(currentLog, target, state.settings.countLiquidFoodsAsWater),
    [currentLog, target, state.settings.countLiquidFoodsAsWater]
  );

  const rescueSuggestions = useMemo(
    () => buildRescueSuggestions(summary.kcalGap, summary.proteinGap, state.foodLibrary),
    [summary.kcalGap, summary.proteinGap, state.foodLibrary]
  );

  const entriesBySlot = useMemo(() => {
    const map: Record<MealSlot, typeof currentLog.dietEntries> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const e of currentLog.dietEntries) {
      map[e.mealSlot].push(e);
    }
    return map;
  }, [currentLog.dietEntries]);

  const handleSubmitCustomMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(customKcal);
    const proteinG = Number(customProtein);
    if (!customName.trim() || !Number.isFinite(kcal) || kcal < 0 || !Number.isFinite(proteinG) || proteinG < 0) {
      return;
    }
    addCustomDietEntry(
      {
        name: customName,
        kcal,
        proteinG,
        carbsG: customCarbs !== '' ? Number(customCarbs) : undefined,
        fatG: customFat !== '' ? Number(customFat) : undefined,
        mealSlot: activeSlot,
      },
      saveAsPreset
    );
    setCustomName('');
    setCustomKcal('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setCustomMealOpen(false);
  };

  const handleConfirmGrams = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gramFood) return;
    const g = Number(customGrams);
    if (!Number.isFinite(g) || g <= 0) return;
    addFoodEntry(gramFood, activeSlot, g);
    setGramFood(null);
  };

  return (
    <div className="space-y-3.5 pb-10">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">饮食打卡</h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">{formatDisplayDate(selectedDate)}</p>
        </div>
        <button
          type="button"
          onClick={() => setDayType(currentLog.dayType === 'training' ? 'rest' : 'training')}
          className={`rounded-full px-3 py-1 text-xs font-bold border ${
            currentLog.dayType === 'training'
              ? 'border-[var(--primary)]/30 bg-[var(--primary-soft)] text-[var(--primary)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
          }`}
        >
          {currentLog.dayType === 'training' ? '训练日目标' : '休息日目标'}
        </button>
      </header>

      {/* Primary Gap Summary Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-[var(--text-muted)]">热量 (kcal)</span>
              <span className="font-bold tabular-nums text-[var(--primary)]">{summary.kcalPct}%</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-extrabold">{summary.kcal}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {target.kcal}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${summary.kcalPct}%` }} />
            </div>
            <div className="mt-1 text-[11px] font-semibold tabular-nums">
              {summary.kcalGap > 0 ? (
                <span className="text-[var(--accent)]">缺口 {summary.kcalGap} kcal</span>
              ) : (
                <span className="text-[var(--primary)]">已达标 (+{Math.abs(summary.kcalGap)})</span>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-[var(--text-muted)]">蛋白质 (g)</span>
              <span className="font-bold tabular-nums text-[var(--accent)]">{summary.proteinPct}%</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-extrabold">{summary.proteinG}</span>
              <span className="text-xs text-[var(--text-muted)]">/ {target.proteinG}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${summary.proteinPct}%` }} />
            </div>
            <div className="mt-1 text-[11px] font-semibold tabular-nums">
              {summary.proteinGap > 0 ? (
                <span className="text-[var(--accent)]">缺口 {summary.proteinGap} g</span>
              ) : (
                <span className="text-[var(--primary)]">已达标 (+{Math.abs(summary.proteinGap)}g)</span>
              )}
            </div>
          </div>
        </div>

        {(summary.hasCarbs || summary.hasFat) && (
          <div className="mt-3 flex items-center gap-4 border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
            <span>已录副统计（食堂外卖不强制填）：</span>
            {summary.hasCarbs && <span>碳水 <strong className="text-[var(--text)]">{summary.carbsG}g</strong></span>}
            {summary.hasFat && <span>脂肪 <strong className="text-[var(--text)]">{summary.fatG}g</strong></span>}
          </div>
        )}

        {/* Rescue Suggestions */}
        {rescueSuggestions.length > 0 && (
          <div className="mt-3 rounded-2xl border border-[var(--accent)]/20 bg-[var(--accent-soft)]/70 p-2.5">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              补缺建议（点一下加入「{MEAL_SLOT_LABELS[activeSlot]}」）
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {rescueSuggestions.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => addFoodEntry(s.food, activeSlot, s.amount)}
                  className="shrink-0 rounded-xl border border-[var(--accent)]/25 bg-[var(--surface)] px-2.5 py-1.5 text-left active:scale-95"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold">{s.label}</span>
                    <span className="rounded bg-[var(--accent-soft)] px-1 py-0.2 text-[9px] font-bold text-[var(--accent)]">
                      {s.reason}
                    </span>
                  </div>
                  <div className="text-[10px] tabular-nums text-[var(--text-muted)]">{s.detail}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Meal Slot Picker */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        {MEAL_SLOTS.map((slot) => {
          const active = activeSlot === slot;
          const count = entriesBySlot[slot].length;
          return (
            <button
              key={slot}
              type="button"
              onClick={() => setActiveSlot(slot)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                active ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs' : 'text-[var(--text-muted)]'
              }`}
            >
              {MEAL_SLOT_LABELS[slot]}
              {count > 0 && <span className="ml-1 text-[10px] opacity-75">({count})</span>}
            </button>
          );
        })}
      </div>

      {/* Quick Food Library */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">常用固定食物 → {MEAL_SLOT_LABELS[activeSlot]}</h2>
          <span className="text-[11px] text-[var(--text-muted)]">点按即记</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {state.foodLibrary.map((food) => {
            if (food.unitMode === 'per100g') {
              const quick = food.quickGrams?.length ? food.quickGrams : [30, 60];
              return (
                <div
                  key={food.id}
                  className="col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm font-bold">{food.name}</div>
                      <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                        每100g：{food.kcal} kcal · 蛋白 {food.proteinG}g
                        {food.carbsG != null ? ` · 碳水 ${food.carbsG}g` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {quick.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => addFoodEntry(food, activeSlot, g)}
                        className="flex-1 rounded-xl bg-[var(--primary-soft)] py-1.5 text-xs font-bold tabular-nums text-[var(--primary)] active:scale-95"
                      >
                        +{g}g
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setGramFood(food);
                        setCustomGrams(String(food.defaultGrams ?? 60));
                      }}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] active:scale-95"
                    >
                      自定义g
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={food.id}
                type="button"
                onClick={() => addFoodEntry(food, activeSlot, 1)}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3 text-left transition active:scale-95"
              >
                <div>
                  <div className="text-[13px] font-bold leading-snug">{food.name}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">{food.unitLabel}</div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--primary)]">
                    {food.kcal} kcal
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--accent)]">
                    蛋白 {food.proteinG}g
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cafeteria / Takeout Quick Presets */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <UtensilsCrossed className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-extrabold">食堂 / 外卖估算档位</h2>
          </div>
          <button
            type="button"
            onClick={() => setCustomMealOpen(true)}
            className="inline-flex items-center gap-0.5 rounded-xl bg-[var(--primary)] px-2.5 py-1 text-xs font-bold text-white active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            自由估算
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.mealPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => addPresetEntry(preset, activeSlot)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3 py-2 text-left transition active:scale-95"
            >
              <div className="text-xs font-bold">{preset.name}</div>
              <div className="mt-0.5 text-[10px] tabular-nums text-[var(--text-muted)]">
                约 {preset.kcal} kcal · 蛋白 {preset.proteinG}g
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Logged Items Grouped by Meal */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-sm font-extrabold">今日饮食明细</h2>
        {currentLog.dietEntries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center text-xs text-[var(--text-muted)]">
            还没有记录饮食，点击上方常用食物或食堂档位即可快速打卡。
          </div>
        ) : (
          MEAL_SLOTS.map((slot) => {
            const list = entriesBySlot[slot];
            if (list.length === 0) return null;
            const slotKcal = list.reduce((s, i) => s + i.kcal, 0);
            const slotPro = Math.round(list.reduce((s, i) => s + i.proteinG, 0) * 10) / 10;
            return (
              <div
                key={slot}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs"
              >
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-extrabold">{MEAL_SLOT_LABELS[slot]}</span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {slotKcal} kcal · 蛋白 {slotPro}g
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {list.map((entry) => {
                    const step = entry.unitMode === 'grams' ? 10 : 1;
                    return (
                      <div key={entry.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold">{entry.name}</div>
                          <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                            {entry.amountLabel} · {entry.kcal} kcal · 蛋白 {entry.proteinG}g
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateDietEntryQty(entry.id, entry.quantity - step)}
                            aria-label="减少份量"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--text)] active:scale-90"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateDietEntryQty(entry.id, entry.quantity + step)}
                            aria-label="增加份量"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--text)] active:scale-90"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDietEntry(entry.id)}
                            aria-label="删除"
                            className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Custom Grams Sheet */}
      <ModalSheet
        open={Boolean(gramFood)}
        title={gramFood ? `${gramFood.name} · 按克录入` : '按克录入'}
        onClose={() => setGramFood(null)}
      >
        {gramFood && (
          <form onSubmit={handleConfirmGrams} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--text-muted)]">克数 (g)</label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="1000"
                value={customGrams}
                onChange={(e) => setCustomGrams(e.target.value)}
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-lg font-bold tabular-nums outline-none focus:border-[var(--primary)]"
                autoFocus
              />
              <div className="mt-2 text-xs tabular-nums text-[var(--text-muted)]">
                预计：{Math.round((gramFood.kcal * Number(customGrams || 0)) / 100)} kcal · 蛋白{' '}
                {Math.round((gramFood.proteinG * Number(customGrams || 0)) / 10) / 10}g
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[30, 45, 60, 80].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setCustomGrams(String(g))}
                  className="rounded-xl bg-[var(--surface-muted)] py-2 text-xs font-semibold tabular-nums"
                >
                  {g}g
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-white"
            >
              加入「{MEAL_SLOT_LABELS[activeSlot]}」
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Custom Cafeteria / Takeout Sheet */}
      <ModalSheet
        open={customMealOpen}
        title={`自由估算菜品 → ${MEAL_SLOT_LABELS[activeSlot]}`}
        onClose={() => setCustomMealOpen(false)}
      >
        <form onSubmit={handleSubmitCustomMeal} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">菜品名称 *</label>
            <input
              type="text"
              required
              placeholder="例如：食堂宫保鸡丁饭"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">估算热量 (kcal) *</label>
              <input
                type="number"
                inputMode="numeric"
                required
                min="0"
                placeholder="600"
                value={customKcal}
                onChange={(e) => setCustomKcal(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">估算蛋白 (g) *</label>
              <input
                type="number"
                inputMode="decimal"
                required
                step="0.1"
                min="0"
                placeholder="25"
                value={customProtein}
                onChange={(e) => setCustomProtein(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">碳水 (g，选填)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                placeholder="选填"
                value={customCarbs}
                onChange={(e) => setCustomCarbs(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-sm tabular-nums outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">脂肪 (g，选填)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                placeholder="选填"
                value={customFat}
                onChange={(e) => setCustomFat(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2 text-sm tabular-nums outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs">
            <input
              type="checkbox"
              checked={saveAsPreset}
              onChange={(e) => setSaveAsPreset(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            同时保存为食堂/外卖常用菜（下次一键打卡）
          </label>
          <button
            type="submit"
            className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-white"
          >
            确认记录
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
