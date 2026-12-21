/**
 * PSC-VL multi-experiment research registry.
 * Describes validated experiment identities and their canonical measurement vocabulary.
 * This registry does not perform scientific calculations or convert units.
 */
import { createExperimentRecord } from "../experiment/data-schema.js";

export const RESEARCH_EXPERIMENTS = Object.freeze({
  "hall-effect": Object.freeze({ id: "hall-effect", title: "Hall Effect in Materials", domain: "Materials Physics", analysisId: "hall-effect", measurements: Object.freeze({ hallVoltage: "V" }) }),
  "franck-hertz": Object.freeze({ id: "franck-hertz", title: "Franck–Hertz Experiment", domain: "Modern Physics", analysisId: "franck-hertz", measurements: Object.freeze({ acceleratingVoltage: "V", collectorCurrent: "uA", effectiveElectronEnergy: "eV" }) }),
  "newtons-rings": Object.freeze({ id: "newtons-rings", title: "Newton's Rings — Interference and Measurement", domain: "Optics", analysisId: "newtons-rings", measurements: Object.freeze({ ringOrder: "1", wavelength: "nm", lensRadius: "m", measuredDiameter: "mm", diameterSquared: "mm2" }) }),
  "optical-fibre-attenuation": Object.freeze({ id: "optical-fibre-attenuation", title: "Attenuation and Losses in Optical Fibre", domain: "Optics & Photonics", analysisId: "optical-fibre-attenuation", measurements: Object.freeze({ fibreLength: "km", wavelength: "nm", launchPower: "mW", receivedPower: "mW", intrinsicAttenuation: "dB/km", bendRadius: "mm", bendCount: "1", connectorLossEach: "dB", spliceLossEach: "dB", totalLinkLoss: "dB", linkAttenuation: "dB/km" }) })
});

export function listResearchExperiments() { return Object.values(RESEARCH_EXPERIMENTS); }

export function getResearchExperiment(experimentId) {
  const experiment = RESEARCH_EXPERIMENTS[experimentId];
  if (!experiment) throw new RangeError(`Unsupported PSC-VL research experiment: ${experimentId}`);
  return experiment;
}

/** Create a canonical record only when each measurement uses its registered unit. */
export function createRegisteredResearchRecord({ experimentId, measurements, ...metadata } = {}) {
  const experiment = getResearchExperiment(experimentId);
  if (!Array.isArray(measurements) || measurements.length === 0) throw new TypeError("At least one registered measurement is required.");
  for (const [index, measurement] of measurements.entries()) {
    const expectedUnit = experiment.measurements[measurement?.variable];
    if (!expectedUnit) throw new RangeError(`Measurement ${index + 1} (${measurement?.variable ?? "unknown"}) is not registered for ${experimentId}.`);
    if (measurement.unit !== expectedUnit) throw new RangeError(`Measurement ${measurement.variable} must use the registered unit ${expectedUnit}.`);
  }
  return createExperimentRecord({ experimentId, measurements, ...metadata });
}
