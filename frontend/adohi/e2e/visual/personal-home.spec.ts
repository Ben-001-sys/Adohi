import { expect, test } from "@playwright/test";
import { attachPageMonitor, criticalFailedRequests, hydrationErrors } from "../helpers/console";
import { captureViewport, captureViewportMatrix, compareIfBaselineExists, screenshotName } from "../helpers/capture";
import { disableMotion, seedAdohiState } from "../helpers/state";
import { hasHorizontalOverflow } from "../helpers/overflow";
import { VIEWPORTS } from "../helpers/viewports";

test.describe("Personal Home", () => {
  test("renders shell and primary Personal sections at 1280", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Good evening, Ama/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to Home" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ama's Personal Space/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Continue" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Saved for later" })).toBeVisible();
    await expect(page.getByText("Best laptops for university under GH₵10,000")).toBeVisible();
    await expect(page.getByText("Accra Creators Meetup")).toBeVisible();
    await expect(page.getByText("Everything is synced")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Primary" })).toBeVisible();
    expect(hydrationErrors(monitor)).toEqual([]);
    expect(monitor.pageErrors).toEqual([]);
    expect(monitor.consoleErrors).toEqual([]);
    expect(criticalFailedRequests(monitor)).toEqual([]);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-home", 1280, 800, "1280");
    await compareIfBaselineExists(page, screenshotName("personal-home", "1280"));
  });

  test("captures the required viewport matrix without overflow", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Good evening, Ama/i })).toBeVisible();
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(page.getByRole("heading", { name: /Good evening, Ama/i })).toBeVisible();
      expect(await hasHorizontalOverflow(page), `overflow at ${viewport.name}`).toBe(false);
      if (viewport.width <= 760) {
        await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
      } else {
        await expect(page.getByRole("complementary", { name: "Primary" })).toBeVisible();
      }
    }
    await captureViewportMatrix(page, "personal-home");
    expect(monitor.pageErrors).toEqual([]);
    expect(hydrationErrors(monitor)).toEqual([]);
  });
});
