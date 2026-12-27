import { useState, useMemo } from 'react';
import {
  Check,
  Plus,
  Trash2,
  ArrowLeftRight,
  SlidersHorizontal,
  X,
  Search,
  RotateCcw,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  ShoppingCart,
} from 'lucide-react';
import {
  ActivityLevel,
  BiologicalSex,
  BodyMeasurement,
  CustomMacroTargets,
  DayOfWeek,
  FoodItem,
  Goal,
  MealSlot,
  MealSlotId,
  NutritionObjective,
  RestrictionTag,
  ShoppingItem,
  UserProfile,
} from '../types';
import { DAYS_INFO } from '../data/exercises';
import {
  ACTIVITY_LEVELS,
  NUTRITION_OBJECTIVES,
  RESTRICTION_FILTERS,
  calculateNutritionTargets,
  computeMacrosForEntries,
  findEquivalentFoods,
} from '../data/nutrition';
import { MacroDonutChart } from './MacroDonutChart';

interface Props {
  profile: UserProfile;
  foods: FoodItem[];
  dailyMeals: MealSlot[];
  weeklyAdherence: Record<DayOfWeek, boolean>;
  todayKey: DayOfWeek;
  measurements: BodyMeasurement[];
  goals: Goal[];
  activePlanName?: string;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onToggleMealComplete: (mealId: MealSlotId) => void;
  onToggleAdherenceDay: (day: DayOfWeek) => void;
  onResetAdherenceWeek: () => void;
  onAddFoodToMeal: (mealId: MealSlotId, foodId: string, quantity: number) => void;
  onUpdateMealItemQty: (mealId: MealSlotId, entryId: string, quantity: number) => void;
  onRemoveMealItem: (mealId: MealSlotId, entryId: string) => void;
  onSwapMealItem: (mealId: MealSlotId, entryId: string, newFoodId: string, newQty: number) => void;
  onResetDailyMealsChecks: () => void;
  onToggleAllMealsComplete: (complete: boolean) => void;
  onCopyMealToSlot: (fromMealId: MealSlotId, toMealId: MealSlotId) => void;
  onClearMeal: (mealId: MealSlotId) => void;
  onGoToProgress: () => void;
  onGoToProfile: () => void;
  shoppingList: ShoppingItem[];
  isNutritionSynced: boolean;
  onNotify: (msg: string) => void;
}

export function NutritionDiaryView({
  profile,
  foods,
  dailyMeals,
  weeklyAdherence,
  todayKey,
  measurements,
  goals,
  activePlanName,
  onUpdateProfile,
  onToggleMealComplete,
  onToggleAdherenceDay,
  onResetAdherenceWeek,
  onAddFoodToMeal,
  onUpdateMealItemQty,
  onRemoveMealItem,
  onSwapMealItem,
  onResetDailyMealsChecks,
  onToggleAllMealsComplete,
  onCopyMealToSlot,
  onClearMeal,
  onGoToProgress,
  onGoToProfile,
  shoppingList,
  isNutritionSynced,
  onNotify,
}: Props) {
  const [showCalcEditor, setShowCalcEditor] = useState(false);
  const [addModalMealId, setAddModalMealId] = useState<MealSlotId | null>(null);
  const [addSearch, setAddSearch] = useState('');
  const [addFilters, setAddFilters] = useState<RestrictionTag[]>([]);
  const [addQty, setAddQty] = useState('1');

  const [swapContext, setSwapContext] = useState<{
    mealId: MealSlotId;
    entryId: string;
    sourceFood: FoodItem;
    currentQty: number;
  } | null>(null);
  const [swapFilters, setSwapFilters] = useState<RestrictionTag[]>([]);
  const [copyFromMealId, setCopyFromMealId] = useState<MealSlotId | null>(null);

  // Manual macro override form state
  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const [manualEnabled, setManualEnabled] = useState(!!profile.customMacroTargets?.enabled);
  const [mKcal, setMKcal] = useState(String(profile.customMacroTargets?.kcal ?? targets.targetKcal));
  const [mProt, setMProt] = useState(String(profile.customMacroTargets?.protein ?? targets.protein));
  const [mCarb, setMCarb] = useState(String(profile.customMacroTargets?.carbs ?? targets.carbs));
  const [mFat, setMFat] = useState(String(profile.customMacroTargets?.fat ?? targets.fat));
  const [mFiber, setMFiber] = useState(String(profile.customMacroTargets?.fiber ?? targets.fiber));

  const foodMap = useMemo(() => {
    const m = new Map<string, FoodItem>();
    for (const f of foods) m.set(f.id, f);
    return m;
  }, [foods]);

  // Daily consolidated macros (all planned vs completed)
  const dayTotals = useMemo(() => {
    const allItems = dailyMeals.flatMap((m) => m.items);
    const planned = computeMacrosForEntries(allItems, foodMap);
    const doneItems = dailyMeals.filter((m) => m.completed).flatMap((m) => m.items);
    const consumed = computeMacrosForEntries(doneItems, foodMap);
    return { planned, consumed };
  }, [dailyMeals, foodMap]);

  const adherenceCount = useMemo(
    () => Object.values(weeklyAdherence).filter(Boolean).length,
    [weeklyAdherence]
  );
  const adherencePct = Math.round((adherenceCount / 7) * 100);
  const mealsDoneCount = dailyMeals.filter((m) => m.completed).length;

  // Linked measurement trend
  const sortedMeasurements = useMemo(
    () => [...measurements].sort((a, b) => (a.date > b.date ? 1 : -1)),
    [measurements]
  );
  const latestMeas = sortedMeasurements[sortedMeasurements.length - 1];
  const prevMeas = sortedMeasurements.length > 1 ? sortedMeasurements[sortedMeasurements.length - 2] : undefined;
  const weightGoal = goals.find((g) => g.category === 'weight');
  const waistGoal = goals.find((g) => g.category === 'waist');

  const toggleFilter = (list: RestrictionTag[], setList: (v: RestrictionTag[]) => void, tag: RestrictionTag) => {
    setList(list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]);
  };

  const filteredAddFoods = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return foods.filter((f) => {
      const matchText = !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      const matchTags = addFilters.every((t) => f.tags.includes(t));
      return matchText && matchTags;
    });
  }, [foods, addSearch, addFilters]);

  const profileRestrictions = useMemo(
    () => profile.dietaryRestrictions ?? [],
    [profile.dietaryRestrictions]
  );

  const swapCandidates = useMemo(() => {
    if (!swapContext) return [];
    return findEquivalentFoods(swapContext.sourceFood, foods, swapFilters, {
      profileRestrictions,
      shoppingList,
    });
  }, [swapContext, foods, swapFilters, profileRestrictions, shoppingList]);

  const handleSaveManualTargets = () => {
    const custom: CustomMacroTargets = {
      enabled: manualEnabled,
      kcal: Math.max(1000, parseInt(mKcal, 10) || targets.targetKcal),
      protein: Math.max(30, parseInt(mProt, 10) || targets.protein),
      carbs: Math.max(20, parseInt(mCarb, 10) || targets.carbs),
      fat: Math.max(20, parseInt(mFat, 10) || targets.fat),
      fiber: Math.max(10, parseInt(mFiber, 10) || targets.fiber),
    };
    onUpdateProfile({ customMacroTargets: custom });
    setShowCalcEditor(false);
    onNotify(manualEnabled ? 'Metas manuais de macros salvas!' : 'Cálculo automático Mifflin-St Jeor ativado!');
  };

  const macroBar = (label: string, current: number, target: number, unit: string, color: string) => {
    const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
    const over = current > target * 1.05;
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs font-mono-nums">
          <span className="font-sans text-[#D1D5DB] font-medium">{label}</span>
          <span className={over ? 'text-[#F97316]' : 'text-[#9CA3AF]'}>
            {Math.round(current)} / {target} {unit}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#23272E] overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{ width: `${pct}%`, backgroundColor: over ? '#F97316' : color }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Profile Sync Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className={`inline-flex items-center gap-1.5 font-medium ${isNutritionSynced ? 'text-[#A3E635]' : 'text-[#FBBF24]'}`}>
          {isNutritionSynced ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Cardápio sincronizado com Meu Perfil
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Perfil alterado — revisão sugerida
            </>
          )}
        </span>
        {!isNutritionSynced && (
          <button
            type="button"
            onClick={onGoToProfile}
            className="text-xs font-semibold text-[#FBBF24] underline underline-offset-2 hover:text-[#FDE68A]"
          >
            Revisar em Meu Perfil
          </button>
        )}
      </div>

      {/* Top Consolidated Targets + Weekly Adherence Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Daily Macros & TMB/GET Card */}
        <section className="lg:col-span-7 rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5] leading-tight">
                Diário Nutricional
              </h1>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                {activePlanName ? `${activePlanName} · ` : ''}
                TMB {targets.tmb} kcal · GET {targets.get} kcal
                {targets.isCustom ? ' · Meta manual' : ' · Mifflin-St Jeor'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setManualEnabled(!!profile.customMacroTargets?.enabled);
                setMKcal(String(targets.targetKcal));
                setMProt(String(targets.protein));
                setMCarb(String(targets.carbs));
                setMFat(String(targets.fat));
                setMFiber(String(targets.fiber));
                setShowCalcEditor((v) => !v);
              }}
              className="min-h-[40px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#A3E635]" />
              Ajustar meta
            </button>
          </div>

          {/* Kcal Hero Row */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <p className="text-[11px] text-[#9CA3AF]">Consumido</p>
              <p className="font-mono-nums text-2xl font-bold text-[#A3E635]">
                {dayTotals.consumed.kcal}
              </p>
              <p className="text-[10px] text-[#6B7280] font-mono-nums">
                {mealsDoneCount}/{dailyMeals.length} refeições
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#9CA3AF]">Planejado</p>
              <p className="font-mono-nums text-2xl font-bold text-[#F1F3F5]">
                {dayTotals.planned.kcal}
              </p>
              <p className="text-[10px] text-[#6B7280] font-mono-nums">kcal no plano</p>
            </div>
            <div>
              <p className="text-[11px] text-[#9CA3AF]">Meta diária</p>
              <p className="font-mono-nums text-2xl font-bold text-[#F97316]">
                {targets.targetKcal}
              </p>
              <p className="text-[10px] text-[#6B7280] font-mono-nums">
                {targets.targetKcal - dayTotals.consumed.kcal >= 0
                  ? `Restam ${targets.targetKcal - dayTotals.consumed.kcal}`
                  : `Acima ${dayTotals.consumed.kcal - targets.targetKcal}`}
              </p>
            </div>
          </div>

          {/* Interactive Donut Chart: Calorie & Macro Distribution */}
          <MacroDonutChart
            consumed={dayTotals.consumed}
            planned={dayTotals.planned}
            targets={{
              kcal: targets.targetKcal,
              protein: targets.protein,
              carbs: targets.carbs,
              fat: targets.fat,
              fiber: targets.fiber,
            }}
            mealsDoneCount={mealsDoneCount}
            totalMealsCount={dailyMeals.length}
          />

          {/* Progress Bars */}
          <div className="space-y-2.5 pt-3 border-t border-[#262A31]">
            {macroBar('Calorias (plano concluído)', dayTotals.consumed.kcal, targets.targetKcal, 'kcal', '#A3E635')}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
              {macroBar('Proteínas', dayTotals.consumed.protein, targets.protein, 'g', '#A3E635')}
              {macroBar('Carboidratos', dayTotals.consumed.carbs, targets.carbs, 'g', '#38BDF8')}
              {macroBar('Gorduras', dayTotals.consumed.fat, targets.fat, 'g', '#F97316')}
              {macroBar('Fibras', dayTotals.consumed.fiber, targets.fiber, 'g', '#C084FC')}
            </div>
          </div>

          {/* Planejado resumo */}
          <p className="text-[11px] text-[#9CA3AF] font-mono-nums pt-1">
            Total planejado: {dayTotals.planned.kcal} kcal · P {dayTotals.planned.protein}g · C {dayTotals.planned.carbs}g · G {dayTotals.planned.fat}g · Fibra {dayTotals.planned.fiber}g
          </p>
        </section>

        {/* Right Card: Weekly Adherence + Measurements Sync */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Adesão na Semana
                </h2>
                <p className="text-xs text-[#9CA3AF] font-mono-nums">
                  {adherencePct}% ({adherenceCount}/7 dias na meta)
                </p>
              </div>
              <button
                type="button"
                onClick={onResetAdherenceWeek}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#1C1F24] hover:bg-[#262A31] text-[11px] text-[#D1D5DB] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Zerar
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS_INFO.map((d) => {
                const done = weeklyAdherence[d.key];
                const isToday = d.key === todayKey;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => onToggleAdherenceDay(d.key)}
                    className={`min-h-[52px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
                      done
                        ? 'bg-[#1F2A14] border-[#4D7C0F] text-[#A3E635]'
                        : isToday
                        ? 'bg-[#1C1F24] border-[#A3E635]/60 text-[#F1F3F5]'
                        : 'bg-[#1C1F24] border-[#262A31] text-[#9CA3AF]'
                    }`}
                  >
                    <span className="text-[10px] font-semibold uppercase">{d.short}</span>
                    {done ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <span className="text-[9px] text-[#6B7280]">{isToday ? 'Hoje' : '—'}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 rounded-2xl bg-[#141619] border border-[#262A31] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Medidas vs. Metas
                </h2>
                <p className="text-xs text-[#9CA3AF]">
                  Sincronizado com seu módulo de treinos
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToProgress}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#A3E635] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Gráficos
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 font-mono-nums">
              <div className="rounded-xl bg-[#1C1F24] p-3">
                <p className="text-[11px] font-sans text-[#9CA3AF]">Peso atual</p>
                <p className="text-lg font-bold text-[#F1F3F5] mt-0.5">
                  {(latestMeas?.weightKg ?? profile.weightKg).toFixed(1)} kg
                </p>
                <p className="text-[10px] text-[#9CA3AF]">
                  {weightGoal
                    ? `Meta: ${weightGoal.targetValue} kg`
                    : prevMeas
                    ? `Δ ${( (latestMeas?.weightKg ?? profile.weightKg) - prevMeas.weightKg ).toFixed(1)} kg`
                    : 'Sem meta de peso'}
                </p>
              </div>
              <div className="rounded-xl bg-[#1C1F24] p-3">
                <p className="text-[11px] font-sans text-[#9CA3AF]">Cintura</p>
                <p className="text-lg font-bold text-[#F97316] mt-0.5">
                  {latestMeas?.waistCm ? `${latestMeas.waistCm.toFixed(1)} cm` : '—'}
                </p>
                <p className="text-[10px] text-[#9CA3AF]">
                  {waistGoal
                    ? `Meta: ${waistGoal.targetValue} cm`
                    : prevMeas?.waistCm && latestMeas?.waistCm
                    ? `Δ ${(latestMeas.waistCm - prevMeas.waistCm).toFixed(1)} cm`
                    : 'Registre em Evolução'}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Expandable TMB / GET / Manual Macros Panel */}
      {showCalcEditor && (
        <section className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
              Perfil Metabólico (TMB & GET Offline)
            </h2>
            <button
              type="button"
              onClick={() => setShowCalcEditor(false)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Peso (kg)</label>
              <input
                type="number"
                step="0.1"
                value={profile.weightKg}
                onChange={(e) => onUpdateProfile({ weightKg: Math.max(30, parseFloat(e.target.value) || 70) })}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Altura (cm)</label>
              <input
                type="number"
                value={profile.heightCm}
                onChange={(e) => onUpdateProfile({ heightCm: Math.max(120, parseFloat(e.target.value) || 175) })}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Idade</label>
              <input
                type="number"
                value={profile.age ?? 28}
                onChange={(e) => onUpdateProfile({ age: Math.max(14, parseInt(e.target.value, 10) || 28) })}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Sexo</label>
              <select
                value={profile.sex ?? 'masculino'}
                onChange={(e) => onUpdateProfile({ sex: e.target.value as BiologicalSex })}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-sm text-[#F1F3F5]"
              >
                <option value="masculino">Masculino</option>
                <option value="feminino">Feminino</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Atividade</label>
              <select
                value={profile.activityLevel ?? 'moderado'}
                onChange={(e) => onUpdateProfile({ activityLevel: e.target.value as ActivityLevel })}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-xs text-[#F1F3F5]"
              >
                {ACTIVITY_LEVELS.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Objetivo</label>
              <select
                value={profile.nutritionObjective ?? 'recomposicao'}
                onChange={(e) =>
                  onUpdateProfile({ nutritionObjective: e.target.value as NutritionObjective })
                }
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-xs text-[#F1F3F5]"
              >
                {NUTRITION_OBJECTIVES.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#262A31] space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-[#E5E7EB] cursor-pointer">
              <input
                type="checkbox"
                checked={manualEnabled}
                onChange={(e) => setManualEnabled(e.target.checked)}
                className="accent-[#A3E635] w-4 h-4"
              />
              Definir calorias e macros manualmente (sobrescrever Mifflin-St Jeor)
            </label>

            {manualEnabled && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Kcal</label>
                  <input
                    type="number"
                    value={mKcal}
                    onChange={(e) => setMKcal(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Proteína (g)</label>
                  <input
                    type="number"
                    value={mProt}
                    onChange={(e) => setMProt(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Carbo (g)</label>
                  <input
                    type="number"
                    value={mCarb}
                    onChange={(e) => setMCarb(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Gordura (g)</label>
                  <input
                    type="number"
                    value={mFat}
                    onChange={(e) => setMFat(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">Fibra (g)</label>
                  <input
                    type="number"
                    value={mFiber}
                    onChange={(e) => setMFiber(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveManualTargets}
                className="min-h-[42px] px-5 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
              >
                Salvar configuração
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Daily Meals Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-bold text-[#F1F3F5]">
          Rotina de Refeições
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleAllMealsComplete(mealsDoneCount < dailyMeals.length)}
            className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#A3E635] flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            {mealsDoneCount < dailyMeals.length ? 'Marcar todas' : 'Desmarcar todas'}
          </button>
          {mealsDoneCount > 0 && (
            <button
              type="button"
              onClick={onResetDailyMealsChecks}
              className="min-h-[36px] px-3 rounded-lg text-xs text-[#9CA3AF] hover:text-[#F1F3F5] hover:bg-[#1C1F24] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetar
            </button>
          )}
        </div>
      </div>

      {/* 6 Meal Routine Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {dailyMeals.map((meal) => {
          const mTotals = computeMacrosForEntries(meal.items, foodMap);
          return (
            <article
              key={meal.id}
              className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                meal.completed
                  ? 'bg-[#141A11] border-[#3F6212]'
                  : 'bg-[#141619] border-[#262A31]'
              }`}
            >
              {/* Meal Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleMealComplete(meal.id)}
                    aria-label={`Marcar ${meal.name} como concluída`}
                    aria-pressed={meal.completed}
                    className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 transition-colors ${
                      meal.completed
                        ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#1C1F24] border-[#363B45] text-[#6B7280] hover:border-[#A3E635]'
                    }`}
                  >
                    <Check className="w-5 h-5 stroke-[2.75]" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#F1F3F5] leading-snug">
                      {meal.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] font-mono-nums">
                      {meal.suggestedTime} · {mTotals.kcal} kcal
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] font-mono-nums mt-0.5">
                      P {mTotals.protein}g · C {mTotals.carbs}g · G {mTotals.fat}g · Fibra {mTotals.fiber}g
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalMealId(meal.id);
                    setAddQty('1');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#A3E635] flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              {/* Meal Food Items */}
              {meal.items.length === 0 ? (
                <p className="text-xs text-[#6B7280] py-2 border-t border-[#22262C]">
                  Nenhum item nesta refeição. Toque em "+ Add" para montar.
                </p>
              ) : (
                <ul className="divide-y divide-[#22262C] border-t border-[#22262C]">
                  {meal.items.map((entry) => {
                    const food = foodMap.get(entry.foodId);
                    if (!food) return null;
                    const itemKcal = Math.round(food.kcal * entry.quantity);
                    return (
                      <li key={entry.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#F1F3F5] truncate">
                            {food.name}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                            {Math.round(food.portionGrams * entry.quantity)} {food.unit} · {itemKcal} kcal · P {(food.protein * entry.quantity).toFixed(0)}g C {(food.carbs * entry.quantity).toFixed(0)}g G {(food.fat * entry.quantity).toFixed(0)}g
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            step="0.5"
                            min="0.25"
                            max="10"
                            value={entry.quantity}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!Number.isNaN(val) && val > 0) {
                                onUpdateMealItemQty(meal.id, entry.id, val);
                              }
                            }}
                            aria-label={`Porções de ${food.name}`}
                            className="w-12 h-9 rounded-lg bg-[#0F1114] border border-[#2A2E35] text-center font-mono-nums text-xs text-[#F1F3F5]"
                            title="Multiplicador de porção"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setSwapContext({
                                mealId: meal.id,
                                entryId: entry.id,
                                sourceFood: food,
                                currentQty: entry.quantity,
                              });
                              setSwapFilters([]);
                            }}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#A3E635] hover:bg-[#1C1F24]"
                            title="Substituição equivalente"
                            aria-label={`Substituir ${food.name}`}
                          >
                            <ArrowLeftRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveMealItem(meal.id, entry.id)}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B7280] hover:text-red-400 hover:bg-red-500/10"
                            aria-label={`Remover ${food.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {meal.items.length > 0 && (
                <div className="pt-2 border-t border-[#22262C] flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCopyFromMealId(meal.id)}
                    className="text-[#9CA3AF] hover:text-[#A3E635] font-medium transition-colors"
                  >
                    Copiar para outra refeição
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearMeal(meal.id)}
                    className="text-[#6B7280] hover:text-red-400 transition-colors"
                  >
                    Limpar refeição
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Add Food to Meal Modal */}
      {addModalMealId && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setAddModalMealId(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#262A31]">
              <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                Adicionar alimento
              </h3>
              <button
                type="button"
                onClick={() => setAddModalMealId(null)}
                className="w-10 h-10 flex items-center justify-center text-[#9CA3AF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 pt-3 pb-2 space-y-2.5 border-b border-[#262A31]">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={addSearch}
                    onChange={(e) => setAddSearch(e.target.value)}
                    placeholder="Buscar alimento..."
                    className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] pl-9 pr-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div className="w-24">
                  <input
                    type="number"
                    step="0.5"
                    min="0.25"
                    value={addQty}
                    onChange={(e) => setAddQty(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2 text-center font-mono-nums text-sm text-[#F1F3F5]"
                    aria-label="Quantidade de porções"
                    title="Porções"
                  />
                </div>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {RESTRICTION_FILTERS.map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => toggleFilter(addFilters, setAddFilters, rf.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      addFilters.includes(rf.id)
                        ? 'bg-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#1C1F24] text-[#9CA3AF]'
                    }`}
                  >
                    {rf.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#22262C]">
              {filteredAddFoods.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onAddFoodToMeal(addModalMealId, f.id, Math.max(0.25, parseFloat(addQty) || 1));
                    setAddModalMealId(null);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#1C1F24]/70 rounded-xl px-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F3F5] truncate">{f.name}</p>
                    <p className="text-xs text-[#9CA3AF] font-mono-nums">
                      {f.portionLabel} · {f.kcal} kcal · P {f.protein}g C {f.carbs}g G {f.fat}g
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-[#A3E635] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Smart Equivalent Substitution Modal */}
      {swapContext && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setSwapContext(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-[#262A31] gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                  Substituição Equivalente
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Trocar {swapContext.sourceFood.name} ({Math.round(swapContext.sourceFood.kcal * swapContext.currentQty)} kcal)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapContext(null)}
                className="w-10 h-10 flex items-center justify-center text-[#9CA3AF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-[#262A31] space-y-2">
              {profileRestrictions.length > 0 && (
                <p className="text-[11px] text-[#A3E635]">
                  Restrições do perfil aplicadas automaticamente:{' '}
                  <span className="font-semibold">
                    {profileRestrictions
                      .map((id) => RESTRICTION_FILTERS.find((r) => r.id === id)?.label ?? id)
                      .join(', ')}
                  </span>
                </p>
              )}
              <div className="flex gap-1.5 overflow-x-auto">
                {RESTRICTION_FILTERS.map((rf) => {
                  const fromProfile = profileRestrictions.includes(rf.id);
                  const active = fromProfile || swapFilters.includes(rf.id);
                  return (
                    <button
                      key={rf.id}
                      type="button"
                      disabled={fromProfile}
                      onClick={() => toggleFilter(swapFilters, setSwapFilters, rf.id)}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#A3E635] text-[#0C0D0F]'
                          : 'bg-[#1C1F24] text-[#9CA3AF]'
                      } ${fromProfile ? 'opacity-90 cursor-default' : ''}`}
                    >
                      {fromProfile ? `✓ ${rf.label}` : rf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#22262C]">
              {swapCandidates.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#9CA3AF]">
                  Nenhuma substituição equivalente encontrada respeitando as restrições atuais do perfil e filtros.
                </p>
              ) : (
                swapCandidates.map(({ food, suggestedQty, reason, inShoppingChecked }) => {
                  const finalQty = Math.round(suggestedQty * swapContext.currentQty * 10) / 10;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => {
                        onSwapMealItem(swapContext.mealId, swapContext.entryId, food.id, finalQty);
                        setSwapContext(null);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#1C1F24]/70 rounded-xl"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F1F3F5] truncate">
                          {food.name}
                          {inShoppingChecked && (
                            <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-medium text-[#A3E635]">
                              <ShoppingCart className="w-3 h-3" />
                              Na sua lista
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#A3E635] font-mono-nums">
                          {Math.round(food.portionGrams * finalQty)} {food.unit} ({finalQty}× porção) · {reason}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                          {Math.round(food.kcal * finalQty)} kcal · P {(food.protein * finalQty).toFixed(1)}g C {(food.carbs * finalQty).toFixed(1)}g G {(food.fat * finalQty).toFixed(1)}g
                        </p>
                      </div>
                      <ArrowLeftRight className="w-4 h-4 text-[#A3E635] shrink-0" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Copy Meal To Slot Modal */}
      {copyFromMealId && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setCopyFromMealId(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Copiar itens para:
              </h3>
              <button type="button" onClick={() => setCopyFromMealId(null)} className="text-[#9CA3AF]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {dailyMeals
                .filter((m) => m.id !== copyFromMealId)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onCopyMealToSlot(copyFromMealId, m.id);
                      setCopyFromMealId(null);
                    }}
                    className="min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#A3E635] hover:text-[#0C0D0F] text-xs font-semibold text-[#F1F3F5] px-2 transition-colors"
                  >
                    {m.name}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
