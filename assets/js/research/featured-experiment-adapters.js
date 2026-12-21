/**
 * PSC-VL 2.1 adapters for the three additional Featured Experiments.
 * Adapters preserve recorded values and source parameters; they do not infer uncertainty.
 */
import { createRegisteredResearchRecord } from "./experiment-registry.js";

const MODEL_VERSIONS = Object.freeze({
  "franck-hertz": "franck-hertz-model-1.0",
  "newtons-rings": "newtons-rings-model-1.0",
  "optical-fibre-attenuation": "optical-fibre-attenuation-model-1.0"
});

function finite(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(`${label} must be a finite number.`);
  return number;
}
function record(experimentId, dataOrigin, parameters, measurements, timestamp) {
  return createRegisteredResearchRecord({
    experimentId,
    modelVersion: MODEL_VERSIONS[experimentId],
    dataOrigin,
    parameters,
    timestamp: timestamp ?? new Date().toISOString(),
    measurements
  });
}

/** Convert one or more recorded Franck–Hertz rows. */
export function adaptFranckHertzRows(rows, { dataOrigin = "simulation", timestamp, parameters = {} } = {}) {
  if (!Array.isArray(rows) || !rows.length) throw new TypeError("Franck–Hertz rows are required.");
  return rows.map((row, index) => {
    const v = finite(row.v, "Accelerating voltage");
    const current = finite(row.i, "Collector current");
    const energy = finite(row.e, "Effective electron energy");
    return record("franck-hertz", dataOrigin, { ...parameters, trial: index + 1, regime: String(row.regime ?? ""), sourceRow: index + 1 }, [
      { variable: "acceleratingVoltage", value: v, unit: "V", trial: index + 1 },
      { variable: "collectorCurrent", value: current, unit: "uA", trial: index + 1 },
      { variable: "effectiveElectronEnergy", value: energy, unit: "eV", trial: index + 1 }
    ], timestamp);
  });
}

/** Convert recorded Newton's-rings diameter readings. */
export function adaptNewtonsRingsRows(rows, { dataOrigin = "simulation", timestamp, parameters = {} } = {}) {
  if (!Array.isArray(rows) || !rows.length) throw new TypeError("Newton's-rings rows are required.");
  return rows.map((row, index) => {
    const order = finite(row.order, "Ring order");
    const wavelength = finite(row.lambda, "Wavelength");
    const radius = finite(row.radius, "Lens radius");
    const diameter = finite(row.measuredD, "Measured ring diameter");
    return record("newtons-rings", dataOrigin, { ...parameters, trial: index + 1, trueDiameter_mm: finite(row.trueD, "Model diameter") }, [
      { variable: "ringOrder", value: order, unit: "1", trial: index + 1 },
      { variable: "wavelength", value: wavelength, unit: "nm", trial: index + 1 },
      { variable: "lensRadius", value: radius, unit: "m", trial: index + 1 },
      { variable: "measuredDiameter", value: diameter, unit: "mm", trial: index + 1 },
      { variable: "diameterSquared", value: diameter * diameter, unit: "mm2", trial: index + 1 }
    ], timestamp);
  });
}

/** Convert recorded optical-fibre link readings. */
export function adaptOpticalFibreRows(rows, { dataOrigin = "simulation", timestamp, parameters: sessionParameters = {} } = {}) {
  if (!Array.isArray(rows) || !rows.length) throw new TypeError("Optical-fibre rows are required.");
  return rows.map((row, index) => {
    const trial = index + 1;
    const parameters = { ...sessionParameters, trial, fibreType: String(row.fibre ?? ""), propagationLoss_dB: finite(row.propagationLoss, "Propagation loss"), bendingLoss_dB: finite(row.bendingLoss, "Bending loss"), connectorTotal_dB: finite(row.connectorTotal, "Connector loss"), spliceTotal_dB: finite(row.spliceTotal, "Splice loss") };
    return record("optical-fibre-attenuation", dataOrigin, parameters, [
      { variable: "fibreLength", value: finite(row.length, "Fibre length"), unit: "km", trial },
      { variable: "wavelength", value: finite(row.wavelength, "Wavelength"), unit: "nm", trial },
      { variable: "launchPower", value: finite(row.pin, "Launch power"), unit: "mW", trial },
      { variable: "receivedPower", value: finite(row.pout, "Received power"), unit: "mW", trial },
      { variable: "intrinsicAttenuation", value: finite(row.intrinsicAlpha, "Intrinsic attenuation"), unit: "dB/km", trial },
      { variable: "bendRadius", value: finite(row.radius, "Bend radius"), unit: "mm", trial },
      { variable: "bendCount", value: finite(row.bends, "Bend count"), unit: "1", trial },
      { variable: "connectorLossEach", value: finite(row.connectorEach, "Connector loss each"), unit: "dB", trial },
      { variable: "spliceLossEach", value: finite(row.spliceEach, "Splice loss each"), unit: "dB", trial },
      { variable: "totalLinkLoss", value: finite(row.loss, "Total link loss"), unit: "dB", trial },
      { variable: "linkAttenuation", value: finite(row.linkAlpha, "Link attenuation"), unit: "dB/km", trial }
    ], timestamp);
  });
}
