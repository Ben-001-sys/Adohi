import { Inject, Injectable, forwardRef } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, QueryFailedError, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { CommerceSessionEntity } from "../commerce/persistence/commerce-session.entity";
import {
  CapabilityKey,
  InvitationStatus,
  MembershipStatus,
  PlatformRole,
  RelationshipActorType,
  RelationshipSource,
  RelationshipState,
  RelationshipTargetType,
  SpaceStatus,
  StoredRelationshipType,
} from "../common/enums";
import { forbidden, invalidState, notFound } from "../common/errors";
import { generateId } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { IdentityService } from "../identity/identity.service";
import { ConfigurationService } from "../configuration/configuration.service";
import { MembershipsService } from "../memberships/memberships.service";
import { deriveAccessRelationship, primaryRole } from "../memberships/role.rules";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { CollectionEntity } from "../tools/persistence/collection.entity";
import { RelationshipEntity } from "./persistence/relationship.entity";
import { assertCanFollowSpace, assertCanGrantCollaboration, assertMutableStoredType } from "./relationship.policy";
import type { RelationshipFact } from "./relationship.types";

@Injectable()
export class RelationshipsService {
  constructor(
    @InjectRepository(RelationshipEntity) private readonly rows: Repository<RelationshipEntity>,
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    @InjectRepository(CollectionEntity) private readonly collections: Repository<CollectionEntity>,
    @InjectRepository(CommerceSessionEntity) private readonly commerceSessions: Repository<CommerceSessionEntity>,
    @Inject(forwardRef(() => MembershipsService)) private readonly memberships: MembershipsService,
    private readonly configuration: ConfigurationService,
    private readonly identity: IdentityService,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async resolveForSpace(principalId: string, spaceId: string): Promise<RelationshipFact[]> {
    const [membership, following, invitation, stored, customerSession, roles] = await Promise.all([
      this.memberships.findForPrincipalSpace(principalId, spaceId),
      this.memberships.isFollowing(principalId, spaceId),
      this.memberships.findPendingInvitationByPrincipal(principalId, spaceId),
      this.rows.find({
        where: {
          actorType: RelationshipActorType.PRINCIPAL,
          actorId: principalId,
          targetType: RelationshipTargetType.SPACE,
          targetId: spaceId,
        },
      }),
      this.commerceSessions.findOne({ where: { principalId, spaceId } }),
      this.memberships.rolesFor(principalId, spaceId),
    ]);
    const facts: RelationshipFact[] = [];
    if (following) {
      facts.push({ type: "FOLLOW", state: RelationshipState.ACTIVE, targetType: "SPACE", targetId: spaceId, source: "DIRECT" });
    }
    if (membership) {
      facts.push({
        type: "MEMBERSHIP",
        state: membership.status === MembershipStatus.ACTIVE ? RelationshipState.ACTIVE
          : membership.status === MembershipStatus.PENDING ? RelationshipState.PENDING
          : membership.status === MembershipStatus.REMOVED ? RelationshipState.REVOKED
          : RelationshipState.PAUSED,
        targetType: "SPACE",
        targetId: spaceId,
        role: membership.status === MembershipStatus.ACTIVE ? primaryRole(roles) : null,
        source: "DIRECT",
      });
    }
    if (invitation) {
      facts.push({
        type: "INVITATION",
        state: RelationshipState.PENDING,
        targetType: "SPACE",
        targetId: spaceId,
        role: invitation.intendedRole,
        source: RelationshipSource.INVITATION,
      });
    }
    const hasCustomerRow = stored.some(
      (row) => row.relationshipType === StoredRelationshipType.CUSTOMER && row.state === RelationshipState.ACTIVE,
    );
    if (!hasCustomerRow && customerSession?.orderCode) {
      facts.push({
        type: "CUSTOMER",
        state: RelationshipState.ACTIVE,
        targetType: "SPACE",
        targetId: spaceId,
        source: RelationshipSource.PURCHASE,
      });
    }
    for (const row of stored) {
      facts.push(this.factFromRow(row));
    }
    const objectRows = await this.rows.find({
      where: {
        actorType: RelationshipActorType.PRINCIPAL,
        actorId: principalId,
        targetType: RelationshipTargetType.OBJECT,
        state: RelationshipState.ACTIVE,
      },
    });
    const objectIds = objectRows.map((row) => row.targetId);
    if (objectIds.length) {
      const owned = await this.collections.find({ where: { spaceId, id: In(objectIds) } });
      const ownedIds = new Set(owned.map((row) => row.id));
      for (const row of objectRows) {
        if (ownedIds.has(row.targetId)) {
          facts.push(this.factFromRow(row));
        }
      }
    }
    return facts;
  }

  async listForActor(principalId: string): Promise<RelationshipFact[]> {
    const [following, memberships, invitations, stored] = await Promise.all([
      this.memberships.listFollowingIds(principalId),
      this.memberships.listForPrincipal(principalId),
      this.memberships.listPendingInvitationsForPrincipal(principalId),
      this.rows.find({
        where: { actorType: RelationshipActorType.PRINCIPAL, actorId: principalId },
        order: { updatedAt: "DESC" },
      }),
    ]);
    const facts: RelationshipFact[] = [];
    for (const spaceId of following) {
      facts.push({ type: "FOLLOW", state: RelationshipState.ACTIVE, targetType: "SPACE", targetId: spaceId, source: "DIRECT" });
    }
    for (const membership of memberships) {
      const roles = membership.status === MembershipStatus.ACTIVE
        ? await this.memberships.rolesFor(principalId, membership.spaceId)
        : [];
      facts.push({
        type: "MEMBERSHIP",
        state: membership.status === MembershipStatus.ACTIVE ? RelationshipState.ACTIVE
          : membership.status === MembershipStatus.PENDING ? RelationshipState.PENDING
          : membership.status === MembershipStatus.REMOVED ? RelationshipState.REVOKED
          : RelationshipState.PAUSED,
        targetType: "SPACE",
        targetId: membership.spaceId,
        role: primaryRole(roles),
        source: "DIRECT",
      });
    }
    for (const invitation of invitations) {
      facts.push({
        type: "INVITATION",
        state: RelationshipState.PENDING,
        targetType: "SPACE",
        targetId: invitation.spaceId,
        role: invitation.intendedRole,
        source: RelationshipSource.INVITATION,
      });
    }
    for (const row of stored) {
      facts.push(this.factFromRow(row));
    }
    return facts;
  }

  accessLabel(facts: RelationshipFact[], authenticated: boolean) {
    const membership = facts.find((fact) => fact.type === "MEMBERSHIP");
    const follow = facts.some((fact) => fact.type === "FOLLOW" && fact.state === RelationshipState.ACTIVE);
    const invited = facts.some((fact) => fact.type === "INVITATION" && fact.state === RelationshipState.PENDING);
    const roles = membership?.role ? [membership.role] : [];
    return deriveAccessRelationship({
      authenticated,
      roles,
      member: membership?.state === RelationshipState.ACTIVE,
      pendingMember: membership?.state === RelationshipState.PENDING,
      following: follow,
      invited,
    });
  }

  async hasActive(
    principalId: string,
    type: StoredRelationshipType,
    targetType: RelationshipTargetType,
    targetId: string,
  ): Promise<boolean> {
    const row = await this.rows.findOne({
      where: {
        actorType: RelationshipActorType.PRINCIPAL,
        actorId: principalId,
        targetType,
        targetId,
        relationshipType: type,
        state: RelationshipState.ACTIVE,
      },
    });
    return Boolean(row);
  }

  async subscribe(actor: Principal, spaceId: string, correlationId: string): Promise<RelationshipEntity> {
    const space = await this.requirePublicSpace(spaceId);
    return this.upsert({
      actorId: actor.id,
      targetType: RelationshipTargetType.SPACE,
      targetId: space.id,
      type: StoredRelationshipType.SUBSCRIBER,
      source: RelationshipSource.DIRECT,
      correlationId,
    });
  }

  async unsubscribe(actor: Principal, spaceId: string, correlationId: string): Promise<{ ok: true }> {
    await this.end({
      actorId: actor.id,
      targetType: RelationshipTargetType.SPACE,
      targetId: spaceId,
      type: StoredRelationshipType.SUBSCRIBER,
      correlationId,
      action: "relationship.unsubscribed",
    });
    return { ok: true };
  }

  async ensureCustomer(principalId: string, spaceId: string, correlationId: string): Promise<void> {
    await this.upsert({
      actorId: principalId,
      targetType: RelationshipTargetType.SPACE,
      targetId: spaceId,
      type: StoredRelationshipType.CUSTOMER,
      source: RelationshipSource.PURCHASE,
      correlationId,
    });
  }

  async grantCollaborator(
    actor: Principal,
    ctx: AuthorizationContext,
    collectionId: string,
    targetPrincipalId: string,
    correlationId: string,
  ): Promise<RelationshipEntity> {
    assertCanGrantCollaboration(Boolean(ctx.capabilities.includes(CapabilityKey.TOOLS_MANAGE)));
    const collection = await this.collections.findOne({ where: { id: collectionId } });
    if (!collection || collection.spaceId !== ctx.space?.id) {
      throw notFound("Collection");
    }
    await this.identity.requireById(targetPrincipalId);
    return this.upsert({
      actorId: targetPrincipalId,
      targetType: RelationshipTargetType.OBJECT,
      targetId: collection.id,
      targetKind: "collection",
      type: StoredRelationshipType.COLLABORATOR,
      source: RelationshipSource.ADMIN,
      correlationId,
      grantedBy: actor.id,
    });
  }

  async revokeCollaborator(
    ctx: AuthorizationContext,
    collectionId: string,
    targetPrincipalId: string,
    correlationId: string,
  ): Promise<{ ok: true }> {
    assertCanGrantCollaboration(Boolean(ctx.capabilities.includes(CapabilityKey.TOOLS_MANAGE)));
    const collection = await this.collections.findOne({ where: { id: collectionId } });
    if (!collection || collection.spaceId !== ctx.space?.id) {
      throw notFound("Collection");
    }
    await this.end({
      actorId: targetPrincipalId,
      targetType: RelationshipTargetType.OBJECT,
      targetId: collection.id,
      type: StoredRelationshipType.COLLABORATOR,
      correlationId,
      action: "relationship.collaboration_ended",
    });
    return { ok: true };
  }

  async listCollaborators(ctx: AuthorizationContext, collectionId: string) {
    const collection = await this.collections.findOne({ where: { id: collectionId } });
    if (!collection) {
      throw notFound("Collection");
    }
    const isCollaborator = await this.hasActive(
      ctx.principal.id,
      StoredRelationshipType.COLLABORATOR,
      RelationshipTargetType.OBJECT,
      collectionId,
    );
    const inSpace = collection.spaceId === ctx.space?.id && ctx.capabilities.includes(CapabilityKey.TOOLS_MANAGE);
    if (!isCollaborator && !inSpace) {
      throw forbidden();
    }
    const rows = await this.rows.find({
      where: {
        targetType: RelationshipTargetType.OBJECT,
        targetId: collectionId,
        relationshipType: StoredRelationshipType.COLLABORATOR,
        state: RelationshipState.ACTIVE,
      },
    });
    return rows.map((row) => this.factFromRow(row));
  }

  async listMyCollaborations(principalId: string) {
    const rows = await this.rows.find({
      where: {
        actorType: RelationshipActorType.PRINCIPAL,
        actorId: principalId,
        relationshipType: StoredRelationshipType.COLLABORATOR,
        state: RelationshipState.ACTIVE,
      },
    });
    const collections = [];
    for (const row of rows) {
      const collection = await this.collections.findOne({ where: { id: row.targetId } });
      if (collection) {
        collections.push({
          ...this.factFromRow(row),
          collection: { id: collection.id, name: collection.name, spaceId: collection.spaceId, visibility: collection.visibility },
        });
      }
    }
    return collections;
  }

  async getCollaborationCollection(principalId: string, collectionId: string) {
    const allowed = await this.hasActive(
      principalId,
      StoredRelationshipType.COLLABORATOR,
      RelationshipTargetType.OBJECT,
      collectionId,
    );
    if (!allowed) {
      throw forbidden();
    }
    const collection = await this.collections.findOne({ where: { id: collectionId } });
    if (!collection) {
      throw notFound("Collection");
    }
    return collection;
  }

  async upsert(input: {
    actorId: string;
    actorType?: RelationshipActorType;
    targetType: RelationshipTargetType;
    targetId: string;
    targetKind?: string | null;
    type: StoredRelationshipType;
    source: RelationshipSource;
    correlationId: string;
    grantedBy?: string;
    metadata?: Record<string, unknown>;
  }): Promise<RelationshipEntity> {
    assertMutableStoredType(input.type);
    const actorType = input.actorType ?? RelationshipActorType.PRINCIPAL;
    const existing = await this.rows.findOne({
      where: {
        actorType,
        actorId: input.actorId,
        targetType: input.targetType,
        targetId: input.targetId,
        relationshipType: input.type,
      },
    });
    return this.dataSource.transaction(async (manager) => {
      let saved: RelationshipEntity;
      if (existing) {
        existing.state = RelationshipState.ACTIVE;
        existing.revokedAt = null;
        existing.endsAt = null;
        existing.source = input.source;
        if (input.targetKind) existing.targetKind = input.targetKind;
        existing.metadata = { ...existing.metadata, ...(input.metadata ?? {}) };
        saved = await manager.save(existing);
      } else {
        try {
          saved = await manager.save(
            manager.create(RelationshipEntity, {
              id: generateId(),
              actorType,
              actorId: input.actorId,
              targetType: input.targetType,
              targetId: input.targetId,
              targetKind: input.targetKind ?? null,
              relationshipType: input.type,
              state: RelationshipState.ACTIVE,
              source: input.source,
              startsAt: new Date(),
              endsAt: null,
              revokedAt: null,
              metadata: input.metadata ?? {},
            }),
          );
        } catch (error) {
          if (isUniqueViolation(error)) {
            const raced = await manager.findOne(RelationshipEntity, {
              where: {
                actorType,
                actorId: input.actorId,
                targetType: input.targetType,
                targetId: input.targetId,
                relationshipType: input.type,
              },
            });
            if (raced) {
              raced.state = RelationshipState.ACTIVE;
              raced.revokedAt = null;
              raced.endsAt = null;
              return raced;
            }
          }
          throw error;
        }
      }
      await this.audit.record(manager, {
        actorPrincipalId: input.grantedBy ?? input.actorId,
        action: auditActionFor(input.type, "started"),
        targetType: "Relationship",
        targetId: saved.id,
        context: { targetType: input.targetType, targetId: input.targetId },
        correlationId: input.correlationId,
        metadata: { relationshipType: input.type, actorId: input.actorId },
      });
      return saved;
    });
  }

  async end(input: {
    actorId: string;
    actorType?: RelationshipActorType;
    targetType: RelationshipTargetType;
    targetId: string;
    type: StoredRelationshipType;
    correlationId: string;
    action?: string;
  }): Promise<void> {
    const actorType = input.actorType ?? RelationshipActorType.PRINCIPAL;
    const existing = await this.rows.findOne({
      where: {
        actorType,
        actorId: input.actorId,
        targetType: input.targetType,
        targetId: input.targetId,
        relationshipType: input.type,
      },
    });
    if (!existing || existing.state === RelationshipState.ENDED || existing.state === RelationshipState.REVOKED) {
      return;
    }
    existing.state = RelationshipState.ENDED;
    existing.endsAt = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.save(existing);
      await this.audit.record(manager, {
        actorPrincipalId: input.actorId,
        action: input.action ?? auditActionFor(input.type, "ended"),
        targetType: "Relationship",
        targetId: existing.id,
        context: { targetType: input.targetType, targetId: input.targetId },
        correlationId: input.correlationId,
        metadata: { relationshipType: input.type },
      });
    });
  }

  private factFromRow(row: RelationshipEntity): RelationshipFact {
    return {
      type: row.relationshipType,
      state: row.state,
      targetType: row.targetType,
      targetId: row.targetId,
      targetKind: row.targetKind,
      source: row.source,
    };
  }

  private async requirePublicSpace(spaceId: string): Promise<SpaceEntity> {
    const space = await this.spaces.findOne({ where: { id: spaceId } });
    if (!space) {
      throw notFound("Space");
    }
    const visibility = await this.configuration.spaceVisibility(space.id);
    assertCanFollowSpace({
      spaceType: space.type,
      spaceActive: space.status === SpaceStatus.ACTIVE,
      visibility,
    });
    return space;
  }
}

function auditActionFor(type: StoredRelationshipType, verb: "started" | "ended"): string {
  if (type === StoredRelationshipType.COLLABORATOR) {
    return verb === "started" ? "relationship.collaboration_started" : "relationship.collaboration_ended";
  }
  if (type === StoredRelationshipType.SUBSCRIBER) {
    return verb === "started" ? "relationship.subscribed" : "relationship.unsubscribed";
  }
  return verb === "started" ? "relationship.customer_started" : "relationship.customer_ended";
}

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string };
  return driverError.code === "23505";
}
