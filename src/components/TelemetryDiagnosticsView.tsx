import { useMemo } from 'react';
import type { TelemetryInput } from '../types/h2lens';
import {
  UNIT_SPEC,
  buildCellVoltageProfile,
  computeElectrochemicalMetrics,
} from '../utils/pipeline';

interface TelemetryDiagnosticsViewProps {
  telemetry: TelemetryInput;
}

export function TelemetryDiagnosticsView({ telemetry }: TelemetryDiagnosticsViewProps) {
  const metrics = useMemo(() => computeElectrochemicalMetrics(telemetry), [telemetry]);
  const cells = useMemo(() => buildCellVoltageProfile(telemetry), [telemetry]);

  // SVG dimensions para o perfil das 240 células PEM
  const svgW = 860;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const minV = 1.65;
  const maxV = 2.15;

  const yForV = (v: number) =>
    padT + plotH - ((Math.min(Math.max(v, minV), maxV) - minV) / (maxV - minV)) * plotH;

  const polylinePoints = cells
    .map((cell, idx) => {
      const x = padL + (idx / (cells.length - 1)) * plotW;
      const y = yForV(cell.voltageV);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const o2PctClamped = Math.min(100, (telemetry.o2_in_h2_pct / 2.2) * 100);

  return (
    <div className="space-y-5">
      {/* KPIs eletroquímicos */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[#1F2937] bg-[#1F2937] sm:grid-cols-4">
        {[
          {
            label: 'Tensão média por célula',
            value: metrics.avg_cell_voltage_v.toFixed(3),
            unit: 'V',
            sub: `Stack: ${telemetry.stack_voltage_v.toFixed(1)} V`,
          },
          {
            label: 'Produção de H₂',
            value: metrics.h2_output_kg_h.toFixed(2),
            unit: 'kg/h',
            sub: `${telemetry.h2_flow_nm3_h.toFixed(1)} Nm³/h`,
          },
          {
            label: 'Eficiência faradaica',
            value: metrics.faradaic_efficiency_pct.toFixed(1),
            unit: '%',
            sub: `${metrics.specific_energy_kwh_kg.toFixed(1)} kWh/kg H₂`,
          },
          {
            label: 'Potência ativa do stack',
            value: metrics.stack_power_mw.toFixed(3),
            unit: 'MW',
            sub: `${metrics.stack_current_a.toFixed(0)} A (${telemetry.current_density_a_cm2.toFixed(2)} A/cm²)`,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-[#0E131B] p-4">
            <p className="text-[11px] font-medium text-[#8B98AB]">{kpi.label}</p>
            <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-xl font-semibold text-[#F8FAFC]">{kpi.value}</span>
              <span className="text-xs text-[#94A3B8]">{kpi.unit}</span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Perfil de tensão das 240 células */}
      <section className="rounded-md border border-[#1F2937] bg-[#0E131B] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">
              Perfil de tensão do stack ({UNIT_SPEC.cells} células × {UNIT_SPEC.cell_area_cm2} cm²)
            </h2>
            <p className="mt-0.5 text-xs text-[#8B98AB]">
              Distribuição simulada a partir da leitura média atual e estado da válvula de purga.
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px] text-[#94A3B8]">
            <span>Tensão célula</span>
            <span className="text-amber-300">Alerta 1,94 V</span>
            <span className="text-rose-400">Crítico 2,02 V</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full min-w-[600px]"
            role="img"
            aria-label="Gráfico de distribuição de tensão nas 240 células PEM"
          >
            {[1.7, 1.8, 1.9, 2.0, 2.1].map((tick) => {
              const y = yForV(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="#1F2937"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick.toFixed(1)}V
                  </text>
                </g>
              );
            })}

            {/* Linhas de limite */}
            <line
              x1={padL}
              x2={svgW - padR}
              y1={yForV(1.94)}
              y2={yForV(1.94)}
              stroke="#F59E0B"
              strokeDasharray="4 4"
              strokeWidth="1"
              opacity="0.7"
            />
            <line
              x1={padL}
              x2={svgW - padR}
              y1={yForV(2.02)}
              y2={yForV(2.02)}
              stroke="#F43F5E"
              strokeDasharray="4 4"
              strokeWidth="1"
              opacity="0.7"
            />

            {/* Curva das 240 células */}
            <polyline
              fill="none"
              stroke="#22D3EE"
              strokeWidth="1.75"
              points={polylinePoints}
            />

            {/* Eixo X */}
            {[1, 60, 120, 180, 240].map((cellNum) => {
              const x = padL + ((cellNum - 1) / (UNIT_SPEC.cells - 1)) * plotW;
              return (
                <text
                  key={cellNum}
                  x={x}
                  y={svgH - 8}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  C{cellNum}
                </text>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Monitoramento de O2 em H2 e Deriva do Sensor */}
      <section className="rounded-md border border-[#1F2937] bg-[#0E131B] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">
              Analisador de O₂ em H₂ e válvula de purga
            </h2>
            <p className="mt-0.5 text-xs text-[#8B98AB]">
              Limiares operacionais: calibração em 0,50% vol e parada preventiva em 1,50% vol.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-[#F8FAFC] tabular-nums">
            {telemetry.o2_in_h2_pct.toFixed(2)} % vol
          </span>
        </div>

        <div className="relative mt-4 h-3 w-full overflow-hidden rounded-sm bg-[#1A2432]">
          <div
            className={`h-full transition-all duration-200 ${
              telemetry.o2_in_h2_pct >= 1.5
                ? 'bg-rose-500'
                : telemetry.o2_in_h2_pct >= 0.5
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{ width: `${o2PctClamped}%` }}
          />
          {/* Marcadores de limite */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-[2px] bg-amber-300"
            style={{ left: `${(0.5 / 2.2) * 100}%` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-[2px] bg-rose-400"
            style={{ left: `${(1.5 / 2.2) * 100}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#64748B] tabular-nums">
          <span>0,00%</span>
          <span className="text-amber-300/90">0,50% Atenção</span>
          <span className="text-rose-400/90">1,50% Parada</span>
          <span>2,20%</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#1F2937] pt-3 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[#8B98AB]">Pressão H₂</span>
            <p className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
              {telemetry.h2_pressure_bar.toFixed(1)} bar
            </p>
          </div>
          <div>
            <span className="text-[#8B98AB]">Temperatura</span>
            <p className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
              {telemetry.stack_temp_c.toFixed(1)} °C
            </p>
          </div>
          <div>
            <span className="text-[#8B98AB]">Deriva mV sensor</span>
            <p className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
              {metrics.o2_sensor_drift_mv >= 0 ? '+' : ''}
              {metrics.o2_sensor_drift_mv.toFixed(2)} mV
            </p>
          </div>
          <div>
            <span className="text-[#8B98AB]">Condutividade água DI</span>
            <p className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
              {telemetry.water_conductivity_us_cm.toFixed(2)} µS/cm
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
