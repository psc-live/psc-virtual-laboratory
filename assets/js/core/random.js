/**
 * PSC Virtual Laboratory — deterministic pseudo-random number generator.
 * Mulberry32 is intended for reproducible simulation noise, not cryptography.
 */
export function createSeededRandom(seed) {
  if (!Number.isInteger(seed)) throw new TypeError("Seed must be an integer.");
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandomMetadata(seed, algorithm = "mulberry32") {
  if (!Number.isInteger(seed)) throw new TypeError("Seed must be an integer.");
  if (algorithm !== "mulberry32") throw new RangeError("Unsupported RNG algorithm.");
  return Object.freeze({ algorithm, seed: seed >>> 0, reproducible: true });
}
