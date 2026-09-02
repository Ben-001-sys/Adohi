"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { SPACE_CATALOG, SPACE_INTENTS, isCoreSpace, spaceFromCatalog } from "@/config/capabilities";
import { APP_SPACE_COOKIE, isLiveMode } from "@/config/runtime";
import type {
  Account,
  AffiliateLink,
  Collection,
  ContentBlock,
  ContentItem,
  Order,
  PromoteDraft,
  SearchResult,
  ShareLinkState,
  Space,
  SpaceId,
  SyncChange,
  Theme,
  ToastMessage,
  Visibility,
} from "@/domains/types";
import { ACCOUNTS, AFFILIATE_LINKS, COLLECTIONS, INITIAL_CONTENT, INITIAL_ORDER, POLICY, productById } from "@/fixtures/ama";
import { DEFAULT_PERSISTED, DEFAULT_PROMOTE, loadPersisted, savePersisted, sleep } from "@/adapters/mock/persistence";
import { mockCommerce, mockPromotion, mockSearch, mockSync } from "@/adapters/mock/services";
import { AdohiApiError } from "@/services/api/errors";
import type {
  DecisionResponse,
  ListResponse,
  NoteResponse,
  OwnedItemResponse,
  PlanResponse,
  ReminderResponse,
  SavedItemResponse,
  ShareResponse,
  TaskResponse,
  TodayResponse,
} from "@/services/api/types";
import { identityRepository } from "@/repositories/identity";
import { cartRepository, productRepository } from "@/repositories/commerce";
import {
  captureRepository,
  collectionRepository,
  contentRepository,
  decisionRepository,
  listRepository,
  noteRepository,
  ownedRepository,
  planRepository,
  shareRepository,
  taskRepository,
} from "@/repositories/tools";
import { liveCreateSpace, useLiveSession, useLiveWorkspace, type SessionStatus } from "./live";
import { loginHref, type ContinueIntent } from "@/services/identity/continue";

export type ModalKind =
  | "spaces"
  | "account"
  | "create"
  | "search"
  | "share"
  | "capture"
  | "return"
  | "bulk"
  | "bulk-running"
  | "bulk-result"
  | "delivery-problem"
  | "policy"
  | "affiliate-link"
  | "create-space"
  | "dispute";

export type DataMode = "live" | "fixtures";

type AppContextValue = {
  ready: boolean;
  dataMode: DataMode;
  sessionStatus: SessionStatus;
  authenticated: boolean;
  capabilities: string[];
  personalSpaceId: string | null;
  principalName: string;
  principalId: string | null;
  spaceLoading: boolean;
  spaceError: string | null;
  savedItems: SavedItemResponse[];
  lists: ListResponse[];
  plans: PlanResponse[];
  tasks: TaskResponse[];
  reminders: ReminderResponse[];
  todayBundle: TodayResponse;
  decisions: DecisionResponse[];
  notes: NoteResponse[];
  ownedItems: OwnedItemResponse[];
  shares: ShareResponse[];
  activeSpace: Space;
  spaces: Space[];
  account: Account;
  theme: Theme;
  dataSaver: boolean;
  online: boolean;
  syncing: boolean;
  syncQueue: SyncChange[];
  saved: string[];
  cart: string[];
  qualifiedViews: number;
  collectionVisibility: Visibility;
  selectedCatalog: string[];
  promoteStep: number;
  promoteDraft: PromoteDraft;
  order: Order;
  collections: Collection[];
  content: ContentItem[];
  affiliateLinks: AffiliateLink[];
  shareLink: ShareLinkState;
  toasts: ToastMessage[];
  modal: ModalKind | null;
  searchResults: SearchResult[];
  searchQuery: string;
  searchLoading: boolean;
  bulkProgress: number;
  bulkResult: { success: number; failed: number; total: number } | null;
  threshold: number;
  toast: (title: string, detail?: string) => void;
  openModal: (kind: ModalKind) => void;
  closeModal: () => void;
  switchSpace: (id: SpaceId) => void;
  switchAccount: (id: string) => void;
  toggleTheme: () => void;
  toggleDataSaver: () => void;
  toggleNetwork: () => void;
  toggleSaved: (productId: string) => void;
  addToCart: (productId: string) => void;
  removeFromCart: (productId: string) => void;
  buyNow: (productId: string) => void;
  placeOrder: () => Promise<void>;
  confirmDelivery: () => void;
  submitReturn: (reason: string, detail: string) => void;
  submitDispute: () => void;
  can: (capability: string) => boolean;
  signIn: (next?: string, intent?: ContinueIntent) => void;
  signOut: () => void;
  refreshSpace: () => Promise<void>;
  onboardingCompleted: boolean;
  completeOnboarding: () => Promise<void>;
  captureSomething: (input: { title: string; objectType?: string; source?: string; externalId?: string; note?: string }) => Promise<string | null>;
  addSavedToCollection: (collectionId: string, savedItemId: string) => Promise<void>;
  completeTask: (id: string, done: boolean) => Promise<void>;
  shareCollection: (id?: string) => void;
  shareObject: (targetType: string, targetId: string) => void;
  copyShareLink: () => void;
  pauseShareLink: () => void;
  revokeShareLink: () => void;
  simulateViews: () => void;
  publishCollection: () => void;
  keepUnlisted: () => void;
  toggleCatalogItem: (id: string, selected: boolean) => void;
  selectAllCatalog: (ids: string[], selected: boolean) => void;
  clearCatalogSelection: () => void;
  runBulk: () => Promise<void>;
  retryFailedBulk: () => void;
  setPromoteDraft: (patch: Partial<PromoteDraft>) => void;
  setPromoteStep: (step: number) => void;
  launchPromotion: () => Promise<void>;
  search: (query: string) => Promise<void>;
  runSearchAction: (action: string) => void;
  createDraft: (kind: string, title: string, note?: string, blocks?: ContentBlock[]) => Promise<string>;
  createSpace: (intent: string, name: string) => void;
  publishContent: (id: string) => Promise<void>;
  unpublishContent: (id: string) => Promise<void>;
  previewContent: (id: string) => Promise<void>;
  createAffiliateLink: (destination: string, label: string) => void;
  reconnectIntegration: () => void;
  demoAction: (label?: string) => void;
  announce: (message: string) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

function applyDocumentChrome(theme: Theme, accent: string) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty("--space-accent", accent);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const live = isLiveMode();
  const session = useLiveSession(live);
  const onAuthLost = useCallback(() => {
    session.setStatus("anonymous");
  }, [session.setStatus]);
  const recoveringSpace = useRef(false);
  const onSpaceLost = useCallback(() => {
    if (recoveringSpace.current) return;
    recoveringSpace.current = true;
    document.cookie = `${APP_SPACE_COOKIE}=; Path=/; Max-Age=0`;
    void session.refresh().finally(() => {
      recoveringSpace.current = false;
      router.push("/");
    });
  }, [router, session.refresh]);
  const workspace = useLiveWorkspace(
    live && session.status === "authenticated",
    session.activeId === "guest" ? null : session.activeId,
    onAuthLost,
    onSpaceLost,
  );
  const [ready, setReady] = useState(!live);
  const [activeSpaceId, setActiveSpaceId] = useState<SpaceId>(DEFAULT_PERSISTED.activeSpace);
  const [extraSpaces, setExtraSpaces] = useState<Space[]>([]);
  const [accountId, setAccountId] = useState("ama");
  const [theme, setTheme] = useState<Theme>("light");
  const [dataSaver, setDataSaver] = useState(false);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncQueue, setSyncQueue] = useState<SyncChange[]>([]);
  const [saved, setSaved] = useState<string[]>(["laptop-a"]);
  const [cart, setCart] = useState<string[]>([]);
  const [qualifiedViews, setQualifiedViews] = useState(17);
  const [collectionVisibility, setCollectionVisibility] = useState<Visibility>("Unlisted");
  const [selectedCatalog, setSelectedCatalog] = useState<string[]>([]);
  const [promoteStep, setPromoteStep] = useState(1);
  const [promoteDraft, setPromoteDraftState] = useState<PromoteDraft>(DEFAULT_PROMOTE);
  const [order, setOrder] = useState<Order>(INITIAL_ORDER);
  const [collections, setCollections] = useState<Collection[]>(COLLECTIONS);
  const [content, setContent] = useState<ContentItem[]>(INITIAL_CONTENT);
  const [affiliateLinks, setAffiliateLinks] = useState<AffiliateLink[]>(AFFILIATE_LINKS);
  const [shareLink, setShareLink] = useState<ShareLinkState>({
    url: "go.adohi.com/u/7Yp4mQ9xK2",
    paused: false,
    revoked: false,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkResult, setBulkResult] = useState<AppContextValue["bulkResult"]>(null);
  const [liveMessage, setLiveMessage] = useState("");

  const fixtureSpaces = useMemo(() => [...Object.values(SPACE_CATALOG), ...extraSpaces], [extraSpaces]);
  const fixtureActive = useMemo(() => {
    return extraSpaces.find((space) => space.id === activeSpaceId) ?? spaceFromCatalog(activeSpaceId) ?? SPACE_CATALOG.personal;
  }, [activeSpaceId, extraSpaces]);
  const fixtureAccount = ACCOUNTS.find((item) => item.id === accountId) ?? ACCOUNTS[0];
  const spaces = live ? session.spaces : fixtureSpaces;
  const activeSpace = live ? session.activeSpace : fixtureActive;
  const account = live ? session.account : fixtureAccount;

  const persist = useCallback(() => {
    savePersisted({
      activeSpace: live ? DEFAULT_PERSISTED.activeSpace : activeSpaceId,
      theme,
      dataSaver,
      online,
      syncQueue,
      saved: live ? [] : saved,
      cart,
      qualifiedViews: live ? 0 : qualifiedViews,
      collectionVisibility,
      accountId: live ? "ama" : accountId,
    });
  }, [accountId, activeSpaceId, cart, collectionVisibility, dataSaver, live, online, qualifiedViews, saved, syncQueue, theme]);

  useEffect(() => {
    const loaded = loadPersisted();
    if (!live) {
      setActiveSpaceId(loaded.activeSpace);
      setSaved(loaded.saved);
      setAccountId(loaded.accountId);
      setQualifiedViews(loaded.qualifiedViews);
      setCollectionVisibility(loaded.collectionVisibility);
      setOnline(loaded.online);
    } else {
      setOnline(typeof navigator !== "undefined" ? navigator.onLine : loaded.online);
    }
    setTheme(loaded.theme);
    setDataSaver(loaded.dataSaver);
    setSyncQueue(loaded.syncQueue);
    setCart(loaded.cart);
    const space = live ? session.activeSpace : spaceFromCatalog(loaded.activeSpace) ?? SPACE_CATALOG.personal;
    applyDocumentChrome(loaded.theme, space.accent);
    if (!live) setReady(true);
    // Hydrate once per data mode. Do not depend on session.activeSpace identity —
    // a new object every render aborts App Router client transitions.
  }, [live]);

  useEffect(() => {
    if (!live) return;
    setReady(session.status !== "loading");
  }, [live, session.status]);

  useEffect(() => {
    if (!live || typeof window === "undefined") return;
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [live]);

  useEffect(() => {
    if (!ready) return;
    persist();
    applyDocumentChrome(theme, activeSpace.accent);
  }, [ready, persist, theme, activeSpace.accent]);

  const announce = useCallback((message: string) => {
    setLiveMessage(message);
  }, []);

  const toast = useCallback((title: string, detail?: string) => {
    const id = `${Date.now()}-${title}`;
    setToasts((current) => [...current, { id, title, detail }]);
    announce(`${title}. ${detail ?? ""}`);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3600);
  }, [announce]);

  const enqueue = useCallback((change: Omit<SyncChange, "queuedAt">) => {
    setSyncQueue((current) => [...current, { ...change, queuedAt: Date.now() }]);
  }, []);

  const reconcile = useCallback(async () => {
    if (!online || syncQueue.length === 0) return;
    setSyncing(true);
    const next = await mockSync.reconcile(online, syncQueue);
    setSyncQueue(next);
    setSyncing(false);
    toast("Synced", "Your pending local changes are now reconciled.");
  }, [online, syncQueue, toast]);

  const openModal = useCallback((kind: ModalKind) => setModal(kind), []);
  const closeModal = useCallback(() => setModal(null), []);

  const switchSpace = useCallback((id: SpaceId) => {
    if (live) {
      closeModal();
      void (async () => {
        try {
          const switched = await identityRepository.switchSpace(id);
          const next = await identityRepository.context(id);
          session.apply(next);
          toast("Space switched", next.activeContext?.space?.name ?? switched.activeContext?.space?.name ?? "Space updated");
          router.push("/");
        } catch (caught) {
          toast("Couldn't switch Space", caught instanceof Error ? caught.message : undefined);
        }
      })();
      return;
    }
    setActiveSpaceId(id);
    closeModal();
    const next = extraSpaces.find((space) => space.id === id) ?? spaceFromCatalog(id);
    toast("Space switched", next?.name ?? id);
    router.push("/");
  }, [closeModal, extraSpaces, live, router, session, toast]);

  const switchAccount = useCallback((id: string) => {
    if (live) {
      toast("Account stays the same", "Switch Space to change context. Sign out to leave this account.");
      return;
    }
    setAccountId(id);
    closeModal();
    toast("Account switched", ACCOUNTS.find((item) => item.id === id)?.name ?? "Demo account");
  }, [closeModal, live, toast]);

  const signIn = useCallback((next = "/", intent?: ContinueIntent) => {
    window.location.href = loginHref(next, intent);
  }, []);

  const signOut = useCallback(() => {
    window.location.href = "/auth/logout";
  }, []);

  const can = useCallback((capability: string) => {
    if (!live) return true;
    return session.capabilities.includes(capability);
  }, [live, session.capabilities]);

  const refreshSpace = useCallback(async () => {
    if (!live) return;
    await session.refresh();
    await workspace.reload();
  }, [live, session, workspace]);

  const onboardingCompleted = live
    ? typeof session.context?.principal.metadata?.onboardingCompletedAt === "string"
      && Boolean(session.context.principal.metadata.onboardingCompletedAt)
    : true;

  const failToast = useCallback((caught: unknown, fallback: string) => {
    toast(fallback, caught instanceof AdohiApiError ? caught.message : caught instanceof Error ? caught.message : undefined);
  }, [toast]);

  const completeOnboarding = useCallback(async () => {
    if (!live) return;
    try {
      await identityRepository.completeOnboarding();
      await session.refresh();
    } catch (caught) {
      failToast(caught, "Couldn't finish setup");
    }
  }, [failToast, live, session]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const toggleDataSaver = useCallback(() => {
    setDataSaver((current) => {
      const next = !current;
      toast(`Data Saver ${next ? "on" : "off"}`, next ? "Media and background behavior are now lighter." : "Standard media behavior restored.");
      return next;
    });
  }, [toast]);

  const toggleNetwork = useCallback(() => {
    setOnline((current) => {
      const next = !current;
      toast(next ? "Back online" : "Offline mode", next ? "Reconciling safe local changes…" : "Safe local edits remain available.");
      if (next) {
        window.setTimeout(() => {
          void reconcile();
        }, 40);
      }
      return next;
    });
  }, [reconcile, toast]);

  const toggleSaved = useCallback((productId: string) => {
    if (live) {
      const existing = workspace.data.savedItems.find((item) => item.externalId === productId || item.id === productId);
      if (existing) {
        void captureRepository.update(existing.id, { state: "ARCHIVED" }, session.activeId).then(() => {
          toast("Removed from Saved");
          void workspace.reload();
        }).catch((caught) => failToast(caught, "Save failed"));
        return;
      }
      if (!online) {
        enqueue({ type: "save", id: productId, label: `Saved ${productId}` });
        toast("Saved on this device · will sync when online");
        return;
      }
      void captureRepository.create({
        objectType: "product",
        source: "vendure",
        externalId: productId,
        title: productById(productId)?.title ?? productId,
      }, session.activeId).then(() => {
        toast("Saved", "Added to your library.");
        void workspace.reload();
      }).catch((caught) => failToast(caught, "Save failed"));
      return;
    }
    setSaved((current) => {
      if (current.includes(productId)) {
        toast("Removed from Saved");
        return current.filter((id) => id !== productId);
      }
      const product = productById(productId);
      toast("Saved", online ? "Added to your personal library." : "Saved on this device · will sync when online.");
      if (!online) enqueue({ type: "save", id: productId, label: `Saved ${product?.title ?? "item"}` });
      return [...current, productId];
    });
  }, [enqueue, failToast, live, online, session.activeId, toast, workspace]);

  const addToCart = useCallback((productId: string) => {
    if (live) {
      void productRepository
        .get(productId, session.activeId)
        .then((product) => {
          const variantId = product.variants[0]?.id;
          if (!variantId) {
            toast("This product can't be added to cart");
            return;
          }
          return cartRepository.add(variantId, 1, session.activeId).then(() => toast("Added to cart"));
        })
        .catch((caught) => failToast(caught, "Could not add to cart"));
      return;
    }
    setCart((current) => (current.includes(productId) ? current : [...current, productId]));
    toast("Added to cart");
  }, [failToast, live, session.activeId, toast]);

  const removeFromCart = useCallback((productId: string) => {
    setCart((current) => current.filter((id) => id !== productId));
  }, []);

  const buyNow = useCallback((productId: string) => {
    if (live) {
      void productRepository
        .get(productId, session.activeId)
        .then((product) => {
          const variantId = product.variants[0]?.id;
          if (!variantId) {
            toast("This product can't be purchased yet");
            return;
          }
          return cartRepository.add(variantId, 1, session.activeId).then(() => router.push("/checkout"));
        })
        .catch((caught) => failToast(caught, "Could not start checkout"));
      return;
    }
    setCart((current) => (current.includes(productId) ? current : [...current, productId]));
    router.push("/checkout");
  }, [failToast, live, router, session.activeId, toast]);

  const placeOrder = useCallback(async () => {
    if (live) {
      router.push("/checkout");
      return;
    }
    try {
      const result = await mockCommerce.checkout(online);
      setOrder({
        ...INITIAL_ORDER,
        id: result.orderId,
        state: "Awaiting delivery confirmation",
        delivered: false,
        returnState: null,
      });
      setCart([]);
      toast("Simulated order created", `${result.orderId} · server-confirmation pattern demonstrated.`);
      router.push(`/orders/${result.orderId}`);
    } catch {
      toast("Connect to the internet", "This purchase requires server confirmation.");
    }
  }, [online, router, toast]);

  const confirmDelivery = useCallback(() => {
    setOrder((current) => ({ ...current, delivered: true, state: "Delivered" }));
    toast("Delivery confirmed", "Simulated authorized actor confirmation recorded.");
  }, [toast]);

  const submitReturn = useCallback((reason: string, detail: string) => {
    setOrder((current) => ({ ...current, returnState: "Request submitted" }));
    closeModal();
    toast("Return request submitted", `${reason}${detail ? ` · ${detail}` : ""}. The request now has its own visible progress state.`);
  }, [closeModal, toast]);

  const submitDispute = useCallback(() => {
    closeModal();
    toast("Dispute opened", "A real adapter would create a server-side case. The confirmation code was not sent to analytics.");
  }, [closeModal, toast]);

  const shareObject = useCallback((targetType: string, targetId: string) => {
    if (!live) {
      openModal("share");
      return;
    }
    if (!can("share.create")) {
      toast("You don't have access to this Space.");
      return;
    }
    void shareRepository.create(targetType, targetId, session.activeId).then((share) => {
      const url = `${window.location.origin}/shared/${share.token}`;
      setShareLink({ url, paused: false, revoked: false });
      openModal("share");
      toast("Share link ready", "Anyone with the link can open this.");
      void workspace.reload();
    }).catch((caught) => failToast(caught, "Share failed"));
  }, [can, failToast, live, openModal, session.activeId, toast, workspace]);

  const shareCollection = useCallback((id?: string) => {
    const targetId = id ?? workspace.data.collections[0]?.id;
    if (live && !targetId) {
      toast("Nothing to share yet", "Create a collection first.");
      return;
    }
    if (targetId) {
      shareObject("collection", targetId);
      return;
    }
    openModal("share");
  }, [live, openModal, shareObject, toast, workspace.data.collections]);

  const captureSomething = useCallback(async (input: { title: string; objectType?: string; source?: string; externalId?: string; note?: string }) => {
    if (!live) {
      const id = `save-${Date.now()}`;
      setSaved((current) => [...current, id]);
      toast("Saved");
      return id;
    }
    if (!online) {
      enqueue({ type: "save", label: input.title });
      toast("Saved on this device · will sync when online");
      return null;
    }
    try {
      const item = await captureRepository.create({
        objectType: input.objectType ?? (input.externalId ? "url" : "note"),
        source: input.source ?? "inbox",
        externalId: input.externalId,
        title: input.title,
        metadata: input.note ? { note: input.note } : undefined,
      }, session.activeId);
      toast("Saved");
      await workspace.reload();
      return item.id;
    } catch (caught) {
      failToast(caught, "Save failed");
      return null;
    }
  }, [enqueue, failToast, live, online, session.activeId, toast, workspace]);

  const addSavedToCollection = useCallback(async (collectionId: string, savedItemId: string) => {
    if (!live) return;
    try {
      await collectionRepository.addMember(collectionId, "saved_item", savedItemId, session.activeId);
      toast("Added to collection");
      await workspace.reload();
    } catch (caught) {
      failToast(caught, "Couldn't add that item");
    }
  }, [failToast, live, session.activeId, toast, workspace]);

  const completeTask = useCallback(async (id: string, done: boolean) => {
    if (!live) return;
    try {
      await taskRepository.update(id, { status: done ? "DONE" : "OPEN" }, session.activeId);
      await workspace.reload();
    } catch (caught) {
      failToast(caught, "Couldn't update the task");
    }
  }, [failToast, live, session.activeId, workspace]);

  const copyShareLink = useCallback(() => {
    void navigator.clipboard?.writeText(shareLink.url);
    toast("Link copied", "The public link is opaque; attribution and access rules stay server-side.");
  }, [shareLink.url, toast]);

  const pauseShareLink = useCallback(() => {
    if (live) {
      toast("Not available yet", "Pausing a share link is not implemented.");
      return;
    }
    setShareLink((current) => ({ ...current, paused: !current.paused }));
    toast(shareLink.paused ? "Link resumed" : "Link paused", "New access is controlled by the share adapter.");
  }, [live, shareLink.paused, toast]);

  const revokeShareLink = useCallback(() => {
    if (live) {
      toast("Not available yet", "Revoking a share link is not implemented.");
      return;
    }
    setShareLink({ url: "go.adohi.com/u/N8kL2pQ1r4", paused: false, revoked: true });
    toast("Link revoked", "A new opaque link can be created later.");
  }, [live, toast]);

  const simulateViews = useCallback(() => {
    setQualifiedViews(POLICY.discoveryThreshold);
    setCollections((current) =>
      current.map((item) => (item.id === "laptops" ? { ...item, qualifiedViews: POLICY.discoveryThreshold } : item)),
    );
    toast("Public discovery unlocked", "Publishing is available, but nothing was published automatically.");
  }, [toast]);

  const publishCollection = useCallback(() => {
    setCollectionVisibility("Public");
    setCollections((current) =>
      current.map((item) => (item.id === "laptops" ? { ...item, visibility: "Public" } : item)),
    );
    toast("Published publicly", "This collection can now participate in discovery according to policy.");
  }, [toast]);

  const keepUnlisted = useCallback(() => {
    toast("Kept unlisted", "Public eligibility does not force publication.");
  }, [toast]);

  const toggleCatalogItem = useCallback((id: string, selected: boolean) => {
    setSelectedCatalog((current) => (selected ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
  }, []);

  const selectAllCatalog = useCallback((ids: string[], selected: boolean) => {
    setSelectedCatalog(selected ? ids : []);
  }, []);

  const clearCatalogSelection = useCallback(() => setSelectedCatalog([]), []);

  const runBulk = useCallback(async () => {
    const total = selectedCatalog.length;
    setModal("bulk-running");
    setBulkProgress(15);
    await sleep(500);
    setBulkProgress(55);
    await sleep(700);
    setBulkProgress(100);
    await sleep(300);
    setBulkResult({ success: Math.max(0, total - 1), failed: total ? 1 : 0, total });
    setModal("bulk-result");
  }, [selectedCatalog.length]);

  const retryFailedBulk = useCallback(() => {
    closeModal();
    toast("Retry queued", "Only the failed item would be retried in a real bulk-job adapter.");
    setSelectedCatalog([]);
  }, [closeModal, toast]);

  const setPromoteDraft = useCallback((patch: Partial<PromoteDraft>) => {
    setPromoteDraftState((current) => ({ ...current, ...patch }));
  }, []);

  const launchPromotion = useCallback(async () => {
    if (live) {
      toast("Coming later", "Promotions are not connected yet.");
      return;
    }
    try {
      const result = await mockPromotion.launch(online, promoteDraft);
      setPromoteStep(1);
      toast("Promotion submitted", `${result.status} · no results are guaranteed.`);
      router.push("/");
    } catch {
      toast("Connect to the internet", "Promotion launch requires server confirmation.");
    }
  }, [online, promoteDraft, router, toast]);

  const search = useCallback(async (query: string) => {
    setSearchQuery(query);
    setSearchLoading(true);
    if (live) {
      const q = query.toLowerCase();
      const objects: SearchResult[] = [
        ...workspace.data.savedItems.map((item) => ({ type: "Collection" as const, title: item.title, subtitle: "Saved", icon: "heart", href: "/saved" })),
        ...workspace.data.collections.map((item) => ({ type: "Collection" as const, title: item.title, subtitle: "Collection", icon: "collections", href: `/collections/${item.id}` })),
        ...workspace.data.plans.map((item) => ({ type: "Collection" as const, title: item.name, subtitle: "Plan", icon: "check", href: `/plans/${item.id}` })),
        ...workspace.data.notes.map((item) => ({ type: "Collection" as const, title: item.body.slice(0, 48), subtitle: "Note", icon: "note", href: "/notes" })),
        ...workspace.data.decisions.map((item) => ({ type: "Collection" as const, title: item.title, subtitle: "Decision", icon: "compare", href: `/decisions/${item.id}` })),
        ...workspace.data.content.map((item) => ({ type: "Collection" as const, title: item.title, subtitle: item.status, icon: "document", href: `/content/${item.id}` })),
        { type: "Action", title: "Save something", subtitle: "Capture", icon: "download", action: "capture" },
        { type: "Action", title: "Create a collection", subtitle: "Organize", icon: "collections", href: "/create/collection" },
      ];
      setSearchResults(objects.filter((item) => !q || `${item.title} ${item.subtitle}`.toLowerCase().includes(q)).slice(0, 10));
      setSearchLoading(false);
      return;
    }
    const results = await mockSearch.search(query, syncQueue.length);
    setSearchResults(results.slice(0, 10));
    setSearchLoading(false);
  }, [live, syncQueue.length, workspace.data]);

  const runSearchAction = useCallback((action: string) => {
    closeModal();
    if (action === "switch-business") switchSpace("business");
    else if (action === "show-offline") router.push("/offline");
    else if (action === "promote-event") router.push("/promote");
    else if (action === "capture") openModal("capture");
    else if (action === "create-event") {
      openModal("create");
    }
  }, [closeModal, openModal, router, switchSpace]);

  const createDraft = useCallback(async (kind: string, title: string, note?: string, blocks?: ContentBlock[]) => {
    if (live) {
      const spaceId = session.activeId;
      try {
        if (kind === "Save") {
          const id = await captureSomething({ title, note, objectType: "note", source: "inbox" });
          return id ?? "";
        }
        if (kind === "Collection") {
          const row = await collectionRepository.create(title, spaceId);
          toast("Collection created");
          void workspace.reload();
          return row.id;
        }
        if (kind === "List") {
          const row = await listRepository.create(title, spaceId);
          toast("List created");
          void workspace.reload();
          return row.id;
        }
        if (kind === "Note") {
          const row = await noteRepository.create(note || title, spaceId);
          toast("Note saved");
          void workspace.reload();
          return row.id;
        }
        if (kind === "Plan") {
          const row = await planRepository.create(title, spaceId, note);
          toast("Plan created");
          void workspace.reload();
          return row.id;
        }
        if (kind === "Comparison" || kind === "Poll") {
          const row = await decisionRepository.create(title, spaceId);
          toast("Decision started");
          void workspace.reload();
          return row.id;
        }
        if (kind === "Post" || kind === "Content" || kind === "Recommendation") {
          if (!can("content.manage")) {
            toast("You can't create content in this Space.");
            return "";
          }
          const row = await contentRepository.create({ type: "article", title }, spaceId);
          toast("Draft saved");
          void workspace.reload();
          return row.id;
        }
        if (kind === "Share") {
          toast("Open a collection or plan, then choose Share.");
          return "";
        }
        toast("Coming later", `${kind} is not connected yet.`);
        return "";
      } catch (caught) {
        failToast(caught, "Couldn't save that");
        return "";
      }
    }
    const id = `${kind.toLowerCase()}-${Date.now()}`;
    if (kind === "Collection") {
      setCollections((current) => [
        {
          id,
          title,
          note: note ?? "Draft collection in the current Space.",
          visibility: "Private",
          qualifiedViews: 0,
          itemIds: [],
          owner: account.name,
        },
        ...current,
      ]);
    }
    const item: ContentItem = {
      id,
      title,
      kind,
      status: "Draft",
      spaceId: activeSpace.id,
      updatedAt: "Just now",
      blocks: blocks ?? [{ id: "b1", type: "rich-text", body: note ?? "" }],
    };
    setContent((current) => [item, ...current]);
    if (!online) enqueue({ type: "draft", label: `${kind} draft` });
    toast(`${kind} draft created`, online ? "Draft lives in the current Space." : "Saved on this device · will sync when online.");
    return id;
  }, [account.name, activeSpace.id, can, captureSomething, enqueue, failToast, live, online, session.activeId, toast, workspace]);

  const publishContent = useCallback(async (id: string) => {
    if (!live) {
      toast(online ? "Published" : "Saved locally", online ? "Visible according to this object's visibility rules." : "Waiting to sync.");
      return;
    }
    if (!online) {
      toast("Connect to the internet", "Publishing needs a live connection.");
      return;
    }
    try {
      const published = await contentRepository.publish(id, session.activeId);
      toast("Published", published.publicUrl ? "The public page is ready." : undefined);
      await workspace.reload();
    } catch (caught) {
      failToast(caught, "Couldn't publish");
    }
  }, [failToast, live, online, session.activeId, toast, workspace]);

  const unpublishContent = useCallback(async (id: string) => {
    if (!live) return;
    try {
      await contentRepository.unpublish(id, session.activeId);
      toast("Unpublished");
      await workspace.reload();
    } catch (caught) {
      failToast(caught, "Couldn't unpublish");
    }
  }, [failToast, live, session.activeId, toast, workspace]);

  const previewContent = useCallback(async (id: string) => {
    if (!live) return;
    try {
      await contentRepository.preview(id, session.activeId);
      toast("Preview ready", "This is the current draft.");
    } catch (caught) {
      failToast(caught, "Couldn't load preview");
    }
  }, [failToast, live, session.activeId, toast]);

  const createSpace = useCallback((intent: string, name: string) => {
    if (live) {
      const accountId = session.context?.activeContext?.account?.id ?? session.context?.accounts[0]?.id;
      if (!accountId) {
        toast("Couldn't create Space", "No account is available.");
        return;
      }
      void liveCreateSpace(accountId, intent, name).then(async (created) => {
        const next = await identityRepository.switchSpace(created.id);
        session.apply(next);
        closeModal();
        toast("Space created", created.name);
        router.push("/");
      }).catch((caught) => {
        if (caught instanceof AdohiApiError && caught.status === 409) {
          toast("That Space already exists", "Choose a different name.");
          return;
        }
        failToast(caught, "Couldn't create Space");
      });
      return;
    }
    const id = `space-${Date.now()}`;
    const next: Space = {
      id,
      name,
      type: intent.includes("Business") || intent.includes("Store") || intent.includes("Organization") ? "Business" : intent.includes("Creator") ? "Creator" : intent.includes("group") || intent.includes("Family") ? "Group" : "Personal",
      role: "Owner",
      accent: "#4b275f",
      nav: SPACE_CATALOG.personal.nav,
      mobile: SPACE_CATALOG.personal.mobile,
      create: SPACE_CATALOG.personal.create,
    };
    if (next.type === "Creator") {
      next.accent = "#a44634";
      next.nav = SPACE_CATALOG.creator.nav;
      next.mobile = SPACE_CATALOG.creator.mobile;
      next.create = SPACE_CATALOG.creator.create;
    } else if (next.type === "Business") {
      next.accent = "#245c56";
      next.nav = SPACE_CATALOG.business.nav;
      next.mobile = SPACE_CATALOG.business.mobile;
      next.create = SPACE_CATALOG.business.create;
    } else if (next.type === "Group") {
      next.accent = "#7b5c1a";
      next.nav = SPACE_CATALOG.group.nav;
      next.mobile = SPACE_CATALOG.group.mobile;
      next.create = SPACE_CATALOG.group.create;
    }
    setExtraSpaces((current) => [...current, next]);
    closeModal();
    toast("Space draft started", `${intent} · advanced modules are not forced during creation.`);
    setActiveSpaceId(id);
    router.push("/");
  }, [closeModal, failToast, live, router, session, toast]);

  const createAffiliateLink = useCallback((destination: string, label: string) => {
    if (live) {
      toast("Coming later", "Affiliate links are not connected yet.");
      return;
    }
    const publicUrl = "go.adohi.com/R4nX8q";
    setAffiliateLinks((current) => [
      { id: `aff-${Date.now()}`, privateLabel: label, destination, publicUrl, clicks: 0, conversions: 0 },
      ...current,
    ]);
    closeModal();
    toast("Opaque link created", publicUrl);
  }, [closeModal, toast]);

  const reconnectIntegration = useCallback(() => {
    toast("Reconnected", "A real adapter would reauthenticate and rerun health checks.");
  }, [toast]);

  const demoAction = useCallback((label = "Demo interaction") => {
    toast(label, live ? "This isn't available yet." : "This action uses the shared Adohi action grammar and would call a replaceable domain adapter.");
  }, [live, toast]);

  const liveCollections = live ? workspace.data.collections : collections;
  const liveContent = live ? workspace.data.content : content;
  const liveSaved = live ? workspace.data.savedItems.map((item) => item.id) : saved;

  const value = useMemo<AppContextValue>(() => ({
    ready,
    dataMode: live ? "live" : "fixtures",
    sessionStatus: live ? session.status : "authenticated",
    authenticated: live ? session.status === "authenticated" : true,
    capabilities: live ? session.capabilities : [],
    personalSpaceId: live ? session.personalSpaceId : "personal",
    principalName: live ? session.principalName : greetingName(account),
    principalId: live ? session.context?.principal.id ?? null : null,
    spaceLoading: live ? workspace.loading : false,
    spaceError: live ? workspace.error : null,
    savedItems: live ? workspace.data.savedItems : [],
    lists: live ? workspace.data.lists : [],
    plans: live ? workspace.data.plans : [],
    tasks: live ? workspace.data.tasks : [],
    reminders: live ? workspace.data.reminders : [],
    todayBundle: live ? workspace.data.today : { tasks: [], reminders: [] },
    decisions: live ? workspace.data.decisions : [],
    notes: live ? workspace.data.notes : [],
    ownedItems: live ? workspace.data.ownedItems : [],
    shares: live ? workspace.data.shares : [],
    activeSpace,
    spaces,
    account,
    theme,
    dataSaver,
    online,
    syncing,
    syncQueue,
    saved: liveSaved,
    cart,
    qualifiedViews,
    collectionVisibility,
    selectedCatalog,
    promoteStep,
    promoteDraft,
    order,
    collections: liveCollections,
    content: liveContent,
    affiliateLinks,
    shareLink,
    toasts,
    modal,
    searchResults,
    searchQuery,
    searchLoading,
    bulkProgress,
    bulkResult,
    threshold: POLICY.discoveryThreshold,
    toast,
    openModal,
    closeModal,
    switchSpace,
    switchAccount,
    toggleTheme,
    toggleDataSaver,
    toggleNetwork,
    toggleSaved,
    addToCart,
    removeFromCart,
    buyNow,
    placeOrder,
    confirmDelivery,
    submitReturn,
    submitDispute,
    can,
    signIn,
    signOut,
    refreshSpace,
    onboardingCompleted,
    completeOnboarding,
    captureSomething,
    addSavedToCollection,
    completeTask,
    shareCollection,
    shareObject,
    copyShareLink,
    pauseShareLink,
    revokeShareLink,
    simulateViews,
    publishCollection,
    keepUnlisted,
    toggleCatalogItem,
    selectAllCatalog,
    clearCatalogSelection,
    runBulk,
    retryFailedBulk,
    setPromoteDraft,
    setPromoteStep,
    launchPromotion,
    search,
    runSearchAction,
    createDraft,
    createSpace,
    createAffiliateLink,
    reconnectIntegration,
    demoAction,
    announce,
    publishContent,
    unpublishContent,
    previewContent,
  }), [
    account, activeSpace, addSavedToCollection, addToCart, affiliateLinks, announce, bulkProgress, bulkResult,
    buyNow, can, captureSomething, cart, clearCatalogSelection, closeModal, collectionVisibility, completeTask,
    confirmDelivery, content, createAffiliateLink, createDraft, createSpace, dataSaver, demoAction, failToast,
    keepUnlisted, launchPromotion, live, liveCollections, liveContent, liveSaved, modal, online, openModal,
    onboardingCompleted, completeOnboarding,
    order, pauseShareLink, placeOrder, previewContent, promoteDraft, promoteStep, publishCollection, publishContent,
    qualifiedViews, ready, reconnectIntegration, refreshSpace, removeFromCart, retryFailedBulk, revokeShareLink,
    runBulk, runSearchAction, saved, search, searchLoading, searchQuery, searchResults, selectAllCatalog,
    selectedCatalog, session, shareCollection, shareObject, shareLink, signIn, signOut, simulateViews, spaceFromCatalog,
    spaces, submitDispute, submitReturn, switchAccount, switchSpace, syncing, syncQueue, theme, toast, toasts,
    toggleCatalogItem, toggleDataSaver, toggleNetwork, toggleSaved, toggleTheme, unpublishContent, workspace,
  ]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <div id="srStatus" className="sr-only" aria-live="polite">{liveMessage}</div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used within AppProvider");
  return value;
}

export function greetingName(account: Account): string {
  return account.name.split(" ")[0] ?? account.name;
}

export function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export { SPACE_INTENTS, isCoreSpace };
