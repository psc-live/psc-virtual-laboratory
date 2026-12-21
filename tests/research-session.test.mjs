import test from "node:test";
import assert from "node:assert/strict";
import {
  createResearchSession,
  validateResearchSession,
  addRecordsToSession,
  exportResearchSession,
  importResearchSession
} from "../assets/js/research/research-session.js";

const record = (overrides = {}) => ({
  platform: "PSC-VL",
  platformVersion: "2.0",
  schemaVersion: "1.0.0",
  experimentId: "hall-effect",
  modelVersion: "single-carrier-drude-1.0",
  timestamp: "2026-12-21T10:00:00.000Z",
  dataOrigin: "simulation",
  parameters: { carrierType: "n", current_A: 0.01, magneticField_T: 0.2, thickness_m: 0.001, carrierConcentration_m3: 1e21 },
  measurements: [{ variable: "hallVoltage", value: -0.001, unit: "V", trial: 1 }],
  analysis: { model: "single-carrier Drude Hall model" },
  validation: { status: "model_state_captured", checks: [] },
  ...overrides
});

const baseSession = () => createResearchSession({
  sessionId: "session-test-001",
  experimentId: "hall-effect",
  title: "Hall Effect pilot",
  objective: "Study Hall voltage against magnetic field.",
  createdAt: "2026-12-21T10:00:00.000Z"
});

test("creates a versioned empty session with experiment identity", () => {
  const session = baseSession();
  assert.equal(session.schemaVersion, "1.0.0");
  assert.equal(session.experimentId, "hall-effect");
  assert.deepEqual(session.records, []);
});

test("adds records without mutating source records or original session", () => {
  const source = record();
  const session = baseSession();
  const next = addRecordsToSession(session, [source], "2026-12-21T10:05:00.000Z");
  assert.equal(session.records.length, 0);
  assert.equal(next.records.length, 1);
  assert.deepEqual(next.records[0], source);
  assert.notEqual(next.records[0], source);
});

test("round-trips session JSON without losing provenance or parameters", () => {
  const session = addRecordsToSession(baseSession(), [
    record(),
    record({ dataOrigin: "manual", timestamp: "2026-12-21T10:01:00.000Z", measurements: [{ variable: "hallVoltage", value: -0.0011, unit: "V", trial: 2, uncertainty: 0.00001 }] })
  ], "2026-12-21T10:05:00.000Z");
  const restored = importResearchSession(exportResearchSession(session));
  assert.deepEqual(restored, session);
  assert.deepEqual(restored.records.map(item => item.dataOrigin), ["simulation", "manual"]);
  assert.equal(restored.records[1].measurements[0].uncertainty, 0.00001);
});

test("rejects invalid JSON and unsupported schema versions", () => {
  assert.throws(() => importResearchSession("{bad"), SyntaxError);
  const session = { ...baseSession(), schemaVersion: "99.0.0" };
  assert.throws(() => validateResearchSession(session), /Unsupported research-session schema version/);
});

test("rejects records from a different experiment instead of mixing them", () => {
  assert.throws(() => addRecordsToSession(baseSession(), [record({ experimentId: "photoelectric-effect" })]), /only one experiment/);
});

test("rejects invalid provenance, non-finite measurements and invalid uncertainty", () => {
  assert.throws(() => addRecordsToSession(baseSession(), [record({ dataOrigin: "unknown" })]), /provenance/);
  assert.throws(() => addRecordsToSession(baseSession(), [record({ measurements: [{ variable: "hallVoltage", value: NaN, unit: "V" }] })]), /finite numeric/);
  assert.throws(() => addRecordsToSession(baseSession(), [record({ measurements: [{ variable: "hallVoltage", value: 1, unit: "V", uncertainty: -1 }] })]), /invalid uncertainty/);
});

test("session validation returns a detached copy", () => {
  const session = addRecordsToSession(baseSession(), [record()]);
  const copy = validateResearchSession(session);
  copy.records[0].parameters.current_A = 999;
  assert.equal(session.records[0].parameters.current_A, 0.01);
});

test("requires non-empty metadata title and valid timestamps", () => {
  assert.throws(() => createResearchSession({ sessionId: "x", experimentId: "hall-effect", title: " " }), /title/);
  assert.throws(() => createResearchSession({ sessionId: "x", experimentId: "hall-effect", title: "Valid", createdAt: "yesterday-ish" }), /valid ISO-compatible/);
});

test("validates formal uncertainty metadata when records enter a research session", () => {
  const valid = record({
    schemaVersion: "1.1.0",
    measurements: [{
      variable: "hallVoltage", value: -0.001, unit: "V", uncertainty: 0.0002,
      uncertaintyMetadata: { kind: "expanded", coverageFactor: 2, confidenceLevel: 0.95 }
    }]
  });
  const session = addRecordsToSession(baseSession(), [valid]);
  assert.equal(session.records[0].measurements[0].uncertaintyMetadata.coverageFactor, 2);
  const invalid = record({
    measurements: [{
      variable: "hallVoltage", value: -0.001, unit: "V", uncertainty: 0.0002,
      uncertaintyMetadata: { kind: "expanded" }
    }]
  });
  assert.throws(() => addRecordsToSession(baseSession(), [invalid]), /coverageFactor/);
});
