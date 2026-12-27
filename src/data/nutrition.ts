import {
  ActivityLevel,
  BiologicalSex,
  DayOfWeek,
  FoodCategory,
  FoodItem,
  MarketCategory,
  MealPlanTemplate,
  MealSlot,
  MealSlotId,
  NutritionObjective,
  QuickRecipe,
  RestrictionTag,
  ShoppingItem,
  UserProfile,
} from '../types';

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Proteínas',
  'Carboidratos',
  'Gorduras Boas',
  'Frutas',
  'Verduras',
  'Laticínios',
  'Bebidas',
];

export const MARKET_CATEGORIES: MarketCategory[] = [
  'Hortifrúti',
  'Proteínas e Carnes',
  'Laticínios/Alternativos',
  'Grãos e Mercearia',
  'Temperos/Outros',
];

export type RestrictionFilterGroup = 'restricao' | 'nutricao';

export const RESTRICTION_FILTERS: {
  id: RestrictionTag;
  label: string;
  group: RestrictionFilterGroup;
}[] = [
  { id: 'sem-acucar-refinado', label: 'Sem açúcar refinado', group: 'restricao' },
  { id: 'zero-acucar', label: 'Zero açúcar', group: 'restricao' },
  { id: 'baixo-sodio', label: 'Baixo sódio', group: 'restricao' },
  { id: 'sem-gluten', label: 'Sem glúten', group: 'restricao' },
  { id: 'sem-lactose', label: 'Sem lactose', group: 'restricao' },
  { id: 'vegetariano', label: 'Vegetariano', group: 'restricao' },
  { id: 'vegano', label: 'Vegano', group: 'restricao' },
  { id: 'rico-fibras', label: 'Rico em fibras', group: 'nutricao' },
  { id: 'alto-proteico', label: 'Alto proteico', group: 'nutricao' },
  { id: 'baixo-carbo', label: 'Baixo carbo', group: 'nutricao' },
  { id: 'light', label: 'Light / Baixa kcal', group: 'nutricao' },
];

// Built-in items with higher sodium (canned fish, processed cheeses, industrialized breads)
const HIGHER_SODIUM_FOOD_IDS = new Set([
  'atum-agua',
  'sardinha-agua',
  'requeijao-light-zerolac',
  'queijo-cottage',
  'mussarela-zero-lac',
  'pao-integral',
  'pao-frances',
  'rap10-fit',
]);

// Built-in industrialized items that may contain added refined sugar depending on brand
const REFINED_SUGAR_RISK_FOOD_IDS = new Set([
  'pao-integral',
  'pao-frances',
  'rap10-fit',
]);

// Built-in recipes using canned/processed high-sodium staples
const HIGHER_SODIUM_RECIPE_IDS = new Set([
  'rec-salada-atum',
  'rec-wrap-patinho',
]);

// Built-in recipes containing industrialized breads/wraps
const REFINED_SUGAR_RISK_RECIPE_IDS = new Set([
  'rec-wrap-patinho',
]);

/**
 * Deterministically appends derived nutritional & restriction tags
 * (baixo-sodio, sem-acucar-refinado, rico-fibras, baixo-carbo) to built-in foods
 * while preserving existing tags and leaving custom foods untouched.
 */
export function enrichBuiltInFoodTags(foods: FoodItem[]): FoodItem[] {
  const builtInIds = new Set<string>([
    'frango-peito', 'ovo-inteiro', 'clara-ovo', 'patinho-moido', 'tilapia-grelhada',
    'atum-agua', 'sardinha-agua', 'whey-concentrado', 'proteina-ervilha', 'tofu-firme',
    'pts-hidratada', 'lombo-suino', 'arroz-branco', 'arroz-integral', 'feijao-carioca',
    'feijao-preto', 'batata-doce', 'batata-inglesa', 'mandioca-cozida', 'aveia-flocos',
    'tapioca-goma', 'cuscuz-milho', 'pao-integral', 'pao-frances', 'macarrao-integral',
    'rap10-fit', 'lentilha-cozida', 'azeite-oliva', 'pasta-amendoim', 'abacate',
    'castanha-para', 'semente-chia', 'banana-prata', 'maca', 'mamao-formosa',
    'morango', 'melancia', 'laranja', 'brocolis', 'salada-verde', 'tomate',
    'espinafre', 'abobrinha', 'cenoura', 'iogurte-natural-desnatado',
    'iogurte-proteico-zerolac', 'requeijao-light-zerolac', 'queijo-cottage',
    'mussarela-zero-lac', 'leite-desnatado-zerolac', 'leite-amendoas-zero',
    'cafe-preto', 'agua-coco', 'cacau-100', 'quinoa-cozida', 'grao-bico',
    'salmao-grelhado', 'edamame-cozido', 'repolho-roxo',
  ]);

  return foods.map((f) => {
    if (f.isCustom || !builtInIds.has(f.id)) return f;
    const tagSet = new Set<RestrictionTag>(f.tags);
    if (!HIGHER_SODIUM_FOOD_IDS.has(f.id)) tagSet.add('baixo-sodio');
    if (!REFINED_SUGAR_RISK_FOOD_IDS.has(f.id)) tagSet.add('sem-acucar-refinado');
    if (
      f.fiber >= 2.7 ||
      (f.portionGrams > 0 && f.fiber >= 1.2 && (f.fiber / f.portionGrams) * 100 >= 6)
    ) {
      tagSet.add('rico-fibras');
    }
    if (f.carbs <= 5) {
      tagSet.add('baixo-carbo');
    }
    const nextTags = Array.from(tagSet);
    if (nextTags.length === f.tags.length) return f;
    return { ...f, tags: nextTags };
  });
}

export function enrichBuiltInRecipeTags(recipes: QuickRecipe[]): QuickRecipe[] {
  return recipes.map((r) => {
    const tagSet = new Set<RestrictionTag>(r.tags);
    if (!HIGHER_SODIUM_RECIPE_IDS.has(r.id)) tagSet.add('baixo-sodio');
    if (!REFINED_SUGAR_RISK_RECIPE_IDS.has(r.id)) tagSet.add('sem-acucar-refinado');
    if (r.fiber >= 4) tagSet.add('rico-fibras');
    if (r.carbs <= 12) tagSet.add('baixo-carbo');
    const nextTags = Array.from(tagSet);
    if (nextTags.length === r.tags.length) return r;
    return { ...r, tags: nextTags };
  });
}

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; factor: number; desc: string }[] = [
  { id: 'sedentario', label: 'Sedentário', factor: 1.2, desc: 'Pouco ou nenhum treino' },
  { id: 'leve', label: 'Leve (1–3x/sem)', factor: 1.375, desc: 'Treino leve semanal' },
  { id: 'moderado', label: 'Moderado (3–5x/sem)', factor: 1.55, desc: 'Musculação regular' },
  { id: 'ativo', label: 'Ativo (6–7x/sem)', factor: 1.725, desc: 'Treino intenso diário' },
  { id: 'muito-ativo', label: 'Muito Ativo', factor: 1.9, desc: 'Atleta / 2x ao dia' },
];

export const NUTRITION_OBJECTIVES: {
  id: NutritionObjective;
  label: string;
  kcalDelta: number;
  desc: string;
}[] = [
  { id: 'cutting', label: 'Cutting / Definição', kcalDelta: -450, desc: 'Déficit moderado preservando massa magra' },
  { id: 'recomposicao', label: 'Recomposição', kcalDelta: -150, desc: 'Leve déficit com proteína elevada' },
  { id: 'manutencao', label: 'Manutenção', kcalDelta: 0, desc: 'Estabilidade de peso e performance' },
  { id: 'bulking', label: 'Bulking / Hipertrofia', kcalDelta: 300, desc: 'Superávit limpo para ganho muscular' },
];

export const DEFAULT_MEAL_SLOTS_META: { id: MealSlotId; name: string; suggestedTime: string }[] = [
  { id: 'cafe', name: 'Café da Manhã', suggestedTime: '07:30' },
  { id: 'almoco', name: 'Almoço', suggestedTime: '12:30' },
  { id: 'lanche', name: 'Lanche da Tarde', suggestedTime: '16:00' },
  { id: 'pre-pos', name: 'Pré / Pós-Treino', suggestedTime: '18:30' },
  { id: 'jantar', name: 'Jantar', suggestedTime: '20:30' },
  { id: 'ceia', name: 'Ceia', suggestedTime: '22:00' },
];

export interface MacroTargetsResult {
  tmb: number;
  get: number;
  targetKcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  isCustom: boolean;
}

/**
 * Offline Mifflin-St Jeor equation + GET + macro split tailored for strength training.
 */
export function calculateNutritionTargets(profile: UserProfile): MacroTargetsResult {
  const weight = Math.max(30, profile.weightKg || 78);
  const height = Math.max(120, profile.heightCm || 175);
  const age = Math.max(14, Math.min(95, profile.age ?? 28));
  const sex: BiologicalSex = profile.sex ?? 'masculino';
  const activity =
    ACTIVITY_LEVELS.find((a) => a.id === (profile.activityLevel ?? 'moderado')) ?? ACTIVITY_LEVELS[2];
  const obj: NutritionObjective = profile.nutritionObjective ?? 'recomposicao';
  const objMeta = NUTRITION_OBJECTIVES.find((o) => o.id === obj) ?? NUTRITION_OBJECTIVES[1];

  // Mifflin-St Jeor TMB
  const tmb =
    sex === 'masculino'
      ? Math.round(10 * weight + 6.25 * height - 5 * age + 5)
      : Math.round(10 * weight + 6.25 * height - 5 * age - 161);

  const get = Math.round(tmb * activity.factor);

  if (profile.customMacroTargets?.enabled) {
    return {
      tmb,
      get,
      targetKcal: Math.max(1000, Math.round(profile.customMacroTargets.kcal)),
      protein: Math.max(30, Math.round(profile.customMacroTargets.protein)),
      carbs: Math.max(20, Math.round(profile.customMacroTargets.carbs)),
      fat: Math.max(20, Math.round(profile.customMacroTargets.fat)),
      fiber: Math.max(10, Math.round(profile.customMacroTargets.fiber)),
      isCustom: true,
    };
  }

  const targetKcal = Math.max(1200, get + objMeta.kcalDelta);
  const proteinPerKg =
    obj === 'cutting' ? 2.1 : obj === 'recomposicao' ? 2.0 : obj === 'bulking' ? 1.8 : 1.7;
  const fatPerKg = obj === 'cutting' ? 0.8 : obj === 'bulking' ? 0.95 : 0.85;

  const protein = Math.round(weight * proteinPerKg);
  const fat = Math.round(weight * fatPerKg);
  const remainingKcal = Math.max(200, targetKcal - protein * 4 - fat * 9);
  const carbs = Math.round(remainingKcal / 4);
  const fiber = Math.round((targetKcal / 1000) * 14);

  return { tmb, get, targetKcal, protein, carbs, fat, fiber, isCustom: false };
}

export const DEFAULT_FOODS: FoodItem[] = [
  // PROTEÍNAS
  {
    id: 'frango-peito',
    name: 'Peito de Frango Grelhado',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'ovo-inteiro',
    name: 'Ovo Cozido / Mexido',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '2 unidades (100 g)',
    portionGrams: 100,
    unit: 'g',
    kcal: 155,
    protein: 13,
    carbs: 1.1,
    fat: 10.6,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'clara-ovo',
    name: 'Clara de Ovo',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '3 claras (100 g)',
    portionGrams: 100,
    unit: 'g',
    kcal: 52,
    protein: 11,
    carbs: 0.7,
    fat: 0.2,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'patinho-moido',
    name: 'Patinho Moído Cozido',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 219,
    protein: 32,
    carbs: 0,
    fat: 9,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'tilapia-grelhada',
    name: 'Filé de Tilápia Grelhado',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 128,
    protein: 26,
    carbs: 0,
    fat: 2.7,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'atum-agua',
    name: 'Atum Sólido em Água (Lata)',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '1 lata drenada (120 g)',
    portionGrams: 120,
    unit: 'g',
    kcal: 138,
    protein: 29,
    carbs: 0,
    fat: 1.5,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'sardinha-agua',
    name: 'Sardinha em Água',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 164,
    protein: 24,
    carbs: 0,
    fat: 7.2,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'whey-concentrado',
    name: 'Whey Protein Isolado (Zero Lactose)',
    category: 'Proteínas',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 scoop (30 g)',
    portionGrams: 30,
    unit: 'g',
    kcal: 112,
    protein: 26,
    carbs: 1.2,
    fat: 0.4,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'proteina-ervilha',
    name: 'Proteína Vegetal (Ervilha/Arroz)',
    category: 'Proteínas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 scoop (30 g)',
    portionGrams: 30,
    unit: 'g',
    kcal: 115,
    protein: 23,
    carbs: 2.5,
    fat: 1.5,
    fiber: 1,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano', 'alto-proteico'],
  },
  {
    id: 'tofu-firme',
    name: 'Tofu Firme',
    category: 'Proteínas',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 76,
    protein: 8.5,
    carbs: 1.9,
    fat: 4.2,
    fiber: 0.6,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'pts-hidratada',
    name: 'Proteína de Soja Texturizada (PTS)',
    category: 'Proteínas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g hidratada',
    portionGrams: 100,
    unit: 'g',
    kcal: 108,
    protein: 17,
    carbs: 8.5,
    fat: 0.6,
    fiber: 4.5,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano', 'alto-proteico'],
  },
  {
    id: 'lombo-suino',
    name: 'Lombo Suíno Grelhado',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 185,
    protein: 29,
    carbs: 0,
    fat: 7.2,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },

  // CARBOIDRATOS
  {
    id: 'arroz-branco',
    name: 'Arroz Branco Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g (4 col. sopa)',
    portionGrams: 100,
    unit: 'g',
    kcal: 128,
    protein: 2.5,
    carbs: 28,
    fat: 0.2,
    fiber: 1.6,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'arroz-integral',
    name: 'Arroz Integral Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 124,
    protein: 2.6,
    carbs: 25.8,
    fat: 1,
    fiber: 2.7,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'feijao-carioca',
    name: 'Feijão Carioca Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g (1 concha)',
    portionGrams: 100,
    unit: 'g',
    kcal: 76,
    protein: 4.8,
    carbs: 13.6,
    fat: 0.5,
    fiber: 8.5,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'feijao-preto',
    name: 'Feijão Preto Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g (1 concha)',
    portionGrams: 100,
    unit: 'g',
    kcal: 77,
    protein: 4.5,
    carbs: 14,
    fat: 0.5,
    fiber: 8.4,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'batata-doce',
    name: 'Batata-Doce Cozida',
    category: 'Carboidratos',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 86,
    protein: 1.6,
    carbs: 20,
    fat: 0.1,
    fiber: 2.6,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'batata-inglesa',
    name: 'Batata Inglesa Cozida',
    category: 'Carboidratos',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 77,
    protein: 2,
    carbs: 17.5,
    fat: 0.1,
    fiber: 1.8,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'mandioca-cozida',
    name: 'Mandioca / Aipim Cozido',
    category: 'Carboidratos',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 125,
    protein: 0.6,
    carbs: 30,
    fat: 0.3,
    fiber: 1.6,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'aveia-flocos',
    name: 'Aveia em Flocos Finos',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '30 g (2 col. sopa)',
    portionGrams: 30,
    unit: 'g',
    kcal: 117,
    protein: 4.3,
    carbs: 20,
    fat: 2.2,
    fiber: 2.9,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'tapioca-goma',
    name: 'Goma de Tapioca Hidratada',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '50 g (3 col. sopa)',
    portionGrams: 50,
    unit: 'g',
    kcal: 120,
    protein: 0,
    carbs: 30,
    fat: 0,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'cuscuz-milho',
    name: 'Cuscuz de Milho Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 113,
    protein: 2.2,
    carbs: 25.3,
    fat: 0.7,
    fiber: 2.1,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'pao-integral',
    name: 'Pão de Forma Integral',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '2 fatias (50 g)',
    portionGrams: 50,
    unit: 'g',
    kcal: 125,
    protein: 5.5,
    carbs: 21,
    fat: 1.8,
    fiber: 3.4,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'pao-frances',
    name: 'Pão Francês',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 unidade (50 g)',
    portionGrams: 50,
    unit: 'g',
    kcal: 150,
    protein: 4,
    carbs: 29,
    fat: 1.5,
    fiber: 1.1,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'macarrao-integral',
    name: 'Macarrão Integral Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 124,
    protein: 5.3,
    carbs: 26,
    fat: 0.5,
    fiber: 3.9,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'rap10-fit',
    name: 'Wrap Fit Integral (tipo Rap10)',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 disco (33 g)',
    portionGrams: 33,
    unit: 'g',
    kcal: 92,
    protein: 2.6,
    carbs: 15,
    fat: 2.1,
    fiber: 2.2,
    tags: ['zero-acucar', 'light', 'sem-lactose', 'vegetariano'],
  },
  {
    id: 'lentilha-cozida',
    name: 'Lentilha Cozida',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 116,
    protein: 9,
    carbs: 20,
    fat: 0.4,
    fiber: 7.9,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },

  // GORDURAS BOAS
  {
    id: 'azeite-oliva',
    name: 'Azeite de Oliva Extra Virgem',
    category: 'Gorduras Boas',
    marketCategory: 'Temperos/Outros',
    portionLabel: '1 col. sopa (10 ml)',
    portionGrams: 10,
    unit: 'ml',
    kcal: 88,
    protein: 0,
    carbs: 0,
    fat: 10,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'pasta-amendoim',
    name: 'Pasta de Amendoim Integral Zero Açúcar',
    category: 'Gorduras Boas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 col. sopa (15 g)',
    portionGrams: 15,
    unit: 'g',
    kcal: 90,
    protein: 4,
    carbs: 2.5,
    fat: 7.5,
    fiber: 1.2,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'abacate',
    name: 'Abacate In Natura',
    category: 'Gorduras Boas',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 160,
    protein: 2,
    carbs: 8.5,
    fat: 14.7,
    fiber: 6.7,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'castanha-para',
    name: 'Castanha-do-Pará / Amêndoas',
    category: 'Gorduras Boas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '20 g (punhado pequeno)',
    portionGrams: 20,
    unit: 'g',
    kcal: 130,
    protein: 3,
    carbs: 2.4,
    fat: 13,
    fiber: 1.5,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'semente-chia',
    name: 'Semente de Chia',
    category: 'Gorduras Boas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 col. sopa (15 g)',
    portionGrams: 15,
    unit: 'g',
    kcal: 73,
    protein: 2.5,
    carbs: 6.3,
    fat: 4.6,
    fiber: 5.1,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },

  // FRUTAS
  {
    id: 'banana-prata',
    name: 'Banana Prata',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 unidade média (75 g)',
    portionGrams: 75,
    unit: 'g',
    kcal: 74,
    protein: 1,
    carbs: 19.5,
    fat: 0.1,
    fiber: 1.5,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'maca',
    name: 'Maçã Fuji',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 unidade (130 g)',
    portionGrams: 130,
    unit: 'g',
    kcal: 72,
    protein: 0.4,
    carbs: 19,
    fat: 0.2,
    fiber: 3.1,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'mamao-formosa',
    name: 'Mamão Formosa / Papaia',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 fatia (150 g)',
    portionGrams: 150,
    unit: 'g',
    kcal: 64,
    protein: 0.8,
    carbs: 16.5,
    fat: 0.2,
    fiber: 2.7,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'morango',
    name: 'Morango Fresco',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 32,
    protein: 0.7,
    carbs: 7.7,
    fat: 0.3,
    fiber: 2,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'melancia',
    name: 'Melancia',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 fatia (200 g)',
    portionGrams: 200,
    unit: 'g',
    kcal: 60,
    protein: 1.2,
    carbs: 15,
    fat: 0.3,
    fiber: 0.8,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'laranja',
    name: 'Laranja Pêra',
    category: 'Frutas',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 unidade (140 g)',
    portionGrams: 140,
    unit: 'g',
    kcal: 65,
    protein: 1.3,
    carbs: 16,
    fat: 0.2,
    fiber: 3.1,
    tags: ['light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },

  // VERDURAS / LEGUMES
  {
    id: 'brocolis',
    name: 'Brócolis Cozido no Vapor',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 35,
    protein: 2.4,
    carbs: 7.2,
    fat: 0.4,
    fiber: 3.3,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'salada-verde',
    name: 'Salada Verde (Alface/Rúcula)',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '1 prato cheio (80 g)',
    portionGrams: 80,
    unit: 'g',
    kcal: 14,
    protein: 1.2,
    carbs: 2.5,
    fat: 0.2,
    fiber: 1.5,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'tomate',
    name: 'Tomate Salada',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 18,
    protein: 0.9,
    carbs: 3.9,
    fat: 0.2,
    fiber: 1.2,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'espinafre',
    name: 'Espinafre Refogado',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 23,
    protein: 2.9,
    carbs: 3.6,
    fat: 0.4,
    fiber: 2.2,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'abobrinha',
    name: 'Abobrinha Grelhada',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 17,
    protein: 1.2,
    carbs: 3.1,
    fat: 0.3,
    fiber: 1,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'cenoura',
    name: 'Cenoura Ralada / Cozida',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 35,
    protein: 0.8,
    carbs: 8.2,
    fat: 0.2,
    fiber: 2.8,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },

  // LATICÍNIOS / ALTERNATIVOS
  {
    id: 'iogurte-natural-desnatado',
    name: 'Iogurte Natural Desnatado Zero Açúcar',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 pote (170 g)',
    portionGrams: 170,
    unit: 'g',
    kcal: 70,
    protein: 7,
    carbs: 9,
    fat: 0.3,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'vegetariano'],
  },
  {
    id: 'iogurte-proteico-zerolac',
    name: 'Iogurte Proteico Zero Lactose (tipo YoPRO)',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 unidade (160 g)',
    portionGrams: 160,
    unit: 'g',
    kcal: 102,
    protein: 15,
    carbs: 7.5,
    fat: 1.2,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'requeijao-light-zerolac',
    name: 'Requeijão Light Zero Lactose',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 col. sopa (30 g)',
    portionGrams: 30,
    unit: 'g',
    kcal: 54,
    protein: 2.5,
    carbs: 1.5,
    fat: 4.2,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano'],
  },
  {
    id: 'queijo-cottage',
    name: 'Queijo Cottage',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '2 col. sopa (50 g)',
    portionGrams: 50,
    unit: 'g',
    kcal: 49,
    protein: 5.8,
    carbs: 1.7,
    fat: 2.1,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'mussarela-zero-lac',
    name: 'Queijo Mussarela Zero Lactose',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '2 fatias (30 g)',
    portionGrams: 30,
    unit: 'g',
    kcal: 90,
    protein: 7,
    carbs: 0.5,
    fat: 6.5,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
  },
  {
    id: 'leite-desnatado-zerolac',
    name: 'Leite Desnatado Zero Lactose',
    category: 'Laticínios',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 copo (200 ml)',
    portionGrams: 200,
    unit: 'ml',
    kcal: 68,
    protein: 6.5,
    carbs: 10,
    fat: 0.2,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano'],
  },

  // BEBIDAS / EXTRAS
  {
    id: 'leite-amendoas-zero',
    name: 'Bebida de Amêndoas Zero Açúcar',
    category: 'Bebidas',
    marketCategory: 'Laticínios/Alternativos',
    portionLabel: '1 copo (200 ml)',
    portionGrams: 200,
    unit: 'ml',
    kcal: 28,
    protein: 1,
    carbs: 0.6,
    fat: 2.3,
    fiber: 0.5,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'cafe-preto',
    name: 'Café Preto sem Açúcar',
    category: 'Bebidas',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '1 xícara (150 ml)',
    portionGrams: 150,
    unit: 'ml',
    kcal: 2,
    protein: 0.2,
    carbs: 0,
    fat: 0,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'agua-coco',
    name: 'Água de Coco Natural',
    category: 'Bebidas',
    marketCategory: 'Hortifrúti',
    portionLabel: '200 ml',
    portionGrams: 200,
    unit: 'ml',
    kcal: 38,
    protein: 0.4,
    carbs: 9,
    fat: 0,
    fiber: 0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'cacau-100',
    name: 'Cacau em Pó 100%',
    category: 'Bebidas',
    marketCategory: 'Temperos/Outros',
    portionLabel: '1 col. sopa (10 g)',
    portionGrams: 10,
    unit: 'g',
    kcal: 32,
    protein: 2.1,
    carbs: 1.5,
    fat: 1.2,
    fiber: 3.3,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
];

export const EXPANSION_FOODS_PACK: FoodItem[] = [
  {
    id: 'quinoa-cozida',
    name: 'Quinoa Cozida',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 120,
    protein: 4.4,
    carbs: 21.3,
    fat: 1.9,
    fiber: 2.8,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'grao-bico',
    name: 'Grão-de-Bico Cozido',
    category: 'Carboidratos',
    marketCategory: 'Grãos e Mercearia',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 164,
    protein: 8.9,
    carbs: 27.4,
    fat: 2.6,
    fiber: 7.6,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
  {
    id: 'salmao-grelhado',
    name: 'Salmão Grelhado',
    category: 'Proteínas',
    marketCategory: 'Proteínas e Carnes',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 206,
    protein: 22,
    carbs: 0,
    fat: 12.3,
    fiber: 0,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
  },
  {
    id: 'edamame-cozido',
    name: 'Edamame Cozido',
    category: 'Proteínas',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 121,
    protein: 11.9,
    carbs: 8.9,
    fat: 5.2,
    fiber: 5.2,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano', 'alto-proteico'],
  },
  {
    id: 'repolho-roxo',
    name: 'Repolho Roxo Refogado / Cru',
    category: 'Verduras',
    marketCategory: 'Hortifrúti',
    portionLabel: '100 g',
    portionGrams: 100,
    unit: 'g',
    kcal: 31,
    protein: 1.4,
    carbs: 7.4,
    fat: 0.2,
    fiber: 2.1,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
  },
];

export const DEFAULT_MEAL_PLANS: MealPlanTemplate[] = [
  {
    id: 'plan-economico',
    name: 'Econômico / Básico',
    subtitle: 'Arroz, feijão, frango, ovo, banana e aveia',
    objective: 'manutencao',
    description: 'Ingredientes baratos e fáceis de achar em qualquer mercado, ótimo para consistência diária.',
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose'],
    meals: {
      cafe: [
        { foodId: 'ovo-inteiro', quantity: 1.5 },
        { foodId: 'pao-frances', quantity: 1 },
        { foodId: 'banana-prata', quantity: 1 },
        { foodId: 'cafe-preto', quantity: 1 },
      ],
      almoco: [
        { foodId: 'frango-peito', quantity: 1.5 },
        { foodId: 'arroz-branco', quantity: 1.5 },
        { foodId: 'feijao-carioca', quantity: 1 },
        { foodId: 'salada-verde', quantity: 1 },
        { foodId: 'tomate', quantity: 1 },
        { foodId: 'azeite-oliva', quantity: 0.5 },
      ],
      lanche: [
        { foodId: 'aveia-flocos', quantity: 1 },
        { foodId: 'banana-prata', quantity: 1 },
        { foodId: 'pasta-amendoim', quantity: 1 },
      ],
      'pre-pos': [
        { foodId: 'ovo-inteiro', quantity: 1 },
        { foodId: 'tapioca-goma', quantity: 1 },
      ],
      jantar: [
        { foodId: 'frango-peito', quantity: 1.2 },
        { foodId: 'arroz-branco', quantity: 1 },
        { foodId: 'feijao-carioca', quantity: 1 },
        { foodId: 'brocolis', quantity: 1 },
      ],
      ceia: [{ foodId: 'leite-desnatado-zerolac', quantity: 1 }],
    },
  },
  {
    id: 'plan-cutting',
    name: 'Cutting / Definição',
    subtitle: 'Alta proteína, baixo carbo e alta saciedade',
    objective: 'cutting',
    description: 'Mantém a massa magra durante o déficit calórico com vegetais volumosos e opções leves.',
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
    meals: {
      cafe: [
        { foodId: 'clara-ovo', quantity: 1.5 },
        { foodId: 'ovo-inteiro', quantity: 1 },
        { foodId: 'morango', quantity: 1 },
        { foodId: 'cafe-preto', quantity: 1 },
      ],
      almoco: [
        { foodId: 'frango-peito', quantity: 1.6 },
        { foodId: 'arroz-integral', quantity: 1 },
        { foodId: 'brocolis', quantity: 1.5 },
        { foodId: 'salada-verde', quantity: 1 },
        { foodId: 'azeite-oliva', quantity: 0.5 },
      ],
      lanche: [
        { foodId: 'iogurte-proteico-zerolac', quantity: 1 },
        { foodId: 'morango', quantity: 1 },
      ],
      'pre-pos': [
        { foodId: 'whey-concentrado', quantity: 1 },
        { foodId: 'banana-prata', quantity: 1 },
      ],
      jantar: [
        { foodId: 'tilapia-grelhada', quantity: 1.8 },
        { foodId: 'abobrinha', quantity: 1.5 },
        { foodId: 'batata-doce', quantity: 1 },
      ],
      ceia: [{ foodId: 'clara-ovo', quantity: 1 }],
    },
  },
  {
    id: 'plan-recomp',
    name: 'Recomposição Corporal',
    subtitle: 'Proteína elevada e carbo ajustado ao treino',
    objective: 'recomposicao',
    description: 'Equilíbrio ideal para perder gordura e ganhar tônus muscular ao mesmo tempo.',
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
    meals: {
      cafe: [
        { foodId: 'ovo-inteiro', quantity: 1.5 },
        { foodId: 'tapioca-goma', quantity: 1 },
        { foodId: 'mamao-formosa', quantity: 1 },
        { foodId: 'cafe-preto', quantity: 1 },
      ],
      almoco: [
        { foodId: 'patinho-moido', quantity: 1.4 },
        { foodId: 'arroz-integral', quantity: 1.4 },
        { foodId: 'feijao-preto', quantity: 1 },
        { foodId: 'brocolis', quantity: 1 },
        { foodId: 'azeite-oliva', quantity: 0.5 },
      ],
      lanche: [
        { foodId: 'iogurte-proteico-zerolac', quantity: 1 },
        { foodId: 'aveia-flocos', quantity: 1 },
      ],
      'pre-pos': [
        { foodId: 'whey-concentrado', quantity: 1 },
        { foodId: 'banana-prata', quantity: 1 },
      ],
      jantar: [
        { foodId: 'frango-peito', quantity: 1.4 },
        { foodId: 'batata-doce', quantity: 1.5 },
        { foodId: 'salada-verde', quantity: 1 },
        { foodId: 'tomate', quantity: 1 },
      ],
      ceia: [{ foodId: 'castanha-para', quantity: 0.7 }],
    },
  },
  {
    id: 'plan-alto-proteico',
    name: 'Alto Teor Proteico (Bulking Limpo)',
    subtitle: 'Superávit controlado para ganho de massa',
    objective: 'bulking',
    description: 'Mais energia limpa no pré/pós-treino e refeições densas para sustentar treinos pesados.',
    tags: ['zero-acucar', 'sem-gluten', 'alto-proteico'],
    meals: {
      cafe: [
        { foodId: 'ovo-inteiro', quantity: 2 },
        { foodId: 'pao-integral', quantity: 1 },
        { foodId: 'mussarela-zero-lac', quantity: 1 },
        { foodId: 'banana-prata', quantity: 1 },
      ],
      almoco: [
        { foodId: 'patinho-moido', quantity: 1.6 },
        { foodId: 'arroz-branco', quantity: 2 },
        { foodId: 'feijao-carioca', quantity: 1.2 },
        { foodId: 'cenoura', quantity: 1 },
        { foodId: 'azeite-oliva', quantity: 1 },
      ],
      lanche: [
        { foodId: 'iogurte-proteico-zerolac', quantity: 1 },
        { foodId: 'aveia-flocos', quantity: 1.5 },
        { foodId: 'pasta-amendoim', quantity: 1.5 },
      ],
      'pre-pos': [
        { foodId: 'whey-concentrado', quantity: 1.2 },
        { foodId: 'mandioca-cozida', quantity: 1.5 },
      ],
      jantar: [
        { foodId: 'frango-peito', quantity: 1.6 },
        { foodId: 'macarrao-integral', quantity: 1.8 },
        { foodId: 'brocolis', quantity: 1 },
      ],
      ceia: [
        { foodId: 'queijo-cottage', quantity: 1.5 },
        { foodId: 'castanha-para', quantity: 1 },
      ],
    },
  },
  {
    id: 'plan-low-carb',
    name: 'Low Carb / Controle Glicêmico',
    subtitle: 'Baixo carboidrato, gorduras boas e vegetais',
    objective: 'cutting',
    description: 'Reduz oscilações de insulina mantendo alta saciedade com proteínas, folhas e azeite.',
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
    meals: {
      cafe: [
        { foodId: 'ovo-inteiro', quantity: 2 },
        { foodId: 'abacate', quantity: 0.6 },
        { foodId: 'cafe-preto', quantity: 1 },
      ],
      almoco: [
        { foodId: 'patinho-moido', quantity: 1.5 },
        { foodId: 'brocolis', quantity: 1.5 },
        { foodId: 'abobrinha', quantity: 1.5 },
        { foodId: 'salada-verde', quantity: 1 },
        { foodId: 'azeite-oliva', quantity: 1 },
      ],
      lanche: [
        { foodId: 'atum-agua', quantity: 1 },
        { foodId: 'tomate', quantity: 1 },
        { foodId: 'castanha-para', quantity: 1 },
      ],
      'pre-pos': [
        { foodId: 'whey-concentrado', quantity: 1 },
        { foodId: 'semente-chia', quantity: 1 },
      ],
      jantar: [
        { foodId: 'tilapia-grelhada', quantity: 1.8 },
        { foodId: 'espinafre', quantity: 1.5 },
        { foodId: 'azeite-oliva', quantity: 1 },
      ],
      ceia: [{ foodId: 'mussarela-zero-lac', quantity: 1 }],
    },
  },
];

export const DEFAULT_RECIPES: QuickRecipe[] = [
  {
    id: 'rec-crepioca',
    name: 'Crepioca Proteica de Frigideira',
    prepMinutes: 6,
    servings: 1,
    kcal: 245,
    protein: 19,
    carbs: 23,
    fat: 8.5,
    fiber: 0.5,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
    ingredients: [
      { foodId: 'tapioca-goma', name: 'Goma de tapioca', quantityLabel: '2 col. sopa (35 g)', marketCategory: 'Grãos e Mercearia' },
      { foodId: 'ovo-inteiro', name: 'Ovos', quantityLabel: '1 ovo + 2 claras', marketCategory: 'Proteínas e Carnes' },
      { name: 'Sal e orégano', quantityLabel: 'a gosto', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Bata o ovo, as claras, a goma de tapioca e o sal com um garfo.',
      'Despeje em frigideira antiaderente quente por 2 minutos de cada lado.',
      'Recheie com frango desfiado, cottage ou tomate com orégano.',
    ],
    mealFoodId: 'tapioca-goma',
  },
  {
    id: 'rec-omelete-espinafre',
    name: 'Omelete de Claras com Espinafre',
    prepMinutes: 8,
    servings: 1,
    kcal: 198,
    protein: 24,
    carbs: 4.8,
    fat: 8.8,
    fiber: 2.2,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
    ingredients: [
      { foodId: 'clara-ovo', name: 'Claras de ovo', quantityLabel: '3 claras', marketCategory: 'Proteínas e Carnes' },
      { foodId: 'ovo-inteiro', name: 'Ovo inteiro', quantityLabel: '1 unidade', marketCategory: 'Proteínas e Carnes' },
      { foodId: 'espinafre', name: 'Espinafre fresco', quantityLabel: '1 xícara', marketCategory: 'Hortifrúti' },
      { foodId: 'tomate', name: 'Tomate picado', quantityLabel: '1/2 unidade', marketCategory: 'Hortifrúti' },
    ],
    steps: [
      'Refogue rapidamente o espinafre e o tomate na frigideira.',
      'Despeje os ovos batidos com sal e pimenta-do-reino.',
      'Cozinhe em fogo baixo tampado por 3 minutos e dobre ao meio.',
    ],
    mealFoodId: 'ovo-inteiro',
  },
  {
    id: 'rec-overnight-oats',
    name: 'Overnight Oats Proteico',
    prepMinutes: 5,
    servings: 1,
    kcal: 292,
    protein: 21,
    carbs: 37,
    fat: 5.5,
    fiber: 6.2,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano', 'alto-proteico'],
    ingredients: [
      { foodId: 'aveia-flocos', name: 'Aveia em flocos', quantityLabel: '3 col. sopa (35 g)', marketCategory: 'Grãos e Mercearia' },
      { foodId: 'iogurte-proteico-zerolac', name: 'Iogurte proteico zero lactose', quantityLabel: '1 pote (160 g)', marketCategory: 'Laticínios/Alternativos' },
      { foodId: 'semente-chia', name: 'Semente de chia', quantityLabel: '1 col. chá', marketCategory: 'Grãos e Mercearia' },
      { foodId: 'morango', name: 'Morangos picados', quantityLabel: '80 g', marketCategory: 'Hortifrúti' },
    ],
    steps: [
      'Misture aveia, chia e iogurte proteico em um pote com tampa.',
      'Cubra com os morangos picados.',
      'Deixe na geladeira por pelo menos 2 horas (ou durante a noite).',
    ],
    mealFoodId: 'iogurte-proteico-zerolac',
  },
  {
    id: 'rec-panqueca-banana',
    name: 'Panqueca Rápida de Banana e Aveia',
    prepMinutes: 7,
    servings: 1,
    kcal: 280,
    protein: 15,
    carbs: 40,
    fat: 6.5,
    fiber: 4.4,
    tags: ['zero-acucar', 'sem-lactose', 'vegetariano'],
    ingredients: [
      { foodId: 'banana-prata', name: 'Banana prata madura', quantityLabel: '1 unidade', marketCategory: 'Hortifrúti' },
      { foodId: 'aveia-flocos', name: 'Aveia em flocos finos', quantityLabel: '2 col. sopa (30 g)', marketCategory: 'Grãos e Mercearia' },
      { foodId: 'ovo-inteiro', name: 'Ovo', quantityLabel: '1 unidade', marketCategory: 'Proteínas e Carnes' },
      { name: 'Canela em pó', quantityLabel: 'a gosto', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Amasse bem a banana com um garfo e misture com o ovo, a aveia e a canela.',
      'Doure em frigideira antiaderente por cerca de 2 minutos cada lado.',
      'Sirva com fio de pasta de amendoim se desejar energia extra.',
    ],
    mealFoodId: 'banana-prata',
  },
  {
    id: 'rec-shake-pre-treino',
    name: 'Shake Pré-Treino Zero Lactose',
    prepMinutes: 3,
    servings: 1,
    kcal: 214,
    protein: 28,
    carbs: 21,
    fat: 2.8,
    fiber: 2.0,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'alto-proteico'],
    ingredients: [
      { foodId: 'whey-concentrado', name: 'Whey isolado zero lactose', quantityLabel: '1 scoop (30 g)', marketCategory: 'Laticínios/Alternativos' },
      { foodId: 'banana-prata', name: 'Banana prata', quantityLabel: '1 unidade', marketCategory: 'Hortifrúti' },
      { foodId: 'leite-amendoas-zero', name: 'Bebida de amêndoas zero', quantityLabel: '200 ml', marketCategory: 'Laticínios/Alternativos' },
      { foodId: 'cafe-preto', name: 'Café frio (opcional)', quantityLabel: '50 ml', marketCategory: 'Grãos e Mercearia' },
    ],
    steps: [
      'Bata todos os ingredientes no liquidificador com pedras de gelo por 25 segundos.',
      'Consuma 30 a 45 minutos antes do treino.',
    ],
    mealFoodId: 'whey-concentrado',
  },
  {
    id: 'rec-salada-atum',
    name: 'Salada Completa de Atum',
    prepMinutes: 8,
    servings: 1,
    kcal: 245,
    protein: 31,
    carbs: 11,
    fat: 8.5,
    fiber: 4.1,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
    ingredients: [
      { foodId: 'atum-agua', name: 'Atum em água drenado', quantityLabel: '1 lata (120 g)', marketCategory: 'Proteínas e Carnes' },
      { foodId: 'salada-verde', name: 'Mix de folhas verdes', quantityLabel: '1 prato', marketCategory: 'Hortifrúti' },
      { foodId: 'tomate', name: 'Tomate cereja/salada', quantityLabel: '1 unidade', marketCategory: 'Hortifrúti' },
      { foodId: 'cenoura', name: 'Cenoura ralada', quantityLabel: '50 g', marketCategory: 'Hortifrúti' },
      { foodId: 'azeite-oliva', name: 'Azeite extra virgem', quantityLabel: '1 col. sobremesa', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Monte uma cama com as folhas, o tomate picado e a cenoura ralada.',
      'Espalhe o atum drenado por cima.',
      'Tempere com limão, sal e azeite na hora de servir.',
    ],
    mealFoodId: 'atum-agua',
  },
  {
    id: 'rec-bowl-frango',
    name: 'Bowl de Frango com Batata-Doce',
    prepMinutes: 15,
    servings: 1,
    kcal: 345,
    protein: 38,
    carbs: 31,
    fat: 6.5,
    fiber: 5.5,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'alto-proteico'],
    ingredients: [
      { foodId: 'frango-peito', name: 'Peito de frango em cubos', quantityLabel: '120 g', marketCategory: 'Proteínas e Carnes' },
      { foodId: 'batata-doce', name: 'Batata-doce em cubos', quantityLabel: '130 g', marketCategory: 'Hortifrúti' },
      { foodId: 'brocolis', name: 'Brócolis cozido', quantityLabel: '80 g', marketCategory: 'Hortifrúti' },
      { foodId: 'azeite-oliva', name: 'Azeite de oliva', quantityLabel: '1 col. chá', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Cozinhe a batata-doce e o brócolis no vapor ou micro-ondas por 6 minutos.',
      'Grelhe os cubos de frango temperados com páprica, alho e sal.',
      'Junte tudo no bowl e finalize com azeite.',
    ],
    mealFoodId: 'frango-peito',
  },
  {
    id: 'rec-wrap-patinho',
    name: 'Wrap Fit de Patinho Moído',
    prepMinutes: 12,
    servings: 1,
    kcal: 310,
    protein: 30,
    carbs: 20,
    fat: 11.5,
    fiber: 3.4,
    tags: ['zero-acucar', 'sem-lactose', 'alto-proteico'],
    ingredients: [
      { foodId: 'rap10-fit', name: 'Wrap fit integral', quantityLabel: '1 disco', marketCategory: 'Grãos e Mercearia' },
      { foodId: 'patinho-moido', name: 'Patinho moído refogado', quantityLabel: '90 g', marketCategory: 'Proteínas e Carnes' },
      { foodId: 'salada-verde', name: 'Alface americana', quantityLabel: '2 folhas', marketCategory: 'Hortifrúti' },
      { foodId: 'tomate', name: 'Tomate fatiado', quantityLabel: '2 rodelas', marketCategory: 'Hortifrúti' },
    ],
    steps: [
      'Aqueça o disco de wrap na frigideira por 30 segundos.',
      'Recheie com patinho moído já pronto, alface e tomate.',
      'Enrole firme e sele na frigideira por 1 minuto.',
    ],
    mealFoodId: 'patinho-moido',
  },
  {
    id: 'rec-mousse-abacate',
    name: 'Mousse de Abacate com Cacau (Vegano)',
    prepMinutes: 5,
    servings: 2,
    kcal: 148,
    protein: 3,
    carbs: 8.5,
    fat: 12.2,
    fiber: 6.5,
    tags: ['zero-acucar', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
    ingredients: [
      { foodId: 'abacate', name: 'Abacate maduro', quantityLabel: '160 g', marketCategory: 'Hortifrúti' },
      { foodId: 'cacau-100', name: 'Cacau em pó 100%', quantityLabel: '2 col. sopa', marketCategory: 'Temperos/Outros' },
      { name: 'Adoçante culinário (stevia/xilitol)', quantityLabel: 'a gosto', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Bata o abacate, o cacau 100% e o adoçante até ficar bem cremoso.',
      'Sirva gelado; excelente opção de doce sem açúcar para a ceia.',
    ],
    mealFoodId: 'abacate',
  },
  {
    id: 'rec-bowl-tofu',
    name: 'Tofu Mexido Vegano Rápido',
    prepMinutes: 10,
    servings: 1,
    kcal: 192,
    protein: 15,
    carbs: 11,
    fat: 10.5,
    fiber: 3.1,
    tags: ['zero-acucar', 'light', 'sem-gluten', 'sem-lactose', 'vegetariano', 'vegano'],
    ingredients: [
      { foodId: 'tofu-firme', name: 'Tofu firme amassado', quantityLabel: '140 g', marketCategory: 'Laticínios/Alternativos' },
      { foodId: 'espinafre', name: 'Espinafre', quantityLabel: '1 xícara', marketCategory: 'Hortifrúti' },
      { foodId: 'tomate', name: 'Tomate picado', quantityLabel: '1/2 unidade', marketCategory: 'Hortifrúti' },
      { name: 'Cúrcuma, sal e azeite', quantityLabel: 'a gosto', marketCategory: 'Temperos/Outros' },
    ],
    steps: [
      'Esfarele o tofu com as mãos diretamente na frigideira com um fio de azeite.',
      'Tempere com cúrcuma e sal; refogue por 4 minutos.',
      'Junte o tomate e o espinafre até murchar e sirva.',
    ],
    mealFoodId: 'tofu-firme',
  },
];

export function createInitialWeeklyAdherence(): Record<DayOfWeek, boolean> {
  return {
    seg: false,
    ter: false,
    qua: false,
    qui: false,
    sex: false,
    sab: false,
    dom: false,
  };
}

export function buildMealsFromPlan(plan: MealPlanTemplate): MealSlot[] {
  return DEFAULT_MEAL_SLOTS_META.map((meta) => ({
    id: meta.id,
    name: meta.name,
    suggestedTime: meta.suggestedTime,
    completed: false,
    items: (plan.meals[meta.id] ?? []).map((entry, idx) => ({
      id: `${plan.id}-${meta.id}-${idx}-${Date.now().toString(36)}`,
      foodId: entry.foodId,
      quantity: entry.quantity,
    })),
  }));
}

export function computeMacrosForEntries(
  items: { foodId: string; quantity: number }[],
  foodMap: Map<string, FoodItem>
) {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;
  for (const item of items) {
    const f = foodMap.get(item.foodId);
    if (!f) continue;
    const q = Math.max(0, item.quantity);
    kcal += f.kcal * q;
    protein += f.protein * q;
    carbs += f.carbs * q;
    fat += f.fat * q;
    fiber += f.fiber * q;
  }
  return {
    kcal: Math.round(kcal),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
  };
}

/**
 * Offline smart equivalent food substitution based on category, macro proximity,
 * profile dietary restrictions, and items already checked on the shopping list.
 */
export function findEquivalentFoods(
  source: FoodItem,
  allFoods: FoodItem[],
  activeFilters: RestrictionTag[] = [],
  options?: {
    profileRestrictions?: RestrictionTag[];
    shoppingList?: ShoppingItem[];
  }
): { food: FoodItem; suggestedQty: number; reason: string; inShoppingChecked?: boolean }[] {
  const combinedFilters = Array.from(
    new Set([...(options?.profileRestrictions ?? []), ...activeFilters])
  );

  const checkedNames = (options?.shoppingList ?? [])
    .filter((i) => i.checked)
    .map((i) => i.name.trim().toLowerCase())
    .filter((n) => n.length >= 3);

  const isInCheckedShopping = (foodName: string): boolean => {
    if (checkedNames.length === 0) return false;
    const lower = foodName.toLowerCase();
    const baseToken = lower.split(' ')[0];
    return checkedNames.some(
      (cn) => cn.includes(lower) || lower.includes(cn) || (baseToken.length >= 4 && cn.includes(baseToken))
    );
  };

  const candidates = allFoods.filter((f) => {
    if (f.id === source.id) return false;
    if (combinedFilters.length > 0 && !combinedFilters.every((tag) => f.tags.includes(tag))) {
      return false;
    }
    return true;
  });

  const scored = candidates.map((f) => {
    const sameCatBonus = f.category === source.category ? 0 : 25;
    const inShoppingChecked = isInCheckedShopping(f.name);
    const shoppingBonus = inShoppingChecked ? -18 : 0;

    let ratio = 1;
    let reason = 'Calorias semelhantes';
    if (source.category === 'Proteínas' && source.protein > 5 && f.protein > 3) {
      ratio = source.protein / f.protein;
      reason = 'Mesma faixa de proteína';
    } else if (source.category === 'Carboidratos' && source.carbs > 5 && f.carbs > 3) {
      ratio = source.carbs / f.carbs;
      reason = 'Mesma faixa de carboidrato';
    } else if (source.category === 'Gorduras Boas' && source.fat > 3 && f.fat > 2) {
      ratio = source.fat / f.fat;
      reason = 'Mesma faixa de gorduras boas';
    } else if (source.kcal > 0 && f.kcal > 0) {
      ratio = source.kcal / f.kcal;
    }

    const clampedRatio = Math.max(0.3, Math.min(3.0, Math.round(ratio * 10) / 10));
    const macroDiff =
      Math.abs(f.protein * clampedRatio - source.protein) * 2 +
      Math.abs(f.carbs * clampedRatio - source.carbs) * 1.2 +
      Math.abs(f.fat * clampedRatio - source.fat) * 2.5 +
      Math.abs(f.kcal * clampedRatio - source.kcal) * 0.2;

    return {
      food: f,
      suggestedQty: clampedRatio,
      reason,
      inShoppingChecked,
      score: macroDiff + sameCatBonus + shoppingBonus,
    };
  });

  return scored
    .sort((a, b) => a.score - b.score)
    .slice(0, 6)
    .map(({ food, suggestedQty, reason, inShoppingChecked }) => ({
      food,
      suggestedQty,
      reason,
      inShoppingChecked,
    }));
}
