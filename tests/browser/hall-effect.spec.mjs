import { test, expect } from "@playwright/test";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test.beforeEach(async ({ page }) => {
  await page.goto("/experiments/hall-effect/");
});

test("scientific startup checks pass and controls render", async ({ page }) => {
  await expect(page.locator("#validationStatus")).toContainText("Scientific startup checks passed");
  await expect(page.locator("#record")).toBeVisible();
  await expect(page.locator("#csv")).toBeDisabled();
  await expect(page.locator("#json")).toBeDisabled();
  await expect(page.locator("#report")).toBeDisabled();
  await expect(page.locator("#reportJson")).toBeDisabled();
});

test("records an observation and exports matching CSV and JSON", async ({ page }) => {
  await page.locator("#record").click();
  await expect(page.locator("#count")).toHaveText("1 READING");
  await expect(page.locator("#csv")).toBeEnabled();
  await expect(page.locator("#json")).toBeEnabled();
  await expect(page.locator("#report")).toBeEnabled();
  await expect(page.locator("#reportJson")).toBeEnabled();

  const csvDownloadPromise = page.waitForEvent("download");
  await page.locator("#csv").click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toBe("PSC-Hall-effect-observations.csv");
  const csvPath = join(tmpdir(), "psc-hall-effect-browser-test.csv");
  await csvDownload.saveAs(csvPath);
  const csv = await readFile(csvPath, "utf8");
  expect(csv).toContain("Hall_voltage_V");
  expect(csv).toContain("-0.006241509074");
  await unlink(csvPath);

  const jsonDownloadPromise = page.waitForEvent("download");
  await page.locator("#json").click();
  const jsonDownload = await jsonDownloadPromise;
  expect(jsonDownload.suggestedFilename()).toBe("PSC-Hall-effect-research-records.json");
  const jsonPath = join(tmpdir(), "psc-hall-effect-browser-test.json");
  await jsonDownload.saveAs(jsonPath);
  const payload = JSON.parse(await readFile(jsonPath, "utf8"));
  await unlink(jsonPath);

  expect(payload.platform).toBe("PSC-VL");
  expect(payload.records).toHaveLength(1);
  expect(payload.records[0].measurements[0].trial).toBe(1);
  expect(payload.records[0].measurements[0].value).toBeCloseTo(-0.006241509074, 12);

  const markdownDownloadPromise = page.waitForEvent("download");
  await page.locator("#report").click();
  const markdownDownload = await markdownDownloadPromise;
  expect(markdownDownload.suggestedFilename()).toBe("PSC-Hall-effect-analysis-report.md");
  const markdownPath = join(tmpdir(), "psc-hall-effect-report-browser-test.md");
  await markdownDownload.saveAs(markdownPath);
  const markdown = await readFile(markdownPath, "utf8");
  await unlink(markdownPath);
  expect(markdown).toContain("Analysis status:** limited");
  expect(markdown).toContain("No scientific conclusion is issued");

  const reportJsonPromise = page.waitForEvent("download");
  await page.locator("#reportJson").click();
  const reportJsonDownload = await reportJsonPromise;
  expect(reportJsonDownload.suggestedFilename()).toBe("PSC-Hall-effect-analysis-report.json");
  const reportJsonPath = join(tmpdir(), "psc-hall-effect-report-browser-test.json");
  await reportJsonDownload.saveAs(reportJsonPath);
  const reportPayload = JSON.parse(await readFile(reportJsonPath, "utf8"));
  await unlink(reportJsonPath);
  expect(reportPayload.status).toBe("limited");
  expect(reportPayload.regression).toBeNull();
});

test("records reversed field and p-type sign consistently", async ({ page }) => {
  await page.locator("#carrier").selectOption("p");
  await page.locator("#field").evaluate((element) => {
    element.value = "-0.5";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#record").click();

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#json").click();
  const download = await downloadPromise;
  const file = join(tmpdir(), "psc-hall-effect-sign-test.json");
  await download.saveAs(file);
  const payload = JSON.parse(await readFile(file, "utf8"));
  await unlink(file);

  expect(payload.records[0].parameters.carrierType).toBe("p");
  expect(payload.records[0].parameters.magneticField_T).toBe(-0.5);
  expect(payload.records[0].measurements[0].value).toBeLessThan(0);
  expect(payload.records[0].analysis.inferredCarrierType).toBe("hole-dominant");
});

test("reset preserves recorded observations and mobile layout exposes controls", async ({ page, isMobile }) => {
  await page.locator("#record").click();
  await page.locator("#reset").click();
  await expect(page.locator("#count")).toHaveText("1 READING");
  await expect(page.locator("#record")).toBeVisible();
  if (isMobile) {
    await expect(page.locator("#validationStatus")).toBeVisible();
    await expect(page.locator("#json")).toBeVisible();
  }
});

test("exports a complete analysed report from multiple field observations", async ({ page }) => {
  for (const field of ["-0.5", "0", "0.5"]) {
    await page.locator("#field").evaluate((element, value) => {
      element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, field);
    await page.locator("#record").click();
  }
  await expect(page.locator("#count")).toHaveText("3 READINGS");

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#reportJson").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("PSC-Hall-effect-analysis-report.json");
  const path = join(tmpdir(), "psc-hall-effect-analysed-report.json");
  await download.saveAs(path);
  const report = JSON.parse(await readFile(path, "utf8"));
  await unlink(path);

  expect(report.status).toBe("analysed");
  expect(report.observations).toHaveLength(3);
  expect(report.regression.method).toBe("ordinary-least-squares");
  expect(report.regression.slope_V_per_T).toBeLessThan(0);
  expect(report.derived.hallCoefficient_m3_C).toBeLessThan(0);
  expect(report.conclusion).toContain("not independent experimental validation");
  expect(report.provenance.categories).toEqual(["simulation"]);
});


test("Research Workspace sessions persist locally and remain isolated by experiment", async ({ page }) => {
  const dbName = await page.evaluate(async () => {
    const { createResearchSession, addRecordsToSession } = await import("/assets/js/research/research-session.js");
    const { openResearchSessionStore } = await import("/assets/js/research/indexeddb-session-store.js");
    const name = "psc-vl-workspace-test-" + crypto.randomUUID();
    const session = createResearchSession({
      sessionId: "hall-session-browser-test",
      experimentId: "hall-effect",
      title: "Browser persistence test",
      objective: "Check local session storage."
    });
    const record = {
      platform: "PSC-VL",
      platformVersion: "2.0",
      schemaVersion: "1.0.0",
      experimentId: "hall-effect",
      modelVersion: "single-carrier-drude-1.0",
      timestamp: "2026-12-21T10:00:00.000Z",
      dataOrigin: "simulation",
      parameters: { carrierType: "n", carrierConcentration_m3: 1e21, current_A: 0.01, magneticField_T: 0.2, thickness_m: 0.001 },
      measurements: [{ variable: "hallVoltage", value: -0.001, unit: "V", trial: 1 }],
      analysis: {},
      validation: { status: "model_state_captured", checks: [] }
    };
    const populated = addRecordsToSession(session, [record], "2026-12-21T10:01:00.000Z");
    const store = openResearchSessionStore({ dbName: name });
    await store.save(populated);
    const saved = await store.get("hall-session-browser-test");
    if (saved.records.length !== 1 || saved.records[0].dataOrigin !== "simulation") {
      throw new Error("Saved session did not preserve its record.");
    }
    await store.close();
    return name;
  });

  await page.reload();
  const result = await page.evaluate(async (name) => {
    const { openResearchSessionStore } = await import("/assets/js/research/indexeddb-session-store.js");
    const store = openResearchSessionStore({ dbName: name });
    const restored = await store.get("hall-session-browser-test");
    const filtered = await store.list({ experimentId: "hall-effect" });
    const unrelated = await store.list({ experimentId: "photoelectric-effect" });
    await store.delete("hall-session-browser-test");
    const afterDelete = await store.get("hall-session-browser-test");
    await store.close();
    return {
      title: restored?.metadata.title,
      origin: restored?.records[0]?.dataOrigin,
      filteredCount: filtered.length,
      unrelatedCount: unrelated.length,
      afterDelete
    };
  }, dbName);

  expect(result.title).toBe("Browser persistence test");
  expect(result.origin).toBe("simulation");
  expect(result.filteredCount).toBe(1);
  expect(result.unrelatedCount).toBe(0);
  expect(result.afterDelete).toBeNull();
});


test("Research Workspace creates a local session, imports records and exports a limited report", async ({ page }) => {
  await page.goto("/research/");
  await expect(page.getByRole("heading", { name: "Research Workspace" })).toBeVisible();
  await page.locator("#sessionTitle").fill("Hall Effect browser workspace test");
  await page.locator("#objective").fill("Check imported record handling.");
  await page.locator("#createSession").click();
  await expect(page.locator("#sessionSelect")).toContainText("Hall Effect browser workspace test");
  await expect(page.locator("#importButton")).toBeDisabled();

  const payload = {
    platform: "PSC-VL",
    exportType: "research-records",
    records: [{
      platform: "PSC-VL",
      platformVersion: "2.0",
      schemaVersion: "1.0.0",
      experimentId: "hall-effect",
      modelVersion: "single-carrier-drude-1.0",
      timestamp: "2026-12-21T10:00:00.000Z",
      dataOrigin: "simulation",
      parameters: { carrierType: "n", carrierConcentration_m3: 1e21, current_A: 0.01, magneticField_T: 0.2, thickness_m: 0.001 },
      measurements: [{ variable: "hallVoltage", value: -0.001, unit: "V", trial: 1 }],
      analysis: {},
      validation: { status: "model_state_captured", checks: [] }
    }]
  };
  await page.locator("#importFile").setInputFiles({
    name: "hall-records.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(payload))
  });
  await expect(page.locator("#importButton")).toBeEnabled();
  await page.locator("#importButton").click();
  await expect(page.locator("#recordCount")).toHaveText("1");
  await expect(page.locator("#provenance")).toHaveText("simulation");

  await page.locator("#analyse").click();
  await expect(page.locator("#analysisSummary")).toContainText("Analysis limited");
  await expect(page.locator("#exportMarkdown")).toBeEnabled();
  const reportPromise = page.waitForEvent("download");
  await page.locator("#exportMarkdown").click();
  const report = await reportPromise;
  expect(report.suggestedFilename()).toBe("PSC-VL-Hall-Effect-analysis-report.md");

  const backupPromise = page.waitForEvent("download");
  await page.locator("#exportSession").click();
  const backup = await backupPromise;
  expect(backup.suggestedFilename()).toMatch(/^PSC-VL-session-.*\.json$/);
});


test("Research Data Studio plots observations, filters provenance and exports visible rows", async ({ page }) => {
  await page.goto("/research/");
  await page.locator("#sessionTitle").fill("Data Studio browser test");
  await page.locator("#createSession").click();
  const makeRecord = (field, voltage, trial, origin, uncertainty) => ({
    platform: "PSC-VL",
    platformVersion: "2.0",
    schemaVersion: "1.0.0",
    experimentId: "hall-effect",
    modelVersion: "single-carrier-drude-1.0",
    timestamp: `2026-12-21T10:0${trial}:00.000Z`,
    dataOrigin: origin,
    parameters: { carrierType: "n", carrierConcentration_m3: 1e21, current_A: 0.01, magneticField_T: field, thickness_m: 0.001 },
    measurements: [{ variable: "hallVoltage", value: voltage, unit: "V", trial, uncertainty }],
    analysis: {},
    validation: { status: "model_state_captured", checks: [] }
  });
  const payload = {
    platform: "PSC-VL",
    records: [
      makeRecord(-0.5, 0.001, 1, "simulation", 0.00005),
      makeRecord(0, 0, 2, "manual", 0.00002),
      makeRecord(0.5, -0.001, 3, "simulation", undefined)
    ]
  };
  await page.locator("#importFile").setInputFiles({
    name: "data-studio-records.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(payload))
  });
  await page.locator("#importButton").click();
  await expect(page.locator("#recordCount")).toHaveText("3");
  await expect(page.locator("#observationRows tr")).toHaveCount(3);
  await expect(page.locator("#hallPlot circle")).toHaveCount(3);
  await expect(page.locator("#datasetMetrics")).toContainText("Uncertainty supplied: 2/3");

  await page.locator("#originFilter").selectOption("manual");
  await expect(page.locator("#observationRows tr")).toHaveCount(1);
  await expect(page.locator("#observationRows")).toContainText("manual");
  await expect(page.locator("#hallPlot circle")).toHaveCount(1);

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#exportFilteredCsv").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("PSC-VL-Hall-Effect-visible-observations.csv");
  const file = join(tmpdir(), "psc-vl-data-studio-filtered.csv");
  await download.saveAs(file);
  const csv = await readFile(file, "utf8");
  await unlink(file);
  expect(csv.split("\\n")).toHaveLength(2);
  expect(csv).toContain("manual");
  expect(csv).not.toContain("simulation");

  await page.locator("#originFilter").selectOption("all");
  await page.locator("#analyse").click();
  await expect(page.locator("#analysisSummary")).toContainText("Analysis complete");
  await expect(page.locator("#hallPlot text").last()).toContainText("Points + OLS fit");
  await expect(page.locator("#hallPlot line[stroke=\"#d04437\"]")).toHaveCount(1);
});
