export type AdohiLayoutBlock = {
  id: string;
  blockType: string;
  data: Record<string, unknown>;
};

export type AdohiContentMeta = {
  title?: string;
  description?: string;
  image?: string | null;
};

export type AdohiContentVersion = {
  id: string;
  updatedAt: string;
  title?: string;
};

export type AdohiContentMedia = {
  id: string;
  alt: string;
  url: string;
  filename?: string;
  mimeType?: string;
};

export type AdohiContentDocument = {
  providerDocumentId: string;
  type: string;
  title: string;
  state: string;
  editorialState?: string;
  slug?: string;
  layout?: AdohiLayoutBlock[];
  hero?: unknown;
  meta?: AdohiContentMeta;
  updatedAt?: string;
};

export type EnsureScopeInput = {
  kind: "space" | "brand";
  label: string;
  adohiSpaceId?: string;
  adohiBrandId?: string;
};

export type ContentWriteInput = {
  type: string;
  title: string;
  slug?: string;
  scopeId: string;
  layout?: AdohiLayoutBlock[];
  hero?: unknown;
  meta?: AdohiContentMeta;
  editorialState?: string;
};

export type ContentReadOptions = {
  scopeId: string;
  type?: string;
  draft?: boolean;
};

export type ContentMediaUpload = {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  alt: string;
  scopeId: string;
};

export interface ContentProvider {
  ensureScope(input: EnsureScopeInput): Promise<{ externalId: string }>;
  get(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  create(input: ContentWriteInput): Promise<AdohiContentDocument>;
  update(id: string, input: Partial<ContentWriteInput> & { scopeId: string }): Promise<AdohiContentDocument>;
  publish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  unpublish(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  preview(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  listPublic(scopeId: string): Promise<AdohiContentDocument[]>;
  duplicate(id: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  versions(id: string, opts: ContentReadOptions): Promise<AdohiContentVersion[]>;
  restore(id: string, versionId: string, opts: ContentReadOptions): Promise<AdohiContentDocument>;
  listMedia(scopeId: string): Promise<AdohiContentMedia[]>;
  uploadMedia(input: ContentMediaUpload): Promise<AdohiContentMedia>;
  getMediaFile(id: string): Promise<{ body: Buffer; contentType: string; filename: string }>;
}
