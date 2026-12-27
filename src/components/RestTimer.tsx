import { Pause, Play, X, Plus, Minus, SkipForward } from 'lucide-react';

interface Props {
  active: boolean;
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
  exerciseName?: string;
  onToggleRun: () => void;
  onAdjust: (delta: number) => void;
  onSetDuration: (seconds: number) => void;
  onClose: () => void;
}

const PRESETS = [45, 60, 90, 120, 180];

export function RestTimer({
  active,
  secondsLeft,
  totalSeconds,
  running,
  exerciseName,
  onToggleRun,
  onAdjust,
  onSetDuration,
  onClose,
}: Props) {
  if (!active) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const finished = secondsLeft === 0;

  return (
    <div
      className="fixed left-3 right-3 sm:left-auto sm:right-6 bottom-[82px] lg:bottom-6 z-40 sm:w-[370px] rounded-2xl bg-[#181B20]/95 backdrop-blur-md border border-[#A3E635]/45 shadow-2xl shadow-black/50 p-3.5 animate-sheet-up"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3.5">
        <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
            <circle cx="28" cy="28" r={radius} fill="none" stroke="#262A31" strokeWidth="4" />
            <circle
              cx="28"
              cy="28"
              r={radius}
              fill="none"
              stroke={finished ? '#F97316' : '#A3E635'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <span className="absolute font-mono-nums text-sm font-bold text-[#F1F3F5]">
            {formatted}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#A3E635]">
              {finished ? 'Descanso concluído!' : 'Timer de Descanso'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[32px] min-h-[32px] -mr-1.5 flex items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#262A31]"
              aria-label="Fechar cronômetro"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {exerciseName && (
            <p className="text-xs text-[#9CA3AF] truncate">{exerciseName}</p>
          )}
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAdjust(-15)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#23272E] hover:bg-[#2E333C] text-xs font-mono-nums text-[#E5E7EB] flex items-center gap-0.5 transition-colors"
              aria-label="Diminuir 15 segundos"
            >
              <Minus className="w-3 h-3" />15s
            </button>
            <button
              type="button"
              onClick={onToggleRun}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {finished ? 'Repetir' : running ? 'Pausar' : 'Continuar'}
            </button>
            <button
              type="button"
              onClick={() => onAdjust(15)}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#23272E] hover:bg-[#2E333C] text-xs font-mono-nums text-[#E5E7EB] flex items-center gap-0.5 transition-colors"
              aria-label="Adicionar 15 segundos"
            >
              <Plus className="w-3 h-3" />15s
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] px-2 rounded-lg text-xs text-[#9CA3AF] hover:text-[#F1F3F5] flex items-center gap-1 ml-auto"
              title="Pular descanso"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-2.5 pt-2.5 border-t border-[#262A31] flex items-center gap-1.5 overflow-x-auto">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onSetDuration(p)}
            className={`min-h-[30px] px-2.5 rounded-md font-mono-nums text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              totalSeconds === p
                ? 'bg-[#A3E635]/20 text-[#A3E635]'
                : 'bg-[#20242A] text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            {p >= 60 ? `${p / 60 === Math.floor(p / 60) ? `${p / 60}min` : `${p}s`}` : `${p}s`}
          </button>
        ))}
      </div>
    </div>
  );
}
