import { test, expect } from "@playwright/test";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const experiments = [
  { id: "franck-hertz", path: "/experiments/franck-hertz/", title: "Franck–Hertz", count: "1 READING" },
  { id: "newtons-rings", path: "/experiments/newtons-rings/", title: "Newton", count: null },
  { id: "optical-fibre-attenuation", path: "/experiments/optical-fibre-attenuation/", title: "Optical", count: null }
];

for (const experiment of experiments) {
  test(`${experiment.id}: export research record and import into Research Workspace`, async ({ page }) => {
    const errors = [];
    const dialogs = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", async dialog => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });
    await page.goto(experiment.path);
    await expect(page.locator("body")).toContainText(experiment.title);
    await expect.poll(() => page.evaluate(() => Boolean(window.PSCVLResearchSource))).toBe(true);

    // Optical Fibre requires the simulated source to be switched on before recording.
    if (experiment.id === "optical-fibre-attenuation") {
      const sourceSwitch = page.locator("#sourceSwitch");
      if (await sourceSwitch.getAttribute("aria-pressed") !== "true") {
        await sourceSwitch.click({ force: true });
      }
      await expect(sourceSwitch).toHaveAttribute("aria-pressed", "true");
    }

    // Record through the experiment's own UI where a record button exists.
    let recordDiagnostics = null;
    const recordButton = page.locator("#record").first();
    if (await recordButton.count()) {
      await expect(recordButton).toBeEnabled();
      recordDiagnostics = await page.evaluate(() => {
      const button = document.querySelector("#record");
      const source = window.PSCVLResearchSource;
      const before = source.getRows().length;
      const state = { disabled: button.disabled, source: source.getParameters(), text: button.textContent, onclick: typeof button.onclick };
      button.click();
      const afterClick = source.getRows().length;
      const listenerCount = (() => {
        const clone = button.cloneNode(true);
        return { connected: button.isConnected, disabled: button.disabled, type: button.type, eventTarget: button.tagName };
      })();
      const directResult = experiment.id === "optical-fibre-attenuation" ? source.recordReading() : "not-exposed";
      const afterDirect = source.getRows().length;
      document.querySelector("#clear")?.click();
      return { ...state, afterClick, listenerCount, directResult, afterDirect, after: source.getRows().length, table: document.querySelector("#rows")?.innerText };
    });
    } else {
      const controls = page.locator("button").filter({ hasText: /record|add reading|take reading/i });
      if (await controls.count()) await controls.first().click({ force: true });
      else throw new Error("No experiment recording control found.");
    }

    await expect.poll(() => page.evaluate(() => window.PSCVLResearchSource.getRows().length), { message: "Record diagnostics: " + JSON.stringify(recordDiagnostics) }).toBeGreaterThan(0);
    const exportButton = page.getByRole("button", { name: /Export research record/ });
    await expect(exportButton).toBeVisible();
    const downloadPromise = page.waitForEvent("download", { timeout: 7000 });
    await exportButton.click({ force: true });
    let download;
    try {
      download = await downloadPromise;
    } catch (error) {
      const sourceRows = await page.evaluate(() => window.PSCVLResearchSource?.getRows?.() ?? []);
      throw new Error(`Research-record export produced no download. Source rows: ${JSON.stringify(sourceRows)}. Dialogs: ${dialogs.join(" | ") || "none"}. Page errors: ${errors.join(" | ") || "none"}. ${error.message}`);
    }
    expect(dialogs).toEqual([]);
    expect(download.suggestedFilename()).toContain(experiment.id);
    const file = join(tmpdir(), `psc-${experiment.id}-records.json`);
    await download.saveAs(file);
    const payload = JSON.parse(await readFile(file, "utf8"));
    await unlink(file);
    expect(payload.platform).toBe("PSC-VL");
    expect(payload.records.length).toBeGreaterThan(0);
    expect(payload.records[0].experimentId).toBe(experiment.id);
    expect(payload.records[0].measurements.length).toBeGreaterThan(0);

    await page.goto("/research/");
    await page.locator("#experimentId").selectOption(experiment.id);
    await page.locator("#sessionTitle").fill(`${experiment.id} browser integration`);
    await page.locator("#createSession").click();
    await expect(page.locator("#sessionSelect")).toContainText(`${experiment.id} browser integration`);
    await page.locator("#importFile").setInputFiles({
      name: `${experiment.id}-records.json`,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(payload))
    });
    await expect(page.locator("#importButton")).toBeEnabled();
    await page.locator("#importButton").click();
    await expect(page.locator("#recordCount")).toHaveText(String(payload.records.length));
    await expect(page.locator("#analysisSummary")).toContainText("validated analysis engine");
    await expect(page.locator("#analyse")).toBeDisabled();
    await expect(page.locator("#observationRows tr").first()).toContainText(payload.records[0].measurements[0].variable);

    const csvPromise = page.waitForEvent("download");
    await page.locator("#exportFilteredCsv").click({ force: true });
    const csvDownload = await csvPromise;
    expect(csvDownload.suggestedFilename()).toContain(experiment.id);
    expect(errors).toEqual([]);
  });
}
