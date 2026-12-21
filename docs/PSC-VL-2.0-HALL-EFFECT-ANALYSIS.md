# PSC-VL 2.0 — Deterministic Hall Effect Analysis Engine

## Scope
The first deterministic analysis module consumes one PSC-VL Hall Effect research record per observation. It does not call an AI model, alter records, or change the experiment simulation.

## Supported analysis
- Validates platform and experiment identity, physical parameter ranges, Hall-voltage units and finite values.
- Requires constant current, sample thickness, carrier type and model version before pooling observations for one Hall-voltage versus magnetic-field fit.
- Performs ordinary least-squares regression of Hall voltage against magnetic field.
- Reports slope, intercept, R-squared, residuals and residual-based standard errors when at least three observations are available.
- Derives the Hall coefficient from slope × thickness / current and estimates carrier concentration from its magnitude under the single-carrier Drude assumption.
- Compares the fitted sign with the configured carrier type.
- Preserves and reports data provenance; mixed provenance is explicitly flagged.
- Refuses to pool records when blocking conditions are found.

## Important limitations
- This is an unweighted fit. Supplied point uncertainties are retained in output but are not yet used as weights.
- Residual-based standard errors describe scatter about the fitted line; they are not a complete measurement-uncertainty budget.
- No uncertainty is fabricated when input uncertainty is absent.
- The inferred concentration is conditional on the single-carrier model and Hall factor equal to one.
- A linear fit is not proof that a real material follows the assumed model.
- At least two distinct field values are required for a slope; at least three points are required for residual-based standard errors.
- Mixed provenance is allowed for inspection but flagged. It should not be treated as a homogeneous experimental dataset.

## Use
```js
import { analyseHallEffect } from "../../assets/js/analysis/hall-effect-analysis.js";
const result = analyseHallEffect(records);
```

## Validation
Automated tests cover n-type and p-type sign, coefficient recovery, residual statistics, insufficient field variation, varying current, mixed provenance, unit errors, missing measurements and single-point limitations.
