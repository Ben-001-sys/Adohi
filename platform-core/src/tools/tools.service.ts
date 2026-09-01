import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomBytes } from "node:crypto";
import { DataSource, IsNull, LessThanOrEqual, Not, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { ConfigurationService } from "../configuration/configuration.service";
import { ObjectLinkKind, SavedItemState, SpaceStatus, SpaceType, ToolMemberType } from "../common/enums";
import { notFound, unprocessable } from "../common/errors";
import { generateId } from "../common/ids";
import { ContentService } from "../content/content.service";
import { ExternalReferencesService } from "../external-references/external-references.service";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { CollectionMemberEntity } from "./persistence/collection-member.entity";
import { CollectionEntity } from "./persistence/collection.entity";
import { DecisionCandidateEntity } from "./persistence/decision-candidate.entity";
import { DecisionCriterionEntity } from "./persistence/decision-criterion.entity";
import { DecisionEntity } from "./persistence/decision.entity";
import { ListItemEntity } from "./persistence/list-item.entity";
import { ListEntity } from "./persistence/list.entity";
import { NoteEntity } from "./persistence/note.entity";
import { ObjectLinkEntity } from "./persistence/object-link.entity";
import { OwnedItemEntity } from "./persistence/owned-item.entity";
import { PlanEntity } from "./persistence/plan.entity";
import { ReminderEntity } from "./persistence/reminder.entity";
import { SavedItemEntity } from "./persistence/saved-item.entity";
import { ShareEntity } from "./persistence/share.entity";
import { TaskEntity } from "./persistence/task.entity";
import { requireOwned, requireSpace } from "./tool.helpers";

@Injectable()
export class ToolsService {
  constructor(
    @InjectRepository(SavedItemEntity) private readonly saved: Repository<SavedItemEntity>,
    @InjectRepository(CollectionEntity) private readonly collections: Repository<CollectionEntity>,
    @InjectRepository(CollectionMemberEntity)
    private readonly collectionMembers: Repository<CollectionMemberEntity>,
    @InjectRepository(ListEntity) private readonly lists: Repository<ListEntity>,
    @InjectRepository(ListItemEntity) private readonly listItems: Repository<ListItemEntity>,
    @InjectRepository(PlanEntity) private readonly plans: Repository<PlanEntity>,
    @InjectRepository(TaskEntity) private readonly tasks: Repository<TaskEntity>,
    @InjectRepository(ReminderEntity) private readonly reminders: Repository<ReminderEntity>,
    @InjectRepository(DecisionEntity) private readonly decisions: Repository<DecisionEntity>,
    @InjectRepository(DecisionCandidateEntity)
    private readonly candidates: Repository<DecisionCandidateEntity>,
    @InjectRepository(DecisionCriterionEntity)
    private readonly criteria: Repository<DecisionCriterionEntity>,
    @InjectRepository(NoteEntity) private readonly notes: Repository<NoteEntity>,
    @InjectRepository(OwnedItemEntity) private readonly owned: Repository<OwnedItemEntity>,
    @InjectRepository(ShareEntity) private readonly shares: Repository<ShareEntity>,
    @InjectRepository(ObjectLinkEntity) private readonly links: Repository<ObjectLinkEntity>,
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly refs: ExternalReferencesService,
    private readonly content: ContentService,
    private readonly configuration: ConfigurationService,
  ) {}

  async capture(
    ctx: AuthorizationContext,
    input: {
      objectType: string;
      source: string;
      externalId?: string;
      title: string;
      metadata?: Record<string, unknown>;
    },
    correlationId: string,
  ): Promise<SavedItemEntity> {
    const space = requireSpace(ctx);
    if (input.externalId) {
      const existing = await this.saved.findOne({
        where: { spaceId: space.id, source: input.source, externalId: input.externalId },
      });
      if (existing) {
        return existing;
      }
    }
    const row = await this.saved.save(
      this.saved.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        objectType: input.objectType,
        source: input.source,
        externalId: input.externalId ?? null,
        title: input.title,
        metadata: input.metadata ?? {},
        state: SavedItemState.INBOX,
      }),
    );
    await this.link(space.id, "principal", ctx.principal.id, "saved_item", row.id, ObjectLinkKind.CAPTURED);
    if (input.objectType === "product" && input.externalId) {
      await this.link(space.id, "saved_item", row.id, "external_reference", input.externalId, ObjectLinkKind.CAPTURED);
      await this.link(space.id, "principal", ctx.principal.id, "external_reference", input.externalId, ObjectLinkKind.CAPTURED);
    }
    await this.record(ctx, correlationId, "saved_item.created", row.id);
    return row;
  }

  async listSaved(ctx: AuthorizationContext): Promise<SavedItemEntity[]> {
    return this.saved.find({ where: { spaceId: requireSpace(ctx).id }, order: { createdAt: "DESC" } });
  }

  async getSaved(ctx: AuthorizationContext, id: string): Promise<SavedItemEntity> {
    return requireOwned(this.saved, id, requireSpace(ctx).id, "SavedItem");
  }

  async updateSaved(
    ctx: AuthorizationContext,
    id: string,
    input: { title?: string; state?: SavedItemState },
  ): Promise<SavedItemEntity> {
    const row = await this.getSaved(ctx, id);
    if (input.title) {
      row.title = input.title;
    }
    if (input.state) {
      row.state = input.state;
    }
    return this.saved.save(row);
  }

  async createCollection(ctx: AuthorizationContext, name: string, correlationId: string) {
    const space = requireSpace(ctx);
    const row = await this.collections.save(
      this.collections.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        name,
        visibility: "private",
      }),
    );
    await this.record(ctx, correlationId, "collection.created", row.id);
    return row;
  }

  async listCollections(ctx: AuthorizationContext) {
    return this.collections.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async getCollection(ctx: AuthorizationContext, id: string) {
    const collection = await requireOwned(this.collections, id, requireSpace(ctx).id, "Collection");
    const members = await this.collectionMembers.find({ where: { collectionId: id } });
    return { ...collection, members };
  }

  async updateCollection(
    ctx: AuthorizationContext,
    id: string,
    input: { name?: string; visibility?: "private" | "public" },
    correlationId: string,
  ) {
    const collection = await requireOwned(this.collections, id, requireSpace(ctx).id, "Collection");
    if (input.name) {
      collection.name = input.name.trim();
    }
    if (input.visibility) {
      if (input.visibility !== "private" && input.visibility !== "public") {
        throw unprocessable("Collection visibility must be private or public");
      }
      collection.visibility = input.visibility;
    }
    const saved = await this.collections.save(collection);
    await this.record(ctx, correlationId, "collection.updated", saved.id);
    return saved;
  }

  async listPublicCollections(spaceId: string) {
    const rows = await this.collections.find({
      where: { spaceId, visibility: "public" },
      order: { name: "ASC" },
    });
    return Promise.all(
      rows.map(async (row) => {
        const members = await this.collectionMembers.find({ where: { collectionId: row.id } });
        const items = [];
        for (const member of members) {
          if (member.memberType === ToolMemberType.SAVED_ITEM) {
            continue;
          }
          items.push(await this.publicMember(member.memberType, member.memberId));
        }
        return { id: row.id, name: row.name, items };
      }),
    );
  }

  async addCollectionMember(
    ctx: AuthorizationContext,
    collectionId: string,
    input: { memberType: ToolMemberType; memberId: string },
  ) {
    const space = requireSpace(ctx);
    await requireOwned(this.collections, collectionId, space.id, "Collection");
    const existing = await this.collectionMembers.findOne({
      where: { collectionId, memberType: input.memberType, memberId: input.memberId },
    });
    if (existing) {
      return existing;
    }
    const row = await this.collectionMembers.save(
      this.collectionMembers.create({
        id: generateId(),
        collectionId,
        spaceId: space.id,
        memberType: input.memberType,
        memberId: input.memberId,
      }),
    );
    await this.link(space.id, "collection", collectionId, input.memberType, input.memberId, ObjectLinkKind.COLLECTED);
    return row;
  }

  async removeCollectionMember(ctx: AuthorizationContext, collectionId: string, memberId: string) {
    const space = requireSpace(ctx);
    await requireOwned(this.collections, collectionId, space.id, "Collection");
    await this.collectionMembers.delete({ id: memberId, collectionId, spaceId: space.id });
    return { removed: true };
  }

  async createList(ctx: AuthorizationContext, name: string) {
    const space = requireSpace(ctx);
    return this.lists.save(
      this.lists.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        name,
      }),
    );
  }

  async listLists(ctx: AuthorizationContext) {
    return this.lists.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async getList(ctx: AuthorizationContext, id: string) {
    const list = await requireOwned(this.lists, id, requireSpace(ctx).id, "List");
    const items = await this.listItems.find({ where: { listId: id }, order: { position: "ASC" } });
    return { ...list, items };
  }

  async addListItem(
    ctx: AuthorizationContext,
    listId: string,
    input: { title: string; memberType?: ToolMemberType; memberId?: string },
  ) {
    const space = requireSpace(ctx);
    await requireOwned(this.lists, listId, space.id, "List");
    const count = await this.listItems.count({ where: { listId } });
    if (input.memberType && input.memberId) {
      const existing = await this.listItems.findOne({
        where: { listId, memberType: input.memberType, memberId: input.memberId },
      });
      if (existing) {
        return existing;
      }
    }
    const row = await this.listItems.save(
      this.listItems.create({
        id: generateId(),
        listId,
        spaceId: space.id,
        title: input.title,
        checked: false,
        position: count,
        memberType: input.memberType ?? null,
        memberId: input.memberId ?? null,
      }),
    );
    if (input.memberType && input.memberId) {
      await this.link(space.id, "list", listId, input.memberType, input.memberId, ObjectLinkKind.COLLECTED);
    }
    return row;
  }

  async updateListItem(
    ctx: AuthorizationContext,
    listId: string,
    itemId: string,
    input: { checked?: boolean; title?: string },
  ) {
    const item = await requireOwned(this.listItems, itemId, requireSpace(ctx).id, "ListItem");
    if (item.listId !== listId) {
      throw notFound("ListItem");
    }
    if (input.checked !== undefined) {
      item.checked = input.checked;
    }
    if (input.title) {
      item.title = input.title;
    }
    return this.listItems.save(item);
  }

  async createPlan(ctx: AuthorizationContext, input: { name: string; context?: string }, correlationId: string) {
    const space = requireSpace(ctx);
    const row = await this.plans.save(
      this.plans.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        name: input.name,
        context: input.context ?? null,
      }),
    );
    await this.record(ctx, correlationId, "plan.created", row.id);
    return row;
  }

  async listPlans(ctx: AuthorizationContext) {
    return this.plans.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async getPlan(ctx: AuthorizationContext, id: string) {
    const plan = await requireOwned(this.plans, id, requireSpace(ctx).id, "Plan");
    const tasks = await this.tasks.find({ where: { planId: id } });
    return { ...plan, tasks };
  }

  async createTask(
    ctx: AuthorizationContext,
    input: { title: string; planId?: string; dueAt?: string; subjectType?: string; subjectId?: string },
  ) {
    const space = requireSpace(ctx);
    if (input.planId) {
      await requireOwned(this.plans, input.planId, space.id, "Plan");
    }
    const row = await this.tasks.save(
      this.tasks.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        planId: input.planId ?? null,
        title: input.title,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        status: "OPEN",
        subjectType: input.subjectType ?? null,
        subjectId: input.subjectId ?? null,
      }),
    );
    if (input.planId) {
      await this.link(space.id, "plan", input.planId, "task", row.id, ObjectLinkKind.PLANNED);
    }
    if (input.subjectType && input.subjectId) {
      await this.link(space.id, "task", row.id, input.subjectType, input.subjectId, ObjectLinkKind.PLANNED);
    }
    return row;
  }

  async listTasks(ctx: AuthorizationContext) {
    return this.tasks.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async updateTask(
    ctx: AuthorizationContext,
    id: string,
    input: { title?: string; status?: string; dueAt?: string },
  ) {
    const row = await requireOwned(this.tasks, id, requireSpace(ctx).id, "Task");
    if (input.title) {
      row.title = input.title;
    }
    if (input.status) {
      row.status = input.status;
    }
    if (input.dueAt) {
      row.dueAt = new Date(input.dueAt);
    }
    return this.tasks.save(row);
  }

  async createReminder(
    ctx: AuthorizationContext,
    input: { title: string; remindAt: string; subjectType?: string; subjectId?: string },
  ) {
    const space = requireSpace(ctx);
    return this.reminders.save(
      this.reminders.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        title: input.title,
        remindAt: new Date(input.remindAt),
        subjectType: input.subjectType ?? null,
        subjectId: input.subjectId ?? null,
      }),
    );
  }

  async listReminders(ctx: AuthorizationContext) {
    return this.reminders.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async today(ctx: AuthorizationContext) {
    const space = requireSpace(ctx);
    const horizon = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const [dated, undated, reminders] = await Promise.all([
      this.tasks.find({
        where: { spaceId: space.id, dueAt: LessThanOrEqual(horizon) },
        order: { dueAt: "ASC" },
      }),
      this.tasks.find({
        where: { spaceId: space.id, dueAt: IsNull(), status: Not("DONE") },
      }),
      this.reminders.find({
        where: { spaceId: space.id, remindAt: LessThanOrEqual(horizon) },
        order: { remindAt: "ASC" },
      }),
    ]);
    const seen = new Set(dated.map((task) => task.id));
    return { tasks: [...dated, ...undated.filter((task) => !seen.has(task.id))], reminders };
  }

  async createDecision(ctx: AuthorizationContext, title: string, correlationId: string) {
    const space = requireSpace(ctx);
    const row = await this.decisions.save(
      this.decisions.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        title,
      }),
    );
    await this.record(ctx, correlationId, "decision.created", row.id);
    return row;
  }

  async listDecisions(ctx: AuthorizationContext) {
    return this.decisions.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async getDecision(ctx: AuthorizationContext, id: string) {
    const decision = await requireOwned(this.decisions, id, requireSpace(ctx).id, "Decision");
    const [candidates, criteria] = await Promise.all([
      this.candidates.find({ where: { decisionId: id } }),
      this.criteria.find({ where: { decisionId: id } }),
    ]);
    return { ...decision, candidates, criteria };
  }

  async addCandidate(
    ctx: AuthorizationContext,
    decisionId: string,
    input: { label: string; memberType?: ToolMemberType; memberId?: string },
  ) {
    const space = requireSpace(ctx);
    await requireOwned(this.decisions, decisionId, space.id, "Decision");
    const row = await this.candidates.save(
      this.candidates.create({
        id: generateId(),
        decisionId,
        spaceId: space.id,
        label: input.label,
        memberType: input.memberType ?? null,
        memberId: input.memberId ?? null,
      }),
    );
    if (input.memberType && input.memberId) {
      await this.link(space.id, "decision", decisionId, input.memberType, input.memberId, ObjectLinkKind.DECIDED);
    }
    return row;
  }

  async addCriterion(
    ctx: AuthorizationContext,
    decisionId: string,
    input: { label: string; weight?: number },
  ) {
    const space = requireSpace(ctx);
    await requireOwned(this.decisions, decisionId, space.id, "Decision");
    return this.criteria.save(
      this.criteria.create({
        id: generateId(),
        decisionId,
        spaceId: space.id,
        label: input.label,
        weight: input.weight ?? 1,
      }),
    );
  }

  async createNote(
    ctx: AuthorizationContext,
    input: { body: string; subjectType?: string; subjectId?: string },
  ) {
    const space = requireSpace(ctx);
    const row = await this.notes.save(
      this.notes.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        body: input.body,
        subjectType: input.subjectType ?? null,
        subjectId: input.subjectId ?? null,
      }),
    );
    if (input.subjectType && input.subjectId) {
      await this.link(space.id, "note", row.id, input.subjectType, input.subjectId, ObjectLinkKind.NOTED);
    }
    return row;
  }

  async listNotes(ctx: AuthorizationContext) {
    return this.notes.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async createOwnedItem(
    ctx: AuthorizationContext,
    input: { title: string; metadata?: Record<string, unknown>; subjectType?: string; subjectId?: string },
  ) {
    const space = requireSpace(ctx);
    const row = await this.owned.save(
      this.owned.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        title: input.title,
        metadata: input.metadata ?? {},
      }),
    );
    await this.link(space.id, "principal", ctx.principal.id, "owned_item", row.id, ObjectLinkKind.OWNED);
    if (input.subjectType && input.subjectId) {
      await this.link(space.id, "owned_item", row.id, input.subjectType, input.subjectId, ObjectLinkKind.OWNED);
      await this.link(space.id, "principal", ctx.principal.id, input.subjectType, input.subjectId, ObjectLinkKind.OWNED);
    }
    return row;
  }

  async listOwnedItems(ctx: AuthorizationContext) {
    return this.owned.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async createShare(
    ctx: AuthorizationContext,
    input: { targetType: string; targetId: string; expiresAt?: string },
    correlationId: string,
  ) {
    const space = requireSpace(ctx);
    const targetType = await this.normalizeShareTarget(space.id, input.targetType, input.targetId);
    const row = await this.shares.save(
      this.shares.create({
        id: generateId(),
        spaceId: space.id,
        principalId: ctx.principal.id,
        token: randomBytes(24).toString("base64url"),
        targetType,
        targetId: input.targetId,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      }),
    );
    await this.record(ctx, correlationId, "share.created", row.id);
    await this.link(space.id, "share", row.id, targetType, input.targetId, ObjectLinkKind.SHARED);
    return row;
  }

  async rememberReference(
    ctx: AuthorizationContext,
    toType: string,
    toId: string,
    kind: ObjectLinkKind,
  ): Promise<void> {
    const space = requireSpace(ctx);
    await this.link(space.id, "principal", ctx.principal.id, toType, toId, kind);
  }

  async library(ctx: AuthorizationContext, query?: string) {
    const space = requireSpace(ctx);
    const [saved, owned, contentLinks, documents] = await Promise.all([
      this.saved.find({ where: { spaceId: space.id }, order: { updatedAt: "DESC" } }),
      this.owned.find({ where: { spaceId: space.id }, order: { updatedAt: "DESC" } }),
      this.links.find({ where: { spaceId: space.id } }),
      this.refs.findByOwnerType("Space", space.id, "payload", "document"),
    ]);

    type Entry = {
      key: string;
      title: string;
      subtitle: string;
      memberType: ToolMemberType;
      memberId: string;
      href?: string;
      imageUrl?: string | null;
      reasons: string[];
      updatedAt: Date;
    };
    const items = new Map<string, Entry>();

    const upsert = (entry: Entry) => {
      const current = items.get(entry.key);
      if (!current) {
        items.set(entry.key, entry);
        return;
      }
      const reasons = [...new Set([...current.reasons, ...entry.reasons])];
      const preferRef = entry.memberType === ToolMemberType.EXTERNAL_REFERENCE || current.memberType === ToolMemberType.EXTERNAL_REFERENCE;
      items.set(entry.key, {
        ...current,
        title: current.title === "Item" && entry.title !== "Item" ? entry.title : current.title,
        subtitle: reasons.map(reasonLabel).join(" · ") || current.subtitle,
        memberType: preferRef ? ToolMemberType.EXTERNAL_REFERENCE : current.memberType,
        memberId: preferRef && entry.memberType === ToolMemberType.EXTERNAL_REFERENCE ? entry.memberId : preferRef && current.memberType === ToolMemberType.EXTERNAL_REFERENCE ? current.memberId : current.memberId,
        href: current.href ?? entry.href,
        imageUrl: current.imageUrl ?? entry.imageUrl,
        reasons,
        updatedAt: current.updatedAt > entry.updatedAt ? current.updatedAt : entry.updatedAt,
      });
    };

    for (const row of saved) {
      const product = row.objectType === "product" && Boolean(row.externalId);
      const key = product ? `product:${row.externalId}` : `saved:${row.id}`;
      upsert({
        key,
        title: row.title,
        subtitle: product ? "Saved product" : "Saved",
        memberType: product ? ToolMemberType.EXTERNAL_REFERENCE : ToolMemberType.SAVED_ITEM,
        memberId: product ? row.externalId! : row.id,
        href: product ? `/products/${row.externalId}` : "/saved",
        imageUrl: typeof row.metadata.imageUrl === "string" ? row.metadata.imageUrl : null,
        reasons: ["saved"],
        updatedAt: row.updatedAt,
      });
    }

    for (const row of owned) {
      const productId = typeof row.metadata.adohiProductId === "string" ? row.metadata.adohiProductId : null;
      const key = productId ? `product:${productId}` : `owned:${row.id}`;
      upsert({
        key,
        title: row.title,
        subtitle: "Purchased",
        memberType: productId ? ToolMemberType.EXTERNAL_REFERENCE : ToolMemberType.SAVED_ITEM,
        memberId: productId ?? row.id,
        href: productId ? `/products/${productId}` : "/remember",
        imageUrl: null,
        reasons: ["purchased"],
        updatedAt: row.updatedAt,
      });
    }

    for (const row of documents) {
      const title = typeof row.metadata.title === "string" ? row.metadata.title : "Content";
      upsert({
        key: `content:${row.id}`,
        title,
        subtitle: "Content",
        memberType: ToolMemberType.EXTERNAL_REFERENCE,
        memberId: row.id,
        href: `/content/${row.id}`,
        imageUrl: null,
        reasons: ["content"],
        updatedAt: row.updatedAt,
      });
    }

    for (const link of contentLinks) {
      if (link.toType !== "external_reference" && link.toType !== "saved_item") {
        continue;
      }
      const reason =
        link.kind === ObjectLinkKind.CARTED ? "cart"
        : link.kind === ObjectLinkKind.DECIDED ? "compared"
        : link.kind === ObjectLinkKind.PLANNED ? "planned"
        : link.kind === ObjectLinkKind.COLLECTED ? "collected"
        : link.kind === ObjectLinkKind.NOTED ? "noted"
        : link.kind === ObjectLinkKind.SHARED ? "shared"
        : link.kind === ObjectLinkKind.OWNED ? "purchased"
        : link.kind === ObjectLinkKind.CAPTURED ? "saved"
        : null;
      if (!reason) continue;
      const savedMatch = saved.find((item: SavedItemEntity) => item.id === link.toId);
      const productId =
        link.toType === "external_reference"
          ? link.toId
          : savedMatch?.objectType === "product"
            ? savedMatch.externalId
            : null;
      const memberType = productId ? ToolMemberType.EXTERNAL_REFERENCE : ToolMemberType.SAVED_ITEM;
      const memberId = productId ?? link.toId;
      const ref = productId ? await this.refs.findById(productId) : null;
      const title =
        (typeof ref?.metadata.name === "string" && ref.metadata.name)
        || savedMatch?.title
        || "Item";
      upsert({
        key: productId ? `product:${productId}` : `saved:${link.toId}`,
        title,
        subtitle: reasonLabel(reason),
        memberType,
        memberId,
        href: productId ? `/products/${productId}` : "/saved",
        imageUrl: typeof ref?.metadata.imageUrl === "string" ? ref.metadata.imageUrl : null,
        reasons: [reason],
        updatedAt: link.updatedAt,
      });
    }

    const needle = query?.trim().toLowerCase();
    const listed = [...items.values()]
      .filter((item) => !needle || item.title.toLowerCase().includes(needle) || item.subtitle.toLowerCase().includes(needle) || item.reasons.some((reason) => reason.includes(needle)))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 40)
      .map(({ key, updatedAt: _updatedAt, ...item }) => ({
        ...item,
        id: key,
        subtitle: item.reasons.map(reasonLabel).join(" · ") || item.subtitle,
      }));
    return { items: listed };
  }

  async attachLibraryItems(
    ctx: AuthorizationContext,
    input: { targetType: string; targetId: string; items: Array<{ memberType: ToolMemberType; memberId: string; title?: string }> },
    correlationId: string,
  ) {
    const attached = [];
    for (const item of input.items) {
      const title = item.title?.trim() || (await this.labelFor(item.memberType, item.memberId));
      if (input.targetType === "collection") {
        attached.push(await this.addCollectionMember(ctx, input.targetId, item));
      } else if (input.targetType === "list") {
        attached.push(await this.addListItem(ctx, input.targetId, { title, memberType: item.memberType, memberId: item.memberId }));
      } else if (input.targetType === "plan") {
        attached.push(await this.createTask(ctx, {
          title,
          planId: input.targetId,
          subjectType: item.memberType,
          subjectId: item.memberId,
        }));
      } else if (input.targetType === "decision") {
        attached.push(await this.addCandidate(ctx, input.targetId, { label: title, memberType: item.memberType, memberId: item.memberId }));
      } else if (input.targetType === "note") {
        const space = requireSpace(ctx);
        await this.link(space.id, "note", input.targetId, item.memberType, item.memberId, ObjectLinkKind.NOTED);
        attached.push({ attached: true, ...item });
      } else if (input.targetType === "share") {
        attached.push(await this.createShare(ctx, { targetType: item.memberType, targetId: item.memberId }, correlationId));
      }
    }
    return { attached: attached.length, items: attached };
  }

  private async labelFor(memberType: ToolMemberType, memberId: string): Promise<string> {
    if (memberType === ToolMemberType.SAVED_ITEM) {
      const saved = await this.saved.findOne({ where: { id: memberId } });
      if (saved) return saved.title;
    }
    const ref = await this.refs.findById(memberId);
    if (typeof ref?.metadata.name === "string") return ref.metadata.name;
    const owned = await this.owned.findOne({ where: { id: memberId } });
    return owned?.title ?? "Item";
  }

  async listShares(ctx: AuthorizationContext) {
    return this.shares.find({ where: { spaceId: requireSpace(ctx).id } });
  }

  async getShareByToken(token: string) {
    const row = await this.shares.findOne({ where: { token } });
    if (!row || (row.expiresAt && row.expiresAt.getTime() <= Date.now())) {
      return null;
    }
    return row;
  }

  async getPublicShare(token: string) {
    const share = await this.getShareByToken(token);
    if (!share) {
      throw notFound("Share");
    }
    const content = await this.publicTarget(share.spaceId, share.targetType, share.targetId);
    return {
      token: share.token,
      targetType: share.targetType,
      targetId: share.targetId,
      expiresAt: share.expiresAt,
      title: content.title,
      description: content.description,
      body: content.body,
      href: content.href,
      imageUrl: content.imageUrl,
      layout: content.layout,
      items: content.items,
    };
  }

  private async normalizeShareTarget(spaceId: string, rawType: string, targetId: string): Promise<string> {
    const type = this.canonicalShareType(rawType, await this.refs.findById(targetId));
    if (type === "space") {
      await this.publicSpaceTarget(targetId);
      return type;
    }
    await this.publicTarget(spaceId, type, targetId);
    return type;
  }

  private canonicalShareType(rawType: string, reference: { provider: string; externalType: string } | null): string {
    const type = rawType.trim().toLowerCase();
    if (type === "article" || type === "page" || type === "document" || type === "content") {
      return "content";
    }
    if (type === "product") {
      return "product";
    }
    if (type === "external_reference") {
      if (reference?.provider === "payload" || reference?.externalType === "document") {
        return "content";
      }
      return "product";
    }
    if (["collection", "list", "plan", "decision", "note", "saved_item", "owned_item", "space"].includes(type)) {
      return type;
    }
    throw notFound("Share");
  }

  private async publicTarget(spaceId: string, targetType: string, targetId: string): Promise<{
    title: string;
    description?: string;
    body?: string;
    href?: string;
    imageUrl?: string | null;
    layout?: Array<{ id: string; blockType: string; data: Record<string, unknown> }>;
    items: Array<{ id: string; title: string; subtitle?: string; href?: string; imageUrl?: string | null; checked?: boolean }>;
  }> {
    if (targetType === "collection") {
      const collection = await this.collections.findOne({ where: { id: targetId, spaceId } });
      if (!collection) throw notFound("Collection");
      const members = await this.collectionMembers.find({ where: { collectionId: targetId } });
      const items = [];
      for (const member of members) {
        items.push(await this.publicMember(member.memberType, member.memberId));
      }
      return { title: collection.name, description: "Shared collection", items };
    }
    if (targetType === "list") {
      const list = await this.lists.findOne({ where: { id: targetId, spaceId } });
      if (!list) throw notFound("List");
      const rows = await this.listItems.find({ where: { listId: targetId }, order: { position: "ASC" } });
      return {
        title: list.name,
        description: "Shared list",
        items: rows.map((item) => ({ id: item.id, title: item.title, checked: item.checked })),
      };
    }
    if (targetType === "plan") {
      const plan = await this.plans.findOne({ where: { id: targetId, spaceId } });
      if (!plan) throw notFound("Plan");
      const tasks = await this.tasks.find({ where: { planId: targetId } });
      return {
        title: plan.name,
        description: plan.context ?? "Shared plan",
        items: tasks.map((task) => ({ id: task.id, title: task.title, subtitle: task.status })),
      };
    }
    if (targetType === "decision") {
      const decision = await this.decisions.findOne({ where: { id: targetId, spaceId } });
      if (!decision) throw notFound("Decision");
      const [candidates, criteria] = await Promise.all([
        this.candidates.find({ where: { decisionId: targetId } }),
        this.criteria.find({ where: { decisionId: targetId } }),
      ]);
      return {
        title: decision.title,
        description: "Shared decision",
        items: [
          ...candidates.map((item) => ({ id: item.id, title: item.label, subtitle: "Option" })),
          ...criteria.map((item) => ({ id: item.id, title: item.label, subtitle: `Criterion · weight ${item.weight}` })),
        ],
      };
    }
    if (targetType === "note") {
      const note = await this.notes.findOne({ where: { id: targetId, spaceId } });
      if (!note) throw notFound("Note");
      return { title: note.body.slice(0, 80) || "Note", body: note.body, items: [] };
    }
    if (targetType === "saved_item") {
      const saved = await this.saved.findOne({ where: { id: targetId, spaceId } });
      if (!saved) throw notFound("SavedItem");
      const href = saved.objectType === "product" && saved.externalId ? `/products/${saved.externalId}` : undefined;
      return {
        title: saved.title,
        description: "Saved item",
        href,
        imageUrl: typeof saved.metadata.imageUrl === "string" ? saved.metadata.imageUrl : null,
        items: [],
      };
    }
    if (targetType === "owned_item") {
      const owned = await this.owned.findOne({ where: { id: targetId, spaceId } });
      if (!owned) throw notFound("OwnedItem");
      return { title: owned.title, description: "Owned item", items: [] };
    }
    if (targetType === "content") {
      const document = await this.content.getForShare(targetId, spaceId);
      return {
        title: document.title,
        description: document.meta?.description ?? "Shared article",
        layout: document.layout,
        items: [],
      };
    }
    if (targetType === "product") {
      const reference = await this.refs.findById(targetId);
      if (!reference) throw notFound("Product");
      const name = typeof reference.metadata.name === "string" ? reference.metadata.name : "Product";
      const imageUrl = typeof reference.metadata.imageUrl === "string" ? reference.metadata.imageUrl : null;
      return {
        title: name,
        description: "Shared product",
        href: `/products/${targetId}`,
        imageUrl,
        items: [],
      };
    }
    if (targetType === "space") {
      return this.publicSpaceTarget(targetId);
    }
    throw notFound("Share");
  }

  private async publicSpaceTarget(spaceId: string): Promise<{
    title: string;
    description?: string;
    body?: string;
    href?: string;
    imageUrl?: string | null;
    layout?: Array<{ id: string; blockType: string; data: Record<string, unknown> }>;
    items: Array<{ id: string; title: string; subtitle?: string; href?: string; imageUrl?: string | null; checked?: boolean }>;
  }> {
    const space = await this.spaces.findOne({ where: { id: spaceId, status: SpaceStatus.ACTIVE } });
    if (!space || space.type === SpaceType.PERSONAL) {
      throw notFound("Space");
    }
    const visibility = await this.configuration.spaceVisibility(space.id);
    if (visibility === "private") {
      throw notFound("Space");
    }
    const description = await this.configuration.spaceDescription(space.id);
    return {
      title: space.name,
      description: description || `A public ${space.type.toLowerCase()} Space on Adohi`,
      href: `/space/${space.slug}`,
      items: [],
    };
  }

  private async publicMember(memberType: ToolMemberType, memberId: string) {
    const title = await this.labelFor(memberType, memberId);
    const href = memberType === ToolMemberType.EXTERNAL_REFERENCE ? `/products/${memberId}` : undefined;
    const ref = memberType === ToolMemberType.EXTERNAL_REFERENCE ? await this.refs.findById(memberId) : null;
    return {
      id: memberId,
      title,
      href,
      imageUrl: typeof ref?.metadata.imageUrl === "string" ? ref.metadata.imageUrl : null,
    };
  }

  private async link(
    spaceId: string,
    fromType: string,
    fromId: string,
    toType: string,
    toId: string,
    kind: ObjectLinkKind,
  ): Promise<void> {
    const existing = await this.links.findOne({
      where: { fromType, fromId, toType, toId, kind },
    });
    if (existing) {
      return;
    }
    await this.links.save(
      this.links.create({
        id: generateId(),
        spaceId,
        fromType,
        fromId,
        toType,
        toId,
        kind,
      }),
    );
  }

  private async record(
    ctx: AuthorizationContext,
    correlationId: string,
    action: string,
    targetId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.audit.record(manager, {
        actorPrincipalId: ctx.principal.id,
        action,
        targetType: "Tool",
        targetId,
        context: { spaceId: ctx.space?.id },
        correlationId,
      });
    });
  }
}

function reasonLabel(reason: string): string {
  if (reason === "saved") return "Saved";
  if (reason === "purchased") return "Purchased";
  if (reason === "cart") return "In cart";
  if (reason === "compared") return "Compared";
  if (reason === "planned") return "Planned";
  if (reason === "collected") return "In a collection";
  if (reason === "noted") return "Noted";
  if (reason === "shared") return "Shared";
  if (reason === "note") return "Note";
  if (reason === "content") return "Content";
  return reason;
}
