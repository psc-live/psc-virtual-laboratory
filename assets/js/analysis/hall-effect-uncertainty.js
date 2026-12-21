/**
 * Regression-derived uncertainty and exploratory diagnostics for Hall Effect fits.
 *
 * These quantities describe uncertainty conditional on the unweighted OLS model.
 * They are not a complete instrument/sample/systematic uncertainty budget.
 */

export function propagateHallEffectFitUncertainty(fit, { current_A, thickness_m }) {
  if (!fit || typeof fit !== "object") throw new TypeError("A regression fit is required.");
  for (const [key, value] of Object.entries({ current_A, thickness_m, slope_V_per_T: fit.slope_V_per_T })) {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${key} must be finite.`);
  }
  if (current_A <= 0 || thickness_m <= 0) throw new RangeError("Current and thickness must be positive.");
  const slopeSE = fit.slopeStandardError_V_per_T;
  if (typeof slopeSE !== "number" || !Number.isFinite(slopeSE) || slopeSE < 0) {
    return { method: "regression-fit-slope-standard-uncertainty", available: false, reason: "At least three observations and residual degrees of freedom are required." };
  }
  const hallCoefficient = fit.slope_V_per_T * thickness_m / current_A;
  const hallCoefficientSE = slopeSE * thickness_m / current_A;
  const carrierConcentration = hallCoefficient === 0
    ? null : 1 / (1.602176634e-19 * Math.abs(hallCoefficient));
  const carrierConcentrationSE = carrierConcentration === null
    ? null : carrierConcentration * hallCoefficientSE / Math.abs(hallCoefficient);
  return {
    method: "regression-fit-slope-standard-uncertainty",
    available: true,
    hallCoefficientStandardUncertainty_m3_C: hallCoefficientSE,
    carrierConcentrationStandardUncertainty_m3: carrierConcentrationSE,
    interpretation: "First-order propagation of the fitted slope standard uncertainty only; assumes current and thickness exact and excludes instrument, geometry, calibration and systematic uncertainties."
  };
}

/**
 * Adds leverage and internally studentised residual diagnostics.
 * Flags are prompts for inspection only; no observation is removed or down-weighted.
 */
export function diagnoseHallEffectRegression(fields, residuals, residualStandardError_V) {
  if (!Array.isArray(fields) || !Array.isArray(residuals) || fields.length !== residuals.length || fields.length < 3) {
    return { available: false, points: [], flags: [] };
  }
  const n = fields.length;
  const xBar = fields.reduce((a, b) => a + b, 0) / n;
  const sxx = fields.reduce((sum, x) => sum + (x - xBar) ** 2, 0);
  if (!(sxx > 0) || typeof residualStandardError_V !== "number" || !Number.isFinite(residualStandardError_V)) {
    return { available: false, points: [], flags: [] };
  }
  const threshold = 4 / n;
  const points = fields.map((field, index) => {
    const leverage = 1 / n + ((field - xBar) ** 2) / sxx;
    const denominator = residualStandardError_V * Math.sqrt(Math.max(0, 1 - leverage));
    const studentisedResidual = denominator > 0 ? residuals[index] / denominator : null;
    return { index, leverage, studentisedResidual };
  });
  const flags = [];
  if (n >= 5 && points.some(point => point.leverage > threshold)) {
    flags.push({ code: "HIGH_LEVERAGE_OBSERVATION", severity: "warning", message: "One or more observations have leverage above the exploratory 4/n threshold. Inspect the field range and measurement protocol; no point was removed." });
  }
  if (points.some(point => point.studentisedResidual !== null && Math.abs(point.studentisedResidual) > 3)) {
    flags.push({ code: "LARGE_STUDENTISED_RESIDUAL", severity: "warning", message: "One or more internally studentised residuals exceed magnitude 3. Inspect the observation and experimental record; this is not an automatic outlier rejection." });
  }
  return { available: true, method: "OLS-leverage-and-internally-studentised-residuals", threshold, points, flags };
}
