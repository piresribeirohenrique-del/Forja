import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Edit3,
  Check,
  ChevronUp,
  ChevronDown,
  Download,
  Upload,
  Sparkles,
  Copy,
  RefreshCw,
  FolderPlus,
  X,
} from 'lucide-react';
import {
  AnimationType,
  Exercise,
  ExperienceLevel,
  MuscleGroup,
  RoutineExercise,
  TrainingObjective,
  WorkoutRoutine,
} from '../types';
import {
  ASSISTANT_GUIDANCE,
  DAYS_INFO,
  EXPANSION_PACK_EXERCISES,
  MUSCLE_GROUPS,
} from '../data/exercises';
import { generateId } from '../services/storage';
import { ExerciseAnimation } from './ExerciseAnimation';

interface Props {
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  objective: TrainingObjective;
  level: ExperienceLevel;
  onUpdateObjective: (obj: TrainingObjective, lvl: ExperienceLevel) => void;
  onOpenExerciseDetail: (ex: Exercise) => void;
  onAddExercise: (ex: Exercise) => void;
  onImportExercises: (list: Exercise[]) => { added: number; skipped: number };
  onSaveRoutine: (routine: WorkoutRoutine) => void;
  onDeleteRoutine: (id: string) => void;
  onApplyGuidanceToRoutine: (routineId: string, reps: string, restSeconds: number, focus: string) => void;
  onBulkAddExercisesToRoutine: (routineId: string, exerciseIds: string[]) => void;
  onBulkDeleteCustomExercises: (ids: string[]) => void;
  onNotify: (msg: string) => void;
}

type SubTab = 'fichas' | 'exercicios' | 'assistente' | 'expandir';

const ANIMATION_OPTIONS: { value: AnimationType; label: string }[] = [
  { value: 'press-horizontal', label: 'Empurrada horizontal (Supino)' },
  { value: 'press-vertical', label: 'Empurrada vertical (Desenvolvimento)' },
  { value: 'fly', label: 'Adução em arco (Crucifixo)' },
  { value: 'pull-vertical', label: 'Puxada vertical (Pulley / Barra)' },
  { value: 'row', label: 'Remada horizontal' },
  { value: 'lateral-raise', label: 'Elevação lateral / frontal' },
  { value: 'curl', label: 'Flexão de cotovelo (Rosca)' },
  { value: 'tricep-ext', label: 'Extensão de cotovelo (Tríceps)' },
  { value: 'squat', label: 'Agachamento / Passada' },
  { value: 'hinge', label: 'Dobradiça de quadril (Stiff)' },
  { value: 'leg-ext', label: 'Extensão de joelho (Extensora)' },
  { value: 'leg-curl', label: 'Flexão de joelho (Flexora)' },
  { value: 'hip-thrust', label: 'Elevação pélvica (Glúteos)' },
  { value: 'plank', label: 'Prancha / Isometria' },
  { value: 'crunch', label: 'Flexão de tronco (Abdominal)' },
];

export function LibraryView({
  exercises,
  routines,
  objective,
  level,
  onUpdateObjective,
  onOpenExerciseDetail,
  onAddExercise,
  onImportExercises,
  onSaveRoutine,
  onDeleteRoutine,
  onApplyGuidanceToRoutine,
  onBulkAddExercisesToRoutine,
  onBulkDeleteCustomExercises,
  onNotify,
}: Props) {
  const [subTab, setSubTab] = useState<SubTab>('fichas');

  // Exercise filter & custom form state
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<string>('Todos');
  const [showNewExerciseForm, setShowNewExerciseForm] = useState(false);
  const [exName, setExName] = useState('');
  const [exGroup, setExGroup] = useState<MuscleGroup>('Peito');
  const [exEquip, setExEquip] = useState('Halteres');
  const [exDiff, setExDiff] = useState<'Iniciante' | 'Intermediário' | 'Avançado'>('Intermediário');
  const [exAnim, setExAnim] = useState<AnimationType>('press-horizontal');
  const [exPrimary, setExPrimary] = useState('');
  const [exSecondary, setExSecondary] = useState('');
  const [exInstructions, setExInstructions] = useState('');
  const [exTips, setExTips] = useState('');

  // Routine editor state
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Assistant state
  const [selectedRoutineForGuide, setSelectedRoutineForGuide] = useState(routines[0]?.id ?? '');

  // Expansion JSON pack state
  const [jsonInput, setJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Bulk selection state for Exercises tab
  const [selectMode, setSelectMode] = useState(false);
  const [selectedExIds, setSelectedExIds] = useState<string[]>([]);
  const [bulkRoutineModal, setBulkRoutineModal] = useState(false);

  const toggleSelectEx = (id: string) => {
    setSelectedExIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const e of exercises) m.set(e.id, e);
    return m;
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      const m = muscleFilter === 'Todos' || ex.muscleGroup === muscleFilter;
      const t =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q);
      return m && t;
    });
  }, [exercises, search, muscleFilter]);

  const pickerFiltered = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return exercises.filter(
      (ex) =>
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q)
    );
  }, [exercises, pickerSearch]);

  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exName.trim()) return;
    const newEx: Exercise = {
      id: generateId('custom-ex'),
      name: exName.trim(),
      muscleGroup: exGroup,
      equipment: exEquip.trim() || 'Livre',
      difficulty: exDiff,
      animation: exAnim,
      primaryMuscles: exPrimary
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length
        ? exPrimary.split(',').map((s) => s.trim()).filter(Boolean)
        : [exGroup],
      secondaryMuscles: exSecondary
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      instructions: exInstructions
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean).length
        ? exInstructions.split('\n').map((s) => s.trim()).filter(Boolean)
        : ['Execute o movimento com amplitude completa e controle nas fases de descida e subida.'],
      postureTips: exTips
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean).length
        ? exTips.split('\n').map((s) => s.trim()).filter(Boolean)
        : ['Mantenha a coluna neutra e o abdômen contraído.'],
      isCustom: true,
    };
    onAddExercise(newEx);
    setExName('');
    setExPrimary('');
    setExSecondary('');
    setExInstructions('');
    setExTips('');
    setShowNewExerciseForm(false);
    onNotify(`Exercício "${newEx.name}" adicionado à base offline!`);
  };

  const handleStartNewRoutine = () => {
    setEditingRoutine({
      id: generateId('routine'),
      name: `Treino ${String.fromCharCode(65 + routines.length)}`,
      subtitle: 'Personalizado',
      focus: ASSISTANT_GUIDANCE[objective].title,
      exercises: [],
    });
  };

  const handleAddExToRoutine = (exerciseId: string) => {
    if (!editingRoutine) return;
    const guidance = ASSISTANT_GUIDANCE[objective];
    const item: RoutineExercise = {
      id: generateId('re'),
      exerciseId,
      sets: 3,
      reps: guidance.recommendedReps,
      restSeconds: guidance.recommendedRestSec,
    };
    setEditingRoutine({
      ...editingRoutine,
      exercises: [...editingRoutine.exercises, item],
    });
    setPickerOpen(false);
  };

  const handleMoveRoutineEx = (index: number, dir: -1 | 1) => {
    if (!editingRoutine) return;
    const arr = [...editingRoutine.exercises];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    setEditingRoutine({ ...editingRoutine, exercises: arr });
  };

  const handleUpdateRoutineEx = (
    idx: number,
    patch: Partial<RoutineExercise>
  ) => {
    if (!editingRoutine) return;
    const arr = [...editingRoutine.exercises];
    arr[idx] = { ...arr[idx], ...patch };
    setEditingRoutine({ ...editingRoutine, exercises: arr });
  };

  const handleRemoveRoutineEx = (idx: number) => {
    if (!editingRoutine) return;
    const arr = editingRoutine.exercises.filter((_, i) => i !== idx);
    setEditingRoutine({ ...editingRoutine, exercises: arr });
  };

  const handleSaveEditedRoutine = () => {
    if (!editingRoutine || !editingRoutine.name.trim()) return;
    onSaveRoutine(editingRoutine);
    onNotify(`Ficha "${editingRoutine.name}" salva!`);
    setEditingRoutine(null);
  };

  const handleLoadQuickTemplate = (preset: 'upper-lower' | 'ppl') => {
    if (preset === 'upper-lower') {
      const upper: WorkoutRoutine = {
        id: generateId('routine'),
        name: 'Upper (Superiores)',
        subtitle: 'Peito, Costas, Ombros e Braços',
        focus: ASSISTANT_GUIDANCE[objective].title,
        exercises: [
          { id: generateId('re'), exerciseId: 'supino-reto-barra', sets: 4, reps: '8-10', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'puxada-frontal', sets: 4, reps: '8-12', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'desenvolvimento-halteres', sets: 3, reps: '10-12', restSeconds: 75 },
          { id: generateId('re'), exerciseId: 'remada-baixa-triangulo', sets: 3, reps: '10-12', restSeconds: 75 },
          { id: generateId('re'), exerciseId: 'elevacao-lateral', sets: 3, reps: '12-15', restSeconds: 60 },
          { id: generateId('re'), exerciseId: 'rosca-direta-barra', sets: 3, reps: '10-12', restSeconds: 60 },
          { id: generateId('re'), exerciseId: 'triceps-corda', sets: 3, reps: '12-15', restSeconds: 60 },
        ],
      };
      const lower: WorkoutRoutine = {
        id: generateId('routine'),
        name: 'Lower (Inferiores)',
        subtitle: 'Quadríceps, Posteriores, Glúteos e Core',
        focus: ASSISTANT_GUIDANCE[objective].title,
        exercises: [
          { id: generateId('re'), exerciseId: 'agachamento-livre', sets: 4, reps: '8-10', restSeconds: 120 },
          { id: generateId('re'), exerciseId: 'stiff-barra', sets: 4, reps: '8-10', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'leg-press-45', sets: 3, reps: '10-12', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'mesa-flexora', sets: 3, reps: '12', restSeconds: 60 },
          { id: generateId('re'), exerciseId: 'elevacao-pelvica', sets: 3, reps: '10-12', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'prancha-isometrica', sets: 3, reps: '45s', restSeconds: 45 },
        ],
      };
      onSaveRoutine(upper);
      onSaveRoutine(lower);
      onNotify('Modelos Upper / Lower adicionados!');
    } else {
      const legs: WorkoutRoutine = {
        id: generateId('routine'),
        name: 'Legs (Foco Glúteo/Post)',
        subtitle: 'Posteriores, Glúteos e Quadríceps',
        focus: ASSISTANT_GUIDANCE[objective].title,
        exercises: [
          { id: generateId('re'), exerciseId: 'elevacao-pelvica', sets: 4, reps: '8-12', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'stiff-barra', sets: 4, reps: '8-10', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'agachamento-bulgaro', sets: 3, reps: '10', restSeconds: 90 },
          { id: generateId('re'), exerciseId: 'cadeira-flexora', sets: 3, reps: '12-15', restSeconds: 60 },
          { id: generateId('re'), exerciseId: 'abdominal-crunch-polia', sets: 3, reps: '15', restSeconds: 45 },
        ],
      };
      onSaveRoutine(legs);
      onNotify('Ficha extra Legs adicionada!');
    }
  };

  const handleImportJsonText = (rawText: string) => {
    setImportFeedback(null);
    try {
      const parsed = JSON.parse(rawText);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.exercises) ? parsed.exercises : null;
      if (!arr) {
        setImportFeedback('Formato inválido. Envie um array JSON de exercícios ou objeto com campo "exercises".');
        return;
      }
      const valid: Exercise[] = arr
        .filter((item: Partial<Exercise>) => item && typeof item.name === 'string' && item.name.trim())
        .map((item: Partial<Exercise>) => ({
          id: item.id && typeof item.id === 'string' ? item.id : generateId('imp-ex'),
          name: item.name!.trim(),
          muscleGroup: MUSCLE_GROUPS.includes(item.muscleGroup as MuscleGroup)
            ? (item.muscleGroup as MuscleGroup)
            : 'Peito',
          equipment: item.equipment || 'Livre',
          difficulty: item.difficulty || 'Intermediário',
          animation: ANIMATION_OPTIONS.some((o) => o.value === item.animation)
            ? (item.animation as AnimationType)
            : 'press-horizontal',
          primaryMuscles: Array.isArray(item.primaryMuscles) && item.primaryMuscles.length
            ? item.primaryMuscles
            : [item.muscleGroup || 'Geral'],
          secondaryMuscles: Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles : [],
          instructions: Array.isArray(item.instructions) && item.instructions.length
            ? item.instructions
            : ['Execute com amplitude controlada e postura firme.'],
          postureTips: Array.isArray(item.postureTips) ? item.postureTips : [],
          isCustom: true,
        }));
      if (valid.length === 0) {
        setImportFeedback('Nenhum exercício válido encontrado no JSON.');
        return;
      }
      const res = onImportExercises(valid);
      setImportFeedback(`Importação concluída: ${res.added} adicionado(s), ${res.skipped} já existente(s).`);
      setJsonInput('');
      onNotify(`${res.added} exercício(s) importado(s)!`);
    } catch {
      setImportFeedback('Erro de leitura: verifique se o conteúdo é um JSON válido.');
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([JSON.stringify(EXPANSION_PACK_EXERCISES, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'forjatreino-pacote-exercicios.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySchema = async () => {
    const sample = JSON.stringify(EXPANSION_PACK_EXERCISES.slice(0, 1), null, 2);
    try {
      await navigator.clipboard.writeText(sample);
      onNotify('Modelo JSON copiado!');
    } catch {
      setJsonInput(sample);
      onNotify('Modelo colado no campo abaixo.');
    }
  };

  const guidance = ASSISTANT_GUIDANCE[objective];

  return (
    <div className="space-y-5">
      {/* Sub-navigation segmented control */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141619] border border-[#262A31] overflow-x-auto">
        {(
          [
            { id: 'fichas', label: 'Fichas' },
            { id: 'exercicios', label: `Exercícios (${exercises.length})` },
            { id: 'assistente', label: 'Assistente' },
            { id: 'expandir', label: 'Expandir Base' },
          ] as { id: SubTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] flex-1 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === t.id
                ? 'bg-[#A3E635] text-[#0C0D0F]'
                : 'text-[#9CA3AF] hover:text-[#F1F3F5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: FICHAS (WORKOUT BUILDER) */}
      {subTab === 'fichas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
                Suas Fichas de Treino
              </h1>
              <p className="text-xs text-[#9CA3AF]">
                Monte divisões A/B/C, Push/Pull/Legs ou Upper/Lower e atribua aos dias da semana.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartNewRoutine}
              className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              Nova ficha
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {routines.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold text-[#F1F3F5] leading-snug">
                      {r.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">
                      {r.subtitle} · {r.focus}
                    </p>
                  </div>
                  <span className="font-mono-nums text-xs font-semibold text-[#A3E635] shrink-0">
                    {r.exercises.length} exerc.
                  </span>
                </div>

                <ul className="space-y-1.5 text-xs text-[#C4C9D4] flex-1">
                  {r.exercises.slice(0, 5).map((re) => {
                    const ex = exerciseMap.get(re.exerciseId);
                    return (
                      <li key={re.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">{ex?.name ?? re.exerciseId}</span>
                        <span className="font-mono-nums text-[#6B7280] shrink-0">
                          {re.sets}×{re.reps}
                        </span>
                      </li>
                    );
                  })}
                  {r.exercises.length > 5 && (
                    <li className="text-[#6B7280]">+{r.exercises.length - 5} exercícios</li>
                  )}
                </ul>

                <div className="pt-3 border-t border-[#262A31] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingRoutine(JSON.parse(JSON.stringify(r)))}
                    className="flex-1 min-h-[42px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-semibold text-[#F1F3F5] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  {confirmDeleteId === r.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRoutine(r.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[42px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-colors"
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(r.id)}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-[#1C1F24] hover:bg-red-500/15 text-[#9CA3AF] hover:text-red-400 flex items-center justify-center transition-colors"
                      aria-label={`Excluir ficha ${r.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F1F3F5]">Modelos rápidos de divisão</h3>
              <p className="text-xs text-[#9CA3AF]">
                Adicione estruturas prontas com um toque e personalize como quiser.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleLoadQuickTemplate('upper-lower')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-medium text-[#E5E7EB] transition-colors"
              >
                + Upper / Lower
              </button>
              <button
                type="button"
                onClick={() => handleLoadQuickTemplate('ppl')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-medium text-[#E5E7EB] transition-colors"
              >
                + Legs (Glúteo/Post)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: EXERCICIOS (DATABASE) */}
      {subTab === 'exercicios' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
                Biblioteca de Exercícios
              </h1>
              <p className="text-xs text-[#9CA3AF]">
                Toque em qualquer exercício para abrir a animação SVG e dicas de postura offline.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelectedExIds([]);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectMode
                    ? 'bg-[#F1F3F5] border-[#F1F3F5] text-[#0C0D0F]'
                    : 'bg-[#1C1F24] border-[#2A2E35] text-[#E5E7EB] hover:bg-[#262A31]'
                }`}
              >
                {selectMode ? 'Concluir seleção' : 'Selecionar vários'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewExerciseForm((v) => !v)}
                className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                {showNewExerciseForm ? 'Cancelar' : 'Novo exercício'}
              </button>
            </div>
          </div>

          {showNewExerciseForm && (
            <form
              onSubmit={handleCreateCustomExercise}
              className="rounded-2xl bg-[#141619] border border-[#A3E635]/40 p-4 sm:p-5 space-y-4"
            >
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Cadastrar exercício personalizado
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Nome do exercício *</label>
                  <input
                    required
                    type="text"
                    value={exName}
                    onChange={(e) => setExName(e.target.value)}
                    placeholder="Ex: Supino Articulado"
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Grupo muscular</label>
                  <select
                    value={exGroup}
                    onChange={(e) => setExGroup(e.target.value as MuscleGroup)}
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  >
                    {MUSCLE_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Equipamento</label>
                  <input
                    type="text"
                    value={exEquip}
                    onChange={(e) => setExEquip(e.target.value)}
                    placeholder="Máquina, barra, halteres..."
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Dificuldade</label>
                  <select
                    value={exDiff}
                    onChange={(e) => setExDiff(e.target.value as 'Iniciante' | 'Intermediário' | 'Avançado')}
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  >
                    <option value="Iniciante">Iniciante</option>
                    <option value="Intermediário">Intermediário</option>
                    <option value="Avançado">Avançado</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#9CA3AF] mb-1">Animação biomecânica</label>
                  <select
                    value={exAnim}
                    onChange={(e) => setExAnim(e.target.value as AnimationType)}
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  >
                    {ANIMATION_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Músculos principais (vírgula)</label>
                  <input
                    type="text"
                    value={exPrimary}
                    onChange={(e) => setExPrimary(e.target.value)}
                    placeholder="Ex: Peitoral maior"
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Músculos secundários (vírgula)</label>
                  <input
                    type="text"
                    value={exSecondary}
                    onChange={(e) => setExSecondary(e.target.value)}
                    placeholder="Ex: Tríceps, deltoide anterior"
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#9CA3AF] mb-1">Instruções (uma por linha)</label>
                  <textarea
                    rows={3}
                    value={exInstructions}
                    onChange={(e) => setExInstructions(e.target.value)}
                    placeholder="Passo 1...&#10;Passo 2..."
                    className="w-full rounded-xl bg-[#1C1F24] border border-[#2A2E35] p-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#9CA3AF] mb-1">Dicas de postura (uma por linha)</label>
                  <textarea
                    rows={2}
                    value={exTips}
                    onChange={(e) => setExTips(e.target.value)}
                    placeholder="Ex: Mantenha escápulas retraídas..."
                    className="w-full rounded-xl bg-[#1C1F24] border border-[#2A2E35] p-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewExerciseForm(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1C1F24] text-sm text-[#D1D5DB]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264]"
                >
                  Salvar exercício
                </button>
              </div>
            </form>
          )}

          {/* Search & Filter */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, músculo ou equipamento..."
                className="w-full min-h-[46px] rounded-xl bg-[#141619] border border-[#262A31] pl-10 pr-4 text-sm text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#A3E635]"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {['Todos', ...MUSCLE_GROUPS].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setMuscleFilter(g)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    muscleFilter === g
                      ? 'bg-[#A3E635] text-[#0C0D0F]'
                      : 'bg-[#141619] border border-[#262A31] text-[#9CA3AF] hover:text-[#F1F3F5]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Bulk Selection Action Bar */}
          {selectMode && (
            <div className="rounded-2xl bg-[#1A2112] border border-[#4D7C0F] p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const visibleIds = filteredExercises.map((e) => e.id);
                    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedExIds.includes(id));
                    setSelectedExIds(allSelected ? [] : visibleIds);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#0C0D0F] border border-[#4D7C0F] text-xs font-semibold text-[#A3E635]"
                >
                  {filteredExercises.length > 0 && filteredExercises.every((e) => selectedExIds.includes(e.id))
                    ? 'Desmarcar todos'
                    : `Selecionar todos (${filteredExercises.length})`}
                </button>
                <span className="text-xs font-mono-nums text-[#E4F8BC]">
                  {selectedExIds.length} selecionado(s)
                </span>
              </div>

              {selectedExIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBulkRoutineModal(true)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
                  >
                    Add a ficha
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const picked = exercises.filter((e) => selectedExIds.includes(e.id));
                      try {
                        await navigator.clipboard.writeText(JSON.stringify(picked, null, 2));
                        onNotify(`${picked.length} exercício(s) copiado(s) em JSON!`);
                      } catch {
                        onNotify('Use "Baixar JSON" neste navegador.');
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
                      const picked = exercises.filter((e) => selectedExIds.includes(e.id));
                      const blob = new Blob([JSON.stringify(picked, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'exercicios-selecionados.json';
                      a.click();
                      URL.revokeObjectURL(url);
                      onNotify(`${picked.length} exercício(s) exportado(s)!`);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] text-xs text-[#F1F3F5] inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                  {selectedExIds.some((id) => exerciseMap.get(id)?.isCustom) && (
                    <button
                      type="button"
                      onClick={() => {
                        const customIds = selectedExIds.filter((id) => exerciseMap.get(id)?.isCustom);
                        onBulkDeleteCustomExercises(customIds);
                        setSelectedExIds([]);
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredExercises.map((ex) => {
              const isSelected = selectedExIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => (selectMode ? toggleSelectEx(ex.id) : onOpenExerciseDetail(ex))}
                  className={`text-left rounded-2xl border p-3 flex items-center gap-3.5 transition-colors ${
                    selectMode && isSelected
                      ? 'bg-[#1D2812] border-[#A3E635]'
                      : 'bg-[#141619] border-[#262A31] hover:border-[#A3E635]/60'
                  }`}
                >
                  {selectMode && (
                    <span
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                          : 'border-[#3A404A] bg-[#0F1114]'
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                    </span>
                  )}
                  <ExerciseAnimation type={ex.animation} compact />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[#F1F3F5] leading-snug line-clamp-2">
                      {ex.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] mt-1 truncate">
                      {ex.muscleGroup} · {ex.difficulty}
                      {ex.isCustom ? ' · Custom' : ''}
                    </p>
                    <p className="text-[11px] text-[#6B7280] truncate">{ex.equipment}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {bulkRoutineModal && (
            <div
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
              onClick={() => setBulkRoutineModal(false)}
            >
              <div
                className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 animate-sheet-up"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-xl font-bold text-[#F1F3F5]">
                    Adicionar {selectedExIds.length} exercício(s) em:
                  </h4>
                  <button type="button" onClick={() => setBulkRoutineModal(false)} className="text-[#9CA3AF]">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-2">
                  {routines.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onBulkAddExercisesToRoutine(r.id, selectedExIds);
                        setBulkRoutineModal(false);
                        setSelectedExIds([]);
                        setSelectMode(false);
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#A3E635] hover:text-[#0C0D0F] text-sm font-semibold text-[#F1F3F5] text-left transition-colors"
                    >
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {filteredExercises.length === 0 && (
            <p className="py-10 text-center text-sm text-[#9CA3AF]">
              Nenhum exercício corresponde à busca.
            </p>
          )}
        </div>
      )}

      {/* TAB: ASSISTENTE OFFLINE */}
      {subTab === 'assistente' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#A3E635]/15 text-[#A3E635] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
                  Assistente de Dicas Offline
                </h1>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Recomendações automáticas de repetições, descanso e execução com base no seu objetivo — 100% sem internet.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <p className="text-xs font-medium text-[#9CA3AF] mb-2">Qual é o seu objetivo atual?</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'hipertrofia', label: 'Hipertrofia' },
                      { id: 'definicao', label: 'Definição' },
                      { id: 'forca', label: 'Força' },
                    ] as { id: TrainingObjective; label: string }[]
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onUpdateObjective(o.id, level)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                        objective === o.id
                          ? 'bg-[#A3E635] text-[#0C0D0F]'
                          : 'bg-[#1C1F24] text-[#D1D5DB] hover:bg-[#262A31]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#9CA3AF] mb-2">Seu nível de experiência</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'iniciante', label: 'Iniciante' },
                      { id: 'intermediario', label: 'Interm.' },
                      { id: 'avancado', label: 'Avançado' },
                    ] as { id: ExperienceLevel; label: string }[]
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onUpdateObjective(objective, l.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                        level === l.id
                          ? 'bg-[#F1F3F5] text-[#0C0D0F]'
                          : 'bg-[#1C1F24] text-[#D1D5DB] hover:bg-[#262A31]'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#A3E635]">
                  {guidance.title}
                </h2>
                <p className="text-sm text-[#C4C9D4] mt-1">{guidance.summary}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#262A31]">
                <div>
                  <p className="text-[11px] text-[#9CA3AF]">Faixa de repetições</p>
                  <p className="font-mono-nums text-base font-bold text-[#F1F3F5] mt-0.5">
                    {guidance.repsRange}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9CA3AF]">Descanso ideal</p>
                  <p className="font-mono-nums text-base font-bold text-[#F1F3F5] mt-0.5">
                    {guidance.restLabel}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-[#9CA3AF]">Volume semanal</p>
                  <p className="font-mono-nums text-base font-bold text-[#F1F3F5] mt-0.5">
                    {level === 'iniciante'
                      ? '8–12 séries'
                      : level === 'avancado'
                      ? guidance.setsPerMuscle.replace('12–18', '16–22').replace('10–16', '14–20')
                      : guidance.setsPerMuscle}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-sm text-[#D1D5DB] pt-2 border-t border-[#262A31]">
                <p>
                  <span className="text-[#9CA3AF]">Cadência sugerida:</span> {guidance.cadence}
                </p>
                <p>
                  <span className="text-[#9CA3AF]">Esforço (reserva):</span> {guidance.rir}
                </p>
                <p>
                  <span className="text-[#9CA3AF]">Cardio combinado:</span> {guidance.cardioPair}
                </p>
              </div>

              <ul className="space-y-2 pt-2 border-t border-[#262A31]">
                {guidance.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#C4C9D4] leading-relaxed">
                    <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-3 h-fit">
              <h3 className="font-display text-xl font-bold text-[#F1F3F5]">
                Aplicar automaticamente a uma ficha
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Atualize todas as faixas de repetições ({guidance.recommendedReps}) e tempos de descanso ({guidance.recommendedRestSec}s) da ficha escolhida.
              </p>
              <select
                value={selectedRoutineForGuide}
                onChange={(e) => setSelectedRoutineForGuide(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
              >
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedRoutineForGuide}
                onClick={() => {
                  if (!selectedRoutineForGuide) return;
                  onApplyGuidanceToRoutine(
                    selectedRoutineForGuide,
                    guidance.recommendedReps,
                    guidance.recommendedRestSec,
                    guidance.title
                  );
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#A3E635] disabled:opacity-40 text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
              >
                Aplicar parâmetros na ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ATUALIZAR / EXPANDIR BASE */}
      {subTab === 'expandir' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C1F24] text-[#A3E635] flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
                  Atualizar / Expandir Base
                </h1>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Como o app funciona 100% offline sem servidor obrigatório.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#C4C9D4] leading-relaxed">
              <p>
                Todos os seus exercícios, fichas, cargas e medidas ficam salvos diretamente no seu dispositivo (LocalStorage + IndexedDB). Você pode usar na academia mesmo sem sinal 4G/Wi-Fi.
              </p>
              <p>
                Para expandir a biblioteca com novos exercícios quando estiver online:
              </p>
              <ol className="space-y-1.5 list-decimal list-inside text-[#D1D5DB]">
                <li>Baixe o pacote JSON de exemplo ou receba um arquivo de um treinador/comunidade.</li>
                <li>Você também pode copiar o modelo JSON abaixo e criar seu próprio pacote.</li>
                <li>Importe o arquivo `.json` ou cole o texto ao lado — duplicatas são ignoradas automaticamente.</li>
              </ol>
            </div>

            <div className="pt-3 border-t border-[#262A31] space-y-2.5">
              <p className="text-xs font-semibold text-[#F1F3F5]">
                Pacote de expansão incluso offline (+{EXPANSION_PACK_EXERCISES.length} exercícios)
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Inclui: {EXPANSION_PACK_EXERCISES.map((e) => e.name).join(', ')}.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const res = onImportExercises(EXPANSION_PACK_EXERCISES);
                    setImportFeedback(
                      `Pacote extra aplicado: ${res.added} adicionado(s), ${res.skipped} já existente(s).`
                    );
                    onNotify(`${res.added} novo(s) exercício(s) adicionado(s)!`);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
                >
                  Carregar pacote extra agora
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Baixar JSON
                </button>
                <button
                  type="button"
                  onClick={handleCopySchema}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] text-xs font-medium text-[#E5E7EB] inline-flex items-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  Copiar modelo
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#F1F3F5]">
              Importar pacote JSON
            </h2>

            <label className="w-full min-h-[84px] rounded-2xl border border-dashed border-[#3A404A] hover:border-[#A3E635] bg-[#1C1F24]/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors p-4">
              <Upload className="w-5 h-5 text-[#A3E635]" />
              <span className="text-sm font-medium text-[#F1F3F5]">
                Selecionar arquivo .json do aparelho
              </span>
              <span className="text-xs text-[#9CA3AF]">
                Aceita lista de exercícios no formato ForjaTreino
              </span>
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => handleImportJsonText(String(reader.result ?? ''));
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </label>

            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1.5">
                Ou cole o conteúdo JSON abaixo:
              </label>
              <textarea
                rows={7}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='[ { "name": "Remada Cavalinho", "muscleGroup": "Costas", "equipment": "Barra T", "animation": "row" } ]'
                className="w-full rounded-xl bg-[#0F1114] border border-[#2A2E35] p-3 font-mono text-xs text-[#E5E7EB] focus:outline-none focus:border-[#A3E635]"
              />
            </div>

            {importFeedback && (
              <p className="text-xs text-[#A3E635] bg-[#1D2812] border border-[#3F6212] rounded-xl px-3 py-2.5">
                {importFeedback}
              </p>
            )}

            <button
              type="button"
              disabled={!jsonInput.trim()}
              onClick={() => handleImportJsonText(jsonInput)}
              className="w-full min-h-[46px] rounded-xl bg-[#A3E635] disabled:opacity-40 text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
            >
              Validar e importar exercícios
            </button>
          </div>
        </div>
      )}

      {/* ROUTINE EDITOR MODAL */}
      {editingRoutine && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setEditingRoutine(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Editar ficha de treino"
        >
          <div
            className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#262A31]">
              <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                Configurar Ficha
              </h3>
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5]"
                aria-label="Fechar editor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#9CA3AF] mb-1">Nome da ficha</label>
                  <input
                    type="text"
                    value={editingRoutine.name}
                    onChange={(e) =>
                      setEditingRoutine({ ...editingRoutine, name: e.target.value })
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Foco</label>
                  <select
                    value={editingRoutine.focus}
                    onChange={(e) =>
                      setEditingRoutine({ ...editingRoutine, focus: e.target.value })
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
                  >
                    <option value="Hipertrofia">Hipertrofia</option>
                    <option value="Definição">Definição</option>
                    <option value="Força">Força</option>
                    <option value="Resistência">Resistência</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs text-[#9CA3AF] mb-1">Subtítulo / grupos musculares</label>
                  <input
                    type="text"
                    value={editingRoutine.subtitle}
                    onChange={(e) =>
                      setEditingRoutine({ ...editingRoutine, subtitle: e.target.value })
                    }
                    placeholder="Ex: Peito, Ombros e Tríceps"
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#F1F3F5]">
                    Exercícios ({editingRoutine.exercises.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#A3E635]/15 text-[#A3E635] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir exercício
                  </button>
                </div>

                {editingRoutine.exercises.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] py-6 text-center rounded-xl bg-[#1C1F24]/50">
                    Nenhum exercício adicionado ainda. Toque em "Incluir exercício".
                  </p>
                ) : (
                  <div className="space-y-2">
                    {editingRoutine.exercises.map((item, idx) => {
                      const ex = exerciseMap.get(item.exerciseId);
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl bg-[#1C1F24] border border-[#2A2E35] p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#F1F3F5] truncate">
                              {idx + 1}. {ex?.name ?? item.exerciseId}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveRoutineEx(idx, -1)}
                                disabled={idx === 0}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] disabled:opacity-30 hover:bg-[#262A31]"
                                aria-label="Mover para cima"
                              >
                                <ChevronUp className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveRoutineEx(idx, 1)}
                                disabled={idx === editingRoutine.exercises.length - 1}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] disabled:opacity-30 hover:bg-[#262A31]"
                                aria-label="Mover para baixo"
                              >
                                <ChevronDown className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveRoutineEx(idx)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-500/15"
                                aria-label="Remover exercício"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-[#9CA3AF] mb-1">Séries</label>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={item.sets}
                                onChange={(e) =>
                                  handleUpdateRoutineEx(idx, {
                                    sets: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                                className="w-full h-9 rounded-lg bg-[#0F1114] border border-[#2A2E35] px-2 font-mono-nums text-xs text-center text-[#F1F3F5]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#9CA3AF] mb-1">Reps</label>
                              <input
                                type="text"
                                value={item.reps}
                                onChange={(e) =>
                                  handleUpdateRoutineEx(idx, { reps: e.target.value })
                                }
                                placeholder="8-12"
                                className="w-full h-9 rounded-lg bg-[#0F1114] border border-[#2A2E35] px-2 font-mono-nums text-xs text-center text-[#F1F3F5]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#9CA3AF] mb-1">Desc. (s)</label>
                              <input
                                type="number"
                                min={15}
                                max={300}
                                step={15}
                                value={item.restSeconds}
                                onChange={(e) =>
                                  handleUpdateRoutineEx(idx, {
                                    restSeconds: Math.max(15, parseInt(e.target.value, 10) || 60),
                                  })
                                }
                                className="w-full h-9 rounded-lg bg-[#0F1114] border border-[#2A2E35] px-2 font-mono-nums text-xs text-center text-[#F1F3F5]"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <p className="text-[11px] text-[#6B7280]">
                Dica: depois de salvar, atribua esta ficha a qualquer dia ({DAYS_INFO.map((d) => d.short).join(', ')}) na aba Treino.
              </p>
            </div>

            <div className="px-5 py-3.5 border-t border-[#262A31] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="min-h-[44px] px-4 rounded-xl bg-[#1C1F24] text-sm text-[#D1D5DB]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditedRoutine}
                className="min-h-[44px] px-6 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264]"
              >
                Salvar ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Picker inside Routine Editor */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[80dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#262A31]">
              <h4 className="font-display text-xl font-bold text-[#F1F3F5]">Selecionar exercício</h4>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-10 h-10 flex items-center justify-center text-[#9CA3AF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 border-b border-[#262A31]">
              <input
                type="text"
                autoFocus
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Buscar exercício..."
                className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
              />
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 divide-y divide-[#22262C]">
              {pickerFiltered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleAddExToRoutine(ex.id)}
                  className="w-full py-2.5 px-2 flex items-center justify-between text-left hover:bg-[#1C1F24] rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F1F3F5]">{ex.name}</p>
                    <p className="text-xs text-[#9CA3AF]">{ex.muscleGroup}</p>
                  </div>
                  <Plus className="w-4 h-4 text-[#A3E635]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
