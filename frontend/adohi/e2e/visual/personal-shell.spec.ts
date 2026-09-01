import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { captureViewport } from "../helpers/capture";
import { disableMotion, seedAdohiState } from "../helpers/state";
import { hasHorizontalOverflow } from "../helpers/overflow";

test.describe("Personal shell and context switcher", () => {
  test("sidebar navigation reaches Saved, Collections, and Offline", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const sidebar = page.getByRole("complementary", { name: "Primary" });
    await sidebar.getByRole("link", { name: "Saved" }).click();
    await expect(page).toHaveURL(/\/saved/);
    await sidebar.getByRole("link", { name: "Collections" }).click();
    await expect(page).toHaveURL(/\/collections/);
    await sidebar.getByRole("link", { name: "Offline" }).click();
    await expect(page).toHaveURL(/\/offline/);
    expect(monitor.pageErrors).toEqual([]);
    expect(hydrationErrors(monitor)).toEqual([]);
  });

  test("Space switcher lists Personal, Creator, Business, and Group", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await page.getByRole("button", { name: /Ama's Personal Space/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Switch Space" })).toBeVisible();
    await expect(dialog.getByText("Ama's Personal Space")).toBeVisible();
    await expect(dialog.getByText("Ama Creates")).toBeVisible();
    await expect(dialog.getByText("Acme Studio")).toBeVisible();
    await expect(dialog.getByText("Friends Trip")).toBeVisible();
    await captureViewport(page, "personal-space-switcher", 1280, 800, "1280");
    await dialog.getByRole("button", { name: /Ama Creates/ }).click();
    await expect(page.getByRole("heading", { name: "Ama Creates" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Primary" }).getByRole("link", { name: "Public Space" })).toBeVisible();
  });

  test("Create and Search overlays open from the shell", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Search Adohi or run an action" }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Search Adohi or run an action" })).toBeVisible();
    await captureViewport(page, "personal-search", 1280, 800, "1280");
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("complementary", { name: "Primary" }).getByRole("button", { name: /Create/ }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: /Create in Ama's Personal Space/ })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Collection")).toBeVisible();
    await captureViewport(page, "personal-create", 1280, 800, "1280");
  });

  test("command palette opens with Control+K", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    await page.keyboard.press("Control+K");
    await expect(page.getByRole("dialog").getByPlaceholder("Search objects or actions…")).toBeVisible();
  });

  test("mobile bottom nav is present at 360 and does not overflow", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Home" })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-home", 360, 800, "360");
  });
});
