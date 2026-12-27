import { useState, useMemo } from 'react';
import {
  Check,
  Plus,
  RotateCcw,
  Trash2,
  Timer,
  PlayCircle,
  Dumbbell,
  CalendarCheck2,
  X,
  Search,
  Zap,
  Trophy,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  WeeklyDayState,
  WorkoutRoutine,
  RoutineExercise,
} from '../types';
import { DAYS_INFO, MUSCLE_GROUPS } from '../data/exercises';
import { calculateEpley1RM } from '../services/storage';
import { ExerciseAnimation } from './ExerciseAnimation';
import { ActiveWorkoutMode } from './ActiveWorkoutMode';

interface Props {
  selectedDay: DayOfWeek;
  todayKey: DayOfWeek;
  weekSchedule: Record<DayOfWeek, WeeklyDayState>;
  routines: WorkoutRoutine[];
  exercises: Exercise[];
  onSelectDay: (day: DayOfWeek) => void;
  onToggleDayComplete: (day: DayOfWeek) => void;
  onChangeDayRoutine: (day: DayOfWeek, routineId: string | null) => void;
  onToggleSet: (day: DayOfWeek, routineExerciseId: string, setIndex: number, restSeconds: number, exerciseName: string) => void;
  onUpdateSetField: (day: DayOfWeek, routineExerciseId: string, setIndex: number, field: 'weightKg' | 'reps', value: string) => void;
  onAddSet: (day: DayOfWeek, routineExerciseId: string) => void;
  onRemoveSet: (day: DayOfWeek, routineExerciseId: string, setIndex: number) => void;
  onAddExtraExercise: (day: DayOfWeek, exerciseId: string) => void;
  onRemoveExtraExercise: (day: DayOfWeek, routineExerciseId: string) => void;
  onResetDayProgress: (day: DayOfWeek) => void;
  onStartQuickTimer: (seconds: number, label: string) => void;
  onOpenExerciseDetail: (exercise: Exercise) => void;
  onResetWeek: () => void;
  onToggleAllSetsForExercise: (day: DayOfWeek, routineExerciseId: string, complete: boolean) => void;
  onReplicateWeightForExercise: (day: DayOfWeek, routineExerciseId: string) => void;
  onCompleteAllDaySets: (day: DayOfWeek) => void;
  exerciseHistory: Record<string, ExerciseHistoryEntry>;
  isWorkoutSynced: boolean;
  onGoToProfile: () => void;
  timerActive: boolean;
  timerRunning: boolean;
  timerLeft: number;
  timerTotal: number;
  onToggleTimerRun: () => void;
  onAdjustTimer: (delta: number) => void;
  onCloseTimer: () => void;
}

export function WorkoutView({
  selectedDay,
  todayKey,
  weekSchedule,
  routines,
  exercises,
  onSelectDay,
  onToggleDayComplete,
  onChangeDayRoutine,
  onToggleSet,
  onUpdateSetField,
  onAddSet,
  onRemoveSet,
  onAddExtraExercise,
  onRemoveExtraExercise,
  onResetDayProgress,
  onStartQuickTimer,
  onOpenExerciseDetail,
  onResetWeek,
  onToggleAllSetsForExercise,
  onReplicateWeightForExercise,
  onCompleteAllDaySets,
  exerciseHistory,
  isWorkoutSynced,
  onGoToProfile,
  timerActive,
  timerRunning,
  timerLeft,
  timerTotal,
  onToggleTimerRun,
  onAdjustTimer,
  onCloseTimer,
}: Props) {
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [activeModeOpen, setActiveModeOpen] = useState(false);
  const [restConfirm, setRestConfirm] = useState<{
    routineExerciseId: string;
    setIndex: number;
    restSeconds: number;
    exerciseName: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMuscle, setFilterMuscle] = useState<string>('Todos');

  const dayState = weekSchedule[selectedDay];
  const dayInfo = DAYS_INFO.find((d) => d.key === selectedDay)!;
  const activeRoutine = routines.find((r) => r.id === dayState.routineId) ?? null;

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const ex of exercises) m.set(ex.id, ex);
    return m;
  }, [exercises]);

  const combinedExercises: { re: RoutineExercise; isExtra: boolean }[] = useMemo(() => {
    const base = (activeRoutine?.exercises ?? []).map((re) => ({ re, isExtra: false }));
    const extras = (dayState.extraExercises ?? []).map((re) => ({ re, isExtra: true }));
    return [...base, ...extras];
  }, [activeRoutine, dayState.extraExercises]);

  const weeklyCompletedCount = useMemo(
    () => Object.values(weekSchedule).filter((d) => d.completed).length,
    [weekSchedule]
  );

  const dayStats = useMemo(() => {
    let totalSets = 0;
    let completedSets = 0;
    let totalVolume = 0;
    for (const item of combinedExercises) {
      const log = dayState.exerciseLogs.find((l) => l.routineExerciseId === item.re.id);
      const sets = log?.sets ?? [];
      totalSets += sets.length;
      for (const s of sets) {
        if (s.completed) {
          completedSets += 1;
          const w = parseFloat(s.weightKg.replace(',', '.')) || 0;
          const r = parseFloat(s.reps) || 0;
          totalVolume += w * r;
        }
      }
    }
    const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;
    return { totalSets, completedSets, totalVolume, pct };
  }, [combinedExercises, dayState.exerciseLogs]);

  const filteredPickerExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      const matchMuscle = filterMuscle === 'Todos' || ex.muscleGroup === filterMuscle;
      const matchText =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q);
      return matchMuscle && matchText;
    });
  }, [exercises, searchQuery, filterMuscle]);

  const restWarningActive = timerActive && timerRunning && timerLeft > 5;

  const isSetPR = (exerciseId: string, weightStr: string, repsStr: string, completed: boolean) => {
    if (!completed) return false;
    const hist = exerciseHistory[exerciseId];
    if (!hist || hist.best1RM <= 0) return false;
    const w = parseFloat(weightStr.replace(',', '.')) || 0;
    const r = parseInt(repsStr, 10) || 0;
    if (w <= 0 || r <= 0) return false;
    return calculateEpley1RM(w, r) > hist.best1RM + 0.05 || w > hist.bestWeightKg;
  };

  return (
    <div className="space-y-4">
      {/* Compact Profile Sync Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className={`inline-flex items-center gap-1.5 font-medium ${isWorkoutSynced ? 'text-[#A3E635]' : 'text-[#FBBF24]'}`}>
          {isWorkoutSynced ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Plano sincronizado com Meu Perfil
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Perfil alterado — revisão sugerida
            </>
          )}
        </span>
        {!isWorkoutSynced && (
          <button
            type="button"
            onClick={onGoToProfile}
            className="text-xs font-semibold text-[#FBBF24] underline underline-offset-2 hover:text-[#FDE68A]"
          >
            Revisar em Meu Perfil
          </button>
        )}
      </div>

      {/* Weekly Checklist Strip */}
      <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F1F3F5]">
              Checklist da Semana
            </h2>
            <p className="text-xs text-[#9CA3AF] font-mono-nums">
              {weeklyCompletedCount} de 7 dias concluídos
            </p>
          </div>
          <button
            type="button"
            onClick={onResetWeek}
            className="min-h-[38px] px-3 rounded-lg bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#D1D5DB] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nova semana
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {DAYS_INFO.map((d) => {
            const st = weekSchedule[d.key];
            const isSelected = d.key === selectedDay;
            const isToday = d.key === todayKey;
            const hasWorkout = !!st.routineId || st.extraExercises.length > 0;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => onSelectDay(d.key)}
                className={`min-h-[60px] sm:min-h-[66px] rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors ${
                  isSelected
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                    : st.completed
                    ? 'bg-[#1F2A14] border-[#4D7C0F] text-[#D9F99D]'
                    : 'bg-[#1C1F24] border-[#262A31] text-[#D1D5DB] hover:border-[#3A404A]'
                }`}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide">
                  {d.short}
                </span>
                {st.completed ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : hasWorkout ? (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-[#0C0D0F]' : 'bg-[#6B7280]'
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <span className={`text-[10px] ${isSelected ? 'text-[#0C0D0F]/70' : 'text-[#6B7280]'}`}>
                    Off
                  </span>
                )}
                {isToday && (
                  <span
                    className={`text-[9px] font-semibold leading-none ${
                      isSelected ? 'text-[#0C0D0F]' : 'text-[#A3E635]'
                    }`}
                  >
                    Hoje
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Day Header & Summary + Exercises */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Top Summary Column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#9CA3AF]">
                  {dayInfo.label}
                  {selectedDay === todayKey ? ' · Hoje' : ''}
                </p>
                <h1 className="font-display text-3xl font-bold text-[#F1F3F5] leading-tight mt-0.5">
                  {activeRoutine ? activeRoutine.name : 'Dia de Descanso'}
                </h1>
                {activeRoutine && (
                  <p className="text-xs text-[#9CA3AF] mt-1">
                    {activeRoutine.subtitle} · {activeRoutine.focus}
                  </p>
                )}
              </div>
            </div>

            {/* Routine Switcher */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5" htmlFor="day-routine-select">
                Ficha atribuída para {dayInfo.short}
              </label>
              <select
                id="day-routine-select"
                value={dayState.routineId ?? ''}
                onChange={(e) => onChangeDayRoutine(selectedDay, e.target.value || null)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              >
                <option value="">Descanso / Livre</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.exercises.length} exerc.)
                  </option>
                ))}
              </select>
            </div>

            {/* Progress Stats */}
            {combinedExercises.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[#262A31]">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[11px] text-[#9CA3AF]">Séries</p>
                    <p className="font-mono-nums text-lg font-bold text-[#F1F3F5]">
                      {dayStats.completedSets}/{dayStats.totalSets}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#9CA3AF]">Volume</p>
                    <p className="font-mono-nums text-lg font-bold text-[#F1F3F5]">
                      {dayStats.totalVolume > 0
                        ? `${Math.round(dayStats.totalVolume).toLocaleString('pt-BR')}kg`
                        : '0kg'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#9CA3AF]">Progresso</p>
                    <p className="font-mono-nums text-lg font-bold text-[#A3E635]">
                      {dayStats.pct}%
                    </p>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-[#23272E] overflow-hidden">
                  <div
                    className="h-full bg-[#A3E635] rounded-full transition-[width] duration-300"
                    style={{ width: `${dayStats.pct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Primary CTA: Active Mode + Mark Day Completed */}
            <div className="flex flex-col gap-2 pt-1">
              {combinedExercises.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveModeOpen(true)}
                  className="w-full min-h-[48px] rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#BEF264] transition-colors"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  Modo Treino Ativo
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleDayComplete(selectedDay)}
                className={`w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-colors ${
                  dayState.completed
                    ? 'bg-[#1F2A14] border-[#4D7C0F] text-[#D9F99D] hover:bg-[#263518]'
                    : combinedExercises.length > 0
                    ? 'bg-[#1C1F24] border-[#2A2E35] text-[#E5E7EB] hover:bg-[#262A31]'
                    : 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F] hover:bg-[#BEF264]'
                }`}
              >
                <CalendarCheck2 className="w-4 h-4" />
                {dayState.completed ? 'Dia concluído ✓' : 'Concluir treino do dia'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddExercise(true)}
                  className="min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-medium text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4 text-[#A3E635]" />
                  Add exercício
                </button>
                <button
                  type="button"
                  onClick={() => onStartQuickTimer(90, 'Descanso livre')}
                  className="min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-medium text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Timer className="w-4 h-4 text-[#F97316]" />
                  Abrir timer
                </button>
              </div>

              {combinedExercises.length > 0 && dayStats.completedSets < dayStats.totalSets && (
                <button
                  type="button"
                  onClick={() => onCompleteAllDaySets(selectedDay)}
                  className="min-h-[40px] rounded-xl text-xs font-medium text-[#A3E635] hover:bg-[#1F2A14] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  Marcar todas as séries do dia
                </button>
              )}
              {dayStats.completedSets > 0 && (
                <button
                  type="button"
                  onClick={() => onResetDayProgress(selectedDay)}
                  className="min-h-[40px] rounded-xl text-xs text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1C1F24] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Desmarcar séries de {dayInfo.short}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right/Bottom Exercise Cards List */}
        <div className="lg:col-span-8 space-y-3.5">
          {combinedExercises.length === 0 ? (
            <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#1C1F24] text-[#9CA3AF] mx-auto flex items-center justify-center">
                <Dumbbell className="w-6 h-6" />
              </div>
              <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                Dia de descanso ativo
              </h3>
              <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
                Recupere suas energias ou aproveite para uma caminhada leve no módulo de Cardio. Se quiser treinar hoje, selecione uma ficha ao lado ou adicione exercícios avulsos.
              </p>
              <button
                type="button"
                onClick={() => setShowAddExercise(true)}
                className="min-h-[44px] px-5 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Adicionar exercício avulso
              </button>
            </div>
          ) : (
            combinedExercises.map(({ re, isExtra }, idx) => {
              const ex = exerciseMap.get(re.exerciseId);
              if (!ex) return null;
              const log = dayState.exerciseLogs.find((l) => l.routineExerciseId === re.id);
              const sets = log?.sets ?? [];
              const doneCount = sets.filter((s) => s.completed).length;
              const allDone = sets.length > 0 && doneCount === sets.length;

              return (
                <article
                  key={re.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    allDone
                      ? 'bg-[#141A11] border-[#3F6212]'
                      : 'bg-[#141619] border-[#262A31]'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenExerciseDetail(ex)}
                      className="group relative shrink-0 rounded-xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
                      aria-label={`Ver execução de ${ex.name}`}
                    >
                      <ExerciseAnimation type={ex.animation} compact />
                      <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-[#0C0D0F]/80 flex items-center justify-center text-[#A3E635] group-hover:scale-110 transition-transform">
                        <PlayCircle className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenExerciseDetail(ex)}
                          className="text-left group min-w-0"
                        >
                          <h3 className="text-base font-semibold text-[#F1F3F5] group-hover:text-[#A3E635] transition-colors leading-snug">
                            {idx + 1}. {ex.name}
                          </h3>
                        </button>
                        {isExtra && (
                          <button
                            type="button"
                            onClick={() => onRemoveExtraExercise(selectedDay, re.id)}
                            className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-red-400 hover:bg-red-500/10 shrink-0"
                            aria-label="Remover exercício avulso"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">
                        {ex.muscleGroup} · {re.sets}×{re.reps} · Descanso {re.restSeconds}s
                        {isExtra ? ' · Extra' : ''}
                      </p>
                      {exerciseHistory[ex.id] && (
                        <p className="text-[11px] font-mono-nums text-[#C4C9D4] mt-0.5">
                          Última: {exerciseHistory[ex.id].lastWeightKg > 0 ? `${exerciseHistory[ex.id].lastWeightKg}kg` : '—'} × {exerciseHistory[ex.id].lastReps || '—'}
                          {exerciseHistory[ex.id].bestWeightKg > 0 && (
                            <>
                              {' · '}
                              <span className="text-[#FBBF24] font-semibold">PR {exerciseHistory[ex.id].bestWeightKg}kg</span>
                            </>
                          )}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono-nums">
                        <span className={allDone ? 'text-[#A3E635] font-semibold' : 'text-[#9CA3AF]'}>
                          {doneCount}/{sets.length} séries
                        </span>
                        <button
                          type="button"
                          onClick={() => onStartQuickTimer(re.restSeconds, ex.name)}
                          className="text-[#F97316] hover:text-[#FB923C] inline-flex items-center gap-1 font-sans font-medium"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          {re.restSeconds}s
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleAllSetsForExercise(selectedDay, re.id, !allDone)}
                          className="text-[#D1D5DB] hover:text-[#A3E635] font-sans font-medium"
                        >
                          {allDone ? 'Desmarcar todas' : 'Marcar todas'}
                        </button>
                        {sets.length > 1 && sets.some((s) => s.weightKg.trim() !== '') && (
                          <button
                            type="button"
                            onClick={() => onReplicateWeightForExercise(selectedDay, re.id)}
                            className="text-[#9CA3AF] hover:text-[#F1F3F5] font-sans"
                            title="Copiar a carga preenchida para todas as séries deste exercício"
                          >
                            Replicar carga
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Set Logging Table */}
                  <div className="mt-4 pt-3 border-t border-[#262A31] space-y-2">
                    <div className="grid grid-cols-[36px_1fr_1fr_48px] gap-2 px-1 text-[11px] font-medium text-[#9CA3AF]">
                      <span>Série</span>
                      <span>Carga (kg)</span>
                      <span>Reps</span>
                      <span className="text-center">Feita</span>
                    </div>

                    {sets.map((s, sIdx) => {
                      const prHit = isSetPR(ex.id, s.weightKg, s.reps, s.completed);
                      const isPendingRest =
                        restConfirm?.routineExerciseId === re.id && restConfirm.setIndex === sIdx;
                      return (
                        <div key={s.id} className="space-y-1.5">
                          <div
                            className={`grid grid-cols-[36px_1fr_1fr_48px] gap-2 items-center rounded-xl p-1 transition-colors ${
                              prHit
                                ? 'bg-[#261D0D] border border-[#F59E0B]/40'
                                : s.completed
                                ? 'bg-[#1D2812]/70'
                                : 'bg-[#1A1D22]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => sets.length > 1 && onRemoveSet(selectedDay, re.id, sIdx)}
                              className="font-mono-nums text-xs font-semibold text-[#9CA3AF] hover:text-red-400 h-11 flex items-center justify-center rounded-lg"
                              title={sets.length > 1 ? 'Toque para remover esta série' : `Série ${sIdx + 1}`}
                            >
                              {sIdx + 1}
                            </button>

                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder={exerciseHistory[ex.id]?.lastWeightKg ? String(exerciseHistory[ex.id].lastWeightKg) : '0'}
                              value={s.weightKg}
                              onChange={(e) =>
                                onUpdateSetField(selectedDay, re.id, sIdx, 'weightKg', e.target.value)
                              }
                              aria-label={`Carga em kg da série ${sIdx + 1} de ${ex.name}`}
                              className="w-full h-11 rounded-lg bg-[#0F1114] border border-[#2A2E35] px-2.5 text-center font-mono-nums text-sm font-semibold text-[#F1F3F5] placeholder:text-[#4B5563] focus:outline-none focus:border-[#A3E635]"
                            />

                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder={exerciseHistory[ex.id]?.lastReps || re.reps}
                              value={s.reps}
                              onChange={(e) =>
                                onUpdateSetField(selectedDay, re.id, sIdx, 'reps', e.target.value)
                              }
                              aria-label={`Repetições da série ${sIdx + 1} de ${ex.name}`}
                              className="w-full h-11 rounded-lg bg-[#0F1114] border border-[#2A2E35] px-2.5 text-center font-mono-nums text-sm font-semibold text-[#F1F3F5] placeholder:text-[#4B5563] focus:outline-none focus:border-[#A3E635]"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                if (!s.completed && restWarningActive) {
                                  setRestConfirm({
                                    routineExerciseId: re.id,
                                    setIndex: sIdx,
                                    restSeconds: re.restSeconds,
                                    exerciseName: ex.name,
                                  });
                                  return;
                                }
                                setRestConfirm(null);
                                onToggleSet(selectedDay, re.id, sIdx, re.restSeconds, ex.name);
                              }}
                              aria-label={`Marcar série ${sIdx + 1} de ${ex.name} como concluída`}
                              aria-pressed={s.completed}
                              className={`h-11 w-full rounded-xl flex items-center justify-center border transition-colors ${
                                s.completed
                                  ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                                  : 'bg-[#0F1114] border-[#363B45] text-[#6B7280] hover:border-[#A3E635]'
                              }`}
                            >
                              <Check className="w-5 h-5 stroke-[2.75]" />
                            </button>
                          </div>

                          {prHit && (
                            <p className="text-[11px] font-semibold text-[#FBBF24] flex items-center gap-1 px-2">
                              <Trophy className="w-3.5 h-3.5" />
                              Novo recorde pessoal (PR)!
                            </p>
                          )}

                          {isPendingRest && restWarningActive && (
                            <div className="rounded-xl bg-[#241B0E] border border-[#854D0E] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#FDE68A]">
                              <span className="inline-flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                Descanso ativo ({Math.floor(timerLeft / 60)}:{String(timerLeft % 60).padStart(2, '0')}). Registrar mesmo assim?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setRestConfirm(null)}
                                  className="px-2.5 py-1 rounded-lg bg-[#1C1F24] text-[#F1F3F5] font-medium"
                                >
                                  Aguardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRestConfirm(null);
                                    onToggleSet(selectedDay, re.id, sIdx, re.restSeconds, ex.name);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#F97316] text-[#0C0D0F] font-semibold"
                                >
                                  Confirmar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => onAddSet(selectedDay, re.id)}
                      className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#9CA3AF] hover:text-[#A3E635] hover:bg-[#1C1F24] flex items-center justify-center gap-1.5 transition-colors mt-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar série
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Add Extra Exercise Modal */}
      {showAddExercise && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowAddExercise(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Adicionar exercício ao treino do dia"
        >
          <div
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#262A31]">
              <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                Adicionar a {dayInfo.short}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddExercise(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5]"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pt-3 pb-2 space-y-2.5 border-b border-[#262A31]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar exercício..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] pl-9 pr-3 text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['Todos', ...MUSCLE_GROUPS].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setFilterMuscle(g)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      filterMuscle === g
                        ? 'bg-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-[#22262C]">
              {filteredPickerExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onAddExtraExercise(selectedDay, ex.id);
                    setShowAddExercise(false);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#1C1F24]/70 rounded-xl px-2 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#F1F3F5]">{ex.name}</p>
                    <p className="text-xs text-[#9CA3AF]">
                      {ex.muscleGroup} · {ex.equipment}
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-lg bg-[#A3E635]/15 text-[#A3E635] flex items-center justify-center shrink-0">
                    <Plus className="w-4 h-4" />
                  </span>
                </button>
              ))}
              {filteredPickerExercises.length === 0 && (
                <p className="py-8 text-center text-sm text-[#9CA3AF]">
                  Nenhum exercício encontrado.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Focused Mobile Active Workout Mode */}
      <ActiveWorkoutMode
        open={activeModeOpen}
        day={selectedDay}
        workoutTitle={activeRoutine ? activeRoutine.name : `Treino ${dayInfo.short}`}
        dayState={dayState}
        combinedExercises={combinedExercises}
        exerciseMap={exerciseMap}
        exerciseHistory={exerciseHistory}
        timerActive={timerActive}
        timerRunning={timerRunning}
        timerLeft={timerLeft}
        timerTotal={timerTotal}
        onClose={() => setActiveModeOpen(false)}
        onToggleSet={onToggleSet}
        onUpdateSetField={onUpdateSetField}
        onAddSet={onAddSet}
        onToggleTimerRun={onToggleTimerRun}
        onAdjustTimer={onAdjustTimer}
        onStartTimer={onStartQuickTimer}
        onSkipTimer={onCloseTimer}
        onOpenExerciseDetail={onOpenExerciseDetail}
        onFinishWorkout={() => {
          if (!dayState.completed) onToggleDayComplete(selectedDay);
        }}
      />
    </div>
  );
}
