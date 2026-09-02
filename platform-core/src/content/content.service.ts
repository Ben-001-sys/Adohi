import { Inject, Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { CapabilityKey } from "../common/enums";
import { forbidden, invalidContext, notFound } from "../common/errors";
import { generateId } from "../common/ids";
import { CONTENT_PROVIDER } from "../common/tokens";
import { ExternalReferencesService } from "../external-references/external-references.service";
import { frontendPublicBaseUrl } from "../identity/frontend-return";
import type {
  AdohiContentDocument,
  AdohiContentMedia,
  AdohiContentVersion,
  AdohiLayoutBlock,
  ContentProvider,
} from "./content-provider";
import { contentSchema, normalizeContentType } from "./content-schema";

export type AdohiContent = {
  id: string;
  type: string;
  title: string;
  state: string;
  editorialState?: string;
  slug?: string;
  layout?: AdohiLayoutBlock[];
  hero?: unknown;
  meta?: AdohiContentDocument["meta"];
  updatedAt?: string;
  space: { id: string; name: string };
  capabilities: { edit: boolean; publish: boolean };
  publicUrl: string | null;
};

const PROVIDER = "payload";

@Injectable()
export class ContentService {
  private readonly logger = new Logger(ContentService.name);

  constructor(
    @Inject(CONTENT_PROVIDER) private readonly provider: ContentProvider,
    private readonly refs: ExternalReferencesService,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  schema() {
    return contentSchema();
  }

  async create(
    ctx: AuthorizationContext,
    input: {
      type: string;
      title: string;
      slug?: string;
      layout?: Array<{ id?: string; blockType: string; data?: Record<string, unknown> }>;
      hero?: unknown;
      meta?: AdohiContentDocument["meta"];
    },
    correlationId: string,
  ): Promise<AdohiContent> {
    const space = this.requireSpace(ctx);
    const type = normalizeContentType(input.type);
    const scopeId = await this.ensureScope(ctx, correlationId);
    const document = await this.provider.create({
      type,
      title: input.title,
      slug: input.slug,
      scopeId,
      layout: this.normalizeLayout(input.layout),
      hero: input.hero,
      meta: input.meta,
    });
    const reference = await this.refs.upsert({
      ownerType: "Space",
      ownerId: space.id,
      provider: PROVIDER,
      externalType: "document",
      externalId: document.providerDocumentId,
      scope: type,
      metadata: { title: document.title, type },
    });
    await this.record(correlationId, ctx, "content.created", reference.id);
    this.logger.log({ event: "content.created", spaceId: space.id, type });
    return this.toAdohi(reference.id, document, ctx);
  }

  async get(ctx: AuthorizationContext, id: string, draft = true): Promise<AdohiContent> {
    this.requireSpace(ctx);
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.get(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
      draft,
    });
    return this.toAdohi(reference.id, document, ctx);
  }

  async preview(ctx: AuthorizationContext, id: string): Promise<AdohiContent> {
    this.requireSpace(ctx);
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.preview(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
    });
    return this.toAdohi(reference.id, document, ctx);
  }

  async getPublished(id: string): Promise<AdohiContent> {
    const reference = await this.refs.findById(id);
    if (!reference || reference.externalType !== "document" || reference.ownerType !== "Space") {
      throw notFound("Content");
    }
    const scope = await this.refs.findScope("Space", reference.ownerId, PROVIDER, "content_scope");
    if (!scope) {
      throw notFound("Content");
    }
    const document = await this.provider.get(reference.externalId, {
      scopeId: scope.externalId,
      type: String(reference.scope ?? "article"),
      draft: false,
    });
    if (document.state !== "published") {
      throw notFound("Content");
    }
    return {
      id: reference.id,
      type: document.type,
      title: document.title,
      state: document.state,
      editorialState: document.editorialState,
      slug: document.slug,
      layout: document.layout,
      hero: document.hero,
      meta: document.meta,
      updatedAt: document.updatedAt,
      space: { id: reference.ownerId, name: "" },
      capabilities: { edit: false, publish: false },
      publicUrl: this.publicUrlFor(reference.id, document.state),
    };
  }

  async getForShare(id: string, spaceId: string): Promise<AdohiContent> {
    const reference = await this.refs.findById(id);
    if (!reference || reference.externalType !== "document" || reference.ownerId !== spaceId) {
      throw notFound("Content");
    }
    const scope = await this.refs.findScope("Space", spaceId, PROVIDER, "content_scope");
    if (!scope) {
      throw notFound("Content");
    }
    const document = await this.provider.get(reference.externalId, {
      scopeId: scope.externalId,
      type: String(reference.scope ?? "article"),
      draft: true,
    });
    return {
      id: reference.id,
      type: document.type,
      title: document.title,
      state: document.state,
      editorialState: document.editorialState,
      slug: document.slug,
      layout: document.layout,
      hero: document.hero,
      meta: document.meta,
      updatedAt: document.updatedAt,
      space: { id: reference.ownerId, name: "" },
      capabilities: { edit: false, publish: false },
      publicUrl: this.publicUrlFor(reference.id, document.state),
    };
  }

  async listPublishedForSpace(spaceId: string): Promise<AdohiContent[]> {
    const refs = await this.refs.findByOwnerType("Space", spaceId, PROVIDER, "document");
    const existingScope = await this.refs.findScope("Space", spaceId, PROVIDER, "content_scope");
    if (!existingScope) {
      return [];
    }
    try {
      const published = await this.provider.listPublic(existingScope.externalId);
      const byExternal = new Map(refs.map((row) => [row.externalId, row]));
      return published.flatMap((document) => {
        const reference = byExternal.get(document.providerDocumentId);
        if (!reference) return [];
        return [
          {
            id: reference.id,
            type: document.type,
            title: document.title,
            state: document.state,
            editorialState: document.editorialState,
            slug: document.slug,
            layout: document.layout,
            hero: document.hero,
            meta: document.meta,
            updatedAt: document.updatedAt,
            space: { id: spaceId, name: "" },
            capabilities: { edit: false, publish: false },
            publicUrl: this.publicUrlFor(reference.id, document.state),
          },
        ];
      });
    } catch {
      return [];
    }
  }

  async list(ctx: AuthorizationContext): Promise<AdohiContent[]> {
    const space = this.requireSpace(ctx);
    const refs = await this.refs.findByOwnerType("Space", space.id, PROVIDER, "document");
    const existingScope = await this.refs.findScope("Space", space.id, PROVIDER, "content_scope");
    if (!existingScope) {
      return [];
    }
    const items: AdohiContent[] = [];
    for (const reference of refs) {
      try {
        const document = await this.provider.get(reference.externalId, {
          scopeId: existingScope.externalId,
          type: String(reference.scope ?? "article"),
          draft: true,
        });
        items.push(this.toAdohi(reference.id, document, ctx));
      } catch {
        continue;
      }
    }
    return items;
  }

  async update(
    ctx: AuthorizationContext,
    id: string,
    input: {
      title?: string;
      slug?: string;
      layout?: Array<{ id?: string; blockType: string; data?: Record<string, unknown> }>;
      hero?: unknown;
      meta?: AdohiContentDocument["meta"];
      editorialState?: string;
    },
    correlationId: string,
  ): Promise<AdohiContent> {
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.update(reference.externalId, {
      title: input.title,
      slug: input.slug,
      layout: this.normalizeLayout(input.layout),
      hero: input.hero,
      meta: input.meta,
      editorialState: input.editorialState,
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
    });
    await this.refs.upsert({
      ownerType: reference.ownerType,
      ownerId: reference.ownerId,
      provider: reference.provider,
      externalType: reference.externalType,
      externalId: reference.externalId,
      scope: reference.scope,
      metadata: { ...reference.metadata, title: document.title },
    });
    await this.record(correlationId, ctx, "content.updated", reference.id);
    return this.toAdohi(reference.id, document, ctx);
  }

  async publish(ctx: AuthorizationContext, id: string, correlationId: string): Promise<AdohiContent> {
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.publish(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
    });
    await this.record(correlationId, ctx, "content.published", reference.id);
    this.logger.log({ event: "content.published", spaceId: ctx.space?.id });
    return this.toAdohi(reference.id, document, ctx);
  }

  async unpublish(ctx: AuthorizationContext, id: string, correlationId: string): Promise<AdohiContent> {
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.unpublish(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
    });
    await this.record(correlationId, ctx, "content.unpublished", reference.id);
    return this.toAdohi(reference.id, document, ctx);
  }

  async duplicate(ctx: AuthorizationContext, id: string, correlationId: string): Promise<AdohiContent> {
    const space = this.requireSpace(ctx);
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.duplicate(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
    });
    const copy = await this.refs.upsert({
      ownerType: "Space",
      ownerId: space.id,
      provider: PROVIDER,
      externalType: "document",
      externalId: document.providerDocumentId,
      scope: document.type,
      metadata: { title: document.title, type: document.type },
    });
    await this.record(correlationId, ctx, "content.duplicated", copy.id);
    return this.toAdohi(copy.id, document, ctx);
  }

  async versions(ctx: AuthorizationContext, id: string): Promise<AdohiContentVersion[]> {
    const reference = await this.requireDocument(ctx, id);
    return this.provider.versions(reference.externalId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
      draft: true,
    });
  }

  async restore(ctx: AuthorizationContext, id: string, versionId: string, correlationId: string): Promise<AdohiContent> {
    const reference = await this.requireDocument(ctx, id);
    const document = await this.provider.restore(reference.externalId, versionId, {
      scopeId: await this.requireScopeId(ctx),
      type: String(reference.scope ?? "article"),
      draft: true,
    });
    await this.record(correlationId, ctx, "content.restored", reference.id);
    return this.toAdohi(reference.id, document, ctx);
  }

  async listMedia(ctx: AuthorizationContext): Promise<AdohiContentMedia[]> {
    return this.provider.listMedia(await this.requireScopeId(ctx));
  }

  async uploadMedia(ctx: AuthorizationContext, file: { buffer: Buffer; originalname: string; mimetype: string }, alt: string) {
    const scopeId = await this.ensureScope(ctx, "media-upload");
    return this.provider.uploadMedia({
      buffer: file.buffer,
      filename: file.originalname || "upload",
      mimeType: file.mimetype || "application/octet-stream",
      alt: alt || file.originalname || "Media",
      scopeId,
    });
  }

  async mediaFile(id: string) {
    return this.provider.getMediaFile(id);
  }

  private normalizeLayout(
    layout?: Array<{ id?: string; blockType: string; data?: Record<string, unknown> }>,
  ): AdohiLayoutBlock[] | undefined {
    if (!layout) return undefined;
    return layout.map((block) => ({
      id: block.id || generateId(),
      blockType: block.blockType,
      data: block.data ?? {},
    }));
  }

  private async ensureScope(ctx: AuthorizationContext, correlationId: string): Promise<string> {
    const space = this.requireSpace(ctx);
    const existing = await this.refs.findScope("Space", space.id, PROVIDER, "content_scope");
    if (existing) {
      return existing.externalId;
    }
    const created = await this.provider.ensureScope({
      kind: "space",
      label: space.name,
      adohiSpaceId: space.id,
      adohiBrandId: ctx.brand?.id,
    });
    await this.refs.upsert({
      ownerType: "Space",
      ownerId: space.id,
      provider: PROVIDER,
      externalType: "content_scope",
      externalId: created.externalId,
      metadata: { label: space.name },
    });
    if (ctx.brand) {
      await this.refs.upsert({
        ownerType: "Brand",
        ownerId: ctx.brand.id,
        provider: PROVIDER,
        externalType: "content_scope",
        externalId: created.externalId,
        scope: space.id,
        metadata: { label: space.name },
      });
    }
    await this.record(correlationId, ctx, "content_scope.ensured", space.id);
    return created.externalId;
  }

  private async requireScopeId(ctx: AuthorizationContext): Promise<string> {
    const space = this.requireSpace(ctx);
    const existing = await this.refs.findScope("Space", space.id, PROVIDER, "content_scope");
    if (!existing) {
      throw notFound("Content scope");
    }
    return existing.externalId;
  }

  private async requireDocument(ctx: AuthorizationContext, id: string) {
    const space = this.requireSpace(ctx);
    const reference = await this.refs.findById(id);
    if (!reference || reference.externalType !== "document") {
      throw notFound("Content");
    }
    if (reference.ownerType !== "Space" || reference.ownerId !== space.id) {
      throw forbidden();
    }
    return reference;
  }

  private requireSpace(ctx: AuthorizationContext) {
    if (!ctx.space) {
      throw invalidContext();
    }
    return ctx.space;
  }

  private toAdohi(id: string, document: AdohiContentDocument, ctx: AuthorizationContext): AdohiContent {
    return {
      id,
      type: document.type,
      title: document.title,
      state: document.state,
      editorialState: document.editorialState,
      slug: document.slug,
      layout: document.layout,
      hero: document.hero,
      meta: document.meta,
      updatedAt: document.updatedAt,
      space: { id: ctx.space!.id, name: ctx.space!.name },
      capabilities: {
        edit: ctx.capabilities.includes(CapabilityKey.CONTENT_MANAGE),
        publish: ctx.capabilities.includes(CapabilityKey.CONTENT_PUBLISH),
      },
      publicUrl: this.publicUrlFor(id, document.state),
    };
  }

  private publicUrlFor(id: string, state: string): string | null {
    if (state !== "published") {
      return null;
    }
    return `${frontendPublicBaseUrl()}/read/${id}`;
  }

  private async record(
    correlationId: string,
    ctx: AuthorizationContext,
    action: string,
    targetId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.audit.record(manager, {
        actorPrincipalId: ctx.principal.id,
        action,
        targetType: "Content",
        targetId,
        context: { spaceId: ctx.space?.id, accountId: ctx.account?.id },
        correlationId,
      });
    });
  }
}
