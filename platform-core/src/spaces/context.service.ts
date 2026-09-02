import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AccountEntity } from "../accounts/persistence/account.entity";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { capabilitiesForRoles, mergeCapabilities } from "../authorization/capability-map";
import { BrandEntity } from "../brands/persistence/brand.entity";
import { MembershipStatus } from "../common/enums";
import { invalidContext } from "../common/errors";
import { EntitlementsService } from "../entitlements/entitlements.service";
import type { Principal } from "../identity/domain/principal";
import { IdentityService } from "../identity/identity.service";
import { MembershipsService } from "../memberships/memberships.service";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { SpaceEntity } from "./persistence/space.entity";

@Injectable()
export class ContextService {
  constructor(
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    @InjectRepository(AccountEntity) private readonly accounts: Repository<AccountEntity>,
    @InjectRepository(BrandEntity) private readonly brands: Repository<BrandEntity>,
    @InjectRepository(MembershipEntity) private readonly memberships: Repository<MembershipEntity>,
    private readonly membershipsService: MembershipsService,
    private readonly entitlements: EntitlementsService,
    private readonly identity: IdentityService,
  ) {}

  async resolve(principal: Principal, spaceHint?: string): Promise<AuthorizationContext> {
    const explicitHint = Boolean(spaceHint);
    const requestedId = spaceHint ?? (principal.metadata.lastSpaceId as string | undefined);
    let space: SpaceEntity | null = null;
    if (requestedId) {
      space = await this.spaces.findOne({ where: { id: requestedId } });
      if (!space) {
        if (explicitHint) {
          throw invalidContext("Requested space does not exist");
        }
      }
    }
    if (!space) {
      return this.resolveFromAnyMembership(principal);
    }

    const membership = await this.memberships.findOne({
      where: { principalId: principal.id, spaceId: space.id },
    });
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      if (explicitHint) {
        throw invalidContext("Principal cannot use the requested space");
      }
      return this.resolveFromAnyMembership(principal);
    }

    return this.buildContext(principal, space, membership);
  }

  private async resolveFromAnyMembership(principal: Principal): Promise<AuthorizationContext> {
    const membership = await this.memberships.findOne({
      where: { principalId: principal.id, status: MembershipStatus.ACTIVE },
      order: { createdAt: "ASC" },
    });
    if (!membership) {
      return {
        principal,
        account: null,
        brand: null,
        space: null,
        membership: null,
        roles: [],
        capabilities: [],
        entitlements: [],
        following: false,
      };
    }
    const space = await this.spaces.findOne({ where: { id: membership.spaceId } });
    if (!space) {
      return {
        principal,
        account: null,
        brand: null,
        space: null,
        membership: null,
        roles: [],
        capabilities: [],
        entitlements: [],
        following: false,
      };
    }
    if ((principal.metadata.lastSpaceId as string | undefined) !== space.id) {
      await this.identity.updateMetadata(principal.id, { lastSpaceId: space.id });
    }
    return this.buildContext(principal, space, membership);
  }

  private async buildContext(
    principal: Principal,
    space: SpaceEntity,
    membership: MembershipEntity,
  ): Promise<AuthorizationContext> {
    const [account, brand, roles, following] = await Promise.all([
      this.accounts.findOne({ where: { id: space.accountId } }),
      this.brands.findOne({ where: { id: space.brandId } }),
      this.membershipsService.rolesFor(principal.id, space.id),
      this.membershipsService.isFollowing(principal.id, space.id),
    ]);

    const ctx: AuthorizationContext = {
      principal,
      account,
      brand,
      space,
      membership,
      roles,
      capabilities: capabilitiesForRoles(roles, space.type),
      entitlements: [],
      following,
    };
    const entitlementRows = await this.entitlements.listForContext(ctx);
    ctx.entitlements = entitlementRows.map((row) => ({
      id: row.id,
      capability: row.capability,
      source: row.source,
    }));
    ctx.capabilities = mergeCapabilities(
      ctx.capabilities,
      entitlementRows.map((row) => row.capability),
    );
    return ctx;
  }

  async switchSpace(principal: Principal, spaceId: string): Promise<AuthorizationContext> {
    const ctx = await this.resolve(principal, spaceId);
    await this.identity.updateMetadata(principal.id, { lastSpaceId: spaceId });
    return ctx;
  }
}
