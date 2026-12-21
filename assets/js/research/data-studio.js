/**
 * Presentation-only dataset utilities for the PSC-VL Hall Effect Research Data Studio.
 * This module does not calculate scientific fits or modify source records.
 */
import { describeUncertainty, validateUncertaintyMetadata } from "../core/uncertainty.js";

export function extractHallEffectObservations(records) {
  if (!Array.isArray(records)) throw new TypeError("Records must be an array.");
  return records.map((record, index) => {
    if (!record || record.platform !== "PSC-VL" || record.experimentId !== "hall-effect") {
      throw new TypeError(`Record ${index + 1} is not a PSC-VL Hall Effect record.`);
    }
    const field = record.parameters?.magneticField_T;
    const measurement = record.measurements?.find(item => item.variable === "hallVoltage");
    if (typeof field !== "number" || !Number.isFinite(field)) {
      throw new TypeError(`Record ${index + 1} has an invalid magnetic field.`);
    }
    if (!measurement || measurement.unit !== "V" ||
        typeof measurement.value !== "number" || !Number.isFinite(measurement.value)) {
      throw new TypeError(`Record ${index + 1} has an invalid Hall-voltage measurement.`);
    }
    const uncertainty = measurement.uncertainty;
    if (uncertainty !== undefined &&
        (typeof uncertainty !== "number" || !Number.isFinite(uncertainty) || uncertainty < 0)) {
      throw new RangeError(`Record ${index + 1} has invalid measurement uncertainty.`);
    }
    const metadata = validateUncertaintyMetadata(uncertainty, measurement.uncertaintyMetadata, "Hall-voltage observation");
    const assessment = describeUncertainty(uncertainty, metadata);
    return {
      index,
      trial: measurement.trial ?? index + 1,
      magneticField_T: field,
      hallVoltage_V: measurement.value,
      uncertainty_V: uncertainty ?? null,
      uncertaintyKind: assessment.kind ?? "not-supplied",
      standardUncertainty_V: assessment.standardUncertainty ?? null,
      uncertaintyAssessment: assessment,
      dataOrigin: record.dataOrigin,
      timestamp: record.timestamp ?? null,
      carrierType: record.parameters?.carrierType ?? null,
      current_A: record.parameters?.current_A ?? null,
      thickness_m: record.parameters?.thickness_m ?? null
    };
  });
}

export function filterHallEffectObservations(rows, { query = "", origin = "all" } = {}) {
  const needle = String(query).trim().toLowerCase();
  return rows.filter(row => {
    if (origin !== "all" && row.dataOrigin !== origin) return false;
    if (!needle) return true;
    return [row.trial, row.magneticField_T, row.hallVoltage_V, row.uncertainty_V, row.uncertaintyKind, row.dataOrigin, row.timestamp]
      .some(value => value !== null && value !== undefined && String(value).toLowerCase().includes(needle));
  });
}

export function sortHallEffectObservations(rows, key = "trial", direction = "asc") {
  const allowed = new Set(["trial", "magneticField_T", "hallVoltage_V", "uncertainty_V", "dataOrigin", "timestamp"]);
  if (!allowed.has(key)) throw new RangeError("Unsupported observation sort key.");
  const sign = direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = a[key], bv = b[key];
    if (av === null || av === undefined) return bv === null || bv === undefined ? 0 : 1;
    if (bv === null || bv === undefined) return -1;
    if (typeof av === "number" && typeof bv === "number") return sign * (av - bv);
    return sign * String(av).localeCompare(String(bv), undefined, { numeric: true });
  });
}

export function summariseHallEffectDataset(rows) {
  const uncertainties = rows.filter(row => row.uncertainty_V !== null);
  const standardisable = rows.filter(row => row.standardUncertainty_V !== null);
  const fields = rows.map(row => row.magneticField_T);
  const voltages = rows.map(row => row.hallVoltage_V);
  return {
    observationCount: rows.length,
    provenance: [...new Set(rows.map(row => row.dataOrigin))],
    uncertaintyCount: uncertainties.length,
    standardisableUncertaintyCount: standardisable.length,
    unclassifiedUncertaintyCount: rows.filter(row => row.uncertaintyKind === "unclassified").length,
    missingUncertaintyCount: rows.length - uncertainties.length,
    fieldRange_T: rows.length ? [Math.min(...fields), Math.max(...fields)] : null,
    voltageRange_V: rows.length ? [Math.min(...voltages), Math.max(...voltages)] : null
  };
}

/**
 * Draws observations and supplied vertical uncertainty bars into an SVG element.
 * A fit line is drawn only when supplied by the deterministic analysis engine.
 */
export function renderHallEffectPlot(svg, rows, analysis = null) {
  if (!svg || svg.namespaceURI !== "http://www.w3.org/2000/svg") {
    throw new TypeError("A valid SVG element is required.");
  }
  const ns = "http://www.w3.org/2000/svg";
  const width = 760, height = 420, left = 76, right = 24, top = 24, bottom = 62;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Hall voltage plotted against magnetic field. Error bars appear only where measurement uncertainty was supplied.");
  svg.replaceChildren();
  const add = (tag, attrs, parent = svg) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
    parent.append(element);
    return element;
  };
  const text = (x, y, value, anchor = "middle") => {
    const node = add("text", { x, y, "text-anchor": anchor, "font-size": 13, fill: "#263449" });
    node.textContent = value;
    return node;
  };
  if (!rows.length) {
    text(width / 2, height / 2, "No observations to plot.");
    return;
  }
  const xs = rows.map(row => row.magneticField_T);
  const ys = rows.flatMap(row => row.uncertainty_V === null
    ? [row.hallVoltage_V]
    : [row.hallVoltage_V - row.uncertainty_V, row.hallVoltage_V + row.uncertainty_V]);
  if (analysis?.status === "analysed" && analysis.fit) {
    const fit = analysis.fit;
    for (const x of [Math.min(...xs), Math.max(...xs)]) ys.push(fit.intercept_V + fit.slope_V_per_T * x);
  }
  const range = values => {
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { const pad = Math.abs(min) * 0.1 || 1; min -= pad; max += pad; }
    const pad = (max - min) * 0.08;
    return [min - pad, max + pad];
  };
  const [xMin, xMax] = range(xs), [yMin, yMax] = range(ys);
  const X = value => left + (value - xMin) / (xMax - xMin) * plotWidth;
  const Y = value => top + plotHeight - (value - yMin) / (yMax - yMin) * plotHeight;
  add("line", { x1:left, y1:top + plotHeight, x2:width-right, y2:top + plotHeight, stroke:"#344054", "stroke-width":1.4 });
  add("line", { x1:left, y1:top, x2:left, y2:top + plotHeight, stroke:"#344054", "stroke-width":1.4 });
  for (let i = 0; i <= 4; i++) {
    const xv = xMin + (xMax - xMin) * i / 4;
    const yv = yMin + (yMax - yMin) * i / 4;
    const px = X(xv), py = Y(yv);
    add("line", { x1:px, y1:top, x2:px, y2:top+plotHeight, stroke:"#e4e9f0", "stroke-width":1 });
    add("line", { x1:left, y1:py, x2:width-right, y2:py, stroke:"#e4e9f0", "stroke-width":1 });
    text(px, top + plotHeight + 22, xv.toPrecision(3));
    text(left - 10, py + 4, yv.toExponential(2), "end");
  }
  text(left + plotWidth / 2, height - 12, "Magnetic field, B (T)");
  const yLabel = add("text", { x:18, y:top + plotHeight/2, transform:`rotate(-90 18 ${top + plotHeight/2})`, "text-anchor":"middle", "font-size":13, fill:"#263449" });
  yLabel.textContent = "Hall voltage, VH (V)";
  if (analysis?.status === "analysed" && analysis.fit) {
    const fit = analysis.fit;
    add("line", {
      x1:X(xMin), y1:Y(fit.intercept_V + fit.slope_V_per_T*xMin),
      x2:X(xMax), y2:Y(fit.intercept_V + fit.slope_V_per_T*xMax),
      stroke:"#d04437", "stroke-width":2.5
    });
  }
  rows.forEach(row => {
    const px = X(row.magneticField_T), py = Y(row.hallVoltage_V);
    if (row.uncertainty_V !== null) {
      const y1 = Y(row.hallVoltage_V - row.uncertainty_V);
      const y2 = Y(row.hallVoltage_V + row.uncertainty_V);
      add("line", { x1:px, y1, x2:px, y2, stroke:"#155eef", "stroke-width":1.5 });
      add("line", { x1:px-5, y1, x2:px+5, y2:y1, stroke:"#155eef", "stroke-width":1.5 });
      add("line", { x1:px-5, y1:y2, x2:px+5, y2, stroke:"#155eef", "stroke-width":1.5 });
    }
    const point = add("circle", { cx:px, cy:py, r:5, fill:"#155eef", stroke:"#fff", "stroke-width":1.4 });
    const tip = add("title", {});
    tip.textContent = `Trial ${row.trial}: B=${row.magneticField_T} T, VH=${row.hallVoltage_V} V, uncertainty=${row.uncertainty_V ?? "not supplied"} V, origin=${row.dataOrigin}`;
    point.append(tip);
  });
  text(width-right, 18, analysis?.status === "analysed" ? "Points + OLS fit" : "Observations only", "end");
}
