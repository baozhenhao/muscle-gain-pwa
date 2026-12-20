export type DayType = 'training' | 'rest';

export type ThemeMode = 'light' | 'dark' | 'system';

export type TabId = 'today' | 'workout' | 'diet' | 'weight' | 'settings';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type SplitId = 'upper_a' | 'lower_a' | 'upper_b' | 'lower_b';

export interface UserProfile {
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
}

export interface MacroWaterTarget {
  kcal: number;
  proteinG: number;
  waterMl: number;
}

export interface DailyTargets {
  training: MacroWaterTarget;
  rest: MacroWaterTarget;
}

export interface AppSettings {
  theme: ThemeMode;
  restTimerEnabled: boolean;
  defaultRestSec: number;
  countLiquidFoodsAsWater: boolean;
  lastBackupAt: string | null;
  dismissedBackupReminderAt: string | null;
}

export interface ExerciseAlternative {
  id: string;
  name: string;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  defaultRestSec: number;
  incrementKg: number;
  isCalfSlot?: boolean;
  alternatives?: ExerciseAlternative[];
  notes?: string;
}

export interface WorkoutTemplate {
  id: SplitId;
  shortName: string;
  name: string;
  focus: string;
  exercises: ExerciseTemplate[];
}

export interface AbExerciseTemplate {
  id: string;
  name: string;
  mode: 'reps' | 'seconds';
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
}

export interface SetLog {
  id: string;
  weightKg: number | null;
  reps: number | null;
  completed: boolean;
}

export interface ExerciseLog {
  exerciseId: string;
  name: string;
  isCalfSlot?: boolean;
  selectedAlternativeId?: string;
  customName?: string;
  sets: SetLog[];
}

export interface AbSetLog {
  id: string;
  value: number | null; // reps or seconds
  completed: boolean;
}

export interface AbExerciseLog {
  exerciseId: string;
  name: string;
  mode: 'reps' | 'seconds';
  sets: AbSetLog[];
}

export interface WorkoutSession {
  id: string;
  templateId: SplitId;
  templateName: string;
  status: 'in_progress' | 'completed';
  startedAt: string;
  completedAt?: string;
  advancedCycle?: boolean;
  exercises: ExerciseLog[];
  abFinisher?: {
    enabled: boolean;
    completed: boolean;
    items: AbExerciseLog[];
  };
}

export interface FoodItem {
  id: string;
  name: string;
  unitMode: 'serving' | 'per100g';
  unitLabel: string;
  servingGrams: number;
  defaultGrams?: number;
  quickGrams?: number[];
  kcal: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
  isLiquid?: boolean;
  liquidMl?: number;
  category: 'protein' | 'carb' | 'dairy' | 'fruit' | 'fat' | 'other';
  note?: string;
}

export interface MealPreset {
  id: string;
  name: string;
  kcal: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
  tag?: string;
}

export interface DietEntry {
  id: string;
  mealSlot: MealSlot;
  source: 'food' | 'preset' | 'custom';
  refId?: string;
  name: string;
  amountLabel: string;
  quantity: number;
  unitMode?: 'serving' | 'grams';
  unitKcal?: number;
  unitProteinG?: number;
  unitCarbsG?: number;
  unitFatG?: number;
  unitLiquidMl?: number;
  kcal: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
  liquidMl?: number;
  timestamp: string;
}

export interface WaterEntry {
  id: string;
  ml: number;
  timestamp: string;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD local timezone
  dayType: DayType;
  workoutSession?: WorkoutSession;
  dietEntries: DietEntry[];
  waterEntries: WaterEntry[];
  notes?: string;
}

export interface WeightRecord {
  date: string; // YYYY-MM-DD local timezone
  weightKg: number;
  note?: string;
}

export interface CycleState {
  nextTemplateIndex: number; // 0..3
}

export interface AppState {
  schemaVersion: 1;
  profile: UserProfile;
  targets: DailyTargets;
  settings: AppSettings;
  workoutTemplates: WorkoutTemplate[];
  abFinisherTemplate: AbExerciseTemplate[];
  cycleState: CycleState;
  foodLibrary: FoodItem[];
  mealPresets: MealPreset[];
  dailyLogs: Record<string, DailyLog>;
  weightRecords: Record<string, WeightRecord>;
  isDemoLoaded?: boolean;
}
