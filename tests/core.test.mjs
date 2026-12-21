import test from "node:test";
import assert from "node:assert/strict";
import { convert, getUnitDimension } from "../assets/js/core/units.js";
import { createSeededRandom, createRandomMetadata } from "../assets/js/core/random.js";
import { assertFiniteNumber, assertPositive, assertInRange, validateNumericSeries } from "../assets/js/core/validation.js";
import { createExperimentRecord } from "../assets/js/experiment/data-schema.js";
import { toStandardUncertainty, describeUncertainty } from "../assets/js/core/uncertainty.js";

test("unit conversions preserve dimensions and expected scales", () => {
  assert.equal(convert(1, "m", "cm"), 100);
  assert.equal(convert(1, "T", "mT"), 1000);
  assert.equal(convert(0, "degC", "K"), 273.15);
  assert.equal(getUnitDimension("mV"), "electric_potential");
  assert.throws(() => convert(1, "m", "s"), /Incompatible units/);
  assert.throws(() => convert(Infinity, "m", "cm"), /finite number/);
});

test("seeded random streams are reproducible and bounded", () => {
  const a = createSeededRandom(2026);
  const b = createSeededRandom(2026);
  const sequenceA = Array.from({ length: 10 }, () => a());
  const sequenceB = Array.from({ length: 10 }, () => b());
  assert.deepEqual(sequenceA, sequenceB);
  assert.ok(sequenceA.every(value => value >= 0 && value < 1));
  assert.deepEqual(createRandomMetadata(2026), {
    algorithm: "mulberry32", seed: 2026, reproducible: true
  });
});

test("validation primitives reject invalid numerical inputs", () => {
  assert.equal(assertFiniteNumber(2.5), 2.5);
  assert.equal(assertPositive(0, "Value", true), 0);
  assert.equal(assertInRange(4, 0, 5), 4);
  assert.deepEqual(validateNumericSeries([1, 2, 3]), { valid: true, errors: [] });
  assert.equal(validateNumericSeries([1, NaN]).valid, false);
  assert.throws(() => assertPositive(-1), /non-negative|positive/);
});

test("experiment record enforces provenance and measurement integrity", () => {
  const record = createExperimentRecord({
    experimentId: "hall-effect",
    modelVersion: "1.0",
    dataOrigin: "simulation",
    parameters: { current_mA: 10 },
    measurements: [{ variable: "hallVoltage", value: 2.4, unit: "mV", trial: 1, uncertainty: 0.1 }],
    random: createRandomMetadata(2026)
  });
  assert.equal(record.platform, "PSC-VL");
  assert.equal(record.dataOrigin, "simulation");
  assert.equal(record.measurements[0].unit, "mV");
  assert.equal(record.random.seed, 2026);
  assert.throws(() => createExperimentRecord({
    experimentId: "hall-effect",
    measurements: [{ variable: "hallVoltage", value: NaN, unit: "mV" }]
  }), /finite/);
  assert.throws(() => createExperimentRecord({
    experimentId: "hall-effect",
    dataOrigin: "unknown"
  }), /dataOrigin/);
});

test("experiment records preserve and validate formal uncertainty metadata", () => {
  const record = createExperimentRecord({
    experimentId: "hall-effect",
    measurements: [{
      variable: "hallVoltage",
      value: 0.002,
      unit: "V",
      uncertainty: 0.0002,
      uncertaintyMetadata: { kind: "expanded", coverageFactor: 2, confidenceLevel: 0.95, distribution: "normal", source: "calibrated voltmeter" }
    }]
  });
  assert.equal(record.schemaVersion, "1.1.0");
  assert.equal(record.measurements[0].uncertaintyMetadata.coverageFactor, 2);
  assert.equal(toStandardUncertainty(0.0002, record.measurements[0].uncertaintyMetadata), 0.0001);
  assert.equal(toStandardUncertainty(0.0002, { kind: "resolution" }), null);
  assert.equal(describeUncertainty(0.0002, null).status, "unclassified");
  assert.throws(() => createExperimentRecord({
    experimentId: "hall-effect",
    measurements: [{ variable: "hallVoltage", value: 1, unit: "V", uncertainty: 0.1, uncertaintyMetadata: { kind: "expanded" } }]
  }), /coverageFactor/);
  assert.throws(() => createExperimentRecord({
    experimentId: "hall-effect",
    measurements: [{ variable: "hallVoltage", value: 1, unit: "V", uncertaintyMetadata: { kind: "standard" } }]
  }), /requires a numeric uncertainty/);
});
