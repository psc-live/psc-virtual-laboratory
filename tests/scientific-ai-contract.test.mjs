import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { hallEffectStateToRecord } from "../assets/js/experiment/hall-effect-adapter.js";

const inputSchema = JSON.parse(await readFile(new URL("../scientific-ai/contracts/hall-effect-input.schema.json", import.meta.url), "utf8"));
const outputSchema = JSON.parse(await readFile(new URL("../scientific-ai/contracts/hall-effect-output.schema.json", import.meta.url), "utf8"));

function validatePilotInput(record) {
  const p = record.parameters;
  const required = ["carrierType", "carrierConcentration_m3", "current_A", "magneticField_T", "thickness_m"];
  return record.platform === "PSC-VL" &&
    record.experimentId === "hall-effect" &&
    ["simulation", "manual", "imported"].includes(record.dataOrigin) &&
    required.every(key => Object.hasOwn(p, key)) &&
    ["n", "p"].includes(p.carrierType) &&
    Number.isFinite(p.carrierConcentration_m3) && p.carrierConcentration_m3 > 0 &&
    Number.isFinite(p.current_A) && p.current_A >= 0 &&
    Number.isFinite(p.magneticField_T) &&
    Number.isFinite(p.thickness_m) && p.thickness_m > 0 &&
    Array.isArray(record.measurements) && record.measurements.length > 0 &&
    record.measurements.every(m => Number.isFinite(m.value) && typeof m.unit === "string" && m.unit.length > 0);
}

test("input contract identifies Hall Effect and strict provenance categories", () => {
  assert.equal(inputSchema.properties.experimentId.const, "hall-effect");
  assert.deepEqual(inputSchema.properties.dataOrigin.enum, ["simulation", "manual", "imported"]);
  assert.equal(inputSchema.additionalProperties, false);
});

test("output contract requires provenance, limitations and unsupported-inference reporting", () => {
  for (const key of ["inputReference", "modelLimitations", "unsupportedInferences", "provenanceStatement"]) {
    assert.ok(outputSchema.required.includes(key), `Missing required output field: ${key}`);
  }
  assert.deepEqual(outputSchema.properties.status.enum, ["interpretable", "limited", "refused"]);
});

test("valid Hall Effect adapter record satisfies the pilot input guard", () => {
  const record = hallEffectStateToRecord({
    type: "n", n: 1e22, I: 0.01, B: 0.5, t: 0.001,
    RH: -6.241509074e-4, VH: -0.003120754537
  }, { trial: 1, timestamp: "2026-12-21T09:00:00.000Z" });
  assert.equal(validatePilotInput(record), true);
});

test("invalid physical parameters are rejected before AI interpretation", () => {
  assert.throws(() => hallEffectStateToRecord({
    type: "n", n: 0, I: 0.01, B: 0.5, t: 0.001, RH: -1, VH: -1
  }), /positive/);
});

test("simulated provenance is retained and never silently relabelled as manual", () => {
  const record = hallEffectStateToRecord({
    type: "p", n: 1e22, I: 0.01, B: 0.5, t: 0.001,
    RH: 6.241509074e-4, VH: 0.003120754537
  });
  assert.equal(record.dataOrigin, "simulation");
  assert.equal(validatePilotInput(record), true);
});
