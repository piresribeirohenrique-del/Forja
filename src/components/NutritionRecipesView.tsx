import { useState, useMemo } from 'react';
import { Clock, Search, ShoppingCart, Plus, X, ChevronDown, ChevronUp } from 'lucide-react';
import { MealSlotId, QuickRecipe, RestrictionTag, ShoppingItem } from '../types';
import { DEFAULT_MEAL_SLOTS_META, RESTRICTION_FILTERS } from '../data/nutrition';
import { generateId } from '../services/storage';

interface Props {
  recipes: QuickRecipe[];
  onAddRecipeToMeal: (mealId: MealSlotId, recipe: QuickRecipe) => void;
  onSendIngredientsToShopping: (items: ShoppingItem[]) => void;
  onNotify: (msg: string) => void;
}

export function NutritionRecipesView({
  recipes,
  onAddRecipeToMeal,
  onSendIngredientsToShopping,
  onNotify,
}: Props) {
  const [search, setSearch] = useState('');
  const [activeTags, setActiveTags] = useState<RestrictionTag[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(recipes[0]?.id ?? null);
  const [targetRecipe, setTargetRecipe] = useState<QuickRecipe | null>(null);

  const toggleTag = (tag: RestrictionTag) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const tagMap = useMemo(() => {
    const m = new Map<RestrictionTag, string>();
    for (const r of RESTRICTION_FILTERS) m.set(r.id, r.label);
    return m;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      const mText =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q));
      const mTags = activeTags.every((t) => r.tags.includes(t));
      return mText && mTags;
    });
  }, [recipes, search, activeTags]);

  const handleSendToList = (r: QuickRecipe) => {
    const items: ShoppingItem[] = r.ingredients.map((ing) => ({
      id: generateId('shop'),
      name: ing.name,
      quantityLabel: ing.quantityLabel,
      marketCategory: ing.marketCategory,
      checked: false,
      source: 'receita',
    }));
    onSendIngredientsToShopping(items);
    onNotify(`${items.length} ingredientes enviados para a Lista de Compras!`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
          Receitas Rápidas Offline
        </h1>
        <p className="text-xs text-[#9CA3AF]">
          Preparos práticos de 3 a 15 minutos com macros por porção e envio direto para o diário ou lista de compras.
        </p>
      </div>

      {/* Search & Combinable Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar receita ou ingrediente..."
            className="w-full min-h-[46px] rounded-xl bg-[#141619] border border-[#262A31] pl-10 pr-4 text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {RESTRICTION_FILTERS.map((rf) => {
            const active = activeTags.includes(rf.id);
            return (
              <button
                key={rf.id}
                type="button"
                onClick={() => toggleTag(rf.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                    : 'bg-[#141619] border-[#262A31] text-[#C4C9D4]'
                }`}
              >
                {rf.label}
              </button>
            );
          })}
          {activeTags.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTags([])}
              className="min-h-[36px] px-3 rounded-lg text-xs text-[#F97316] whitespace-nowrap shrink-0"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((r) => {
          const isOpen = expandedId === r.id;
          return (
            <article
              key={r.id}
              className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : r.id)}
                className="w-full text-left flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-2xl font-bold text-[#F1F3F5] leading-tight">
                    {r.name}
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-1 flex items-center gap-2 font-mono-nums flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[#A3E635]">
                      <Clock className="w-3.5 h-3.5" />
                      {r.prepMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{r.servings} porção(ões)</span>
                    <span aria-hidden="true">·</span>
                    <span>{r.kcal} kcal</span>
                  </p>
                </div>
                <span className="w-9 h-9 rounded-lg bg-[#1C1F24] flex items-center justify-center text-[#9CA3AF] shrink-0">
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-[#22262C] font-mono-nums text-center">
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Prot</p>
                  <p className="text-sm font-bold text-[#A3E635]">{r.protein}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Carb</p>
                  <p className="text-sm font-bold text-[#F1F3F5]">{r.carbs}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Gord</p>
                  <p className="text-sm font-bold text-[#F1F3F5]">{r.fat}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Fibra</p>
                  <p className="text-sm font-bold text-[#F1F3F5]">{r.fiber}g</p>
                </div>
              </div>

              {r.tags.length > 0 && (
                <p className="text-[10px] text-[#6B7280]">
                  {r.tags.map((t) => tagMap.get(t)).filter(Boolean).join(' · ')}
                </p>
              )}

              {isOpen && (
                <div className="pt-3 border-t border-[#262A31] space-y-3">
                  <div>
                    <h4 className="text-xs font-semibold text-[#F1F3F5] mb-1.5">Ingredientes</h4>
                    <ul className="space-y-1 text-xs text-[#C4C9D4]">
                      {r.ingredients.map((ing, i) => (
                        <li key={i} className="flex items-center justify-between gap-2">
                          <span>{ing.name}</span>
                          <span className="font-mono-nums text-[#9CA3AF] shrink-0">{ing.quantityLabel}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-[#F1F3F5] mb-1.5">Modo de preparo</h4>
                    <ol className="space-y-1.5 text-xs text-[#C4C9D4] leading-relaxed list-decimal list-inside">
                      {r.steps.map((st, i) => (
                        <li key={i}>{st}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#22262C]">
                <button
                  type="button"
                  onClick={() => setTargetRecipe(r)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add à refeição
                </button>
                <button
                  type="button"
                  onClick={() => handleSendToList(r)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-[#E5E7EB] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-[#F97316]" />
                  Lista de compras
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="py-10 text-center text-sm text-[#9CA3AF]">
          Nenhuma receita corresponde aos filtros selecionados.
        </p>
      )}

      {/* Select Meal Slot Modal */}
      {targetRecipe && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setTargetRecipe(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Enviar receita para:
              </h3>
              <button type="button" onClick={() => setTargetRecipe(null)} className="text-[#9CA3AF]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#9CA3AF]">{targetRecipe.name}</p>
            <div className="grid grid-cols-2 gap-2">
              {DEFAULT_MEAL_SLOTS_META.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    onAddRecipeToMeal(slot.id, targetRecipe);
                    setTargetRecipe(null);
                  }}
                  className="min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#A3E635] hover:text-[#0C0D0F] text-xs font-semibold text-[#F1F3F5] transition-colors px-2"
                >
                  {slot.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
