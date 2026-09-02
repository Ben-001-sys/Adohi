"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP_SPACE_COOKIE } from "@/config/runtime";
import type { Account, Collection, ContentItem, Space, SyncChange } from "@/domains/types";
import { isInvalidSpaceContext, isUnauthorized } from "@/services/api/errors";
import type {
  AdohiContent,
  CollectionResponse,
  DecisionResponse,
  ListResponse,
  MeContextResponse,
  NoteResponse,
  OwnedItemResponse,
  PlanResponse,
  ReminderResponse,
  SavedItemResponse,
  ShareResponse,
  TaskResponse,
  TodayResponse,
} from "@/services/api/types";
import { displayNameFromPrincipal, guestSpace, intentToSpaceType, personalSpaceIdFromContext, presentAccount, presentSpace, presentSpaces } from "@/services/context/space-presentation";
import { identityRepository } from "@/repositories/identity";
import {
  captureRepository,
  collectionRepository,
  contentRepository,
  decisionRepository,
  listRepository,
  noteRepository,
  ownedRepository,
  planRepository,
  reminderRepository,
  shareRepository,
  spaceRepository,
  taskRepository,
  todayRepository,
} from "@/repositories/tools";

export type SessionStatus = "loading" | "anonymous" | "authenticated";

export type LiveWorkspace = {
  savedItems: SavedItemResponse[];
  collections: Collection[];
  lists: ListResponse[];
  plans: PlanResponse[];
  tasks: TaskResponse[];
  reminders: ReminderResponse[];
  today: TodayResponse;
  decisions: DecisionResponse[];
  notes: NoteResponse[];
  ownedItems: OwnedItemResponse[];
  shares: ShareResponse[];
  content: ContentItem[];
};

const EMPTY_WORKSPACE: LiveWorkspace = {
  savedItems: [],
  collections: [],
  lists: [],
  plans: [],
  tasks: [],
  reminders: [],
  today: { tasks: [], reminders: [] },
  decisions: [],
  notes: [],
  ownedItems: [],
  shares: [],
  content: [],
};

function mapCollection(row: CollectionResponse): Collection {
  return {
    id: row.id,
    title: row.name,
    note: "",
    visibility: row.visibility === "public" ? "Public" : "Private",
    qualifiedViews: 0,
    itemIds: (row.members ?? []).map((member) => member.memberId),
    owner: "",
    members: row.members ?? [],
  };
}

function mapContent(item: AdohiContent): ContentItem {
  const status =
    item.state === "published" ? "Published"
      : item.state === "review" ? "In review"
        : item.state === "archived" ? "Archived"
          : item.state === "unpublished" ? "Unpublished"
            : "Draft";
  return {
    id: item.id,
    title: item.title,
    kind: item.type === "page" ? "Page" : "Article",
    status,
    spaceId: item.space.id,
    updatedAt: item.updatedAt ? new Date(item.updatedAt).toLocaleString() : "Just now",
    blocks: (item.layout ?? []).map((block) => ({
      id: block.id,
      type: block.blockType,
      body: String(block.data?.text ?? block.data?.quote ?? block.data?.heading ?? ""),
      data: block.data,
    })),
    editorialState: item.editorialState ?? item.state,
    canEdit: item.capabilities.edit,
    canPublish: item.capabilities.publish,
  };
}

function writeSpaceCookie(spaceId: string) {
  document.cookie = `${APP_SPACE_COOKIE}=${encodeURIComponent(spaceId)}; Path=/; SameSite=Lax`;
}

export function useLiveSession(enabled: boolean) {
  const [status, setStatus] = useState<SessionStatus>(enabled ? "loading" : "authenticated");
  const [context, setContext] = useState<MeContextResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: MeContextResponse) => {
    setContext(next);
    const spaceId = next.activeContext?.space?.id;
    if (spaceId) writeSpaceCookie(spaceId);
    setStatus("authenticated");
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) return null;
    const load = () => identityRepository.context();
    try {
      let next: MeContextResponse;
      try {
        next = await load();
      } catch (caught) {
        if (!isUnauthorized(caught)) throw caught;
        await new Promise((resolve) => setTimeout(resolve, 400));
        next = await load();
      }
      apply(next);
      setError(null);
      return next;
    } catch (caught) {
      if (isUnauthorized(caught)) {
        setContext(null);
        setStatus("anonymous");
        return null;
      }
      setError(caught instanceof Error ? caught.message : "Could not load your account.");
      setStatus("anonymous");
      return null;
    }
  }, [apply, enabled]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
  }, [enabled, refresh]);

  return useMemo(() => {
    const spaces: Space[] = context ? presentSpaces(context) : [guestSpace()];
    const activeId = context?.activeContext?.space?.id ?? "guest";
    const capabilities = context?.capabilities ?? [];
    const role = context?.roles[0] ?? "GUEST";
    const activeSpace = context?.activeContext?.space
      ? presentSpace(context.activeContext.space, role, capabilities)
      : guestSpace();
    const principalName = displayNameFromPrincipal(context?.principal.metadata ?? {});
    const account = presentAccount(context?.activeContext?.account ?? context?.accounts[0] ?? null, principalName, spaces.length);
    const personalSpaceId = personalSpaceIdFromContext(context);
    return {
      status,
      error,
      context,
      spaces,
      activeSpace,
      activeId,
      personalSpaceId,
      capabilities,
      account,
      principalName,
      refresh,
      apply,
      setStatus,
    };
  }, [apply, context, error, refresh, status]);
}

export function useLiveWorkspace(enabled: boolean, spaceId: string | null, onAuthLost: () => void, onSpaceLost?: () => void) {
  const [data, setData] = useState<LiveWorkspace>(EMPTY_WORKSPACE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (!enabled || !spaceId || spaceId === "guest") {
      setData(EMPTY_WORKSPACE);
      return;
    }
    const current = ++generation.current;
    setLoading(true);
    const results = await Promise.allSettled([
      captureRepository.list(spaceId),
      collectionRepository.list(spaceId),
      listRepository.list(spaceId),
      planRepository.list(spaceId),
      taskRepository.list(spaceId),
      reminderRepository.list(spaceId),
      todayRepository.get(spaceId),
      decisionRepository.list(spaceId),
      noteRepository.list(spaceId),
      ownedRepository.list(spaceId),
      shareRepository.list(spaceId),
      contentRepository.list(spaceId),
    ]);
    if (current !== generation.current) return;
    const failed = results.find((result) => result.status === "rejected");
    if (failed && failed.status === "rejected" && isUnauthorized(failed.reason)) {
      onAuthLost();
      setLoading(false);
      return;
    }
    if (failed && failed.status === "rejected" && isInvalidSpaceContext(failed.reason)) {
      onSpaceLost?.();
      setData(EMPTY_WORKSPACE);
      setLoading(false);
      return;
    }
    const value = <T>(index: number, fallback: T): T => {
      const result = results[index];
      return result.status === "fulfilled" ? (result.value as T) : fallback;
    };
    const collections = value(1, { collections: [] as CollectionResponse[] }).collections;
    const detailed = await Promise.all(
      collections.map(async (row) => {
        try {
          return mapCollection(await collectionRepository.get(row.id, spaceId));
        } catch {
          return mapCollection(row);
        }
      }),
    );
    if (current !== generation.current) return;
    setData({
      savedItems: value(0, { items: [] as SavedItemResponse[] }).items,
      collections: detailed,
      lists: value(2, { lists: [] as ListResponse[] }).lists,
      plans: value(3, { plans: [] as PlanResponse[] }).plans,
      tasks: value(4, { tasks: [] as TaskResponse[] }).tasks,
      reminders: value(5, { reminders: [] as ReminderResponse[] }).reminders,
      today: value(6, { tasks: [], reminders: [] } as TodayResponse),
      decisions: value(7, { decisions: [] as DecisionResponse[] }).decisions,
      notes: value(8, { notes: [] as NoteResponse[] }).notes,
      ownedItems: value(9, { items: [] as OwnedItemResponse[] }).items,
      shares: value(10, { shares: [] as ShareResponse[] }).shares,
      content: value(11, { items: [] as AdohiContent[] }).items.map(mapContent),
    });
    setError(failed ? "Some of this Space could not be loaded." : null);
    setLoading(false);
  }, [enabled, onAuthLost, onSpaceLost, spaceId]);

  useEffect(() => {
    void load();
    return () => {
      generation.current += 1;
    };
  }, [load]);

  const replaceCollection = useCallback((collection: Collection) => {
    setData((current) => ({
      ...current,
      collections: current.collections.some((item) => item.id === collection.id)
        ? current.collections.map((item) => (item.id === collection.id ? collection : item))
        : [collection, ...current.collections],
    }));
  }, []);

  return { data, loading, error, reload: load, setData, replaceCollection };
}

export async function liveCreateSpace(accountId: string, intent: string, name: string) {
  return spaceRepository.create({
    accountId,
    name,
    type: intentToSpaceType(intent),
  });
}

export async function enqueueOrRun(
  online: boolean,
  enqueue: (change: Omit<SyncChange, "queuedAt">) => void,
  change: Omit<SyncChange, "queuedAt">,
  run: () => Promise<void>,
): Promise<boolean> {
  if (!online) {
    enqueue(change);
    return false;
  }
  await run();
  return true;
}

export type { Account };
