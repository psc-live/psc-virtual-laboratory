# PSC-VL 2.0 — Research Workspace Session Foundation

## Purpose

The first Phase 2 increment defines a portable, versioned research session for one PSC-VL experiment. It establishes data integrity and provenance before introducing browser persistence or a workspace interface.

## Session contract

A session contains:
- PSC-VL platform and workspace/schema versions.
- A stable session identifier and one experiment identifier.
- Research metadata: title, objective and notes.
- Creation and update timestamps.
- An ordered collection of original PSC-VL experiment records.

A session is intentionally scoped to one experiment. Records from different experiments must be placed in separate sessions so that analyses cannot accidentally pool incompatible data.

## Data integrity rules

- Import requires valid JSON and the exact supported workspace schema version.
- Every record must identify PSC-VL, an experiment, a source schema version, timestamp and provenance.
- Provenance is one of `simulation`, `manual` or `imported`.
- Measurement values must be finite numbers with explicit units; supplied uncertainties must be finite and non-negative.
- Source records are copied, not modified. Their values, units, model versions, parameters, analysis metadata, validation metadata and provenance are retained.
- No automatic unit conversion, field renaming, missing-value repair or scientific recalculation occurs during import/export.
- Unsupported or malformed records are rejected with an error rather than silently repaired.

## API

```js
import {
  createResearchSession,
  addRecordsToSession,
  exportResearchSession,
  importResearchSession,
  validateResearchSession
} from "./research-session.js";
```

Create a session, add validated PSC-VL records, and export/import JSON. The functions are pure with respect to their inputs: they return detached session objects and do not mutate source records.

## Browser-local persistence

The `indexeddb-session-store.js` module provides an explicit browser-local persistence adapter:
- Stores validated sessions in IndexedDB under a versioned database and object store.
- Supports save, get, list (optionally filtered by experiment), delete and close.
- Preserves the session object and its source records without scientific recalculation.
- Does not send data to a server, create an account, or silently fall back to another storage mechanism.
- Rejects use when IndexedDB is unavailable or the database upgrade is blocked.

The browser regression suite checks persistence across a page reload, provenance preservation, experiment filtering and deletion.

## Research Workspace interface

The `research/` page provides the first working UI:
- Create a Hall Effect research session with a title and objective.
- Open locally saved sessions.
- Import PSC-VL research-record JSON into the active session.
- Restore a versioned Research Workspace session backup.
- Export a portable session backup.
- Run the deterministic Hall Effect analysis and export Markdown or JSON reports.
- Display record count and provenance categories.

Imports are rejected if their schema, experiment identity, units, values or provenance do not pass validation. Record import appends original records; it does not relabel simulated data as manual data.

## Current boundary

This increment does not implement authentication, cloud sync, AI interpretation, or new physics calculations. The first interface supports the Hall Effect pilot only. Other experiments require validated adapters and analysis contracts before they can be added.


## Research Data Studio

The Hall Effect Research Data Studio is a presentation layer over the saved session records:
- Observation table with trial, magnetic field, Hall voltage, supplied uncertainty, provenance and timestamp.
- Text search and provenance filtering.
- Numeric/text sorting without changing stored record order.
- Hall-voltage versus magnetic-field SVG plot.
- Vertical error bars only for uncertainties explicitly supplied with a record.
- Optional ordinary least-squares line only after the deterministic analysis engine returns an analysed result.
- CSV export of the currently visible (filtered/sorted) observations.

The plot and table do not perform a second fit or infer uncertainty. The analysis engine remains the sole source of regression values. Filtering affects the view only; the scientific analysis and full-session report use the complete saved session.