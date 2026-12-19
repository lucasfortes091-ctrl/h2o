import type {
  ChainVerificationReport,
  OperationalVerdict,
  PipelineCommit,
  ScenarioPresetId,
  StageId,
  TelemetryInput,
} from '../types/h2lens';
import { SCENARIO_PRESETS, UNIT_SPEC } from '../utils/pipeline';
import { shortHash } from '../utils/sha256';
import { AlertTriangle, CheckCircle2, OctagonAlert, ShieldAlert } from 'lucide-react';

interface CommitGraphSidebarProps {
  commits: PipelineCommit[];
  selectedStageId: StageId;
  onSelectStage: (id: StageId) => void;
  verification: ChainVerificationReport;
  activePreset: ScenarioPresetId | null;
  onSelectPreset: (id: ScenarioPresetId) => void;
  telemetry: TelemetryInput;
  onUpdateTelemetry: (patch: Partial<TelemetryInput>) => void;
  tamperStage02: boolean;
  onToggleTamper: () => void;
}

function verdictMeta(verdict: OperationalVerdict) {
  switch (verdict) {
    case 'NORMAL':
      return {
        label: 'NORMAL',
        colorClass: 'text-emerald-400',
        Icon: CheckCircle2,
      };
    case 'ATENCAO_CALIBRACAO':
      return {
        label: 'ATENCAO_CALIBRACAO',
        colorClass: 'text-amber-400',
        Icon: AlertTriangle,
      };
    case 'PARADA_PREVENTIVA':
      return {
        label: 'PARADA_PREVENTIVA',
        colorClass: 'text-rose-400',
        Icon: OctagonAlert,
      };
  }
}

export function CommitGraphSidebar({
  commits,
  selectedStageId,
  onSelectStage,
  verification,
  activePreset,
  onSelectPreset,
  telemetry,
  onUpdateTelemetry,
  tamperStage02,
  onToggleTamper,
}: CommitGraphSidebarProps) {
  return (
    <aside className="w-full shrink-0 border-b border-[#1F2937] bg-[#0B0F16] lg:w-[340px] lg:border-b-0 lg:border-r">
      <div className="divide-y divide-[#1F2937]">
        {/* Unidade de Referência */}
        <section className="p-5">
          <h2 className="text-xs font-medium tracking-wide text-[#8B98AB]">
            Unidade de referência
          </h2>
          <p className="mt-1.5 font-mono text-sm font-semibold text-[#F1F5F9]">
            {UNIT_SPEC.unit_id}
          </p>
          <p className="mt-1 font-mono text-xs text-[#94A3B8]">
            {UNIT_SPEC.technology}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
            <span>{UNIT_SPEC.cells} células</span>
            <span aria-hidden="true">·</span>
            <span>{UNIT_SPEC.cell_area_cm2} cm²/célula</span>
            <span aria-hidden="true">·</span>
            <span>{UNIT_SPEC.active_area_m2.toFixed(1)} m²</span>
          </div>
        </section>

        {/* Grafo de Commits Imutável estilo GitLens */}
        <section className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium tracking-wide text-[#8B98AB]">
              Cadeia de commits SHA-256
            </h2>
            <span
              className={`font-mono text-[11px] font-medium ${
                verification.valid ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {verification.valid ? 'Íntegra' : 'Violada'}
            </span>
          </div>

          <div className="mt-4 flex flex-col">
            {commits.map((commit, idx) => {
              const isSelected = commit.id === selectedStageId;
              const stageCheck = verification.stages.find((s) => s.id === commit.id);
              const isBroken = stageCheck ? !stageCheck.hashMatch || !stageCheck.parentMatch : false;
              const isLast = idx === commits.length - 1;
              const verdict = commit.verdict ? verdictMeta(commit.verdict) : null;

              return (
                <div key={commit.id} className="relative flex gap-3">
                  {/* Coluna gráfica do DAG (GitLens rail) */}
                  <div className="relative flex w-5 shrink-0 flex-col items-center">
                    {idx > 0 && (
                      <div
                        aria-hidden="true"
                        className={`h-3.5 w-[1.5px] ${
                          isBroken ? 'bg-rose-500/70' : 'bg-cyan-500/45'
                        }`}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className={`mt-3.5 h-3 w-3 shrink-0 rounded-full border-2 ${
                        idx > 0 ? '!mt-0' : ''
                      } ${
                        isBroken
                          ? 'border-rose-400 bg-rose-500/30'
                          : isSelected
                          ? 'border-cyan-300 bg-cyan-400'
                          : 'border-cyan-500/70 bg-[#0B0F16]'
                      }`}
                    />
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className={`w-[1.5px] flex-1 ${
                          verification.brokenStageId === commit.id
                            ? 'bg-rose-500/70'
                            : 'bg-cyan-500/40'
                        }`}
                      />
                    )}
                  </div>

                  {/* Cartão do commit */}
                  <button
                    type="button"
                    onClick={() => onSelectStage(commit.id)}
                    className={`mb-3 flex-1 rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isSelected
                        ? 'border-cyan-500/55 bg-[#121A26]'
                        : isBroken
                        ? 'border-rose-500/45 bg-rose-950/20 hover:bg-rose-950/30'
                        : 'border-[#1F2937] bg-[#0E131B] hover:border-[#2B384B] hover:bg-[#121822]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#F1F5F9]">
                        {commit.label}
                      </span>
                      <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                        {shortHash(commit.commit_sha256, 7)}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-x-1.5 whitespace-nowrap text-[11px] text-[#94A3B8]">
                      <span className="truncate font-mono text-[#CBD5E1]">{commit.modelTag}</span>
                      {commit.reasoningLevel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0 font-mono text-cyan-300">
                            {commit.reasoningLevel}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#8B98AB] tabular-nums">
                      <span className="font-mono">
                        pai: {shortHash(commit.parent_sha256, 7)}
                      </span>
                      {verdict && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-medium ${verdict.colorClass}`}
                        >
                          <verdict.Icon className="h-3 w-3" aria-hidden="true" />
                          <span>{verdict.label}</span>
                        </span>
                      )}
                    </div>

                    {isBroken && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-rose-400">
                        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Hash divergente</span>
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Cenários operacionais */}
        <section className="p-5">
          <h2 className="text-xs font-medium tracking-wide text-[#8B98AB]">
            Cenário de operação
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-md border border-[#1F2937] bg-[#080B10] p-1">
            {SCENARIO_PRESETS.map((preset) => {
              const isActive = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`rounded px-2 py-2 text-center text-[11px] font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'bg-[#172130] text-[#F8FAFC]'
                      : 'text-[#8B98AB] hover:text-[#D5DFEC]'
                  }`}
                >
                  {preset.label === 'Atenção Calibração'
                    ? 'Calibração'
                    : preset.label === 'Parada Preventiva'
                    ? 'Parada'
                    : 'Normal'}
                </button>
              );
            })}
          </div>

          {/* Controles de flags e medições */}
          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-[#CBD5E1]">
              <span className="font-mono text-[11px] leading-snug">
                sensor_o2_zero_drift_suspected
              </span>
              <input
                type="checkbox"
                checked={telemetry.sensor_o2_zero_drift_suspected}
                onChange={(e) =>
                  onUpdateTelemetry({ sensor_o2_zero_drift_suspected: e.target.checked })
                }
                className="h-4 w-4 shrink-0 rounded border-[#334155] bg-[#080B10] accent-cyan-400 focus:ring-cyan-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-[#CBD5E1]">
              <span className="font-mono text-[11px] leading-snug">
                purge_valve_cycle_ok
              </span>
              <input
                type="checkbox"
                checked={telemetry.purge_valve_cycle_ok}
                onChange={(e) =>
                  onUpdateTelemetry({ purge_valve_cycle_ok: e.target.checked })
                }
                className="h-4 w-4 shrink-0 rounded border-[#334155] bg-[#080B10] accent-cyan-400 focus:ring-cyan-500"
              />
            </label>

            <div className="pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="o2-slider" className="text-[#94A3B8]">
                  O₂ em H₂
                </label>
                <span className="font-mono text-xs text-[#F1F5F9] tabular-nums">
                  {telemetry.o2_in_h2_pct.toFixed(2)} % vol
                </span>
              </div>
              <input
                id="o2-slider"
                type="range"
                min={0.05}
                max={2.2}
                step={0.01}
                value={telemetry.o2_in_h2_pct}
                onChange={(e) =>
                  onUpdateTelemetry({ o2_in_h2_pct: Number(e.target.value) })
                }
                className="mt-1.5 w-full cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="voltage-slider" className="text-[#94A3B8]">
                  Tensão do stack
                </label>
                <span className="font-mono text-xs text-[#F1F5F9] tabular-nums">
                  {telemetry.stack_voltage_v.toFixed(1)} V ({(telemetry.stack_voltage_v / UNIT_SPEC.cells).toFixed(3)} V/cél.)
                </span>
              </div>
              <input
                id="voltage-slider"
                type="range"
                min={408}
                max={504}
                step={0.6}
                value={telemetry.stack_voltage_v}
                onChange={(e) =>
                  onUpdateTelemetry({ stack_voltage_v: Number(e.target.value) })
                }
                className="mt-1.5 w-full cursor-pointer accent-cyan-400"
              />
            </div>

            <div className="border-t border-[#1F2937] pt-3">
              <button
                type="button"
                onClick={onToggleTamper}
                className={`w-full rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  tamperStage02
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    : 'border-[#263244] bg-[#0E131B] text-[#CBD5E1] hover:border-rose-500/40 hover:text-rose-200'
                }`}
              >
                {tamperStage02
                  ? 'Restaurar payload do estágio 02'
                  : 'Simular adulteração no estágio 02'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
}
