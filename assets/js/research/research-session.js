/**
 * PSC-VL 2.0 Research Workspace session contract.
 * Sessions preserve source records exactly; no unit conversion or calculation occurs here.
 */
import { validateUncertaintyMetadata } from "../core/uncertainty.js";

export const PSC_RESEARCH_SESSION_SCHEMA_VERSION = "1.0.0";
export const PSC_RESEARCH_WORKSPACE_VERSION = "2.0";

const DATA_ORIGINS = new Set(["simulation", "manual", "imported"]);

function clone(value) {
  return structuredClone(value);
}

function validDate(value, label) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(`${label} must be a valid ISO-compatible date-time string.`);
  }
}

function validateRecord(record, index, expectedExperimentId) {
  const label = `Record ${index + 1}`;
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new TypeError(`${label} must be an object.`);
  }
  if (record.platform !== "PSC-VL") throw new RangeError(`${label} has an unsupported platform.`);
  if (typeof record.experimentId !== "string" || !record.experimentId.trim()) {
    throw new TypeError(`${label} requires an experimentId.`);
  }
  if (record.experimentId !== expectedExperimentId) {
    throw new RangeError("A research session can contain records from only one experiment.");
  }
  if (typeof record.schemaVersion !== "string" || !record.schemaVersion.trim()) {
    throw new TypeError(`${label} requires a source schemaVersion.`);
  }
  if (!DATA_ORIGINS.has(record.dataOrigin)) throw new RangeError(`${label} has missing or invalid data provenance.`);
  validDate(record.timestamp, `${label} timestamp`);
  if (!Array.isArray(record.measurements)) throw new TypeError(`${label} measurements must be an array.`);
  for (const [measurementIndex, measurement] of record.measurements.entries()) {
    if (!measurement || typeof measurement.variable !== "string" || !measurement.variable.trim()) {
      throw new TypeError(`${label} measurement ${measurementIndex + 1} requires a variable name.`);
    }
    if (typeof measurement.value !== "number" || !Number.isFinite(measurement.value)) {
      throw new TypeError(`${label} measurement ${measurementIndex + 1} must have a finite numeric value.`);
    }
    if (typeof measurement.unit !== "string" || !measurement.unit.trim()) {
      throw new TypeError(`${label} measurement ${measurementIndex + 1} requires a unit.`);
    }
    if (measurement.uncertainty !== undefined &&
        (typeof measurement.uncertainty !== "number" || !Number.isFinite(measurement.uncertainty) || measurement.uncertainty < 0)) {
      throw new RangeError(`${label} measurement ${measurementIndex + 1} has invalid uncertainty.`);
    }
    validateUncertaintyMetadata(measurement.uncertainty, measurement.uncertaintyMetadata, label + ' measurement ' + (measurementIndex + 1));
  }
}

function validateMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Session metadata must be an object.");
  }
  if (typeof metadata.title !== "string" || !metadata.title.trim()) {
    throw new TypeError("Session title is required.");
  }
  if (metadata.objective !== undefined && typeof metadata.objective !== "string") {
    throw new TypeError("Session objective must be a string.");
  }
  if (metadata.notes !== undefined && typeof metadata.notes !== "string") {
    throw new TypeError("Session notes must be a string.");
  }
}

/** Create an empty research session for one experiment. */
export function createResearchSession({
  sessionId = globalThis.crypto?.randomUUID?.(),
  experimentId,
  title,
  objective = "",
  notes = "",
  createdAt = new Date().toISOString()
} = {}) {
  if (typeof sessionId !== "string" || !sessionId.trim()) throw new TypeError("A sessionId is required.");
  if (typeof experimentId !== "string" || !experimentId.trim()) throw new TypeError("experimentId is required.");
  const metadata = { title, objective, notes };
  validateMetadata(metadata);
  validDate(createdAt, "createdAt");
  return {
    platform: "PSC-VL",
    workspaceVersion: PSC_RESEARCH_WORKSPACE_VERSION,
    schemaVersion: PSC_RESEARCH_SESSION_SCHEMA_VERSION,
    sessionId,
    experimentId,
    metadata: clone(metadata),
    createdAt,
    updatedAt: createdAt,
    records: []
  };
}

/** Validate and return a detached copy of a session. */
export function validateResearchSession(session) {
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    throw new TypeError("Research session must be an object.");
  }
  if (session.platform !== "PSC-VL") throw new RangeError("Unsupported research-session platform.");
  if (session.workspaceVersion !== PSC_RESEARCH_WORKSPACE_VERSION) {
    throw new RangeError("Unsupported research-workspace version.");
  }
  if (session.schemaVersion !== PSC_RESEARCH_SESSION_SCHEMA_VERSION) {
    throw new RangeError("Unsupported research-session schema version.");
  }
  if (typeof session.sessionId !== "string" || !session.sessionId.trim()) throw new TypeError("sessionId is required.");
  if (typeof session.experimentId !== "string" || !session.experimentId.trim()) throw new TypeError("experimentId is required.");
  validateMetadata(session.metadata);
  validDate(session.createdAt, "createdAt");
  validDate(session.updatedAt, "updatedAt");
  if (!Array.isArray(session.records)) throw new TypeError("Session records must be an array.");
  session.records.forEach((record, index) => validateRecord(record, index, session.experimentId));
  return clone(session);
}

/** Add source records without modifying them or the original session. */
export function addRecordsToSession(session, records, updatedAt = new Date().toISOString()) {
  const current = validateResearchSession(session);
  if (!Array.isArray(records) || records.length === 0) throw new TypeError("At least one source record is required.");
  validDate(updatedAt, "updatedAt");
  records.forEach((record, index) => validateRecord(record, index, current.experimentId));
  return {
    ...current,
    updatedAt,
    records: [...current.records, ...clone(records)]
  };
}

/** Serialize a validated session as portable JSON. */
export function exportResearchSession(session, space = 2) {
  return JSON.stringify(validateResearchSession(session), null, space);
}

/** Parse and validate portable JSON. Does not repair or silently convert malformed data. */
export function importResearchSession(jsonText) {
  if (typeof jsonText !== "string" || !jsonText.trim()) throw new TypeError("Import content must be a non-empty JSON string.");
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new SyntaxError("Research-session import is not valid JSON.");
  }
  return validateResearchSession(parsed);
}
