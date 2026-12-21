# PSC-VL 2.0 — Hall Effect Report Generator

## Purpose
The report generator converts source Hall Effect research records and the deterministic analysis-engine output into a structured report object and Markdown. It does not perform regression, recalculate scientific quantities, call an AI service or modify source records.

## Report contents
- Objective and single-carrier Drude model equation/assumptions.
- Per-observation carrier type, carrier concentration, current, magnetic field, sample thickness, Hall voltage, supplied uncertainty (if present), trial and provenance.
- Regression method, slope, intercept, R-squared, residual-based standard errors and fitted Hall coefficient when available.
- Model-theoretical Hall coefficient and conditional carrier-concentration estimate from the analysis engine.
- Data-quality flags and uncertainty/model limitations.
- A bounded scientific conclusion only when the analysis engine returns `analysed`.

## Limited-analysis behaviour
If the engine returns `limited`, the report contains no regression or derived values and does not issue a scientific conclusion. It lists the data-quality flags and recommends resolving them before interpretation.

## Interpretation safeguards
- R-squared is described as the fraction of observed voltage variance explained by the fitted linear model, not as measurement accuracy or proof of the model.
- Residual-based standard errors are not presented as a complete uncertainty budget.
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
Automated tests cover analysed and limited states, preservation of inputs, provenance warnings, report contents, invalid timestamps and mismatched record counts.

## Dataset integrity
Each analysis point carries its source magnetic field, Hall voltage, trial, provenance, current, thickness, carrier concentration, carrier type and model version. Before building a report, the generator compares those values with the corresponding source record. A changed source record cannot silently be paired with stale analysis output.
