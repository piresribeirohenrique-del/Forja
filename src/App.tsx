import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Dumbbell,
  BookOpen,
  Flame,
  TrendingUp,
  Target,
  HardDrive,
  WifiOff,
  Download,
  Utensils,
  Salad,
  ClipboardList,
  ChefHat,
  ShoppingCart,
  User,
  Undo2,
} from 'lucide-react';
import {
  AppData,
  BodyMeasurement,
  CardioSession,
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  ExperienceLevel,
  FoodItem,
  Goal,
  MealPlanTemplate,
  MealSlotId,
  QuickRecipe,
  RecoverySnapshot,
  RoutineExercise,
  ShoppingItem,
  TrainingObjective,
  UserProfile,
  WorkoutRoutine,
} from './types';
import {
  buildEmptyLogsForRoutine,
  calculateEpley1RM,
  clearAllData,
  computeNutritionProfileFingerprint,
  computeWorkoutProfileFingerprint,
  createDefaultAppData,
  createDefaultNutritionData,
  createInitialWeekSchedule,
  generateId,
  getCurrentWeekStartStr,
  getTodayDateStr,
  getTodayDayKey,
  loadAppData,
  playTimerBeep,
  saveAppData,
} from './services/storage';
import { buildMealsFromPlan, createInitialWeeklyAdherence } from './data/nutrition';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { WorkoutView } from './components/WorkoutView';
import { LibraryView } from './components/LibraryView';
import { CardioView } from './components/CardioView';
import { ProgressView } from './components/ProgressView';
import { GoalsView } from './components/GoalsView';
import { NutritionDiaryView } from './components/NutritionDiaryView';
import { NutritionFoodsView } from './components/NutritionFoodsView';
import { NutritionPlansView } from './components/NutritionPlansView';
import { NutritionRecipesView } from './components/NutritionRecipesView';
import { NutritionShoppingView } from './components/NutritionShoppingView';
import { RestTimer } from './components/RestTimer';
import { ExerciseDetailModal } from './components/ExerciseDetailModal';
import { SettingsModal } from './components/SettingsModal';
import { ProfileView } from './components/ProfileView';
import { RecommendedMealResult, RecommendedWorkoutPlan } from './services/recommendations';

type AppModule = 'training' | 'nutrition' | 'profile';
type TrainingTabId = 'workout' | 'library' | 'cardio' | 'progress' | 'goals';
type NutritionTabId = 'diary' | 'foods' | 'plans' | 'recipes' | 'shopping';

const TRAINING_TABS: { id: TrainingTabId; label: string; icon: typeof Dumbbell }[] = [
  { id: 'workout', label: 'Treino', icon: Dumbbell },
  { id: 'library', label: 'Biblioteca', icon: BookOpen },
  { id: 'cardio', label: 'Cardio', icon: Flame },
  { id: 'progress', label: 'Evolução', icon: TrendingUp },
  { id: 'goals', label: 'Metas', icon: Target },
];

const NUTRITION_TABS: { id: NutritionTabId; label: string; icon: typeof Utensils }[] = [
  { id: 'diary', label: 'Diário', icon: Utensils },
  { id: 'foods', label: 'Alimentos', icon: Salad },
  { id: 'plans', label: 'Planos', icon: ClipboardList },
  { id: 'recipes', label: 'Receitas', icon: ChefHat },
  { id: 'shopping', label: 'Compras', icon: ShoppingCart },
];

interface ToastState {
  message: string;
  onUndo?: () => void;
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [moduleMode, setModuleMode] = useState<AppModule>('profile');
  const [lastMainModule, setLastMainModule] = useState<'training' | 'nutrition'>('training');
  const [trainingTab, setTrainingTab] = useState<TrainingTabId>('workout');
  const [nutritionTab, setNutritionTab] = useState<NutritionTabId>('diary');
  const todayKey = useMemo(() => getTodayDayKey(), []);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayKey);
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Floating Rest Timer state
  const [timerActive, setTimerActive] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTotal, setTimerTotal] = useState(90);
  const [timerLeft, setTimerLeft] = useState(90);
  const [timerLabel, setTimerLabel] = useState<string | undefined>(undefined);

  // Persist to LocalStorage + IndexedDB mirror whenever data updates
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const notify = useCallback((msg: string, onUndo?: () => void) => {
    setToast({ message: msg, onUndo });
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToast(null), onUndo ? 6000 : 2800);
  }, []);

  // Rest timer tick
  useEffect(() => {
    if (!timerActive || !timerRunning) return;
    if (timerLeft <= 0) {
      setTimerRunning(false);
      if (data.profile.soundEnabled) playTimerBeep();
      if (data.profile.vibrateEnabled && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([140, 80, 140]);
        } catch {
          // ignore
        }
      }
      return;
    }
    const id = window.setInterval(() => {
      setTimerLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, timerRunning, timerLeft, data.profile.soundEnabled, data.profile.vibrateEnabled]);

  const startRestTimer = useCallback((seconds: number, label?: string) => {
    setTimerTotal(seconds);
    setTimerLeft(seconds);
    setTimerLabel(label);
    setTimerActive(true);
    setTimerRunning(true);
  }, []);

  // Safe nutrition accessor
  const nutrition = data.nutrition ?? createDefaultNutritionData();

  // Derived metrics synced across modules
  const latestMeasurement = useMemo(() => {
    if (data.measurements.length === 0) return undefined;
    return [...data.measurements].sort((a, b) => (a.date > b.date ? 1 : -1)).pop();
  }, [data.measurements]);

  const currentWeightKg = latestMeasurement?.weightKg ?? data.profile.weightKg;
  const currentHeightCm = latestMeasurement?.heightCm ?? data.profile.heightCm;

  const effectiveProfile = useMemo<UserProfile>(
    () => ({ ...data.profile, weightKg: currentWeightKg, heightCm: currentHeightCm }),
    [data.profile, currentWeightKg, currentHeightCm]
  );

  const workoutFingerprint = useMemo(
    () => computeWorkoutProfileFingerprint(effectiveProfile),
    [effectiveProfile]
  );
  const nutritionFingerprint = useMemo(
    () => computeNutritionProfileFingerprint(effectiveProfile),
    [effectiveProfile]
  );

  const isWorkoutSynced =
    !!data.profileSync?.workoutFingerprint &&
    data.profileSync.workoutFingerprint === workoutFingerprint;
  const isNutritionSynced =
    !!data.profileSync?.nutritionFingerprint &&
    data.profileSync.nutritionFingerprint === nutritionFingerprint;

  const exerciseHistory = data.exerciseHistory ?? {};

  const weeklyWorkoutsDone = useMemo(
    () => Object.values(data.weekSchedule).filter((d) => d.completed).length,
    [data.weekSchedule]
  );

  const weeklyCardioKcal = useMemo(() => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 6);
    const cutoff = cutoffDate.toISOString().slice(0, 10);
    return data.cardioLogs
      .filter((c) => c.date >= cutoff)
      .reduce((acc, c) => acc + c.calories, 0);
  }, [data.cardioLogs]);

  // --- Workout Handlers ---
  const ensureDayLogs = (
    currentState: AppData,
    day: DayOfWeek
  ): AppData['weekSchedule'][DayOfWeek] => {
    const ds = currentState.weekSchedule[day];
    const routine = currentState.routines.find((r) => r.id === ds.routineId) ?? null;
    const allRe: RoutineExercise[] = [
      ...(routine?.exercises ?? []),
      ...(ds.extraExercises ?? []),
    ];
    const existingMap = new Map(ds.exerciseLogs.map((l) => [l.routineExerciseId, l]));
    const syncedLogs = allRe.map((re) => {
      const existing = existingMap.get(re.id);
      if (existing) return existing;
      const built = buildEmptyLogsForRoutine({
        id: 'tmp',
        name: '',
        subtitle: '',
        focus: '',
        exercises: [re],
      });
      return built[0];
    });
    return { ...ds, exerciseLogs: syncedLogs };
  };

  const handleToggleDayComplete = (day: DayOfWeek) => {
    setData((prev) => {
      const ds = prev.weekSchedule[day];
      const nextCompleted = !ds.completed;
      return {
        ...prev,
        workoutHistoryCount: prev.workoutHistoryCount + (nextCompleted ? 1 : -1),
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...ds,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : undefined,
          },
        },
      };
    });
  };

  const handleChangeDayRoutine = (day: DayOfWeek, routineId: string | null) => {
    setData((prev) => {
      const routine = prev.routines.find((r) => r.id === routineId) ?? null;
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...prev.weekSchedule[day],
            routineId,
            exerciseLogs: buildEmptyLogsForRoutine(routine),
            extraExercises: [],
          },
        },
      };
    });
  };

  const handleToggleSet = (
    day: DayOfWeek,
    routineExerciseId: string,
    setIndex: number,
    restSeconds: number,
    exerciseName: string
  ) => {
    let shouldStartTimer = false;
    let prAchieved = false;
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      let completedExId: string | null = null;
      let completedW = 0;
      let completedR = 0;
      let completedRStr = '';

      const nextLogs = synced.exerciseLogs.map((log) => {
        if (log.routineExerciseId !== routineExerciseId) return log;
        const nextSets = log.sets.map((s, idx) => {
          if (idx !== setIndex) return s;
          if (!s.completed) {
            shouldStartTimer = true;
            completedExId = log.exerciseId;
            completedW = parseFloat(s.weightKg.replace(',', '.')) || 0;
            completedR = parseInt(s.reps, 10) || 0;
            completedRStr = s.reps;
          }
          return { ...s, completed: !s.completed };
        });
        return { ...log, sets: nextSets };
      });

      let nextHistory: Record<string, ExerciseHistoryEntry> = prev.exerciseHistory ?? {};
      if (completedExId && (completedW > 0 || completedR > 0)) {
        const old = nextHistory[completedExId];
        const e1rm = calculateEpley1RM(completedW, completedR);
        if (old && old.best1RM > 0 && (e1rm > old.best1RM + 0.05 || completedW > old.bestWeightKg)) {
          prAchieved = true;
        }
        nextHistory = {
          ...nextHistory,
          [completedExId]: {
            exerciseId: completedExId,
            date: getTodayDateStr(),
            bestWeightKg: Math.max(old?.bestWeightKg ?? 0, completedW),
            bestReps: e1rm >= (old?.best1RM ?? 0) ? completedR : old?.bestReps ?? completedR,
            best1RM: Math.max(old?.best1RM ?? 0, e1rm),
            lastWeightKg: completedW || old?.lastWeightKg || 0,
            lastReps: completedRStr || old?.lastReps || '',
            totalVolume: Math.max(old?.totalVolume ?? 0, completedW * completedR),
          },
        };
      }

      return {
        ...prev,
        exerciseHistory: nextHistory,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
    if (shouldStartTimer) {
      startRestTimer(restSeconds || data.profile.defaultRestSeconds || 90, exerciseName);
    }
    if (prAchieved) {
      notify(`Novo recorde pessoal (PR) em ${exerciseName}!`);
    }
  };

  const handleUpdateSetField = (
    day: DayOfWeek,
    routineExerciseId: string,
    setIndex: number,
    field: 'weightKg' | 'reps',
    value: string
  ) => {
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const nextLogs = synced.exerciseLogs.map((log) => {
        if (log.routineExerciseId !== routineExerciseId) return log;
        const nextSets = log.sets.map((s, idx) =>
          idx === setIndex ? { ...s, [field]: value } : s
        );
        return { ...log, sets: nextSets };
      });
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
  };

  const handleAddSet = (day: DayOfWeek, routineExerciseId: string) => {
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const nextLogs = synced.exerciseLogs.map((log) => {
        if (log.routineExerciseId !== routineExerciseId) return log;
        const last = log.sets[log.sets.length - 1];
        return {
          ...log,
          sets: [
            ...log.sets,
            {
              id: generateId('set'),
              weightKg: last?.weightKg ?? '',
              reps: last?.reps ?? '10',
              completed: false,
            },
          ],
        };
      });
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
  };

  const handleRemoveSet = (day: DayOfWeek, routineExerciseId: string, setIndex: number) => {
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const nextLogs = synced.exerciseLogs.map((log) => {
        if (log.routineExerciseId !== routineExerciseId || log.sets.length <= 1) return log;
        return {
          ...log,
          sets: log.sets.filter((_, idx) => idx !== setIndex),
        };
      });
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
  };

  const handleAddExtraExercise = (day: DayOfWeek, exerciseId: string) => {
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const newRe: RoutineExercise = {
        id: generateId('extra-re'),
        exerciseId,
        sets: 3,
        reps: '10-12',
        restSeconds: prev.profile.defaultRestSeconds,
      };
      const newLog = buildEmptyLogsForRoutine({
        id: 'tmp',
        name: '',
        subtitle: '',
        focus: '',
        exercises: [newRe],
      })[0];
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...synced,
            extraExercises: [...synced.extraExercises, newRe],
            exerciseLogs: [...synced.exerciseLogs, newLog],
          },
        },
      };
    });
    notify('Exercício adicionado ao treino do dia!');
  };

  const handleRemoveExtraExercise = (day: DayOfWeek, routineExerciseId: string) => {
    setData((prev) => {
      const ds = prev.weekSchedule[day];
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...ds,
            extraExercises: ds.extraExercises.filter((e) => e.id !== routineExerciseId),
            exerciseLogs: ds.exerciseLogs.filter((l) => l.routineExerciseId !== routineExerciseId),
          },
        },
      };
    });
  };

  const handleResetDayProgress = (day: DayOfWeek) => {
    const prevDaySnapshot = JSON.parse(JSON.stringify(data.weekSchedule[day]));
    setData((prev) => {
      const ds = prev.weekSchedule[day];
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...ds,
            completed: false,
            exerciseLogs: ds.exerciseLogs.map((l) => ({
              ...l,
              sets: l.sets.map((s) => ({ ...s, completed: false })),
            })),
          },
        },
      };
    });
    notify('Séries do dia desmarcadas.', () => {
      setData((prev) => ({
        ...prev,
        weekSchedule: { ...prev.weekSchedule, [day]: prevDaySnapshot },
      }));
    });
  };

  const handleResetWeek = () => {
    const prevScheduleSnapshot = JSON.parse(JSON.stringify(data.weekSchedule));
    const prevWeekStart = data.currentWeekStart;
    setData((prev) => {
      const nextSchedule = { ...prev.weekSchedule };
      (Object.keys(nextSchedule) as DayOfWeek[]).forEach((day) => {
        const ds = nextSchedule[day];
        nextSchedule[day] = {
          ...ds,
          completed: false,
          completedAt: undefined,
          exerciseLogs: ds.exerciseLogs.map((l) => ({
            ...l,
            sets: l.sets.map((s) => ({ ...s, completed: false })),
          })),
        };
      });
      return {
        ...prev,
        currentWeekStart: getCurrentWeekStartStr(),
        weekSchedule: nextSchedule,
      };
    });
    notify('Nova semana iniciada! Cargas mantidas.', () => {
      setData((prev) => ({
        ...prev,
        currentWeekStart: prevWeekStart,
        weekSchedule: prevScheduleSnapshot,
      }));
    });
  };

  const handleToggleAllSetsForExercise = (
    day: DayOfWeek,
    routineExerciseId: string,
    complete: boolean
  ) => {
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const nextLogs = synced.exerciseLogs.map((log) =>
        log.routineExerciseId !== routineExerciseId
          ? log
          : {
              ...log,
              sets: log.sets.map((s) => ({ ...s, completed: complete })),
            }
      );
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
    notify(complete ? 'Todas as séries marcadas como feitas!' : 'Séries desmarcadas.');
  };

  const handleReplicateWeightForExercise = (day: DayOfWeek, routineExerciseId: string) => {
    let copiedWeight = '';
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const targetLog = synced.exerciseLogs.find((l) => l.routineExerciseId === routineExerciseId);
      const sourceWeight = targetLog?.sets.find((s) => s.weightKg.trim() !== '')?.weightKg.trim() ?? '';
      if (!sourceWeight) return prev;
      copiedWeight = sourceWeight;
      const nextLogs = synced.exerciseLogs.map((log) =>
        log.routineExerciseId !== routineExerciseId
          ? log
          : {
              ...log,
              sets: log.sets.map((s) => ({ ...s, weightKg: sourceWeight })),
            }
      );
      return {
        ...prev,
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: { ...synced, exerciseLogs: nextLogs },
        },
      };
    });
    if (copiedWeight) {
      notify(`Carga ${copiedWeight} kg replicada para todas as séries.`);
    } else {
      notify('Preencha a carga em pelo menos uma série primeiro.');
    }
  };

  const handleCompleteAllDaySets = (day: DayOfWeek) => {
    const prevDaySnapshot = JSON.parse(JSON.stringify(data.weekSchedule[day]));
    const prevHistoryCount = data.workoutHistoryCount;
    setData((prev) => {
      const synced = ensureDayLogs(prev, day);
      const wasCompleted = synced.completed;
      return {
        ...prev,
        workoutHistoryCount: prev.workoutHistoryCount + (wasCompleted ? 0 : 1),
        weekSchedule: {
          ...prev.weekSchedule,
          [day]: {
            ...synced,
            completed: true,
            completedAt: new Date().toISOString(),
            exerciseLogs: synced.exerciseLogs.map((l) => ({
              ...l,
              sets: l.sets.map((s) => ({ ...s, completed: true })),
            })),
          },
        },
      };
    });
    notify('Treino do dia marcado como 100% concluído!', () => {
      setData((prev) => ({
        ...prev,
        workoutHistoryCount: prevHistoryCount,
        weekSchedule: { ...prev.weekSchedule, [day]: prevDaySnapshot },
      }));
    });
  };

  // --- Library / Routines Handlers ---
  const handleAddExercise = (ex: Exercise) => {
    setData((prev) => ({
      ...prev,
      exercises: [ex, ...prev.exercises],
    }));
  };

  const handleDeleteCustomExercise = (id: string) => {
    const prevExercises = data.exercises;
    setData((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((e) => e.id !== id),
    }));
    notify('Exercício personalizado removido.', () => {
      setData((prev) => ({ ...prev, exercises: prevExercises }));
    });
  };

  const handleBulkDeleteCustomExercises = (ids: string[]) => {
    const prevExercises = data.exercises;
    const idSet = new Set(ids);
    const removedCount = prevExercises.filter((e) => e.isCustom && idSet.has(e.id)).length;
    if (removedCount === 0) {
      notify('Nenhum exercício personalizado selecionado para remover.');
      return;
    }
    setData((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((e) => !(e.isCustom && idSet.has(e.id))),
    }));
    notify(`${removedCount} exercício(s) personalizado(s) removido(s).`, () => {
      setData((prev) => ({ ...prev, exercises: prevExercises }));
    });
  };

  const handleBulkAddExercisesToRoutine = (routineId: string, exerciseIds: string[]) => {
    let addedCount = 0;
    let routineName = '';
    setData((prev) => {
      const target = prev.routines.find((r) => r.id === routineId);
      if (!target) return prev;
      routineName = target.name;
      const existingIds = new Set(target.exercises.map((e) => e.exerciseId));
      const newEntries: RoutineExercise[] = [];
      for (const exId of exerciseIds) {
        if (!existingIds.has(exId)) {
          existingIds.add(exId);
          newEntries.push({
            id: generateId('re'),
            exerciseId: exId,
            sets: 3,
            reps: '10-12',
            restSeconds: prev.profile.defaultRestSeconds || 90,
          });
        }
      }
      if (newEntries.length === 0) return prev;
      addedCount = newEntries.length;
      const updatedRoutine: WorkoutRoutine = {
        ...target,
        exercises: [...target.exercises, ...newEntries],
      };
      const nextRoutines = prev.routines.map((r) => (r.id === routineId ? updatedRoutine : r));
      const nextSchedule = { ...prev.weekSchedule };
      (Object.keys(nextSchedule) as DayOfWeek[]).forEach((day) => {
        const ds = nextSchedule[day];
        if (ds.routineId === routineId) {
          const prevMap = new Map(ds.exerciseLogs.map((l) => [l.routineExerciseId, l]));
          const allRe = [...updatedRoutine.exercises, ...ds.extraExercises];
          nextSchedule[day] = {
            ...ds,
            exerciseLogs: allRe.map((re) => {
              const existingLog = prevMap.get(re.id);
              if (existingLog) return existingLog;
              return buildEmptyLogsForRoutine({
                id: 'tmp',
                name: '',
                subtitle: '',
                focus: '',
                exercises: [re],
              })[0];
            }),
          };
        }
      });
      return { ...prev, routines: nextRoutines, weekSchedule: nextSchedule };
    });
    if (addedCount > 0) {
      notify(`${addedCount} exercício(s) adicionado(s) em "${routineName}".`);
    } else {
      notify('Os exercícios selecionados já estão nessa ficha.');
    }
  };

  const handleImportExercises = (list: Exercise[]) => {
    let added = 0;
    let skipped = 0;
    setData((prev) => {
      const existingNames = new Set(prev.exercises.map((e) => e.name.toLowerCase()));
      const existingIds = new Set(prev.exercises.map((e) => e.id));
      const newOnes: Exercise[] = [];
      for (const item of list) {
        if (existingIds.has(item.id) || existingNames.has(item.name.toLowerCase())) {
          skipped += 1;
        } else {
          newOnes.push(item);
          existingIds.add(item.id);
          existingNames.add(item.name.toLowerCase());
          added += 1;
        }
      }
      if (newOnes.length === 0) return prev;
      return { ...prev, exercises: [...prev.exercises, ...newOnes] };
    });
    return { added, skipped };
  };

  const handleSaveRoutine = (routine: WorkoutRoutine) => {
    setData((prev) => {
      const exists = prev.routines.some((r) => r.id === routine.id);
      const nextRoutines = exists
        ? prev.routines.map((r) => (r.id === routine.id ? routine : r))
        : [...prev.routines, routine];

      const nextSchedule = { ...prev.weekSchedule };
      (Object.keys(nextSchedule) as DayOfWeek[]).forEach((day) => {
        const ds = nextSchedule[day];
        if (ds.routineId === routine.id) {
          const prevMap = new Map(ds.exerciseLogs.map((l) => [l.routineExerciseId, l]));
          const allRe = [...routine.exercises, ...ds.extraExercises];
          nextSchedule[day] = {
            ...ds,
            exerciseLogs: allRe.map((re) => {
              const ex = prevMap.get(re.id);
              if (ex) return ex;
              return buildEmptyLogsForRoutine({
                id: 'tmp',
                name: '',
                subtitle: '',
                focus: '',
                exercises: [re],
              })[0];
            }),
          };
        }
      });

      return { ...prev, routines: nextRoutines, weekSchedule: nextSchedule };
    });
  };

  const handleDeleteRoutine = (id: string) => {
    setData((prev) => {
      const nextSchedule = { ...prev.weekSchedule };
      (Object.keys(nextSchedule) as DayOfWeek[]).forEach((day) => {
        if (nextSchedule[day].routineId === id) {
          nextSchedule[day] = {
            ...nextSchedule[day],
            routineId: null,
            exerciseLogs: [],
          };
        }
      });
      return {
        ...prev,
        routines: prev.routines.filter((r) => r.id !== id),
        weekSchedule: nextSchedule,
      };
    });
    notify('Ficha excluída.');
  };

  const handleUpdateObjective = (objective: TrainingObjective, level: ExperienceLevel) => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, objective, level } }));
  };

  const handleApplyGuidanceToRoutine = (
    routineId: string,
    reps: string,
    restSeconds: number,
    focus: string
  ) => {
    setData((prev) => ({
      ...prev,
      routines: prev.routines.map((r) =>
        r.id !== routineId
          ? r
          : {
              ...r,
              focus,
              exercises: r.exercises.map((ex) => ({ ...ex, reps, restSeconds })),
            }
      ),
    }));
    notify(`Ficha atualizada: ${reps} reps · ${restSeconds}s descanso!`);
  };

  // --- Cardio, Progress, Goals, Settings ---
  const handleAddCardio = (session: CardioSession) => {
    setData((prev) => ({ ...prev, cardioLogs: [session, ...prev.cardioLogs] }));
  };

  const handleDeleteCardio = (id: string) => {
    const prevLogs = data.cardioLogs;
    setData((prev) => ({
      ...prev,
      cardioLogs: prev.cardioLogs.filter((c) => c.id !== id),
    }));
    notify('Sessão de cardio removida.', () => {
      setData((prev) => ({ ...prev, cardioLogs: prevLogs }));
    });
  };

  const handleAddMeasurement = (m: BodyMeasurement) => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        weightKg: m.weightKg,
        heightCm: m.heightCm ?? prev.profile.heightCm,
      },
      measurements: [...prev.measurements, m],
    }));
  };

  const handleDeleteMeasurement = (id: string) => {
    const prevMeas = data.measurements;
    setData((prev) => ({
      ...prev,
      measurements: prev.measurements.filter((m) => m.id !== id),
    }));
    notify('Registro de medida removido.', () => {
      setData((prev) => ({ ...prev, measurements: prevMeas }));
    });
  };

  const handleAddGoal = (g: Goal) => {
    setData((prev) => ({ ...prev, goals: [g, ...prev.goals] }));
  };

  const handleUpdateGoalValue = (id: string, value: number) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, currentValue: value } : g)),
    }));
  };

  const handleDeleteGoal = (id: string) => {
    const prevGoals = data.goals;
    setData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
    notify('Meta removida.', () => {
      setData((prev) => ({ ...prev, goals: prevGoals }));
    });
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  };

  // --- Nutrition Handlers ---
  const patchNutrition = (
    updater: (n: NonNullable<AppData['nutrition']>) => NonNullable<AppData['nutrition']>
  ) => {
    setData((prev) => {
      const current = prev.nutrition ?? createDefaultNutritionData();
      return { ...prev, nutrition: updater(current) };
    });
  };

  const handleToggleMealComplete = (mealId: MealSlotId) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId ? { ...m, completed: !m.completed } : m
      ),
    }));
  };

  const handleResetDailyMealsChecks = () => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) => ({ ...m, completed: false })),
    }));
    notify('Refeições do dia desmarcadas.');
  };

  const handleToggleAllMealsComplete = (complete: boolean) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) => ({ ...m, completed: complete })),
    }));
    notify(complete ? 'Todas as refeições marcadas como concluídas!' : 'Refeições desmarcadas.');
  };

  const handleCopyMealToSlot = (fromMealId: MealSlotId, toMealId: MealSlotId) => {
    if (fromMealId === toMealId) return;
    let copiedCount = 0;
    patchNutrition((n) => {
      const fromMeal = n.dailyMeals.find((m) => m.id === fromMealId);
      if (!fromMeal || fromMeal.items.length === 0) return n;
      copiedCount = fromMeal.items.length;
      const cloned = fromMeal.items.map((item) => ({
        ...item,
        id: generateId('entry'),
      }));
      return {
        ...n,
        dailyMeals: n.dailyMeals.map((m) =>
          m.id === toMealId ? { ...m, items: [...m.items, ...cloned] } : m
        ),
      };
    });
    if (copiedCount > 0) {
      notify(`${copiedCount} item(ns) copiado(s) para a refeição de destino.`);
    } else {
      notify('Não há itens nesta refeição para copiar.');
    }
  };

  const handleClearMeal = (mealId: MealSlotId) => {
    const prevMeals = JSON.parse(JSON.stringify(nutrition.dailyMeals));
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId ? { ...m, items: [], completed: false } : m
      ),
    }));
    notify('Itens da refeição removidos.', () => {
      patchNutrition((n) => ({ ...n, dailyMeals: prevMeals }));
    });
  };

  const handleToggleAdherenceDay = (day: DayOfWeek) => {
    patchNutrition((n) => ({
      ...n,
      weeklyAdherence: {
        ...n.weeklyAdherence,
        [day]: !n.weeklyAdherence[day],
      },
    }));
  };

  const handleResetAdherenceWeek = () => {
    patchNutrition((n) => ({
      ...n,
      weeklyAdherence: createInitialWeeklyAdherence(),
    }));
    notify('Checklist nutricional semanal reiniciado.');
  };

  const handleAddFoodToMeal = (mealId: MealSlotId, foodId: string, quantity: number) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId
          ? {
              ...m,
              items: [...m.items, { id: generateId('entry'), foodId, quantity }],
            }
          : m
      ),
    }));
    notify('Alimento adicionado à refeição!');
  };

  const handleUpdateMealItemQty = (mealId: MealSlotId, entryId: string, quantity: number) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId
          ? {
              ...m,
              items: m.items.map((i) => (i.id === entryId ? { ...i, quantity } : i)),
            }
          : m
      ),
    }));
  };

  const handleRemoveMealItem = (mealId: MealSlotId, entryId: string) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId
          ? { ...m, items: m.items.filter((i) => i.id !== entryId) }
          : m
      ),
    }));
  };

  const handleSwapMealItem = (
    mealId: MealSlotId,
    entryId: string,
    newFoodId: string,
    newQty: number
  ) => {
    patchNutrition((n) => ({
      ...n,
      dailyMeals: n.dailyMeals.map((m) =>
        m.id === mealId
          ? {
              ...m,
              items: m.items.map((i) =>
                i.id === entryId ? { ...i, foodId: newFoodId, quantity: newQty } : i
              ),
            }
          : m
      ),
    }));
    notify('Substituição equivalente aplicada!');
  };

  const handleAddCustomFood = (food: FoodItem) => {
    patchNutrition((n) => ({ ...n, foods: [food, ...n.foods] }));
  };

  const handleDeleteCustomFood = (id: string) => {
    const prevFoods = nutrition.foods;
    patchNutrition((n) => ({
      ...n,
      foods: n.foods.filter((f) => f.id !== id),
    }));
    notify('Alimento personalizado removido.', () => {
      patchNutrition((n) => ({ ...n, foods: prevFoods }));
    });
  };

  const handleBulkDeleteCustomFoods = (ids: string[]) => {
    const prevFoods = nutrition.foods;
    const idSet = new Set(ids);
    const removedCount = prevFoods.filter((f) => f.isCustom && idSet.has(f.id)).length;
    if (removedCount === 0) {
      notify('Nenhum alimento personalizado selecionado para remover.');
      return;
    }
    patchNutrition((n) => ({
      ...n,
      foods: n.foods.filter((f) => !(f.isCustom && idSet.has(f.id))),
    }));
    notify(`${removedCount} alimento(s) personalizado(s) removido(s).`, () => {
      patchNutrition((n) => ({ ...n, foods: prevFoods }));
    });
  };

  const handleBulkSendFoodsToShopping = (items: ShoppingItem[]) => {
    if (items.length === 0) return;
    patchNutrition((n) => ({
      ...n,
      shoppingList: [...items, ...n.shoppingList],
    }));
    notify(`${items.length} item(ns) enviado(s) para a lista de compras.`);
  };

  const handleImportFoods = (list: FoodItem[]) => {
    let added = 0;
    let skipped = 0;
    patchNutrition((n) => {
      const ids = new Set(n.foods.map((f) => f.id));
      const names = new Set(n.foods.map((f) => f.name.toLowerCase()));
      const next: FoodItem[] = [];
      for (const item of list) {
        if (ids.has(item.id) || names.has(item.name.toLowerCase())) {
          skipped += 1;
        } else {
          next.push(item);
          ids.add(item.id);
          names.add(item.name.toLowerCase());
          added += 1;
        }
      }
      if (next.length === 0) return n;
      return { ...n, foods: [...n.foods, ...next] };
    });
    return { added, skipped };
  };

  const handleApplyMealPlan = (plan: MealPlanTemplate) => {
    patchNutrition((n) => ({
      ...n,
      activePlanId: plan.id,
      dailyMeals: buildMealsFromPlan(plan),
    }));
    setNutritionTab('diary');
    notify(`Plano "${plan.name}" aplicado ao seu Diário!`);
  };

  const handleSaveCustomPlan = (plan: MealPlanTemplate) => {
    patchNutrition((n) => ({ ...n, mealPlans: [plan, ...n.mealPlans] }));
  };

  const handleDeleteCustomPlan = (id: string) => {
    patchNutrition((n) => ({
      ...n,
      mealPlans: n.mealPlans.filter((p) => p.id !== id),
      activePlanId: n.activePlanId === id ? null : n.activePlanId,
    }));
    notify('Plano personalizado excluído.');
  };

  const handleAddRecipeToMeal = (mealId: MealSlotId, recipe: QuickRecipe) => {
    patchNutrition((n) => {
      const foodEntries = recipe.ingredients
        .filter((ing) => ing.foodId && n.foods.some((f) => f.id === ing.foodId))
        .map((ing) => ({
          id: generateId('entry'),
          foodId: ing.foodId!,
          quantity: 1,
        }));
      const fallbackEntries =
        foodEntries.length > 0
          ? foodEntries
          : recipe.mealFoodId
          ? [{ id: generateId('entry'), foodId: recipe.mealFoodId, quantity: 1 }]
          : [];
      return {
        ...n,
        dailyMeals: n.dailyMeals.map((m) =>
          m.id === mealId ? { ...m, items: [...m.items, ...fallbackEntries] } : m
        ),
      };
    });
    notify(`Ingredientes de "${recipe.name}" enviados para a refeição!`);
  };

  const handleSendIngredientsToShopping = (items: ShoppingItem[]) => {
    patchNutrition((n) => ({
      ...n,
      shoppingList: [...items, ...n.shoppingList],
    }));
  };

  // --- Profile Recommendations Handlers (Snapshot-Safe & Draft Option) ---
  const handleApplyRecommendedWorkout = (
    plan: RecommendedWorkoutPlan,
    mode: 'apply-with-snapshot' | 'save-draft'
  ) => {
    setData((prev) => {
      const nextRoutines = [...plan.routines, ...prev.routines];
      if (mode === 'save-draft') {
        return {
          ...prev,
          routines: nextRoutines,
        };
      }
      const snapshot: RecoverySnapshot = {
        id: generateId('snap-w'),
        kind: 'workout',
        label: `Antes de aplicar "${plan.splitName}"`,
        createdAt: new Date().toISOString(),
        routines: JSON.parse(JSON.stringify(prev.routines)),
        weekSchedule: JSON.parse(JSON.stringify(prev.weekSchedule)),
      };
      const nextSchedule = { ...prev.weekSchedule };
      (Object.keys(plan.weekAssignment) as DayOfWeek[]).forEach((day) => {
        const idx = plan.weekAssignment[day];
        const chosen = idx !== null ? plan.routines[idx] ?? null : null;
        nextSchedule[day] = {
          ...nextSchedule[day],
          routineId: chosen?.id ?? null,
          exerciseLogs: buildEmptyLogsForRoutine(chosen),
          extraExercises: [],
          completed: false,
          completedAt: undefined,
        };
      });
      const fp = computeWorkoutProfileFingerprint({
        ...prev.profile,
        weightKg: currentWeightKg,
        heightCm: currentHeightCm,
      });
      return {
        ...prev,
        routines: nextRoutines,
        weekSchedule: nextSchedule,
        recoverySnapshots: [snapshot, ...(prev.recoverySnapshots ?? [])].slice(0, 6),
        profileSync: {
          ...(prev.profileSync ?? {}),
          workoutFingerprint: fp,
          lastWorkoutAppliedAt: new Date().toISOString(),
        },
      };
    });
    if (mode === 'apply-with-snapshot') {
      setLastMainModule('training');
      setModuleMode('training');
      setTrainingTab('workout');
      notify(`Plano "${plan.splitName}" aplicado (snapshot salvo em Meu Perfil)!`);
    } else {
      notify(`Fichas de "${plan.splitName}" salvas como rascunho na Biblioteca!`);
    }
  };

  const handleApplyRecommendedMeals = (
    result: RecommendedMealResult,
    mode: 'apply-with-snapshot' | 'save-draft'
  ) => {
    setData((prev) => {
      const currentNut = prev.nutrition ?? createDefaultNutritionData();
      if (mode === 'save-draft') {
        return {
          ...prev,
          nutrition: {
            ...currentNut,
            mealPlans: [result.plan, ...currentNut.mealPlans],
          },
        };
      }
      const snapshot: RecoverySnapshot = {
        id: generateId('snap-n'),
        kind: 'nutrition',
        label: `Antes de aplicar "${result.plan.name}"`,
        createdAt: new Date().toISOString(),
        activePlanId: currentNut.activePlanId,
        dailyMeals: JSON.parse(JSON.stringify(currentNut.dailyMeals)),
      };
      const fp = computeNutritionProfileFingerprint({
        ...prev.profile,
        weightKg: currentWeightKg,
        heightCm: currentHeightCm,
      });
      return {
        ...prev,
        nutrition: {
          ...currentNut,
          mealPlans: [result.plan, ...currentNut.mealPlans],
          activePlanId: result.plan.id,
          dailyMeals: buildMealsFromPlan(result.plan),
        },
        recoverySnapshots: [snapshot, ...(prev.recoverySnapshots ?? [])].slice(0, 6),
        profileSync: {
          ...(prev.profileSync ?? {}),
          nutritionFingerprint: fp,
          lastNutritionAppliedAt: new Date().toISOString(),
        },
      };
    });
    if (mode === 'apply-with-snapshot') {
      setLastMainModule('nutrition');
      setModuleMode('nutrition');
      setNutritionTab('diary');
      notify(`Cardápio "${result.plan.name}" aplicado (snapshot salvo em Meu Perfil)!`);
    } else {
      notify(`Cardápio "${result.plan.name}" salvo como modelo em Planos!`);
    }
  };

  const handleRestoreSnapshot = (snapshotId: string) => {
    const snap = (data.recoverySnapshots ?? []).find((s) => s.id === snapshotId);
    if (!snap) return;
    setData((prev) => {
      if (snap.kind === 'workout' && snap.routines && snap.weekSchedule) {
        return {
          ...prev,
          routines: snap.routines,
          weekSchedule: snap.weekSchedule,
          recoverySnapshots: (prev.recoverySnapshots ?? []).filter((s) => s.id !== snapshotId),
        };
      }
      if (snap.kind === 'nutrition' && snap.dailyMeals) {
        const curNut = prev.nutrition ?? createDefaultNutritionData();
        return {
          ...prev,
          nutrition: {
            ...curNut,
            activePlanId: snap.activePlanId ?? curNut.activePlanId,
            dailyMeals: snap.dailyMeals,
          },
          recoverySnapshots: (prev.recoverySnapshots ?? []).filter((s) => s.id !== snapshotId),
        };
      }
      return prev;
    });
    notify(`Snapshot "${snap.label}" restaurado com sucesso!`);
  };

  const handleImportFullBackup = (mergedData: AppData) => {
    setData(mergedData);
  };

  const handleResetAllData = () => {
    clearAllData();
    setData(createDefaultAppData());
    notify('Dados restaurados para o padrão.');
  };

  const activePlanName = nutrition.mealPlans.find((p) => p.id === nutrition.activePlanId)?.name;

  return (
    <div className="min-h-dvh bg-[#0C0D0F] text-[#F1F3F5] flex flex-col">
      {/* Compact Top App Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-[52px] sm:h-16 bg-[#0C0D0F]/90 backdrop-blur-md border-b border-[#22262C] pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => {
              if (moduleMode === 'training') setTrainingTab('workout');
              else if (moduleMode === 'nutrition') setNutritionTab('diary');
              else {
                setModuleMode(lastMainModule);
                if (lastMainModule === 'training') setTrainingTab('workout');
                else setNutritionTab('diary');
              }
            }}
            className="font-display text-2xl font-bold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0"
          >
            Forja<span className="text-[#A3E635]">Treino</span>
          </button>

          {/* Zone 2: Desktop single-line nav links for active module */}
          <nav
            className="hidden lg:flex items-center gap-6"
            aria-label="Navegação principal"
          >
            {(moduleMode === 'profile' ? lastMainModule : moduleMode) === 'training'
              ? TRAINING_TABS.map((tab) => {
                  const active = moduleMode === 'training' && trainingTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setModuleMode('training');
                        setLastMainModule('training');
                        setTrainingTab(tab.id);
                      }}
                      className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                        active
                          ? 'border-[#A3E635] text-[#F1F3F5]'
                          : 'border-transparent text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })
              : NUTRITION_TABS.map((tab) => {
                  const active = moduleMode === 'nutrition' && nutritionTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setModuleMode('nutrition');
                        setLastMainModule('nutrition');
                        setNutritionTab(tab.id);
                      }}
                      className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                        active
                          ? 'border-[#A3E635] text-[#F1F3F5]'
                          : 'border-transparent text-[#9CA3AF] hover:text-[#F1F3F5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
          </nav>

          {/* Zone 3: Single compact action */}
          <div className="flex items-center gap-2 shrink-0">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => {
                  void install();
                }}
                className="hidden sm:inline-flex min-h-[38px] px-3.5 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold items-center gap-1.5 hover:bg-[#BEF264] whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Instalar App
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] px-3 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262A31] text-xs font-medium text-[#E5E7EB] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              aria-label="Abrir backup e ferramentas"
            >
              <HardDrive className="w-4 h-4 text-[#A3E635]" />
              <span className="hidden sm:inline">Backup</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-3.5 sm:pt-5 pb-24 lg:pb-10">
        {!isOnline && (
          <div className="mb-3 rounded-xl bg-[#1F1A10] border border-[#854D0E] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#FDE68A]">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Modo offline ativo — todos os seus dados continuam salvos localmente.</span>
          </div>
        )}

        {/* Primary Workspace Switcher: Meu Perfil (FIRST) | Treinos | Nutrição */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#141619] border border-[#262A31] w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setModuleMode('profile')}
              className={`flex-1 sm:flex-none min-h-[40px] px-3 sm:px-5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors ${
                moduleMode === 'profile'
                  ? 'bg-[#A3E635] text-[#0C0D0F]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              Meu Perfil
            </button>
            <button
              type="button"
              onClick={() => {
                setModuleMode('training');
                setLastMainModule('training');
              }}
              className={`relative flex-1 sm:flex-none min-h-[40px] px-3 sm:px-5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors ${
                moduleMode === 'training'
                  ? 'bg-[#A3E635] text-[#0C0D0F]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Dumbbell className="w-4 h-4 shrink-0" />
              Treinos
              {!isWorkoutSynced && moduleMode !== 'training' && (
                <span className="w-2 h-2 rounded-full bg-[#FBBF24] shrink-0" aria-label="Revisão sugerida" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setModuleMode('nutrition');
                setLastMainModule('nutrition');
              }}
              className={`relative flex-1 sm:flex-none min-h-[40px] px-3 sm:px-5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors ${
                moduleMode === 'nutrition'
                  ? 'bg-[#A3E635] text-[#0C0D0F]'
                  : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              <Utensils className="w-4 h-4 shrink-0" />
              Nutrição
              {!isNutritionSynced && moduleMode !== 'nutrition' && (
                <span className="w-2 h-2 rounded-full bg-[#FBBF24] shrink-0" aria-label="Revisão sugerida" />
              )}
            </button>
          </div>
        </div>

        {/* TRAINING MODULE VIEWS */}
        {moduleMode === 'training' && trainingTab === 'workout' && (
          <WorkoutView
            selectedDay={selectedDay}
            todayKey={todayKey}
            weekSchedule={data.weekSchedule}
            routines={data.routines}
            exercises={data.exercises}
            onSelectDay={setSelectedDay}
            onToggleDayComplete={handleToggleDayComplete}
            onChangeDayRoutine={handleChangeDayRoutine}
            onToggleSet={handleToggleSet}
            onUpdateSetField={handleUpdateSetField}
            onAddSet={handleAddSet}
            onRemoveSet={handleRemoveSet}
            onAddExtraExercise={handleAddExtraExercise}
            onRemoveExtraExercise={handleRemoveExtraExercise}
            onResetDayProgress={handleResetDayProgress}
            onStartQuickTimer={startRestTimer}
            onOpenExerciseDetail={setDetailExercise}
            onResetWeek={handleResetWeek}
            onToggleAllSetsForExercise={handleToggleAllSetsForExercise}
            onReplicateWeightForExercise={handleReplicateWeightForExercise}
            onCompleteAllDaySets={handleCompleteAllDaySets}
            exerciseHistory={exerciseHistory}
            isWorkoutSynced={isWorkoutSynced}
            onGoToProfile={() => setModuleMode('profile')}
            timerActive={timerActive}
            timerRunning={timerRunning}
            timerLeft={timerLeft}
            timerTotal={timerTotal}
            onToggleTimerRun={() => {
              if (timerLeft === 0) {
                setTimerLeft(timerTotal);
                setTimerRunning(true);
              } else {
                setTimerRunning((r) => !r);
              }
            }}
            onAdjustTimer={(delta) => {
              setTimerLeft((prev) => {
                const next = Math.max(0, prev + delta);
                if (next > timerTotal) setTimerTotal(next);
                return next;
              });
            }}
            onCloseTimer={() => {
              setTimerActive(false);
              setTimerRunning(false);
            }}
          />
        )}

        {moduleMode === 'training' && trainingTab === 'library' && (
          <LibraryView
            exercises={data.exercises}
            routines={data.routines}
            objective={data.profile.objective}
            level={data.profile.level}
            onUpdateObjective={handleUpdateObjective}
            onOpenExerciseDetail={setDetailExercise}
            onAddExercise={handleAddExercise}
            onImportExercises={handleImportExercises}
            onSaveRoutine={handleSaveRoutine}
            onDeleteRoutine={handleDeleteRoutine}
            onApplyGuidanceToRoutine={handleApplyGuidanceToRoutine}
            onBulkAddExercisesToRoutine={handleBulkAddExercisesToRoutine}
            onBulkDeleteCustomExercises={handleBulkDeleteCustomExercises}
            onNotify={notify}
          />
        )}

        {moduleMode === 'training' && trainingTab === 'cardio' && (
          <CardioView
            cardioLogs={data.cardioLogs}
            currentWeightKg={currentWeightKg}
            onAddCardio={handleAddCardio}
            onDeleteCardio={handleDeleteCardio}
            onNotify={notify}
          />
        )}

        {moduleMode === 'training' && trainingTab === 'progress' && (
          <ProgressView
            measurements={data.measurements}
            profileWeightKg={currentWeightKg}
            profileHeightCm={currentHeightCm}
            profile={data.profile}
            exercises={data.exercises}
            routines={data.routines}
            weekSchedule={data.weekSchedule}
            exerciseHistory={data.exerciseHistory ?? {}}
            cardioLogs={data.cardioLogs}
            goals={data.goals}
            workoutHistoryCount={data.workoutHistoryCount}
            onAddMeasurement={handleAddMeasurement}
            onDeleteMeasurement={handleDeleteMeasurement}
            onNotify={notify}
          />
        )}

        {moduleMode === 'training' && trainingTab === 'goals' && (
          <GoalsView
            goals={data.goals}
            currentWeightKg={currentWeightKg}
            latestWaistCm={latestMeasurement?.waistCm}
            weeklyWorkoutsDone={weeklyWorkoutsDone}
            weeklyCardioKcal={weeklyCardioKcal}
            onAddGoal={handleAddGoal}
            onUpdateGoalValue={handleUpdateGoalValue}
            onDeleteGoal={handleDeleteGoal}
            onNotify={notify}
          />
        )}

        {/* NUTRITION MODULE VIEWS */}
        {moduleMode === 'nutrition' && nutritionTab === 'diary' && (
          <NutritionDiaryView
            profile={{ ...data.profile, weightKg: currentWeightKg, heightCm: currentHeightCm }}
            foods={nutrition.foods}
            dailyMeals={nutrition.dailyMeals}
            weeklyAdherence={nutrition.weeklyAdherence}
            todayKey={todayKey}
            measurements={data.measurements}
            goals={data.goals}
            activePlanName={activePlanName}
            onUpdateProfile={handleUpdateProfile}
            onToggleMealComplete={handleToggleMealComplete}
            onToggleAdherenceDay={handleToggleAdherenceDay}
            onResetAdherenceWeek={handleResetAdherenceWeek}
            onAddFoodToMeal={handleAddFoodToMeal}
            onUpdateMealItemQty={handleUpdateMealItemQty}
            onRemoveMealItem={handleRemoveMealItem}
            onSwapMealItem={handleSwapMealItem}
            onResetDailyMealsChecks={handleResetDailyMealsChecks}
            onToggleAllMealsComplete={handleToggleAllMealsComplete}
            onCopyMealToSlot={handleCopyMealToSlot}
            onClearMeal={handleClearMeal}
            onGoToProgress={() => {
              setModuleMode('training');
              setLastMainModule('training');
              setTrainingTab('progress');
            }}
            onGoToProfile={() => setModuleMode('profile')}
            shoppingList={nutrition.shoppingList}
            isNutritionSynced={isNutritionSynced}
            onNotify={notify}
          />
        )}

        {moduleMode === 'nutrition' && nutritionTab === 'foods' && (
          <NutritionFoodsView
            foods={nutrition.foods}
            onAddFood={handleAddCustomFood}
            onDeleteCustomFood={handleDeleteCustomFood}
            onImportFoods={handleImportFoods}
            onAddFoodToMeal={handleAddFoodToMeal}
            onBulkSendFoodsToShopping={handleBulkSendFoodsToShopping}
            onBulkDeleteCustomFoods={handleBulkDeleteCustomFoods}
            onNotify={notify}
          />
        )}

        {moduleMode === 'nutrition' && nutritionTab === 'plans' && (
          <NutritionPlansView
            profile={{ ...data.profile, weightKg: currentWeightKg, heightCm: currentHeightCm }}
            foods={nutrition.foods}
            mealPlans={nutrition.mealPlans}
            dailyMeals={nutrition.dailyMeals}
            activePlanId={nutrition.activePlanId}
            onApplyPlan={handleApplyMealPlan}
            onSaveCustomPlan={handleSaveCustomPlan}
            onDeleteCustomPlan={handleDeleteCustomPlan}
            onNotify={notify}
          />
        )}

        {moduleMode === 'nutrition' && nutritionTab === 'recipes' && (
          <NutritionRecipesView
            recipes={nutrition.recipes}
            onAddRecipeToMeal={handleAddRecipeToMeal}
            onSendIngredientsToShopping={handleSendIngredientsToShopping}
            onNotify={notify}
          />
        )}

        {moduleMode === 'nutrition' && nutritionTab === 'shopping' && (
          <NutritionShoppingView
            foods={nutrition.foods}
            dailyMeals={nutrition.dailyMeals}
            mealPlans={nutrition.mealPlans}
            shoppingList={nutrition.shoppingList}
            daysMultiplier={nutrition.shoppingDaysMultiplier}
            onUpdateDaysMultiplier={(days) =>
              patchNutrition((n) => ({ ...n, shoppingDaysMultiplier: days }))
            }
            onSetShoppingList={(items) => {
              const prevList = nutrition.shoppingList;
              const removed = prevList.length - items.length;
              patchNutrition((n) => ({ ...n, shoppingList: items }));
              if (removed > 0) {
                notify(`${removed} item(ns) removido(s) da lista.`, () => {
                  patchNutrition((n) => ({ ...n, shoppingList: prevList }));
                });
              }
            }}
            onToggleItem={(id) =>
              patchNutrition((n) => ({
                ...n,
                shoppingList: n.shoppingList.map((i) =>
                  i.id === id ? { ...i, checked: !i.checked } : i
                ),
              }))
            }
            onAddManualItem={(item) =>
              patchNutrition((n) => ({
                ...n,
                shoppingList: [item, ...n.shoppingList],
              }))
            }
            onRemoveItem={(id) => {
              const prevList = nutrition.shoppingList;
              patchNutrition((n) => ({
                ...n,
                shoppingList: n.shoppingList.filter((i) => i.id !== id),
              }));
              notify('Item removido da lista.', () => {
                patchNutrition((n) => ({ ...n, shoppingList: prevList }));
              });
            }}
            onClearChecked={() => {
              const prevList = nutrition.shoppingList;
              const removed = prevList.filter((i) => i.checked).length;
              patchNutrition((n) => ({
                ...n,
                shoppingList: n.shoppingList.filter((i) => !i.checked),
              }));
              if (removed > 0) {
                notify(`${removed} item(ns) comprado(s) limpo(s).`, () => {
                  patchNutrition((n) => ({ ...n, shoppingList: prevList }));
                });
              }
            }}
            onNotify={notify}
          />
        )}

        {/* PROFILE & RECOMMENDATIONS VIEW (DEFAULT FIRST TAB) */}
        {moduleMode === 'profile' && (
          <ProfileView
            profile={effectiveProfile}
            foods={nutrition.foods}
            profileSync={data.profileSync}
            recoverySnapshots={data.recoverySnapshots ?? []}
            onUpdateProfile={handleUpdateProfile}
            onApplyRecommendedWorkout={handleApplyRecommendedWorkout}
            onApplyRecommendedMeals={handleApplyRecommendedMeals}
            onRestoreSnapshot={handleRestoreSnapshot}
            onOpenBackupModal={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (Mobile / Tablet) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0C0D0F]/95 backdrop-blur-md border-t border-[#22262C] pb-safe"
        aria-label="Menu inferior"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {moduleMode === 'profile'
            ? (
                <>
                  <button
                    type="button"
                    onClick={() => setModuleMode('profile')}
                    className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#A3E635]"
                    aria-current="page"
                  >
                    <User className="w-5 h-5" strokeWidth={2.4} />
                    <span className="text-[10px] font-medium leading-none whitespace-nowrap">Perfil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleMode('training');
                      setLastMainModule('training');
                      setTrainingTab('workout');
                    }}
                    className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
                  >
                    <Dumbbell className="w-5 h-5" strokeWidth={1.9} />
                    <span className="text-[10px] font-medium leading-none whitespace-nowrap">Treino</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleMode('nutrition');
                      setLastMainModule('nutrition');
                      setNutritionTab('diary');
                    }}
                    className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
                  >
                    <Utensils className="w-5 h-5" strokeWidth={1.9} />
                    <span className="text-[10px] font-medium leading-none whitespace-nowrap">Diário</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleMode('nutrition');
                      setLastMainModule('nutrition');
                      setNutritionTab('shopping');
                    }}
                    className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
                  >
                    <ShoppingCart className="w-5 h-5" strokeWidth={1.9} />
                    <span className="text-[10px] font-medium leading-none whitespace-nowrap">Compras</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
                  >
                    <HardDrive className="w-5 h-5" strokeWidth={1.9} />
                    <span className="text-[10px] font-medium leading-none whitespace-nowrap">Backup</span>
                  </button>
                </>
              )
            : moduleMode === 'training'
            ? TRAINING_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = trainingTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTrainingTab(tab.id)}
                    className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      active ? 'text-[#A3E635]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                    <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                      {tab.label}
                    </span>
                  </button>
                );
              })
            : NUTRITION_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = nutritionTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setNutritionTab(tab.id)}
                    className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                      active ? 'text-[#A3E635]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                    <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
        </div>
      </nav>

      {/* Floating Rest Timer */}
      <RestTimer
        active={timerActive}
        secondsLeft={timerLeft}
        totalSeconds={timerTotal}
        running={timerRunning}
        exerciseName={timerLabel}
        onToggleRun={() => {
          if (timerLeft === 0) {
            setTimerLeft(timerTotal);
            setTimerRunning(true);
          } else {
            setTimerRunning((r) => !r);
          }
        }}
        onAdjust={(delta) => {
          setTimerLeft((prev) => {
            const next = Math.max(0, prev + delta);
            if (next > timerTotal) setTimerTotal(next);
            return next;
          });
        }}
        onSetDuration={(secs) => {
          setTimerTotal(secs);
          setTimerLeft(secs);
          setTimerRunning(true);
        }}
        onClose={() => {
          setTimerActive(false);
          setTimerRunning(false);
        }}
      />

      {/* Exercise Detail & SVG Animation Modal */}
      <ExerciseDetailModal
        exercise={detailExercise}
        onClose={() => setDetailExercise(null)}
        onDeleteCustom={handleDeleteCustomExercise}
      />

      {/* Settings / Unified Backup / PWA Install / 1RM Modal */}
      <SettingsModal
        open={settingsOpen}
        data={data}
        onClose={() => setSettingsOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onImportFullBackup={handleImportFullBackup}
        onResetAllData={handleResetAllData}
        onGoToProfile={() => setModuleMode('profile')}
        onNotify={notify}
      />

      {/* Toast Notification with Optional Undo Action */}
      {toast && (
        <div
          className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[70] max-w-[92vw] px-4 py-2.5 rounded-xl bg-[#1C2314] border border-[#4D7C0F] text-xs font-medium text-[#E4F8BC] shadow-xl animate-sheet-up flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
                setToast({ message: 'Ação desfeita!' });
                toastTimeoutRef.current = window.setTimeout(() => setToast(null), 2000);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#A3E635] text-[#0C0D0F] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:bg-[#BEF264]"
            >
              <Undo2 className="w-3 h-3" />
              Desfazer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
