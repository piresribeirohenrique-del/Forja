import { X, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Exercise } from '../types';
import { ExerciseAnimation } from './ExerciseAnimation';

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
  onDeleteCustom?: (id: string) => void;
}

export function ExerciseDetailModal({ exercise, onClose, onDeleteCustom }: Props) {
  if (!exercise) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={exercise.name}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] shadow-2xl animate-sheet-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#3A404A] mx-auto mt-3 shrink-0" />

        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-[#262A31] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F5] leading-tight">
              {exercise.name}
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              {exercise.muscleGroup} · {exercise.equipment} · {exercise.difficulty}
              {exercise.isCustom ? ' · Personalizado' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1E2228] transition-colors shrink-0"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <ExerciseAnimation type={exercise.animation} showControls />

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#F1F3F5]">Músculos ativados</h3>
            <p className="text-sm text-[#D1D5DB]">
              <span className="text-[#A3E635] font-medium">Principais:</span>{' '}
              {exercise.primaryMuscles.join(', ')}
            </p>
            {exercise.secondaryMuscles.length > 0 && (
              <p className="text-sm text-[#9CA3AF]">
                <span className="text-[#D1D5DB] font-medium">Secundários:</span>{' '}
                {exercise.secondaryMuscles.join(', ')}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F1F3F5]">Execução passo a passo</h3>
            <ol className="space-y-2.5">
              {exercise.instructions.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-[#D1D5DB] leading-relaxed">
                  <span className="font-mono-nums text-xs font-semibold text-[#A3E635] mt-0.5 w-5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {exercise.postureTips.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[#262A31]">
              <h3 className="text-sm font-semibold text-[#F1F3F5] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#F97316]" />
                Dicas de postura e segurança
              </h3>
              <ul className="space-y-1.5">
                {exercise.postureTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#C4C9D4] leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#262A31] flex items-center justify-between gap-3 shrink-0 bg-[#141619]">
          {exercise.isCustom && onDeleteCustom ? (
            <button
              type="button"
              onClick={() => {
                onDeleteCustom(exercise.id);
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Excluir
            </button>
          ) : (
            <span className="text-xs text-[#6B7280]">Disponível offline</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
