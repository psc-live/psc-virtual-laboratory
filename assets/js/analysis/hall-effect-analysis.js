/**
 * Deterministic Hall Effect analysis.
 * No AI, network, random sampling or mutation of source records.
 * Fits Hall voltage against magnetic field at fixed I, t and carrier model.
 */
import { propagateHallEffectFitUncertainty, diagnoseHallEffectRegression } from "./hall-effect-uncertainty.js";
import { describeUncertainty, validateUncertaintyMetadata } from "../core/uncertainty.js";
import { weightedLinearRegression } from "./hall-effect-weighted-regression.js";

export const ELEMENTARY_CHARGE_C = 1.602176634e-19;

function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function linearRegression(x, y) {
  if (x.length !== y.length || x.length < 2) throw new RangeError("At least two paired points are required.");
  const xBar = mean(x), yBar = mean(y);
  const sxx = x.reduce((sum, value) => sum + (value - xBar) ** 2, 0);
  if (!(sxx > 0)) throw new RangeError("Magnetic-field values must not all be identical.");
  const sxy = x.reduce((sum, value, i) => sum + (value - xBar) * (y[i] - yBar), 0);
  const slope = sxy / sxx;
  const intercept = yBar - slope * xBar;
  const residuals = y.map((value, i) => value - (intercept + slope * x[i]));
  const ssResidual = residuals.reduce((sum, value) => sum + value ** 2, 0);
  const ssTotal = y.reduce((sum, value) => sum + (value - yBar) ** 2, 0);
  const rSquared = ssTotal > 0 ? 1 - ssResidual / ssTotal : null;
  const residualStandardError = x.length > 2 ? Math.sqrt(ssResidual / (x.length - 2)) : null;
  const slopeStandardError = residualStandardError === null ? null : residualStandardError / Math.sqrt(sxx);
  return { slope, intercept, rSquared, residuals, residualStandardError, slopeStandardError, sxx };
}

function extractPoint(record, index) {
  if (!record || record.platform !== "PSC-VL" || record.experimentId !== "hall-effect") {
    throw new TypeError(`Record ${index + 1} is not a PSC-VL Hall Effect record.`);
  }
  const p = record.parameters ?? {};
  const current = finite(p.current_A, `Record ${index + 1} current_A`);
  const field = finite(p.magneticField_T, `Record ${index + 1} magneticField_T`);
  const thickness = finite(p.thickness_m, `Record ${index + 1} thickness_m`);
  const concentration = finite(p.carrierConcentration_m3, `Record ${index + 1} carrierConcentration_m3`);
  if (!["n", "p"].includes(p.carrierType)) throw new RangeError(`Record ${index + 1} carrierType must be n or p.`);
  if (current < 0 || thickness <= 0 || concentration <= 0) throw new RangeError(`Record ${index + 1} contains non-physical parameters.`);
  if (!["simulation", "manual", "imported"].includes(record.dataOrigin)) throw new RangeError(`Record ${index + 1} has missing or invalid data provenance.`);
  if (typeof record.modelVersion !== "string" || !record.modelVersion.trim()) throw new TypeError(`Record ${index + 1} has no model version.`);
  const measurement = (record.measurements ?? []).find(item => item.variable === "hallVoltage");
  if (!measurement) throw new TypeError(`Record ${index + 1} has no Hall-voltage measurement.`);
  if (measurement.unit !== "V") throw new RangeError(`Record ${index + 1} Hall voltage must be expressed in V.`);
  const voltage = finite(measurement.value, `Record ${index + 1} Hall voltage`);
  if (measurement.uncertainty !== undefined &&
      (!Number.isFinite(measurement.uncertainty) || measurement.uncertainty < 0)) {
    throw new RangeError(`Record ${index + 1} has invalid Hall-voltage uncertainty.`);
  }
  const uncertaintyMetadata = validateUncertaintyMetadata(measurement.uncertainty, measurement.uncertaintyMetadata, 'Record ' + (index + 1) + ' Hall voltage');
  const uncertaintyAssessment = describeUncertainty(measurement.uncertainty, uncertaintyMetadata);
  return {
    field, voltage, current, thickness, concentration, carrierType: p.carrierType,
    dataOrigin: record.dataOrigin, modelVersion: record.modelVersion,
    trial: measurement.trial ?? null,
    voltageUncertainty_V: measurement.uncertainty ?? null,
    uncertaintyMetadata,
    uncertaintyAssessment
  };
}

/**
 * @param {Array<object>} records One Hall Effect research record per observation.
 * @returns {object} Deterministic analysis; status is limited when a fit is unsupported.
 */
export function analyseHallEffect(records) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new TypeError("At least one Hall Effect record is required.");
  }
  const points = records.map(extractPoint);
  const first = points[0];
  const flags = [];
  const same = (key, tolerance = 1e-12) =>
    points.every(point => Math.abs(point[key] - first[key]) <= tolerance * Math.max(1, Math.abs(first[key])));
  const sameExact = key => points.every(point => point[key] === first[key]);

  if (!same("current")) flags.push({ code: "CURRENT_NOT_CONSTANT", severity: "error", message: "Current varies between records; a single Hall-voltage versus field fit is not valid for this dataset." });
  if (!same("thickness")) flags.push({ code: "THICKNESS_NOT_CONSTANT", severity: "error", message: "Sample thickness varies between records; a single slope cannot be interpreted using one thickness." });
  if (!same("concentration")) flags.push({ code: "CARRIER_CONCENTRATION_NOT_CONSTANT", severity: "error", message: "Carrier concentration varies between records; one pooled single-carrier fit cannot be compared with a single theoretical coefficient." });
  if (!sameExact("carrierType")) flags.push({ code: "CARRIER_TYPE_MIXED", severity: "error", message: "Carrier type varies between records." });
  if (!sameExact("modelVersion")) flags.push({ code: "MODEL_VERSION_MIXED", severity: "error", message: "Model versions differ; records must not be pooled without an explicit protocol." });
  if (!sameExact("dataOrigin")) flags.push({ code: "PROVENANCE_MIXED", severity: "warning", message: "The dataset mixes simulated, manual or imported records; interpret provenance per observation." });
  if (points.some(point => point.current === 0)) flags.push({ code: "ZERO_CURRENT", severity: "error", message: "A zero-current observation cannot be used to infer the Hall coefficient from the fitted slope." });

  const distinctFields = new Set(points.map(point => point.field)).size;
  let fit = null, derived = null;
  const blocking = flags.some(flag => flag.severity === "error");
  if (!blocking && first.current > 0 && distinctFields >= 2 && points.length >= 2) {
    const uncertaintyCounts = {
      supplied: points.filter(point => point.uncertaintyAssessment.status !== "not-supplied").length,
      standardisable: points.filter(point => point.uncertaintyAssessment.status === "standardisable").length,
      unclassified: points.filter(point => point.uncertaintyAssessment.status === "unclassified").length,
      notStandardisable: points.filter(point => point.uncertaintyAssessment.status === "not-standardisable").length,
      missing: points.filter(point => point.uncertaintyAssessment.status === "not-supplied").length
    };
    const weightedEligible = points.length >= 3 && points.every(point =>
      point.uncertaintyAssessment.status === "standardisable" &&
      point.uncertaintyAssessment.standardUncertainty > 0 &&
      point.uncertaintyAssessment.distribution === "normal"
    );
    const regression = weightedEligible
      ? weightedLinearRegression(points.map(point => point.field), points.map(point => point.voltage),
          points.map(point => point.uncertaintyAssessment.standardUncertainty))
      : linearRegression(points.map(point => point.field), points.map(point => point.voltage));
    const fittedSlope = weightedEligible ? regression.slope_V_per_T : regression.slope;
    const fittedSlopeStandardUncertainty = weightedEligible ? regression.slopeStandardError_V_per_T : regression.slopeStandardError;
    const hallCoefficient_m3_C = fittedSlope * first.thickness / first.current;
    const carrierConcentrationFromFit_m3 = hallCoefficient_m3_C === 0
      ? null : 1 / (ELEMENTARY_CHARGE_C * Math.abs(hallCoefficient_m3_C));
    const expectedSign = first.carrierType === "n" ? -1 : 1;
    const signConsistent = Math.sign(hallCoefficient_m3_C) === expectedSign;
    if (!signConsistent) flags.push({ code: "HALL_SIGN_MISMATCH", severity: "warning", message: "The fitted Hall-coefficient sign does not match the configured single-carrier type. Check wiring polarity, field direction, carrier assumption and data provenance." });
    const regressionDiagnostics = weightedEligible
      ? regression.diagnostics
      : diagnoseHallEffectRegression(points.map(point => point.field), regression.residuals, regression.residualStandardError);
    flags.push(...regressionDiagnostics.flags);
    const fitUncertainty = propagateHallEffectFitUncertainty({
      slope_V_per_T: fittedSlope,
      slopeStandardError_V_per_T: fittedSlopeStandardUncertainty
    }, { current_A: first.current, thickness_m: first.thickness });
    fit = {
      method: weightedEligible ? regression.method : "ordinary-least-squares",
      independentVariable: "magneticField_T",
      dependentVariable: "hallVoltage_V",
      pointCount: points.length,
      slope_V_per_T: weightedEligible ? regression.slope_V_per_T : regression.slope,
      intercept_V: weightedEligible ? regression.intercept_V : regression.intercept,
      rSquared: regression.rSquared,
      residuals_V: weightedEligible ? regression.residuals_V : regression.residuals,
      residualStandardError_V: weightedEligible ? null : regression.residualStandardError,
      slopeStandardError_V_per_T: weightedEligible ? regression.slopeStandardError_V_per_T : regression.slopeStandardError,
      ...(weightedEligible ? {
        interceptStandardUncertainty_V: regression.interceptStandardUncertainty_V,
        chiSquared: regression.chiSquared,
        degreesOfFreedom: regression.degreesOfFreedom,
        reducedChiSquared: regression.reducedChiSquared,
        confidenceLevel: regression.confidenceLevel,
        confidenceIntervalMethod: regression.confidenceIntervalMethod,
        slopeConfidenceInterval95_V_per_T: regression.slopeConfidenceInterval95_V_per_T,
        interceptConfidenceInterval95_V: regression.interceptConfidenceInterval95_V
      } : {}),
      diagnostics: regressionDiagnostics
    };
    derived = {
      hallCoefficient_m3_C,
      carrierConcentrationFromFit_m3,
      signConsistentWithConfiguredCarrier: signConsistent,
      theoreticalHallCoefficient_m3_C: expectedSign / (ELEMENTARY_CHARGE_C * first.concentration),
      theoreticalSlope_V_per_T: expectedSign * first.current / (ELEMENTARY_CHARGE_C * first.concentration * first.thickness),
      fitUncertainty
    };
    if (weightedEligible) {
      const rhScale = first.thickness / first.current;
      const rhInterval = regression.slopeConfidenceInterval95_V_per_T.map(value => value * rhScale);
      const concentrationInterval = rhInterval[0] * rhInterval[1] <= 0
        ? null
        : rhInterval.map(value => 1 / (ELEMENTARY_CHARGE_C * Math.abs(value))).sort((a, b) => a - b);
      derived.hallCoefficientConfidenceInterval95_m3_C = rhInterval;
      derived.carrierConcentrationConfidenceInterval95_m3 = concentrationInterval;
      derived.carrierConcentrationIntervalUnbounded = concentrationInterval === null;
    }
    if (points.length < 3 && !weightedEligible) flags.push({ code: "INSUFFICIENT_POINTS_FOR_RESIDUAL_UNCERTAINTY", severity: "info", message: "At least three points are required for the residual-based standard error reported by this unweighted fit." });
    if (uncertaintyCounts.missing > 0) flags.push({ code: "MEASUREMENT_UNCERTAINTY_NOT_SUPPLIED", severity: "info", message: "One or more Hall-voltage observations lack supplied uncertainty." });
    if (uncertaintyCounts.unclassified > 0) flags.push({ code: "UNCERTAINTY_METADATA_UNCLASSIFIED", severity: "warning", message: "Numeric uncertainty values without formal type metadata are preserved but not interpreted as standard uncertainties." });
    if (uncertaintyCounts.notStandardisable > 0) flags.push({ code: "UNCERTAINTY_NOT_STANDARDISABLE", severity: "info", message: "Resolution or bound values cannot be converted to standard uncertainty without an explicit supported probability model." });
    if (uncertaintyCounts.standardisable > 0 && uncertaintyCounts.standardisable !== points.length) flags.push({ code: "INCOMPLETE_STANDARD_UNCERTAINTY_COVERAGE", severity: "info", message: "Only a subset of observations has standardisable uncertainty. Unweighted OLS was used." });
    if (uncertaintyCounts.standardisable === points.length && points.length >= 3 && !weightedEligible) flags.push({ code: "WEIGHTED_REGRESSION_ASSUMPTIONS_NOT_MET", severity: "info", message: "Weighted regression requires positive standard uncertainties and an explicitly normal distribution for every observation. Unweighted OLS was used." });
    if (weightedEligible) flags.push({ code: "WEIGHTED_REGRESSION_USED", severity: "info", message: "Inverse-variance weighted least squares was used because every observation has a positive standard uncertainty with an explicitly normal distribution." });
    derived.uncertaintyAssessment = {
      counts: uncertaintyCounts,
      weightedRegressionEnabled: weightedEligible,
      regressionMethod: weightedEligible ? "weighted-least-squares-inverse-variance" : "ordinary-least-squares",
      note: weightedEligible
        ? "All observations have positive standard uncertainties and explicitly normal distributions; inverse-variance weights were used."
        : "Weighted regression was not justified by complete positive standard uncertainties with explicit normal distributions; ordinary unweighted least squares was used."
    };
  } else {
    if (distinctFields < 2) flags.push({ code: "INSUFFICIENT_FIELD_VARIATION", severity: "error", message: "At least two distinct magnetic-field values are required for a slope." });
    if (points.length < 2) flags.push({ code: "INSUFFICIENT_OBSERVATIONS", severity: "error", message: "At least two observations are required for a linear fit." });
  }

  const status = fit && !flags.some(flag => flag.severity === "error") ? "analysed" : "limited";
  return {
    analysisVersion: "hall-effect-analysis-1.3.0",
    experimentId: "hall-effect",
    status,
    provenance: [...new Set(points.map(point => point.dataOrigin))],
    modelVersions: [...new Set(points.map(point => point.modelVersion))],
    assumptions: ["single dominant carrier type", "constant current across fitted observations", "constant sample thickness across fitted observations", "uniform current density", "uniform perpendicular magnetic field", "Hall factor equals one"],
    observationCount: points.length,
    points: points.map(({ field, voltage, trial, voltageUncertainty_V, uncertaintyMetadata, uncertaintyAssessment, dataOrigin, current, thickness, concentration, carrierType, modelVersion }) =>
      ({
        magneticField_T: field,
        hallVoltage_V: voltage,
        trial,
        voltageUncertainty_V,
        uncertaintyMetadata,
        uncertaintyAssessment,
        dataOrigin,
        current_A: current,
        thickness_m: thickness,
        carrierConcentration_m3: concentration,
        carrierType,
        modelVersion
      })),
    fit,
    derived,
    dataQualityFlags: flags
  };
}
