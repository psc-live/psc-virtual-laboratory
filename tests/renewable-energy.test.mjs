import test from "node:test";
import assert from "node:assert/strict";
import { simulatePhotovoltaic, simulateWindTurbine, simulateSolarThermalCollector, simulateHybridSystem } from "../assets/js/renewable-energy/models.js";

test("PV model returns a bounded, physically ordered I-V and P-V curve", () => {
  const result = simulatePhotovoltaic({ irradiance: 1000, cellTemperatureC: 25 });
  assert.ok(result.isc > 0.6 && result.isc < 0.9);
  assert.ok(result.voc > 15 && result.voc < 25);
  assert.ok(result.pmax > 0 && result.pmax < result.isc * result.voc);
  assert.ok(result.efficiency > 8 && result.efficiency < 20, `Expected plausible module efficiency, received ${result.efficiency}%`);
  assert.ok(result.pmax < 20, `Expected output consistent with 0.09 m² active area, received ${result.pmax} W`);
  assert.ok(result.fillFactor > 0 && result.fillFactor < 1);
  assert.equal(result.curve.length, 121);
  assert.equal(result.curve[0].voltage, 0);
  assert.ok(result.curve.at(-1).voltage >= result.voc - 1e-8);
  assert.ok(result.curve.every(p => p.current >= 0 && p.power >= 0));
});

test("PV output responds to irradiance and temperature and handles darkness", () => {
  const low = simulatePhotovoltaic({ irradiance: 400, cellTemperatureC: 25 });
  const high = simulatePhotovoltaic({ irradiance: 1000, cellTemperatureC: 25 });
  const hot = simulatePhotovoltaic({ irradiance: 1000, cellTemperatureC: 55 });
  const larger = simulatePhotovoltaic({ irradiance: 1000, cellTemperatureC: 25, areaM2: 0.18 });
  const dark = simulatePhotovoltaic({ irradiance: 0 });
  assert.ok(high.isc > low.isc);
  assert.ok(high.pmax > low.pmax);
  assert.ok(larger.pmax > high.pmax * 1.7 && larger.pmax < high.pmax * 2.3);
  assert.ok(high.efficiency > 8 && high.efficiency < 20);
  assert.ok(larger.efficiency > 8 && larger.efficiency < 20);
  assert.ok(hot.voc < high.voc);
  assert.equal(dark.pmax, 0);
  assert.throws(() => simulatePhotovoltaic({ irradiance: -1 }), RangeError);
});

test("wind model enforces Betz limit and operating cut-outs", () => {
  const normal = simulateWindTurbine({ windSpeedMps: 8, tipSpeedRatio: 7.5 });
  const calm = simulateWindTurbine({ windSpeedMps: 0 });
  const storm = simulateWindTurbine({ windSpeedMps: 26 });
  assert.ok(normal.powerCoefficient <= 16 / 27);
  assert.ok(normal.electricalPowerW > 0);
  assert.equal(calm.electricalPowerW, 0);
  assert.equal(storm.electricalPowerW, 0);
});

test("solar thermal model obeys zero-input and energy-transfer limits", () => {
  const sunny = simulateSolarThermalCollector({ irradiance: 800, massFlowKgS: 0.02 });
  const dark = simulateSolarThermalCollector({ irradiance: 0 });
  const noFlow = simulateSolarThermalCollector({ irradiance: 800, massFlowKgS: 0 });
  assert.ok(sunny.usefulHeatW > 0);
  assert.ok(sunny.outletTemperatureC > 30);
  assert.ok(sunny.efficiency > 0 && sunny.efficiency <= 100);
  assert.equal(dark.usefulHeatW, 0);
  assert.equal(noFlow.outletTemperatureC, 30);
});

test("hybrid dispatch conserves hourly power disposition and respects battery bounds", () => {
  const result = simulateHybridSystem();
  assert.equal(result.rows.length, 24);
  assert.ok(result.rows.every(row => row.stateOfCharge >= 10 - 1e-8 && row.stateOfCharge <= 95 + 1e-8));
  assert.ok(result.renewableServedFraction >= 0 && result.renewableServedFraction <= 1);
  assert.ok(result.lossOfLoadEnergyFraction >= 0 && result.lossOfLoadEnergyFraction <= 1);
  assert.ok(result.totalRenewableKWh >= result.totalPvKWh);
  assert.ok(result.totalRenewableKWh >= result.totalWindKWh);
  for (const row of result.rows) {
    const supplied = row.generationKW + row.dischargeKW + row.unservedKW;
    const disposition = row.loadKW + row.chargeKW + row.curtailedKW;
    assert.ok(Math.abs(supplied - disposition) < 1e-8);
  }
});
