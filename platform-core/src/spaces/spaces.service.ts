import { Inject, Injectable, forwardRef } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { AccountsService } from "../accounts/accounts.service";
import { AccountEntity } from "../accounts/persistence/account.entity";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { BrandsService } from "../brands/brands.service";
import { ConfigurationService } from "../configuration/configuration.service";
import { ContentService } from "../content/content.service";
import { CapabilityKey, MembershipStatus, PlatformRole, SpaceStatus, SpaceType } from "../common/enums";
import { forbidden, notFound } from "../common/errors";
import { generateId, slugify } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { MembershipsService } from "../memberships/memberships.service";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { RoleBindingEntity } from "../memberships/persistence/role-binding.entity";
import { ToolsService } from "../tools/tools.service";
import { capabilitiesForRoles } from "../authorization/capability-map";
import { assertSpaceName, assertSpaceType } from "./space.rules";
import { frontendPublicBaseUrl } from "../identity/frontend-return";
import { deriveAccessRelationship, assertCanChangeSpaceStatus } from "../memberships/role.rules";
import { RelationshipsService } from "../relationships/relationships.service";
import { allocateUniqueSpaceSlug } from "./space-slug";
import { SpaceEntity } from "./persistence/space.entity";

@Injectable()
export class SpacesService {
  constructor(
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    @InjectRepository(MembershipEntity) private readonly memberships: Repository<MembershipEntity>,
    @InjectRepository(AccountEntity) private readonly accounts: Repository<AccountEntity>,
    private readonly accountsService: AccountsService,
    private readonly brands: BrandsService,
    private readonly configuration: ConfigurationService,
    private readonly membershipsService: MembershipsService,
    @Inject(forwardRef(() => RelationshipsService)) private readonly relationships: RelationshipsService,
    private readonly content: ContentService,
    private readonly tools: ToolsService,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async create(
    actor: Principal,
    ctx: AuthorizationContext | undefined,
    input: { accountId: string; brandId?: string; name: string; slug?: string; type: SpaceType },
    correlationId: string,
  ): Promise<SpaceEntity> {
    assertSpaceName(input.name);
    assertSpaceType(input.type);
    const account = await this.accounts.findOne({ where: { id: input.accountId } });
    if (!account) {
      throw notFound("Account");
    }
    if (!this.accountsService.canManage(actor, ctx, account)) {
      throw forbidden();
    }
    const brand = input.brandId
      ? await this.brands.get(input.brandId)
      : await this.brands.ensureDefault();
    const desired = input.slug ? slugify(input.slug) : slugify(input.name);
    const slug = await allocateUniqueSpaceSlug(
      async (value) => Boolean(await this.spaces.findOne({ where: { slug: value } })),
      desired,
    );
    return this.dataSource.transaction(async (manager) => {
      const space = await manager.save(
        manager.create(SpaceEntity, {
          id: generateId(),
          accountId: account.id,
          brandId: brand.id,
          name: input.name.trim(),
          slug,
          type: input.type,
          status: SpaceStatus.ACTIVE,
        }),
      );
      const membership = await manager.save(
        manager.create(MembershipEntity, {
          id: generateId(),
          principalId: actor.id,
          spaceId: space.id,
          status: MembershipStatus.ACTIVE,
        }),
      );
      await manager.save(
        manager.create(RoleBindingEntity, {
          id: generateId(),
          principalId: actor.id,
          spaceId: space.id,
          role: PlatformRole.OWNER,
          scope: null,
        }),
      );
      const context = { accountId: account.id, brandId: brand.id, spaceId: space.id };
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "space.created",
        targetType: "Space",
        targetId: space.id,
        context,
        correlationId,
      });
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "membership.created",
        targetType: "Membership",
        targetId: membership.id,
        context,
        correlationId,
      });
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "role.assigned",
        targetType: "RoleBinding",
        targetId: actor.id,
        context,
        correlationId,
        metadata: { role: PlatformRole.OWNER },
      });
      return space;
    });
  }

  async listAccessible(actor: Principal): Promise<SpaceEntity[]> {
    const memberships = await this.memberships.find({
      where: { principalId: actor.id, status: MembershipStatus.ACTIVE },
    });
    if (memberships.length === 0) {
      return [];
    }
    return this.spaces.find({ where: { id: In(memberships.map((item) => item.spaceId)) } });
  }

  async listPublic(): Promise<SpaceEntity[]> {
    const ids = await this.configuration.spaceIdsWith("space.visibility", "public");
    if (ids.length === 0) {
      return [];
    }
    return this.spaces.find({
      where: { id: In(ids), status: SpaceStatus.ACTIVE },
      order: { name: "ASC" },
    }).then((rows) => rows.filter((space) => space.type !== SpaceType.PERSONAL));
  }

  async getPublic(idOrSlug: string, actor?: Principal): Promise<SpaceEntity> {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const space = uuid
      ? await this.get(idOrSlug)
      : await this.spaces.findOne({ where: { slug: idOrSlug, status: SpaceStatus.ACTIVE } });
    if (!space || space.type === SpaceType.PERSONAL || space.status !== SpaceStatus.ACTIVE) {
      throw notFound("Space");
    }
    const visibility = await this.configuration.spaceVisibility(space.id);
    if (visibility === "private") {
      const member = actor ? await this.membershipsService.findActive(actor.id, space.id) : null;
      if (!member) {
        throw notFound("Space");
      }
    }
    return space;
  }

  async publicProfile(idOrSlug: string, actor?: Principal) {
    const space = await this.getPublic(idOrSlug, actor);
    const visibility = await this.configuration.spaceVisibility(space.id);
    const joinPolicy = await this.configuration.spaceJoinPolicy(space.id);
    const description = await this.configuration.spaceDescription(space.id);
    const [memberCount, followerCount, content, collections, following, membership, pendingInvitation, relationshipFacts] =
      await Promise.all([
        this.membershipsService.memberCount(space.id),
        this.membershipsService.followerCount(space.id),
        this.content.listPublishedForSpace(space.id),
        this.tools.listPublicCollections(space.id),
        actor ? this.membershipsService.isFollowing(actor.id, space.id) : Promise.resolve(false),
        actor ? this.membershipsService.findActive(actor.id, space.id) : Promise.resolve(null),
        actor ? this.membershipsService.findPendingInvitation(actor, space.id) : Promise.resolve(null),
        actor ? this.relationships.resolveForSpace(actor.id, space.id) : Promise.resolve([]),
      ]);
    const roles = actor && membership ? await this.membershipsService.rolesFor(actor.id, space.id) : [];
    const capabilities = capabilitiesForRoles(roles, space.type);
    const frontend = frontendPublicBaseUrl();
    const member = Boolean(membership);
    const pendingMember = relationshipFacts.some((fact) => fact.type === "MEMBERSHIP" && fact.state === "PENDING");
    const relationship = deriveAccessRelationship({
      authenticated: Boolean(actor),
      roles,
      member,
      following,
      invited: Boolean(pendingInvitation),
      pendingMember,
    });
    return {
      space: {
        id: space.id,
        name: space.name,
        slug: space.slug,
        type: space.type,
        status: space.status,
      },
      description,
      visibility,
      joinPolicy,
      memberCount,
      followerCount,
      following,
      member,
      relationship,
      relationships: relationshipFacts,
      canFollow: visibility !== "private" && space.type !== SpaceType.PERSONAL && space.status === SpaceStatus.ACTIVE,
      canJoin: visibility !== "private" && joinPolicy === "anyone" && !member && !pendingMember,
      canRequestJoin: visibility !== "private" && joinPolicy === "approval_required" && !member && !pendingMember,
      canManage:
        capabilities.includes(CapabilityKey.SPACE_MANAGE) ||
        capabilities.includes(CapabilityKey.CONFIGURATION_MANAGE),
      pendingInvitationId: pendingInvitation?.id ?? null,
      pendingMember,
      publicUrl: `${frontend}/space/${space.slug}`,
      content,
      collections,
    };
  }

  async listPublicFollowers(idOrSlug: string, actor?: Principal) {
    const space = await this.getPublic(idOrSlug, actor);
    if (space.type === SpaceType.PERSONAL) {
      throw notFound("Space");
    }
    const visibility = await this.configuration.spaceVisibility(space.id);
    if (visibility === "private") {
      throw notFound("Space");
    }
    return { followers: await this.membershipsService.listFollowerPeople(space.id) };
  }

  async get(id: string): Promise<SpaceEntity> {
    const space = await this.spaces.findOne({ where: { id } });
    if (!space) {
      throw notFound("Space");
    }
    return space;
  }

  async update(
    actor: Principal,
    ctx: AuthorizationContext,
    id: string,
    input: { name?: string; status?: SpaceStatus },
    correlationId: string,
  ): Promise<SpaceEntity> {
    if (ctx.space?.id !== id) {
      throw forbidden();
    }
    const space = await this.get(id);
    if (input.name) {
      assertSpaceName(input.name);
      space.name = input.name.trim();
    }
    if (input.status) {
      assertCanChangeSpaceStatus(ctx.roles);
      space.status = input.status;
    }
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(space);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "space.updated",
        targetType: "Space",
        targetId: saved.id,
        context: { spaceId: saved.id, accountId: saved.accountId, brandId: saved.brandId },
        correlationId,
        metadata: { ...input },
      });
      return saved;
    });
  }
}
