export type MuscleGroup =
  | 'Peito'
  | 'Costas'
  | 'Ombros'
  | 'Bíceps'
  | 'Tríceps'
  | 'Quadríceps'
  | 'Posteriores'
  | 'Glúteos'
  | 'Abdômen';

export type AnimationType =
  | 'press-horizontal'
  | 'press-vertical'
  | 'fly'
  | 'pull-vertical'
  | 'row'
  | 'lateral-raise'
  | 'curl'
  | 'tricep-ext'
  | 'squat'
  | 'hinge'
  | 'leg-curl'
  | 'leg-ext'
  | 'hip-thrust'
  | 'plank'
  | 'crunch';

export type TrainingObjective = 'hipertrofia' | 'definicao' | 'forca';
export type ExperienceLevel = 'iniciante' | 'intermediario' | 'avancado';
export type DayOfWeek = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  difficulty: 'Iniciante' | 'Intermediário' | 'Avançado';
  animation: AnimationType;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  postureTips: string[];
  isCustom?: boolean;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  sets: number;
  reps: string;
  restSeconds: number;
  notes?: string;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  subtitle: string;
  focus: string;
  exercises: RoutineExercise[];
}

export interface SetLog {
  id: string;
  weightKg: string;
  reps: string;
  completed: boolean;
}

export interface DayExerciseLog {
  routineExerciseId: string;
  exerciseId: string;
  sets: SetLog[];
}

export interface WeeklyDayState {
  day: DayOfWeek;
  routineId: string | null; // null = descanso
  completed: boolean;
  completedAt?: string;
  exerciseLogs: DayExerciseLog[];
  extraExercises: RoutineExercise[];
}

export type CardioType =
  | 'esteira-caminhada'
  | 'esteira-corrida'
  | 'bicicleta'
  | 'eliptico'
  | 'escada'
  | 'hiit'
  | 'corda';

export type CardioIntensity = 'leve' | 'moderada' | 'intensa';

export interface CardioSession {
  id: string;
  date: string; // YYYY-MM-DD
  type: CardioType;
  intensity: CardioIntensity;
  durationMin: number;
  weightKg: number;
  met: number;
  calories: number;
  distanceKm?: number;
  notes?: string;
}

export interface BodyMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  heightCm?: number;
  bodyFatPct?: number;
  waistCm?: number;
  abdomenCm?: number;
  chestCm?: number;
  rightArmCm?: number;
  leftArmCm?: number;
  thighCm?: number;
  calfCm?: number;
  notes?: string;
}

export type GoalCategory =
  | 'weight'
  | 'waist'
  | 'weekly-workouts'
  | 'weekly-cardio-kcal'
  | 'custom';

export interface Goal {
  id: string;
  title: string;
  category: GoalCategory;
  direction: 'increase' | 'decrease';
  startValue: number;
  currentValue: number;
  targetValue: number;
  unit: string;
  deadline?: string;
  createdAt: string;
}

export type BiologicalSex = 'masculino' | 'feminino';
export type ActivityLevel = 'sedentario' | 'leve' | 'moderado' | 'ativo' | 'muito-ativo';
export type NutritionObjective = 'recomposicao' | 'cutting' | 'bulking' | 'manutencao';

export type FoodCategory =
  | 'Proteínas'
  | 'Carboidratos'
  | 'Gorduras Boas'
  | 'Frutas'
  | 'Verduras'
  | 'Laticínios'
  | 'Bebidas';

export type MarketCategory =
  | 'Hortifrúti'
  | 'Proteínas e Carnes'
  | 'Laticínios/Alternativos'
  | 'Grãos e Mercearia'
  | 'Temperos/Outros';

export type RestrictionTag =
  | 'zero-acucar'
  | 'sem-acucar-refinado'
  | 'baixo-sodio'
  | 'rico-fibras'
  | 'baixo-carbo'
  | 'light'
  | 'sem-gluten'
  | 'sem-lactose'
  | 'vegetariano'
  | 'vegano'
  | 'alto-proteico';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  marketCategory: MarketCategory;
  portionLabel: string; // e.g. "100 g", "2 unidades (100 g)", "200 ml"
  portionGrams: number;
  unit: 'g' | 'ml' | 'un';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  tags: RestrictionTag[];
  isCustom?: boolean;
}

export type MealSlotId =
  | 'cafe'
  | 'almoco'
  | 'lanche'
  | 'pre-pos'
  | 'jantar'
  | 'ceia';

export interface MealFoodEntry {
  id: string;
  foodId: string;
  quantity: number; // multiplier of standard portion (e.g. 1 = 1 portion, 1.5 = 1.5 portions)
}

export interface MealSlot {
  id: MealSlotId;
  name: string;
  suggestedTime: string;
  completed: boolean;
  items: MealFoodEntry[];
}

export interface MealPlanTemplate {
  id: string;
  name: string;
  subtitle: string;
  objective: NutritionObjective;
  description: string;
  tags: RestrictionTag[];
  meals: Record<MealSlotId, { foodId: string; quantity: number }[]>;
  isCustom?: boolean;
}

export interface RecipeIngredient {
  foodId?: string;
  name: string;
  quantityLabel: string;
  marketCategory: MarketCategory;
  grams?: number;
}

export interface QuickRecipe {
  id: string;
  name: string;
  prepMinutes: number;
  servings: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  tags: RestrictionTag[];
  ingredients: RecipeIngredient[];
  steps: string[];
  /** Optional food entry mapping when adding recipe straight to a meal slot */
  mealFoodId?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantityLabel: string;
  marketCategory: MarketCategory;
  checked: boolean;
  source?: 'plano' | 'receita' | 'manual';
}

export interface CustomMacroTargets {
  enabled: boolean;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface NutritionData {
  foods: FoodItem[];
  mealPlans: MealPlanTemplate[];
  recipes: QuickRecipe[];
  dailyMeals: MealSlot[];
  activePlanId: string | null;
  weeklyAdherence: Record<DayOfWeek, boolean>;
  shoppingList: ShoppingItem[];
  shoppingDaysMultiplier: number;
  lastUpdatedDate: string;
}

export interface UserProfile {
  name: string;
  weightKg: number;
  heightCm: number;
  objective: TrainingObjective;
  level: ExperienceLevel;
  defaultRestSeconds: number;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  // Nutrition & personalization profile extensions (optional for backward compatibility)
  age?: number;
  sex?: BiologicalSex;
  activityLevel?: ActivityLevel;
  nutritionObjective?: NutritionObjective;
  customMacroTargets?: CustomMacroTargets;
  daysPerWeek?: number;
  workoutMinutes?: number;
  dietaryRestrictions?: RestrictionTag[];
}

export interface ExerciseHistoryEntry {
  exerciseId: string;
  date: string; // YYYY-MM-DD
  bestWeightKg: number;
  bestReps: number;
  best1RM: number;
  lastWeightKg: number;
  lastReps: string;
  totalVolume: number;
}

export interface RecoverySnapshot {
  id: string;
  kind: 'workout' | 'nutrition';
  label: string;
  createdAt: string; // ISO
  routines?: WorkoutRoutine[];
  weekSchedule?: Record<DayOfWeek, WeeklyDayState>;
  activePlanId?: string | null;
  dailyMeals?: MealSlot[];
}

export interface ProfileSyncState {
  workoutFingerprint?: string;
  nutritionFingerprint?: string;
  lastWorkoutAppliedAt?: string;
  lastNutritionAppliedAt?: string;
}

export interface AppData {
  version: number;
  profile: UserProfile;
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  weekSchedule: Record<DayOfWeek, WeeklyDayState>;
  currentWeekStart: string; // YYYY-MM-DD of Monday
  cardioLogs: CardioSession[];
  measurements: BodyMeasurement[];
  goals: Goal[];
  workoutHistoryCount: number;
  nutrition?: NutritionData;
  // v3 extensions (optional for full backward compatibility with v1/v2 backups)
  exerciseHistory?: Record<string, ExerciseHistoryEntry>;
  recoverySnapshots?: RecoverySnapshot[];
  profileSync?: ProfileSyncState;
}
