import test from "node:test";
import assert from "node:assert/strict";
import { propagateHallEffectFitUncertainty, diagnoseHallEffectRegression } from "../assets/js/analysis/hall-effect-uncertainty.js";

test("propagates OLS slope standard error to Hall coefficient and carrier concentration", () => {
  const result = propagateHallEffectFitUncertainty({
    slope_V_per_T: -2,
    slopeStandardError_V_per_T: 0.1
  }, { current_A: 0.01, thickness_m: 0.0005 });
  assert.equal(result.available, true);
  assert.ok(Math.abs(result.hallCoefficientStandardUncertainty_m3_C - 0.005) < 1e-14);
  assert.ok(result.carrierConcentrationStandardUncertainty_m3 > 0);
  assert.match(result.interpretation, /assumes current and thickness exact/);
});

test("does not claim propagated uncertainty without residual degrees of freedom", () => {
  const result = propagateHallEffectFitUncertainty({
    slope_V_per_T: -2,
    slopeStandardError_V_per_T: null
  }, { current_A: 0.01, thickness_m: 0.0005 });
  assert.equal(result.available, false);
});

test("rejects non-physical current and thickness", () => {
  assert.throws(() => propagateHallEffectFitUncertainty({
    slope_V_per_T: 1, slopeStandardError_V_per_T: 0.1
  }, { current_A: 0, thickness_m: 0.001 }), /positive/);
});

test("diagnostics preserve all observations and do not remove points", () => {
  const result = diagnoseHallEffectRegression([-2, -1, 1, 2, 3], [0, 0, 0, 0, 0], 1e-5);
  assert.equal(result.available, true);
  assert.equal(result.points.length, 5);
  assert.equal(result.points[0].index, 0);
  assert.ok(Array.isArray(result.flags));
});

test("diagnostics are unavailable for insufficient points", () => {
  const result = diagnoseHallEffectRegression([0, 1], [0, 0], 0.1);
  assert.equal(result.available, false);
});
