# PSC-VL 2.0 — Scientific AI Input–Output Architecture

## Demonstrator
The first demonstrator is the Hall Effect Scientific Analysis Assistant. This document defines the boundary between deterministic scientific computation and generative interpretation. It does not connect a paid AI API.

## Trust boundary and processing sequence
1. The experiment interface and existing Hall Effect model produce the record.
2. The adapter captures model state, parameters, measurements, model version, data origin and validation metadata.
3. A deterministic gate validates required fields, finite values, physical parameter bounds, units and provenance.
4. A deterministic analysis stage calculates any derived quantities and data-quality flags. It remains the authority for numerical results.
5. Only validated record data and deterministic analysis summaries may be passed to an AI interpreter.
6. The interpreter returns the structured output defined by `scientific-ai/contracts/hall-effect-output.schema.json`.
7. A validator checks the response shape and ensures that every numerical claim can be traced to the supplied record or deterministic analysis.
8. The UI presents interpretation separately from observations, calculations and validation results.

## Input contract
The input schema is `scientific-ai/contracts/hall-effect-input.schema.json`. It requires:
- PSC-VL platform and experiment identity.
- Model and schema versions, timestamp and data origin.
- Carrier type, concentration, current, magnetic field and sample thickness.
- Measurements with explicit values and units.
- Existing analysis and validation metadata.

Data origin must remain one of `simulation`, `manual` or `imported`. It must never be inferred or changed by the AI.

## Output contract
The output schema requires:
- concise summary;
- observed trends;
- comparison with theoretical expectations;
- physical interpretation;
- model limitations;
- data-quality flags;
- uncertainty caveats;
- unsupported inferences;
- provenance statement.

The interpreter must distinguish observation from explanation. It must not state that simulated data are laboratory measurements.

## Refusal and limitation rules
The AI layer must refuse a scientific conclusion, or return a limited interpretation, when:
- required metadata, units or provenance are missing or ambiguous;
- any input value is non-finite or violates a physical constraint;
- records mix incompatible model versions or conditions without an explicit comparison protocol;
- sign behaviour is internally inconsistent and cannot be explained from the supplied field/carrier configuration;
- the dataset is too small to support a trend, fit, statistical claim or uncertainty estimate;
- measurement uncertainty is absent but a quantitative confidence claim is requested;
- a requested material property cannot be uniquely inferred from the supplied variables.

No trend should be claimed from one observation. No statistical fit should be presented without sufficient independent data and a stated method. No uncertainty should be fabricated.

## Deterministic versus generative responsibilities
**Deterministic layer:** equation evaluation, unit checks, regression, uncertainty propagation, range checks, sign checks, numerical values and data provenance.

**AI layer:** explain already-computed results, describe physical meaning, identify caveats, suggest follow-up measurements and generate readable reports. It may not alter source data or invent calculated values.

## Hall Effect model scope
The current pilot adapter labels the model `single-carrier-drude-1.0` and records assumptions: one dominant carrier type, uniform current density, uniform perpendicular magnetic field, and Hall factor equal to one. Interpretation must state these limitations and must not overclaim for multi-carrier, anisotropic or complex materials.

## Validation status
The current work defines contracts and tests basic record gating. It is not yet a deployed AI service, does not validate all output semantics, and does not certify the Hall model against physical laboratory measurements. The next engineering step is to implement deterministic analysis functions and adversarial output checks before connecting any AI model.
