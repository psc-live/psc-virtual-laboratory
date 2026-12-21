import test from "node:test";
import assert from "node:assert/strict";
import {
  extractHallEffectObservations,
  filterHallEffectObservations,
  sortHallEffectObservations,
  summariseHallEffectDataset
} from "../assets/js/research/data-studio.js";

const makeRecord = (B, VH, trial, origin = "simulation", uncertainty) => ({
  platform: "PSC-VL",
  experimentId: "hall-effect",
  dataOrigin: origin,
  timestamp: `2026-12-21T10:0${trial}:00.000Z`,
  parameters: { magneticField_T: B, carrierType: "n", current_A: 0.01, thickness_m: 0.001 },
  measurements: [{ variable: "hallVoltage", value: VH, unit: "V", trial, ...(uncertainty === undefined ? {} : { uncertainty }) }]
});

test("extracts observations while preserving provenance and supplied uncertainty", () => {
  const rows = extractHallEffectObservations([
    makeRecord(-0.2, 0.001, 1, "simulation", 0.0001),
    makeRecord(0.2, -0.001, 2, "manual")
  ]);
  assert.equal(rows[0].uncertainty_V, 0.0001);
  assert.equal(rows[1].uncertainty_V, null);
  assert.deepEqual(rows.map(row => row.dataOrigin), ["simulation", "manual"]);
});

test("filters by search text and provenance without changing source rows", () => {
  const rows = extractHallEffectObservations([
    makeRecord(-0.2, 0.001, 1, "simulation"),
    makeRecord(0.2, -0.001, 2, "manual")
  ]);
  assert.equal(filterHallEffectObservations(rows, { origin: "manual" }).length, 1);
  assert.equal(filterHallEffectObservations(rows, { query: "-0.2" }).length, 1);
  assert.equal(rows.length, 2);
});

test("sorts numerically and does not mutate input array", () => {
  const rows = extractHallEffectObservations([
    makeRecord(0.2, 0.001, 2),
    makeRecord(-0.2, -0.001, 1)
  ]);
  const sorted = sortHallEffectObservations(rows, "magneticField_T", "asc");
  assert.deepEqual(sorted.map(row => row.magneticField_T), [-0.2, 0.2]);
  assert.equal(rows[0].magneticField_T, 0.2);
});

test("summarises uncertainty coverage and data ranges", () => {
  const rows = extractHallEffectObservations([
    makeRecord(-0.2, 0.001, 1, "simulation", 0.0001),
    makeRecord(0.2, -0.001, 2, "manual")
  ]);
  const summary = summariseHallEffectDataset(rows);
  assert.equal(summary.observationCount, 2);
  assert.equal(summary.uncertaintyCount, 1);
  assert.equal(summary.missingUncertaintyCount, 1);
  assert.deepEqual(summary.fieldRange_T, [-0.2, 0.2]);
  assert.deepEqual(summary.provenance, ["simulation", "manual"]);
});

test("rejects malformed observations and unsupported sort keys", () => {
  assert.throws(() => extractHallEffectObservations([makeRecord(0, 1, 1, "simulation", -1)]), /invalid measurement uncertainty/);
  assert.throws(() => sortHallEffectObservations([], "not-a-column"), /Unsupported observation sort key/);
});
