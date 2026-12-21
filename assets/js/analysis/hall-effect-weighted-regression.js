/**
 * Weighted Hall Effect regression for independent, normally distributed
 * observations with positive, standardisable voltage uncertainties.
 *
 * Supplied standard uncertainties define absolute inverse-variance weights.
 * No residual rescaling is applied. Intervals are normal-theory 95% intervals
 * conditional on the supplied uncertainty model and fixed current/thickness.
 */
export const NORMAL_95_CRITICAL = 1.959963984540054;

export function weightedLinearRegression(x, y, standardUncertainties) {
  if (!Array.isArray(x) || !Array.isArray(y) || !Array.isArray(standardUncertainties) ||
      x.length !== y.length || x.length !== standardUncertainties.length || x.length < 3) {
    throw new RangeError("Weighted regression requires at least three paired observations and uncertainties.");
  }
  if (x.some(v => typeof v !== "number" || !Number.isFinite(v)) ||
      y.some(v => typeof v !== "number" || !Number.isFinite(v)) ||
      standardUncertainties.some(v => typeof v !== "number" || !Number.isFinite(v) || v <= 0)) {
    throw new RangeError("Weighted regression requires finite observations and strictly positive standard uncertainties.");
  }

  const weights = standardUncertainties.map(u => 1 / (u * u));
  if (weights.some(weight => !Number.isFinite(weight) || weight <= 0)) {
    throw new RangeError("Supplied uncertainties produce invalid inverse-variance weights.");
  }
  const sw = weights.reduce((a, b) => a + b, 0);
  const xBar = x.reduce((sum, value, i) => sum + weights[i] * value, 0) / sw;
  const yBar = y.reduce((sum, value, i) => sum + weights[i] * value, 0) / sw;
  const sxxCentred = x.reduce((sum, value, i) => sum + weights[i] * (value - xBar) ** 2, 0);
  const sxyCentred = x.reduce((sum, value, i) => sum + weights[i] * (value - xBar) * (y[i] - yBar), 0);
  if (!(sxxCentred > 0) || !Number.isFinite(sxxCentred)) throw new RangeError("Weighted magnetic-field values must contain sufficient variation.");

  const slope = sxyCentred / sxxCentred;
  const intercept = yBar - slope * xBar;
  const residuals = y.map((value, i) => value - (intercept + slope * x[i]));
  const chiSquared = residuals.reduce((sum, residual, i) => sum + (residual / standardUncertainties[i]) ** 2, 0);
  const degreesOfFreedom = x.length - 2;
  const weightedMean = yBar;
  const weightedTotal = y.reduce((sum, value, i) => sum + weights[i] * (value - weightedMean) ** 2, 0);
  const weightedResidual = residuals.reduce((sum, residual, i) => sum + weights[i] * residual ** 2, 0);
  const rSquared = weightedTotal > 0 ? 1 - weightedResidual / weightedTotal : null;
  const slopeStandardUncertainty = Math.sqrt(1 / sxxCentred);
  const interceptStandardUncertainty = Math.sqrt(1 / sw + (xBar * xBar) / sxxCentred);
  const slopeMargin = NORMAL_95_CRITICAL * slopeStandardUncertainty;
  const interceptMargin = NORMAL_95_CRITICAL * interceptStandardUncertainty;

  const diagnosticPoints = x.map((value, i) => {
    const leverage = weights[i] * (1 / sw + ((value - xBar) ** 2) / sxxCentred);
    const standardizedResidual = residuals[i] / standardUncertainties[i] / Math.sqrt(Math.max(Number.EPSILON, 1 - leverage));
    return { index: i, leverage, standardizedResidual };
  });
  const flags = [];
  if (x.length >= 5 && diagnosticPoints.some(point => point.leverage > 4 / x.length)) {
    flags.push({ code: "HIGH_WEIGHTED_LEVERAGE", severity: "warning", message: "One or more observations exceed the exploratory weighted leverage threshold 4/n. Inspect the field range and uncertainty assignment; no observation was removed." });
  }
  if (diagnosticPoints.some(point => Math.abs(point.standardizedResidual) > 3)) {
    flags.push({ code: "LARGE_WEIGHTED_STANDARDIZED_RESIDUAL", severity: "warning", message: "One or more weighted standardized residuals exceed magnitude 3. Inspect the observation and uncertainty model; no observation was removed." });
  }

  return {
    method: "weighted-least-squares-inverse-variance",
    independentVariable: "magneticField_T",
    dependentVariable: "hallVoltage_V",
    pointCount: x.length,
    slope_V_per_T: slope,
    intercept_V: intercept,
    rSquared,
    residuals_V: residuals,
    chiSquared,
    degreesOfFreedom,
    reducedChiSquared: chiSquared / degreesOfFreedom,
    slopeStandardError_V_per_T: slopeStandardUncertainty,
    interceptStandardUncertainty_V: interceptStandardUncertainty,
    confidenceLevel: 0.95,
    confidenceIntervalMethod: "normal-theory-known-standard-uncertainties",
    slopeConfidenceInterval95_V_per_T: [slope - slopeMargin, slope + slopeMargin],
    interceptConfidenceInterval95_V: [intercept - interceptMargin, intercept + interceptMargin],
    diagnostics: { available: true, method: "weighted-leverage-and-standardized-residuals", threshold: 4 / x.length, points: diagnosticPoints, flags }
  };
}
