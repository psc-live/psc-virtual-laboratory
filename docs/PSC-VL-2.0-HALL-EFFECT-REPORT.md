# PSC-VL 2.0 — Hall Effect Report Generator

## Purpose
The report generator converts source Hall Effect research records and the deterministic analysis-engine output into a structured report object and Markdown. It does not perform regression, recalculate scientific quantities, call an AI service or modify source records.

## Report contents
- Objective and single-carrier Drude model equation/assumptions.
- Per-observation carrier type, carrier concentration, current, magnetic field, sample thickness, Hall voltage, supplied uncertainty (if present), trial and provenance.
- Regression method, slope, intercept, R-squared, residual-based standard errors, exploratory leverage/residual diagnostics and fitted Hall coefficient when available.\n- First-order propagation of the OLS slope standard error to Hall-coefficient and carrier-concentration standard uncertainties.
- Per-observation uncertainty metadata and classification, including standard, expanded, resolution, bound and unclassified legacy values.
- Conditional inverse-variance weighted regression when all observations have positive standard uncertainties and explicitly normal distributions.
- Weighted-fit 95% confidence intervals for slope, intercept, Hall coefficient and carrier concentration, plus chi-squared diagnostics.
- Model-theoretical Hall coefficient and conditional carrier-concentration estimate from the analysis engine.
- Data-quality flags and uncertainty/model limitations.
- A bounded scientific conclusion only when the analysis engine returns `analysed`.

## Limited-analysis behaviour
If the engine returns `limited`, the report contains no regression or derived values and does not issue a scientific conclusion. It lists the data-quality flags and recommends resolving them before interpretation.

## Interpretation safeguards
- R-squared is described as the fraction of observed voltage variance explained by the fitted linear model, not as measurement accuracy or proof of the model.
- Residual-based standard errors are not presented as a complete uncertainty budget.\n- Propagated uncertainties include only fit scatter; current and thickness are treated as exact, and instrument, geometry, calibration and systematic contributions are excluded.\n- Regression diagnostic flags prompt manual inspection; no observation is automatically excluded or down-weighted.
- Expanded uncertainty is standardised only when a positive coverage factor is supplied. Resolution and bound values are not converted automatically.
- Weighted regression is used only when every observation meets the strict uncertainty criteria; otherwise the analysis falls back to ordinary unweighted least squares.
- Weighted-fit confidence intervals are normal-theory intervals conditional on independent normally distributed errors and correctly specified standard uncertainties. They are not Student-t intervals.
- Current and thickness are treated as exact in the transformed Hall coefficient and carrier-concentration intervals.
- Simulated data are explicitly labelled as model-generated, not physical-laboratory measurements.
- Carrier concentration remains conditional on the single-carrier Drude model and Hall factor equal to one.
- The report builder uses the analysis engine's output; it does not independently certify the model.

## API
```js
import { analyseHallEffect } from "../analysis/hall-effect-analysis.js";
import { buildHallEffectReport, hallEffectReportToMarkdown } from "./hall-effect-report.js";

const analysis = analyseHallEffect(records);
const report = buildHallEffectReport(records, analysis);
const markdown = hallEffectReportToMarkdown(report);
```

## Validation
Automated tests cover analysed and limited states, preservation of inputs, provenance warnings, report contents, invalid timestamps, mismatched record counts, and fit-derived uncertainty propagation.

## Dataset integrity
Each analysis point carries its source magnetic field, Hall voltage, trial, provenance, current, thickness, carrier concentration, carrier type and model version. Before building a report, the generator compares those values with the corresponding source record. A changed source record cannot silently be paired with stale analysis output.
