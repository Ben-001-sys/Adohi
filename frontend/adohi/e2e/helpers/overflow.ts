import type { Page } from "@playwright/test";

export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth > root.clientWidth + 1;
  });
}

export async function minTouchTargetViolations(page: Page, min = 42): Promise<number> {
  return page.evaluate((minimum) => {
    const selectors = "a.nav-button, .bottom-nav a, .bottom-nav button, .button, .space-button, .icon-button, .avatar-button, .secondary-action";
    const nodes = [...document.querySelectorAll<HTMLElement>(selectors)];
    return nodes.filter((node) => {
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      return box.height < minimum && box.width < minimum;
    }).length;
  }, min);
}
