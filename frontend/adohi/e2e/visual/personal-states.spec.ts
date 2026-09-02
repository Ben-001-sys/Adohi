import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { captureViewport } from "../helpers/capture";
import { disableMotion, seedAdohiState } from "../helpers/state";
import { hasHorizontalOverflow } from "../helpers/overflow";

test.describe("Personal edge states", () => {
  test("empty Saved uses the human empty state", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page, { saved: [] });
    await disableMotion(page);
    await page.goto("/saved");
    await expect(page.getByRole("heading", { name: "Nothing saved yet" })).toBeVisible();
    await expect(page.getByText("Save things you want to compare, remember or share.")).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(hydrationErrors(monitor)).toEqual([]);
    await captureViewport(page, "personal-saved-empty", 1280, 800, "1280");
  });

  test("offline state is visible and checkout remains blocked", async ({ page }) => {
    await seedAdohiState(page, { online: false, cart: ["backpack"] });
    await disableMotion(page);
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "Offline" })).toBeVisible();
    await expect(page.getByText(/Safe local edits still work/)).toBeVisible();
    await captureViewport(page, "personal-offline", 1280, 800, "1280");
    await page.goto("/checkout");
    await expect(page.getByRole("button", { name: "Place simulated order" })).toBeDisabled();
    await expect(page.getByText(/Server confirmation required/)).toBeVisible();
  });

  test("syncing queue shows waiting changes", async ({ page }) => {
    await seedAdohiState(page, {
      online: false,
      syncQueue: [{ type: "save", label: "Saved Everyday Canvas Backpack", queuedAt: 1 }],
    });
    await disableMotion(page);
    await page.goto("/offline");
    await expect(page.getByText("Saved Everyday Canvas Backpack")).toBeVisible();
    await expect(page.getByText("Waiting").first()).toBeVisible();
    await captureViewport(page, "personal-sync-waiting", 1280, 800, "1280");
  });

  test("one saved item and many saved items both stay on the grid", async ({ page }) => {
    await seedAdohiState(page, { saved: ["laptop-a"] });
    await disableMotion(page);
    await page.goto("/saved");
    await expect(page.getByRole("heading", { name: "14-inch Studio Laptop" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Everyday Canvas Backpack" })).toHaveCount(0);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-saved-one", 1280, 800, "1280");

    await seedAdohiState(page, { saved: ["backpack", "laptop-a", "headphones", "guide"] });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Everyday Canvas Backpack" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Workspace Setup Guide" })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-saved-many", 1280, 800, "1280");
  });

  test("saved item popover menu and thumbnails use product images", async ({ page }) => {
    await seedAdohiState(page, { saved: ["backpack"] });
    await disableMotion(page);
    await page.goto("/saved");

    const productImage = page.locator(".saved-product-card .object-thumb img").first();
    await expect(productImage).toBeVisible();
    await expect(productImage).toHaveAttribute("src", /unsplash|images/);

    const moreButton = page.getByRole("button", { name: "More actions" });
    await moreButton.click();
    await expect(page.locator(".action-menu")).toBeVisible();
    await expect(page.getByRole("link", { name: "Share" })).toBeVisible();
  });

  test("empty cart uses the human empty state", async ({ page }) => {
    await seedAdohiState(page, { cart: [] });
    await disableMotion(page);
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-cart-empty", 1280, 800, "1280");
  });

  test("long title, missing thumb, and long currency do not overflow", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await page.getByRole("heading", { name: /Good evening, Ama/ }).evaluate((node) => {
      node.textContent = "Good evening, Ama Mensah-with-an-extraordinarily-long-international-display-name";
    });
    await page.locator(".object-thumb").first().evaluate((node) => {
      node.textContent = "";
    });
    await page.locator(".price").first().evaluate((node) => {
      node.textContent = "₦1,000,000,000.00 · Approx. GH₵15,000,000,000";
    });
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-home-long-title", 360, 800, "360");
  });

  test("unknown route shows the missing-surface empty state", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/this-surface-does-not-exist");
    await expect(page.getByRole("heading", { name: /That surface isn't here/ })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await captureViewport(page, "personal-not-found", 1280, 800, "1280");
  });

  test("slow first paint still reaches a usable Personal Home", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.route("**/*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.continue();
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Good evening, Ama/i })).toBeVisible({ timeout: 20_000 });
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });
});
