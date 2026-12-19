import type {
  ChainVerificationReport,
  DiffLine,
  OperationalVerdict,
  PemUnitSpec,
  PipelineCommit,
  ScenarioPreset,
  Stage01Payload,
  Stage02Payload,
  Stage03FinalRecord,
  Stage03SignablePayload,
  StageId,
  TelemetryInput,
} from '../types/h2lens';
import { chainSha256 } from './sha256';

export const GENESIS_PARENT_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

export const UNIT_SPEC: PemUnitSpec = {
  unit_id: 'PEM-PLANTA-NE-04',
  technology: 'proton_exchange_membrane',
  cells: 240,
  cell_area_cm2: 1500,
  active_area_m2: (240 * 1500) / 10000, // 36.0 m²
  nominal_pressure_bar: 30.0,
  rated_power_mw: 1.35,
  location: 'Complexo Industrial NE · Baía 04',
};

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'calibracao',
    label: 'Atenção Calibração',
    description: 'Deriva suspeita de zero no analisador de O₂ em H₂ com válvula de purga íntegra.',
    telemetry: {
      ts_local: '2026-12-19T12:48:15-03:00',
      stack_voltage_v: 448.8,
      current_density_a_cm2: 1.85,
      h2_flow_nm3_h: 274.2,
      stack_temp_c: 63.4,
      h2_pressure_bar: 29.8,
      o2_in_h2_pct: 0.62,
      o2_sensor_baseline_mv: 12.0,
      o2_sensor_current_mv: 19.4,
      purge_valve_cycle_ok: true,
      sensor_o2_zero_drift_suspected: true,
      water_conductivity_us_cm: 0.14,
    },
  },
  {
    id: 'normal',
    label: 'Normal',
    description: 'Operação nominal da pilha PEM sem deriva de sensor e com purga validada.',
    telemetry: {
      ts_local: '2026-12-19T12:48:15-03:00',
      stack_voltage_v: 441.6,
      current_density_a_cm2: 1.82,
      h2_flow_nm3_h: 271.5,
      stack_temp_c: 61.8,
      h2_pressure_bar: 30.0,
      o2_in_h2_pct: 0.18,
      o2_sensor_baseline_mv: 12.0,
      o2_sensor_current_mv: 12.3,
      purge_valve_cycle_ok: true,
      sensor_o2_zero_drift_suspected: false,
      water_conductivity_us_cm: 0.11,
    },
  },
  {
    id: 'parada',
    label: 'Parada Preventiva',
    description: 'Falha de ciclo na válvula de purga ou cruzamento elevado de O₂ em H₂.',
    telemetry: {
      ts_local: '2026-12-19T12:48:15-03:00',
      stack_voltage_v: 472.8,
      current_density_a_cm2: 1.92,
      h2_flow_nm3_h: 280.4,
      stack_temp_c: 69.2,
      h2_pressure_bar: 31.4,
      o2_in_h2_pct: 1.64,
      o2_sensor_baseline_mv: 12.0,
      o2_sensor_current_mv: 28.8,
      purge_valve_cycle_ok: false,
      sensor_o2_zero_drift_suspected: true,
      water_conductivity_us_cm: 0.28,
    },
  },
];

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function evaluateAuditVerdict(input: {
  sensor_o2_zero_drift_suspected: boolean;
  purge_valve_cycle_ok: boolean;
  o2_in_h2_pct: number;
  avg_cell_voltage_v: number;
}): {
  status: OperationalVerdict;
  recommended_actions: string[];
  audit_summary: string;
} {
  const actions: string[] = [];
  const o2Critical = input.o2_in_h2_pct >= 1.5;
  const o2Elevated = input.o2_in_h2_pct >= 0.5;
  const voltageHigh = input.avg_cell_voltage_v >= 1.95;

  if (!input.purge_valve_cycle_ok || o2Critical) {
    if (!input.purge_valve_cycle_ok) {
      actions.push('Verificar ciclo e atuação pneumática da válvula de purga (PV-04) imediatamente.');
    }
    if (o2Critical) {
      actions.push(
        `Acionar parada segura e purga inerte com N₂ (O₂ em H₂ em ${input.o2_in_h2_pct.toFixed(2)}% vol >= 1,50%).`,
      );
    }
    if (input.sensor_o2_zero_drift_suspected) {
      actions.push('Recalibrar analisador de O₂ em H₂ com gás de referência antes do religamento.');
    }
    actions.push('Inspecionar estanqueidade diferencial da membrana PEM e vedações do stack de 240 células.');

    return {
      status: 'PARADA_PREVENTIVA',
      recommended_actions: actions,
      audit_summary: !input.purge_valve_cycle_ok
        ? 'Falha detectada no ciclo da válvula de purga. Intertravamento de parada preventiva exigido.'
        : 'Limite crítico de O₂ em H₂ atingido. Intertravamento de parada preventiva exigido.',
    };
  }

  if (input.sensor_o2_zero_drift_suspected || o2Elevated || voltageHigh) {
    if (input.sensor_o2_zero_drift_suspected) {
      actions.push('Recalibrar analisador de O₂ em H₂ (deriva de zero suspeita detectada).');
    }
    actions.push('Confirmar temporização do ciclo da válvula de purga na próxima janela operacional.');
    if (o2Elevated) {
      actions.push(
        `Monitorar tendência de cruzamento de O₂ em H₂ (${input.o2_in_h2_pct.toFixed(2)}% vol) com redundância cruzada.`,
      );
    }
    if (voltageHigh) {
      actions.push(
        `Avaliar sobretensão média por célula (${input.avg_cell_voltage_v.toFixed(3)} V/célula) e condutividade da água DI.`,
      );
    }

    return {
      status: 'ATENCAO_CALIBRACAO',
      recommended_actions: actions,
      audit_summary:
        'Válvula de purga operando regularmente, porém há indício de deriva no analisador de O₂ em H₂. Calibração programada recomendada.',
    };
  }

  actions.push('Manter operação nominal sob supervisão contínua da cadeia criptográfica.');
  actions.push('Registrar próximo ciclo regular da válvula de purga e checagem de zero do analisador.');

  return {
    status: 'NORMAL',
    recommended_actions: actions,
    audit_summary:
      'Todos os parâmetros eletroquímicos, analisador de O₂ em H₂ e válvula de purga operam dentro da faixa segura.',
  };
}

export function buildCanonicalJson(payload: unknown): string {
  return JSON.stringify(payload);
}

export function computeElectrochemicalMetrics(telemetry: TelemetryInput) {
  const avgCellVoltageV = roundTo(telemetry.stack_voltage_v / UNIT_SPEC.cells, 4);
  const stackCurrentA = roundTo(telemetry.current_density_a_cm2 * UNIT_SPEC.cell_area_cm2, 1);
  const stackPowerMw = roundTo((telemetry.stack_voltage_v * stackCurrentA) / 1_000_000, 4);
  // 1 Nm³ H₂ ≈ 0.08988 kg H₂
  const h2OutputKgH = roundTo(telemetry.h2_flow_nm3_h * 0.08988, 3);
  const specificEnergyKwhKg =
    h2OutputKgH > 0 ? roundTo((stackPowerMw * 1000) / h2OutputKgH, 2) : 0;

  // Teórico Faraday para 240 células: (I * N * 3600) / (2 * F) mol/h → * 22.414 L/mol / 1000 Nm³/h
  const theoreticalFlowNm3H =
    ((stackCurrentA * UNIT_SPEC.cells * 3600) / (2 * 96485.3321)) * 0.022414;
  const faradaicEfficiencyPct =
    theoreticalFlowNm3H > 0
      ? roundTo(Math.min(100, (telemetry.h2_flow_nm3_h / theoreticalFlowNm3H) * 100), 2)
      : 0;
  const o2SensorDriftMv = roundTo(
    telemetry.o2_sensor_current_mv - telemetry.o2_sensor_baseline_mv,
    2,
  );

  return {
    avg_cell_voltage_v: avgCellVoltageV,
    stack_current_a: stackCurrentA,
    stack_power_mw: stackPowerMw,
    h2_output_kg_h: h2OutputKgH,
    specific_energy_kwh_kg: specificEnergyKwhKg,
    faradaic_efficiency_pct: faradaicEfficiencyPct,
    o2_sensor_drift_mv: o2SensorDriftMv,
  };
}

export interface BuiltPipeline {
  commits: PipelineCommit[];
  stage01: PipelineCommit<Stage01Payload>;
  stage02: PipelineCommit<Stage02Payload>;
  stage03: PipelineCommit<Stage03SignablePayload>;
  finalRecord: Stage03FinalRecord;
  finalRecordJson: string;
}

export function buildPipeline(telemetry: TelemetryInput, options?: { tamperStage02?: boolean }): BuiltPipeline {
  // Estágio 01 · ingest-parser
  const s1Payload: Stage01Payload = {
    stage: '01 · ingest-parser',
    model: 'deterministic-parser-v1',
    unit_id: UNIT_SPEC.unit_id,
    technology: UNIT_SPEC.technology,
    cells: UNIT_SPEC.cells,
    cell_area_cm2: UNIT_SPEC.cell_area_cm2,
    ts_local: telemetry.ts_local,
    raw_registers: {
      stack_voltage_v: roundTo(telemetry.stack_voltage_v, 2),
      current_density_a_cm2: roundTo(telemetry.current_density_a_cm2, 3),
      h2_flow_nm3_h: roundTo(telemetry.h2_flow_nm3_h, 2),
      stack_temp_c: roundTo(telemetry.stack_temp_c, 2),
      h2_pressure_bar: roundTo(telemetry.h2_pressure_bar, 2),
      o2_in_h2_pct: roundTo(telemetry.o2_in_h2_pct, 3),
      o2_sensor_baseline_mv: roundTo(telemetry.o2_sensor_baseline_mv, 2),
      o2_sensor_current_mv: roundTo(telemetry.o2_sensor_current_mv, 2),
      water_conductivity_us_cm: roundTo(telemetry.water_conductivity_us_cm, 3),
      purge_valve_cycle_ok: telemetry.purge_valve_cycle_ok,
    },
    validation: {
      schema_ok: true,
      units_normalized: true,
      missing_fields: [],
    },
  };
  const s1Json = buildCanonicalJson(s1Payload);
  const s1Hash = chainSha256(GENESIS_PARENT_HASH, s1Json);

  const stage01: PipelineCommit<Stage01Payload> = {
    id: '01-ingest-parser',
    index: 1,
    label: '01 · ingest-parser',
    shortTitle: 'Ingestão e normalização',
    modelTag: 'deterministic-parser-v1',
    author: 'h2lens-ingest',
    ts_local: telemetry.ts_local,
    parent_sha256: GENESIS_PARENT_HASH,
    payload: s1Payload,
    payload_json: s1Json,
    commit_sha256: s1Hash.commitSha256,
    hash_input: s1Hash.hashInput,
    summary: `Leitura normalizada de ${UNIT_SPEC.unit_id} (${UNIT_SPEC.cells} células, ${UNIT_SPEC.cell_area_cm2} cm²/célula).`,
  };

  // Estágio 02 · h2-decoder
  const derived = computeElectrochemicalMetrics(telemetry);
  const s2Payload: Stage02Payload = {
    stage: '02 · h2-decoder',
    model: 'electrochem-decoder-v2',
    unit_id: UNIT_SPEC.unit_id,
    technology: UNIT_SPEC.technology,
    cells: UNIT_SPEC.cells,
    cell_area_cm2: UNIT_SPEC.cell_area_cm2,
    ts_local: telemetry.ts_local,
    derived_metrics: derived,
    flags: {
      sensor_o2_zero_drift_suspected: telemetry.sensor_o2_zero_drift_suspected,
      purge_valve_cycle_ok: telemetry.purge_valve_cycle_ok,
      o2_crossover_elevated: telemetry.o2_in_h2_pct >= 0.5,
      o2_crossover_critical: telemetry.o2_in_h2_pct >= 1.5,
    },
  };
  const s2Json = buildCanonicalJson(s2Payload);
  const s2Hash = chainSha256(stage01.commit_sha256, s2Json);

  // Em simulação de adulteração, alteramos o payload armazenado após o hash ser selado.
  const storedS2Json = options?.tamperStage02
    ? s2Json.replace(
        `"o2_crossover_elevated":${s2Payload.flags.o2_crossover_elevated}`,
        `"o2_crossover_elevated":${!s2Payload.flags.o2_crossover_elevated}`,
      )
    : s2Json;

  const stage02: PipelineCommit<Stage02Payload> = {
    id: '02-h2-decoder',
    index: 2,
    label: '02 · h2-decoder',
    shortTitle: 'Decodificação eletroquímica',
    modelTag: 'electrochem-decoder-v2',
    author: 'h2lens-decoder',
    ts_local: telemetry.ts_local,
    parent_sha256: stage01.commit_sha256,
    payload: s2Payload,
    payload_json: storedS2Json,
    commit_sha256: s2Hash.commitSha256,
    hash_input: `${stage01.commit_sha256}|${storedS2Json}`,
    summary: `V_célula ${derived.avg_cell_voltage_v.toFixed(3)} V · ${derived.h2_output_kg_h.toFixed(2)} kg H₂/h · Eficiência ${derived.faradaic_efficiency_pct.toFixed(1)}%.`,
  };

  // Estágio 03 · transition-auditor (gemini-hydrogen-5.0 · reasoning high)
  const evaluation = evaluateAuditVerdict({
    sensor_o2_zero_drift_suspected: telemetry.sensor_o2_zero_drift_suspected,
    purge_valve_cycle_ok: telemetry.purge_valve_cycle_ok,
    o2_in_h2_pct: telemetry.o2_in_h2_pct,
    avg_cell_voltage_v: derived.avg_cell_voltage_v,
  });

  const s3Payload: Stage03SignablePayload = {
    stage: '03 · transition-auditor',
    model: 'gemini-hydrogen-5.0',
    reasoning_level: 'high',
    unit_id: UNIT_SPEC.unit_id,
    technology: UNIT_SPEC.technology,
    cells: UNIT_SPEC.cells,
    cell_area_cm2: UNIT_SPEC.cell_area_cm2,
    ts_local: telemetry.ts_local,
    status: evaluation.status,
    flags: {
      sensor_o2_zero_drift_suspected: telemetry.sensor_o2_zero_drift_suspected,
      purge_valve_cycle_ok: telemetry.purge_valve_cycle_ok,
    },
    recommended_actions: evaluation.recommended_actions,
    audit_summary: evaluation.audit_summary,
  };

  const s3Json = buildCanonicalJson(s3Payload);
  const s3Hash = chainSha256(stage02.commit_sha256, s3Json);

  const stage03: PipelineCommit<Stage03SignablePayload> = {
    id: '03-transition-auditor',
    index: 3,
    label: '03 · transition-auditor',
    shortTitle: 'Auditoria de transição',
    modelTag: 'gemini-hydrogen-5.0',
    reasoningLevel: 'high',
    author: 'gemini-hydrogen-5.0 (high)',
    ts_local: telemetry.ts_local,
    parent_sha256: stage02.commit_sha256,
    payload: s3Payload,
    payload_json: s3Json,
    commit_sha256: s3Hash.commitSha256,
    hash_input: s3Hash.hashInput,
    summary: evaluation.audit_summary,
    verdict: evaluation.status,
  };

  const finalRecord: Stage03FinalRecord = {
    stage: '03 · transition-auditor',
    model: 'gemini-hydrogen-5.0',
    reasoning_level: 'high',
    unit_id: UNIT_SPEC.unit_id,
    ts_local: telemetry.ts_local,
    parent_sha256: stage02.commit_sha256,
    commit_sha256: s3Hash.commitSha256,
    status: evaluation.status,
    flags: {
      sensor_o2_zero_drift_suspected: telemetry.sensor_o2_zero_drift_suspected,
      purge_valve_cycle_ok: telemetry.purge_valve_cycle_ok,
    },
    recommended_actions: evaluation.recommended_actions,
  };

  return {
    commits: [stage01, stage02, stage03],
    stage01,
    stage02,
    stage03,
    finalRecord,
    finalRecordJson: JSON.stringify(finalRecord, null, 2),
  };
}

export function verifyChain(commits: PipelineCommit[], checkedAt = new Date().toISOString()): ChainVerificationReport {
  let expectedParent = GENESIS_PARENT_HASH;
  let brokenStageId: StageId | null = null;

  const stages = commits.map((commit) => {
    const parentMatch = commit.parent_sha256 === expectedParent;
    const recomputed = chainSha256(commit.parent_sha256, commit.payload_json).commitSha256;
    const hashMatch = recomputed === commit.commit_sha256;

    if ((!parentMatch || !hashMatch) && brokenStageId === null) {
      brokenStageId = commit.id;
    }

    const result = {
      id: commit.id,
      label: commit.label,
      parentMatch,
      hashMatch,
      expectedHash: recomputed,
      storedHash: commit.commit_sha256,
      expectedParent,
      storedParent: commit.parent_sha256,
    };

    expectedParent = commit.commit_sha256;
    return result;
  });

  return {
    valid: brokenStageId === null,
    checkedAt,
    brokenStageId,
    stages,
  };
}

/**
 * Gera o diff estruturado entre o estágio pai e o estágio selecionado,
 * destacando explicitamente o novo `commit_sha256` e `parent_sha256`.
 */
export function buildCommitDiffLines(
  parentCommit: PipelineCommit | null,
  currentCommit: PipelineCommit,
): DiffLine[] {
  const beforeObj = parentCommit
    ? {
        stage: parentCommit.label,
        model: parentCommit.modelTag,
        unit_id: UNIT_SPEC.unit_id,
        ts_local: parentCommit.ts_local,
        parent_sha256: parentCommit.parent_sha256,
        commit_sha256: parentCommit.commit_sha256,
        ...(parentCommit.payload as object),
      }
    : {
        stage: 'GENESIS',
        commit_sha256: GENESIS_PARENT_HASH,
      };

  const afterObj = {
    stage: currentCommit.label,
    model: currentCommit.modelTag,
    ...(currentCommit.reasoningLevel ? { reasoning_level: currentCommit.reasoningLevel } : {}),
    unit_id: UNIT_SPEC.unit_id,
    ts_local: currentCommit.ts_local,
    parent_sha256: currentCommit.parent_sha256,
    commit_sha256: currentCommit.commit_sha256,
    ...(currentCommit.payload as object),
  };

  const oldLines = JSON.stringify(beforeObj, null, 2).split('\n');
  const newLines = JSON.stringify(afterObj, null, 2).split('\n');

  // LCS determinístico para alinhar linhas idênticas e destacar adições/remoções reais
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLn = 1;
  let newLn = 1;

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({
        type: 'context',
        oldLineNumber: oldLn++,
        newLineNumber: newLn++,
        text: newLines[j],
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      const text = oldLines[i];
      lines.push({
        type: 'remove',
        oldLineNumber: oldLn++,
        newLineNumber: null,
        text,
        isParentHash: text.includes('"parent_sha256"'),
      });
      i++;
    } else {
      const text = newLines[j];
      const isCommitHash = text.includes('"commit_sha256"');
      const isParentHash = text.includes('"parent_sha256"');
      lines.push({
        type: isCommitHash ? 'hash' : 'add',
        oldLineNumber: null,
        newLineNumber: newLn++,
        text,
        isCommitHash,
        isParentHash,
      });
      j++;
    }
  }

  while (i < m) {
    lines.push({
      type: 'remove',
      oldLineNumber: oldLn++,
      newLineNumber: null,
      text: oldLines[i],
    });
    i++;
  }

  while (j < n) {
    const text = newLines[j];
    const isCommitHash = text.includes('"commit_sha256"');
    lines.push({
      type: isCommitHash ? 'hash' : 'add',
      oldLineNumber: null,
      newLineNumber: newLn++,
      text,
      isCommitHash,
    });
    j++;
  }

  return lines;
}

/**
 * Gera distribuição determinística das tensões das 240 células PEM para visualização diagnóstica.
 */
export function buildCellVoltageProfile(telemetry: TelemetryInput): Array<{
  cellIndex: number;
  voltageV: number;
  zone: 'normal' | 'warning' | 'critical';
}> {
  const avgV = telemetry.stack_voltage_v / UNIT_SPEC.cells;
  const pressureFactor = (telemetry.h2_pressure_bar - 30) * 0.008;
  const driftBias = telemetry.sensor_o2_zero_drift_suspected ? 0.018 : 0.004;
  const purgeRipple = telemetry.purge_valve_cycle_ok ? 0.012 : 0.055;

  const result: Array<{ cellIndex: number; voltageV: number; zone: 'normal' | 'warning' | 'critical' }> = [];

  for (let i = 1; i <= UNIT_SPEC.cells; i++) {
    const phase = Math.sin(i * 0.21) * 0.6 + Math.cos(i * 0.07) * 0.4;
    const endCellDrop = i <= 10 || i >= 231 ? 0.022 : 0;
    const localSpike = !telemetry.purge_valve_cycle_ok && i >= 168 && i <= 186 ? 0.068 : 0;
    const voltageV = roundTo(
      avgV + phase * purgeRipple + pressureFactor + endCellDrop + driftBias * (i / UNIT_SPEC.cells) + localSpike,
      3,
    );

    const zone = voltageV >= 2.02 ? 'critical' : voltageV >= 1.94 ? 'warning' : 'normal';
    result.push({ cellIndex: i, voltageV, zone });
  }

  return result;
}
