import { useState, useMemo } from 'react';
import { Flame, Clock, Trash2, Plus, Activity } from 'lucide-react';
import { CardioIntensity, CardioSession, CardioType } from '../types';
import { CARDIO_PRESETS } from '../data/exercises';
import { formatShortDate, generateId, getTodayDateStr } from '../services/storage';

interface Props {
  cardioLogs: CardioSession[];
  currentWeightKg: number;
  onAddCardio: (session: CardioSession) => void;
  onDeleteCardio: (id: string) => void;
  onNotify: (msg: string) => void;
}

const INTENSITY_LABELS: { id: CardioIntensity; label: string; hint: string }[] = [
  { id: 'leve', label: 'Leve', hint: 'Conversação fácil' },
  { id: 'moderada', label: 'Moderada', hint: 'Respiração firme' },
  { id: 'intensa', label: 'Intensa', hint: 'Esforço alto' },
];

export function CardioView({
  cardioLogs,
  currentWeightKg,
  onAddCardio,
  onDeleteCardio,
  onNotify,
}: Props) {
  const [selectedType, setSelectedType] = useState<CardioType>('esteira-caminhada');
  const [intensity, setIntensity] = useState<CardioIntensity>('moderada');
  const [durationMin, setDurationMin] = useState('30');
  const [weightOverride, setWeightOverride] = useState(String(currentWeightKg));
  const [distanceKm, setDistanceKm] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [notes, setNotes] = useState('');

  const preset = CARDIO_PRESETS.find((p) => p.id === selectedType) ?? CARDIO_PRESETS[0];
  const met = preset.mets[intensity];
  const effectiveWeight = Math.max(20, parseFloat(weightOverride.replace(',', '.')) || currentWeightKg);
  const mins = Math.max(1, parseFloat(durationMin) || 0);
  // Standard MET formula: kcal = MET × weight(kg) × duration(hours)
  const estimatedKcal = Math.round(met * effectiveWeight * (mins / 60));
  const kcalPerMin = mins > 0 ? (estimatedKcal / mins).toFixed(1) : '0.0';

  const weeklyTotals = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    const cutoff = sevenDaysAgo.toISOString().slice(0, 10);
    const recent = cardioLogs.filter((c) => c.date >= cutoff);
    return {
      sessions: recent.length,
      minutes: recent.reduce((acc, c) => acc + c.durationMin, 0),
      kcal: recent.reduce((acc, c) => acc + c.calories, 0),
    };
  }, [cardioLogs]);

  const handleSelectPreset = (id: CardioType) => {
    setSelectedType(id);
    const p = CARDIO_PRESETS.find((x) => x.id === id);
    if (p) setDurationMin(String(p.defaultMinutes));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mins <= 0) return;
    const session: CardioSession = {
      id: generateId('cardio'),
      date,
      type: selectedType,
      intensity,
      durationMin: Math.round(mins),
      weightKg: effectiveWeight,
      met,
      calories: estimatedKcal,
      distanceKm: distanceKm ? parseFloat(distanceKm.replace(',', '.')) || undefined : undefined,
      notes: notes.trim() || undefined,
    };
    onAddCardio(session);
    setDistanceKm('');
    setNotes('');
    onNotify(`Cardio registrado: ~${estimatedKcal} kcal`);
  };

  const sortedLogs = useMemo(
    () => [...cardioLogs].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [cardioLogs]
  );

  return (
    <div className="space-y-5">
      {/* Weekly Summary Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">Kcal (7 dias)</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F97316] mt-1">
            {weeklyTotals.kcal.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">Minutos (7 dias)</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F1F3F5] mt-1">
            {weeklyTotals.minutes}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-xs text-[#9CA3AF]">Sessões</p>
          <p className="font-mono-nums text-2xl font-bold text-[#A3E635] mt-1">
            {weeklyTotals.sessions}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Calculator */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-4"
        >
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
              Registrar Cardio
            </h1>
            <p className="text-xs text-[#9CA3AF]">
              Cálculo offline automático pela fórmula MET × peso (kg) × tempo (h).
            </p>
          </div>

          {/* Activity Picker */}
          <div>
            <p className="text-xs font-medium text-[#9CA3AF] mb-2">Modalidade</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CARDIO_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    selectedType === p.id
                      ? 'bg-[#F97316]/15 border-[#F97316] text-[#F1F3F5]'
                      : 'bg-[#1C1F24] border-[#262A31] text-[#C4C9D4] hover:border-[#3A404A]'
                  }`}
                >
                  <p className="text-xs font-semibold leading-tight">{p.label}</p>
                  <p className="font-mono-nums text-[10px] text-[#9CA3AF] mt-0.5">
                    {p.mets[intensity].toFixed(1)} MET
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Intensity */}
          <div>
            <p className="text-xs font-medium text-[#9CA3AF] mb-2">Intensidade</p>
            <div className="grid grid-cols-3 gap-2">
              {INTENSITY_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIntensity(item.id)}
                  className={`min-h-[48px] px-2 rounded-xl border text-center transition-colors ${
                    intensity === item.id
                      ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                      : 'bg-[#1C1F24] border-[#262A31] text-[#D1D5DB]'
                  }`}
                >
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p
                    className={`text-[10px] ${
                      intensity === item.id ? 'text-[#0C0D0F]/75' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {item.hint}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Duração (min)</label>
              <input
                type="number"
                min={1}
                max={300}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-[#F1F3F5] focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Peso base (kg)</label>
              <input
                type="text"
                inputMode="decimal"
                value={weightOverride}
                onChange={(e) => setWeightOverride(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-[#F1F3F5] focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs text-[#9CA3AF] mb-1">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-xs text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Distância (km, opc.)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 3.5"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9CA3AF] mb-1">Observação (opc.)</label>
              <input
                type="text"
                placeholder="Ex: inclinação 8%, pós-treino"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              />
            </div>
          </div>

          {/* Live Calorie Readout */}
          <div className="rounded-xl bg-[#1B1712] border border-[#F97316]/40 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#FDBA74] font-medium">Estimativa de gasto energético</p>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5 font-mono-nums">
                {met.toFixed(1)} MET · {kcalPerMin} kcal/min · {effectiveWeight} kg
              </p>
            </div>
            <div className="flex items-baseline gap-1 shrink-0">
              <Flame className="w-5 h-5 text-[#F97316] self-center mr-0.5" />
              <span className="font-mono-nums text-3xl font-bold text-[#F1F3F5]">
                {estimatedKcal}
              </span>
              <span className="text-xs text-[#9CA3AF]">kcal</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0C0D0F] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Salvar sessão de cardio
          </button>
        </form>

        {/* History List */}
        <section className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#F1F3F5]">
              Histórico de Cardio
            </h2>
            <span className="font-mono-nums text-xs text-[#9CA3AF]">
              {cardioLogs.length} registros
            </span>
          </div>

          {sortedLogs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Activity className="w-8 h-8 text-[#4B5563] mx-auto" />
              <p className="text-sm font-medium text-[#D1D5DB]">
                Nenhuma sessão registrada ainda
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Use a calculadora ao lado para salvar seu primeiro cardio e acompanhar seu gasto semanal.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#22262C]">
              {sortedLogs.map((log) => {
                const info = CARDIO_PRESETS.find((p) => p.id === log.type);
                return (
                  <li key={log.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                        {info?.label ?? log.type}
                      </p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{formatShortDate(log.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {log.durationMin} min
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{log.intensity}</span>
                        {log.distanceKm ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{log.distanceKm} km</span>
                          </>
                        ) : null}
                      </p>
                      {log.notes && (
                        <p className="text-xs text-[#6B7280] mt-0.5 truncate">{log.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-mono-nums text-base font-bold text-[#F97316]">
                          {log.calories}
                        </p>
                        <p className="text-[10px] text-[#9CA3AF] font-mono-nums">
                          kcal · {log.met.toFixed(1)} MET
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCardio(log.id)}
                        className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[#6B7280] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        aria-label="Remover sessão"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
