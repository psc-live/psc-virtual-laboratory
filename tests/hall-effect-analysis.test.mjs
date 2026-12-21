import test from "node:test";
import assert from "node:assert/strict";
import { analyseHallEffect, ELEMENTARY_CHARGE_C } from "../assets/js/analysis/hall-effect-analysis.js";
import { hallEffectStateToRecord } from "../assets/js/experiment/hall-effect-adapter.js";

function makeRecord({ B, type = "n", n = 1e22, I = 0.01, t = 0.0005, noise = 0, origin = "simulation", trial }) {
  const RH = (type === "n" ? -1 : 1) / (ELEMENTARY_CHARGE_C * n);
  return hallEffectStateToRecord({
    type, n, I, B, t, RH, VH: RH * I * B / t + noise
  }, { dataOrigin: origin, trial });
}

test("recovers the single-carrier Hall coefficient from a linear B sweep", () => {
  const records = [-0.5, -0.25, 0, 0.25, 0.5].map((B, i) => makeRecord({ B, trial: i + 1 }));
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.ok(Math.abs(result.derived.hallCoefficient_m3_C - (-1 / (ELEMENTARY_CHARGE_C * 1e22))) < 1e-12);
  assert.ok(Math.abs(result.fit.rSquared - 1) < 1e-12);
  assert.equal(result.derived.signConsistentWithConfiguredCarrier, true);
});

test("identifies p-type Hall coefficient sign", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => makeRecord({ B, type: "p", trial: i + 1 }));
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.ok(result.derived.hallCoefficient_m3_C > 0);
  assert.equal(result.derived.signConsistentWithConfiguredCarrier, true);
});

test("reports residual statistics for a non-perfect dataset", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => makeRecord({ B, noise: [1e-5, -2e-5, 2e-5, -1e-5][i], trial: i + 1 }));
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.ok(result.fit.residualStandardError_V > 0);
  assert.ok(result.fit.slopeStandardError_V_per_T > 0);
  assert.ok(result.fit.rSquared < 1);
});

test("does not fit when field does not vary", () => {
  const result = analyseHallEffect([makeRecord({ B: 0.2 }), makeRecord({ B: 0.2 })]);
  assert.equal(result.status, "limited");
  assert.equal(result.fit, null);
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "INSUFFICIENT_FIELD_VARIATION"));
});

test("does not pool observations with changing current", () => {
  const result = analyseHallEffect([makeRecord({ B: 0.1 }), makeRecord({ B: 0.2, I: 0.02 })]);
  assert.equal(result.status, "limited");
  assert.equal(result.fit, null);
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "CURRENT_NOT_CONSTANT"));
});

test("does not silently combine different provenance", () => {
  const result = analyseHallEffect([makeRecord({ B: 0.1 }), makeRecord({ B: 0.2, origin: "manual" })]);
  assert.equal(result.status, "analysed");
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "PROVENANCE_MIXED"));
  assert.deepEqual(result.provenance.sort(), ["manual", "simulation"]);
});

test("rejects records with wrong units or missing measurements", () => {
  const wrongUnit = makeRecord({ B: 0.1 });
  wrongUnit.measurements[0].unit = "mV";
  assert.throws(() => analyseHallEffect([wrongUnit]), /expressed in V/);
  const missing = makeRecord({ B: 0.2 });
  missing.measurements = missing.measurements.filter(item => item.variable !== "hallVoltage");
  assert.throws(() => analyseHallEffect([missing]), /no Hall-voltage measurement/);
});

test("one observation is explicitly limited and cannot support a trend", () => {
  const result = analyseHallEffect([makeRecord({ B: 0.1 })]);
  assert.equal(result.status, "limited");
  assert.equal(result.fit, null);
});

test("rejects missing provenance and model-version metadata", () => {
  const noOrigin = makeRecord({ B: 0.1 });
  delete noOrigin.dataOrigin;
  assert.throws(() => analyseHallEffect([noOrigin]), /provenance/);
  const noVersion = makeRecord({ B: 0.2 });
  noVersion.modelVersion = null;
  assert.throws(() => analyseHallEffect([noVersion]), /model version/);
});

test("does not pool observations with changing carrier concentration", () => {
  const result = analyseHallEffect([
    makeRecord({ B: 0.1, n: 1e22 }),
    makeRecord({ B: 0.2, n: 2e22 })
  ]);
  assert.equal(result.status, "limited");
  assert.equal(result.fit, null);
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "CARRIER_CONCENTRATION_NOT_CONSTANT" && flag.severity === "error"));
});

test("propagates fit-derived standard uncertainty without claiming a full uncertainty budget", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) =>
    makeRecord({ B, noise: [1e-5, -2e-5, 2e-5, -1e-5][i], trial: i + 1 })
  );
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.equal(result.derived.fitUncertainty.available, true);
  assert.ok(result.derived.fitUncertainty.hallCoefficientStandardUncertainty_m3_C > 0);
  assert.ok(result.derived.fitUncertainty.carrierConcentrationStandardUncertainty_m3 > 0);
  assert.equal(result.fit.diagnostics.available, true);
});

test("does not report fit-derived uncertainty for a two-point fit", () => {
  const result = analyseHallEffect([makeRecord({ B: -0.2 }), makeRecord({ B: 0.2 })]);
  assert.equal(result.status, "analysed");
  assert.equal(result.derived.fitUncertainty.available, false);
});

test("classifies standard and expanded Hall-voltage uncertainties without switching to weighted regression", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => makeRecord({ B, trial: i + 1 }));
  records[0].measurements[0].uncertainty = 0.00002;
  records[0].measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal", source: "calibrated voltmeter" };
  records[1].measurements[0].uncertainty = 0.00004;
  records[1].measurements[0].uncertaintyMetadata = { kind: "expanded", coverageFactor: 2, confidenceLevel: 0.95 };
  records[2].measurements[0].uncertainty = 0.00003;
  records[2].measurements[0].uncertaintyMetadata = { kind: "resolution", distribution: "rectangular" };
  records[3].measurements[0].uncertainty = 0.00001;
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.equal(result.analysisVersion, "hall-effect-analysis-1.3.0");
  assert.equal(result.points[0].uncertaintyAssessment.standardUncertainty, 0.00002);
  assert.equal(result.points[1].uncertaintyAssessment.standardUncertainty, 0.00002);
  assert.equal(result.points[2].uncertaintyAssessment.standardUncertainty, null);
  assert.equal(result.points[3].uncertaintyAssessment.status, "unclassified");
  assert.equal(result.derived.uncertaintyAssessment.weightedRegressionEnabled, false);
  assert.equal(result.fit.method, "ordinary-least-squares");
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "UNCERTAINTY_METADATA_UNCLASSIFIED"));
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "UNCERTAINTY_NOT_STANDARDISABLE"));
});

test("rejects invalid imported uncertainty metadata before analysis", () => {
  const record = makeRecord({ B: 0.2 });
  record.measurements[0].uncertainty = 0.01;
  record.measurements[0].uncertaintyMetadata = { kind: "expanded" };
  assert.throws(() => analyseHallEffect([record]), /coverageFactor/);
});

test("uses inverse-variance weighted regression only for complete positive normal standard uncertainties", () => {
  const fields = [-0.5, -0.25, 0, 0.25, 0.5];
  const noise = [0.00003, -0.00001, 0.00002, -0.00002, 0.00001];
  const records = fields.map((B, i) => {
    const record = makeRecord({ B, noise: noise[i], trial: i + 1 });
    record.measurements[0].uncertainty = [0.0001, 0.0002, 0.00015, 0.00012, 0.00018][i];
    record.measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal", source: "calibrated instrument" };
    return record;
  });
  const result = analyseHallEffect(records);
  assert.equal(result.status, "analysed");
  assert.equal(result.fit.method, "weighted-least-squares-inverse-variance");
  assert.equal(result.derived.uncertaintyAssessment.weightedRegressionEnabled, true);
  assert.ok(result.fit.slopeStandardError_V_per_T > 0);
  assert.equal(result.fit.slopeConfidenceInterval95_V_per_T.length, 2);
  assert.ok(result.fit.slopeConfidenceInterval95_V_per_T[0] < result.fit.slope_V_per_T);
  assert.ok(result.fit.slopeConfidenceInterval95_V_per_T[1] > result.fit.slope_V_per_T);
  assert.equal(result.derived.hallCoefficientConfidenceInterval95_m3_C.length, 2);
  assert.equal(result.derived.carrierConcentrationIntervalUnbounded, false);
  assert.equal(result.fit.confidenceIntervalMethod, "normal-theory-known-standard-uncertainties");
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "WEIGHTED_REGRESSION_USED"));
});

test("falls back to unweighted OLS when even one uncertainty is missing or not normal", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => makeRecord({ B, trial: i + 1 }));
  for (const record of records) {
    record.measurements[0].uncertainty = 0.0001;
    record.measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal" };
  }
  delete records[2].measurements[0].uncertainty;
  delete records[2].measurements[0].uncertaintyMetadata;
  const result = analyseHallEffect(records);
  assert.equal(result.fit.method, "ordinary-least-squares");
  assert.equal(result.derived.uncertaintyAssessment.weightedRegressionEnabled, false);
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "INCOMPLETE_STANDARD_UNCERTAINTY_COVERAGE"));
});

test("does not use zero uncertainty as an infinite regression weight", () => {
  const records = [-0.4, -0.2, 0.2, 0.4].map((B, i) => makeRecord({ B, trial: i + 1 }));
  records.forEach(record => {
    record.measurements[0].uncertainty = 0;
    record.measurements[0].uncertaintyMetadata = { kind: "standard", distribution: "normal" };
  });
  const result = analyseHallEffect(records);
  assert.equal(result.fit.method, "ordinary-least-squares");
  assert.ok(result.dataQualityFlags.some(flag => flag.code === "WEIGHTED_REGRESSION_ASSUMPTIONS_NOT_MET"));
});
