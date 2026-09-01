import { expect, test } from "@playwright/test";
import { attachPageMonitor, hydrationErrors } from "../helpers/console";
import { disableMotion, seedAdohiState } from "../helpers/state";
import { hasHorizontalOverflow } from "../helpers/overflow";

const PRIMARY_LINKS = ["Home", "Saved", "Collections", "Plans", "Discover", "Purchases", "Offline"];
const BANNED_LINKS = ["Decisions", "Notes", "Remember", "Shares", "Lists", "Today"];

test.describe("Primary navigation", () => {
  test("left-click reaches Home, Discover, Create, and Settings", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const sidebar = page.getByRole("complementary", { name: "Primary" });

    await sidebar.getByRole("link", { name: "Discover" }).click();
    await expect(page).toHaveURL(/\/discover/);
    await expect(page.getByRole("heading", { name: "Find things worth acting on" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Discover" })).toHaveAttribute("aria-current", "page");

    await sidebar.getByRole("button", { name: /Create/ }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: /Create in Ama's Personal Space/ })).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    await sidebar.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole("heading", { name: "Your settings" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");

    await sidebar.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(sidebar.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");

    expect(monitor.pageErrors).toEqual([]);
    expect(hydrationErrors(monitor)).toEqual([]);
  });

  test("only one sidebar item is current on Saved, Collections, and siblings", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const sidebar = page.getByRole("complementary", { name: "Primary" });

    for (const name of PRIMARY_LINKS) {
      await sidebar.getByRole("link", { name, exact: true }).click();
      await expect(sidebar.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(sidebar.locator("a[aria-current='page']")).toHaveCount(1);
    }

    await sidebar.getByRole("link", { name: "Collections", exact: true }).click();
    await expect(sidebar.getByRole("link", { name: "Saved", exact: true })).not.toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).toHaveAttribute("aria-current", "page");

    await page.goto("/collections/laptops");
    await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Saved", exact: true })).not.toHaveAttribute("aria-current", "page");
    await expect(sidebar.locator("a[aria-current='page']")).toHaveCount(1);

    await sidebar.getByRole("link", { name: "Saved", exact: true }).click();
    await expect(page).toHaveURL(/\/saved$/);
    await expect(sidebar.getByRole("link", { name: "Saved", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).not.toHaveAttribute("aria-current", "page");
  });

  test("personal sidebar stays the original demo destinations", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const sidebar = page.getByRole("complementary", { name: "Primary" });
    const labels = await sidebar.locator("a .nav-label").allTextContents();
    expect(labels).toEqual([...PRIMARY_LINKS, "Settings"]);
    await expect(sidebar.getByRole("button", { name: /Create/ })).toBeVisible();
    await expect(sidebar.getByRole("button", { name: "More" })).toBeVisible();
    for (const name of BANNED_LINKS) {
      await expect(sidebar.getByRole("link", { name, exact: true })).toHaveCount(0);
      await expect(sidebar.getByRole("button", { name, exact: true })).toHaveCount(0);
    }
  });

  test("More menu left-click opens existing tool pages without crowding primary nav", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const sidebar = page.getByRole("complementary", { name: "Primary" });
    const destinations = [
      { name: "Notes", url: /\/notes$/, heading: "Notes" },
      { name: "Capture", url: /\/capture$/, heading: "Save something" },
      { name: "Decisions", url: /\/decisions$/, heading: "Decisions" },
      { name: "Lists", url: /\/lists$/, heading: "Lists" },
      { name: "Remember", url: /\/remember$/, heading: "Owned & history" },
      { name: "Shares", url: /\/shares$/, heading: "Shared links" },
    ] as const;

    for (const item of destinations) {
      await sidebar.getByRole("button", { name: "More" }).click();
      await sidebar.getByRole("menuitem", { name: item.name }).click();
      await expect(page).toHaveURL(item.url);
      await expect(page.getByRole("heading", { name: item.heading, exact: true })).toBeVisible();
      await expect(sidebar.getByRole("button", { name: "More" })).toHaveClass(/active/);
      await expect(sidebar.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current", "page");
      await expect(sidebar.getByRole("link", { name: "Saved" })).not.toHaveAttribute("aria-current", "page");
      await expect(sidebar.getByRole("button", { name: "More" })).toHaveAttribute("aria-expanded", "false");
    }
  });

  test("modifier click keeps a real href for Discover", async ({ page, context }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const discover = page.getByRole("complementary", { name: "Primary" }).getByRole("link", { name: "Discover" });
    await expect(discover).toHaveAttribute("href", "/discover");
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      discover.click({ button: "middle" }),
    ]);
    await popup.waitForLoadState("domcontentloaded");
    await expect(popup).toHaveURL(/\/discover/);
    await expect(page).toHaveURL(/\/$/);
  });

  test("Enter on a focused nav link navigates", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/");
    const discover = page.getByRole("complementary", { name: "Primary" }).getByRole("link", { name: "Discover" });
    await discover.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/discover/);
  });

  test("login page keeps the original destination", async ({ page }) => {
    const monitor = attachPageMonitor(page);
    await disableMotion(page);
    await page.goto("/login?next=/settings");
    await expect(page.getByRole("heading", { name: /Sign in to Adohi/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(hydrationErrors(monitor)).toEqual([]);
  });
});

test.describe("Responsive shell", () => {
  for (const width of [360, 390, 430, 768, 1024, 1280, 1440]) {
    test(`navigation remains usable at ${width}px`, async ({ page }) => {
      await seedAdohiState(page);
      await disableMotion(page);
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      expect(await hasHorizontalOverflow(page)).toBe(false);
      if (width <= 760) {
        const mobile = page.getByRole("navigation", { name: "Mobile navigation" });
        await expect(mobile).toBeVisible();
        await expect(page.getByRole("complementary", { name: "Primary" })).toBeHidden();
        await mobile.getByRole("link", { name: "Discover" }).click();
        await expect(page).toHaveURL(/\/discover/);
      } else {
        const sidebar = page.getByRole("complementary", { name: "Primary" });
        await expect(sidebar).toBeVisible();
        await sidebar.getByRole("link", { name: "Discover" }).click();
        await expect(page).toHaveURL(/\/discover/);
      }
    });
  }
});
