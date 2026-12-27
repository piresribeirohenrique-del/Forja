import { useState, useMemo } from 'react';
import {
  Check,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  ShoppingCart,
} from 'lucide-react';
import {
  FoodItem,
  MarketCategory,
  MealPlanTemplate,
  MealSlot,
  ShoppingItem,
} from '../types';
import { MARKET_CATEGORIES } from '../data/nutrition';
import { generateId } from '../services/storage';

interface Props {
  foods: FoodItem[];
  dailyMeals: MealSlot[];
  mealPlans: MealPlanTemplate[];
  shoppingList: ShoppingItem[];
  daysMultiplier: number;
  onUpdateDaysMultiplier: (days: number) => void;
  onSetShoppingList: (items: ShoppingItem[]) => void;
  onToggleItem: (id: string) => void;
  onAddManualItem: (item: ShoppingItem) => void;
  onRemoveItem: (id: string) => void;
  onClearChecked: () => void;
  onNotify: (msg: string) => void;
}

export function NutritionShoppingView({
  foods,
  dailyMeals,
  mealPlans,
  shoppingList,
  daysMultiplier,
  onUpdateDaysMultiplier,
  onSetShoppingList,
  onToggleItem,
  onAddManualItem,
  onRemoveItem,
  onClearChecked,
  onNotify,
}: Props) {
  const [sourceId, setSourceId] = useState<string>('daily-routine');
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newCat, setNewCat] = useState<MarketCategory>('Hortifrúti');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const foodMap = useMemo(() => {
    const m = new Map<string, FoodItem>();
    for (const f of foods) m.set(f.id, f);
    return m;
  }, [foods]);

  const handleGenerateFromPlan = () => {
    const entries: { foodId: string; quantity: number }[] =
      sourceId === 'daily-routine'
        ? dailyMeals.flatMap((m) => m.items.map((i) => ({ foodId: i.foodId, quantity: i.quantity })))
        : Object.values(mealPlans.find((p) => p.id === sourceId)?.meals ?? {}).flat();

    const agg = new Map<string, { food: FoodItem; totalPortions: number }>();
    for (const e of entries) {
      const f = foodMap.get(e.foodId);
      if (!f) continue;
      const cur = agg.get(f.id);
      if (cur) {
        cur.totalPortions += e.quantity;
      } else {
        agg.set(f.id, { food: f, totalPortions: e.quantity });
      }
    }

    const generated: ShoppingItem[] = [];
    for (const { food, totalPortions } of agg.values()) {
      const totalAmount = totalPortions * food.portionGrams * daysMultiplier;
      let label = '';
      if (food.unit === 'g') {
        label =
          totalAmount >= 1000
            ? `${(totalAmount / 1000).toFixed(2).replace('.', ',')} kg`
            : `${Math.round(totalAmount)} g`;
      } else if (food.unit === 'ml') {
        label =
          totalAmount >= 1000
            ? `${(totalAmount / 1000).toFixed(1).replace('.', ',')} L`
            : `${Math.round(totalAmount)} ml`;
      } else {
        label = `${Math.ceil(totalAmount)} un`;
      }
      generated.push({
        id: generateId('shop'),
        name: food.name,
        quantityLabel: label,
        marketCategory: food.marketCategory,
        checked: false,
        source: 'plano',
      });
    }

    // Preserve manual items
    const existingManual = shoppingList.filter((i) => i.source === 'manual' && !i.checked);
    onSetShoppingList([...generated, ...existingManual]);
    onNotify(`Lista gerada para ${daysMultiplier} dia(s) (${generated.length} itens)!`);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddManualItem({
      id: generateId('shop'),
      name: newName.trim(),
      quantityLabel: newQty.trim() || '1 un',
      marketCategory: newCat,
      checked: false,
      source: 'manual',
    });
    setNewName('');
    setNewQty('');
  };

  const handleCopyText = async () => {
    const lines: string[] = [`Lista de Compras — ForjaTreino (${daysMultiplier} dias)`];
    for (const cat of MARKET_CATEGORIES) {
      const items = shoppingList.filter((i) => i.marketCategory === cat);
      if (items.length === 0) continue;
      lines.push(`\n${cat}:`);
      for (const i of items) {
        lines.push(`${i.checked ? '[x]' : '[ ]'} ${i.name} — ${i.quantityLabel}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify('Lista copiada para a área de transferência!');
    } catch {
      onNotify('Não foi possível copiar automaticamente.');
    }
  };

  const checkedCount = shoppingList.filter((i) => i.checked).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Lista de Compras Inteligente
          </h1>
          <p className="text-xs text-[#9CA3AF] font-mono-nums">
            {checkedCount}/{shoppingList.length} itens marcados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {shoppingList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => !v);
                setSelectedIds([]);
              }}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                selectMode
                  ? 'bg-[#F1F3F5] border-[#F1F3F5] text-[#0C0D0F]'
                  : 'bg-[#1C1F24] border-[#2A2E35] text-[#E5E7EB]'
              }`}
            >
              {selectMode ? 'Concluir seleção' : 'Selecionar'}
            </button>
          )}
          {shoppingList.length > 0 && (
            <button
              type="button"
              onClick={handleCopyText}
              className="min-h-[40px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5 text-[#A3E635]" />
              Copiar texto
            </button>
          )}
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="min-h-[40px] px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-xs font-medium text-red-300 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar comprados
            </button>
          )}
        </div>
      </div>

      {/* Contextual Bulk Action Bar */}
      {selectMode && shoppingList.length > 0 && (
        <div className="rounded-2xl bg-[#1A2112] border border-[#4D7C0F] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const allSel = selectedIds.length === shoppingList.length;
                setSelectedIds(allSel ? [] : shoppingList.map((i) => i.id));
              }}
              className="min-h-[36px] px-3 rounded-lg bg-[#0C0D0F] border border-[#4D7C0F] text-xs font-semibold text-[#A3E635]"
            >
              {selectedIds.length === shoppingList.length
                ? 'Desmarcar todos'
                : `Selecionar todos (${shoppingList.length})`}
            </button>
            <span className="text-xs font-mono-nums text-[#E4F8BC]">
              {selectedIds.length} selecionado(s)
            </span>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onSetShoppingList(
                    shoppingList.map((i) =>
                      selectedIds.includes(i.id) ? { ...i, checked: true } : i
                    )
                  );
                  onNotify(`${selectedIds.length} item(ns) marcado(s) como comprado(s)!`);
                  setSelectedIds([]);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
              >
                Marcar comprados
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetShoppingList(
                    shoppingList.map((i) =>
                      selectedIds.includes(i.id) ? { ...i, checked: false } : i
                    )
                  );
                  setSelectedIds([]);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#E5E7EB]"
              >
                Desmarcar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const picked = shoppingList.filter((i) => selectedIds.includes(i.id));
                  const txt = picked.map((i) => `• ${i.name} — ${i.quantityLabel}`).join('\n');
                  try {
                    await navigator.clipboard.writeText(txt);
                    onNotify(`${picked.length} item(ns) copiado(s)!`);
                  } catch {
                    onNotify('Não foi possível copiar.');
                  }
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#F1F3F5] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
              <button
                type="button"
                onClick={() => {
                  const count = selectedIds.length;
                  onSetShoppingList(shoppingList.filter((i) => !selectedIds.includes(i.id)));
                  setSelectedIds([]);
                  onNotify(`${count} item(ns) apagado(s)!`);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-red-600/20 text-red-300 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Apagar tudo sel.
              </button>
            </div>
          )}
        </div>
      )}

      {/* Generator Card */}
      <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#F1F3F5]">
          Gerar automaticamente a partir do plano
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-[11px] text-[#9CA3AF] mb-1">Base da lista</label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            >
              <option value="daily-routine">Meu Diário Atual (rotina editada)</option>
              {mealPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  Plano: {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] text-[#9CA3AF] mb-1">Multiplicador (dias)</label>
            <input
              type="number"
              min={1}
              max={30}
              value={daysMultiplier}
              onChange={(e) =>
                onUpdateDaysMultiplier(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 7)))
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-center text-[#F1F3F5]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={handleGenerateFromPlan}
              className="w-full min-h-[44px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Gerar lista
            </button>
          </div>
        </div>
      </section>

      {/* Manual Item Adder */}
      <form
        onSubmit={handleAddManual}
        className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Adicionar item avulso (ex: Café, Limão...)"
          className="sm:col-span-5 min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
        />
        <input
          type="text"
          value={newQty}
          onChange={(e) => setNewQty(e.target.value)}
          placeholder="Qtd (ex: 500 g)"
          className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
        />
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value as MarketCategory)}
          className="sm:col-span-3 min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-xs text-[#F1F3F5]"
        >
          {MARKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button
          type="submit"
          className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#A3E635]/50 text-xs font-semibold text-[#A3E635] inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-4 h-4" />
          Incluir
        </button>
      </form>

      {/* Grouped Shopping Aisles */}
      {shoppingList.length === 0 ? (
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-10 text-center space-y-2">
          <ShoppingCart className="w-8 h-8 text-[#4B5563] mx-auto" />
          <p className="text-sm font-medium text-[#D1D5DB]">Sua lista está vazia</p>
          <p className="text-xs text-[#9CA3AF]">
            Clique em "Gerar lista" acima para calcular 7 dias de compras a partir do seu plano alimentar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MARKET_CATEGORIES.map((cat) => {
            const items = shoppingList.filter((i) => i.marketCategory === cat);
            if (items.length === 0) return null;
            return (
              <section
                key={cat}
                className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 space-y-2"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#22262C]">
                  <h3 className="font-display text-xl font-bold text-[#F1F3F5]">{cat}</h3>
                  <span className="font-mono-nums text-xs text-[#9CA3AF]">
                    {items.filter((i) => i.checked).length}/{items.length}
                  </span>
                </div>
                <ul className="divide-y divide-[#22262C]">
                  {items.map((item) => {
                    const isSel = selectedIds.includes(item.id);
                    return (
                    <li
                      key={item.id}
                      onClick={() => selectMode && toggleSelect(item.id)}
                      className={`py-2 flex items-center gap-2.5 ${selectMode ? 'cursor-pointer rounded-xl px-1' : ''} ${
                        selectMode && isSel ? 'bg-[#1D2812]/70' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (selectMode) toggleSelect(item.id);
                          else onToggleItem(item.id);
                        }}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors ${
                          selectMode
                            ? isSel
                              ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                              : 'bg-[#0F1114] border-[#4D7C0F] text-[#A3E635]'
                            : item.checked
                            ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                            : 'bg-[#1C1F24] border-[#363B45] text-[#6B7280]'
                        }`}
                        aria-label={`Selecionar ou marcar ${item.name}`}
                      >
                        {selectMode ? (
                          isSel && <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          item.checked && <Check className="w-4 h-4 stroke-[3]" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm truncate ${
                            item.checked ? 'line-through text-[#6B7280]' : 'text-[#F1F3F5] font-medium'
                          }`}
                        >
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                          {item.quantityLabel}
                          {item.source === 'receita' ? ' · Receita' : item.source === 'manual' ? ' · Avulso' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveItem(item.id);
                        }}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B7280] hover:text-red-400"
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );})}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
