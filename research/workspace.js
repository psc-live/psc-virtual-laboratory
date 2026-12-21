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

const store = openResearchSessionStore();
const $ = id => document.getElementById(id);
let activeSession = null;
let latestReport = null;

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
  $("analyse").disabled = !hasRecords;
  $("exportMarkdown").disabled = !latestReport;
  $("exportReportJson").disabled = !latestReport;
  if (!hasRecords) {
    $("analysisSummary").textContent = "Select a session containing at least one Hall Effect observation.";
    $("qualityFlags").replaceChildren();
  }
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
      await refreshSessions(restored.sessionId);
      status(`Restored session backup “${restored.metadata.title}”.`, "success");
    } else if (parsed?.platform === "PSC-VL" && Array.isArray(parsed.records)) {
      const updated = addRecordsToSession(activeSession, parsed.records);
      await store.save(updated);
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

try {
  await refreshSessions();
} catch (error) {
  status(`Local storage is unavailable: ${error.message}`, "error");
}
