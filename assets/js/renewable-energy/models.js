/**
 * Deterministic scientific models for PSC-VL Renewable Energy Systems Laboratory.
 * These are educational engineering models; assumptions and operating limits are
 * deliberately explicit in each function's returned metadata.
 */

const finite = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(`${name} must be a finite number.`);
  return number;
};
const positive = (value, name, allowZero = false) => {
  const number = finite(value, name);
  if (allowZero ? number < 0 : number <= 0) throw new RangeError(`${name} must be ${allowZero ? "non-negative" : "greater than zero"}.`);
  return number;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Solve f(x)=0 for a monotonically decreasing function on [lo, hi]. */
function bisectDecreasing(fn, lo, hi, iterations = 90) {
  let flo = fn(lo), fhi = fn(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo < 0 || fhi > 0) return null;
  for (let i = 0; i < iterations; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (!Number.isFinite(fm)) return null;
    if (Math.abs(fm) < 1e-11) return mid;
    if (fm > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const PV_DEFAULTS = Object.freeze({
  iscRef: 5.2, vocRef: 21.6, irradianceRef: 1000, temperatureRefC: 25,
  alphaIsc: 0.0005, seriesResistance: 0.32, shuntResistance: 280,
  idealityFactor: 1.25, seriesCells: 36, bandGapEv: 1.12, areaM2: 0.09, referenceAreaM2: 0.65
});

/**
 * Single-diode PV model. Current is solved implicitly for each sampled voltage.
 * IscRef/VocRef are illustrative module-level reference values for a 0.65 m² reference module, not a product datasheet.
 */
export function simulatePhotovoltaic(input = {}) {
  const p = { ...PV_DEFAULTS, ...input };
  const G = positive(p.irradiance, "Irradiance", true);
  const tempC = finite(p.cellTemperatureC ?? p.temperatureC ?? 25, "Cell temperature");
  const area = positive(p.areaM2, "Active area");
  const areaRatio = area / positive(p.referenceAreaM2, "Reference active area");
  const iscRef = positive(p.iscRef, "Reference short-circuit current") * areaRatio;
  const vocRef = positive(p.vocRef, "Reference open-circuit voltage");
  const rs = positive(p.seriesResistance, "Series resistance", true) / areaRatio;
  const rsh = positive(p.shuntResistance, "Shunt resistance") / areaRatio;
  const n = positive(p.idealityFactor, "Ideality factor");
  const ns = positive(p.seriesCells, "Series cell count");
  if (G === 0) return { isc: 0, voc: 0, pmax: 0, vmp: 0, imp: 0, fillFactor: 0, efficiency: 0, curve: [{ voltage: 0, current: 0, power: 0 }], assumptions: "Single-diode model; zero irradiance gives zero output." };

  const q = 1.602176634e-19, k = 1.380649e-23;
  const tRef = p.temperatureRefC + 273.15, t = tempC + 273.15;
  if (t <= 0) throw new RangeError("Cell temperature must be above absolute zero.");
  const vtRef = k * tRef / q, vt = k * t / q;
  const aRef = n * ns * vtRef, a = n * ns * vt;
  const iphRef = iscRef * (1 + rs / rsh);
  const i0Ref = Math.max(1e-15, (iphRef - vocRef / rsh) / Math.expm1(vocRef / aRef));
  const iph = Math.max(0, iscRef * (G / p.irradianceRef) * (1 + p.alphaIsc * (tempC - p.temperatureRefC)));
  const eg = positive(p.bandGapEv, "Band gap energy") * q;
  const i0 = i0Ref * Math.pow(t / tRef, 3) * Math.exp(clamp(eg / k * (1 / tRef - 1 / t), -80, 80));
  const diodeCurrent = (voltage, current) => {
    const junctionVoltage = voltage + current * rs;
    const exponent = clamp(junctionVoltage / a, -80, 80);
    return iph - i0 * Math.expm1(exponent) - junctionVoltage / rsh - current;
  };
  const isc = bisectDecreasing(current => diodeCurrent(0, current), 0, Math.max(iph * 1.05, 1e-9)) ?? 0;
  const vocUpper = Math.max(vocRef * 1.5, 1);
  const voc = bisectDecreasing(voltage => diodeCurrent(voltage, 0), 0, vocUpper) ?? 0;
  const points = 121;
  const curve = [];
  for (let i = 0; i < points; i += 1) {
    const voltage = voc * i / (points - 1);
    const current = bisectDecreasing(value => diodeCurrent(voltage, value), 0, Math.max(iph * 1.05, 1e-9)) ?? 0;
    curve.push({ voltage, current, power: voltage * current });
  }
  const peak = curve.reduce((best, point) => point.power > best.power ? point : best, curve[0]);
  return {
    isc, voc, pmax: peak.power, vmp: peak.voltage, imp: peak.current,
    fillFactor: voc * isc > 0 ? peak.power / (voc * isc) : 0,
    efficiency: G * area > 0 ? peak.power / (G * area) * 100 : 0,
    curve,
    assumptions: "Illustrative single-diode model; Isc/Voc reference a 0.65 m² module at reference conditions and current scales with active area while series and shunt resistances scale inversely with active area; temperature scaling uses a simplified band-gap relation; bypass diodes, spectral effects and mismatch are excluded."
  };
}

const WIND_DEFAULTS = Object.freeze({ airDensity: 1.225, rotorRadiusM: 2, cpMax: 0.42, lambdaOpt: 7.5, lambdaWidth: 4.5, pitchDeg: 0, driveEfficiency: 0.94, generatorEfficiency: 0.92, cutInMps: 3, ratedMps: 12, cutOutMps: 25, ratedPowerW: 5000 });

export function simulateWindTurbine(input = {}) {
  const p = { ...WIND_DEFAULTS, ...input };
  const v = positive(p.windSpeedMps, "Wind speed", true);
  const rho = positive(p.airDensity, "Air density");
  const radius = positive(p.rotorRadiusM, "Rotor radius");
  const omega = positive(p.angularSpeedRadS ?? (positive(p.tipSpeedRatio ?? p.lambdaOpt, "Tip-speed ratio") * v / radius), "Angular speed", true);
  const area = Math.PI * radius * radius;
  const lambda = v > 0 ? omega * radius / v : 0;
  const pitchFactor = clamp(1 - Math.max(0, finite(p.pitchDeg, "Blade pitch")) * 0.018, 0, 1);
  const cp = v > 0 ? Math.min(16 / 27, positive(p.cpMax, "Maximum power coefficient") * Math.exp(-Math.pow((lambda - p.lambdaOpt) / positive(p.lambdaWidth, "Tip-speed-ratio width"), 2)) * pitchFactor) : 0;
  const availablePowerW = 0.5 * rho * area * Math.pow(v, 3);
  let aerodynamicPowerW = availablePowerW * cp;
  let electricalPowerW = aerodynamicPowerW * clamp(p.driveEfficiency, 0, 1) * clamp(p.generatorEfficiency, 0, 1);
  const cutIn = positive(p.cutInMps, "Cut-in speed", true), cutOut = positive(p.cutOutMps, "Cut-out speed");
  const rated = positive(p.ratedMps, "Rated speed");
  if (v < cutIn || v >= cutOut) electricalPowerW = aerodynamicPowerW = 0;
  else electricalPowerW = Math.min(electricalPowerW, positive(p.ratedPowerW, "Rated power"));
  if (v >= rated && v < cutOut) electricalPowerW = Math.min(electricalPowerW, positive(p.ratedPowerW, "Rated power"));
  return { sweptAreaM2: area, tipSpeedRatio: lambda, powerCoefficient: cp, availablePowerW, aerodynamicPowerW, electricalPowerW, assumptions: "Illustrative Cp–tip-speed-ratio curve with Betz-limit enforcement and simplified cut-in/rated/cut-out control; not a certified turbine power curve." };
}

export function simulateSolarThermalCollector(input = {}) {
  const G = positive(input.irradiance ?? 800, "Solar irradiance", true);
  const area = positive(input.collectorAreaM2 ?? 2, "Collector area");
  const tin = finite(input.inletTemperatureC ?? 30, "Inlet temperature");
  const ambient = finite(input.ambientTemperatureC ?? 25, "Ambient temperature");
  const flow = positive(input.massFlowKgS ?? 0.02, "Mass flow rate", true);
  const cp = positive(input.specificHeatJkgK ?? 4180, "Fluid specific heat");
  const fr = clamp(finite(input.heatRemovalFactor ?? 0.85, "Heat-removal factor"), 0, 1);
  const optical = clamp(finite(input.transmittanceAbsorptance ?? 0.78, "Optical product"), 0, 1);
  const ul = positive(input.lossCoefficientWm2K ?? 4, "Heat-loss coefficient", true);
  const rawGain = area * fr * (G * optical - ul * (tin - ambient));
  const usefulHeatW = flow > 0 ? Math.max(0, rawGain) : 0;
  const outletTemperatureC = flow > 0 ? tin + usefulHeatW / (flow * cp) : tin;
  const efficiency = G > 0 ? usefulHeatW / (G * area) * 100 : 0;
  return { usefulHeatW, outletTemperatureC, efficiency, thermalLossW: Math.max(0, area * fr * ul * (tin - ambient)), assumptions: "Steady-state Hottel–Whillier collector model; useful gain is bounded at zero; fluid properties are treated as constant and transient thermal storage is excluded." };
}

/** 24-hour deterministic hybrid dispatch using hourly average power values. */
export function simulateHybridSystem(input = {}) {
  const solar = input.solarIrradianceWm2 ?? [0,0,0,0,0,80,250,450,650,800,900,950,950,900,800,650,450,250,80,0,0,0,0,0];
  const wind = input.windSpeedMps ?? [5,5,4,4,5,6,6,5,4,4,5,6,7,7,6,5,5,6,7,7,6,6,5,5];
  const load = input.loadKW ?? [0.5,0.45,0.4,0.4,0.45,0.6,0.9,1.2,1.3,1.1,1,0.95,0.9,0.9,0.95,1.1,1.3,1.5,1.6,1.5,1.2,0.9,0.7,0.6];
  if (![solar,wind,load].every(a => Array.isArray(a) && a.length === 24)) throw new RangeError("Solar, wind and load profiles must each contain 24 hourly values.");
  const batteryCapacity = positive(input.batteryCapacityKWh ?? 5, "Battery capacity");
  const maxCharge = positive(input.maxChargeKW ?? 2, "Maximum charge power");
  const maxDischarge = positive(input.maxDischargeKW ?? 2, "Maximum discharge power");
  const minSoc = clamp(finite(input.minimumSoc ?? 0.1, "Minimum state of charge"), 0, 1);
  const maxSoc = clamp(finite(input.maximumSoc ?? 0.95, "Maximum state of charge"), minSoc, 1);
  const chargeEff = clamp(finite(input.chargeEfficiency ?? 0.95, "Charge efficiency"), 0.01, 1);
  const dischargeEff = clamp(finite(input.dischargeEfficiency ?? 0.95, "Discharge efficiency"), 0.01, 1);
  let soc = clamp(finite(input.initialSoc ?? 0.5, "Initial state of charge"), minSoc, maxSoc);
  const rows = [];
  for (let hour = 0; hour < 24; hour += 1) {
    const pv = simulatePhotovoltaic({ irradiance: positive(solar[hour], "Solar irradiance", true), areaM2: input.pvAreaM2 ?? 8 }).pmax / 1000;
    const wt = simulateWindTurbine({ windSpeedMps: positive(wind[hour], "Wind speed", true), rotorRadiusM: input.rotorRadiusM ?? 1.8, ratedPowerW: input.windRatedPowerW ?? 2000 }).electricalPowerW / 1000;
    const demand = positive(load[hour], "Load", true);
    const generation = pv + wt;
    const surplus = Math.max(0, generation - demand);
    const deficit = Math.max(0, demand - generation);
    const chargeKW = Math.min(surplus, maxCharge, Math.max(0, (maxSoc * batteryCapacity - soc * batteryCapacity) / chargeEff));
    soc += chargeKW * chargeEff / batteryCapacity;
    const dischargeKW = Math.min(deficit, maxDischarge, Math.max(0, (soc * batteryCapacity - minSoc * batteryCapacity) * dischargeEff));
    soc -= dischargeKW / (dischargeEff * batteryCapacity);
    const unservedKW = Math.max(0, deficit - dischargeKW);
    const curtailedKW = Math.max(0, surplus - chargeKW);
    rows.push({ hour, pvKW: pv, windKW: wt, generationKW: generation, loadKW: demand, chargeKW, dischargeKW, stateOfCharge: soc * 100, curtailedKW, unservedKW });
  }
  const sum = key => rows.reduce((total, row) => total + row[key], 0);
  const totalLoad = sum("loadKW"), unserved = sum("unservedKW");
  return {
    rows, totalPvKWh: sum("pvKW"), totalWindKWh: sum("windKW"), totalRenewableKWh: sum("generationKW"),
    totalLoadKWh: totalLoad, curtailedKWh: sum("curtailedKW"), unservedKWh: unserved,
    renewableServedFraction: totalLoad > 0 ? (totalLoad - unserved) / totalLoad : 0,
    lossOfLoadEnergyFraction: totalLoad > 0 ? unserved / totalLoad : 0,
    finalSocPercent: soc * 100,
    assumptions: "Hourly average-power dispatch over 24 one-hour intervals. Renewable generation serves load first, then charges the battery; battery discharge serves deficits. Converter losses are represented by charge/discharge efficiencies. No grid import, generator backup, battery degradation or transient electrical dynamics are modelled."
  };
}
