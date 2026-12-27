import {
  DayOfWeek,
  FoodItem,
  MealPlanTemplate,
  MealSlotId,
  NutritionObjective,
  RestrictionTag,
  TrainingObjective,
  UserProfile,
  WorkoutRoutine,
} from '../types';
import { calculateNutritionTargets } from '../data/nutrition';
import { generateId } from './storage';

export interface RecommendedWorkoutPlan {
  splitName: string;
  summary: string;
  repsLabel: string;
  restSeconds: number;
  cardioTip: string;
  routines: WorkoutRoutine[];
  weekAssignment: Record<DayOfWeek, number | null>; // index into routines array, null = rest
}

export interface RecommendedMealResult {
  plan: MealPlanTemplate;
  estimatedKcal: number;
  estimatedProtein: number;
  estimatedCarbs: number;
  estimatedFat: number;
  targetKcal: number;
  notes: string;
}

export interface ObjectiveSuggestion {
  recommended: NutritionObjective;
  label: string;
  trainingFocus: TrainingObjective;
  rationale: string;
  matchesCurrent: boolean;
}

/**
 * Infers a sensible starting objective from BMI, level, age, and weekly availability.
 * Never mutates the profile automatically — requires explicit user confirmation.
 */
export function suggestOptimalObjective(profile: UserProfile): ObjectiveSuggestion {
  const hM = Math.max(1.2, (profile.heightCm || 175) / 100);
  const bmi = (profile.weightKg || 78) / (hM * hM);
  const current: NutritionObjective = profile.nutritionObjective ?? 'recomposicao';
  const level = profile.level ?? 'intermediario';
  const days = profile.daysPerWeek ?? 4;

  let recommended: NutritionObjective = 'recomposicao';
  let label = 'Recomposição Corporal';
  let trainingFocus: TrainingObjective = 'hipertrofia';
  let rationale = '';

  if (bmi >= 27.5) {
    recommended = 'cutting';
    label = 'Cutting / Definição';
    trainingFocus = 'definicao';
    rationale = `Seu IMC atual (${bmi.toFixed(1)}) favorece um déficit calórico moderado para reduzir gordura mantendo massa magra e força.`;
  } else if (bmi < 20.0) {
    recommended = 'bulking';
    label = 'Bulking / Hipertrofia';
    trainingFocus = 'hipertrofia';
    rationale = `Seu IMC atual (${bmi.toFixed(1)}) indica boa margem para um superávit calórico limpo focado em ganho muscular sólido.`;
  } else if (bmi >= 24.5 || level === 'iniciante') {
    recommended = 'recomposicao';
    label = 'Recomposição Corporal';
    trainingFocus = 'hipertrofia';
    rationale =
      level === 'iniciante'
        ? 'Como iniciante na faixa de peso saudável, um leve déficit com proteína alta permite ganhar massa e definir ao mesmo tempo.'
        : `Com IMC ${bmi.toFixed(1)}, a recomposição entrega perda gradual de medidas sem sacrificar desempenho nos treinos.`;
  } else if (days >= 5 && level === 'avancado') {
    recommended = 'bulking';
    label = 'Bulking / Hipertrofia';
    trainingFocus = 'hipertrofia';
    rationale = `Alta frequência (${days}x/sem) e nível avançado com IMC equilibrado (${bmi.toFixed(1)}) respondem bem a superávit controlado.`;
  } else {
    recommended = 'manutencao';
    label = 'Manutenção';
    trainingFocus = profile.objective ?? 'hipertrofia';
    rationale = `Seu IMC (${bmi.toFixed(1)}) está bem equilibrado — manter calorias com foco em progressão de cargas consolida seus resultados.`;
  }

  return {
    recommended,
    label,
    trainingFocus,
    rationale,
    matchesCurrent: recommended === current,
  };
}

function objectiveToTrainingFocus(profile: UserProfile): TrainingObjective {
  const nObj = profile.nutritionObjective;
  if (nObj === 'cutting') return 'definicao';
  if (nObj === 'bulking') return 'hipertrofia';
  return profile.objective ?? 'hipertrofia';
}

export function generateRecommendedWorkout(profile: UserProfile): RecommendedWorkoutPlan {
  const days = Math.max(2, Math.min(7, profile.daysPerWeek ?? 4));
  const mins = profile.workoutMinutes ?? 60;
  const focus = objectiveToTrainingFocus(profile);
  const level = profile.level ?? 'intermediario';

  const reps = focus === 'forca' ? '4-6' : focus === 'definicao' ? '10-15' : '8-12';
  const restCompound = focus === 'forca' ? 150 : focus === 'definicao' ? 60 : 90;
  const restIso = focus === 'forca' ? 90 : focus === 'definicao' ? 45 : 60;
  const setsMain = level === 'iniciante' ? 3 : mins >= 60 ? 4 : 3;
  const setsAux = 3;
  const maxEx = mins <= 40 ? 5 : mins <= 55 ? 6 : 7;

  const focusLabel =
    focus === 'forca' ? 'Força' : focus === 'definicao' ? 'Definição' : 'Hipertrofia';

  const cardioTip =
    focus === 'definicao'
      ? '4–5x/sem · 25–35 min moderado (esteira inclinada, escada ou elíptico)'
      : focus === 'forca'
      ? '2x/sem · 20 min leve para recuperação ativa'
      : '2–3x/sem · 20–25 min moderado pós-treino';

  const trim = (list: { exerciseId: string; sets: number; reps: string; restSeconds: number }[]) =>
    list.slice(0, maxEx).map((e) => ({ id: generateId('re'), ...e }));

  if (days <= 3) {
    const fullBodyA: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Full Body A',
      subtitle: 'Corpo inteiro (foco empurrar + quadríceps)',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'agachamento-livre', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'supino-reto-barra', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'puxada-frontal', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'desenvolvimento-halteres', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'rosca-direta-barra', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'prancha-isometrica', sets: 3, reps: '45s', restSeconds: 45 },
      ]),
    };

    const fullBodyB: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Full Body B',
      subtitle: 'Corpo inteiro (foco puxar + posteriores)',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'stiff-barra', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'remada-baixa-triangulo', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'supino-inclinado-halteres', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'elevacao-pelvica', sets: setsAux, reps, restSeconds: restCompound },
        { exerciseId: 'elevacao-lateral', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'triceps-corda', sets: setsAux, reps, restSeconds: restIso },
      ]),
    };

    const assignment: Record<DayOfWeek, number | null> =
      days === 2
        ? { seg: 0, ter: null, qua: null, qui: 1, sex: null, sab: null, dom: null }
        : { seg: 0, ter: null, qua: 1, qui: null, sex: 0, sab: null, dom: null };

    return {
      splitName: `Full Body (${days}x/semana)`,
      summary: `Ideal para ${days} dias semanais e treinos de ~${mins} min, estimulando todos os grupos musculares com alta frequência.`,
      repsLabel: reps,
      restSeconds: restCompound,
      cardioTip,
      routines: [fullBodyA, fullBodyB],
      weekAssignment: assignment,
    };
  }

  if (days === 4) {
    const upperA: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Upper A (Superiores)',
      subtitle: 'Peito, Costas, Ombros e Braços',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'supino-reto-barra', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'puxada-frontal', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'desenvolvimento-halteres', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'remada-baixa-triangulo', sets: setsAux, reps, restSeconds: restCompound },
        { exerciseId: 'elevacao-lateral', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'triceps-corda', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'rosca-direta-barra', sets: setsAux, reps, restSeconds: restIso },
      ]),
    };

    const lowerA: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Lower A (Quadríceps/Core)',
      subtitle: 'Quadríceps, Glúteos, Posteriores e Abdômen',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'agachamento-livre', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'leg-press-45', sets: setsAux, reps, restSeconds: restCompound },
        { exerciseId: 'mesa-flexora', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'cadeira-extensora', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'elevacao-pelvica', sets: setsAux, reps, restSeconds: restCompound },
        { exerciseId: 'prancha-isometrica', sets: 3, reps: '45s', restSeconds: 45 },
      ]),
    };

    const upperB: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Upper B (Superiores)',
      subtitle: 'Costas, Peito Inclinado, Posterior Ombro e Braços',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'remada-curvada-barra', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'supino-inclinado-halteres', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'crucifixo-maquina', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'face-pull', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'rosca-martelo', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'triceps-testa', sets: setsAux, reps, restSeconds: restIso },
      ]),
    };

    const lowerB: WorkoutRoutine = {
      id: generateId('rec-r'),
      name: 'Lower B (Posterior/Glúteo)',
      subtitle: 'Posteriores, Glúteos, Quadríceps e Abdômen',
      focus: focusLabel,
      exercises: trim([
        { exerciseId: 'stiff-barra', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'elevacao-pelvica', sets: setsMain, reps, restSeconds: restCompound },
        { exerciseId: 'agachamento-bulgaro', sets: setsAux, reps, restSeconds: restCompound },
        { exerciseId: 'cadeira-flexora', sets: setsAux, reps, restSeconds: restIso },
        { exerciseId: 'abdominal-crunch-polia', sets: 3, reps: '12-15', restSeconds: 45 },
      ]),
    };

    return {
      splitName: 'Upper / Lower (4x/semana)',
      summary: `Ótimo equilíbrio entre estímulo (2x por músculo/semana) e recuperação para treinos de ~${mins} min.`,
      repsLabel: reps,
      restSeconds: restCompound,
      cardioTip,
      routines: [upperA, lowerA, upperB, lowerB],
      weekAssignment: { seg: 0, ter: 1, qua: null, qui: 2, sex: 3, sab: null, dom: null },
    };
  }

  // 5–7 days: Push / Pull / Legs
  const push: WorkoutRoutine = {
    id: generateId('rec-r'),
    name: 'Push — Empurrar',
    subtitle: 'Peito, Ombros e Tríceps',
    focus: focusLabel,
    exercises: trim([
      { exerciseId: 'supino-reto-barra', sets: setsMain, reps, restSeconds: restCompound },
      { exerciseId: 'supino-inclinado-halteres', sets: setsAux, reps, restSeconds: restCompound },
      { exerciseId: 'crucifixo-maquina', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'desenvolvimento-halteres', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'elevacao-lateral', sets: 4, reps: '12-15', restSeconds: restIso },
      { exerciseId: 'triceps-corda', sets: setsAux, reps, restSeconds: restIso },
    ]),
  };

  const pull: WorkoutRoutine = {
    id: generateId('rec-r'),
    name: 'Pull — Puxar',
    subtitle: 'Costas, Posterior de Ombro e Bíceps',
    focus: focusLabel,
    exercises: trim([
      { exerciseId: 'puxada-frontal', sets: setsMain, reps, restSeconds: restCompound },
      { exerciseId: 'remada-baixa-triangulo', sets: setsMain, reps, restSeconds: restCompound },
      { exerciseId: 'pullover-halter', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'face-pull', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'rosca-direta-barra', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'rosca-martelo', sets: setsAux, reps, restSeconds: restIso },
    ]),
  };

  const legs: WorkoutRoutine = {
    id: generateId('rec-r'),
    name: 'Legs — Pernas & Core',
    subtitle: 'Quadríceps, Posteriores, Glúteos e Abdômen',
    focus: focusLabel,
    exercises: trim([
      { exerciseId: 'agachamento-livre', sets: setsMain, reps, restSeconds: restCompound },
      { exerciseId: 'leg-press-45', sets: setsAux, reps, restSeconds: restCompound },
      { exerciseId: 'stiff-barra', sets: setsMain, reps, restSeconds: restCompound },
      { exerciseId: 'mesa-flexora', sets: setsAux, reps, restSeconds: restIso },
      { exerciseId: 'elevacao-pelvica', sets: setsAux, reps, restSeconds: restCompound },
      { exerciseId: 'prancha-isometrica', sets: 3, reps: '45s', restSeconds: 45 },
    ]),
  };

  const assignment: Record<DayOfWeek, number | null> =
    days === 5
      ? { seg: 0, ter: 1, qua: 2, qui: 0, sex: 1, sab: null, dom: null }
      : days === 6
      ? { seg: 0, ter: 1, qua: 2, qui: 0, sex: 1, sab: 2, dom: null }
      : { seg: 0, ter: 1, qua: 2, qui: 0, sex: 1, sab: 2, dom: 0 };

  return {
    splitName: `Push / Pull / Legs (${days}x/semana)`,
    summary: `Divisão clássica para alta frequência (${days} dias) com foco em ${focusLabel.toLowerCase()} e recuperação organizada por grupo muscular.`,
    repsLabel: reps,
    restSeconds: restCompound,
    cardioTip,
    routines: [push, pull, legs],
    weekAssignment: assignment,
  };
}

/**
 * Generates a restriction-aware, calorie-scaled 6-meal daily plan offline.
 */
export function generateRecommendedMealPlan(
  profile: UserProfile,
  allFoods: FoodItem[]
): RecommendedMealResult {
  const targets = calculateNutritionTargets(profile);
  const restrictions: RestrictionTag[] = profile.dietaryRestrictions ?? [];
  const obj = profile.nutritionObjective ?? 'recomposicao';

  const matches = (f: FoodItem) => restrictions.every((r) => f.tags.includes(r));

  const pickFood = (preferredIds: string[], fallbackCategory?: FoodItem['category']): FoodItem | null => {
    for (const id of preferredIds) {
      const f = allFoods.find((x) => x.id === id && matches(x));
      if (f) return f;
    }
    if (fallbackCategory) {
      const alt = allFoods.find((x) => x.category === fallbackCategory && matches(x));
      if (alt) return alt;
    }
    return allFoods.find((x) => x.id === preferredIds[0]) ?? null;
  };

  const isVegan = restrictions.includes('vegano');
  const isVeg = restrictions.includes('vegetariano');

  const breakfastProt = pickFood(
    isVegan ? ['tofu-firme', 'proteina-ervilha'] : ['ovo-inteiro', 'clara-ovo', 'queijo-cottage'],
    'Proteínas'
  );
  const breakfastCarb = pickFood(['tapioca-goma', 'aveia-flocos', 'pao-integral', 'cuscuz-milho'], 'Carboidratos');
  const breakfastFruit = pickFood(['banana-prata', 'mamao-formosa', 'morango', 'maca'], 'Frutas');
  const coffee = pickFood(['cafe-preto', 'leite-amendoas-zero'], 'Bebidas');

  const lunchProt = pickFood(
    isVegan ? ['pts-hidratada', 'tofu-firme'] : isVeg ? ['ovo-inteiro', 'tofu-firme', 'pts-hidratada'] : ['frango-peito', 'patinho-moido', 'tilapia-grelhada'],
    'Proteínas'
  );
  const lunchCarb = pickFood(['arroz-integral', 'arroz-branco', 'batata-doce'], 'Carboidratos');
  const lunchBean = pickFood(['feijao-carioca', 'feijao-preto', 'lentilha-cozida'], 'Carboidratos');
  const lunchVeg = pickFood(['brocolis', 'salada-verde', 'tomate'], 'Verduras');
  const oil = pickFood(['azeite-oliva'], 'Gorduras Boas');

  const snackProt = pickFood(
    isVegan ? ['proteina-ervilha', 'pts-hidratada'] : ['iogurte-proteico-zerolac', 'iogurte-natural-desnatado', 'whey-concentrado'],
    'Laticínios'
  );
  const snackExtra = pickFood(['aveia-flocos', 'morango', 'maca', 'castanha-para'], 'Frutas');

  const prePosProt = pickFood(
    isVegan ? ['proteina-ervilha', 'tofu-firme'] : ['whey-concentrado', 'clara-ovo', 'frango-peito'],
    'Proteínas'
  );
  const prePosCarb = pickFood(['banana-prata', 'batata-doce', 'mandioca-cozida'], 'Frutas');

  const dinnerProt = pickFood(
    isVegan ? ['tofu-firme', 'pts-hidratada'] : isVeg ? ['ovo-inteiro', 'queijo-cottage', 'tofu-firme'] : ['tilapia-grelhada', 'frango-peito', 'patinho-moido'],
    'Proteínas'
  );
  const dinnerCarb = pickFood(['batata-doce', 'batata-inglesa', 'arroz-integral'], 'Carboidratos');
  const dinnerVeg = pickFood(['abobrinha', 'espinafre', 'brocolis', 'salada-verde'], 'Verduras');

  const supper = pickFood(
    isVegan ? ['abacate', 'castanha-para'] : ['castanha-para', 'leite-desnatado-zerolac', 'clara-ovo'],
    'Gorduras Boas'
  );

  const rawMeals: Record<MealSlotId, { food: FoodItem | null; baseQty: number }[]> = {
    cafe: [
      { food: breakfastProt, baseQty: 1.5 },
      { food: breakfastCarb, baseQty: 1 },
      { food: breakfastFruit, baseQty: 1 },
      { food: coffee, baseQty: 1 },
    ],
    almoco: [
      { food: lunchProt, baseQty: 1.5 },
      { food: lunchCarb, baseQty: 1.4 },
      { food: lunchBean, baseQty: 1 },
      { food: lunchVeg, baseQty: 1.2 },
      { food: oil, baseQty: 0.6 },
    ],
    lanche: [
      { food: snackProt, baseQty: 1 },
      { food: snackExtra, baseQty: 1 },
    ],
    'pre-pos': [
      { food: prePosProt, baseQty: 1 },
      { food: prePosCarb, baseQty: 1 },
    ],
    jantar: [
      { food: dinnerProt, baseQty: 1.4 },
      { food: dinnerCarb, baseQty: 1.2 },
      { food: dinnerVeg, baseQty: 1.2 },
    ],
    ceia: [{ food: supper, baseQty: 0.8 }],
  };

  let rawKcal = 0;
  for (const list of Object.values(rawMeals)) {
    for (const item of list) {
      if (item.food) rawKcal += item.food.kcal * item.baseQty;
    }
  }

  // Scale portions safely to match target kcal (0.65x to 1.65x)
  const scaleFactor = rawKcal > 0 ? Math.max(0.65, Math.min(1.65, targets.targetKcal / rawKcal)) : 1;

  const meals = {} as MealPlanTemplate['meals'];
  let estKcal = 0;
  let estProt = 0;
  let estCarb = 0;
  let estFat = 0;

  (Object.keys(rawMeals) as MealSlotId[]).forEach((slot) => {
    meals[slot] = rawMeals[slot]
      .filter((x): x is { food: FoodItem; baseQty: number } => !!x.food)
      .map(({ food, baseQty }) => {
        const shouldScale = food.id !== 'cafe-preto';
        const q = shouldScale ? Math.max(0.5, Math.round(baseQty * scaleFactor * 2) / 2) : 1;
        estKcal += food.kcal * q;
        estProt += food.protein * q;
        estCarb += food.carbs * q;
        estFat += food.fat * q;
        return { foodId: food.id, quantity: q };
      });
  });

  const objName =
    obj === 'cutting'
      ? 'Cutting'
      : obj === 'bulking'
      ? 'Bulking'
      : obj === 'manutencao'
      ? 'Manutenção'
      : 'Recomposição';

  const plan: MealPlanTemplate = {
    id: generateId('rec-plan'),
    name: `Cardápio Personalizado (${objName})`,
    subtitle:
      restrictions.length > 0
        ? `Ajustado para ~${targets.targetKcal} kcal com suas restrições`
        : `Ajustado para ~${targets.targetKcal} kcal/dia`,
    objective: obj,
    description: 'Gerado automaticamente pelo seu perfil com alimentos da base offline.',
    tags: restrictions,
    meals,
    isCustom: true,
  };

  return {
    plan,
    estimatedKcal: Math.round(estKcal),
    estimatedProtein: Math.round(estProt),
    estimatedCarbs: Math.round(estCarb),
    estimatedFat: Math.round(estFat),
    targetKcal: targets.targetKcal,
    notes:
      restrictions.length > 0
        ? 'Todos os alimentos priorizam as restrições marcadas no seu perfil.'
        : 'Base equilibrada com proteínas magras, carboidratos limpos e fibras.',
  };
}
