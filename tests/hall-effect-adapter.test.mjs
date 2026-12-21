import test from "node:test";
import assert from "node:assert/strict";
import { hallEffectStateToRecord, HALL_EFFECT_MODEL_VERSION } from "../assets/js/experiment/hall-effect-adapter.js";

test("Hall Effect adapter preserves existing model state and provenance", () => {
  const state = {
    type: "n",
    n: 1e22,
    I: 0.01,
    B: 0.5,
    t: 0.0005,
    RH: -1 / (1e22 * 1.602176634e-19),
    VH: (-1 / (1e22 * 1.602176634e-19)) * 0.01 * 0.5 / 0.0005
  };
  const record = hallEffectStateToRecord(state, { trial: 1, timestamp: "2026-12-21T00:00:00.000Z" });
  assert.equal(record.experimentId, "hall-effect");
  assert.equal(record.modelVersion, HALL_EFFECT_MODEL_VERSION);
  assert.equal(record.dataOrigin, "simulation");
  assert.equal(record.measurements[0].value, state.VH);
  assert.equal(record.measurements[1].value, state.RH);
  assert.equal(record.measurements[0].trial, 1);
  assert.equal(record.analysis.inferredCarrierType, "electron-dominant");
});

test("Hall Effect adapter rejects invalid state", () => {
  assert.throws(() => hallEffectStateToRecord(null), /state is required/);
  assert.throws(() => hallEffectStateToRecord({
    type: "x", n: 1, I: 1, B: 1, t: 1, RH: 1, VH: 1
  }), /Carrier type/);
  assert.throws(() => hallEffectStateToRecord({
    type: "n", n: 0, I: 1, B: 1, t: 1, RH: 1, VH: 1
  }), /positive/);
});

test("Hall Effect adapter preserves carrier and field sign reversals", () => {
  const base = { type: "n", n: 1e22, I: 0.01, B: 0.5, t: 0.0005 };
  const e = 1.602176634e-19;
  const nRH = -1 / (base.n * e);
  const nVH = nRH * base.I * base.B / base.t;
  const nRecord = hallEffectStateToRecord({ ...base, RH: nRH, VH: nVH });
  const reversedField = hallEffectStateToRecord({ ...base, B: -base.B, RH: nRH, VH: -nVH });
  const pRH = 1 / (base.n * e);
  const pRecord = hallEffectStateToRecord({ ...base, type: "p", RH: pRH, VH: -nVH });
  assert.equal(nRecord.analysis.inferredCarrierType, "electron-dominant");
  assert.equal(reversedField.measurements[0].value, -nVH);
  assert.equal(pRecord.analysis.inferredCarrierType, "hole-dominant");
  assert.equal(pRecord.measurements[0].value, -nVH);
});

test("Hall Effect adapter rejects invalid trial numbers", () => {
  const state = { type: "n", n: 1e22, I: 0.01, B: 0.5, t: 0.0005, RH: -1, VH: -1 };
  assert.throws(() => hallEffectStateToRecord(state, { trial: 0 }), /positive integer/);
  assert.throws(() => hallEffectStateToRecord(state, { trial: 1.5 }), /positive integer/);
});

test("Hall Effect adapter stores explicitly classified voltage uncertainty", () => {
  const state = { type: "n", n: 1e22, I: 0.01, B: 0.5, t: 0.0005, RH: -1, VH: -1 };
  const record = hallEffectStateToRecord(state, {
    voltageUncertainty: 0.002,
    voltageUncertaintyMetadata: { kind: "expanded", coverageFactor: 2, confidenceLevel: 0.95, source: "voltmeter calibration" }
  });
  assert.equal(record.measurements[0].uncertainty, 0.002);
  assert.equal(record.measurements[0].uncertaintyMetadata.kind, "expanded");
  assert.equal(record.measurements[0].uncertaintyMetadata.coverageFactor, 2);
});
