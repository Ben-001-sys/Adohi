import { Logger } from "@nestjs/common";
import { invalidState, notFound } from "../common/errors";
import type {
  AdohiContentDocument,
  AdohiContentMedia,
  AdohiContentVersion,
  ContentMediaUpload,
  ContentProvider,
  ContentReadOptions,
  ContentWriteInput,
  EnsureScopeInput,
} from "./content-provider";
import { fromPayloadLayout, toPayloadLayout } from "./layout-map";
import { normalizeContentType } from "./content-schema";

function collectionFor(type?: string): string {
  return normalizeContentType(type ?? "article") === "page" ? "pages" : "articles";
}

export class PayloadContentProvider implements ContentProvider {
  private readonly logger = new Logger(PayloadContentProvider.name);

  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: string,
  ) {}

  async ensureScope(input: EnsureScopeInput): Promise<{ externalId: string }> {
    const existing = await this.request<{ docs: Array<{ id: string }> }>(
      "GET",
      `/api/content-scopes?where[adohiSpaceId][equals]=${encodeURIComponent(input.adohiSpaceId ?? "")}&limit=1`,
      undefined,
      { allowMissing: true },
    );
    if (existing?.docs[0]) {
      return { externalId: String(existing.docs[0].id) };
    }
    const created = await this.request<{ id?: string; doc?: { id: string } }>(
      "POST",
      "/api/content-scopes",
      {
        label: input.label,
        kind: input.kind,
        adohiSpaceId: input.adohiSpaceId,
        adohiBrandId: input.adohiBrandId,
      },
    );
    const id = created.id ?? created.doc?.id;
    if (id == null || id === "") {
      throw invalidState("Content storage did not create a scope");
    }
    return { externalId: String(id) };
  }

  async get(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const draft = opts.draft ? "&draft=true" : "";
    const raw = await this.request<Record<string, unknown>>(
      "GET",
      `/api/${collectionFor(opts.type)}/${id}?depth=1${draft}`,
    );
    const doc = unwrapDoc(raw);
    this.assertScope(doc, opts.scopeId);
    return this.map(doc, opts.type ?? "article");
  }

  async create(input: ContentWriteInput): Promise<AdohiContentDocument> {
    const type = normalizeContentType(input.type);
    const body: Record<string, unknown> = {
      title: input.title,
      slug: input.slug,
      contentScope: relationId(input.scopeId) ?? input.scopeId,
      editorialState: input.editorialState ?? "draft",
      _status: "draft",
      layout: toPayloadLayout(input.layout) ?? [],
      meta: this.toPayloadMeta(input.meta),
    };
    if (type === "page") {
      body.hero = input.hero ?? { type: "lowImpact" };
    } else if (input.hero != null) {
      body.hero = relationId(input.hero) ?? input.hero;
    }
    const doc = unwrapDoc(await this.request<Record<string, unknown>>(
      "POST",
      `/api/${collectionFor(type)}?draft=true`,
      body,
    ));
    this.assertScope(doc, input.scopeId);
    return this.map(doc, type);
  }

  async update(
    id: string,
    input: Partial<ContentWriteInput> & { scopeId: string },
  ): Promise<AdohiContentDocument> {
    const current = await this.get(id, { scopeId: input.scopeId, type: input.type, draft: true });
    const body: Record<string, unknown> = {
      contentScope: input.scopeId,
    };
    if (input.title !== undefined) body.title = input.title;
    if (input.slug !== undefined) body.slug = input.slug;
    if (input.layout !== undefined) body.layout = toPayloadLayout(input.layout);
    if (input.hero !== undefined) {
      const type = normalizeContentType(input.type ?? current.type);
      body.hero = type === "article" ? relationId(input.hero) ?? input.hero : input.hero;
    }
    if (input.meta !== undefined) body.meta = this.toPayloadMeta(input.meta);
    if (input.editorialState !== undefined) {
      body.editorialState = input.editorialState;
      if (input.editorialState !== "published") {
        body._status = "draft";
      }
    }
    const doc = unwrapDoc(await this.request<Record<string, unknown>>(
      "PATCH",
      `/api/${collectionFor(input.type ?? current.type)}/${id}?draft=true`,
      body,
    ));
    this.assertScope(doc, input.scopeId);
    return this.map(doc, input.type ?? current.type);
  }

  async publish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const collection = collectionFor(opts.type);
    const draft = unwrapDoc(
      await this.request<Record<string, unknown>>(
        "GET",
        `/api/${collection}/${id}?draft=true&depth=0`,
      ),
    );
    this.assertScope(draft, opts.scopeId);
    const doc = unwrapDoc(
      await this.request<Record<string, unknown>>(
        "PATCH",
        `/api/${collection}/${id}?draft=false`,
        publishBody(draft, opts.scopeId),
      ),
    );
    this.assertScope(doc, opts.scopeId);
    return this.map(doc, opts.type ?? "article");
  }

  async unpublish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const doc = unwrapDoc(await this.request<Record<string, unknown>>(
      "PATCH",
      `/api/${collectionFor(opts.type)}/${id}?draft=true`,
      { _status: "draft", editorialState: "draft", contentScope: opts.scopeId },
    ));
    this.assertScope(doc, opts.scopeId);
    return this.map(doc, opts.type ?? "article");
  }

  async preview(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    return this.get(id, { ...opts, draft: true });
  }

  async listPublic(scopeId: string): Promise<AdohiContentDocument[]> {
    const query = `where[contentScope][equals]=${encodeURIComponent(scopeId)}&where[_status][equals]=published&limit=50`;
    const [articles, pages] = await Promise.all([
      this.request<{ docs: Record<string, unknown>[] }>("GET", `/api/articles?${query}`),
      this.request<{ docs: Record<string, unknown>[] }>("GET", `/api/pages?${query}`),
    ]);
    return [
      ...articles.docs.map((doc) => this.map(doc, "article")),
      ...pages.docs.map((doc) => this.map(doc, "page")),
    ];
  }

  async duplicate(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const current = await this.get(id, { ...opts, draft: true });
    return this.create({
      type: current.type,
      title: `${current.title} (copy)`,
      slug: current.slug ? `${current.slug}-copy` : undefined,
      scopeId: opts.scopeId,
      layout: current.layout,
      hero: current.hero,
      meta: current.meta,
      editorialState: "draft",
    });
  }

  async versions(id: string, opts: ContentReadOptions): Promise<AdohiContentVersion[]> {
    try {
      const listed = await this.request<{ docs: Array<Record<string, unknown>> }>(
        "GET",
        `/api/${collectionFor(opts.type)}/${id}/versions?limit=20`,
      );
      return (listed.docs ?? []).map((row) => ({
        id: String(row.id),
        updatedAt: String(row.updatedAt ?? row.createdAt ?? ""),
        title: typeof row.title === "string" ? row.title : undefined,
      }));
    } catch {
      return [];
    }
  }

  async restore(id: string, versionId: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const restored = unwrapDoc(
      await this.request<Record<string, unknown>>(
        "POST",
        `/api/${collectionFor(opts.type)}/${id}/versions/${versionId}`,
        {},
      ),
    );
    if (restored.id) {
      this.assertScope(restored, opts.scopeId);
      return this.map(restored, opts.type ?? "article");
    }
    return this.get(id, { ...opts, draft: true });
  }

  async listMedia(scopeId: string): Promise<AdohiContentMedia[]> {
    const query = `where[contentScope][equals]=${encodeURIComponent(scopeId)}&limit=50&depth=0`;
    const listed = await this.request<{ docs: Record<string, unknown>[] }>("GET", `/api/media?${query}`);
    const fallback = listed.docs.length
      ? listed
      : await this.request<{ docs: Record<string, unknown>[] }>("GET", "/api/media?limit=50&depth=0");
    return (fallback.docs ?? []).map((doc) => this.mapMedia(doc));
  }

  async uploadMedia(input: ContentMediaUpload): Promise<AdohiContentMedia> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(input.buffer)], { type: input.mimeType }), input.filename);
    form.append("alt", input.alt);
    form.append("contentScope", input.scopeId);
    const url = `${this.baseUrl.replace(/\/$/, "")}/api/media`;
    const response = await fetch(url, {
      method: "POST",
      headers: this.authHeaders(),
      body: form,
    });
    if (response.status === 401 || response.status === 403) {
      throw invalidState("Payload content request was rejected");
    }
    if (!response.ok) {
      throw invalidState("Media upload failed");
    }
    const doc = (await response.json()) as Record<string, unknown>;
    return this.mapMedia(doc.doc && typeof doc.doc === "object" ? (doc.doc as Record<string, unknown>) : doc);
  }

  async getMediaFile(id: string): Promise<{ body: Buffer; contentType: string; filename: string }> {
    const doc = unwrapDoc(await this.request<Record<string, unknown>>("GET", `/api/media/${id}?depth=0`));
    const path = typeof doc.url === "string" ? doc.url : "";
    if (!path) {
      throw notFound("Media");
    }
    const target = path.startsWith("http") ? path : `${this.baseUrl.replace(/\/$/, "")}${path}`;
    const response = await fetch(target, {
      headers: this.authHeaders(),
    });
    if (!response.ok) {
      throw notFound("Media");
    }
    const body = Buffer.from(await response.arrayBuffer());
    return {
      body,
      contentType: response.headers.get("content-type") || String(doc.mimeType ?? "application/octet-stream"),
      filename: String(doc.filename ?? "file"),
    };
  }

  private toPayloadMeta(meta?: { title?: string; description?: string; image?: string | null }) {
    if (!meta) return undefined;
    return {
      title: meta.title,
      description: meta.description,
      image: meta.image ?? undefined,
    };
  }

  private assertScope(doc: Record<string, unknown>, scopeId: string): void {
    const raw = doc.contentScope;
    const id =
      typeof raw === "string"
        ? raw
        : raw && typeof raw === "object" && "id" in raw
          ? String((raw as { id: unknown }).id)
          : "";
    if (id && id !== scopeId) {
      throw notFound("Content");
    }
  }

  private map(doc: Record<string, unknown>, type: string): AdohiContentDocument {
    doc = unwrapDoc(doc);
    const meta = doc.meta && typeof doc.meta === "object" ? (doc.meta as Record<string, unknown>) : {};
    const editorial = typeof doc.editorialState === "string" ? doc.editorialState : undefined;
    return {
      providerDocumentId: String(doc.id),
      type: normalizeContentType(type),
      title: String(doc.title ?? ""),
      state: doc._status === "published" ? "published" : editorial === "review" ? "review" : "draft",
      editorialState: editorial ?? (doc._status === "published" ? "published" : "draft"),
      slug: typeof doc.slug === "string" ? doc.slug : undefined,
      layout: fromPayloadLayout(doc.layout),
      hero: doc.hero,
      meta: {
        title: typeof meta.title === "string" ? meta.title : undefined,
        description: typeof meta.description === "string" ? meta.description : undefined,
        image: typeof meta.image === "string" ? meta.image : mediaNestedId(meta.image),
      },
      updatedAt: typeof doc.updatedAt === "string" ? doc.updatedAt : undefined,
    };
  }

  private mapMedia(doc: Record<string, unknown>): AdohiContentMedia {
    doc = unwrapDoc(doc);
    const id = String(doc.id);
    return {
      id,
      alt: String(doc.alt ?? ""),
      url: `/api/v1/content/media/${id}/file`,
      filename: typeof doc.filename === "string" ? doc.filename : undefined,
      mimeType: typeof doc.mimeType === "string" ? doc.mimeType : undefined,
    };
  }

  private authHeaders(): Record<string, string> {
    return {
      Authorization: `users API-Key ${this.serviceToken}`,
      "X-Adohi-Service-Key": this.serviceToken,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>,
    opts?: { allowMissing?: boolean },
  ): Promise<T> {
    const url = `${this.baseUrl.replace(/\/$/, "")}${path}`;
    this.logger.log({ event: "payload.request", method, path });
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          ...this.authHeaders(),
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw invalidState("Payload is not reachable");
    }
    if (response.status === 401 || response.status === 403) {
      const text = await response.text();
      this.logger.warn({
        event: "payload.forbidden",
        method,
        path,
        status: response.status,
        body: text.slice(0, 500),
      });
      throw invalidState("Payload content request was rejected");
    }
    if (response.status === 404) {
      if (opts?.allowMissing) {
        return { docs: [] } as T;
      }
      if (method === "GET") {
        throw notFound("Content");
      }
      throw invalidState("Content storage could not complete that request");
    }
    if (!response.ok) {
      const text = await response.text();
      this.logger.warn({
        event: "payload.error",
        method,
        path,
        status: response.status,
        body: text.slice(0, 2000),
      });
      throw invalidState(payloadFailureMessage(text));
    }
    return (await response.json()) as T;
  }
}

function relationId(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.length) {
    return /^\d+$/.test(value) ? Number(value) : value;
  }
  if (value && typeof value === "object" && "id" in value) {
    return relationId((value as { id: unknown }).id);
  }
  return null;
}

function publishBody(draft: Record<string, unknown>, scopeId: string): Record<string, unknown> {
  const hero = draft.hero;
  const meta = draft.meta && typeof draft.meta === "object" ? { ...(draft.meta as Record<string, unknown>) } : undefined;
  if (meta && "image" in meta) {
    meta.image = relationId(meta.image);
  }
  return {
    title: draft.title,
    slug: draft.slug,
    generateSlug: draft.generateSlug,
    layout: Array.isArray(draft.layout) ? withRelationIds(draft.layout) : draft.layout,
    hero:
      hero && typeof hero === "object" && !Array.isArray(hero) && "type" in hero
        ? hero
        : relationId(hero),
    meta,
    publishedOn: draft.publishedOn,
    contentScope: relationId(draft.contentScope) ?? scopeId,
    editorialState: "published",
    _status: "published",
  };
}

function withRelationIds(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => withRelationIds(item));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const row = value as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(row)) {
    if (key === "id" || key === "blockName") {
      next[key] = item;
      continue;
    }
    if ((key === "media" || key === "image" || key === "contentScope") && item != null) {
      next[key] = relationId(item) ?? item;
      continue;
    }
    next[key] = withRelationIds(item);
  }
  return next;
}

function payloadFailureMessage(text: string): string {
  try {
    const parsed = JSON.parse(text) as {
      errors?: Array<{ message?: string; data?: { errors?: Array<{ message?: string }> } }>;
      message?: string;
    };
    const nested = parsed.errors?.flatMap((error) => error.data?.errors ?? []) ?? [];
    const message =
      nested.find((error) => error.message)?.message ??
      parsed.errors?.find((error) => error.message)?.message ??
      parsed.message;
    if (typeof message === "string" && message.trim() && message.length < 280) {
      return message.trim();
    }
  } catch {
    /* use fallback */
  }
  return "Payload content request failed";
}

function unwrapDoc(raw: Record<string, unknown>): Record<string, unknown> {
  const inner = raw.doc;
  if (inner && typeof inner === "object" && !Array.isArray(inner)) {
    return inner as Record<string, unknown>;
  }
  return raw;
}

function mediaNestedId(value: unknown): string | null {
  if (value && typeof value === "object" && "id" in value) {
    return String((value as { id: unknown }).id);
  }
  return null;
}
