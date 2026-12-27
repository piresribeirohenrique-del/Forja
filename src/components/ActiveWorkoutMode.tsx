import { useState, useMemo } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Timer,
  Pause,
  Play,
  Plus,
  Minus,
  Trophy,
  AlertTriangle,
  PlayCircle,
  SkipForward,
} from 'lucide-react';
import {
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  RoutineExercise,
  WeeklyDayState,
} from '../types';
import { calculateEpley1RM } from '../services/storage';
import { ExerciseAnimation } from './ExerciseAnimation';

interface Props {
  open: boolean;
  day: DayOfWeek;
  workoutTitle: string;
  dayState: WeeklyDayState;
  combinedExercises: { re: RoutineExercise; isExtra: boolean }[];
  exerciseMap: Map<string, Exercise>;
  exerciseHistory: Record<string, ExerciseHistoryEntry>;
  timerActive: boolean;
  timerRunning: boolean;
  timerLeft: number;
  timerTotal: number;
  onClose: () => void;
  onToggleSet: (day: DayOfWeek, routineExerciseId: string, setIndex: number, restSeconds: number, exerciseName: string) => void;
  onUpdateSetField: (day: DayOfWeek, routineExerciseId: string, setIndex: number, field: 'weightKg' | 'reps', value: string) => void;
  onAddSet: (day: DayOfWeek, routineExerciseId: string) => void;
  onToggleTimerRun: () => void;
  onAdjustTimer: (delta: number) => void;
  onStartTimer: (seconds: number, label: string) => void;
  onSkipTimer: () => void;
  onOpenExerciseDetail: (ex: Exercise) => void;
  onFinishWorkout: () => void;
}

export function ActiveWorkoutMode({
  open,
  day,
  workoutTitle,
  dayState,
  combinedExercises,
  exerciseMap,
  exerciseHistory,
  timerActive,
  timerRunning,
  timerLeft,
  timerTotal,
  onClose,
  onToggleSet,
  onUpdateSetField,
  onAddSet,
  onToggleTimerRun,
  onAdjustTimer,
  onStartTimer,
  onSkipTimer,
  onOpenExerciseDetail,
  onFinishWorkout,
}: Props) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [pendingRestConfirm, setPendingRestConfirm] = useState<{ setIndex: number } | null>(null);

  const safeIdx = Math.min(currentIdx, Math.max(0, combinedExercises.length - 1));
  const currentItem = combinedExercises[safeIdx];
  const ex = currentItem ? exerciseMap.get(currentItem.re.exerciseId) : undefined;

  const overallStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const item of combinedExercises) {
      const log = dayState.exerciseLogs.find((l) => l.routineExerciseId === item.re.id);
      const sets = log?.sets ?? [];
      total += sets.length;
      done += sets.filter((s) => s.completed).length;
    }
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [combinedExercises, dayState.exerciseLogs]);

  if (!open || !currentItem || !ex) return null;

  const log = dayState.exerciseLogs.find((l) => l.routineExerciseId === currentItem.re.id);
  const sets = log?.sets ?? [];
  const history = exerciseHistory[ex.id];
  const restWarningActive = timerActive && timerRunning && timerLeft > 5;

  const formatTimer = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const progressRatio = timerTotal > 0 ? Math.max(0, Math.min(1, timerLeft / timerTotal)) : 0;

  const isSetPR = (weightStr: string, repsStr: string, completed: boolean) => {
    if (!completed) return false;
    const w = parseFloat(weightStr.replace(',', '.')) || 0;
    const r = parseInt(repsStr, 10) || 0;
    if (w <= 0 || r <= 0) return false;
    if (!history || history.best1RM <= 0) return false;
    const e1rm = calculateEpley1RM(w, r);
    return e1rm > history.best1RM + 0.05 || w > history.bestWeightKg;
  };

  const handleSetToggleClick = (setIndex: number, alreadyCompleted: boolean) => {
    if (!alreadyCompleted && restWarningActive) {
      setPendingRestConfirm({ setIndex });
      return;
    }
    setPendingRestConfirm(null);
    onToggleSet(day, currentItem.re.id, setIndex, currentItem.re.restSeconds, ex.name);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0C0D0F] text-[#F1F3F5] flex flex-col pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label="Modo Treino Ativo"
    >
      {/* Top Focus Header */}
      <header className="px-4 py-3 border-b border-[#22262C] bg-[#0C0D0F] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-3 rounded-xl bg-[#16191E] border border-[#262A31] text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            Sair
          </button>
          <div className="text-center min-w-0">
            <p className="text-[11px] font-medium text-[#A3E635] truncate">{workoutTitle}</p>
            <p className="font-mono-nums text-xs text-[#9CA3AF]">
              Exercício {safeIdx + 1} de {combinedExercises.length} · {overallStats.done}/{overallStats.total} séries
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onFinishWorkout();
              onClose();
            }}
            className="min-h-[42px] px-3 rounded-xl bg-[#A3E635]/15 border border-[#4D7C0F] text-xs font-semibold text-[#A3E635]"
          >
            Finalizar
          </button>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#1C1F24] overflow-hidden">
          <div
            className="h-full bg-[#A3E635] rounded-full transition-[width] duration-300"
            style={{ width: `${overallStats.pct}%` }}
          />
        </div>
      </header>

      {/* Main Active Exercise Canvas */}
      <main className="flex-1 overflow-y-auto px-4 py-5 space-y-5 max-w-xl w-full mx-auto">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={() => onOpenExerciseDetail(ex)}
            className="relative shrink-0 rounded-2xl overflow-hidden border border-[#262A31]"
            aria-label={`Ver execução de ${ex.name}`}
          >
            <ExerciseAnimation type={ex.animation} compact />
            <span className="absolute bottom-1 right-1 w-6 h-6 rounded-md bg-[#0C0D0F]/85 flex items-center justify-center text-[#A3E635]">
              <PlayCircle className="w-4 h-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs text-[#9CA3AF]">
              {ex.muscleGroup} · {currentItem.re.sets}×{currentItem.re.reps} · Descanso {currentItem.re.restSeconds}s
            </p>
            <h1 className="font-display text-3xl font-bold text-[#F1F3F5] leading-tight">
              {ex.name}
            </h1>
            {history ? (
              <p className="text-xs font-mono-nums text-[#C4C9D4] pt-0.5">
                Última: <span className="text-[#F1F3F5] font-semibold">{history.lastWeightKg > 0 ? `${history.lastWeightKg}kg` : '—'} × {history.lastReps || '—'}</span>
                {history.bestWeightKg > 0 && (
                  <>
                    {' · '}
                    <span className="text-[#F97316] font-semibold">PR {history.bestWeightKg}kg</span>
                  </>
                )}
              </p>
            ) : (
              <p className="text-[11px] text-[#6B7280]">
                Primeira vez registrando este exercício — preencha sua carga base.
              </p>
            )}
          </div>
        </div>

        {/* Inline Rest Validation Prompt */}
        {pendingRestConfirm && restWarningActive && (
          <div className="rounded-2xl bg-[#241B0E] border border-[#854D0E] p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5 text-xs text-[#FDE68A]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Seu descanso ainda está rodando (<strong className="font-mono-nums">{formatTimer(timerLeft)}</strong> restantes). Deseja registrar a série {pendingRestConfirm.setIndex + 1} mesmo assim?
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingRestConfirm(null)}
                className="flex-1 min-h-[40px] rounded-xl bg-[#1C1F24] text-xs font-semibold text-[#F1F3F5]"
              >
                Aguardar descanso
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = pendingRestConfirm.setIndex;
                  setPendingRestConfirm(null);
                  onToggleSet(day, currentItem.re.id, idx, currentItem.re.restSeconds, ex.name);
                }}
                className="flex-1 min-h-[40px] rounded-xl bg-[#F97316] text-xs font-semibold text-[#0C0D0F]"
              >
                Registrar mesmo assim
              </button>
            </div>
          </div>
        )}

        {/* Large Touch Set List */}
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 space-y-2.5">
          <div className="grid grid-cols-[36px_1fr_1fr_64px] gap-2.5 px-1 text-[11px] font-medium text-[#9CA3AF]">
            <span>#</span>
            <span>Carga (kg)</span>
            <span>Reps</span>
            <span className="text-center">Feita</span>
          </div>

          {sets.map((s, sIdx) => {
            const prHit = isSetPR(s.weightKg, s.reps, s.completed);
            return (
              <div
                key={s.id}
                className={`rounded-xl p-1.5 space-y-1 transition-colors ${
                  prHit
                    ? 'bg-[#261D0D] border border-[#F59E0B]/50'
                    : s.completed
                    ? 'bg-[#1D2812]/80 border border-[#3F6212]'
                    : 'bg-[#1A1D22] border border-transparent'
                }`}
              >
                <div className="grid grid-cols-[36px_1fr_1fr_64px] gap-2.5 items-center">
                  <span className="font-mono-nums text-sm font-bold text-[#9CA3AF] text-center">
                    {sIdx + 1}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={history?.lastWeightKg ? String(history.lastWeightKg) : '0'}
                    value={s.weightKg}
                    onChange={(e) =>
                      onUpdateSetField(day, currentItem.re.id, sIdx, 'weightKg', e.target.value)
                    }
                    className="w-full h-12 rounded-xl bg-[#0F1114] border border-[#2A2E35] text-center font-mono-nums text-base font-bold text-[#F1F3F5] placeholder:text-[#4B5563] focus:outline-none focus:border-[#A3E635]"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={history?.lastReps || currentItem.re.reps}
                    value={s.reps}
                    onChange={(e) =>
                      onUpdateSetField(day, currentItem.re.id, sIdx, 'reps', e.target.value)
                    }
                    className="w-full h-12 rounded-xl bg-[#0F1114] border border-[#2A2E35] text-center font-mono-nums text-base font-bold text-[#F1F3F5] placeholder:text-[#4B5563] focus:outline-none focus:border-[#A3E635]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSetToggleClick(sIdx, s.completed)}
                    aria-pressed={s.completed}
                    className={`h-12 w-full rounded-xl flex items-center justify-center border transition-colors ${
                      s.completed
                        ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#0F1114] border-[#363B45] text-[#6B7280] hover:border-[#A3E635]'
                    }`}
                  >
                    <Check className="w-6 h-6 stroke-[3]" />
                  </button>
                </div>
                {prHit && (
                  <p className="text-[11px] font-semibold text-[#FBBF24] flex items-center gap-1 px-2 pb-0.5">
                    <Trophy className="w-3.5 h-3.5" />
                    Novo recorde pessoal (PR) neste exercício!
                  </p>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onAddSet(day, currentItem.re.id)}
            className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#C4C9D4] flex items-center justify-center gap-1.5 mt-2"
          >
            <Plus className="w-4 h-4 text-[#A3E635]" />
            Adicionar série extra
          </button>
        </section>

        {/* Built-in Integrated Rest Timer Control */}
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Timer className={`w-4 h-4 ${timerLeft === 0 && timerActive ? 'text-[#F97316]' : 'text-[#A3E635]'}`} />
              <span className="text-xs font-semibold text-[#E5E7EB]">
                {timerActive
                  ? timerLeft === 0
                    ? 'Descanso concluído — hora da próxima série!'
                    : 'Timer de descanso ativo'
                  : 'Descanso'}
              </span>
            </div>
            <span className="font-mono-nums text-xl font-bold text-[#F1F3F5]">
              {timerActive ? formatTimer(timerLeft) : formatTimer(currentItem.re.restSeconds)}
            </span>
          </div>
          {timerActive && (
            <div className="w-full h-1.5 rounded-full bg-[#23272E] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  timerLeft === 0 ? 'bg-[#F97316]' : 'bg-[#A3E635]'
                }`}
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
          )}
          <div className="flex items-center gap-2">
            {timerActive ? (
              <>
                <button
                  type="button"
                  onClick={() => onAdjustTimer(-15)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1C1F24] text-xs font-mono-nums text-[#E5E7EB] flex items-center gap-1"
                >
                  <Minus className="w-3.5 h-3.5" />15s
                </button>
                <button
                  type="button"
                  onClick={onToggleTimerRun}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {timerLeft === 0 ? 'Repetir' : timerRunning ? 'Pausar' : 'Continuar'}
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustTimer(15)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1C1F24] text-xs font-mono-nums text-[#E5E7EB] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />15s
                </button>
                <button
                  type="button"
                  onClick={onSkipTimer}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1C1F24] text-xs text-[#9CA3AF]"
                  aria-label="Pular descanso"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onStartTimer(currentItem.re.restSeconds, ex.name)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#F97316] flex items-center justify-center gap-2"
              >
                <Timer className="w-4 h-4" />
                Iniciar descanso ({currentItem.re.restSeconds}s)
              </button>
            )}
          </div>
        </section>
      </main>

      {/* Bottom Prev / Next Exercise Bar */}
      <footer className="px-4 py-3 border-t border-[#22262C] bg-[#0C0D0F] shrink-0">
        <div className="max-w-xl mx-auto grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => {
              setPendingRestConfirm(null);
              setCurrentIdx((i) => Math.max(0, i - 1));
            }}
            className="min-h-[48px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] text-sm font-semibold text-[#F1F3F5] flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingRestConfirm(null);
              if (safeIdx < combinedExercises.length - 1) {
                setCurrentIdx((i) => i + 1);
              } else {
                onFinishWorkout();
                onClose();
              }
            }}
            className="min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-sm font-semibold flex items-center justify-center gap-1.5"
          >
            {safeIdx < combinedExercises.length - 1 ? (
              <>
                Próximo exercício
                <ChevronRight className="w-4 h-4" />
              </>
            ) : (
              <>
                Concluir treino
                <Check className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
