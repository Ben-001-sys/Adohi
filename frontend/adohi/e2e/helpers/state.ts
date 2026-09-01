import type { Page } from "@playwright/test";

export type PersonalState = {
  space?: "personal" | "creator" | "business" | "group";
  theme?: "light" | "dark";
  online?: boolean;
  dataSaver?: boolean;
  saved?: string[];
  cart?: string[];
  syncQueue?: Array<{ type: string; label: string; queuedAt: number }>;
  qualifiedViews?: number;
  collectionVisibility?: "Private" | "Unlisted" | "Public";
};

export const DEFAULT_PERSONAL_STATE: Required<PersonalState> = {
  space: "personal",
  theme: "light",
  online: true,
  dataSaver: false,
  saved: ["laptop-a"],
  cart: [],
  syncQueue: [],
  qualifiedViews: 17,
  collectionVisibility: "Unlisted",
};

export async function seedAdohiState(page: Page, overrides: PersonalState = {}): Promise<void> {
  const state = { ...DEFAULT_PERSONAL_STATE, ...overrides };
  await page.addInitScript((next) => {
    window.localStorage.setItem("adohi.space", next.space);
    window.localStorage.setItem("adohi.theme", next.theme);
    window.localStorage.setItem("adohi.online", String(next.online));
    window.localStorage.setItem("adohi.dataSaver", String(next.dataSaver));
    window.localStorage.setItem("adohi.saved", JSON.stringify(next.saved));
    window.localStorage.setItem("adohi.cart", JSON.stringify(next.cart));
    window.localStorage.setItem("adohi.syncQueue", JSON.stringify(next.syncQueue));
    window.localStorage.setItem("adohi.qualifiedViews", String(next.qualifiedViews));
    window.localStorage.setItem("adohi.collectionVisibility", next.collectionVisibility);
    window.localStorage.setItem("adohi.account", "ama");
  }, state);
}

export async function disableMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
}
