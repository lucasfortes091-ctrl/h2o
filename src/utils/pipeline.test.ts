import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256Hex, chainSha256 } from './sha256';
import {
  GENESIS_PARENT_HASH,
  SCENARIO_PRESETS,
  UNIT_SPEC,
  buildCommitDiffLines,
  buildPipeline,
  evaluateAuditVerdict,
  verifyChain,
} from './pipeline';
import { generatePascalVerifier } from './pascalGenerator';

test('sha256Hex matches Node crypto createHash on ASCII and UTF-8 strings', () => {
  const samples = [
    '',
    'PEM-PLANTA-NE-04',
    'abc',
    'Recalibrar analisador de O₂ em H₂ — válvula de purga OK',
    'a'.repeat(120),
  ];

  for (const sample of samples) {
    const expected = createHash('sha256').update(sample, 'utf8').digest('hex');
    assert.equal(sha256Hex(sample), expected);
  }
});

test('pipeline chains SHA-256(parent_sha256 + "|" + payload_json) across stages 01 -> 02 -> 03', () => {
  const preset = SCENARIO_PRESETS.find((p) => p.id === 'calibracao')!;
  const built = buildPipeline(preset.telemetry);

  assert.equal(built.stage01.parent_sha256, GENESIS_PARENT_HASH);
  assert.equal(built.stage02.parent_sha256, built.stage01.commit_sha256);
  assert.equal(built.stage03.parent_sha256, built.stage02.commit_sha256);

  // Cross-check Stage 03 against Node crypto
  const nodeStage03Hash = createHash('sha256')
    .update(`${built.stage02.commit_sha256}|${built.stage03.payload_json}`, 'utf8')
    .digest('hex');

  assert.equal(built.stage03.commit_sha256, nodeStage03Hash);
  assert.equal(built.stage03.modelTag, 'gemini-hydrogen-5.0');
  assert.equal(built.stage03.reasoningLevel, 'high');
  assert.equal(built.stage03.payload.unit_id, UNIT_SPEC.unit_id);
  assert.equal(built.stage03.payload.cells, 240);
  assert.equal(built.stage03.payload.cell_area_cm2, 1500);
});

test('final Stage 03 record contains every standardized field', () => {
  const preset = SCENARIO_PRESETS.find((p) => p.id === 'calibracao')!;
  const { finalRecord } = buildPipeline(preset.telemetry);

  const requiredKeys = [
    'stage',
    'model',
    'unit_id',
    'ts_local',
    'parent_sha256',
    'commit_sha256',
    'status',
    'flags',
    'recommended_actions',
  ];

  for (const key of requiredKeys) {
    assert.ok(key in finalRecord, `missing required key: ${key}`);
  }
  assert.equal(finalRecord.stage, '03 · transition-auditor');
  assert.equal(finalRecord.model, 'gemini-hydrogen-5.0');
  assert.equal(finalRecord.unit_id, 'PEM-PLANTA-NE-04');
  assert.equal(finalRecord.status, 'ATENCAO_CALIBRACAO');
  assert.equal(finalRecord.flags.sensor_o2_zero_drift_suspected, true);
  assert.equal(finalRecord.flags.purge_valve_cycle_ok, true);
  assert.ok(finalRecord.recommended_actions.length >= 2);
});

test('audit verdict engine emits NORMAL, ATENCAO_CALIBRACAO, and PARADA_PREVENTIVA', () => {
  assert.equal(
    evaluateAuditVerdict({
      sensor_o2_zero_drift_suspected: false,
      purge_valve_cycle_ok: true,
      o2_in_h2_pct: 0.18,
      avg_cell_voltage_v: 1.84,
    }).status,
    'NORMAL',
  );

  assert.equal(
    evaluateAuditVerdict({
      sensor_o2_zero_drift_suspected: true,
      purge_valve_cycle_ok: true,
      o2_in_h2_pct: 0.62,
      avg_cell_voltage_v: 1.87,
    }).status,
    'ATENCAO_CALIBRACAO',
  );

  assert.equal(
    evaluateAuditVerdict({
      sensor_o2_zero_drift_suspected: false,
      purge_valve_cycle_ok: false,
      o2_in_h2_pct: 0.4,
      avg_cell_voltage_v: 1.85,
    }).status,
    'PARADA_PREVENTIVA',
  );

  assert.equal(
    evaluateAuditVerdict({
      sensor_o2_zero_drift_suspected: false,
      purge_valve_cycle_ok: true,
      o2_in_h2_pct: 1.55,
      avg_cell_voltage_v: 1.85,
    }).status,
    'PARADA_PREVENTIVA',
  );
});

test('verifyChain succeeds on intact chain and catches Stage 02 tamper', () => {
  const preset = SCENARIO_PRESETS[0];
  const validBuilt = buildPipeline(preset.telemetry);
  const validReport = verifyChain(validBuilt.commits);
  assert.equal(validReport.valid, true);
  assert.equal(validReport.brokenStageId, null);

  const tamperedBuilt = buildPipeline(preset.telemetry, { tamperStage02: true });
  const tamperedReport = verifyChain(tamperedBuilt.commits);
  assert.equal(tamperedReport.valid, false);
  assert.equal(tamperedReport.brokenStageId, '02-h2-decoder');
});

test('diff highlights the new commit_sha256 line and Pascal generator reproduces chaining syntax', () => {
  const preset = SCENARIO_PRESETS[0];
  const built = buildPipeline(preset.telemetry);

  const diffLines = buildCommitDiffLines(built.stage02, built.stage03);
  const commitHashLine = diffLines.find((line) => line.isCommitHash);
  assert.ok(commitHashLine, 'diff must highlight commit_sha256');
  assert.equal(commitHashLine!.type, 'hash');
  assert.ok(commitHashLine!.text.includes(built.stage03.commit_sha256));

  const fpcCode = generatePascalVerifier(built.stage03, 'fpc');
  assert.ok(fpcCode.includes("ParentHash + '|' + PayloadHydrogen5"));
  assert.ok(fpcCode.includes(built.stage03.parent_sha256));
  assert.ok(fpcCode.includes(built.stage03.commit_sha256));

  const delphiCode = generatePascalVerifier(built.stage03, 'delphi');
  assert.ok(delphiCode.includes('THashSHA2.GetHashString'));
  assert.ok(delphiCode.includes("ParentHash + '|' + PayloadHydrogen5"));

  // Check chainSha256 helper format explicitly
  const { hashInput } = chainSha256('abc', '{"k":1}');
  assert.equal(hashInput, 'abc|{"k":1}');
});
