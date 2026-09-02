import { expect, test } from "@playwright/test";
import { disableMotion, seedAdohiState } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

test.describe("First-run onboarding (fixtures)", () => {
  test.skip(live, "Uses foundation fixtures");

  test("direct signup copy is lightweight personal utility", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/start");
    await expect(page.getByRole("heading", { name: /Save things/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start saving" })).toBeVisible();
    await page.getByRole("button", { name: "Start saving" }).click();
    await expect(page).toHaveURL(/\/saved/);
  });

  test("login copy still explains product and collection continuation", async ({ page }) => {
    await disableMotion(page);
    await page.goto("/login?next=/products/backpack%3Fintent%3Dsave");
    await expect(page.getByText(/keep this saved/i)).toBeVisible();
    await page.goto("/login?next=/shared/K7mQ4x%3Fintent%3Dsave");
    await expect(page.getByText(/keep this saved/i)).toBeVisible();
  });
});

test.describe("First-run onboarding (live)", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("new direct signup lands on /start then Personal utility", async ({ page, request }) => {
    test.setTimeout(90_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    await disableMotion(page);
    await page.goto("/login?next=/");
    const local = page.getByLabel("Local sign-in name");
    test.skip(!(await local.count()), "Local sign-in is not enabled");
    await local.fill(`onboard-${Date.now()}`);
    await page.getByRole("button", { name: /Continue locally/i }).click();
    await expect(page).toHaveURL(/\/start/);
    await expect(page.getByRole("heading", { name: /Save things/i })).toBeVisible();
    await page.getByRole("button", { name: "Start saving" }).click();
    await expect(page).toHaveURL(/\/saved/);
    await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  });

  test("product continuation skips /start and restores the product", async ({ page, request }) => {
    test.setTimeout(90_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const catalog = await request.get(`${coreUrl}/api/v1/commerce/products`);
    test.skip(!catalog.ok(), "Commerce catalog is not available");
    const items = ((await catalog.json()) as { items: Array<{ id: string; name: string }> }).items;
    test.skip(!items.length, "No products");
    const product = items[0];
    await disableMotion(page);
    await page.goto(`/login?next=/products/${product.id}`);
    const local = page.getByLabel("Local sign-in name");
    test.skip(!(await local.count()), "Local sign-in is not enabled");
    await local.fill(`onboard-product-${Date.now()}`);
    await page.getByRole("button", { name: /Continue locally/i }).click();
    await expect(page).toHaveURL(new RegExp(`/products/${product.id}`));
    await expect(page).not.toHaveURL(/\/start/);
    await expect(page.getByRole("heading", { name: product.name }).first()).toBeVisible();
  });
});
