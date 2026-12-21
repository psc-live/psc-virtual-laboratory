import test from "node:test";
import assert from "node:assert/strict";
import { adaptFranckHertzRows, adaptNewtonsRingsRows, adaptOpticalFibreRows } from "../assets/js/research/featured-experiment-adapters.js";

test("Franck–Hertz adapter preserves recorded voltage, current and energy", () => {
  const [r] = adaptFranckHertzRows([{ v: 12.4, i: 31.2, e: 12.05, regime: "Repeated excitation" }]);
  assert.equal(r.experimentId, "franck-hertz");
  assert.deepEqual(r.measurements.map(m => m.value), [12.4, 31.2, 12.05]);
  assert.equal(r.measurements[1].unit, "uA");
});
test("Newton's-rings adapter preserves measured diameter and records its derived square", () => {
  const [r] = adaptNewtonsRingsRows([{ order: 5, lambda: 589, radius: 1, trueD: 3.432, measuredD: 3.43 }]);
  assert.equal(r.experimentId, "newtons-rings");
  assert.equal(r.measurements.find(m => m.variable === "diameterSquared").value, 3.43 ** 2);
});
test("optical-fibre adapter preserves link measurements and model components", () => {
  const [r] = adaptOpticalFibreRows([{ fibre: "smf", length: 5, wavelength: 1550, intrinsicAlpha: .2, pin: 1, pout: .5, radius: 30, bends: 2, connectorEach: .2, spliceEach: .05, propagationLoss: 1, bendingLoss: .01, connectorTotal: .4, spliceTotal: .1, loss: 1.51, linkAlpha: .302 }]);
  assert.equal(r.experimentId, "optical-fibre-attenuation");
  assert.equal(r.measurements.find(m => m.variable === "receivedPower").value, .5);
  assert.equal(r.parameters.propagationLoss_dB, 1);
});
test("adapters reject missing or non-finite source values", () => {
  assert.throws(() => adaptFranckHertzRows([{ v: NaN, i: 1, e: 1 }]), /finite number/);
});
