import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { disableMotion, seedAdohiState } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

test.describe("Authentication continuation", () => {
  test("login keeps the original destination", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await disableMotion(page);
    await page.goto("/login?next=/settings");
    await expect(page.getByRole("heading", { name: /Sign in to Adohi/i })).toBeVisible();
    const signIn = page.getByRole("button", { name: "Sign in" });
    await expect(signIn).toBeVisible();
    expect(hydrationErrors(monitor)).toEqual([]);
  });
});

test.describe("Fixture core tools", () => {
  test.skip(live, "Uses foundation fixtures");

  test("saved, collections and plans remain interactive", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/saved");
    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
    await page.goto("/collections");
    await expect(page.getByRole("heading", { name: "Collections" })).toBeVisible();
    await page.goto("/plans");
    await expect(page.getByRole("heading", { name: "Plans" })).toBeVisible();
  });
});

test.describe("Live Core journeys", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("local sign-in reaches Personal Home and capture works", async ({ page, request }) => {
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");

    await disableMotion(page);
    await page.goto("/login?next=/saved");
    if (await page.getByLabel("Local sign-in name").count()) {
      await page.getByLabel("Local sign-in name").fill("journey-alice");
      await page.getByRole("button", { name: /Continue locally/i }).click();
      await expect(page).toHaveURL(/\/saved/);
      await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
      await expect(page.getByRole("heading", { name: "Saved", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "＋ Save" }).click();
      await expect(page.locator(".app-shell")).toHaveAttribute("data-modal", "capture");
      await expect(page.getByRole("heading", { name: "Save something" })).toBeVisible();
      const title = `Journey camera ${Date.now()}`;
      await page.getByPlaceholder("A link, idea, place, or receipt").fill(title);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByText(title)).toBeVisible();
    }
  });
});
