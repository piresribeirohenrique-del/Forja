import { useState, useMemo } from 'react';
import { Plus, Trash2, TrendingDown, TrendingUp, Scale, FileDown } from 'lucide-react';
import {
  BodyMeasurement,
  CardioSession,
  DayOfWeek,
  Exercise,
  ExerciseHistoryEntry,
  Goal,
  UserProfile,
  WeeklyDayState,
  WorkoutRoutine,
} from '../types';
import { formatShortDate, generateId, getTodayDateStr } from '../services/storage';
import { generateProgressPdfReport } from '../services/pdfReport';

interface Props {
  measurements: BodyMeasurement[];
  profileWeightKg: number;
  profileHeightCm: number;
  profile: UserProfile;
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  weekSchedule: Record<DayOfWeek, WeeklyDayState>;
  exerciseHistory: Record<string, ExerciseHistoryEntry>;
  cardioLogs: CardioSession[];
  goals: Goal[];
  workoutHistoryCount: number;
  onAddMeasurement: (m: BodyMeasurement) => void;
  onDeleteMeasurement: (id: string) => void;
  onNotify: (msg: string) => void;
}

interface ChartPoint {
  date: string;
  value: number;
}

function SvgEvolutionChart({
  title,
  unit,
  color,
  points,
  emptyText,
}: {
  title: string;
  unit: string;
  color: string;
  points: ChartPoint[];
  emptyText: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-5 flex flex-col justify-between min-h-[210px]">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F1F3F5]">{title}</h3>
          <p className="text-xs text-[#9CA3AF]">Gráfico offline nativo (SVG)</p>
        </div>
        <p className="text-sm text-[#6B7280] text-center py-8">{emptyText}</p>
      </div>
    );
  }

  const width = 460;
  const height = 170;
  const padX = 38;
  const padTop = 20;
  const padBottom = 30;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const range = Math.max(1, rawMax - rawMin);
  const yMin = rawMin - range * 0.2;
  const yMax = rawMax + range * 0.2;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * plotW;
    const y = padTop + plotH - ((p.value - yMin) / (yMax - yMin)) * plotH;
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const firstVal = points[0].value;
  const lastVal = points[points.length - 1].value;
  const delta = lastVal - firstVal;
  const activePoint = selectedIdx !== null && coords[selectedIdx] ? coords[selectedIdx] : coords[coords.length - 1];
  const gradId = `grad-${title.replace(/\W+/g, '').toLowerCase()}`;

  return (
    <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F1F3F5]">{title}</h3>
          <p className="text-xs text-[#9CA3AF] font-mono-nums">
            {formatShortDate(activePoint.date)}: {activePoint.value.toFixed(1)} {unit}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono-nums text-2xl font-bold" style={{ color }}>
            {lastVal.toFixed(1)}
            <span className="text-xs text-[#9CA3AF] font-normal ml-1">{unit}</span>
          </p>
          {points.length > 1 && (
            <p className="text-[11px] font-mono-nums text-[#9CA3AF] inline-flex items-center gap-1 justify-end">
              {delta <= 0 ? (
                <TrendingDown className="w-3 h-3 text-[#A3E635]" />
              ) : (
                <TrendingUp className="w-3 h-3 text-[#F97316]" />
              )}
              {delta > 0 ? '+' : ''}
              {delta.toFixed(1)} {unit}
            </p>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 overflow-visible"
        role="img"
        aria-label={`Gráfico de ${title}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[0, 0.5, 1].map((t) => {
          const gy = padTop + plotH * t;
          const gv = yMax - (yMax - yMin) * t;
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={gy}
                x2={width - padX}
                y2={gy}
                stroke="#262A31"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <text
                x={padX - 6}
                y={gy + 4}
                textAnchor="end"
                fill="#6B7280"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {gv.toFixed(0)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, idx) => (
          <g
            key={idx}
            onClick={() => setSelectedIdx(idx)}
            className="cursor-pointer"
          >
            <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
            <circle
              cx={c.x}
              cy={c.y}
              r={activePoint === c ? 5.5 : 3.5}
              fill={activePoint === c ? '#0C0D0F' : color}
              stroke={color}
              strokeWidth="2.5"
            />
            {(coords.length <= 6 || idx === 0 || idx === coords.length - 1 || idx === selectedIdx) && (
              <text
                x={c.x}
                y={height - 8}
                textAnchor="middle"
                fill="#9CA3AF"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShortDate(c.date)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ProgressView({
  measurements,
  profileWeightKg,
  profileHeightCm,
  profile,
  exercises,
  routines,
  weekSchedule,
  exerciseHistory,
  cardioLogs,
  goals,
  workoutHistoryCount,
  onAddMeasurement,
  onDeleteMeasurement,
  onNotify,
}: Props) {
  const [showForm, setShowForm] = useState(measurements.length === 0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [date, setDate] = useState(getTodayDateStr());
  const [weightKg, setWeightKg] = useState(String(profileWeightKg));
  const [heightCm, setHeightCm] = useState(String(profileHeightCm));
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [abdomenCm, setAbdomenCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [rightArmCm, setRightArmCm] = useState('');
  const [leftArmCm, setLeftArmCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [calfCm, setCalfCm] = useState('');

  const chronological = useMemo(
    () => [...measurements].sort((a, b) => (a.date > b.date ? 1 : -1)),
    [measurements]
  );

  const latest = chronological[chronological.length - 1];
  const previous = chronological.length > 1 ? chronological[chronological.length - 2] : undefined;

  const weightPoints: ChartPoint[] = chronological.map((m) => ({
    date: m.date,
    value: m.weightKg,
  }));

  const waistPoints: ChartPoint[] = chronological
    .filter((m) => typeof m.waistCm === 'number' && m.waistCm > 0)
    .map((m) => ({ date: m.date, value: m.waistCm! }));

  const currentW = latest?.weightKg ?? profileWeightKg;
  const currentH = (latest?.heightCm ?? profileHeightCm) / 100;
  const bmi = currentH > 0 ? currentW / (currentH * currentH) : 0;
  const bmiLabel =
    bmi < 18.5
      ? 'Abaixo do peso'
      : bmi < 25
      ? 'Faixa saudável'
      : bmi < 30
      ? 'Sobrepeso'
      : 'Obesidade';

  const parseOpt = (val: string): number | undefined => {
    const n = parseFloat(val.replace(',', '.'));
    return !Number.isNaN(n) && n > 0 ? n : undefined;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseOpt(weightKg);
    if (!w) return;
    const entry: BodyMeasurement = {
      id: generateId('meas'),
      date,
      weightKg: w,
      heightCm: parseOpt(heightCm),
      bodyFatPct: parseOpt(bodyFatPct),
      waistCm: parseOpt(waistCm),
      abdomenCm: parseOpt(abdomenCm),
      chestCm: parseOpt(chestCm),
      rightArmCm: parseOpt(rightArmCm),
      leftArmCm: parseOpt(leftArmCm),
      thighCm: parseOpt(thighCm),
      calfCm: parseOpt(calfCm),
    };
    onAddMeasurement(entry);
    setShowForm(false);
    setBodyFatPct('');
    setWaistCm('');
    setAbdomenCm('');
    setChestCm('');
    setRightArmCm('');
    setLeftArmCm('');
    setThighCm('');
    setCalfCm('');
    onNotify('Medidas corporais salvas!');
  };

  const compareFields: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
    { key: 'weightKg', label: 'Peso corporal', unit: 'kg' },
    { key: 'bodyFatPct', label: '% Gordura est.', unit: '%' },
    { key: 'waistCm', label: 'Cintura', unit: 'cm' },
    { key: 'abdomenCm', label: 'Abdômen', unit: 'cm' },
    { key: 'chestCm', label: 'Peitoral', unit: 'cm' },
    { key: 'rightArmCm', label: 'Braço direito', unit: 'cm' },
    { key: 'leftArmCm', label: 'Braço esquerdo', unit: 'cm' },
    { key: 'thighCm', label: 'Coxa', unit: 'cm' },
    { key: 'calfCm', label: 'Panturrilha', unit: 'cm' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Evolução e Medidas
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Acompanhe peso, cintura e circunferências com gráficos 100% offline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => {
              setExportingPdf(true);
              try {
                const file = generateProgressPdfReport({
                  profile: { ...profile, weightKg: profileWeightKg, heightCm: profileHeightCm },
                  measurements,
                  exercises,
                  routines,
                  weekSchedule,
                  exerciseHistory,
                  cardioLogs,
                  goals,
                  workoutHistoryCount,
                });
                onNotify(`Relatório PDF salvo: ${file}`);
              } catch {
                onNotify('Não foi possível gerar o PDF neste dispositivo.');
              } finally {
                setExportingPdf(false);
              }
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] disabled:opacity-50 text-[#F1F3F5] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4 text-[#A3E635]" />
            {exportingPdf ? 'Gerando...' : 'Gerar PDF'}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Fechar formulário' : 'Nova medição'}
          </button>
        </div>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">Peso atual</p>
          <p className="font-mono-nums text-2xl font-bold text-[#A3E635] mt-1">
            {currentW.toFixed(1)}
            <span className="text-xs text-[#9CA3AF] font-normal ml-0.5">kg</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">IMC</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F1F3F5] mt-1">
            {bmi.toFixed(1)}
          </p>
          <p className="text-[10px] text-[#9CA3AF] truncate">{bmiLabel}</p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">Cintura</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F97316] mt-1">
            {latest?.waistCm ? latest.waistCm.toFixed(1) : '—'}
            {latest?.waistCm && (
              <span className="text-xs text-[#9CA3AF] font-normal ml-0.5">cm</span>
            )}
          </p>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Registrar nova avaliação física
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-xs text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Peso (kg) *</label>
              <input
                required
                type="text"
                inputMode="decimal"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Altura (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">% Gordura est.</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 16.5"
                value={bodyFatPct}
                onChange={(e) => setBodyFatPct(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Cintura (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 84"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Abdômen (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 87"
                value={abdomenCm}
                onChange={(e) => setAbdomenCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Peitoral (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 102"
                value={chestCm}
                onChange={(e) => setChestCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Braço Dir. (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 36"
                value={rightArmCm}
                onChange={(e) => setRightArmCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Braço Esq. (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 35.5"
                value={leftArmCm}
                onChange={(e) => setLeftArmCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Coxa (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 58"
                value={thighCm}
                onChange={(e) => setThighCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Panturrilha (cm)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 38"
                value={calfCm}
                onChange={(e) => setCalfCm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1F24] text-sm text-[#D1D5DB]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264]"
            >
              Salvar medidas
            </button>
          </div>
        </form>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SvgEvolutionChart
          title="Evolução do Peso"
          unit="kg"
          color="#A3E635"
          points={weightPoints}
          emptyText="Registre sua primeira medição de peso para visualizar o gráfico."
        />
        <SvgEvolutionChart
          title="Evolução da Cintura"
          unit="cm"
          color="#F97316"
          points={waistPoints}
          emptyText="Adicione o campo de cintura nas medições para acompanhar a redução."
        />
      </div>

      {/* Comparison & History */}
      {latest && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5] mb-3">
              Resumo de Medidas
            </h2>
            <div className="divide-y divide-[#22262C]">
              {compareFields.map((f) => {
                const cur = latest[f.key] as number | undefined;
                const prev = previous?.[f.key] as number | undefined;
                if (cur === undefined) return null;
                const diff = prev !== undefined ? cur - prev : null;
                return (
                  <div key={f.key} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="text-[#C4C9D4]">{f.label}</span>
                    <div className="flex items-center gap-3 font-mono-nums">
                      {diff !== null && (
                        <span
                          className={`text-xs ${
                            diff === 0 ? 'text-[#6B7280]' : diff > 0 ? 'text-[#F97316]' : 'text-[#A3E635]'
                          }`}
                        >
                          {diff > 0 ? '+' : ''}
                          {diff.toFixed(1)}
                        </span>
                      )}
                      <span className="font-semibold text-[#F1F3F5] w-16 text-right">
                        {cur.toFixed(1)} {f.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5] mb-3">
              Registros Salvos ({chronological.length})
            </h2>
            <ul className="divide-y divide-[#22262C] max-h-[300px] overflow-y-auto">
              {[...chronological].reverse().map((m) => (
                <li key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono-nums text-sm font-semibold text-[#F1F3F5]">
                      {m.weightKg.toFixed(1)} kg
                      {m.waistCm ? ` · Cintura ${m.waistCm} cm` : ''}
                      {m.bodyFatPct ? ` · ${m.bodyFatPct}% GC` : ''}
                    </p>
                    <p className="text-xs text-[#9CA3AF] font-mono-nums">
                      {formatShortDate(m.date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMeasurement(m.id)}
                    className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[#6B7280] hover:text-red-400 hover:bg-red-500/10"
                    aria-label="Excluir registro"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!latest && !showForm && (
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-8 text-center">
          <Scale className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
          <p className="text-sm text-[#D1D5DB]">Comece registrando sua primeira avaliação física.</p>
        </div>
      )}
    </div>
  );
}
