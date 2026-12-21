# PSC-VL 2.1 — Multi-Experiment Research Workspace

## Phase 1: Common research integration framework

This increment establishes a central registry for the four Featured Experiments:

- Hall Effect in Materials (`hall-effect`)
- Franck–Hertz Experiment (`franck-hertz`)
- Newton's Rings (`newtons-rings`)
- Attenuation and Losses in Optical Fibre (`optical-fibre-attenuation`)

The registry defines stable experiment IDs, display metadata, analysis identifiers and canonical measurement names/units. `createRegisteredResearchRecord` delegates record construction to the existing PSC-VL data schema and rejects unregistered variables or unit mismatches.

## Scientific integrity rules

1. A session remains bound to exactly one experiment.
2. Source values, parameters, timestamp and data provenance must be preserved.
3. No unit conversion, uncertainty estimation, observation synthesis or scientific fit is performed by the registry.
4. Experiment-specific analysis must be implemented and validated separately.
5. A registry entry does not mean an experiment adapter or analysis workflow is already connected to the live UI.

## Next increments

- Implement and test one record adapter per experiment.
- Add experiment-aware Research Workspace session creation and data presentation.
- Implement independent deterministic analysis/report modules.
- Integrate experiment pages with explicit transfer actions.
- Validate browser workflows, export/import, mobile layout and scientific reference cases before merge.

## Browser integration coverage
Playwright coverage now exercises record export from Franck–Hertz, Newton's Rings and Optical Fibre Attenuation, followed by Research Workspace import, record inspection, CSV export and the non-Hall analysis guard in desktop and mobile Chromium projects.
