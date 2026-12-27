import {
  AppData,
  BodyMeasurement,
  CardioSession,
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  FoodItem,
  Goal,
  MealPlanTemplate,
  UserProfile,
  WeeklyDayState,
  WorkoutRoutine,
  DayExerciseLog,
  SetLog,
} from '../types';
import { DEFAULT_EXERCISES, DEFAULT_ROUTINES, DAYS_INFO } from '../data/exercises';
import {
  DEFAULT_FOODS,
  DEFAULT_MEAL_PLANS,
  DEFAULT_RECIPES,
  buildMealsFromPlan,
  createInitialWeeklyAdherence,
  enrichBuiltInFoodTags,
  enrichBuiltInRecipeTags,
} from '../data/nutrition';

export const CURRENT_SCHEMA_VERSION = 3;
const STORAGE_KEY = 'forjatreino_data_v1';
const IDB_NAME = 'forjatreino_offline_db';
const IDB_STORE = 'state';
const IDB_KEY = 'app_data_v1';

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDayKey(): DayOfWeek {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon...
  const map: Record<number, DayOfWeek> = {
    0: 'dom',
    1: 'seg',
    2: 'ter',
    3: 'qua',
    4: 'qui',
    5: 'sex',
    6: 'sab',
  };
  return map[jsDay];
}

export function getCurrentWeekStartStr(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const d = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildEmptyLogsForRoutine(routine: WorkoutRoutine | null): DayExerciseLog[] {
  if (!routine) return [];
  return routine.exercises.map((re) => {
    const defaultReps = re.reps.includes('-')
      ? re.reps.split('-')[0].trim()
      : re.reps.replace(/[^\d]/g, '') || '10';
    const sets: SetLog[] = Array.from({ length: re.sets }, (_, i) => ({
      id: `${re.id}-set-${i + 1}`,
      weightKg: '',
      reps: defaultReps,
      completed: false,
    }));
    return {
      routineExerciseId: re.id,
      exerciseId: re.exerciseId,
      sets,
    };
  });
}

export function createInitialWeekSchedule(routines: WorkoutRoutine[]): Record<DayOfWeek, WeeklyDayState> {
  const rA = routines[0]?.id ?? null;
  const rB = routines[1]?.id ?? null;
  const rC = routines[2]?.id ?? null;
  const assignment: Record<DayOfWeek, string | null> = {
    seg: rA,
    ter: rB,
    qua: rC,
    qui: null,
    sex: rA,
    sab: rB,
    dom: null,
  };

  const result = {} as Record<DayOfWeek, WeeklyDayState>;
  for (const d of DAYS_INFO) {
    const rid = assignment[d.key];
    const routine = routines.find((r) => r.id === rid) ?? null;
    result[d.key] = {
      day: d.key,
      routineId: rid,
      completed: false,
      exerciseLogs: buildEmptyLogsForRoutine(routine),
      extraExercises: [],
    };
  }
  return result;
}

export function createDefaultNutritionData() {
  const starterPlan = DEFAULT_MEAL_PLANS[2]; // Recomposição Corporal
  return {
    foods: enrichBuiltInFoodTags(DEFAULT_FOODS.map((f) => ({ ...f, tags: [...f.tags] }))),
    mealPlans: DEFAULT_MEAL_PLANS.map((p) => ({
      ...p,
      tags: [...p.tags],
      meals: JSON.parse(JSON.stringify(p.meals)),
    })),
    recipes: enrichBuiltInRecipeTags(DEFAULT_RECIPES.map((r) => ({ ...r, tags: [...r.tags] }))),
    dailyMeals: buildMealsFromPlan(starterPlan),
    activePlanId: starterPlan.id,
    weeklyAdherence: createInitialWeeklyAdherence(),
    shoppingList: [],
    shoppingDaysMultiplier: 7,
    lastUpdatedDate: getTodayDateStr(),
  };
}

export function createDefaultAppData(): AppData {
  const routines = DEFAULT_ROUTINES.map((r) => ({
    ...r,
    exercises: r.exercises.map((e) => ({ ...e })),
  }));
  return {
    version: CURRENT_SCHEMA_VERSION,
    profile: {
      name: '',
      weightKg: 78,
      heightCm: 175,
      objective: 'hipertrofia',
      level: 'intermediario',
      defaultRestSeconds: 90,
      soundEnabled: true,
      vibrateEnabled: true,
      age: 28,
      sex: 'masculino',
      activityLevel: 'moderado',
      nutritionObjective: 'recomposicao',
      daysPerWeek: 4,
      workoutMinutes: 60,
      dietaryRestrictions: [],
    },
    exercises: DEFAULT_EXERCISES.map((e) => ({ ...e })),
    routines,
    weekSchedule: createInitialWeekSchedule(routines),
    currentWeekStart: getCurrentWeekStartStr(),
    cardioLogs: [],
    measurements: [],
    goals: [
      {
        id: 'goal-freq-default',
        title: 'Treinar 4x por semana',
        category: 'weekly-workouts',
        direction: 'increase',
        startValue: 0,
        currentValue: 0,
        targetValue: 4,
        unit: 'treinos/sem',
        createdAt: getTodayDateStr(),
      },
      {
        id: 'goal-cardio-default',
        title: 'Queimar 1200 kcal no cardio semanal',
        category: 'weekly-cardio-kcal',
        direction: 'increase',
        startValue: 0,
        currentValue: 0,
        targetValue: 1200,
        unit: 'kcal/sem',
        createdAt: getTodayDateStr(),
      },
    ],
    workoutHistoryCount: 0,
    nutrition: createDefaultNutritionData(),
    exerciseHistory: {},
    recoverySnapshots: [],
    profileSync: {},
  };
}

// IndexedDB mirror helper (non-blocking, extra resilience offline)
function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveToIDB(data: AppData): Promise<void> {
  try {
    const db = await openIDB();
    if (!db) return;
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(data, IDB_KEY);
    db.close();
  } catch {
    // Fail silently if IDB is unavailable
  }
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const defaults = createDefaultAppData();
    const defaultNut = defaults.nutrition!;
    const pNut = parsed.nutrition;
    const migratedHistory =
      parsed.exerciseHistory && typeof parsed.exerciseHistory === 'object'
        ? parsed.exerciseHistory
        : deriveExerciseHistoryFromSchedule(parsed.weekSchedule);
    return {
      ...defaults,
      ...parsed,
      version: CURRENT_SCHEMA_VERSION,
      profile: {
        ...defaults.profile,
        ...(parsed.profile ?? {}),
        dietaryRestrictions: Array.isArray(parsed.profile?.dietaryRestrictions)
          ? parsed.profile!.dietaryRestrictions
          : [],
      },
      exercises:
        Array.isArray(parsed.exercises) && parsed.exercises.length > 0
          ? parsed.exercises
          : defaults.exercises,
      routines: Array.isArray(parsed.routines) ? parsed.routines : defaults.routines,
      weekSchedule: parsed.weekSchedule ?? defaults.weekSchedule,
      cardioLogs: Array.isArray(parsed.cardioLogs) ? parsed.cardioLogs : [],
      measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      exerciseHistory: migratedHistory,
      recoverySnapshots: Array.isArray(parsed.recoverySnapshots)
        ? parsed.recoverySnapshots.slice(0, 6)
        : [],
      profileSync:
        parsed.profileSync && typeof parsed.profileSync === 'object'
          ? parsed.profileSync
          : {},
      nutrition: pNut
        ? {
            ...defaultNut,
            ...pNut,
            foods:
              Array.isArray(pNut.foods) && pNut.foods.length > 0
                ? enrichBuiltInFoodTags(pNut.foods)
                : defaultNut.foods,
            mealPlans:
              Array.isArray(pNut.mealPlans) && pNut.mealPlans.length > 0
                ? pNut.mealPlans
                : defaultNut.mealPlans,
            recipes:
              Array.isArray(pNut.recipes) && pNut.recipes.length > 0
                ? enrichBuiltInRecipeTags(pNut.recipes)
                : defaultNut.recipes,
            dailyMeals:
              Array.isArray(pNut.dailyMeals) && pNut.dailyMeals.length > 0
                ? pNut.dailyMeals
                : defaultNut.dailyMeals,
            weeklyAdherence: pNut.weeklyAdherence ?? defaultNut.weeklyAdherence,
            shoppingList: Array.isArray(pNut.shoppingList) ? pNut.shoppingList : [],
          }
        : defaultNut,
    };
  } catch {
    return createDefaultAppData();
  }
}

export function deriveExerciseHistoryFromSchedule(
  schedule?: Record<DayOfWeek, WeeklyDayState>
): Record<string, ExerciseHistoryEntry> {
  const history: Record<string, ExerciseHistoryEntry> = {};
  if (!schedule || typeof schedule !== 'object') return history;
  const today = getTodayDateStr();
  for (const ds of Object.values(schedule)) {
    if (!ds || !Array.isArray(ds.exerciseLogs)) continue;
    const date = ds.completedAt ? ds.completedAt.slice(0, 10) : today;
    for (const log of ds.exerciseLogs) {
      if (!log || !log.exerciseId || !Array.isArray(log.sets)) continue;
      let maxW = 0;
      let maxReps = 0;
      let max1RM = 0;
      let totalVol = 0;
      let lastW = 0;
      let lastR = '';
      for (const s of log.sets) {
        if (!s.completed) continue;
        const w = parseFloat(String(s.weightKg ?? '').replace(',', '.')) || 0;
        const r = parseInt(String(s.reps ?? ''), 10) || 0;
        if (w <= 0 && r <= 0) continue;
        const e1rm = calculateEpley1RM(w, r);
        totalVol += w * r;
        if (e1rm > max1RM) {
          max1RM = e1rm;
          maxW = w;
          maxReps = r;
        } else if (w > maxW) {
          maxW = w;
          maxReps = r;
        }
        lastW = w;
        lastR = String(r || s.reps || '');
      }
      if (totalVol > 0 || maxW > 0) {
        const prev = history[log.exerciseId];
        if (!prev || max1RM >= prev.best1RM || date >= prev.date) {
          history[log.exerciseId] = {
            exerciseId: log.exerciseId,
            date,
            bestWeightKg: Math.max(prev?.bestWeightKg ?? 0, maxW),
            bestReps: max1RM >= (prev?.best1RM ?? 0) ? maxReps : prev?.bestReps ?? maxReps,
            best1RM: Math.max(prev?.best1RM ?? 0, max1RM),
            lastWeightKg: lastW || prev?.lastWeightKg || 0,
            lastReps: lastR || prev?.lastReps || '',
            totalVolume: Math.max(prev?.totalVolume ?? 0, totalVol),
          };
        }
      }
    }
  }
  return history;
}

export function computeWorkoutProfileFingerprint(profile: UserProfile): string {
  const nObj = profile.nutritionObjective ?? 'recomposicao';
  const obj = profile.objective ?? 'hipertrofia';
  return [
    Math.round((profile.weightKg || 78) * 10),
    Math.round(profile.heightCm || 175),
    profile.age ?? 28,
    profile.sex ?? 'masculino',
    profile.level ?? 'intermediario',
    profile.daysPerWeek ?? 4,
    profile.workoutMinutes ?? 60,
    obj,
    nObj,
  ].join('|');
}

export function computeNutritionProfileFingerprint(profile: UserProfile): string {
  const restrictions = [...(profile.dietaryRestrictions ?? [])].sort().join(',');
  return [
    Math.round((profile.weightKg || 78) * 10),
    Math.round(profile.heightCm || 175),
    profile.age ?? 28,
    profile.sex ?? 'masculino',
    profile.activityLevel ?? 'moderado',
    profile.nutritionObjective ?? 'recomposicao',
    profile.customMacroTargets?.enabled
      ? `custom:${profile.customMacroTargets.kcal}:${profile.customMacroTargets.protein}`
      : 'auto',
    restrictions,
  ].join('|');
}

export interface BackupImportReport {
  sourceVersion: number;
  migrated: boolean;
  mergedItems: string[];
  skippedItems: string[];
  invalidItems: string[];
  warnings: string[];
}

export interface BackupValidationResult {
  ok: boolean;
  error?: string;
  data?: AppData;
  report: BackupImportReport;
}

function mergeById<T extends { id?: string }>(
  existing: T[],
  incoming: unknown[],
  isValid: (item: unknown) => item is T,
  label: string,
  report: BackupImportReport
): T[] {
  const seen = new Set(existing.map((i) => i.id).filter(Boolean));
  const added: T[] = [];
  let skipped = 0;
  let invalid = 0;
  for (const raw of incoming) {
    if (!isValid(raw)) {
      invalid += 1;
      continue;
    }
    const id = raw.id;
    if (id && seen.has(id)) {
      skipped += 1;
      continue;
    }
    if (id) seen.add(id);
    added.push(raw);
  }
  if (added.length > 0) report.mergedItems.push(`${added.length} ${label}`);
  if (skipped > 0) report.skippedItems.push(`${skipped} ${label} já existente(s)`);
  if (invalid > 0) report.invalidItems.push(`${invalid} ${label} inválido(s)`);
  return added.length > 0 ? [...existing, ...added] : existing;
}

export function validateAndNormalizeBackup(
  raw: unknown,
  current: AppData
): BackupValidationResult {
  const emptyReport: BackupImportReport = {
    sourceVersion: 0,
    migrated: false,
    mergedItems: [],
    skippedItems: [],
    invalidItems: [],
    warnings: [],
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      error: 'O arquivo não contém um objeto JSON válido do ForjaTreino.',
      report: emptyReport,
    };
  }

  const parsed = raw as Partial<AppData> & Record<string, unknown>;
  const hasTraining =
    Array.isArray(parsed.exercises) ||
    Array.isArray(parsed.routines) ||
    Array.isArray(parsed.cardioLogs) ||
    Array.isArray(parsed.measurements) ||
    Array.isArray(parsed.goals);
  const hasNutrition = !!parsed.nutrition && typeof parsed.nutrition === 'object';

  if (!hasTraining && !hasNutrition && !parsed.profile) {
    return {
      ok: false,
      error:
        'Schema não reconhecido: envie um backup unificado ou de treinos/nutrição do ForjaTreino.',
      report: emptyReport,
    };
  }

  const rawVersion = typeof parsed.version === 'number' && parsed.version > 0 ? parsed.version : 1;
  const report: BackupImportReport = {
    sourceVersion: rawVersion,
    migrated: rawVersion < CURRENT_SCHEMA_VERSION,
    mergedItems: [],
    skippedItems: [],
    invalidItems: [],
    warnings: [],
  };

  if (rawVersion > CURRENT_SCHEMA_VERSION) {
    report.warnings.push(
      `Backup criado em versão mais recente (v${rawVersion}). Campos desconhecidos foram preservados com segurança.`
    );
  } else if (rawVersion < CURRENT_SCHEMA_VERSION) {
    report.warnings.push(
      `Backup antigo (v${rawVersion}) migrado automaticamente para v${CURRENT_SCHEMA_VERSION}.`
    );
  }

  const defaults = createDefaultAppData();
  const nextProfile: UserProfile = {
    ...defaults.profile,
    ...current.profile,
    ...(parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : {}),
  };
  if (parsed.profile && typeof parsed.profile === 'object') {
    report.mergedItems.push('perfil do usuário');
  }

  const exercises = Array.isArray(parsed.exercises)
    ? mergeById<Exercise>(
        current.exercises,
        parsed.exercises,
        (x): x is Exercise =>
          !!x &&
          typeof x === 'object' &&
          typeof (x as Exercise).id === 'string' &&
          typeof (x as Exercise).name === 'string' &&
          (x as Exercise).name.trim().length > 0,
        'exercício(s)',
        report
      )
    : current.exercises;

  const routines = Array.isArray(parsed.routines)
    ? mergeById<WorkoutRoutine>(
        current.routines,
        parsed.routines,
        (x): x is WorkoutRoutine =>
          !!x &&
          typeof x === 'object' &&
          typeof (x as WorkoutRoutine).id === 'string' &&
          typeof (x as WorkoutRoutine).name === 'string' &&
          Array.isArray((x as WorkoutRoutine).exercises),
        'ficha(s)',
        report
      )
    : current.routines;

  const cardioLogs = Array.isArray(parsed.cardioLogs)
    ? mergeById<CardioSession>(
        current.cardioLogs,
        parsed.cardioLogs,
        (x): x is CardioSession =>
          !!x &&
          typeof x === 'object' &&
          typeof (x as CardioSession).id === 'string' &&
          typeof (x as CardioSession).date === 'string',
        'sessão(ões) de cardio',
        report
      )
    : current.cardioLogs;

  const measurements = Array.isArray(parsed.measurements)
    ? mergeById<BodyMeasurement>(
        current.measurements,
        parsed.measurements,
        (x): x is BodyMeasurement =>
          !!x &&
          typeof x === 'object' &&
          typeof (x as BodyMeasurement).id === 'string' &&
          typeof (x as BodyMeasurement).weightKg === 'number',
        'medida(s)',
        report
      )
    : current.measurements;

  const goals = Array.isArray(parsed.goals)
    ? mergeById<Goal>(
        current.goals,
        parsed.goals,
        (x): x is Goal =>
          !!x &&
          typeof x === 'object' &&
          typeof (x as Goal).id === 'string' &&
          typeof (x as Goal).title === 'string',
        'meta(s)',
        report
      )
    : current.goals;

  const baseNut = current.nutrition ?? createDefaultNutritionData();
  let nextNutrition = baseNut;
  if (hasNutrition) {
    const pNut = parsed.nutrition as Partial<NonNullable<AppData['nutrition']>>;
    const foods = Array.isArray(pNut.foods)
      ? mergeById<FoodItem>(
          baseNut.foods,
          pNut.foods,
          (x): x is FoodItem =>
            !!x &&
            typeof x === 'object' &&
            typeof (x as FoodItem).id === 'string' &&
            typeof (x as FoodItem).name === 'string' &&
            typeof (x as FoodItem).kcal === 'number',
          'alimento(s)',
          report
        )
      : baseNut.foods;
    const mealPlans = Array.isArray(pNut.mealPlans)
      ? mergeById<MealPlanTemplate>(
          baseNut.mealPlans,
          pNut.mealPlans,
          (x): x is MealPlanTemplate =>
            !!x &&
            typeof x === 'object' &&
            typeof (x as MealPlanTemplate).id === 'string' &&
            typeof (x as MealPlanTemplate).name === 'string' &&
            !!(x as MealPlanTemplate).meals,
          'modelo(s) de cardápio',
          report
        )
      : baseNut.mealPlans;

    nextNutrition = {
      ...baseNut,
      foods,
      mealPlans,
      dailyMeals:
        Array.isArray(pNut.dailyMeals) && pNut.dailyMeals.length > 0
          ? pNut.dailyMeals
          : baseNut.dailyMeals,
      activePlanId: pNut.activePlanId !== undefined ? pNut.activePlanId : baseNut.activePlanId,
      weeklyAdherence: pNut.weeklyAdherence ?? baseNut.weeklyAdherence,
      shoppingList:
        Array.isArray(pNut.shoppingList) && pNut.shoppingList.length > 0
          ? pNut.shoppingList
          : baseNut.shoppingList,
      shoppingDaysMultiplier:
        typeof pNut.shoppingDaysMultiplier === 'number'
          ? pNut.shoppingDaysMultiplier
          : baseNut.shoppingDaysMultiplier,
    };
    if (Array.isArray(pNut.dailyMeals) && pNut.dailyMeals.length > 0) {
      report.mergedItems.push('rotina diária de refeições');
    }
    if (Array.isArray(pNut.shoppingList) && pNut.shoppingList.length > 0) {
      report.mergedItems.push(`${pNut.shoppingList.length} item(ns) na lista de compras`);
    }
  } else {
    report.warnings.push('Backup sem módulo nutricional — seus dados de nutrição atuais foram preservados.');
  }

  const weekSchedule =
    parsed.weekSchedule && typeof parsed.weekSchedule === 'object'
      ? parsed.weekSchedule
      : current.weekSchedule;

  const incomingHistory =
    parsed.exerciseHistory && typeof parsed.exerciseHistory === 'object'
      ? parsed.exerciseHistory
      : deriveExerciseHistoryFromSchedule(parsed.weekSchedule);

  const mergedHistory: Record<string, ExerciseHistoryEntry> = {
    ...(current.exerciseHistory ?? {}),
  };
  for (const [exId, entry] of Object.entries(incomingHistory)) {
    const prev = mergedHistory[exId];
    if (!prev || entry.best1RM >= prev.best1RM || entry.date >= prev.date) {
      mergedHistory[exId] = entry;
    }
  }

  return {
    ok: true,
    data: {
      ...defaults,
      ...current,
      version: CURRENT_SCHEMA_VERSION,
      profile: nextProfile,
      exercises,
      routines,
      weekSchedule,
      cardioLogs,
      measurements,
      goals,
      workoutHistoryCount: Math.max(
        current.workoutHistoryCount,
        typeof parsed.workoutHistoryCount === 'number' ? parsed.workoutHistoryCount : 0
      ),
      nutrition: nextNutrition,
      exerciseHistory: mergedHistory,
      recoverySnapshots: Array.isArray(parsed.recoverySnapshots)
        ? [...parsed.recoverySnapshots, ...(current.recoverySnapshots ?? [])].slice(0, 6)
        : current.recoverySnapshots ?? [],
      profileSync: parsed.profileSync ?? current.profileSync ?? {},
    },
    report,
  };
}

export function getLocalStorageUsage(): {
  usedBytes: number;
  quotaBytes: number;
  pct: number;
  idbAvailable: boolean;
  label: string;
} {
  let usedBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) ?? '';
      usedBytes += (k.length + v.length) * 2; // UTF-16 bytes approx
    }
  } catch {
    usedBytes = 0;
  }
  const quotaBytes = 5 * 1024 * 1024; // ~5 MB safe browser estimate for localStorage
  const pct = Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10);
  const label =
    usedBytes >= 1024 * 1024
      ? `${(usedBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(usedBytes / 1024).toFixed(1)} KB`;
  return {
    usedBytes,
    quotaBytes,
    pct,
    idbAvailable: typeof indexedDB !== 'undefined',
    label,
  };
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Quota exceeded or disabled storage — mirror still attempts IDB
  }
  void saveToIDB(data);
}

export function clearAllData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  void openIDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      db.close();
    } catch {
      // ignore
    }
  });
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// Sound beep via Web Audio API (100% offline, no MP3 asset needed)
export function playTimerBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.38);
    setTimeout(() => {
      void ctx.close();
    }, 500);
  } catch {
    // Audio blocked or unsupported
  }
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function formatFullDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function calculateEpley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}
