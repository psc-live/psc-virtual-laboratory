/**
 * PSC-VL Hall Effect pilot adapter.
 * Captures the existing page's calculated state without changing its physics.
 */
import { createExperimentRecord } from "./data-schema.js";

export const HALL_EFFECT_MODEL_VERSION = "single-carrier-drude-1.0";

export function hallEffectStateToRecord(state, options = {}) {
  if (!state || typeof state !== "object") throw new TypeError("Hall-effect state is required.");
  const required = ["type", "n", "I", "B", "t", "RH", "VH"];
  for (const key of required) {
    if (typeof state[key] !== "number" && key !== "type") {
      throw new TypeError(`Hall-effect state field ${key} must be numeric.`);
    }
    if (key !== "type" && !Number.isFinite(state[key])) {
      throw new TypeError(`Hall-effect state field ${key} must be finite.`);
    }
  }
  if (!["n", "p"].includes(state.type)) throw new RangeError("Carrier type must be n or p.");
  if (state.n <= 0 || state.I < 0 || state.t <= 0) {
    throw new RangeError("Carrier concentration and thickness must be positive; current must be non-negative.");
  }
  const trial = options.trial;
  if (trial !== undefined && (!Number.isInteger(trial) || trial < 1)) {
    throw new RangeError("Trial number must be a positive integer.");
  }
  return createExperimentRecord({
    experimentId: "hall-effect",
    modelVersion: HALL_EFFECT_MODEL_VERSION,
    dataOrigin: options.dataOrigin ?? "simulation",
    timestamp: options.timestamp,
    parameters: {
      carrierType: state.type,
      carrierConcentration_m3: state.n,
      current_A: state.I,
      magneticField_T: state.B,
      thickness_m: state.t
    },
    measurements: [
      {
        variable: "hallVoltage",
        value: state.VH,
        unit: "V",
        ...(trial !== undefined ? { trial } : {}),
        ...(options.voltageUncertainty !== undefined ? { uncertainty: options.voltageUncertainty } : {}),
        ...(options.voltageUncertaintyMetadata !== undefined ? { uncertaintyMetadata: options.voltageUncertaintyMetadata } : {})
      },
      { variable: "hallCoefficient", value: state.RH, unit: "m3/C", ...(trial !== undefined ? { trial } : {}) }
    ],
    analysis: {
      inferredCarrierType: state.RH < 0 ? "electron-dominant" : state.RH > 0 ? "hole-dominant" : "undetermined",
      model: "single-carrier Drude Hall model",
      assumptions: ["one dominant carrier type", "uniform current density", "uniform perpendicular magnetic field", "Hall factor equals one"]
    },
    validation: { status: "model_state_captured", checks: ["finite state", "valid carrier type", "positive concentration and thickness", "non-negative current"] }
  });
}
