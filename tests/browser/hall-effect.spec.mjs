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
