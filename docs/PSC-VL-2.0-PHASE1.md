# PSC Virtual Laboratory 2.0 — Phase 1 Foundation

## Status
Initial shared scientific-core modules have been added on the development branch
`psc-vl-2.0/phase-1-scientific-core`. The live `main` branch and existing
experiment pages have not been modified.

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

These modules are deliberately additive. Existing experiment pages are not yet
importing them. This avoids changing current scientific outputs before the
pilot integration is reviewed and verified.

The next integration target is Hall Effect. Its existing physical equations,
sign conventions, interface, and exported results must be preserved unless an
independent scientific review demonstrates a defect. The shared schema will
initially capture data alongside the existing workflow rather than replace it.

## Validation boundary

Passing utility tests establishes software behaviour for these shared helpers;
it does not establish that any experiment's physical model is correct. Each
experiment still requires model-specific checks: governing equations,
dimensional consistency, reference cases, boundary conditions, uncertainty
treatment, and agreement among displayed readings, tables, plots, and exports.

## Running the tests

With a current Node.js installation that supports ES modules:

```bash
node --test tests/core.test.mjs
```

No runtime or browser compatibility claim is made until the test suite and
integration checks have been executed in the target environment.
