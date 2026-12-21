import test from "node:test";
import assert from "node:assert/strict";
import { analyseHallEffect, ELEMENTARY_CHARGE_C } from "../assets/js/analysis/hall-effect-analysis.js";
import { hallEffectStateToRecord } from "../assets/js/experiment/hall-effect-adapter.js";
import { buildHallEffectReport, hallEffectReportToMarkdown } from "../assets/js/report/hall-effect-report.js";

function record(B, trial, overrides = {}) {
  const type = overrides.type ?? "n";
  const n = overrides.n ?? 1e22;
  const I = overrides.I ?? 0.01;
  const t = overrides.t ?? 0.0005;
  const RH = (type === "n" ? -1 : 1) / (ELEMENTARY_CHARGE_C * n);
  return hallEffectStateToRecord({ type, n, I, B, t, RH, VH: RH * I * B / t }, {
    trial, dataOrigin: overrides.origin ?? "simulation"
  });
}

test("builds a report from engine output without changing records or analysis", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => record(B, i + 1));
  const analysis = analyseHallEffect(records);
  const beforeRecords = structuredClone(records);
  const beforeAnalysis = structuredClone(analysis);
  const report = buildHallEffectReport(records, analysis, { generatedAt: "2026-12-21T10:00:00.000Z" });
  assert.equal(report.status, "analysed");
  assert.equal(report.observations.length, 4);
  assert.equal(report.regression.method, "ordinary-least-squares");
  assert.ok(report.derived.hallCoefficient_m3_C < 0);
  assert.match(report.conclusion, /not independent experimental validation/);
  assert.deepEqual(records, beforeRecords);
  assert.deepEqual(analysis, beforeAnalysis);
});

test("limited analysis produces no regression, derived values or scientific conclusion", () => {
  const records = [record(0.2, 1)];
  const analysis = analyseHallEffect(records);
  const report = buildHallEffectReport(records, analysis, { generatedAt: "2026-12-21T10:00:00.000Z" });
  assert.equal(report.status, "limited");
  assert.equal(report.regression, null);
  assert.equal(report.derived, null);
  assert.equal(report.conclusion, null);
  const markdown = hallEffectReportToMarkdown(report);
  assert.match(markdown, /No scientific conclusion is issued/);
  assert.doesNotMatch(markdown, /Fitted Hall coefficient:/);
});

test("report preserves mixed provenance as a visible data-quality warning", () => {
  const records = [record(-0.2, 1), record(0.2, 2, { origin: "manual" })];
  const report = buildHallEffectReport(records, analyseHallEffect(records), { generatedAt: "2026-12-21T10:00:00.000Z" });
  assert.deepEqual(report.provenance.categories.sort(), ["manual", "simulation"]);
  assert.ok(report.dataQualityFlags.some(flag => flag.code === "PROVENANCE_MIXED"));
});

test("markdown includes observations, regression, assumptions and caveats", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => record(B, i + 1));
  const markdown = hallEffectReportToMarkdown(buildHallEffectReport(records, analyseHallEffect(records), {
    generatedAt: "2026-12-21T10:00:00.000Z"
  }));
  assert.match(markdown, /Observation table/);
  assert.match(markdown, /R²/);
  assert.match(markdown, /single dominant carrier/);
  assert.match(markdown, /ordinary unweighted least squares/);
  assert.match(markdown, /Simulated observations are model-generated/);
});

test("rejects mismatched record count and invalid generation timestamp", () => {
  const records = [record(-0.2, 1), record(0.2, 2)];
  const analysis = analyseHallEffect(records);
  assert.throws(() => buildHallEffectReport(records.slice(0, 1), analysis), /count does not match/);
  assert.throws(() => buildHallEffectReport(records, analysis, { generatedAt: "not-a-date" }), /valid date-time/);
});


test("rejects an analysis result that belongs to a different source dataset", () => {
  const records = [record(-0.2, 1), record(0.2, 2)];
  const analysis = analyseHallEffect(records);
  const changedRecords = [record(-0.3, 1), record(0.3, 2)];
  assert.throws(() => buildHallEffectReport(changedRecords, analysis), /does not match its source record/);
});

test("report observation table preserves all model-defining parameters", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => record(B, i + 1));
  const report = buildHallEffectReport(records, analyseHallEffect(records), { generatedAt: "2026-12-21T10:00:00.000Z" });
  assert.equal(report.observations[0].carrierType, "n");
  assert.equal(report.observations[0].current_A, 0.01);
  assert.equal(report.observations[0].thickness_m, 0.0005);
  assert.equal(report.observations[0].carrierConcentration_m3, 1e22);
  const markdown = hallEffectReportToMarkdown(report);
  assert.match(markdown, /Concentration \(m⁻³\)/);
  assert.match(markdown, /Thickness \(m\)/);
});

test("rejects source records changed after analysis, including model parameters", () => {
  const records = [record(-0.2, 1), record(0.2, 2)];
  const analysis = analyseHallEffect(records);
  const changed = structuredClone(records);
  changed[0].parameters.current_A *= 2;
  assert.throws(() => buildHallEffectReport(changed, analysis), /does not match its source record/);
});

test("rejects inconsistent analysis status and result payload", () => {
  const records = [-0.2, 0.2].map((B, i) => record(B, i + 1));
  const analysis = analyseHallEffect(records);
  assert.throws(() => buildHallEffectReport(records, { ...analysis, status: "analysed", fit: null, derived: null }), /must include regression and derived quantities/);
  const valid = analyseHallEffect(records);
  assert.throws(() => buildHallEffectReport(records, { ...valid, status: "limited" }), /must not include fitted or derived quantities/);
});

test("report preserves uncertainty metadata and rejects stale metadata", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => record(B, i + 1));
  records[0].measurements[0].uncertainty = 0.00002;
  records[0].measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal", source: "calibrated voltmeter" };
  const analysis = analyseHallEffect(records);
  const report = buildHallEffectReport(records, analysis, { generatedAt: "2026-12-21T00:00:00.000Z" });
  assert.equal(report.observations[0].uncertaintyMetadata.kind, "standard");
  assert.equal(report.observations[0].uncertaintyAssessment.status, "standardisable");
  records[0].measurements[0].uncertaintyMetadata = { kind: "expanded", coverageFactor: 2 };
  assert.throws(() => buildHallEffectReport(records, analysis), /does not match its source record/);
});

test("report exposes weighted regression confidence intervals and assumptions", () => {
  const records = [-0.5, -0.25, 0, 0.25, 0.5].map((B, i) => {
    const item = record(B, i + 1);
    item.measurements[0].uncertainty = 0.0001 + i * 0.00001;
    item.measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal", source: "calibrated voltmeter" };
    return item;
  });
  const analysis = analyseHallEffect(records);
  const report = buildHallEffectReport(records, analysis, { generatedAt: "2026-12-21T00:00:00.000Z" });
  assert.equal(report.regression.method, "weighted-least-squares-inverse-variance");
  assert.equal(report.regression.slopeConfidenceInterval95_V_per_T.length, 2);
  assert.equal(report.derived.hallCoefficientConfidenceInterval95_m3_C.length, 2);
  const markdown = hallEffectReportToMarkdown(report);
  assert.match(markdown, /Slope 95% confidence interval/);
  assert.match(markdown, /Reduced chi-squared/);
  assert.match(markdown, /normal-theory/);
});
