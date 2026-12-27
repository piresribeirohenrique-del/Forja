import { useState } from 'react';
import { Plus, Trash2, Target, CheckCircle2, Calculator } from 'lucide-react';
import { Goal, GoalCategory } from '../types';
import { calculateEpley1RM, generateId, getTodayDateStr } from '../services/storage';

interface Props {
  goals: Goal[];
  currentWeightKg: number;
  latestWaistCm?: number;
  weeklyWorkoutsDone: number;
  weeklyCardioKcal: number;
  onAddGoal: (g: Goal) => void;
  onUpdateGoalValue: (id: string, value: number) => void;
  onDeleteGoal: (id: string) => void;
  onNotify: (msg: string) => void;
}

const GOAL_TEMPLATES: {
  title: string;
  category: GoalCategory;
  direction: 'increase' | 'decrease';
  unit: string;
  defaultTarget: number;
}[] = [
  { title: 'Atingir 95 kg', category: 'weight', direction: 'increase', unit: 'kg', defaultTarget: 95 },
  { title: 'Reduzir 5 cm de cintura', category: 'waist', direction: 'decrease', unit: 'cm', defaultTarget: 80 },
  { title: 'Treinar 4x por semana', category: 'weekly-workouts', direction: 'increase', unit: 'treinos/sem', defaultTarget: 4 },
  { title: 'Queimar 1500 kcal/sem no cardio', category: 'weekly-cardio-kcal', direction: 'increase', unit: 'kcal/sem', defaultTarget: 1500 },
];

export function GoalsView({
  goals,
  currentWeightKg,
  latestWaistCm,
  weeklyWorkoutsDone,
  weeklyCardioKcal,
  onAddGoal,
  onUpdateGoalValue,
  onDeleteGoal,
  onNotify,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('weight');
  const [direction, setDirection] = useState<'increase' | 'decrease'>('decrease');
  const [startValue, setStartValue] = useState(String(currentWeightKg));
  const [targetValue, setTargetValue] = useState('');
  const [unit, setUnit] = useState('kg');

  // Embedded quick 1RM calculator (Epley)
  const [rmWeight, setRmWeight] = useState('80');
  const [rmReps, setRmReps] = useState('8');
  const est1RM = calculateEpley1RM(
    parseFloat(rmWeight.replace(',', '.')) || 0,
    parseInt(rmReps, 10) || 0
  );

  const resolveCurrentValue = (g: Goal): number => {
    switch (g.category) {
      case 'weight':
        return currentWeightKg;
      case 'waist':
        return latestWaistCm ?? g.currentValue;
      case 'weekly-workouts':
        return weeklyWorkoutsDone;
      case 'weekly-cardio-kcal':
        return weeklyCardioKcal;
      default:
        return g.currentValue;
    }
  };

  const computeProgressPct = (g: Goal, current: number): number => {
    if (g.category === 'weekly-workouts' || g.category === 'weekly-cardio-kcal') {
      return g.targetValue > 0 ? Math.min(100, Math.max(0, Math.round((current / g.targetValue) * 100))) : 0;
    }
    if (g.direction === 'decrease') {
      const totalToLose = g.startValue - g.targetValue;
      if (totalToLose <= 0) return current <= g.targetValue ? 100 : 0;
      const lost = g.startValue - current;
      return Math.min(100, Math.max(0, Math.round((lost / totalToLose) * 100)));
    }
    const totalToGain = g.targetValue - g.startValue;
    if (totalToGain <= 0) return current >= g.targetValue ? 100 : 0;
    const gained = current - g.startValue;
    return Math.min(100, Math.max(0, Math.round((gained / totalToGain) * 100)));
  };

  const handleCategoryChange = (cat: GoalCategory) => {
    setCategory(cat);
    if (cat === 'weight') {
      setUnit('kg');
      setStartValue(String(currentWeightKg));
    } else if (cat === 'waist') {
      setUnit('cm');
      setDirection('decrease');
      setStartValue(String(latestWaistCm ?? 90));
    } else if (cat === 'weekly-workouts') {
      setUnit('treinos/sem');
      setDirection('increase');
      setStartValue('0');
      setTargetValue('4');
    } else if (cat === 'weekly-cardio-kcal') {
      setUnit('kcal/sem');
      setDirection('increase');
      setStartValue('0');
      setTargetValue('1200');
    } else {
      setUnit('un');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = parseFloat(targetValue.replace(',', '.'));
    const s = parseFloat(startValue.replace(',', '.')) || 0;
    if (!title.trim() || Number.isNaN(t)) return;
    const goal: Goal = {
      id: generateId('goal'),
      title: title.trim(),
      category,
      direction,
      startValue: s,
      currentValue: s,
      targetValue: t,
      unit: unit.trim() || 'un',
      createdAt: getTodayDateStr(),
    };
    onAddGoal(goal);
    setTitle('');
    setTargetValue('');
    setShowForm(false);
    onNotify(`Meta "${goal.title}" criada!`);
  };

  const applyTemplate = (tpl: (typeof GOAL_TEMPLATES)[number]) => {
    setShowForm(true);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setDirection(tpl.direction);
    setUnit(tpl.unit);
    if (tpl.category === 'weight') {
      setStartValue(String(currentWeightKg));
      setTargetValue(String(tpl.defaultTarget));
    } else if (tpl.category === 'waist') {
      const base = latestWaistCm ?? 88;
      setStartValue(String(base));
      setTargetValue(String(Math.max(55, Math.round(base - 5))));
    } else {
      setStartValue('0');
      setTargetValue(String(tpl.defaultTarget));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Suas Metas
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Metas de peso, cintura, treinos e cardio atualizam automaticamente com seus registros.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Fechar' : 'Nova meta'}
        </button>
      </div>

      {/* Quick Presets */}
      {!showForm && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {GOAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#141619] border border-[#262A31] hover:border-[#A3E635]/60 text-xs font-medium text-[#D1D5DB] whitespace-nowrap shrink-0 transition-colors"
            >
              + {tpl.title}
            </button>
          ))}
        </div>
      )}

      {/* Goal Creator Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">Criar nova meta</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9CA3AF] mb-1">Descrição da meta *</label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Atingir 95 kg, Reduzir 5 cm de cintura..."
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Categoria (vínculo automático)</label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as GoalCategory)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              >
                <option value="weight">Peso corporal (kg)</option>
                <option value="waist">Medida da cintura (cm)</option>
                <option value="weekly-workouts">Frequência semanal de treinos</option>
                <option value="weekly-cardio-kcal">Cardio semanal (kcal)</option>
                <option value="custom">Meta personalizada (manual)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Direção</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'increase' | 'decrease')}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              >
                <option value="increase">Aumentar até o alvo</option>
                <option value="decrease">Reduzir até o alvo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Valor inicial</label>
              <input
                type="text"
                inputMode="decimal"
                value={startValue}
                onChange={(e) => setStartValue(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Alvo *</label>
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-[#F1F3F5]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Unidade</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
                />
              </div>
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
              Criar meta
            </button>
          </div>
        </form>
      )}

      {/* Goals + 1RM Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          {goals.length === 0 ? (
            <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-8 text-center">
              <Target className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
              <p className="text-sm text-[#D1D5DB]">Nenhuma meta ativa.</p>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Escolha um atalho acima ou toque em "Nova meta".
              </p>
            </div>
          ) : (
            goals.map((g) => {
              const current = resolveCurrentValue(g);
              const pct = computeProgressPct(g, current);
              const done = pct >= 100;
              return (
                <article
                  key={g.id}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
                    done
                      ? 'bg-[#141A11] border-[#4D7C0F]'
                      : 'bg-[#141619] border-[#262A31]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#F1F3F5] flex items-center gap-2">
                        {done && <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0" />}
                        <span className="truncate">{g.title}</span>
                      </h3>
                      <p className="text-xs text-[#9CA3AF] font-mono-nums mt-0.5">
                        Atual: {current.toLocaleString('pt-BR')} {g.unit} · Meta: {g.targetValue.toLocaleString('pt-BR')} {g.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-nums text-lg font-bold ${
                          done ? 'text-[#A3E635]' : 'text-[#F1F3F5]'
                        }`}
                      >
                        {pct}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(g.id)}
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6B7280] hover:text-red-400 hover:bg-red-500/10"
                        aria-label={`Excluir meta ${g.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-[#23272E] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        done ? 'bg-[#A3E635]' : g.category === 'weekly-cardio-kcal' ? 'bg-[#F97316]' : 'bg-[#A3E635]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {g.category === 'custom' && (
                    <div className="flex items-center gap-2 pt-1">
                      <label className="text-xs text-[#9CA3AF]">Atualizar progresso:</label>
                      <input
                        type="number"
                        value={g.currentValue}
                        onChange={(e) =>
                          onUpdateGoalValue(g.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-24 min-h-[36px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2 font-mono-nums text-xs text-[#F1F3F5]"
                      />
                      <span className="text-xs text-[#9CA3AF]">{g.unit}</span>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Quick 1RM Calculator (Epley) */}
        <section className="lg:col-span-5 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1C1F24] text-[#A3E635] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                Calculadora de 1RM (Epley)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Estime sua repetição máxima: Peso × (1 + Reps ÷ 30)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Carga levantada (kg)</label>
              <input
                type="text"
                inputMode="decimal"
                value={rmWeight}
                onChange={(e) => setRmWeight(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-base font-bold text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Repetições feitas</label>
              <input
                type="number"
                min={1}
                max={30}
                value={rmReps}
                onChange={(e) => setRmReps(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-base font-bold text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1F24] p-4 flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF]">1RM Estimado</span>
            <span className="font-mono-nums text-3xl font-bold text-[#A3E635]">
              {est1RM.toFixed(1)}
              <span className="text-xs text-[#9CA3AF] font-normal ml-1">kg</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono-nums">
            {[90, 85, 80, 75, 70, 60].map((pct) => (
              <div key={pct} className="rounded-xl bg-[#1A1D22] p-2.5">
                <p className="text-[10px] text-[#9CA3AF]">{pct}%</p>
                <p className="text-sm font-bold text-[#F1F3F5]">
                  {(est1RM * (pct / 100)).toFixed(1)} kg
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
