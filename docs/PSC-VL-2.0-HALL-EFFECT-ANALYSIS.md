# PSC-VL 2.0 — Deterministic Hall Effect Analysis Engine

## Scope
The deterministic analysis module consumes one PSC-VL Hall Effect research record per observation. It does not call an AI model, alter source records, or change the experiment simulation.

## Supported analysis
- Validates platform and experiment identity, physical parameter ranges, Hall-voltage units and finite values.
- Requires constant current, sample thickness, carrier type and model version before pooling observations for one Hall-voltage versus magnetic-field fit.
- Performs ordinary least-squares regression when uncertainty assumptions do not justify weighting.
- Performs inverse-variance weighted least-squares regression when at least three observations all have positive, standardisable Hall-voltage uncertainties and every uncertainty explicitly declares a normal distribution.
- Uses weights wᵢ = 1/uᵢ², where uᵢ is the supplied standard uncertainty. Expanded uncertainty is converted using its declared coverage factor before weighting.
- Reports slope, intercept, weighted or unweighted R-squared, residuals and the applicable standard uncertainties.
- For eligible weighted fits, reports chi-squared, degrees of freedom, reduced chi-squared, slope/intercept 95% normal-theory confidence intervals, and transformed intervals for Hall coefficient and carrier concentration.
- Propagates the OLS slope standard error to fit-derived standard uncertainties for Hall coefficient and carrier concentration when residual degrees of freedom are available.
- Reports leverage and internally studentised-residual diagnostics for OLS, or weighted leverage and standardised residual diagnostics for weighted fits. These are inspection prompts; observations are never automatically removed.
- Derives the Hall coefficient from slope × thickness / current and estimates carrier concentration from its magnitude under the single-carrier Drude assumption.
- Preserves and reports data provenance; mixed provenance is explicitly flagged.
- Classifies supplied uncertainty metadata as standard, expanded, resolution or bound.
- Converts expanded uncertainty to standard uncertainty only when a positive coverage factor is explicitly provided. Standard uncertainty values are accepted as supplied.
- Preserves unclassified legacy numeric uncertainty values but does not assume they are standard uncertainties.
- Reports per-observation uncertainty classification and dataset coverage. If any observation is missing, unclassified, zero-valued, or lacks an explicitly normal distribution, the engine falls back to unweighted OLS and records why.

## Uncertainty metadata contract
A measurement may retain its numeric `uncertainty` value and add an `uncertaintyMetadata` object:
- `kind: "standard"`: the numeric value is a standard uncertainty (standard deviation, conventionally k = 1).
- `kind: "expanded"`: the numeric value is expanded uncertainty and must include a positive `coverageFactor`; an optional `confidenceLevel` may document the stated coverage probability.
- `kind: "resolution"`: the numeric value describes instrument resolution. It is not converted to standard uncertainty automatically.
- `kind: "bound"`: the numeric value is a stated bound or maximum error. It is not converted automatically.
- Optional `distribution`, `source` and `notes` document the assumed distribution, origin and context.

A numeric uncertainty without metadata is classified as unclassified. Missing uncertainty remains missing. Neither is silently converted or assigned a probability distribution.

## Important limitations
- Weighted least squares treats supplied standard uncertainties as absolute, independent standard deviations and uses inverse-variance weights. It does not estimate a common residual scale factor.
- Weighted-fit confidence intervals use the normal-theory 1.95996 critical value (95%) and are conditional on independent normally distributed errors and correctly specified standard uncertainties. They are not Student-t intervals.
- Weighted-fit chi-squared and reduced chi-squared are model diagnostics. A reduced chi-squared far from one can indicate an incorrect uncertainty model, unmodelled systematics or model inadequacy.
- The fit uses Hall-voltage uncertainty only. Current and sample thickness are treated as exact in the derived Hall-coefficient and carrier-concentration intervals; parameter uncertainty propagation is not yet implemented.
- Metadata classification is not a validation of the measurement instrument or calibration certificate.
- Expanded uncertainty is divided by its declared coverage factor only to obtain a standard uncertainty; this relies on the supplied coverage factor being appropriate for the stated uncertainty model.
- Resolution and bound values require an explicit probability model before they can be converted to standard uncertainty.
- OLS residual-based standard errors describe scatter about the fitted line; they are not a complete measurement-uncertainty budget.
- If a weighted Hall-coefficient interval crosses zero, the transformed carrier-concentration interval is reported as unbounded rather than forcing a finite interval.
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
Automated tests cover n-type and p-type sign, coefficient recovery, residual statistics, insufficient field variation, varying current, mixed provenance, unit errors, missing measurements, single-point limitations, fit-derived uncertainty propagation, regression diagnostics, uncertainty metadata validation and classification, weighted-fit eligibility and OLS fallback, weighted confidence intervals, chi-squared reporting, adapter preservation and report integrity.
