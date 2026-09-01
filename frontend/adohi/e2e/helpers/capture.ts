import { expect, test, type Page } from "@playwright/test";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { VIEWPORTS } from "./viewports";

export const CAPTURE_DIR = path.join(process.cwd(), "e2e/screenshots/captured");

export function screenshotName(routeSlug: string, viewport: string): string {
  return `${routeSlug}--${viewport}.png`;
}

export async function captureViewport(page: Page, routeSlug: string, width: number, height: number, name: string): Promise<string> {
  mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  const file = path.join(CAPTURE_DIR, screenshotName(routeSlug, name));
  await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
  return file;
}

export async function captureViewportMatrix(page: Page, routeSlug: string): Promise<string[]> {
  const files: string[] = [];
  for (const viewport of VIEWPORTS) {
    files.push(await captureViewport(page, routeSlug, viewport.width, viewport.height, viewport.name));
  }
  return files;
}

export async function compareIfBaselineExists(page: Page, name: string): Promise<void> {
  if (process.env.ADOHI_SKIP_SNAPSHOTS === "1") return;
  const baseline = path.join(process.cwd(), "e2e/screenshots/baselines", name);
  if (!existsSync(baseline)) {
    test.info().annotations.push({ type: "note", description: `No approved baseline yet: ${name}` });
    return;
  }
  await expect(page).toHaveScreenshot(name, {
    fullPage: true,
    animations: "disabled",
    maxDiffPixelRatio: 0.03,
  });
}
