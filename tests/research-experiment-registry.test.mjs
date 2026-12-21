import test from "node:test";
import assert from "node:assert/strict";
import { listResearchExperiments, getResearchExperiment, createRegisteredResearchRecord } from "../assets/js/research/experiment-registry.js";

test("registers all four featured experiments with stable identities", () => {
  assert.deepEqual(listResearchExperiments().map(item => item.id), ["hall-effect", "franck-hertz", "newtons-rings", "optical-fibre-attenuation"]);
});
test("returns metadata and rejects unknown experiment IDs", () => {
  assert.equal(getResearchExperiment("newtons-rings").domain, "Optics");
  assert.throws(() => getResearchExperiment("unknown"), /Unsupported PSC-VL research experiment/);
});
test("creates canonical records while retaining source parameters and provenance", () => {
  const record = createRegisteredResearchRecord({ experimentId: "franck-hertz", modelVersion: "franck-hertz-model-1.0", dataOrigin: "simulation", timestamp: "2026-12-21T10:00:00.000Z", parameters: { excitationPotential_V: 4.9, temperature_C: 180 }, measurements: [{ variable: "acceleratingVoltage", value: 12.4, unit: "V", trial: 1 }, { variable: "collectorCurrent", value: 31.2, unit: "uA", trial: 1 }, { variable: "effectiveElectronEnergy", value: 12.05, unit: "eV", trial: 1 }] });
  assert.equal(record.experimentId, "franck-hertz");
  assert.equal(record.parameters.temperature_C, 180);
  assert.equal(record.measurements[1].value, 31.2);
});
test("rejects unregistered measurements and unit mismatches", () => {
  assert.throws(() => createRegisteredResearchRecord({ experimentId: "newtons-rings", measurements: [{ variable: "measuredDiameter", value: 2.1, unit: "m" }] }), /registered unit mm/);
  assert.throws(() => createRegisteredResearchRecord({ experimentId: "newtons-rings", measurements: [{ variable: "inventedValue", value: 2.1, unit: "mm" }] }), /not registered/);
});
test("rejects missing measurements", () => {
  assert.throws(() => createRegisteredResearchRecord({ experimentId: "hall-effect", measurements: [] }), /At least one registered measurement/);
});
