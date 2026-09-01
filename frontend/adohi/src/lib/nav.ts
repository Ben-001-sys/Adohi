import type { Space } from "@/domains/types";

export const MORE_NAV_ITEMS = [
  { href: "/notes", icon: "note", label: "Notes" },
  { href: "/capture", icon: "download", label: "Capture" },
  { href: "/decisions", icon: "compare", label: "Decisions" },
  { href: "/lists", icon: "list", label: "Lists" },
  { href: "/remember", icon: "archive", label: "Remember" },
  { href: "/shares", icon: "share", label: "Shares" },
  { href: "/following", icon: "people", label: "Following" },
] as const;

export const MORE_NAV_HREFS = MORE_NAV_ITEMS.map((item) => item.href);

function navHrefs(space: Space): string[] {
  const hrefs: string[] = [];
  for (const item of space.nav) hrefs.push(item.href);
  for (const item of space.mobile) {
    if (item.href !== "create") hrefs.push(item.href);
  }
  hrefs.push("/settings");
  return [...new Set(hrefs)];
}

function isPathMatch(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/settings") return pathname === "/settings";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function bestMatchingHref(pathname: string, space: Space): string | null {
  const candidates = navHrefs(space);
  let best: string | null = null;
  for (const href of candidates) {
    if (!isPathMatch(pathname, href)) continue;
    if (best === null || href.length > best.length) best = href;
  }
  if (best) return best;
  if (candidates.includes("/purchases") && !candidates.includes("/orders") && pathname.startsWith("/orders/")) {
    return "/purchases";
  }
  return null;
}

export function isNavActive(pathname: string, href: string, space: Space): boolean {
  return bestMatchingHref(pathname, space) === href;
}

export function isMoreItemActive(pathname: string, href: string): boolean {
  return isPathMatch(pathname, href);
}

export function isMoreSectionActive(pathname: string): boolean {
  return MORE_NAV_HREFS.some((href) => isPathMatch(pathname, href));
}
