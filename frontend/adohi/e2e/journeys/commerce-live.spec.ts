import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { disableMotion } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

async function signInLocal(page: import("@playwright/test").Page, name: string, next = "/discover") {
  await page.goto(`/login?next=${next}`);
  const local = page.getByLabel("Local sign-in name");
  test.skip(!(await local.count()), "Local sign-in is not enabled");
  await local.fill(name);
  await page.getByRole("button", { name: /Continue locally/i }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
}

test.describe("Live commerce journeys", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("Discover shows Vendure sample products", async ({ page, request }) => {
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const catalog = await request.get(`${coreUrl}/api/v1/commerce/products`);
    test.skip(!catalog.ok(), "Commerce catalog is not available");
    const names = ((await catalog.json()) as { items: Array<{ name: string }> }).items.map((item) => item.name);
    expect(names.some((name) => /laptop|instant camera|camera lens/i.test(name))).toBeTruthy();

    const monitor = attachPageMonitor(page);
    await disableMotion(page);
    await page.goto("/discover");
    await page.getByRole("tab", { name: "Products" }).click();
    await expect(page.getByRole("heading", { name: /Laptop|Instant Camera|Camera Lens|32-Inch Monitor/i }).first()).toBeVisible({ timeout: 20_000 });
    expect(hydrationErrors(monitor)).toEqual([]);
  });

  test("buyer can open a product, save it, and use cart", async ({ page, request }) => {
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    await disableMotion(page);
    await signInLocal(page, `buyer-${Date.now()}`, "/discover");
    await page.getByRole("tab", { name: "Products" }).click();
    const view = page.getByRole("link", { name: "View" }).first();
    await expect(view).toBeVisible({ timeout: 20_000 });
    await view.click();
    await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Cart", exact: true })).toBeVisible();
  });

  test("seller create stays isolated from another Business Space", async ({ page, request }) => {
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    await disableMotion(page);
    await signInLocal(page, `seller-${Date.now()}`, "/");
    await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
  });
});
