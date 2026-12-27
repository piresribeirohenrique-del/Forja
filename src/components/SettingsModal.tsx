import { useState, useMemo } from 'react';
import {
  X,
  Download,
  Upload,
  Smartphone,
  RotateCcw,
  Share,
  Calculator,
  User,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Timer,
} from 'lucide-react';
import { AppData, UserProfile } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  BackupImportReport,
  CURRENT_SCHEMA_VERSION,
  calculateEpley1RM,
  getLocalStorageUsage,
  validateAndNormalizeBackup,
} from '../services/storage';

interface Props {
  open: boolean;
  data: AppData;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onImportFullBackup: (mergedData: AppData) => void;
  onResetAllData: () => void;
  onGoToProfile: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  open,
  data,
  onClose,
  onUpdateProfile,
  onImportFullBackup,
  onResetAllData,
  onGoToProfile,
  onNotify,
}: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<BackupImportReport | null>(null);

  const [rmWeight, setRmWeight] = useState('60');
  const [rmReps, setRmReps] = useState('10');
  const est1RM = calculateEpley1RM(
    parseFloat(rmWeight.replace(',', '.')) || 0,
    parseInt(rmReps, 10) || 0
  );

  const storageUsage = useMemo(() => (open ? getLocalStorageUsage() : null), [open, data]);

  if (!open) return null;

  const handleExportBackup = () => {
    const payload: AppData = { ...data, version: CURRENT_SCHEMA_VERSION };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `forjatreino-backup-v${CURRENT_SCHEMA_VERSION}-${dateTag}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Backup unificado v${CURRENT_SCHEMA_VERSION} exportado!`);
  };

  const handleImportFile = (file: File) => {
    setBackupError(null);
    setImportReport(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const result = validateAndNormalizeBackup(parsed, data);
        if (!result.ok || !result.data) {
          setBackupError(
            result.error ?? 'Arquivo inválido: envie um backup unificado do ForjaTreino.'
          );
          return;
        }
        onImportFullBackup(result.data);
        setImportReport(result.report);
        onNotify('Backup validado e mesclado com segurança!');
      } catch {
        setBackupError('Erro ao ler o arquivo JSON. Verifique se o arquivo não está corrompido.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Backup e Ferramentas"
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#141619] border border-[#262A31] animate-sheet-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#3A404A] mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#262A31]">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F1F3F5]">
              Backup & Ferramentas
            </h2>
            <p className="text-[11px] text-[#9CA3AF]">Schema offline v{CURRENT_SCHEMA_VERSION}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#9CA3AF] hover:text-[#F1F3F5]"
            aria-label="Fechar backup e ferramentas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Storage Usage Indicator */}
          {storageUsage && (
            <section className="rounded-2xl bg-[#1C1F24] border border-[#2A2E35] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#F1F3F5] flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[#A3E635]" />
                  Uso do Armazenamento Local
                </h3>
                <span className="font-mono-nums text-xs text-[#A3E635] font-semibold">
                  {storageUsage.label} ({storageUsage.pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0F1114] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.max(2, storageUsage.pct)}%`,
                    backgroundColor: storageUsage.pct > 75 ? '#F97316' : '#A3E635',
                  }}
                />
              </div>
              <p className="text-[11px] text-[#9CA3AF] font-mono-nums">
                {data.routines.length} fichas · {data.exercises.length} exercícios · {data.measurements.length} medidas · {data.nutrition?.foods.length ?? 0} alimentos · {data.recoverySnapshots?.length ?? 0} snapshots
                {storageUsage.idbAvailable ? ' · Espelho IndexedDB ativo' : ''}
              </p>
            </section>
          )}

          {/* Offline Backup with Validation & Report */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F1F3F5]">Backup Unificado (JSON)</h3>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Exporta e valida compatibilidade retroativa com backups anteriores (v1, v2 e v3).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[46px] rounded-xl bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#BEF264] transition-colors"
              >
                <Download className="w-4 h-4" />
                Exportar JSON
              </button>
              <label className="min-h-[46px] rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#F1F3F5] flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#A3E635]" />
                Importar JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {backupError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                {backupError}
              </p>
            )}

            {importReport && (
              <div className="rounded-xl bg-[#171F12] border border-[#3F6212] p-3.5 space-y-2 text-xs">
                <p className="font-semibold text-[#A3E635] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Relatório da importação (v{importReport.sourceVersion} → v{CURRENT_SCHEMA_VERSION})
                </p>
                {importReport.warnings.map((w, i) => (
                  <p key={i} className="text-[#FDE68A] flex items-start gap-1.5 text-[11px]">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    {w}
                  </p>
                ))}
                <div className="space-y-1 text-[11px] text-[#E5E7EB]">
                  <p>
                    <strong className="text-[#A3E635]">Mesclados:</strong>{' '}
                    {importReport.mergedItems.length > 0 ? importReport.mergedItems.join(', ') : 'nenhum novo item'}
                  </p>
                  {importReport.skippedItems.length > 0 && (
                    <p>
                      <strong className="text-[#9CA3AF]">Ignorados (duplicados):</strong>{' '}
                      {importReport.skippedItems.join(', ')}
                    </p>
                  )}
                  {importReport.invalidItems.length > 0 && (
                    <p>
                      <strong className="text-[#F97316]">Inválidos descartados:</strong>{' '}
                      {importReport.invalidItems.join(', ')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImportReport(null);
                    onClose();
                  }}
                  className="mt-1 w-full min-h-[36px] rounded-lg bg-[#A3E635] text-[#0C0D0F] text-xs font-semibold"
                >
                  Concluir
                </button>
              </div>
            )}
          </section>

          {/* Direct Link to Meu Perfil (no duplicated form!) */}
          <section className="pt-4 border-t border-[#262A31] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#F1F3F5] flex items-center gap-2">
                <User className="w-4 h-4 text-[#A3E635]" />
                Dados pessoais e metas
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Centralizados na aba Meu Perfil para evitar duplicidade.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToProfile();
              }}
              className="min-h-[40px] px-3 rounded-xl bg-[#1C1F24] hover:bg-[#262A31] border border-[#2A2E35] text-xs font-semibold text-[#A3E635] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Abrir
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          {/* Timer Preferences */}
          <section className="space-y-3 pt-4 border-t border-[#262A31]">
            <h3 className="text-sm font-semibold text-[#F1F3F5] flex items-center gap-2">
              <Timer className="w-4 h-4 text-[#F97316]" />
              Preferências do Timer
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Descanso padrão</label>
                <select
                  value={data.profile.defaultRestSeconds}
                  onChange={(e) =>
                    onUpdateProfile({ defaultRestSeconds: parseInt(e.target.value, 10) })
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-3 text-sm text-[#F1F3F5]"
                >
                  <option value={45}>45 segundos</option>
                  <option value={60}>60 segundos</option>
                  <option value={90}>90 segundos</option>
                  <option value={120}>120 segundos</option>
                  <option value={180}>180 segundos</option>
                </select>
              </div>
              <div className="flex flex-col justify-end gap-1.5">
                <label className="flex items-center gap-2 text-xs text-[#D1D5DB] min-h-[22px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.profile.soundEnabled}
                    onChange={(e) => onUpdateProfile({ soundEnabled: e.target.checked })}
                    className="accent-[#A3E635] w-4 h-4"
                  />
                  Som no fim do timer
                </label>
                <label className="flex items-center gap-2 text-xs text-[#D1D5DB] min-h-[22px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.profile.vibrateEnabled}
                    onChange={(e) => onUpdateProfile({ vibrateEnabled: e.target.checked })}
                    className="accent-[#A3E635] w-4 h-4"
                  />
                  Vibrar ao concluir
                </label>
              </div>
            </div>
          </section>

          {/* Quick 1RM */}
          <section className="space-y-3 pt-4 border-t border-[#262A31]">
            <h3 className="text-sm font-semibold text-[#F1F3F5] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#A3E635]" />
              Calculadora Rápida 1RM (Epley)
            </h3>
            <div className="grid grid-cols-3 gap-2 items-end">
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1">Carga (kg)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={rmWeight}
                  onChange={(e) => setRmWeight(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1">Reps</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={rmReps}
                  onChange={(e) => setRmReps(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#1C1F24] border border-[#2A2E35] px-2.5 font-mono-nums text-sm text-[#F1F3F5]"
                />
              </div>
              <div className="rounded-xl bg-[#1C1F24] min-h-[42px] px-2.5 flex items-center justify-center">
                <span className="font-mono-nums text-sm font-bold text-[#A3E635]">
                  {est1RM.toFixed(1)} kg
                </span>
              </div>
            </div>
          </section>

          {/* PWA Install Section */}
          {!isInstalled && (
            <section className="rounded-2xl bg-[#1A2112] border border-[#4D7C0F] p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#A3E635] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F3F5]">
                    Instalar no celular (App Offline)
                  </h3>
                  <p className="text-xs text-[#C4C9D4] mt-0.5">
                    Abra em tela cheia e use sem internet na academia ou no mercado.
                  </p>
                </div>
              </div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) onNotify('App instalado com sucesso!');
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold hover:bg-[#BEF264] transition-colors"
                >
                  Instalar ForjaTreino agora
                </button>
              ) : isIOS ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="w-full min-h-[44px] rounded-xl bg-[#A3E635] text-[#0C0D0F] text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <Share className="w-4 h-4" />
                    Como instalar no iPhone / iPad
                  </button>
                  {showIOSGuide && (
                    <ol className="text-xs text-[#D1D5DB] space-y-1.5 list-decimal list-inside pt-1">
                      <li>Toque em <strong>Compartilhar</strong> na barra do Safari.</li>
                      <li>Toque em <strong>Adicionar à Tela de Início</strong>.</li>
                      <li>Confirme em <strong>Adicionar</strong>.</li>
                    </ol>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#9CA3AF]">
                  No navegador, abra o menu (⋮) e toque em "Instalar aplicativo".
                </p>
              )}
            </section>
          )}

          {/* Danger Zone */}
          <section className="pt-4 border-t border-[#262A31]">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[42px] rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10 flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar dados de fábrica
              </button>
            ) : (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 space-y-2.5">
                <p className="text-xs text-red-200">
                  Isso apagará todos os registros locais (cargas, cardio, medidas e metas). Faça um backup JSON antes.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 min-h-[38px] rounded-lg bg-[#1C1F24] text-xs text-[#F1F3F5]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="flex-1 min-h-[38px] rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-500"
                  >
                    Apagar tudo
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
