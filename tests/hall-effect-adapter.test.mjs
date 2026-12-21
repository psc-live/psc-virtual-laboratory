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
