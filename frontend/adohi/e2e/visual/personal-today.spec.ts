import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { captureViewport } from "../helpers/capture";
import { disableMotion, seedAdohiState } from "../helpers/state";

test.describe("Personal Today / Continue / Saved for later", () => {
  test("Today actions navigate to the expected objects", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Open" }).first().click();
    await expect(page).toHaveURL(/\/events\/meetup/);
    await expect(page.getByRole("heading", { name: "Accra Creators Meetup" }).first()).toBeVisible();
    expect(hydrationErrors(monitor)).toEqual([]);
    expect(monitor.pageErrors).toEqual([]);
  });

  test("Continue opens the university laptop collection", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Open collection" }).click();
    await expect(page).toHaveURL(/\/collections\/laptops/);
    await expect(page.getByText("Earned Discovery")).toBeVisible();
    await captureViewport(page, "personal-continue-collection", 1280, 800, "1280");
  });

  test("Saved for later shows the three product cards and See all", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Everyday Canvas Backpack" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "14-inch Studio Laptop" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quiet Studio Headphones" })).toBeVisible();
    await page.getByRole("link", { name: "See all" }).click();
    await expect(page).toHaveURL(/\/saved/);
    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
    await captureViewport(page, "personal-saved", 1280, 800, "1280");
  });
});
