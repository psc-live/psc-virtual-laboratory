/**
 * PSC Virtual Laboratory — shared units core.
 * Version: 2.0.0
 * Scope: explicit, dimension-checked conversions only.
 * No experiment model or displayed result is modified by this module.
 */
export const UNIT_DEFINITIONS = Object.freeze({
  "1": { dimension: "dimensionless", scale: 1, offset: 0 },
  m: { dimension: "length", scale: 1, offset: 0 },
  cm: { dimension: "length", scale: 1e-2, offset: 0 },
  mm: { dimension: "length", scale: 1e-3, offset: 0 },
  um: { dimension: "length", scale: 1e-6, offset: 0 },
  nm: { dimension: "length", scale: 1e-9, offset: 0 },
  s: { dimension: "time", scale: 1, offset: 0 },
  ms: { dimension: "time", scale: 1e-3, offset: 0 },
  us: { dimension: "time", scale: 1e-6, offset: 0 },
  min: { dimension: "time", scale: 60, offset: 0 },
  h: { dimension: "time", scale: 3600, offset: 0 },
  kg: { dimension: "mass", scale: 1, offset: 0 },
  g: { dimension: "mass", scale: 1e-3, offset: 0 },
  A: { dimension: "electric_current", scale: 1, offset: 0 },
  mA: { dimension: "electric_current", scale: 1e-3, offset: 0 },
  uA: { dimension: "electric_current", scale: 1e-6, offset: 0 },
  V: { dimension: "electric_potential", scale: 1, offset: 0 },
  mV: { dimension: "electric_potential", scale: 1e-3, offset: 0 },
  uV: { dimension: "electric_potential", scale: 1e-6, offset: 0 },
  ohm: { dimension: "resistance", scale: 1, offset: 0 },
  kohm: { dimension: "resistance", scale: 1e3, offset: 0 },
  Mohm: { dimension: "resistance", scale: 1e6, offset: 0 },
  T: { dimension: "magnetic_flux_density", scale: 1, offset: 0 },
  mT: { dimension: "magnetic_flux_density", scale: 1e-3, offset: 0 },
  uT: { dimension: "magnetic_flux_density", scale: 1e-6, offset: 0 },
  Hz: { dimension: "frequency", scale: 1, offset: 0 },
  kHz: { dimension: "frequency", scale: 1e3, offset: 0 },
  MHz: { dimension: "frequency", scale: 1e6, offset: 0 },
  K: { dimension: "temperature", scale: 1, offset: 0 },
  degC: { dimension: "temperature", scale: 1, offset: 273.15 }
});

export function convert(value, fromUnit, toUnit) {
  if (!Number.isFinite(value)) throw new TypeError("Value must be a finite number.");
  const from = UNIT_DEFINITIONS[fromUnit];
  const to = UNIT_DEFINITIONS[toUnit];
  if (!from || !to) throw new RangeError("Unknown unit.");
  if (from.dimension !== to.dimension) {
    throw new RangeError(`Incompatible units: ${fromUnit} and ${toUnit}.`);
  }
  const baseValue = value * from.scale + from.offset;
  return (baseValue - to.offset) / to.scale;
}

export function getUnitDimension(unit) {
  const definition = UNIT_DEFINITIONS[unit];
  if (!definition) throw new RangeError("Unknown unit.");
  return definition.dimension;
}
