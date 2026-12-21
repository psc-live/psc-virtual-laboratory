/**
 * PSC-VL 2.0 canonical experiment data record.
 * Distinguishes simulated and manually entered observations.
 */
import { validateUncertaintyMetadata } from "../core/uncertainty.js";

export const PSC_VL_DATA_SCHEMA_VERSION = "1.1.0";

export function createExperimentRecord({
  experimentId,
  modelVersion,
  dataOrigin = "simulation",
  timestamp = new Date().toISOString(),
  parameters = {},
  measurements = [],
  analysis = {},
  random = null,
  validation = { status: "not_run", checks: [] }
} = {}) {
  if (typeof experimentId !== "string" || !experimentId.trim()) {
    throw new TypeError("experimentId is required.");
  }
  if (!["simulation", "manual", "imported"].includes(dataOrigin)) {
    throw new RangeError("dataOrigin must be simulation, manual, or imported.");
  }
  if (!Array.isArray(measurements)) throw new TypeError("measurements must be an array.");

  const normalizedMeasurements = measurements.map((item, index) => {
    if (!item || typeof item !== "object") throw new TypeError(`Measurement ${index} must be an object.`);
    if (typeof item.variable !== "string" || !item.variable.trim()) {
      throw new TypeError(`Measurement ${index} requires a variable name.`);
    }
    if (typeof item.value !== "number" || !Number.isFinite(item.value)) {
      throw new TypeError(`Measurement ${index} value must be finite.`);
    }
    if (typeof item.unit !== "string" || !item.unit.trim()) {
      throw new TypeError(`Measurement ${index} requires a unit.`);
    }
    if (item.trial !== undefined && (!Number.isInteger(item.trial) || item.trial < 1)) {
      throw new TypeError(`Measurement ${index} trial must be a positive integer.`);
    }
    if (item.uncertainty !== undefined &&
        (typeof item.uncertainty !== "number" || !Number.isFinite(item.uncertainty) || item.uncertainty < 0)) {
      throw new TypeError(`Measurement ${index} uncertainty must be finite and non-negative.`);
    }
    const uncertaintyMetadata = validateUncertaintyMetadata(item.uncertainty, item.uncertaintyMetadata, 'Measurement ' + index);
    return {
      variable: item.variable,
      value: item.value,
      unit: item.unit,
      ...(item.trial !== undefined ? { trial: item.trial } : {}),
      ...(item.uncertainty !== undefined ? { uncertainty: item.uncertainty } : {}),
      ...(uncertaintyMetadata ? { uncertaintyMetadata } : {}),
      ...(item.conditions !== undefined ? { conditions: structuredClone(item.conditions) } : {})
    };
  });

  return {
    platform: "PSC-VL",
    platformVersion: "2.0",
    schemaVersion: PSC_VL_DATA_SCHEMA_VERSION,
    experimentId,
    modelVersion: modelVersion ?? null,
    timestamp,
    dataOrigin,
    parameters: structuredClone(parameters),
    measurements: normalizedMeasurements,
    analysis: structuredClone(analysis),
    random: random ? structuredClone(random) : null,
    validation: structuredClone(validation)
  };
}
