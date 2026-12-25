import { test, expect } from "@playwright/test";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const experiments = [
  { slug: "solar-photovoltaic-cell", code: "RESL-001", title: "Solar Photovoltaic Cell Characteristics", control: "#control-irradiance" },
  { slug: "wind-energy-conversion", code: "RESL-002", title: "Wind Energy Conversion", control: "#control-windSpeedMps" },
  { slug: "solar-thermal-collector", code: "RESL-003", title: "Solar Thermal Energy Collector", control: "#control-irradiance" },
  { slug: "hybrid-renewable-energy", code: "RESL-004", title: "Hybrid Renewable Energy System", control: "#control-batteryCapacityKWh" }
];

for (const experiment of experiments) {
  test(`${experiment.code}: loads, recalculates, records observations and exports CSV`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`/experiments/${experiment.slug}/`);
    await expect(page.locator("h1")).toHaveText(experiment.title);
    await expect(page.locator(".re-hero > p")).not.toContainText("r=>");
    await expect(page.locator(".re-hero > p")).not.toContainText("Isc_A");
    await expect(page.locator(".re-hero > p")).not.toBeEmpty();
    await expect(page.locator("#status")).toContainText("Simulation updated");
    await expect(page.locator("#metrics .re-metric").first()).toBeVisible();
    await expect(page.locator("#charts canvas")).toHaveCount(2);
    await expect(page.locator("#quizForm .re-question")).toHaveCount(5);

    const control = page.locator(experiment.control);
    await control.evaluate(element => {
      const min = Number(element.min), max = Number(element.max);
      element.value = String(min + (max - min) * 0.7);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await expect(page.locator("#status")).toContainText("Simulation updated");

    await page.locator("#recordObservation").click();
    await expect(page.locator("#tableBody tr")).toHaveCount(1);
    await expect(page.locator("#exportCsv")).toBeEnabled();

    const downloadPromise = page.waitForEvent("download");
    await page.locator("#exportCsv").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`PSC-${experiment.code}-observations.csv`);
    const file = join(tmpdir(), `psc-${experiment.slug}-observations.csv`);
    await download.saveAs(file);
    const csv = await readFile(file, "utf8");
    await unlink(file);
    expect(csv).toContain("trial");
    expect(csv).toContain("recorded_at");
    expect(csv).toContain(experiment.code === "RESL-004" ? "Renewable_served_percent" : experiment.code === "RESL-003" ? "Useful_heat_W" : experiment.code === "RESL-002" ? "Electrical_power_W" : "Pmax_W");
    expect(errors).toEqual([]);
  });
}

test("homepage exposes all nine laboratories and filters all four renewable experiments", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".lab-card")).toHaveCount(9);
  await page.locator('.lab-card[data-domain="renewable-energy"]').click();
  await expect(page.locator("#experimentHeading")).toHaveText("Renewable Energy Systems Experiments");
  const renewableCards = page.locator('.experiment-card[data-domain="renewable-energy"]:visible');
  await expect(renewableCards).toHaveCount(4);
  await expect(page.locator('#experimentGrid .experiment-card[data-domain="renewable-energy"]')).toHaveCount(4);
  const columnCount = await page.locator("#experimentGrid").evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(columnCount).toBe(page.viewportSize().width <= 720 ? 1 : page.viewportSize().width <= 1050 ? 2 : 4);
  const filterButton = page.locator("#clearDomainFilter");
  await expect(filterButton).toBeVisible();
  const filterColors = await filterButton.evaluate(element => ({ color: getComputedStyle(element).color, background: getComputedStyle(element).backgroundColor }));
  expect(filterColors.color).not.toBe("rgb(255, 255, 255)");
  await expect(renewableCards.nth(0)).toContainText("Solar Photovoltaic Cell Characteristics");
  await expect(renewableCards.nth(1)).toContainText("Wind Energy Conversion");
  await expect(renewableCards.nth(2)).toContainText("Solar Thermal Energy Collector");
  await expect(renewableCards.nth(3)).toContainText("Hybrid Renewable Energy System");
});

test("homepage search can find the photovoltaic experiment", async ({ page }) => {
  await page.goto("/");
  await page.locator("#searchInput").fill("photovoltaic");
  await page.locator("#searchForm button[type=submit]").click();
  await expect(page.locator('.experiment-card[data-domain="renewable-energy"]:visible')).toHaveCount(1);
  await expect(page.locator('.experiment-card[data-domain="renewable-energy"]:visible')).toContainText("Solar Photovoltaic Cell Characteristics");
});
