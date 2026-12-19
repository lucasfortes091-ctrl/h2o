import { useMemo, useState } from 'react';
import type {
  ActiveTab,
  OperationalVerdict,
  ScenarioPresetId,
  StageId,
  TelemetryInput,
} from './types/h2lens';
import { SCENARIO_PRESETS, buildPipeline, verifyChain } from './utils/pipeline';
import { shortHash } from './utils/sha256';
import { TopBar } from './components/TopBar';
import { CommitGraphSidebar } from './components/CommitGraphSidebar';
import { DiffViewer } from './components/DiffViewer';
import { JsonPayloadPanel } from './components/JsonPayloadPanel';
import { PascalAuditPanel } from './components/PascalAuditPanel';
import { TelemetryDiagnosticsView } from './components/TelemetryDiagnosticsView';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  OctagonAlert,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

function renderVerdictConfig(verdict: OperationalVerdict) {
  switch (verdict) {
    case 'NORMAL':
      return {
        label: 'NORMAL',
        description: 'Operação segura',
        textClass: 'text-emerald-400',
        borderClass: 'border-emerald-500/35 bg-emerald-500/10',
        Icon: CheckCircle2,
      };
    case 'ATENCAO_CALIBRACAO':
      return {
        label: 'ATENCAO_CALIBRACAO',
        description: 'Calibração recomendada',
        textClass: 'text-amber-300',
        borderClass: 'border-amber-500/35 bg-amber-500/10',
        Icon: AlertTriangle,
      };
    case 'PARADA_PREVENTIVA':
      return {
        label: 'PARADA_PREVENTIVA',
        description: 'Intertravamento exigido',
        textClass: 'text-rose-400',
        borderClass: 'border-rose-500/35 bg-rose-500/10',
        Icon: OctagonAlert,
      };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pipeline');
  const [selectedStageId, setSelectedStageId] = useState<StageId>('03-transition-auditor');
  const [activePreset, setActivePreset] = useState<ScenarioPresetId | null>('calibracao');
  const [telemetry, setTelemetry] = useState<TelemetryInput>(SCENARIO_PRESETS[0].telemetry);
  const [tamperStage02, setTamperStage02] = useState(false);
  const [auditFeedback, setAuditFeedback] = useState<string | null>(null);
  const [copiedFormula, setCopiedFormula] = useState(false);

  const pipeline = useMemo(
    () => buildPipeline(telemetry, { tamperStage02 }),
    [telemetry, tamperStage02],
  );

  const verification = useMemo(
    () => verifyChain(pipeline.commits),
    [pipeline.commits],
  );

  const selectedIndex = pipeline.commits.findIndex((c) => c.id === selectedStageId);
  const currentCommit = pipeline.commits[selectedIndex >= 0 ? selectedIndex : 2];
  const parentCommit = selectedIndex > 0 ? pipeline.commits[selectedIndex - 1] : null;
  const stage03 = pipeline.stage03;
  const verdictInfo = renderVerdictConfig(stage03.verdict ?? 'ATENCAO_CALIBRACAO');

  const handleSelectPreset = (presetId: ScenarioPresetId) => {
    const preset = SCENARIO_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setTelemetry({ ...preset.telemetry });
    setTamperStage02(false);
    setAuditFeedback(null);
  };

  const handleUpdateTelemetry = (patch: Partial<TelemetryInput>) => {
    setActivePreset(null);
    setTelemetry((prev) => ({ ...prev, ...patch }));
    setAuditFeedback(null);
  };

  const handleAuditChain = () => {
    const report = verifyChain(pipeline.commits);
    const timeStr = new Date().toLocaleTimeString('pt-BR');
    if (report.valid) {
      setAuditFeedback(
        `Cadeia íntegra verificada às ${timeStr}: 3/3 commits validados via SHA-256(parent_sha256 + "|" + payload_json).`,
      );
    } else {
      setAuditFeedback(
        `Quebra criptográfica detectada às ${timeStr} no estágio ${report.brokenStageId}. O hash armazenado diverge do payload atual.`,
      );
    }
  };

  const handleCopyChainFormula = async () => {
    try {
      await navigator.clipboard.writeText(currentCommit.hash_input);
      setCopiedFormula(true);
      window.setTimeout(() => setCopiedFormula(false), 1800);
    } catch {
      // Clipboard indisponível
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#080B10] text-[#E6EDF5]">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onAuditChain={handleAuditChain}
      />

      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
        <CommitGraphSidebar
          commits={pipeline.commits}
          selectedStageId={selectedStageId}
          onSelectStage={setSelectedStageId}
          verification={verification}
          activePreset={activePreset}
          onSelectPreset={handleSelectPreset}
          telemetry={telemetry}
          onUpdateTelemetry={handleUpdateTelemetry}
          tamperStage02={tamperStage02}
          onToggleTamper={() => {
            setTamperStage02((prev) => !prev);
            setAuditFeedback(null);
          }}
        />

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {/* Cabeçalho contextual do estágio */}
          <header className="flex flex-col gap-3 border-b border-[#1F2937] pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8]">
                <span className="font-mono text-[#CBD5E1]">{currentCommit.modelTag}</span>
                {currentCommit.reasoningLevel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-cyan-300">
                      reasoning: {currentCommit.reasoningLevel}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{currentCommit.ts_local}</span>
              </div>
              <h1 className="mt-1 font-mono text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-2xl">
                {currentCommit.label}
              </h1>
              <p className="mt-1 max-w-3xl text-sm text-[#94A3B8]">{currentCommit.summary}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-xs font-semibold ${verdictInfo.borderClass} ${verdictInfo.textClass}`}
              >
                <verdictInfo.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{verdictInfo.label}</span>
              </div>
            </div>
          </header>

          {/* Alerta de auditoria ou quebra de integridade */}
          {(auditFeedback || !verification.valid) && (
            <div
              role="status"
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-xs ${
                verification.valid
                  ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
                  : 'border-rose-500/45 bg-rose-950/30 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {verification.valid ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                )}
                <span>
                  {auditFeedback ??
                    `Quebra criptográfica ativa no estágio ${verification.brokenStageId}: payload adulterado após geração do commit_sha256.`}
                </span>
              </div>
              {!verification.valid && (
                <button
                  type="button"
                  onClick={() => {
                    setTamperStage02(false);
                    setAuditFeedback(null);
                  }}
                  className="font-medium underline underline-offset-2 hover:text-white"
                >
                  Restaurar integridade
                </button>
              )}
            </div>
          )}

          {/* Conteúdo principal por aba */}
          <div className="mt-5 space-y-5">
            {activeTab === 'pipeline' && (
              <>
                {/* Barra da fórmula criptográfica encadeada */}
                <section
                  aria-label="Encadeamento criptográfico SHA-256"
                  className="rounded-md border border-[#1F2937] bg-[#0E131B] px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs text-[#CBD5E1]">
                      <Link2 className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      <span>
                        SHA-256(
                        <span className="text-[#94A3B8]">parent_sha256</span>
                        <span className="text-cyan-300"> + &quot;|&quot; + </span>
                        <span className="text-[#94A3B8]">payload_json</span>)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyChainFormula}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300 transition-colors hover:text-cyan-100"
                    >
                      {copiedFormula ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedFormula ? 'Entrada copiada' : 'Copiar entrada exata'}</span>
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-1.5 font-mono text-[12px]">
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                      <span className="w-32 shrink-0 text-[#64748B]">parent_sha256:</span>
                      <span className="break-all text-[#CBD5E1] tabular-nums">
                        {currentCommit.parent_sha256}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                      <span className="w-32 shrink-0 text-cyan-400">commit_sha256:</span>
                      <span className="break-all font-medium text-cyan-200 tabular-nums">
                        {currentCommit.commit_sha256}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Regras de Auditoria, Flags e Ações Recomendadas (Estágio 03) */}
                <section
                  aria-label="Veredito e ações recomendadas"
                  className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-[#1F2937] bg-[#1F2937] md:grid-cols-12"
                >
                  <div className="bg-[#0E131B] p-4 md:col-span-5">
                    <h2 className="text-xs font-medium text-[#8B98AB]">
                      Flags de segurança validadas
                    </h2>
                    <div className="mt-3 space-y-2.5 font-mono text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-[#CBD5E1]">
                          sensor_o2_zero_drift_suspected
                        </span>
                        <span
                          className={`shrink-0 font-semibold ${
                            pipeline.finalRecord.flags.sensor_o2_zero_drift_suspected
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                          }`}
                        >
                          {String(pipeline.finalRecord.flags.sensor_o2_zero_drift_suspected)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-[#CBD5E1]">purge_valve_cycle_ok</span>
                        <span
                          className={`shrink-0 font-semibold ${
                            pipeline.finalRecord.flags.purge_valve_cycle_ok
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {String(pipeline.finalRecord.flags.purge_valve_cycle_ok)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-[#1F2937] pt-2">
                        <span className="text-[#8B98AB]">commit_encadeado</span>
                        <span className="text-cyan-300 tabular-nums">
                          {shortHash(stage03.parent_sha256, 7)} → {shortHash(stage03.commit_sha256, 7)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#0E131B] p-4 md:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-medium text-[#8B98AB]">
                        recommended_actions
                      </h2>
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        {pipeline.finalRecord.recommended_actions.length} ações
                      </span>
                    </div>
                    <ul className="mt-2.5 space-y-1.5 text-sm text-[#DCE5F2]">
                      {pipeline.finalRecord.recommended_actions.map((action, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-snug">
                          <span className="mt-0.5 font-mono text-xs text-cyan-400 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                {/* Inspetor Dual em largura total para exibir hashes SHA-256 completos sem truncamento */}
                <div className="space-y-5">
                  <DiffViewer
                    parentCommit={parentCommit}
                    currentCommit={currentCommit}
                    defaultMode="unified"
                    compact
                  />
                  <JsonPayloadPanel
                    commit={currentCommit}
                    finalRecord={pipeline.finalRecord}
                    onOpenPascal={() => setActiveTab('pascal')}
                  />
                </div>
              </>
            )}

            {activeTab === 'diff' && (
              <DiffViewer
                parentCommit={parentCommit}
                currentCommit={currentCommit}
                defaultMode="split"
              />
            )}

            {activeTab === 'pascal' && <PascalAuditPanel commit={currentCommit} />}

            {activeTab === 'telemetria' && (
              <TelemetryDiagnosticsView telemetry={telemetry} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
