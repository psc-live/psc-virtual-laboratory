# PSC Virtual Laboratory 2.0 — Phase 1 Foundation

## Status
Initial shared scientific-core modules and the additive Hall Effect pilot integration
are on the development branch `psc-vl-2.0/phase-1-scientific-core`. The live
`main` branch has not been modified.

## Modules added

- `assets/js/core/units.js`: explicit unit conversion and dimension checks.
- `assets/js/core/random.js`: deterministic Mulberry32 random streams and
  reproducibility metadata. This is for simulation reproducibility, not security.
- `assets/js/core/validation.js`: reusable finite-number, range, positivity,
  and numeric-series validation.
- `assets/js/experiment/data-schema.js`: versioned experiment records with
  provenance (simulation, manual, or imported), parameters, measurements,
  uncertainty, analysis, random metadata, and validation status.
- `tests/core.test.mjs`: Node test coverage for the initial shared modules.

## Integration policy

Integration is deliberately additive. The Hall Effect page imports the adapter
and adds a JSON research-record export alongside the existing observation table
and CSV export. The existing physical equations and sign conventions are not
replaced. Each recorded observation is captured in both the existing in-memory
row collection and the versioned research-record structure.

The Hall Effect integration is a pilot, not a certification of the physical
model or a completed browser-compatibility review. The JSON record identifies
the single-carrier Drude assumptions and records simulated data provenance.

## Validation boundary

Passing utility tests establishes software behaviour for these shared helpers;
it does not establish that any experiment's physical model is correct. Each
experiment still requires model-specific checks: governing equations,
dimensional consistency, reference cases, boundary conditions, uncertainty
treatment, and agreement among displayed readings, tables, plots, and exports.

## Running the tests

With a current Node.js installation that supports ES modules:

```bash
npm test
```

No runtime or browser compatibility claim is made until the test suite and
integration checks have been executed in the target environment.
