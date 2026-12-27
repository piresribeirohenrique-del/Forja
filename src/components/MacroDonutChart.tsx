import { useState, useMemo } from 'react';

export interface MacroValues {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

interface MacroDonutChartProps {
  consumed: MacroValues;
  planned: MacroValues;
  targets: MacroValues;
  mealsDoneCount: number;
  totalMealsCount: number;
}

type ViewMode = 'consumed' | 'planned';
type MacroKey = 'protein' | 'carbs' | 'fat';

interface SegmentData {
  key: MacroKey;
  label: string;
  grams: number;
  targetGrams: number;
  kcal: number;
  pct: number;
  color: string;
  kcalPerGram: number;
}

export function MacroDonutChart({
  consumed,
  planned,
  targets,
  mealsDoneCount,
  totalMealsCount,
}: MacroDonutChartProps) {
  const [mode, setMode] = useState<ViewMode>('consumed');
  const [activeKey, setActiveKey] = useState<MacroKey | null>(null);

  const current = mode === 'consumed' ? consumed : planned;

  const { segments, macroKcalTotal, kcalGoalPct, isOverKcal, kcalDiff } = useMemo(() => {
    const pKcal = Math.max(0, current.protein) * 4;
    const cKcal = Math.max(0, current.carbs) * 4;
    const fKcal = Math.max(0, current.fat) * 9;
    const total = pKcal + cKcal + fKcal;

    const raw: Omit<SegmentData, 'pct'>[] = [
      {
        key: 'protein',
        label: 'Proteínas',
        grams: Math.max(0, current.protein),
        targetGrams: targets.protein,
        kcal: pKcal,
        color: '#A3E635',
        kcalPerGram: 4,
      },
      {
        key: 'carbs',
        label: 'Carboidratos',
        grams: Math.max(0, current.carbs),
        targetGrams: targets.carbs,
        kcal: cKcal,
        color: '#38BDF8',
        kcalPerGram: 4,
      },
      {
        key: 'fat',
        label: 'Gorduras',
        grams: Math.max(0, current.fat),
        targetGrams: targets.fat,
        kcal: fKcal,
        color: '#F97316',
        kcalPerGram: 9,
      },
    ];

    const computed: SegmentData[] = raw.map((item) => ({
      ...item,
      pct: total > 0 ? Math.round((item.kcal / total) * 100) : 0,
    }));

    // Fix rounding drift so non-zero percentages sum cleanly to 100%
    if (total > 0) {
      const sumPct = computed.reduce((acc, s) => acc + s.pct, 0);
      const diff = 100 - sumPct;
      if (diff !== 0) {
        let largestIdx = 0;
        for (let i = 1; i < computed.length; i++) {
          if (computed[i].kcal > computed[largestIdx].kcal) largestIdx = i;
        }
        computed[largestIdx].pct = Math.max(0, computed[largestIdx].pct + diff);
      }
    }

    const goalPct = targets.kcal > 0 ? Math.round((current.kcal / targets.kcal) * 100) : 0;
    return {
      segments: computed,
      macroKcalTotal: total,
      kcalGoalPct: goalPct,
      isOverKcal: targets.kcal > 0 && current.kcal > targets.kcal * 1.05,
      kcalDiff: targets.kcal - current.kcal,
    };
  }, [current, targets]);

  const activeSegment = activeKey ? segments.find((s) => s.key === activeKey) ?? null : null;

  // SVG geometry (inner macro donut + delicate outer calorie goal ring)
  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const donutRadius = 64;
  const donutCirc = 2 * Math.PI * donutRadius;
  const outerRadius = 82;
  const outerCirc = 2 * Math.PI * outerRadius;
  const outerProgress = Math.min(1, targets.kcal > 0 ? Math.max(0, current.kcal) / targets.kcal : 0);

  // Build arc offsets with subtle gap between active slices
  const nonZeroCount = segments.filter((s) => s.kcal > 0).length;
  const gapPx = nonZeroCount > 1 ? 3.5 : 0;

  let cumulativeOffset = 0;
  const arcs = segments.map((seg) => {
    const rawLength = macroKcalTotal > 0 ? (seg.kcal / macroKcalTotal) * donutCirc : 0;
    const drawLength = rawLength > gapPx ? rawLength - gapPx : rawLength;
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += rawLength;
    return {
      ...seg,
      drawLength,
      dashOffset,
    };
  });

  const targetMacroTotal = targets.protein * 4 + targets.carbs * 4 + targets.fat * 9;
  const chartSummary =
    macroKcalTotal > 0
      ? `Distribuição ${mode === 'consumed' ? 'consumida' : 'planejada'}: ${current.kcal} kcal (${kcalGoalPct}% da meta). ${segments
          .map((s) => `${s.label} ${s.pct}% (${Math.round(s.grams)}g)`)
          .join(', ')}.`
      : `Sem ${mode === 'consumed' ? 'refeições concluídas' : 'alimentos planejados'} ainda.`;

  return (
    <div className="pt-3 border-t border-[#262A31] space-y-4">
      {/* Header & Mode Segmented Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F3F5]">
            Distribuição de Calorias e Macros
          </h2>
          <p className="text-[11px] text-[#9CA3AF]">
            {mode === 'consumed'
              ? `Refeições concluídas · ${mealsDoneCount}/${totalMealsCount}`
              : 'Total planejado para hoje · base 4/4/9 kcal'}
          </p>
        </div>

        <div
          className="inline-flex items-center p-0.5 rounded-xl bg-[#1C1F24]"
          role="group"
          aria-label="Modo de visualização do gráfico"
        >
          <button
            type="button"
            onClick={() => {
              setMode('consumed');
              setActiveKey(null);
            }}
            aria-pressed={mode === 'consumed'}
            className={`min-h-[34px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#A3E635] ${
              mode === 'consumed'
                ? 'bg-[#A3E635] text-[#0C0D0F]'
                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            Consumido
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('planned');
              setActiveKey(null);
            }}
            aria-pressed={mode === 'planned'}
            className={`min-h-[34px] px-3 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#A3E635] ${
              mode === 'planned'
                ? 'bg-[#A3E635] text-[#0C0D0F]'
                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            Planejado
          </button>
        </div>
      </div>

      {/* Chart + Interactive Legend */}
      <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
        {/* Donut SVG */}
        <div className="relative shrink-0 w-[188px] h-[188px] select-none">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={chartSummary}
          >
            {/* Outer delicate calorie goal track */}
            <circle
              cx={cx}
              cy={cy}
              r={outerRadius}
              fill="none"
              stroke="#1F2329"
              strokeWidth={3.5}
            />
            {outerProgress > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={outerRadius}
                fill="none"
                stroke={isOverKcal ? '#F97316' : '#A3E635'}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={`${outerProgress * outerCirc} ${outerCirc}`}
                strokeOpacity={0.72}
                className="transition-[stroke-dasharray] duration-300"
              />
            )}

            {/* Base donut track */}
            <circle
              cx={cx}
              cy={cy}
              r={donutRadius}
              fill="none"
              stroke="#23272E"
              strokeWidth={18}
            />

            {/* Macro calorie slices */}
            {macroKcalTotal > 0 &&
              arcs.map((arc) => {
                if (arc.kcal <= 0) return null;
                const isSelected = activeKey === arc.key;
                const isDimmed = activeKey !== null && !isSelected;
                return (
                  <circle
                    key={arc.key}
                    cx={cx}
                    cy={cy}
                    r={donutRadius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isSelected ? 22 : 18}
                    strokeDasharray={`${arc.drawLength} ${donutCirc}`}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="butt"
                    opacity={isDimmed ? 0.28 : 1}
                    className="cursor-pointer transition-[opacity,stroke-width] duration-200"
                    onMouseEnter={() => setActiveKey(arc.key)}
                    onMouseLeave={() => setActiveKey(null)}
                    onClick={() =>
                      setActiveKey((prev) => (prev === arc.key ? null : arc.key))
                    }
                  />
                );
              })}
          </svg>

          {/* Center dynamic readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-5">
            {activeSegment ? (
              <>
                <span
                  className="text-[11px] font-semibold leading-tight"
                  style={{ color: activeSegment.color }}
                >
                  {activeSegment.label}
                </span>
                <span className="font-mono-nums text-2xl font-bold text-[#F1F3F5] leading-tight mt-0.5">
                  {activeSegment.pct}%
                </span>
                <span className="font-mono-nums text-[11px] text-[#9CA3AF] mt-0.5">
                  {Math.round(activeSegment.grams)} g · {Math.round(activeSegment.kcal)} kcal
                </span>
              </>
            ) : (
              <>
                <span className="text-[11px] text-[#9CA3AF] leading-tight">
                  {mode === 'consumed' ? 'Consumido' : 'Planejado'}
                </span>
                <span className="font-mono-nums text-[26px] font-bold text-[#F1F3F5] leading-tight mt-0.5">
                  {current.kcal}
                </span>
                <span className="font-mono-nums text-[11px] text-[#9CA3AF] leading-tight">
                  kcal · {kcalGoalPct}% da meta
                </span>
                {current.kcal > 0 && (
                  <span
                    className={`font-mono-nums text-[10px] font-medium mt-1 ${
                      isOverKcal ? 'text-[#F97316]' : 'text-[#A3E635]'
                    }`}
                  >
                    {kcalDiff >= 0
                      ? `restam ${kcalDiff}`
                      : `acima ${Math.abs(kcalDiff)}`}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Interactive Legend */}
        <div className="flex-1 w-full min-w-0 divide-y divide-[#22262C]">
          {segments.map((seg) => {
            const isSelected = activeKey === seg.key;
            const targetPct =
              targetMacroTotal > 0
                ? Math.round(((seg.targetGrams * seg.kcalPerGram) / targetMacroTotal) * 100)
                : 0;
            const gramGoalPct =
              seg.targetGrams > 0 ? Math.round((seg.grams / seg.targetGrams) * 100) : 0;

            return (
              <button
                key={seg.key}
                type="button"
                onClick={() => setActiveKey((prev) => (prev === seg.key ? null : seg.key))}
                onMouseEnter={() => setActiveKey(seg.key)}
                onMouseLeave={() => setActiveKey(null)}
                aria-pressed={isSelected}
                className={`w-full min-h-[48px] py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#A3E635] ${
                  isSelected ? 'bg-[#1C1F24]' : 'hover:bg-[#1C1F24]/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F1F3F5] truncate leading-tight">
                      {seg.label}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] font-mono-nums mt-0.5 truncate">
                      {Math.round(seg.grams)} / {seg.targetGrams} g · {gramGoalPct}%
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 font-mono-nums">
                  <p className="text-sm font-bold leading-tight" style={{ color: seg.color }}>
                    {seg.pct}%
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    {Math.round(seg.kcal)} kcal · meta {targetPct}%
                  </p>
                </div>
              </button>
            );
          })}

          {/* Fiber informational row (non-caloric reference outside energy ring) */}
          <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#C084FC]"
                aria-hidden="true"
              />
              <span className="text-[#D1D5DB] font-medium truncate">
                Fibras <span className="text-[#6B7280] font-normal">(fora do % kcal)</span>
              </span>
            </div>
            <span className="font-mono-nums text-[#C084FC] font-semibold shrink-0">
              {Math.round(current.fiber)} / {targets.fiber} g
            </span>
          </div>
        </div>
      </div>

      {/* Helpful empty-state shortcut when no meal is marked completed yet */}
      {mode === 'consumed' && consumed.kcal === 0 && planned.kcal > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF] bg-[#1C1F24]/70 rounded-xl px-3 py-2.5">
          <span>
            Nenhuma refeição concluída ainda. Marque uma refeição abaixo ou veja a prévia planejada.
          </span>
          <button
            type="button"
            onClick={() => setMode('planned')}
            className="text-xs font-semibold text-[#A3E635] hover:text-[#BEF264] whitespace-nowrap shrink-0 underline underline-offset-2"
          >
            Ver planejado
          </button>
        </div>
      )}

      {mode === 'consumed' && consumed.kcal === 0 && planned.kcal === 0 && (
        <p className="text-xs text-[#6B7280]">
          Adicione alimentos às refeições abaixo para visualizar a distribuição de calorias e macros.
        </p>
      )}
    </div>
  );
}
