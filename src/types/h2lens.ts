export type StageId = '01-ingest-parser' | '02-h2-decoder' | '03-transition-auditor';

export type OperationalVerdict = 'NORMAL' | 'ATENCAO_CALIBRACAO' | 'PARADA_PREVENTIVA';

export type ScenarioPresetId = 'calibracao' | 'normal' | 'parada';

export type ActiveTab = 'pipeline' | 'diff' | 'pascal' | 'telemetria';

export type DiffMode = 'unified' | 'split';

export type PascalDialect = 'fpc' | 'delphi';

export interface PemUnitSpec {
  unit_id: string;
  technology: 'proton_exchange_membrane';
  cells: number;
  cell_area_cm2: number;
  active_area_m2: number;
  nominal_pressure_bar: number;
  rated_power_mw: number;
  location: string;
}

export interface TelemetryInput {
  ts_local: string;
  stack_voltage_v: number;
  current_density_a_cm2: number;
  h2_flow_nm3_h: number;
  stack_temp_c: number;
  h2_pressure_bar: number;
  o2_in_h2_pct: number;
  o2_sensor_baseline_mv: number;
  o2_sensor_current_mv: number;
  purge_valve_cycle_ok: boolean;
  sensor_o2_zero_drift_suspected: boolean;
  water_conductivity_us_cm: number;
}

export interface AuditFlags {
  sensor_o2_zero_drift_suspected: boolean;
  purge_valve_cycle_ok: boolean;
  o2_crossover_elevated?: boolean;
  o2_crossover_critical?: boolean;
  cell_voltage_high?: boolean;
  stack_temp_high?: boolean;
}

export interface Stage01Payload {
  stage: '01 · ingest-parser';
  model: 'deterministic-parser-v1';
  unit_id: string;
  technology: 'proton_exchange_membrane';
  cells: number;
  cell_area_cm2: number;
  ts_local: string;
  raw_registers: {
    stack_voltage_v: number;
    current_density_a_cm2: number;
    h2_flow_nm3_h: number;
    stack_temp_c: number;
    h2_pressure_bar: number;
    o2_in_h2_pct: number;
    o2_sensor_baseline_mv: number;
    o2_sensor_current_mv: number;
    water_conductivity_us_cm: number;
    purge_valve_cycle_ok: boolean;
  };
  validation: {
    schema_ok: boolean;
    units_normalized: boolean;
    missing_fields: string[];
  };
}

export interface Stage02Payload {
  stage: '02 · h2-decoder';
  model: 'electrochem-decoder-v2';
  unit_id: string;
  technology: 'proton_exchange_membrane';
  cells: number;
  cell_area_cm2: number;
  ts_local: string;
  derived_metrics: {
    avg_cell_voltage_v: number;
    stack_current_a: number;
    stack_power_mw: number;
    h2_output_kg_h: number;
    specific_energy_kwh_kg: number;
    faradaic_efficiency_pct: number;
    o2_sensor_drift_mv: number;
  };
  flags: {
    sensor_o2_zero_drift_suspected: boolean;
    purge_valve_cycle_ok: boolean;
    o2_crossover_elevated: boolean;
    o2_crossover_critical: boolean;
  };
}

/**
 * Payload JSON final padronizado do Estágio 03 · transition-auditor.
 * Os campos assinados em `payload_json` alimentam `SHA-256(parent_sha256 + "|" + payload_json)`.
 */
export interface Stage03SignablePayload {
  stage: '03 · transition-auditor';
  model: 'gemini-hydrogen-5.0';
  reasoning_level: 'high';
  unit_id: string;
  technology: 'proton_exchange_membrane';
  cells: number;
  cell_area_cm2: number;
  ts_local: string;
  status: OperationalVerdict;
  flags: {
    sensor_o2_zero_drift_suspected: boolean;
    purge_valve_cycle_ok: boolean;
  };
  recommended_actions: string[];
  audit_summary: string;
}

export interface Stage03FinalRecord {
  stage: '03 · transition-auditor';
  model: 'gemini-hydrogen-5.0';
  reasoning_level: 'high';
  unit_id: string;
  ts_local: string;
  parent_sha256: string;
  commit_sha256: string;
  status: OperationalVerdict;
  flags: {
    sensor_o2_zero_drift_suspected: boolean;
    purge_valve_cycle_ok: boolean;
  };
  recommended_actions: string[];
}

export interface PipelineCommit<TPayload = unknown> {
  id: StageId;
  index: number;
  label: string;
  shortTitle: string;
  modelTag: string;
  reasoningLevel?: 'high' | 'standard';
  author: string;
  ts_local: string;
  parent_sha256: string;
  payload: TPayload;
  payload_json: string;
  commit_sha256: string;
  hash_input: string;
  summary: string;
  verdict?: OperationalVerdict;
}

export interface ChainVerificationStageResult {
  id: StageId;
  label: string;
  parentMatch: boolean;
  hashMatch: boolean;
  expectedHash: string;
  storedHash: string;
  expectedParent: string;
  storedParent: string;
}

export interface ChainVerificationReport {
  valid: boolean;
  checkedAt: string;
  brokenStageId: StageId | null;
  stages: ChainVerificationStageResult[];
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove' | 'hash';
  oldLineNumber: number | null;
  newLineNumber: number | null;
  text: string;
  isCommitHash?: boolean;
  isParentHash?: boolean;
}

export interface ScenarioPreset {
  id: ScenarioPresetId;
  label: string;
  description: string;
  telemetry: TelemetryInput;
}
