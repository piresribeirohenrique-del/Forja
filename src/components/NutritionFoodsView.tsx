import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Trash2,
  ArrowLeftRight,
  Upload,
  Download,
  X,
  Check,
  Copy,
  ShoppingCart,
} from 'lucide-react';
import {
  FoodCategory,
  FoodItem,
  MarketCategory,
  MealSlotId,
  RestrictionTag,
  ShoppingItem,
} from '../types';
import {
  DEFAULT_MEAL_SLOTS_META,
  EXPANSION_FOODS_PACK,
  FOOD_CATEGORIES,
  MARKET_CATEGORIES,
  RESTRICTION_FILTERS,
  enrichBuiltInFoodTags,
  findEquivalentFoods,
} from '../data/nutrition';
import { generateId } from '../services/storage';

interface Props {
  foods: FoodItem[];
  onAddFood: (food: FoodItem) => void;
  onDeleteCustomFood: (id: string) => void;
  onImportFoods: (list: FoodItem[]) => { added: number; skipped: number };
  onAddFoodToMeal: (mealId: MealSlotId, foodId: string, quantity: number) => void;
  onBulkSendFoodsToShopping: (items: ShoppingItem[]) => void;
  onBulkDeleteCustomFoods: (ids: string[]) => void;
  onNotify: (msg: string) => void;
}

export function NutritionFoodsView({
  foods,
  onAddFood,
  onDeleteCustomFood,
  onImportFoods,
  onAddFoodToMeal,
  onBulkSendFoodsToShopping,
  onBulkDeleteCustomFoods,
  onNotify,
}: Props) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todos');
  const [activeTags, setActiveTags] = useState<RestrictionTag[]>([]);
  const [showNewForm, setShowNewForm] = useState(false);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // Quick Swap Viewer
  const [inspectSwapFood, setInspectSwapFood] = useState<FoodItem | null>(null);
  const [quickAddFood, setQuickAddFood] = useState<FoodItem | null>(null);

  // Bulk selection state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);
  const [bulkMealModal, setBulkMealModal] = useState(false);

  const toggleSelectFood = (id: string) => {
    setSelectedFoodIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Custom Food Form
  const [fName, setFName] = useState('');
  const [fCat, setFCat] = useState<FoodCategory>('Proteínas');
  const [fMarket, setFMarket] = useState<MarketCategory>('Proteínas e Carnes');
  const [fPortionLabel, setFPortionLabel] = useState('100 g');
  const [fGrams, setFGrams] = useState('100');
  const [fUnit, setFUnit] = useState<'g' | 'ml' | 'un'>('g');
  const [fKcal, setFKcal] = useState('');
  const [fProt, setFProt] = useState('');
  const [fCarb, setFCarb] = useState('');
  const [fFat, setFFat] = useState('');
  const [fFiber, setFFiber] = useState('0');
  const [fTags, setFTags] = useState<RestrictionTag[]>([]);

  const toggleTag = (tag: RestrictionTag) => {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      const mCat = categoryFilter === 'Todos' || f.category === categoryFilter;
      const mText = !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      const mTags = activeTags.every((t) => f.tags.includes(t));
      return mCat && mText && mTags;
    });
  }, [foods, search, categoryFilter, activeTags]);

  const restrictionGroupFilters = useMemo(
    () => RESTRICTION_FILTERS.filter((rf) => rf.group === 'restricao'),
    []
  );
  const nutritionGroupFilters = useMemo(
    () => RESTRICTION_FILTERS.filter((rf) => rf.group === 'nutricao'),
    []
  );

  // Live compatible counts for each filter given current search, category, and already-selected tags
  const filterCounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseFoods = foods.filter((f) => {
      const mCat = categoryFilter === 'Todos' || f.category === categoryFilter;
      const mText = !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      return mCat && mText;
    });
    const counts = new Map<RestrictionTag, number>();
    for (const rf of RESTRICTION_FILTERS) {
      const mustMatch = activeTags.includes(rf.id) ? activeTags : [...activeTags, rf.id];
      counts.set(
        rf.id,
        baseFoods.filter((f) => mustMatch.every((t) => f.tags.includes(t))).length
      );
    }
    return counts;
  }, [foods, search, categoryFilter, activeTags]);

  const swapResults = useMemo(() => {
    if (!inspectSwapFood) return [];
    return findEquivalentFoods(inspectSwapFood, foods, activeTags);
  }, [inspectSwapFood, foods, activeTags]);

  const tagLabelMap = useMemo(() => {
    const m = new Map<RestrictionTag, string>();
    for (const r of RESTRICTION_FILTERS) m.set(r.id, r.label);
    return m;
  }, []);

  const handleCreateFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName.trim()) return;
    const item: FoodItem = {
      id: generateId('food'),
      name: fName.trim(),
      category: fCat,
      marketCategory: fMarket,
      portionLabel: fPortionLabel.trim() || '100 g',
      portionGrams: Math.max(1, parseFloat(fGrams) || 100),
      unit: fUnit,
      kcal: Math.max(0, parseFloat(fKcal.replace(',', '.')) || 0),
      protein: Math.max(0, parseFloat(fProt.replace(',', '.')) || 0),
      carbs: Math.max(0, parseFloat(fCarb.replace(',', '.')) || 0),
      fat: Math.max(0, parseFloat(fFat.replace(',', '.')) || 0),
      fiber: Math.max(0, parseFloat(fFiber.replace(',', '.')) || 0),
      tags: fTags,
      isCustom: true,
    };
    onAddFood(item);
    setFName('');
    setFKcal('');
    setFProt('');
    setFCarb('');
    setFFat('');
    setFFiber('0');
    setFTags([]);
    setShowNewForm(false);
    onNotify(`Alimento "${item.name}" cadastrado!`);
  };

  const handleImportJson = (raw: string) => {
    setImportMsg(null);
    try {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.foods) ? parsed.foods : null;
      if (!arr) {
        setImportMsg('Formato inválido. Envie um array JSON de alimentos ou objeto com campo "foods".');
        return;
      }
      const valid: FoodItem[] = arr
        .filter((item: Partial<FoodItem>) => item && typeof item.name === 'string' && item.name.trim())
        .map((item: Partial<FoodItem>) => ({
          id: item.id && typeof item.id === 'string' ? item.id : generateId('imp-food'),
          name: item.name!.trim(),
          category: FOOD_CATEGORIES.includes(item.category as FoodCategory) ? (item.category as FoodCategory) : 'Carboidratos',
          marketCategory: MARKET_CATEGORIES.includes(item.marketCategory as MarketCategory)
            ? (item.marketCategory as MarketCategory)
            : 'Grãos e Mercearia',
          portionLabel: item.portionLabel || '100 g',
          portionGrams: Number(item.portionGrams) || 100,
          unit: item.unit === 'ml' || item.unit === 'un' ? item.unit : 'g',
          kcal: Number(item.kcal) || 0,
          protein: Number(item.protein) || 0,
          carbs: Number(item.carbs) || 0,
          fat: Number(item.fat) || 0,
          fiber: Number(item.fiber) || 0,
          tags: Array.isArray(item.tags) ? item.tags : [],
          isCustom: true,
        }));
      if (valid.length === 0) {
        setImportMsg('Nenhum alimento válido encontrado no JSON.');
        return;
      }
      const res = onImportFoods(valid);
      setImportMsg(`Concluído: ${res.added} adicionado(s), ${res.skipped} já existente(s).`);
      setJsonText('');
      onNotify(`${res.added} alimento(s) importado(s)!`);
    } catch {
      setImportMsg('Erro ao ler JSON. Confira a formatação.');
    }
  };

  const handleDownloadPack = () => {
    const blob = new Blob([JSON.stringify(EXPANSION_FOODS_PACK, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'forjatreino-pacote-alimentos.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Banco de Alimentos Offline
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            {foods.length} alimentos brasileiros com filtros combináveis de restrição.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelectedFoodIds([]);
            }}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
              selectMode
                ? 'bg-[#F1F3F5] border-[#F1F3F5] text-[#0C0D0F]'
                : 'bg-[#1C1F24] border-[#2A2E35] text-[#E5E7EB] hover:bg-[#262A31]'
            }`}
          >
            {selectMode ? 'Concluir seleção' : 'Selecionar'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowImportPanel((v) => !v);
              setShowNewForm(false);
            }}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#E5E7EB] inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-[#A3E635]" />
            Expandir JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setShowNewForm((v) => !v);
              setShowImportPanel(false);
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold hover:bg-[#BEF264] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Novo alimento
          </button>
        </div>
      </div>

      {/* Expand Food DB JSON Panel */}
      {showImportPanel && (
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                Expandir Base de Alimentos (JSON)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Importe pacotes de alimentos quando estiver online ou carregue o pacote extra offline.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = onImportFoods(enrichBuiltInFoodTags(EXPANSION_FOODS_PACK));
                  setImportMsg(`Pacote extra: ${res.added} adicionado(s), ${res.skipped} já existente(s).`);
                  onNotify(`${res.added} novo(s) alimento(s) carregado(s)!`);
                }}
                className="min-h-[38px] px-3 rounded-lg bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
              >
                + Pacote Extra ({EXPANSION_FOODS_PACK.length})
              </button>
              <button
                type="button"
                onClick={handleDownloadPack}
                className="min-h-[38px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#E5E7EB] inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar modelo
              </button>
            </div>
          </div>

          <label className="w-full min-h-[64px] rounded-xl border border-dashed border-[#3A404A] hover:border-[#A3E635] flex items-center justify-center gap-2 text-xs text-[#E5E7EB] cursor-pointer px-4">
            <Upload className="w-4 h-4 text-[#A3E635]" />
            Selecionar arquivo .json de alimentos
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => handleImportJson(String(r.result ?? ''));
                r.readAsText(f);
                e.target.value = '';
              }}
            />
          </label>

          <textarea
            rows={4}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder='[ { "name": "Cuscuz Marroquino", "category": "Carboidratos", "kcal": 112, "protein": 3.8, "carbs": 23, "fat": 0.2, "fiber": 1.4, "tags": ["vegano", "sem-lactose"] } ]'
            className="w-full rounded-xl bg-[#0F1114] border border-[#2A2E35] p-3 font-mono text-xs text-[#E5E7EB]"
          />
          {importMsg && (
            <p className="text-xs text-[#A3E635] bg-[#1D2812] border border-[#3F6212] rounded-xl px-3 py-2">
              {importMsg}
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!jsonText.trim()}
              onClick={() => handleImportJson(jsonText)}
              className="min-h-[40px] px-4 rounded-xl bg-[#A3E635] disabled:opacity-40 text-[#0C0D0F] text-xs font-semibold"
            >
              Validar e importar
            </button>
          </div>
        </section>
      )}

      {/* Custom Food Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateFood}
          className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
            Cadastrar alimento personalizado
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-[#9CA3AF] mb-1">Nome do alimento *</label>
              <input
                required
                type="text"
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="Ex: Pão de Queijo Fit"
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Grupo</label>
              <select
                value={fCat}
                onChange={(e) => setFCat(e.target.value as FoodCategory)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-sm text-[#F1F3F5]"
              >
                {FOOD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Categoria Mercado</label>
              <select
                value={fMarket}
                onChange={(e) => setFMarket(e.target.value as MarketCategory)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-xs text-[#F1F3F5]"
              >
                {MARKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Porção (ex: 100 g)</label>
              <input
                type="text"
                value={fPortionLabel}
                onChange={(e) => setFPortionLabel(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Peso/Vol base</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={fGrams}
                  onChange={(e) => setFGrams(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2 font-mono-nums text-sm text-[#F1F3F5]"
                />
                <select
                  value={fUnit}
                  onChange={(e) => setFUnit(e.target.value as 'g' | 'ml' | 'un')}
                  className="w-14 rounded-xl bg-[#1C1F24] border border-[#2A2E35] text-xs text-[#F1F3F5]"
                >
                  <option value="g">g</option>
                  <option value="ml">ml</option>
                  <option value="un">un</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Kcal *</label>
              <input
                required
                type="text"
                inputMode="decimal"
                value={fKcal}
                onChange={(e) => setFKcal(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Proteína (g)</label>
              <input
                type="text"
                inputMode="decimal"
                value={fProt}
                onChange={(e) => setFProt(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Carboidrato (g)</label>
              <input
                type="text"
                inputMode="decimal"
                value={fCarb}
                onChange={(e) => setFCarb(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Gordura (g)</label>
              <input
                type="text"
                inputMode="decimal"
                value={fFat}
                onChange={(e) => setFFat(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Fibra (g)</label>
              <input
                type="text"
                inputMode="decimal"
                value={fFiber}
                onChange={(e) => setFFiber(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-xs text-[#9CA3AF] mb-2">Restrições alimentares</p>
              <div className="flex flex-wrap gap-1.5">
                {restrictionGroupFilters.map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() =>
                      setFTags((prev) =>
                        prev.includes(rf.id) ? prev.filter((t) => t !== rf.id) : [...prev, rf.id]
                      )
                    }
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                      fTags.includes(rf.id)
                        ? 'bg-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    {rf.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF] mb-2">Perfil nutricional</p>
              <div className="flex flex-wrap gap-1.5">
                {nutritionGroupFilters.map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() =>
                      setFTags((prev) =>
                        prev.includes(rf.id) ? prev.filter((t) => t !== rf.id) : [...prev, rf.id]
                      )
                    }
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                      fTags.includes(rf.id)
                        ? 'bg-[#A3E635] text-[#0C0D0F]'
                        : 'bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F1F3F5]'
                    }`}
                  >
                    {rf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="min-h-[42px] px-4 rounded-xl bg-[#1C1F24] text-sm text-[#D1D5DB]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-6 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264]"
            >
              Salvar alimento
            </button>
          </div>
        </form>
      )}

      {/* Search + Combinable Restriction Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar frango, arroz, iogurte zero lactose, whey..."
            className="w-full min-h-[46px] rounded-xl bg-[#141619] border border-[#262A31] pl-10 pr-4 text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        {/* Grouped Combinable Restriction & Nutrition Filters */}
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#9CA3AF]">
                Restrições alimentares (combináveis)
              </span>
              {(activeTags.length > 0 || categoryFilter !== 'Todos' || search.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTags([]);
                    setCategoryFilter('Todos');
                    setSearch('');
                  }}
                  className="text-[11px] font-semibold text-[#F97316] hover:text-[#FDBA74] whitespace-nowrap shrink-0"
                >
                  Limpar filtros
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {restrictionGroupFilters.map((rf) => {
                const active = activeTags.includes(rf.id);
                const count = filterCounts.get(rf.id) ?? 0;
                const empty = !active && count === 0;
                return (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => toggleTag(rf.id)}
                    aria-pressed={active}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#A3E635] ${
                      active
                        ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                        : empty
                        ? 'bg-[#141619] border-[#22262C] text-[#5B616E]'
                        : 'bg-[#141619] border-[#262A31] text-[#C4C9D4] hover:border-[#3A404A]'
                    }`}
                  >
                    <span>{rf.label}</span>
                    <span
                      className={`font-mono-nums text-[10px] ${
                        active ? 'text-[#0C0D0F]/70' : 'text-[#6B7280]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#9CA3AF]">
              Perfil nutricional
            </span>
            <div className="flex flex-wrap gap-1.5">
              {nutritionGroupFilters.map((rf) => {
                const active = activeTags.includes(rf.id);
                const count = filterCounts.get(rf.id) ?? 0;
                const empty = !active && count === 0;
                return (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => toggleTag(rf.id)}
                    aria-pressed={active}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#A3E635] ${
                      active
                        ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                        : empty
                        ? 'bg-[#141619] border-[#22262C] text-[#5B616E]'
                        : 'bg-[#141619] border-[#262A31] text-[#C4C9D4] hover:border-[#3A404A]'
                    }`}
                  >
                    <span>{rf.label}</span>
                    <span
                      className={`font-mono-nums text-[10px] ${
                        active ? 'text-[#0C0D0F]/70' : 'text-[#6B7280]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Food Categories */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {['Todos', ...FOOD_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#F1F3F5] text-[#0C0D0F]'
                  : 'bg-[#1C1F24] text-[#9CA3AF] hover:text-[#F1F3F5]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectMode && (
        <div className="rounded-2xl bg-[#1A2112] border border-[#4D7C0F] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const visible = filteredFoods.map((f) => f.id);
                const allSel = visible.length > 0 && visible.every((id) => selectedFoodIds.includes(id));
                setSelectedFoodIds(allSel ? [] : visible);
              }}
              className="min-h-[36px] px-3 rounded-lg bg-[#0C0D0F] border border-[#4D7C0F] text-xs font-semibold text-[#A3E635]"
            >
              {filteredFoods.length > 0 && filteredFoods.every((f) => selectedFoodIds.includes(f.id))
                ? 'Desmarcar todos'
                : `Selecionar todos (${filteredFoods.length})`}
            </button>
            <span className="text-xs font-mono-nums text-[#E4F8BC]">
              {selectedFoodIds.length} selecionado(s)
            </span>
          </div>

          {selectedFoodIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBulkMealModal(true)}
                className="min-h-[36px] px-3 rounded-lg bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
              >
                Add à refeição
              </button>
              <button
                type="button"
                onClick={() => {
                  const picked = foods.filter((f) => selectedFoodIds.includes(f.id));
                  const shopItems: ShoppingItem[] = picked.map((f) => ({
                    id: generateId('shop'),
                    name: f.name,
                    quantityLabel: f.portionLabel,
                    marketCategory: f.marketCategory,
                    checked: false,
                    source: 'manual',
                  }));
                  onBulkSendFoodsToShopping(shopItems);
                  onNotify(`${shopItems.length} item(ns) enviado(s) para Compras!`);
                  setSelectedFoodIds([]);
                  setSelectMode(false);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#F1F3F5] inline-flex items-center gap-1"
              >
                <ShoppingCart className="w-3.5 h-3.5 text-[#F97316]" />
                Compras
              </button>
              <button
                type="button"
                onClick={async () => {
                  const picked = foods.filter((f) => selectedFoodIds.includes(f.id));
                  try {
                    await navigator.clipboard.writeText(JSON.stringify(picked, null, 2));
                    onNotify(`${picked.length} alimento(s) copiado(s) em JSON!`);
                  } catch {
                    onNotify('Falha ao copiar automaticamente.');
                  }
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#F1F3F5] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar JSON
              </button>
              {foods.some((f) => selectedFoodIds.includes(f.id) && f.isCustom) && (
                <button
                  type="button"
                  onClick={() => {
                    const cIds = foods
                      .filter((f) => selectedFoodIds.includes(f.id) && f.isCustom)
                      .map((f) => f.id);
                    onBulkDeleteCustomFoods(cIds);
                    setSelectedFoodIds([]);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-red-600/20 text-red-300 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Apagar custom
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Results Count */}
      <p className="text-xs text-[#9CA3AF] font-mono-nums">
        Exibindo {filteredFoods.length} de {foods.length} alimentos
        {activeTags.length > 0 ? ` · ${activeTags.map((t) => tagLabelMap.get(t)).join(' + ')}` : ''}
      </p>

      {/* Foods List Grid */}
      {filteredFoods.length === 0 ? (
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] px-5 py-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F3F5]">
            Nenhum alimento atende a todos os filtros combinados.
          </p>
          <p className="text-xs text-[#9CA3AF]">
            Remova alguma restrição ou mude a categoria para ver mais opções.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTags([]);
              setCategoryFilter('Todos');
              setSearch('');
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold hover:bg-[#BEF264] transition-colors"
          >
            Limpar todos os filtros
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredFoods.map((f) => {
          const isSelected = selectedFoodIds.includes(f.id);
          return (
          <article
            key={f.id}
            onClick={() => selectMode && toggleSelectFood(f.id)}
            className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
              selectMode ? 'cursor-pointer' : ''
            } ${
              selectMode && isSelected
                ? 'bg-[#1D2812] border-[#A3E635]'
                : 'bg-[#141619] border-[#262A31]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  {selectMode && (
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                          : 'border-[#3A404A] bg-[#0F1114]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  )}
                  <h3 className="text-sm font-semibold text-[#F1F3F5] leading-snug">{f.name}</h3>
                </div>
                <span className="font-mono-nums text-sm font-bold text-[#A3E635] shrink-0">
                  {f.kcal} kcal
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                {f.category} · {f.portionLabel}
                {f.isCustom ? ' · Custom' : ''}
              </p>
              <div className="grid grid-cols-4 gap-1.5 mt-3 pt-2.5 border-t border-[#22262C] font-mono-nums text-center">
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Prot</p>
                  <p className="text-xs font-bold text-[#F1F3F5]">{f.protein}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Carb</p>
                  <p className="text-xs font-bold text-[#F1F3F5]">{f.carbs}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Gord</p>
                  <p className="text-xs font-bold text-[#F1F3F5]">{f.fat}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#9CA3AF]">Fibra</p>
                  <p className="text-xs font-bold text-[#F1F3F5]">{f.fiber}g</p>
                </div>
              </div>
              {f.tags.length > 0 && (
                <p className="text-[10px] text-[#6B7280] mt-2 leading-relaxed">
                  {f.tags.map((t) => tagLabelMap.get(t)).filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#22262C]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickAddFood(f);
                }}
                className="flex-1 min-h-[38px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#A3E635] flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Diário
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setInspectSwapFood(f);
                }}
                className="flex-1 min-h-[38px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#D1D5DB] flex items-center justify-center gap-1"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Substitutos
              </button>
              {f.isCustom && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCustomFood(f.id);
                  }}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6B7280] hover:text-red-400 hover:bg-red-500/10"
                  aria-label={`Excluir ${f.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </article>
        );})}
      </div>
      )}

      {/* Bulk Add Foods To Meal Modal */}
      {bulkMealModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setBulkMealModal(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Incluir {selectedFoodIds.length} alimento(s) em:
              </h3>
              <button type="button" onClick={() => setBulkMealModal(false)} className="text-[#9CA3AF]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEFAULT_MEAL_SLOTS_META.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    selectedFoodIds.forEach((fid) => onAddFoodToMeal(slot.id, fid, 1));
                    setBulkMealModal(false);
                    setSelectedFoodIds([]);
                    setSelectMode(false);
                  }}
                  className="min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#A3E635] hover:text-[#0C0D0F] text-xs font-semibold text-[#F1F3F5] px-2 transition-colors"
                >
                  {slot.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Food to Meal Picker */}
      {quickAddFood && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setQuickAddFood(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Incluir em qual refeição?
              </h3>
              <button type="button" onClick={() => setQuickAddFood(null)} className="text-[#9CA3AF]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#9CA3AF]">{quickAddFood.name} ({quickAddFood.portionLabel})</p>
            <div className="grid grid-cols-2 gap-2">
              {DEFAULT_MEAL_SLOTS_META.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    onAddFoodToMeal(slot.id, quickAddFood.id, 1);
                    setQuickAddFood(null);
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

      {/* Substitutes Inspector Modal */}
      {inspectSwapFood && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setInspectSwapFood(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-[#262A31]">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                  Equivalentes a {inspectSwapFood.name}
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Porção base: {inspectSwapFood.portionLabel} · {inspectSwapFood.kcal} kcal
                </p>
              </div>
              <button type="button" onClick={() => setInspectSwapFood(null)} className="text-[#9CA3AF]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#22262C]">
              {swapResults.map(({ food, suggestedQty, reason }) => (
                <div key={food.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F1F3F5]">{food.name}</p>
                    <p className="text-xs text-[#A3E635] font-mono-nums">
                      ~{Math.round(food.portionGrams * suggestedQty)} {food.unit} · {reason}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                      {Math.round(food.kcal * suggestedQty)} kcal · P {(food.protein * suggestedQty).toFixed(1)}g C {(food.carbs * suggestedQty).toFixed(1)}g G {(food.fat * suggestedQty).toFixed(1)}g
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
