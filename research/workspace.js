import {
  createResearchSession,
  addRecordsToSession,
  exportResearchSession,
  importResearchSession
} from "../assets/js/research/research-session.js";
import { openResearchSessionStore } from "../assets/js/research/indexeddb-session-store.js";
import { analyseHallEffect } from "../assets/js/analysis/hall-effect-analysis.js";
import {
  buildHallEffectReport,
  hallEffectReportToMarkdown
} from "../assets/js/report/hall-effect-report.js";
import {
  extractHallEffectObservations,
  filterHallEffectObservations,
  sortHallEffectObservations,
  summariseHallEffectDataset,
  renderHallEffectPlot
} from "../assets/js/research/data-studio.js";

const store = openResearchSessionStore();
const $ = id => document.getElementById(id);
let activeSession = null;
let latestReport = null;
let latestAnalysis = null;

function status(message, kind = "info") {
  $("status").textContent = message;
  $("status").dataset.kind = kind;
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderDataStudio() {
  const body = $("observationRows");
  body.replaceChildren();
  if (!activeSession || !activeSession.records.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "empty";
    cell.textContent = "No observations in the selected session.";
    row.append(cell);
    body.append(row);
    $("datasetMetrics").replaceChildren();
    renderHallEffectPlot($("hallPlot"), []);
    $("exportFilteredCsv").disabled = true;
    return;
  }
  if (activeSession.experimentId !== "hall-effect") {
    const query = $("dataSearch").value.trim().toLowerCase();
    const origin = $("originFilter").value;
    const rows = activeSession.records.flatMap((record, recordIndex) =>
      record.measurements.map(measurement => ({
        trial: measurement.trial ?? recordIndex + 1,
        variable: measurement.variable,
        value: measurement.value,
        unit: measurement.unit,
        dataOrigin: record.dataOrigin,
        timestamp: record.timestamp ?? "—"
      }))
    ).filter(row => (origin === "all" || row.dataOrigin === origin) &&
      (!query || [row.trial, row.variable, row.value, row.unit, row.dataOrigin, row.timestamp].join(" ").toLowerCase().includes(query)))
      .sort((a, b) => $("sortBy").value === "timestamp"
        ? String(a.timestamp).localeCompare(String(b.timestamp))
        : $("sortBy").value === "dataOrigin"
          ? a.dataOrigin.localeCompare(b.dataOrigin)
          : Number(a.trial) - Number(b.trial));
    $("datasetMetrics").replaceChildren();
    for (const label of [
      `Visible measurements: ${rows.length}`,
      `Source records: ${activeSession.records.length}`,
      `Origins: ${[...new Set(rows.map(row => row.dataOrigin))].join(", ") || "—"}`,
      "Measurement uncertainty: only where supplied by source"
    ]) {
      const item = document.createElement("span");
      item.className = "studio-metric";
      item.textContent = label;
      $("datasetMetrics").append(item);
    }
    const headings = ["Trial", "Measurement", "Value", "Unit", "Origin", "Timestamp"];
    const headRow = $("observationRows").closest("table").querySelector("thead tr");
    headRow.replaceChildren(...headings.map(label => { const cell = document.createElement("th"); cell.textContent = label; return cell; }));
    for (const item of rows) {
      const row = document.createElement("tr");
      for (const value of [item.trial, item.variable, item.value, item.unit, item.dataOrigin, item.timestamp]) {
        const cell = document.createElement("td"); cell.textContent = String(value); row.append(cell);
      }
      body.append(row);
    }
    if (!rows.length) {
      const row = document.createElement("tr"); const cell = document.createElement("td");
      cell.colSpan = 6; cell.className = "empty"; cell.textContent = "No measurements match the current filters."; row.append(cell); body.append(row);
    }
    $("hallPlot").replaceChildren();
    const note = document.createElementNS("http://www.w3.org/2000/svg", "text");
    note.setAttribute("x", "380"); note.setAttribute("y", "210"); note.setAttribute("text-anchor", "middle");
    note.textContent = "Experiment-specific plot and analysis are not yet enabled for this dataset.";
    $("hallPlot").append(note);
    $("exportFilteredCsv").disabled = rows.length === 0;
    $("exportFilteredCsv").dataset.rows = JSON.stringify(rows);
    return;
  }
  const headRow = $("observationRows").closest("table").querySelector("thead tr");
  headRow.replaceChildren(...["Trial", "Field (T)", "Hall voltage (V)", "Uncertainty (V; type)", "Origin", "Timestamp"].map(label => { const cell = document.createElement("th"); cell.textContent = label; return cell; }));
  let rows;
  try {
    const allRows = extractHallEffectObservations(activeSession.records);
    rows = filterHallEffectObservations(allRows, {
      query: $("dataSearch").value,
      origin: $("originFilter").value
    });
    rows = sortHallEffectObservations(rows, $("sortBy").value, "asc");
    const summary = summariseHallEffectDataset(rows);
    const metrics = [
      `Visible observations: ${summary.observationCount}`,
      `Origins: ${summary.provenance.join(", ") || "—"}`,
      `Uncertainty supplied: ${summary.uncertaintyCount}/${summary.observationCount}`,
      `Standardisable uncertainty: ${summary.standardisableUncertaintyCount}/${summary.observationCount}`,
      summary.fieldRange_T ? `B range: ${summary.fieldRange_T[0]} to ${summary.fieldRange_T[1]} T` : "B range: —"
    ];
    $("datasetMetrics").replaceChildren();
    for (const label of metrics) {
      const item = document.createElement("span");
      item.className = "studio-metric";
      item.textContent = label;
      $("datasetMetrics").append(item);
    }
    for (const observation of rows) {
      const row = document.createElement("tr");
      const values = [
        observation.trial,
        observation.magneticField_T,
        observation.hallVoltage_V,
        observation.uncertainty_V === null ? "Not supplied" : `${observation.uncertainty_V} (${observation.uncertaintyKind})`,
        observation.dataOrigin,
        observation.timestamp ?? "—"
      ];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.append(cell);
      }
      body.append(row);
    }
    if (!rows.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "empty";
      cell.textContent = "No observations match the current filters.";
      row.append(cell);
      body.append(row);
    }
    renderHallEffectPlot($("hallPlot"), rows, latestAnalysis);
    $("exportFilteredCsv").disabled = rows.length === 0;
    $("exportFilteredCsv").dataset.rows = JSON.stringify(rows);
  } catch (error) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "empty";
    cell.textContent = `Data Studio could not display this dataset: ${error.message}`;
    row.append(cell);
    body.append(row);
    $("datasetMetrics").replaceChildren();
    renderHallEffectPlot($("hallPlot"), []);
    $("exportFilteredCsv").disabled = true;
  }
}

function updateControls() {
  const hasSession = Boolean(activeSession);
  const hasRecords = hasSession && activeSession.records.length > 0;
  if (!hasRecords) latestReport = null;
  $("recordCount").textContent = hasSession ? String(activeSession.records.length) : "0";
  $("provenance").textContent = hasRecords
    ? [...new Set(activeSession.records.map(record => record.dataOrigin))].join(", ")
    : "—";
  $("importButton").disabled = !hasSession || !$("importFile").files.length;
  $("exportSession").disabled = !hasSession;
  $("analyse").disabled = !hasRecords || activeSession.experimentId !== "hall-effect";
  $("exportMarkdown").disabled = !latestReport;
  $("exportReportJson").disabled = !latestReport;
  if (!hasRecords) {
    $("analysisSummary").textContent = "Select a session containing at least one observation.";
    $("qualityFlags").replaceChildren();
  } else if (activeSession.experimentId !== "hall-effect") {
    latestAnalysis = null;
    latestReport = null;
    $("analysisSummary").textContent = "Records are available for inspection and export. A validated analysis engine for this experiment is not yet available.";
    $("qualityFlags").replaceChildren();
  } else if (!latestReport) {
    $("analysisSummary").textContent = "Hall Effect records are ready for deterministic analysis.";
    $("qualityFlags").replaceChildren();
  }
  if (!hasRecords) {
    $("qualityFlags").replaceChildren();
  }
  renderDataStudio();
}

async function refreshSessions(selectId = activeSession?.sessionId ?? "") {
  const sessions = await store.list();
  const select = $("sessionSelect");
  select.replaceChildren();
  if (!sessions.length) {
    select.add(new Option("No saved sessions", ""));
    activeSession = null;
  } else {
    select.add(new Option("Select a research session", ""));
    for (const session of sessions) {
      const label = `${session.metadata.title} · ${session.records.length} obs.`;
      select.add(new Option(label, session.sessionId));
    }
    const target = sessions.find(session => session.sessionId === selectId);
    if (target) {
      select.value = target.sessionId;
      activeSession = target;
    } else {
      activeSession = null;
      select.value = "";
    }
  }
  updateControls();
}

$("createSession").addEventListener("click", async () => {
  try {
    const title = $("sessionTitle").value.trim();
    if (!title) throw new Error("Enter a title for the research session.");
    const session = createResearchSession({
      experimentId: $("experimentId").value,
      title,
      objective: $("objective").value.trim()
    });
    await store.save(session);
    latestReport = null;
    latestAnalysis = null;
    await refreshSessions(session.sessionId);
    $("sessionTitle").value = "";
    $("objective").value = "";
    status("Research session created and saved in this browser.", "success");
  } catch (error) {
    status(error.message, "error");
  }
});

$("sessionSelect").addEventListener("change", async event => {
  try {
    activeSession = event.target.value ? await store.get(event.target.value) : null;
    latestReport = null;
    latestAnalysis = null;
    updateControls();
    status(activeSession ? `Opened “${activeSession.metadata.title}”.` : "No session selected.");
  } catch (error) {
    status(error.message, "error");
  }
});

$("importFile").addEventListener("change", updateControls);
$("importButton").addEventListener("click", async () => {
  try {
    if (!activeSession) throw new Error("Create or select a research session first.");
    const file = $("importFile").files[0];
    if (!file) throw new Error("Choose a JSON file to import.");
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (parsed?.schemaVersion === "1.0.0" && parsed?.workspaceVersion === "2.0") {
      const restored = importResearchSession(text);
      await store.save(restored);
      latestReport = null;
      latestAnalysis = null;
      await refreshSessions(restored.sessionId);
      status(`Restored session backup “${restored.metadata.title}”.`, "success");
    } else if (parsed?.platform === "PSC-VL" && Array.isArray(parsed.records)) {
      const updated = addRecordsToSession(activeSession, parsed.records);
      await store.save(updated);
      latestReport = null;
      latestAnalysis = null;
      await refreshSessions(updated.sessionId);
      status(`Imported ${parsed.records.length} record(s). Original provenance and values were preserved.`, "success");
    } else {
      throw new Error("Unsupported JSON format. Select a PSC-VL research-record export or a Research Workspace session backup.");
    }
    $("importFile").value = "";
    updateControls();
  } catch (error) {
    status(`Import rejected: ${error.message}`, "error");
  }
});

$("exportSession").addEventListener("click", () => {
  try {
    if (!activeSession) throw new Error("Select a research session first.");
    download(`PSC-VL-session-${activeSession.sessionId}.json`, exportResearchSession(activeSession), "application/json");
    status("Session backup exported. Store a copy outside this browser.", "success");
  } catch (error) {
    status(error.message, "error");
  }
});

$("analyse").addEventListener("click", () => {
  try {
    if (!activeSession) throw new Error("Select a research session first.");
    const analysis = analyseHallEffect(activeSession.records);
    latestAnalysis = analysis;
    latestReport = buildHallEffectReport(activeSession.records, analysis);
    $("analysisSummary").textContent = analysis.status === "analysed"
      ? `Analysis complete: ${analysis.observationCount} observations; slope ${analysis.fit.slope_V_per_T.toExponential(4)} V/T; R² ${analysis.fit.rSquared === null ? "not available" : analysis.fit.rSquared.toFixed(5)}.`
      : `Analysis limited: ${analysis.observationCount} observation(s). No fit or scientific conclusion was issued.`;
    const list = $("qualityFlags");
    list.replaceChildren();
    for (const flag of analysis.dataQualityFlags) {
      const item = document.createElement("li");
      item.textContent = `${flag.severity.toUpperCase()} · ${flag.code}: ${flag.message}`;
      list.append(item);
    }
    updateControls();
    status("Deterministic Hall Effect analysis completed.", "success");
  } catch (error) {
    latestReport = null;
    latestAnalysis = null;
    updateControls();
    status(`Analysis unavailable: ${error.message}`, "error");
  }
});

$("exportMarkdown").addEventListener("click", () => {
  if (!latestReport) return;
  download("PSC-VL-Hall-Effect-analysis-report.md", hallEffectReportToMarkdown(latestReport), "text/markdown;charset=utf-8");
  status("Markdown analysis report exported.", "success");
});

$("exportReportJson").addEventListener("click", () => {
  if (!latestReport) return;
  download("PSC-VL-Hall-Effect-analysis-report.json", JSON.stringify(latestReport, null, 2), "application/json");
  status("Structured analysis report exported.", "success");
});

for (const id of ["dataSearch", "originFilter", "sortBy"]) {
  $(id).addEventListener(id === "dataSearch" ? "input" : "change", renderDataStudio);
}

$("exportFilteredCsv").addEventListener("click", () => {
  const rows = JSON.parse($("exportFilteredCsv").dataset.rows ?? "[]");
  if (!rows.length) return;
  const headers = activeSession?.experimentId === "hall-effect"
    ? ["trial", "magneticField_T", "hallVoltage_V", "uncertainty_V", "uncertaintyKind", "standardUncertainty_V", "dataOrigin", "timestamp"]
    : ["trial", "variable", "value", "unit", "dataOrigin", "timestamp"];
  const quote = value => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const csv = [headers.join(","), ...rows.map(row => headers.map(key => quote(row[key])).join(","))].join("\n");
  const filename = activeSession.experimentId === "hall-effect" ? "PSC-VL-Hall-Effect-visible-observations.csv" : `PSC-VL-${activeSession.experimentId}-visible-observations.csv`;
  download(filename, csv, "text/csv;charset=utf-8");
  status("Visible measurements exported as CSV. Original session records were not changed.", "success");
});

try {
  await refreshSessions();
} catch (error) {
  status(`Local storage is unavailable: ${error.message}`, "error");
}
