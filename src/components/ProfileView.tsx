import { useMemo, useState } from 'react';
import {
  User,
  Dumbbell,
  Utensils,
  Droplets,
  Check,
  Smartphone,
  Download,
  Share,
  ArrowRight,
  RotateCcw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ActivityLevel,
  BiologicalSex,
  ExperienceLevel,
  FoodItem,
  NutritionObjective,
  ProfileSyncState,
  RecoverySnapshot,
  RestrictionTag,
  UserProfile,
} from '../types';
import {
  ACTIVITY_LEVELS,
  DEFAULT_MEAL_SLOTS_META,
  NUTRITION_OBJECTIVES,
  RESTRICTION_FILTERS,
  calculateNutritionTargets,
} from '../data/nutrition';
import {
  RecommendedMealResult,
  RecommendedWorkoutPlan,
  generateRecommendedMealPlan,
  generateRecommendedWorkout,
  suggestOptimalObjective,
} from '../services/recommendations';
import {
  computeNutritionProfileFingerprint,
  computeWorkoutProfileFingerprint,
} from '../services/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  profile: UserProfile;
  foods: FoodItem[];
  profileSync?: ProfileSyncState;
  recoverySnapshots: RecoverySnapshot[];
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onApplyRecommendedWorkout: (plan: RecommendedWorkoutPlan, mode: 'apply-with-snapshot' | 'save-draft') => void;
  onApplyRecommendedMeals: (result: RecommendedMealResult, mode: 'apply-with-snapshot' | 'save-draft') => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onOpenBackupModal: () => void;
  onNotify: (msg: string) => void;
}

export function ProfileView({
  profile,
  foods,
  profileSync,
  recoverySnapshots,
  onUpdateProfile,
  onApplyRecommendedWorkout,
  onApplyRecommendedMeals,
  onRestoreSnapshot,
  onOpenBackupModal,
  onNotify,
}: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [confirmModal, setConfirmModal] = useState<'workout' | 'nutrition' | null>(null);

  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const recWorkout = useMemo(() => generateRecommendedWorkout(profile), [profile]);
  const recMeal = useMemo(() => generateRecommendedMealPlan(profile, foods), [profile, foods]);
  const objSuggestion = useMemo(() => suggestOptimalObjective(profile), [profile]);

  const workoutFingerprint = useMemo(() => computeWorkoutProfileFingerprint(profile), [profile]);
  const nutritionFingerprint = useMemo(() => computeNutritionProfileFingerprint(profile), [profile]);

  const isWorkoutSynced = !!profileSync?.workoutFingerprint && profileSync.workoutFingerprint === workoutFingerprint;
  const isNutritionSynced = !!profileSync?.nutritionFingerprint && profileSync.nutritionFingerprint === nutritionFingerprint;

  const hM = Math.max(1.2, (profile.heightCm || 175) / 100);
  const bmi = (profile.weightKg || 78) / (hM * hM);
  const bmiLabel =
    bmi < 18.5
      ? 'Abaixo do peso'
      : bmi < 25
      ? 'Faixa saudável'
      : bmi < 30
      ? 'Sobrepeso'
      : 'Obesidade';
  const waterLiters = ((profile.weightKg || 78) * 0.035).toFixed(1);

  const restrictions = profile.dietaryRestrictions ?? [];
  const toggleRestriction = (tag: RestrictionTag) => {
    const next = restrictions.includes(tag)
      ? restrictions.filter((t) => t !== tag)
      : [...restrictions, tag];
    onUpdateProfile({ dietaryRestrictions: next });
  };

  const foodMap = useMemo(() => {
    const m = new Map<string, FoodItem>();
    for (const f of foods) m.set(f.id, f);
    return m;
  }, [foods]);

  const formatSnapshotTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
            Meu Perfil{profile.name ? `, ${profile.name}` : ''}
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Ponto de partida inteligente: ajuste seus dados e revise sugestões de treino e cardápio offline.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBackupModal}
          className="min-h-[42px] px-4 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#E5E7EB] whitespace-nowrap shrink-0"
        >
          Backup & Ferramentas
        </button>
      </div>

      {/* Live Metabolic KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-[11px] text-[#9CA3AF]">IMC</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F1F3F5] mt-0.5">
            {bmi.toFixed(1)}
          </p>
          <p className="text-[10px] text-[#9CA3AF]">{bmiLabel}</p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-[11px] text-[#9CA3AF]">TMB / GET</p>
          <p className="font-mono-nums text-2xl font-bold text-[#F1F3F5] mt-0.5">
            {targets.get}
          </p>
          <p className="text-[10px] text-[#9CA3AF] font-mono-nums">TMB {targets.tmb} kcal</p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-[11px] text-[#9CA3AF]">Meta diária</p>
          <p className="font-mono-nums text-2xl font-bold text-[#A3E635] mt-0.5">
            {targets.targetKcal}
          </p>
          <p className="text-[10px] text-[#9CA3AF] font-mono-nums">
            P {targets.protein}g · C {targets.carbs}g · G {targets.fat}g
          </p>
        </div>
        <div className="rounded-2xl bg-[#141619] border border-[#262A31] p-4">
          <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1">
            <Droplets className="w-3.5 h-3.5 text-[#38BDF8]" />
            Hidratação
          </p>
          <p className="font-mono-nums text-2xl font-bold text-[#38BDF8] mt-0.5">
            {waterLiters} L
          </p>
          <p className="text-[10px] text-[#9CA3AF]">35 ml por kg/dia</p>
        </div>
      </div>

      {/* Personal Profile Form */}
      <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#F1F3F5] flex items-center gap-2">
            <User className="w-5 h-5 text-[#A3E635]" />
            Suas Informações Pessoais
          </h2>
          <span className="text-[11px] text-[#9CA3AF]">
            {isWorkoutSynced && isNutritionSynced
              ? '✓ Planos sincronizados com seu perfil'
              : 'Revisão sugerida nos planos abaixo'}
          </span>
        </div>

        {/* Recommended Objective Banner (explicit confirmation required) */}
        <div
          className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            objSuggestion.matchesCurrent
              ? 'bg-[#171F12] border-[#3F6212]'
              : 'bg-[#201A10] border-[#854D0E]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Sparkles
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                objSuggestion.matchesCurrent ? 'text-[#A3E635]' : 'text-[#F97316]'
              }`}
            />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#F1F3F5]">
                Objetivo recomendado: <span className={objSuggestion.matchesCurrent ? 'text-[#A3E635]' : 'text-[#FBBF24]'}>{objSuggestion.label}</span>
                {objSuggestion.matchesCurrent ? ' · já selecionado' : ''}
              </p>
              <p className="text-[11px] text-[#C4C9D4] leading-relaxed">
                {objSuggestion.rationale}
              </p>
            </div>
          </div>
          {!objSuggestion.matchesCurrent && (
            <button
              type="button"
              onClick={() => {
                onUpdateProfile({
                  nutritionObjective: objSuggestion.recommended,
                  objective: objSuggestion.trainingFocus,
                });
                onNotify(`Objetivo alterado para ${objSuggestion.label}. Revise os planos recomendados abaixo.`);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#0C0D0F] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              Aplicar objetivo sugerido
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-2">
            <label className="block text-xs text-[#9CA3AF] mb-1">Seu nome</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              placeholder="Como quer ser chamado(a)"
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5] focus:outline-none focus:border-[#A3E635]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Idade</label>
            <input
              type="number"
              min={14}
              max={95}
              value={profile.age ?? 28}
              onChange={(e) =>
                onUpdateProfile({ age: Math.max(14, parseInt(e.target.value, 10) || 28) })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Sexo biológico</label>
            <select
              value={profile.sex ?? 'masculino'}
              onChange={(e) => onUpdateProfile({ sex: e.target.value as BiologicalSex })}
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            >
              <option value="masculino">Masculino</option>
              <option value="feminino">Feminino</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Peso atual (kg)</label>
            <input
              type="number"
              step="0.1"
              value={profile.weightKg}
              onChange={(e) =>
                onUpdateProfile({ weightKg: Math.max(30, parseFloat(e.target.value) || 70) })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm font-semibold text-[#F1F3F5]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Altura (cm)</label>
            <input
              type="number"
              value={profile.heightCm}
              onChange={(e) =>
                onUpdateProfile({ heightCm: Math.max(120, parseFloat(e.target.value) || 175) })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Dias de treino / sem</label>
            <select
              value={profile.daysPerWeek ?? 4}
              onChange={(e) =>
                onUpdateProfile({ daysPerWeek: parseInt(e.target.value, 10) })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
            >
              {[2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>{d} dias/semana</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Tempo por treino</label>
            <select
              value={profile.workoutMinutes ?? 60}
              onChange={(e) =>
                onUpdateProfile({ workoutMinutes: parseInt(e.target.value, 10) })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 font-mono-nums text-sm text-[#F1F3F5]"
            >
              <option value={35}>30–40 min</option>
              <option value={50}>45–55 min</option>
              <option value={60}>60+ min</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Nível de experiência</label>
            <select
              value={profile.level}
              onChange={(e) =>
                onUpdateProfile({ level: e.target.value as ExperienceLevel })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            >
              <option value="iniciante">Iniciante</option>
              <option value="intermediario">Intermediário</option>
              <option value="avancado">Avançado</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Nível de atividade</label>
            <select
              value={profile.activityLevel ?? 'moderado'}
              onChange={(e) =>
                onUpdateProfile({ activityLevel: e.target.value as ActivityLevel })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 text-xs text-[#F1F3F5]"
            >
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs text-[#9CA3AF] mb-1">Objetivo principal</label>
            <select
              value={profile.nutritionObjective ?? 'recomposicao'}
              onChange={(e) => {
                const nObj = e.target.value as NutritionObjective;
                const tObj =
                  nObj === 'cutting'
                    ? 'definicao'
                    : nObj === 'bulking'
                    ? 'hipertrofia'
                    : profile.objective;
                onUpdateProfile({ nutritionObjective: nObj, objective: tObj });
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
            >
              {NUTRITION_OBJECTIVES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} — {o.desc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-[#262A31]">
          <p className="text-xs font-medium text-[#9CA3AF] mb-2">
            Restrições alimentares (usadas nas substituições equivalentes e no cardápio recomendado):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {RESTRICTION_FILTERS.map((rf) => {
              const active = restrictions.includes(rf.id);
              return (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => toggleRestriction(rf.id)}
                  aria-pressed={active}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#A3E635] border-[#A3E635] text-[#0C0D0F]'
                      : 'bg-[#1C1F24] border-[#2A2E35] text-[#C4C9D4]'
                  }`}
                >
                  {active ? '✓ ' : ''}{rf.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Personalized Recommendations Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recommended Workout */}
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#A3E635]/15 text-[#A3E635] flex items-center justify-center shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#A3E635]">Treino recomendado</p>
                  <h3 className="font-display text-2xl font-bold text-[#F1F3F5] leading-tight">
                    {recWorkout.splitName}
                  </h3>
                </div>
              </div>
            </div>

            <div className={`text-[11px] font-medium flex items-center gap-1.5 ${isWorkoutSynced ? 'text-[#A3E635]' : 'text-[#FBBF24]'}`}>
              {isWorkoutSynced ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Plano sincronizado com seu perfil atual
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Perfil alterado — revisão sugerida antes de aplicar
                </>
              )}
            </div>

            <p className="text-xs text-[#C4C9D4] leading-relaxed">{recWorkout.summary}</p>
            <p className="text-xs text-[#9CA3AF] font-mono-nums">
              Faixa: {recWorkout.repsLabel} reps · Descanso base: {recWorkout.restSeconds}s
            </p>

            <ul className="space-y-1.5 pt-2 border-t border-[#22262C]">
              {recWorkout.routines.map((r) => (
                <li key={r.id} className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F1F3F5]">{r.name}</span>
                  <span className="text-[#9CA3AF] font-mono-nums">{r.exercises.length} exercícios</span>
                </li>
              ))}
            </ul>

            <p className="text-[11px] text-[#9CA3AF]">
              <strong className="text-[#F97316]">Cardio sugerido:</strong> {recWorkout.cardioTip}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setConfirmModal('workout')}
            className="w-full min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            Revisar e aplicar treino
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* Recommended Meal Plan */}
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#F97316]">Cardápio recomendado</p>
                  <h3 className="font-display text-2xl font-bold text-[#F1F3F5] leading-tight">
                    {recMeal.plan.name}
                  </h3>
                </div>
              </div>
            </div>

            <div className={`text-[11px] font-medium flex items-center gap-1.5 ${isNutritionSynced ? 'text-[#A3E635]' : 'text-[#FBBF24]'}`}>
              {isNutritionSynced ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Plano sincronizado com seu perfil atual
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Perfil alterado — revisão sugerida antes de aplicar
                </>
              )}
            </div>

            <p className="text-xs text-[#C4C9D4] leading-relaxed">{recMeal.notes}</p>

            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#22262C] font-mono-nums text-center">
              <div>
                <p className="text-[10px] text-[#9CA3AF]">Kcal</p>
                <p className="text-sm font-bold text-[#A3E635]">{recMeal.estimatedKcal}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#9CA3AF]">Prot</p>
                <p className="text-sm font-bold text-[#F1F3F5]">{recMeal.estimatedProtein}g</p>
              </div>
              <div>
                <p className="text-[10px] text-[#9CA3AF]">Carb</p>
                <p className="text-sm font-bold text-[#F1F3F5]">{recMeal.estimatedCarbs}g</p>
              </div>
              <div>
                <p className="text-[10px] text-[#9CA3AF]">Gord</p>
                <p className="text-sm font-bold text-[#F1F3F5]">{recMeal.estimatedFat}g</p>
              </div>
            </div>

            <ul className="space-y-1.5 pt-2 border-t border-[#22262C] text-xs">
              {DEFAULT_MEAL_SLOTS_META.slice(0, 5).map((slot) => {
                const items = recMeal.plan.meals[slot.id] ?? [];
                const preview = items
                  .map((i) => foodMap.get(i.foodId)?.name.split(' ')[0])
                  .filter(Boolean)
                  .slice(0, 3)
                  .join(', ');
                return (
                  <li key={slot.id} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F1F3F5] shrink-0">{slot.name}</span>
                    <span className="text-[#9CA3AF] truncate">{preview || '—'}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setConfirmModal('nutrition')}
            className="w-full min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            Revisar e aplicar cardápio
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>

      {/* Recovery Snapshots History */}
      {recoverySnapshots.length > 0 && (
        <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F3F5] flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#A3E635]" />
              Snapshots de Recuperação
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Estados anteriores salvos automaticamente ao substituir seu treino ou cardápio.
            </p>
          </div>
          <div className="divide-y divide-[#22262C]">
            {recoverySnapshots.map((snap) => (
              <div key={snap.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F1F3F5] truncate">{snap.label}</p>
                  <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                    {snap.kind === 'workout' ? 'Treinos' : 'Nutrição'} · {formatSnapshotTime(snap.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreSnapshot(snap.id)}
                  className="min-h-[36px] px-3 rounded-lg bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#A3E635] shrink-0"
                >
                  Restaurar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Free Mobile Installation Guide */}
      <section className="rounded-2xl bg-[#141619] border border-[#262A31] p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1C1F24] text-[#A3E635] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F1F3F5]">
                Instalar grátis no celular (PWA offline)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Funciona sem internet em tela cheia, sem precisar da Play Store ou App Store.
              </p>
            </div>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) onNotify('App instalado na tela inicial!');
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Instalar agora
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#C4C9D4] pt-1">
          <div className="rounded-xl bg-[#1C1F24] p-3.5 space-y-1">
            <p className="font-semibold text-[#F1F3F5] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#A3E635]" />
              Android (Chrome / Edge)
            </p>
            <p>Menu (⋮) → <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</p>
          </div>
          <div className="rounded-xl bg-[#1C1F24] p-3.5 space-y-1">
            <p className="font-semibold text-[#F1F3F5] flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 text-[#A3E635]" />
              iPhone / iPad (Safari)
            </p>
            <p>Toque em <strong>Compartilhar</strong> → <strong>Adicionar à Tela de Início</strong>.</p>
          </div>
          <div className="rounded-xl bg-[#1C1F24] p-3.5 space-y-1">
            <p className="font-semibold text-[#F1F3F5]">APK grátis opcional</p>
            <p>Em Android, converta a URL publicada em APK grátis usando o <strong>PWABuilder</strong>.</p>
          </div>
        </div>
        {isIOS && !isInstalled && (
          <p className="text-[11px] text-[#A3E635]">
            Detectamos iPhone/iPad: use o Safari para instalar gratuitamente.
          </p>
        )}
      </section>

      {/* Confirmation Modal: Safe Apply with Snapshot vs Save as Draft */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setConfirmModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] p-5 space-y-4 animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#F1F3F5]">
                  {confirmModal === 'workout' ? 'Aplicar treino recomendado?' : 'Aplicar cardápio recomendado?'}
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  {confirmModal === 'workout'
                    ? `Divisão ${recWorkout.splitName}. Escolha se deseja substituir sua semana salvando um snapshot de recuperação ou apenas guardar as fichas como rascunho.`
                    : `${recMeal.plan.name} (~${recMeal.estimatedKcal} kcal). Escolha se deseja substituir seu diário salvando um snapshot ou salvar apenas em Modelos.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="w-9 h-9 flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5]"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  if (confirmModal === 'workout') {
                    onApplyRecommendedWorkout(recWorkout, 'apply-with-snapshot');
                  } else {
                    onApplyRecommendedMeals(recMeal, 'apply-with-snapshot');
                  }
                  setConfirmModal(null);
                }}
                className="w-full min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0C0D0F] text-sm font-semibold px-4 transition-colors"
              >
                Aplicar agora (com snapshot de recuperação)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmModal === 'workout') {
                    onApplyRecommendedWorkout(recWorkout, 'save-draft');
                  } else {
                    onApplyRecommendedMeals(recMeal, 'save-draft');
                  }
                  setConfirmModal(null);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#F1F3F5] px-4 transition-colors"
              >
                {confirmModal === 'workout'
                  ? 'Salvar fichas como novo rascunho (manter semana atual)'
                  : 'Salvar apenas como modelo (manter diário atual)'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="w-full min-h-[40px] rounded-xl text-xs text-[#9CA3AF] hover:text-[#F1F3F5]"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
