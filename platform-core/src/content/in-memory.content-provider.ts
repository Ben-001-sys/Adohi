import { notFound } from "../common/errors";
import { generateId } from "../common/ids";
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
import { normalizeContentType } from "./content-schema";

type Stored = AdohiContentDocument & { scopeId: string; versions: AdohiContentVersion[] };

export class InMemoryContentProvider implements ContentProvider {
  readonly scopes = new Map<string, EnsureScopeInput & { externalId: string }>();
  readonly documents = new Map<string, Stored>();
  readonly media = new Map<string, AdohiContentMedia & { scopeId: string; body: Buffer }>();

  async ensureScope(input: EnsureScopeInput): Promise<{ externalId: string }> {
    const existing = [...this.scopes.values()].find(
      (row) =>
        row.kind === input.kind &&
        row.adohiSpaceId === input.adohiSpaceId &&
        row.adohiBrandId === input.adohiBrandId,
    );
    if (existing) {
      return { externalId: existing.externalId };
    }
    const externalId = generateId();
    this.scopes.set(externalId, { ...input, externalId });
    return { externalId };
  }

  async get(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const row = this.documents.get(id);
    if (!row || row.scopeId !== opts.scopeId) {
      throw notFound("Content");
    }
    if (!opts.draft && row.state !== "published") {
      throw notFound("Content");
    }
    return this.publicDoc(row);
  }

  async create(input: ContentWriteInput): Promise<AdohiContentDocument> {
    const row: Stored = {
      providerDocumentId: generateId(),
      type: normalizeContentType(input.type),
      title: input.title,
      slug: input.slug,
      state: "draft",
      editorialState: input.editorialState ?? "draft",
      layout: input.layout ?? [],
      hero: input.hero,
      meta: input.meta,
      scopeId: input.scopeId,
      versions: [],
      updatedAt: new Date().toISOString(),
    };
    this.snapshot(row);
    this.documents.set(row.providerDocumentId, row);
    return this.publicDoc(row);
  }

  async update(
    id: string,
    input: Partial<ContentWriteInput> & { scopeId: string },
  ): Promise<AdohiContentDocument> {
    const row = this.require(id, input.scopeId);
    if (input.title) row.title = input.title;
    if (input.slug !== undefined) row.slug = input.slug;
    if (input.layout) row.layout = input.layout;
    if (input.hero !== undefined) row.hero = input.hero;
    if (input.meta) row.meta = input.meta;
    if (input.editorialState) {
      row.editorialState = input.editorialState;
      if (input.editorialState === "published") {
        row.state = "published";
      } else if (row.state === "published" && input.editorialState !== "published") {
        row.state = "draft";
      } else if (input.editorialState === "review") {
        row.state = "review";
      }
    }
    row.updatedAt = new Date().toISOString();
    this.snapshot(row);
    return this.publicDoc(row);
  }

  async publish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const row = this.require(id, opts.scopeId);
    row.state = "published";
    row.editorialState = "published";
    row.updatedAt = new Date().toISOString();
    this.snapshot(row);
    return this.publicDoc(row);
  }

  async unpublish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const row = this.require(id, opts.scopeId);
    row.state = "draft";
    row.editorialState = "draft";
    row.updatedAt = new Date().toISOString();
    return this.publicDoc(row);
  }

  async preview(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    return this.get(id, { ...opts, draft: true });
  }

  async listPublic(scopeId: string): Promise<AdohiContentDocument[]> {
    return [...this.documents.values()]
      .filter((row) => row.scopeId === scopeId && row.state === "published")
      .map((row) => this.publicDoc(row));
  }

  async duplicate(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const row = this.require(id, opts.scopeId);
    return this.create({
      type: row.type,
      title: `${row.title} (copy)`,
      slug: row.slug ? `${row.slug}-copy` : undefined,
      scopeId: opts.scopeId,
      layout: row.layout,
      hero: row.hero,
      meta: row.meta,
    });
  }

  async versions(id: string, opts: ContentReadOptions): Promise<AdohiContentVersion[]> {
    return [...this.require(id, opts.scopeId).versions].reverse();
  }

  async restore(id: string, versionId: string, opts: ContentReadOptions): Promise<AdohiContentDocument> {
    const row = this.require(id, opts.scopeId);
    const version = row.versions.find((item) => item.id === versionId);
    if (!version) {
      throw notFound("Version");
    }
    if (version.title) {
      row.title = version.title;
    }
    row.updatedAt = new Date().toISOString();
    return this.publicDoc(row);
  }

  async listMedia(scopeId: string): Promise<AdohiContentMedia[]> {
    return [...this.media.values()]
      .filter((item) => item.scopeId === scopeId)
      .map(({ body: _body, scopeId: _scope, ...item }) => item);
  }

  async uploadMedia(input: ContentMediaUpload): Promise<AdohiContentMedia> {
    const id = generateId();
    const item: AdohiContentMedia & { scopeId: string; body: Buffer } = {
      id,
      alt: input.alt,
      url: `/api/v1/content/media/${id}/file`,
      filename: input.filename,
      mimeType: input.mimeType,
      scopeId: input.scopeId,
      body: input.buffer,
    };
    this.media.set(id, item);
    return { id, alt: item.alt, url: item.url, filename: item.filename, mimeType: item.mimeType };
  }

  async getMediaFile(id: string): Promise<{ body: Buffer; contentType: string; filename: string }> {
    const item = this.media.get(id);
    if (!item) {
      throw notFound("Media");
    }
    return { body: item.body, contentType: item.mimeType ?? "application/octet-stream", filename: item.filename ?? "file" };
  }

  private snapshot(row: Stored) {
    row.versions.push({
      id: generateId(),
      updatedAt: row.updatedAt ?? new Date().toISOString(),
      title: row.title,
    });
  }

  private publicDoc(row: Stored): AdohiContentDocument {
    const { scopeId: _scope, versions: _versions, ...doc } = row;
    return doc;
  }

  private require(id: string, scopeId: string): Stored {
    const row = this.documents.get(id);
    if (!row || row.scopeId !== scopeId) {
      throw notFound("Content");
    }
    return row;
  }
}
