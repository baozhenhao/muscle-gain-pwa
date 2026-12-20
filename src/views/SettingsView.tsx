import { useRef, useState } from 'react';
import {
  Database,
  Download,
  Dumbbell,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Utensils,
} from 'lucide-react';
import { ModalSheet } from '../components/ModalSheet';
import { makeId } from '../lib/date';
import { triggerBackupDownload, validateAndParseBackup } from '../lib/storage';
import { useApp } from '../store/AppContext';
import { FoodItem, MealPreset, ThemeMode, WorkoutTemplate } from '../types/schema';

export function SettingsView() {
  const {
    state,
    updateProfile,
    updateTargets,
    updateSettings,
    upsertFoodItem,
    deleteFoodItem,
    upsertMealPreset,
    deleteMealPreset,
    setWorkoutTemplates,
    restoreDefaults,
    loadDemo,
    clearLogsAndWeights,
    replaceState,
    markBackupDone,
    showToast,
  } = useApp();

  const fileRef = useRef<HTMLInputElement>(null);
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [editingPreset, setEditingPreset] = useState<MealPreset | null>(null);
  const [openSection, setOpenSection] = useState<'none' | 'foods' | 'presets' | 'splits'>('none');

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = validateAndParseBackup(text);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      if (window.confirm('导入将覆盖当前浏览器中的全部数据，确定继续吗？')) {
        replaceState(res.state);
      }
    } catch {
      showToast('读取备份文件失败');
    }
  };

  const handleUpdateExerciseField = (
    tplIdx: number,
    exIdx: number,
    patch: Partial<WorkoutTemplate['exercises'][number]>
  ) => {
    const next = state.workoutTemplates.map((tpl, i) =>
      i !== tplIdx
        ? tpl
        : {
            ...tpl,
            exercises: tpl.exercises.map((ex, j) => (j === exIdx ? { ...ex, ...patch } : ex)),
          }
    );
    setWorkoutTemplates(next);
  };

  const handleAddExercise = (tplIdx: number) => {
    const next = state.workoutTemplates.map((tpl, i) =>
      i !== tplIdx
        ? tpl
        : {
            ...tpl,
            exercises: [
              ...tpl.exercises,
              {
                id: makeId('ex'),
                name: '新动作',
                muscleGroup: '综合',
                targetSets: 3,
                repRangeMin: 8,
                repRangeMax: 12,
                defaultRestSec: 90,
                incrementKg: 2.5,
              },
            ],
          }
    );
    setWorkoutTemplates(next);
  };

  const handleDeleteExercise = (tplIdx: number, exIdx: number) => {
    const next = state.workoutTemplates.map((tpl, i) =>
      i !== tplIdx ? tpl : { ...tpl, exercises: tpl.exercises.filter((_, j) => j !== exIdx) }
    );
    setWorkoutTemplates(next);
  };

  const themes: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
    { id: 'light', label: '浅色', icon: Sun },
    { id: 'dark', label: '深色', icon: Moon },
    { id: 'system', label: '跟随系统', icon: Monitor },
  ];

  return (
    <div className="space-y-3.5 pb-10">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold tracking-tight">我的与设置</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          所有数据仅保存在当前手机浏览器 localStorage，建议定期导出备份
        </p>
      </header>

      {/* Theme & Preferences */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-3.5">
        <h2 className="text-sm font-extrabold">外观与偏好</h2>
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--surface-muted)] p-1">
          {themes.map((t) => {
            const Icon = t.icon;
            const active = state.settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateSettings({ theme: t.id })}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold ${
                  active ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold">组间休息倒计时</div>
            <div className="text-[11px] text-[var(--text-muted)]">勾选完成一组后自动触发</div>
          </div>
          <input
            type="checkbox"
            checked={state.settings.restTimerEnabled}
            onChange={(e) => updateSettings({ restTimerEnabled: e.target.checked })}
            className="h-4.5 w-4.5 accent-[var(--primary)]"
          />
        </label>

        {state.settings.restTimerEnabled && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">默认休息时长（秒）</span>
            <input
              type="number"
              inputMode="numeric"
              min="15"
              max="300"
              value={state.settings.defaultRestSec}
              onChange={(e) => updateSettings({ defaultRestSec: Number(e.target.value) || 90 })}
              className="w-20 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-center font-bold tabular-nums outline-none"
            />
          </div>
        )}

        <label className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs">
          <div>
            <div className="font-bold">牛奶/液体食物折算进喝水</div>
            <div className="text-[11px] text-[var(--text-muted)]">默认关闭，开启后每盒雪兰牛奶按 250ml 计入</div>
          </div>
          <input
            type="checkbox"
            checked={state.settings.countLiquidFoodsAsWater}
            onChange={(e) => updateSettings({ countLiquidFoodsAsWater: e.target.checked })}
            className="h-4.5 w-4.5 accent-[var(--primary)]"
          />
        </label>
      </section>

      {/* Profile & Daily Targets */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-3.5">
        <h2 className="text-sm font-extrabold">个人基线与每日目标</h2>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-[var(--text-muted)]">身高 (cm)</label>
            <input
              type="number"
              inputMode="numeric"
              value={state.profile.heightCm}
              onChange={(e) => updateProfile({ heightCm: Number(e.target.value) || 170 })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 text-center text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-[var(--text-muted)]">起始体重 (kg)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={state.profile.startWeightKg}
              onChange={(e) => updateProfile({ startWeightKg: Number(e.target.value) || 53 })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 text-center text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-[var(--text-muted)]">目标体重 (kg)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={state.profile.targetWeightKg}
              onChange={(e) => updateProfile({ targetWeightKg: Number(e.target.value) || 60 })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 text-center text-sm font-bold tabular-nums outline-none focus:border-[var(--primary)]"
            />
          </div>
        </div>

        {(['training', 'rest'] as const).map((dayType) => {
          const t = state.targets[dayType];
          return (
            <div key={dayType} className="rounded-2xl bg-[var(--surface-muted)] p-3">
              <div className="mb-2 text-xs font-extrabold text-[var(--primary)]">
                {dayType === 'training' ? '训练日目标' : '休息日目标'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-0.5 block text-[10px] text-[var(--text-muted)]">热量 (kcal)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={t.kcal}
                    onChange={(e) =>
                      updateTargets({
                        ...state.targets,
                        [dayType]: { ...t, kcal: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-center text-xs font-bold tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-[var(--text-muted)]">蛋白 (g)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={t.proteinG}
                    onChange={(e) =>
                      updateTargets({
                        ...state.targets,
                        [dayType]: { ...t, proteinG: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-center text-xs font-bold tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-[var(--text-muted)]">喝水 (ml)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={t.waterMl}
                    onChange={(e) =>
                      updateTargets({
                        ...state.targets,
                        [dayType]: { ...t, waterMl: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-center text-xs font-bold tabular-nums outline-none"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Libraries & Splits Management */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-2">
        <h2 className="mb-1 text-sm font-extrabold">食物库 / 食堂常用菜 / 4天课表</h2>

        {/* Foods accordion */}
        <button
          type="button"
          onClick={() => setOpenSection((s) => (s === 'foods' ? 'none' : 'foods'))}
          className="flex w-full items-center justify-between rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs font-bold"
        >
          <span className="inline-flex items-center gap-2">
            <Utensils className="h-4 w-4 text-[var(--primary)]" />
            常用固定食物库（{state.foodLibrary.length}）
          </span>
          <span className="text-[var(--text-muted)]">{openSection === 'foods' ? '收起' : '管理'}</span>
        </button>
        {openSection === 'foods' && (
          <div className="space-y-1.5 px-1 pt-1">
            {state.foodLibrary.map((food) => (
              <div
                key={food.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{food.name}</div>
                  <div className="text-[10px] tabular-nums text-[var(--text-muted)]">
                    {food.unitMode === 'per100g' ? '每100g' : food.unitLabel} · {food.kcal}kcal / 蛋白{food.proteinG}g
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingFood(food)}
                    className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 text-[11px] font-semibold"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteFoodItem(food.id)}
                    aria-label="删除食物"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setEditingFood({
                  id: makeId('food'),
                  name: '',
                  unitMode: 'serving',
                  unitLabel: '份',
                  servingGrams: 100,
                  kcal: 150,
                  proteinG: 10,
                  category: 'other',
                })
              }
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border)] py-2 text-xs font-semibold text-[var(--primary)]"
            >
              <Plus className="h-3.5 w-3.5" /> 新增固定食物
            </button>
          </div>
        )}

        {/* Meal Presets accordion */}
        <button
          type="button"
          onClick={() => setOpenSection((s) => (s === 'presets' ? 'none' : 'presets'))}
          className="flex w-full items-center justify-between rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs font-bold"
        >
          <span className="inline-flex items-center gap-2">
            <Utensils className="h-4 w-4 text-[var(--accent)]" />
            食堂 / 外卖常用菜（{state.mealPresets.length}）
          </span>
          <span className="text-[var(--text-muted)]">{openSection === 'presets' ? '收起' : '管理'}</span>
        </button>
        {openSection === 'presets' && (
          <div className="space-y-1.5 px-1 pt-1">
            {state.mealPresets.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{preset.name}</div>
                  <div className="text-[10px] tabular-nums text-[var(--text-muted)]">
                    {preset.kcal}kcal / 蛋白{preset.proteinG}g
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingPreset(preset)}
                    className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 text-[11px] font-semibold"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMealPreset(preset.id)}
                    aria-label="删除常用菜"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setEditingPreset({ id: makeId('preset'), name: '', kcal: 600, proteinG: 25 })}
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border)] py-2 text-xs font-semibold text-[var(--primary)]"
            >
              <Plus className="h-3.5 w-3.5" /> 新增食堂/外卖常用菜
            </button>
          </div>
        )}

        {/* Workout Splits accordion */}
        <button
          type="button"
          onClick={() => setOpenSection((s) => (s === 'splits' ? 'none' : 'splits'))}
          className="flex w-full items-center justify-between rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs font-bold"
        >
          <span className="inline-flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-[var(--primary)]" />
            4天上下肢课表编辑
          </span>
          <span className="text-[var(--text-muted)]">{openSection === 'splits' ? '收起' : '管理'}</span>
        </button>
        {openSection === 'splits' && (
          <div className="space-y-3 px-1 pt-1">
            {state.workoutTemplates.map((tpl, tplIdx) => (
              <div key={tpl.id} className="rounded-2xl border border-[var(--border)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{tpl.name}</span>
                  <button
                    type="button"
                    onClick={() => handleAddExercise(tplIdx)}
                    className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--primary-soft)] px-2 py-1 text-[10px] font-bold text-[var(--primary)]"
                  >
                    <Plus className="h-3 w-3" /> 加动作
                  </button>
                </div>
                {tpl.exercises.map((ex, exIdx) => (
                  <div key={ex.id} className="grid grid-cols-[1fr_44px_44px_26px] items-center gap-1.5 text-xs">
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) => handleUpdateExerciseField(tplIdx, exIdx, { name: e.target.value })}
                      className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-xs outline-none"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      title="目标组数"
                      value={ex.targetSets}
                      onChange={(e) =>
                        handleUpdateExerciseField(tplIdx, exIdx, { targetSets: Number(e.target.value) || 3 })
                      }
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-1 text-center text-[11px] tabular-nums"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      title="次数上限"
                      value={ex.repRangeMax}
                      onChange={(e) =>
                        handleUpdateExerciseField(tplIdx, exIdx, { repRangeMax: Number(e.target.value) || 12 })
                      }
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-1 text-center text-[11px] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteExercise(tplIdx, exIdx)}
                      aria-label="删除动作"
                      className="flex h-6 w-6 items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <div className="text-[10px] text-[var(--text-muted)]">列含义：动作名 / 目标组数 / 次数上限</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Data Backup & Tools */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-extrabold">数据备份与管理</h2>
          </div>
          <span className="text-[10px] text-[var(--text-muted)]">
            上次备份：{state.settings.lastBackupAt ? state.settings.lastBackupAt.slice(0, 10) : '未备份'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              triggerBackupDownload(state);
              markBackupDone();
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--primary)] py-2.5 text-xs font-bold text-white active:scale-95"
          >
            <Download className="h-4 w-4" />
            导出 JSON 备份
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] py-2.5 text-xs font-bold text-[var(--text)] active:scale-95"
          >
            <Upload className="h-4 w-4" />
            导入恢复备份
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (
                Object.keys(state.dailyLogs).length === 0 ||
                window.confirm('填入示例数据会替换当前打卡与体重记录（保留设置与食物库），确定吗？')
              ) {
                loadDemo();
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] py-2 text-xs font-bold text-[var(--primary)] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            填入 7 天示例数据
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定清空所有打卡记录和体重记录吗？（保留目标、食物库与课表）')) {
                clearLogsAndWeights();
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--danger)]/25 bg-[var(--danger-soft)] py-2 text-xs font-bold text-[var(--danger)] active:scale-95"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空打卡数据
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (window.confirm('确定把课表、食物库与食堂档位恢复为默认预设吗？')) {
              restoreDefaults();
            }
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] py-2 text-xs font-semibold text-[var(--text-muted)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          恢复默认课表、食物库与食堂档位
        </button>

        <p className="rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
          提示：在手机浏览器中把本应用「添加到主屏幕」后可离线启动；iOS Safari 对未添加主屏幕的网页可能自动清理本地存储，建议每 7 天导出一次 JSON 备份。
        </p>
      </section>

      {/* Food Edit Sheet */}
      <ModalSheet
        open={Boolean(editingFood)}
        title={editingFood?.name ? `编辑食物 · ${editingFood.name}` : '新增固定食物'}
        onClose={() => setEditingFood(null)}
      >
        {editingFood && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingFood.name.trim()) return;
              upsertFoodItem(editingFood);
              setEditingFood(null);
              showToast('食物已保存');
            }}
            className="space-y-3"
          >
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">名称</label>
              <input
                type="text"
                required
                value={editingFood.name}
                onChange={(e) => setEditingFood({ ...editingFood, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">计价单位模式</label>
                <select
                  value={editingFood.unitMode}
                  onChange={(e) =>
                    setEditingFood({
                      ...editingFood,
                      unitMode: e.target.value as 'serving' | 'per100g',
                      unitLabel: e.target.value === 'per100g' ? '100g' : editingFood.unitLabel,
                      quickGrams: e.target.value === 'per100g' ? [30, 60] : undefined,
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs outline-none"
                >
                  <option value="serving">按份（如1盒/1袋/1勺）</option>
                  <option value="per100g">按每 100g 折算克数</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">单位标签</label>
                <input
                  type="text"
                  value={editingFood.unitLabel}
                  onChange={(e) => setEditingFood({ ...editingFood, unitLabel: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">热量 (kcal)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  value={editingFood.kcal}
                  onChange={(e) => setEditingFood({ ...editingFood, kcal: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">蛋白 (g)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  required
                  value={editingFood.proteinG}
                  onChange={(e) => setEditingFood({ ...editingFood, proteinG: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-bold tabular-nums outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">碳水 (g，选填)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={editingFood.carbsG ?? ''}
                  onChange={(e) =>
                    setEditingFood({
                      ...editingFood,
                      carbsG: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">脂肪 (g，选填)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={editingFood.fatG ?? ''}
                  onChange={(e) =>
                    setEditingFood({
                      ...editingFood,
                      fatG: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm tabular-nums outline-none"
                />
              </div>
            </div>
            <button type="submit" className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-white">
              保存食物
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Meal Preset Edit Sheet */}
      <ModalSheet
        open={Boolean(editingPreset)}
        title={editingPreset?.name ? `编辑常用菜 · ${editingPreset.name}` : '新增食堂/外卖常用菜'}
        onClose={() => setEditingPreset(null)}
      >
        {editingPreset && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingPreset.name.trim()) return;
              upsertMealPreset(editingPreset);
              setEditingPreset(null);
              showToast('常用菜已保存');
            }}
            className="space-y-3"
          >
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">菜品名称</label>
              <input
                type="text"
                required
                value={editingPreset.name}
                onChange={(e) => setEditingPreset({ ...editingPreset, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">热量 (kcal)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  value={editingPreset.kcal}
                  onChange={(e) => setEditingPreset({ ...editingPreset, kcal: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">蛋白 (g)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  required
                  value={editingPreset.proteinG}
                  onChange={(e) => setEditingPreset({ ...editingPreset, proteinG: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-bold tabular-nums outline-none"
                />
              </div>
            </div>
            <button type="submit" className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-bold text-white">
              保存常用菜
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
}
