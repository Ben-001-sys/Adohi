import type { PromoteDraft, SpaceId, SyncChange, Theme } from "@/domains/types";

export const STORAGE_KEYS = {
  space: "adohi.space",
  theme: "adohi.theme",
  dataSaver: "adohi.dataSaver",
  online: "adohi.online",
  syncQueue: "adohi.syncQueue",
  saved: "adohi.saved",
  cart: "adohi.cart",
  qualifiedViews: "adohi.qualifiedViews",
  collectionVisibility: "adohi.collectionVisibility",
  account: "adohi.account",
  content: "adohi.content",
  affiliate: "adohi.affiliate",
} as const;

export type PersistedState = {
  activeSpace: SpaceId;
  theme: Theme;
  dataSaver: boolean;
  online: boolean;
  syncQueue: SyncChange[];
  saved: string[];
  cart: string[];
  qualifiedViews: number;
  collectionVisibility: "Private" | "Unlisted" | "Public";
  accountId: string;
};

export const DEFAULT_PERSISTED: PersistedState = {
  activeSpace: "personal",
  theme: "light",
  dataSaver: false,
  online: true,
  syncQueue: [],
  saved: ["laptop-a"],
  cart: [],
  qualifiedViews: 17,
  collectionVisibility: "Unlisted",
  accountId: "ama",
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadPersisted(): PersistedState {
  if (typeof window === "undefined") return DEFAULT_PERSISTED;
  return {
    activeSpace: (localStorage.getItem(STORAGE_KEYS.space) as SpaceId) || DEFAULT_PERSISTED.activeSpace,
    theme: (localStorage.getItem(STORAGE_KEYS.theme) as Theme) || DEFAULT_PERSISTED.theme,
    dataSaver: localStorage.getItem(STORAGE_KEYS.dataSaver) === "true",
    online: localStorage.getItem(STORAGE_KEYS.online) !== "false",
    syncQueue: readJson(STORAGE_KEYS.syncQueue, DEFAULT_PERSISTED.syncQueue),
    saved: readJson(STORAGE_KEYS.saved, DEFAULT_PERSISTED.saved),
    cart: readJson(STORAGE_KEYS.cart, DEFAULT_PERSISTED.cart),
    qualifiedViews: Number(localStorage.getItem(STORAGE_KEYS.qualifiedViews) || DEFAULT_PERSISTED.qualifiedViews),
    collectionVisibility:
      (localStorage.getItem(STORAGE_KEYS.collectionVisibility) as PersistedState["collectionVisibility"]) ||
      DEFAULT_PERSISTED.collectionVisibility,
    accountId: localStorage.getItem(STORAGE_KEYS.account) || DEFAULT_PERSISTED.accountId,
  };
}

export function savePersisted(state: PersistedState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.space, state.activeSpace);
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  localStorage.setItem(STORAGE_KEYS.dataSaver, String(state.dataSaver));
  localStorage.setItem(STORAGE_KEYS.online, String(state.online));
  localStorage.setItem(STORAGE_KEYS.syncQueue, JSON.stringify(state.syncQueue));
  localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(state.saved));
  localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
  localStorage.setItem(STORAGE_KEYS.qualifiedViews, String(state.qualifiedViews));
  localStorage.setItem(STORAGE_KEYS.collectionVisibility, state.collectionVisibility);
  localStorage.setItem(STORAGE_KEYS.account, state.accountId);
}

export const DEFAULT_PROMOTE: PromoteDraft = {
  goal: "More attendees",
  audience: "Recommended",
  budget: 120,
  duration: 5,
};

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
