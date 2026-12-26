import { test, expect } from "@playwright/test";

test("stellar astrophysics lab loads with reference stars and interactive modules", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/experiments/stellar-astrophysics/");
  await expect(page.locator("h1")).toHaveText("Stellar Astrophysics and H–R Diagram Lab");
  await expect(page.locator("#starSelect option")).toHaveCount(13);
  await expect(page.locator("#starList .star-btn")).toHaveCount(12);
  await expect(page.locator("#mLum")).toHaveText("1.00 L☉");
  await expect(page.locator("#mRad")).toHaveText("1.00 R☉");
  await expect(page.locator("#mClass")).toHaveText("G");

  await page.locator("#starSelect").selectOption("siriusB");
  await expect(page.locator("#mClass")).toHaveText("B");
  await expect(page.locator("#interpretation")).toContainText("hot but faint");

  await page.locator('[data-tab="hr"]').click();
  await expect(page.locator("#hrCanvas")).toBeVisible();
  await page.locator("#plotCurrent").click();
  await expect(page.locator("#hrStatus")).toContainText("Hypothetical star plotted");

  await page.locator('[data-tab="activities"]').click();
  await page.locator('button[data-q="2"][data-a="b"]').click();
  await expect(page.locator("#f2")).toContainText("Correct");
  await expect(page.locator("#downloadCSV")).toBeVisible();
  await expect(page.locator("#downloadReport")).toBeVisible();
  expect(errors).toEqual([]);
});

test("stellar experiment is listed as the third Space Science experiment", async ({ page }) => {
  await page.goto("/");
  await page.locator('.lab-card[data-domain="space-science"]').click();
  const cards = page.locator('.experiment-card[data-domain="space-science"]:visible');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(2)).toContainText("Stellar Astrophysics and H–R Diagram Lab");
  await expect(cards.nth(2).locator("a.open-experiment")).toHaveAttribute("href", "experiments/stellar-astrophysics/");
});
