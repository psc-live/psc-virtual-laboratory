/**
 * Deterministic Hall Effect report builder.
 * Consumes source records and the deterministic analysis result; performs no fitting.
 */

function finiteOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatNumber(value, significantDigits = 6) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Not available";
  return Number(value).toExponential(Math.max(0, significantDigits - 1));
}

function markdownCell(value) {
  return String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
}

function validateInputs(records, analysis) {
  if (!Array.isArray(records) || records.length === 0) throw new TypeError("At least one source record is required.");
  if (!analysis || analysis.experimentId !== "hall-effect") throw new TypeError("A Hall Effect analysis result is required.");
  if (!["analysed", "limited"].includes(analysis.status)) throw new RangeError("Analysis status must be analysed or limited.");
  if (analysis.observationCount !== records.length) throw new RangeError("Analysis observation count does not match source records.");
  if (analysis.status === "analysed" && (!analysis.fit || !analysis.derived)) {
    throw new TypeError("An analysed result must include regression and derived quantities.");
  }
  if (analysis.status === "limited" && (analysis.fit || analysis.derived)) {
    throw new TypeError("A limited result must not include fitted or derived quantities.");
  }
  if (!Array.isArray(analysis.points) || analysis.points.length !== records.length) {
    throw new RangeError("Analysis points do not match the source-record count.");
  }
  for (const [index, record] of records.entries()) {
    if (!record || record.platform !== "PSC-VL" || record.experimentId !== "hall-effect") {
      throw new TypeError(`Source record ${index + 1} is not a PSC-VL Hall Effect record.`);
    }
    const measurement = (record.measurements ?? []).find(item => item.variable === "hallVoltage");
    const point = analysis.points[index];
    if (!measurement || !point ||
        point.magneticField_T !== record.parameters?.magneticField_T ||
        point.hallVoltage_V !== measurement.value ||
        point.dataOrigin !== record.dataOrigin ||
        point.current_A !== record.parameters?.current_A ||
        point.thickness_m !== record.parameters?.thickness_m ||
        point.carrierConcentration_m3 !== record.parameters?.carrierConcentration_m3 ||
        point.carrierType !== record.parameters?.carrierType ||
        point.modelVersion !== record.modelVersion ||
        (point.trial ?? null) !== (measurement.trial ?? null) || JSON.stringify(point.uncertaintyMetadata ?? null) !== JSON.stringify(measurement.uncertaintyMetadata ?? null) || (point.voltageUncertainty_V ?? null) !== (measurement.uncertainty ?? null)) {
      throw new RangeError(`Analysis point ${index + 1} does not match its source record.`);
    }
  }
}

function buildSections(records, analysis) {
  const provenance = [...new Set(records.map(record => record.dataOrigin))];
  const modelVersions = [...new Set(records.map(record => record.modelVersion).filter(Boolean))];
  const observations = records.map((record, index) => {
    const p = record.parameters ?? {};
    const voltage = (record.measurements ?? []).find(item => item.variable === "hallVoltage");
    return {
      trial: voltage?.trial ?? index + 1,
      carrierType: p.carrierType ?? null,
      carrierConcentration_m3: finiteOrNull(p.carrierConcentration_m3),
      current_A: finiteOrNull(p.current_A),
      magneticField_T: finiteOrNull(p.magneticField_T),
      thickness_m: finiteOrNull(p.thickness_m),
      hallVoltage_V: finiteOrNull(voltage?.value),
      voltageUncertainty_V: finiteOrNull(voltage?.uncertainty),
      uncertaintyMetadata: voltage?.uncertaintyMetadata ?? null,
      uncertaintyAssessment: analysis.points[index]?.uncertaintyAssessment ?? null,
      dataOrigin: record.dataOrigin,
      timestamp: record.timestamp ?? null
    };
  });
  const flags = Array.isArray(analysis.dataQualityFlags) ? analysis.dataQualityFlags : [];
  const fit = analysis.status === "analysed" ? analysis.fit ?? null : null;
  const derived = analysis.status === "analysed" ? analysis.derived ?? null : null;
  return {
    reportVersion: "hall-effect-report-1.0.0",
    experimentId: "hall-effect",
    status: analysis.status,
    objective: "Determine the Hall-voltage response to magnetic field and estimate the Hall coefficient under the stated single-carrier model.",
    model: {
      name: "Single-carrier Drude Hall model",
      equation: "V_H = R_H I B / t",
      assumptions: analysis.assumptions ?? [],
      modelVersions
    },
    provenance: { categories: provenance, observationCount: records.length },
    observations,
    regression: fit ? {
      method: fit.method,
      independentVariable: fit.independentVariable,
      dependentVariable: fit.dependentVariable,
      pointCount: fit.pointCount,
      slope_V_per_T: finiteOrNull(fit.slope_V_per_T),
      intercept_V: finiteOrNull(fit.intercept_V),
      rSquared: finiteOrNull(fit.rSquared),
      residualStandardError_V: finiteOrNull(fit.residualStandardError_V),
      slopeStandardError_V_per_T: finiteOrNull(fit.slopeStandardError_V_per_T),
      interceptStandardUncertainty_V: finiteOrNull(fit.interceptStandardUncertainty_V),
      chiSquared: finiteOrNull(fit.chiSquared),
      degreesOfFreedom: finiteOrNull(fit.degreesOfFreedom),
      reducedChiSquared: finiteOrNull(fit.reducedChiSquared),
      confidenceLevel: finiteOrNull(fit.confidenceLevel),
      confidenceIntervalMethod: fit.confidenceIntervalMethod ?? null,
      slopeConfidenceInterval95_V_per_T: fit.slopeConfidenceInterval95_V_per_T ?? null,
      interceptConfidenceInterval95_V: fit.interceptConfidenceInterval95_V ?? null,
      diagnostics: fit.diagnostics ?? null,
      residuals_V: Array.isArray(fit.residuals_V) ? fit.residuals_V : []
    } : null,
    derived: derived ? {
      hallCoefficient_m3_C: finiteOrNull(derived.hallCoefficient_m3_C),
      theoreticalHallCoefficient_m3_C: finiteOrNull(derived.theoreticalHallCoefficient_m3_C),
      carrierConcentrationFromFit_m3: finiteOrNull(derived.carrierConcentrationFromFit_m3),
      signConsistentWithConfiguredCarrier: derived.signConsistentWithConfiguredCarrier ?? null,
      fitUncertainty: derived.fitUncertainty ?? null,
      hallCoefficientConfidenceInterval95_m3_C: derived.hallCoefficientConfidenceInterval95_m3_C ?? null,
      carrierConcentrationConfidenceInterval95_m3: derived.carrierConcentrationConfidenceInterval95_m3 ?? null,
      carrierConcentrationIntervalUnbounded: derived.carrierConcentrationIntervalUnbounded ?? false,
      uncertaintyAssessment: derived.uncertaintyAssessment ?? null
    } : null,
    dataQualityFlags: flags,
    uncertaintyAndLimitations: [
      "Weighted least squares is used only when every observation has a positive standard uncertainty and an explicitly normal distribution; otherwise the analysis falls back to ordinary unweighted least squares.",
      "Weighted-fit 95% intervals use a normal-theory known-standard-uncertainty approximation and assume independent normally distributed errors and correctly specified standard uncertainties.",
      "Weighted-fit chi-squared diagnostics are conditional on the supplied uncertainty model; a reduced chi-squared far from one may indicate model mismatch or misestimated uncertainties.",
      "The propagated Hall-coefficient and carrier-concentration standard uncertainties use only the OLS slope standard error, treating current and thickness as exact.",
      "These regression-derived uncertainties exclude instrument, geometry, calibration and systematic contributions; they are not a complete measurement-uncertainty budget.",
      "Leverage and internally studentised-residual flags are exploratory prompts for inspection; no observations are automatically removed or down-weighted.",
      "Numeric uncertainty values without explicit metadata are preserved as unclassified and are not assumed to be standard uncertainties.",
      "Expanded uncertainty is converted to standard uncertainty only when a positive coverage factor is explicitly supplied. Resolution and bound values are not converted without an explicit probability model.",
      "Uncertainty metadata is classified for transparency only; the current regression remains unweighted OLS.",
      "No measurement uncertainty is inferred when it was not supplied.",
      "Carrier concentration inferred from the fitted Hall coefficient is conditional on a single dominant carrier and Hall factor equal to one.",
      "Simulated observations are model-generated and must not be described as measurements from a physical laboratory."
    ],
    conclusion: analysis.status === "analysed"
      ? "Within the stated single-carrier model and the recorded data conditions, the fitted Hall-voltage response and derived Hall coefficient are reported above. This result is a model-based analysis, not independent experimental validation."
      : null
  };
}

export function buildHallEffectReport(records, analysis, options = {}) {
  validateInputs(records, analysis);
  const report = buildSections(records, analysis);
  report.generatedAt = options.generatedAt ?? new Date().toISOString();
  if (typeof report.generatedAt !== "string" || !Number.isFinite(Date.parse(report.generatedAt))) {
    throw new TypeError("generatedAt must be a valid date-time string.");
  }
  return report;
}

export function hallEffectReportToMarkdown(report) {
  if (!report || report.reportVersion !== "hall-effect-report-1.0.0") {
    throw new TypeError("A PSC-VL Hall Effect report object is required.");
  }
  const lines = [
    "# PSC Virtual Laboratory — Hall Effect Analysis Report",
    "",
    `- **Report version:** ${report.reportVersion}`,
    `- **Generated:** ${report.generatedAt}`,
    `- **Analysis status:** ${report.status}`,
    "",
    "## Objective",
    report.objective,
    "",
    "## Model and assumptions",
    `Model: ${report.model.name}`,
    "",
    `\\[${report.model.equation}\\]`,
    "",
    ...report.model.assumptions.map(item => `- ${item}`),
    "",
    "## Data provenance",
    `- Origins: ${report.provenance.categories.join(", ") || "Not available"}`,
    `- Observations: ${report.provenance.observationCount}`,
    `- Model versions: ${report.model.modelVersions.join(", ") || "Not available"}`,
    "",
    "## Observation table",
    "| Trial | Carrier | Concentration (m⁻³) | Current (A) | Field (T) | Thickness (m) | Hall voltage (V) | Supplied uncertainty (V) | Origin |",
    "|---:|---|---:|---:|---:|---:|---:|---:|---|",
    ...report.observations.map(row => `| ${markdownCell(row.trial)} | ${markdownCell(row.carrierType ?? "Not available")} | ${formatNumber(row.carrierConcentration_m3)} | ${formatNumber(row.current_A)} | ${formatNumber(row.magneticField_T)} | ${formatNumber(row.thickness_m)} | ${formatNumber(row.hallVoltage_V)} | ${formatNumber(row.voltageUncertainty_V)} | ${markdownCell(row.dataOrigin)} |`),
    "",
    "## Regression and derived quantities"
  ];
  if (report.regression) {
    lines.push(
      `- Method: ${report.regression.method}`,
      `- Slope: ${formatNumber(report.regression.slope_V_per_T)} V/T`,
      `- Intercept: ${formatNumber(report.regression.intercept_V)} V`,
      `- R²: ${formatNumber(report.regression.rSquared)} (fraction of observed voltage variance explained by this linear fit)`,
      `- Residual standard error: ${formatNumber(report.regression.residualStandardError_V)} V`,
      `- Slope standard uncertainty: ${formatNumber(report.regression.slopeStandardError_V_per_T)} V/T`,
      ...(report.regression.slopeConfidenceInterval95_V_per_T ? [
        "- Slope 95% confidence interval: [" + formatNumber(report.regression.slopeConfidenceInterval95_V_per_T[0]) + ", " + formatNumber(report.regression.slopeConfidenceInterval95_V_per_T[1]) + "] V/T",
        "- Intercept 95% confidence interval: [" + formatNumber(report.regression.interceptConfidenceInterval95_V?.[0]) + ", " + formatNumber(report.regression.interceptConfidenceInterval95_V?.[1]) + "] V",
        "- Chi-squared / degrees of freedom: " + formatNumber(report.regression.chiSquared) + " / " + report.regression.degreesOfFreedom,
        "- Reduced chi-squared: " + formatNumber(report.regression.reducedChiSquared),
        "- Hall coefficient 95% interval: [" + formatNumber(report.derived?.hallCoefficientConfidenceInterval95_m3_C?.[0]) + ", " + formatNumber(report.derived?.hallCoefficientConfidenceInterval95_m3_C?.[1]) + "] m³/C",
        "- Carrier concentration 95% interval: " + (report.derived?.carrierConcentrationIntervalUnbounded ? "Unbounded because the Hall-coefficient interval crosses zero" : "[" + formatNumber(report.derived?.carrierConcentrationConfidenceInterval95_m3?.[0]) + ", " + formatNumber(report.derived?.carrierConcentrationConfidenceInterval95_m3?.[1]) + "] m⁻³")
      ] : []),
      `- Fitted Hall coefficient standard uncertainty (fit-derived only): ${formatNumber(report.derived?.fitUncertainty?.hallCoefficientStandardUncertainty_m3_C)} m³/C`,
      `- Carrier concentration standard uncertainty (fit-derived only): ${formatNumber(report.derived?.fitUncertainty?.carrierConcentrationStandardUncertainty_m3)} m⁻³`,
      `- Fitted Hall coefficient: ${formatNumber(report.derived?.hallCoefficient_m3_C)} m³/C`,
      `- Model theoretical Hall coefficient: ${formatNumber(report.derived?.theoreticalHallCoefficient_m3_C)} m³/C`,
      `- Carrier concentration inferred from fit: ${formatNumber(report.derived?.carrierConcentrationFromFit_m3)} m⁻³`,
      `- Sign consistent with configured carrier: ${report.derived?.signConsistentWithConfiguredCarrier ?? "Not available"}`
    );
  } else {
    lines.push("A regression was not produced because the analysis status is limited. No fitted or derived scientific conclusion is reported.");
  }
  lines.push("", "## Data-quality flags");
  if (report.dataQualityFlags.length) {
    for (const flag of report.dataQualityFlags) lines.push(`- **${flag.severity} — ${flag.code}:** ${flag.message}`);
  } else {
    lines.push("No data-quality flags were returned by the analysis engine.");
  }
  lines.push("", "## Uncertainty and limitations", ...report.uncertaintyAndLimitations.map(item => `- ${item}`), "");
  lines.push("## Scientific conclusion", report.conclusion ?? "No scientific conclusion is issued because the analysis is limited. Resolve the reported data-quality conditions and repeat the analysis.", "");
  lines.push("---", "Generated by the deterministic PSC-VL Hall Effect report builder. This report does not constitute independent physical-model certification.", "");
  return lines.join("\n");
}
