/**
 * PSC Virtual Laboratory — shared validation primitives.
 * These helpers validate data shape and numerical integrity; they do not
 * certify the physical correctness of an experiment-specific model.
 */
export function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function assertFiniteNumber(value, label = "Value") {
  if (!isFiniteNumber(value)) throw new TypeError(`${label} must be a finite number.`);
  return value;
}

export function assertPositive(value, label = "Value", allowZero = false) {
  assertFiniteNumber(value, label);
  if (allowZero ? value < 0 : value <= 0) {
    throw new RangeError(`${label} must be ${allowZero ? "non-negative" : "positive"}.`);
  }
  return value;
}

export function assertInRange(value, min, max, label = "Value") {
  assertFiniteNumber(value, label);
  assertFiniteNumber(min, "Minimum");
  assertFiniteNumber(max, "Maximum");
  if (min > max) throw new RangeError("Minimum cannot exceed maximum.");
  if (value < min || value > max) throw new RangeError(`${label} is outside the allowed range.`);
  return value;
}

export function validateNumericSeries(values, options = {}) {
  const { minLength = 1, allowEmpty = false } = options;
  if (!Array.isArray(values)) return { valid: false, errors: ["Series must be an array."] };
  const errors = [];
  if (!allowEmpty && values.length < minLength) errors.push(`At least ${minLength} values are required.`);
  values.forEach((value, index) => {
    if (!isFiniteNumber(value)) errors.push(`Item ${index} is not a finite number.`);
  });
  return { valid: errors.length === 0, errors };
}
