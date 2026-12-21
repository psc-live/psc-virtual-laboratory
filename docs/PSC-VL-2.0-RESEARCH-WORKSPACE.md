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

## Current boundary

This increment does not implement authentication, cloud sync, AI interpretation, or new physics calculations. It establishes the session contract and local persistence layer; the Research Workspace interface and user-facing import/export workflow are subsequent increments.
