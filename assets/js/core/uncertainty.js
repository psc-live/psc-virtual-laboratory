/**
 * Explicit uncertainty metadata and classification for PSC-VL measurements.
 *
 * Numeric measurement.uncertainty remains the reported magnitude. Its meaning is
 * specified separately by uncertaintyMetadata.kind; unclassified legacy values
 * are preserved but never assumed to be standard uncertainties.
 */

const KINDS = new Set(["standard", "expanded", "resolution", "bound"]);
const DISTRIBUTIONS = new Set(["normal", "rectangular", "triangular", "unknown"]);

export function validateUncertaintyMetadata(value, metadata, label = "measurement") {
  if (value === undefined && metadata === undefined) return null;
  if (value === undefined) throw new TypeError(`${label} uncertainty metadata requires a numeric uncertainty value.`);
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} uncertainty must be finite and non-negative.`);
  }
  if (metadata === undefined || metadata === null) return null; // Legacy, unclassified value.
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError(`${label} uncertaintyMetadata must be an object.`);
  }
  if (!KINDS.has(metadata.kind)) {
    throw new RangeError(`${label} uncertaintyMetadata.kind must be standard, expanded, resolution or bound.`);
  }
  if (metadata.distribution !== undefined && !DISTRIBUTIONS.has(metadata.distribution)) {
    throw new RangeError(`${label} uncertaintyMetadata.distribution is not supported.`);
  }
  if (metadata.coverageFactor !== undefined &&
      (typeof metadata.coverageFactor !== "number" || !Number.isFinite(metadata.coverageFactor) || metadata.coverageFactor <= 0)) {
    throw new RangeError(`${label} coverageFactor must be finite and positive.`);
  }
  if (metadata.confidenceLevel !== undefined &&
      (typeof metadata.confidenceLevel !== "number" || !Number.isFinite(metadata.confidenceLevel) || metadata.confidenceLevel <= 0 || metadata.confidenceLevel >= 1)) {
    throw new RangeError(`${label} confidenceLevel must be between zero and one.`);
  }
  if (metadata.kind === "expanded" && !(metadata.coverageFactor > 0)) {
    throw new RangeError(`${label} expanded uncertainty requires a positive coverageFactor.`);
  }
  if (metadata.kind !== "expanded" && metadata.coverageFactor !== undefined) {
    throw new RangeError(`${label} coverageFactor is only valid for expanded uncertainty.`);
  }
  if (metadata.source !== undefined && (typeof metadata.source !== "string" || !metadata.source.trim())) {
    throw new TypeError(`${label} uncertainty source must be a non-empty string when supplied.`);
  }
  if (metadata.notes !== undefined && typeof metadata.notes !== "string") {
    throw new TypeError(`${label} uncertainty notes must be a string.`);
  }
  return structuredClone(metadata);
}

/**
 * Converts only declared standard uncertainty or expanded uncertainty with
 * an explicit coverage factor. Resolution/bound/unclassified values are not
 * converted because their probability model is not established.
 */
export function toStandardUncertainty(value, metadata) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  if (!metadata || typeof metadata !== "object") return null;
  if (metadata.kind === "standard") return value;
  if (metadata.kind === "expanded" &&
      typeof metadata.coverageFactor === "number" &&
      Number.isFinite(metadata.coverageFactor) && metadata.coverageFactor > 0) {
    return value / metadata.coverageFactor;
  }
  return null;
}

export function describeUncertainty(value, metadata) {
  if (value === undefined || value === null) return { status: "not-supplied", reportedValue: null, kind: null, standardUncertainty: null };
  if (!metadata) return { status: "unclassified", reportedValue: value, kind: "unclassified", standardUncertainty: null };
  const standardUncertainty = toStandardUncertainty(value, metadata);
  return {
    status: standardUncertainty === null ? "not-standardisable" : "standardisable",
    reportedValue: value,
    kind: metadata.kind,
    distribution: metadata.distribution ?? "not-specified",
    coverageFactor: metadata.coverageFactor ?? null,
    confidenceLevel: metadata.confidenceLevel ?? null,
    source: metadata.source ?? null,
    notes: metadata.notes ?? null,
    standardUncertainty
  };
}
