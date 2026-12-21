# PSC-VL 2.0 — Deterministic Hall Effect Analysis Engine

## Scope
The deterministic analysis module consumes one PSC-VL Hall Effect research record per observation. It does not call an AI model, alter source records, or change the experiment simulation.

## Supported analysis
- Validates platform and experiment identity, physical parameter ranges, Hall-voltage units and finite values.
- Requires constant current, sample thickness, carrier type and model version before pooling observations for one Hall-voltage versus magnetic-field fit.
- Performs ordinary least-squares regression of Hall voltage against magnetic field.
- Reports slope, intercept, R-squared, residuals and residual-based standard errors when at least three observations are available.
- Propagates the OLS slope standard error to fit-derived standard uncertainties for Hall coefficient and carrier concentration when residual degrees of freedom are available.
- Reports leverage and internally studentised-residual diagnostics as inspection prompts; observations are never automatically removed or down-weighted.
- Derives the Hall coefficient from slope × thickness / current and estimates carrier concentration from its magnitude under the single-carrier Drude assumption.
- Preserves and reports data provenance; mixed provenance is explicitly flagged.
- Classifies supplied uncertainty metadata as standard, expanded, resolution or bound.
- Converts expanded uncertainty to standard uncertainty only when a positive coverage factor is explicitly provided. Standard uncertainty values are accepted as supplied.
- Preserves unclassified legacy numeric uncertainty values but does not assume they are standard uncertainties.
- Reports per-observation uncertainty classification and dataset coverage. The current regression remains unweighted OLS.

## Uncertainty metadata contract
A measurement may retain its numeric `uncertainty` value and add an `uncertaintyMetadata` object:
- `kind: "standard"`: the numeric value is a standard uncertainty (standard deviation, conventionally k = 1).
- `kind: "expanded"`: the numeric value is expanded uncertainty and must include a positive `coverageFactor`; an optional `confidenceLevel` may document the stated coverage probability.
- `kind: "resolution"`: the numeric value describes instrument resolution. It is not converted to standard uncertainty automatically.
- `kind: "bound"`: the numeric value is a stated bound or maximum error. It is not converted automatically.
- Optional `distribution`, `source` and `notes` document the assumed distribution, origin and context.

A numeric uncertainty without metadata is classified as unclassified. Missing uncertainty remains missing. Neither is silently converted or assigned a probability distribution.

## Important limitations
- The current fit is unweighted. Supplied point uncertainties are not used as weights.
- Metadata classification is not a validation of the measurement instrument or calibration certificate.
- Expanded uncertainty is divided by its declared coverage factor only to obtain a standard uncertainty; this relies on the supplied coverage factor being appropriate for the stated uncertainty model.
- Resolution and bound values require an explicit probability model before they can be converted to standard uncertainty.
- Residual-based standard errors describe scatter about the fitted line; they are not a complete measurement-uncertainty budget.
- Propagated Hall-coefficient and carrier-concentration standard uncertainties use only the OLS slope standard error and treat current and thickness as exact. They exclude instrument, geometry, calibration and systematic contributions.
- The regression diagnostics are exploratory. The 4/n leverage threshold and magnitude-3 internally studentised-residual threshold are prompts for inspection, not formal outlier tests or grounds for automatic rejection.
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
Automated tests cover n-type and p-type sign, coefficient recovery, residual statistics, insufficient field variation, varying current, mixed provenance, unit errors, missing measurements, single-point limitations, fit-derived uncertainty propagation, regression diagnostics, uncertainty metadata validation and classification, adapter preservation and report integrity.
