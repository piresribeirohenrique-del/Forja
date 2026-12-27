import { useState, useMemo } from 'react';
import { Check, Save, Trash2, ArrowRight } from 'lucide-react';
import {
  FoodItem,
  MealPlanTemplate,
  MealSlot,
  NutritionObjective,
  UserProfile,
} from '../types';
import {
  NUTRITION_OBJECTIVES,
  RESTRICTION_FILTERS,
  calculateNutritionTargets,
  computeMacrosForEntries,
} from '../data/nutrition';
import { generateId } from '../services/storage';

interface Props {
  profile: UserProfile;
  foods: FoodItem[];
  mealPlans: MealPlanTemplate[];
  dailyMeals: MealSlot[];
  activePlanId: string | null;
  onApplyPlan: (plan: MealPlanTemplate) => void;
  onSaveCustomPlan: (plan: MealPlanTemplate) => void;
  onDeleteCustomPlan: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function NutritionPlansView({
  profile,
  foods,
  mealPlans,
  dailyMeals,
  activePlanId,
  onApplyPlan,
  onSaveCustomPlan,
  onDeleteCustomPlan,
  onNotify,
}: Props) {
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSub, setNewSub] = useState('');
  const [newObj, setNewObj] = useState<NutritionObjective>(
    profile.nutritionObjective ?? 'recomposicao'
  );

  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const foodMap = useMemo(() => {
    const m = new Map<string, FoodItem>();
    for (const f of foods) m.set(f.id, f);
    return m;
  }, [foods]);

  const tagMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of RESTRICTION_FILTERS) m.set(r.id, r.label);
    return m;
  }, []);

  const handleSaveCurrentAsPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const mealsRecord = {} as MealPlanTemplate['meals'];
    for (const slot of dailyMeals) {
      mealsRecord[slot.id] = slot.items.map((i) => ({
        foodId: i.foodId,
        quantity: i.quantity,
      }));
    }
    const customPlan: MealPlanTemplate = {
      id: generateId('plan'),
      name: newName.trim(),
      subtitle: newSub.trim() || 'Plano salvo a partir do diário',
      objective: newObj,
      description: 'Criado e editado diretamente por você no aplicativo.',
      tags: [],
      meals: mealsRecord,
      isCustom: true,
    };
    onSaveCustomPlan(customPlan);
    setNewName('');
    setNewSub('');
    setShowSaveModal(false);
    onNotify(`Plano "${customPlan.name}" salvo!`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Planos Alimentares Prontos
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Aplique com 1 toque ao seu Diário e ajuste porções livremente. Sua meta atual: {targets.targetKcal} kcal/dia.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSaveModal((v) => !v)}
          className="min-h-[42px] px-4 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#F1F3F5] inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4 text-[#A3E635]" />
          Salvar rotina atual
        </button>
      </div>

      {showSaveModal && (
        <form
          onSubmit={handleSaveCurrentAsPlan}
          className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-3"
        >
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Salvar Diário como novo modelo
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome do plano (ex: Dieta Semana)"
              className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            />
            <input
              type="text"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              placeholder="Resumo curto (opcional)"
              className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            />
            <select
              value={newObj}
              onChange={(e) => setNewObj(e.target.value as NutritionObjective)}
              className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            >
              {NUTRITION_OBJECTIVES.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSaveModal(false)}
              className="min-h-[40px] px-4 rounded-xl bg-[#1C1F24] text-xs text-[#D1D5DB]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
            >
              Salvar modelo
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mealPlans.map((plan) => {
          const allEntries = Object.values(plan.meals).flat();
          const totals = computeMacrosForEntries(allEntries, foodMap);
          const diffKcal = totals.kcal - targets.targetKcal;
          const isActive = activePlanId === plan.id;

          return (
            <article
              key={plan.id}
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                isActive
                  ? 'bg-[#141A11] border-[#4D7C0F]'
                  : 'bg-[#141619] border-[#262A31]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#F1F3F5] leading-tight">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{plan.subtitle}</p>
                  </div>
                  {isActive && (
                    <span className="text-[11px] font-semibold text-[#A3E635] inline-flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Ativo
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#C4C9D4] leading-relaxed">{plan.description}</p>

                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#262A31] font-mono-nums text-center">
                  <div>
                    <p className="text-[10px] text-[#9CA3AF]">Kcal</p>
                    <p className="text-sm font-bold text-[#A3E635]">{totals.kcal}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9CA3AF]">Prot</p>
                    <p className="text-sm font-bold text-[#F1F3F5]">{totals.protein}g</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9CA3AF]">Carb</p>
                    <p className="text-sm font-bold text-[#F1F3F5]">{totals.carbs}g</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#9CA3AF]">Gord</p>
                    <p className="text-sm font-bold text-[#F1F3F5]">{totals.fat}g</p>
                  </div>
                </div>

                <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                  Vs. sua meta: {diffKcal >= 0 ? '+' : ''}{diffKcal} kcal/dia
                </p>

                {plan.tags.length > 0 && (
                  <p className="text-[10px] text-[#6B7280]">
                    {plan.tags.map((t) => tagMap.get(t)).filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#262A31]">
                <button
                  type="button"
                  onClick={() => onApplyPlan(plan)}
                  className={`flex-1 min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    isActive
                      ? 'bg-[#1F2A14] border border-[#4D7C0F] text-[#D9F99D]'
                      : 'bg-[#A3E635] text-[#0C0D0F] hover:bg-[#BEF264]'
                  }`}
                >
                  {isActive ? 'Reaplicar no diário' : 'Aplicar ao diário'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {plan.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomPlan(plan.id)}
                    className="w-11 h-11 rounded-xl bg-[#1C1F24] hover:bg-red-500/15 text-[#9CA3AF] hover:text-red-400 flex items-center justify-center"
                    aria-label={`Excluir plano ${plan.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
