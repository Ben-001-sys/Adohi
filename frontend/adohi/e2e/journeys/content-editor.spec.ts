import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { disableMotion, seedAdohiState } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

test.describe("Fixture content editor", () => {
  test.skip(live, "Uses foundation fixtures");

  test("content list and create remain usable on a narrow viewport", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/content");
    await expect(page.getByRole("heading", { name: "Content", exact: true })).toBeVisible();
    await page.goto("/create/post");
    await expect(page.getByRole("heading", { name: /Post|Content/i })).toBeVisible();
    await page.getByPlaceholder(/Name this/i).fill("Fixture note");
    await page.getByRole("button", { name: "Save draft" }).click();
  });
});

test.describe("Live Payload content editor", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("create, compose, save draft, preview and publish", async ({ page, request }) => {
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const schema = await request.get(`${coreUrl}/api/v1/content/schema`).catch(() => null);
    test.skip(!schema || schema.status() === 401 || schema.status() === 503, "Content schema requires a session");

    await disableMotion(page);
    await page.goto("/login?next=/create/content");
    const local = page.getByLabel("Local sign-in name");
    test.skip(!(await local.count()), "Local sign-in is not enabled");
    await local.fill(`editor-${Date.now()}`);
    await page.getByRole("button", { name: /Continue locally/i }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true");
    const monitor = attachPageMonitor(page);

    await expect(page.getByRole("heading", { name: "Create content" })).toBeVisible({ timeout: 20_000 });
    await page.getByPlaceholder("Name this piece").fill("Studio packing guide");
    await page.getByRole("button", { name: "Article" }).click();
    const blank = page.getByRole("button", { name: "Blank Article" });
    if (await blank.count()) await blank.click();
    await page.getByRole("button", { name: "Open editor" }).click();
    await expect(page.getByRole("heading", { name: "Studio packing guide" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Rich Text" }).click();
    await page.getByPlaceholder("Body").fill("Pack the camera first.");
    await page.getByRole("button", { name: "Product Collection" }).click();
    await page.getByRole("button", { name: "Select products" }).click();
    const product = page.locator(".library-picker-row").first();
    if (await product.count()) {
      await product.click();
      await page.getByRole("button", { name: "Add products" }).click();
    }
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByText(/Pack the camera first/i)).toBeVisible();
    const publish = page.getByRole("button", { name: "Publish" });
    if (await publish.count()) {
      await publish.click();
    }
    expect(hydrationErrors(monitor)).toEqual([]);
  });
});
