import { Body, Controller, Get, HttpCode, Post, Put, Req } from "@nestjs/common";
import { AccountsService } from "../accounts/accounts.service";
import { mapAuthorizationContext, mapPrincipal, mapSpace } from "../common/dto/mappers";
import { SwitchContextDto } from "../common/dto/request.dto";
import type { AuthedRequest } from "../common/request-context";
import { EntitlementsService } from "../entitlements/entitlements.service";
import { MembershipsService } from "../memberships/memberships.service";
import { SpacesService } from "../spaces/spaces.service";
import { ContextService } from "../spaces/context.service";
import { IdentityService } from "./identity.service";

@Controller()
export class MeController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly spaces: SpacesService,
    private readonly context: ContextService,
    private readonly entitlements: EntitlementsService,
    private readonly memberships: MembershipsService,
    private readonly identity: IdentityService,
  ) {}

  @Get("me")
  currentPrincipal(@Req() req: AuthedRequest) {
    return mapPrincipal(req.principal!);
  }

  @Get("me/context")
  async currentContext(@Req() req: AuthedRequest) {
    const [accounts, spaces] = await Promise.all([
      this.accounts.listAccessible(req.principal!),
      this.spaces.listAccessible(req.principal!),
    ]);
    const mapped = mapAuthorizationContext(req.authz!);
    return {
      ...mapped,
      accounts: accounts.map((account) => ({
        id: account.id,
        name: account.name,
        type: account.type,
        status: account.status,
        ownerPrincipalId: account.ownerPrincipalId,
        createdAt: account.createdAt.toISOString(),
        updatedAt: account.updatedAt.toISOString(),
      })),
      spaces: spaces.map((space) => ({
        id: space.id,
        accountId: space.accountId,
        brandId: space.brandId,
        name: space.name,
        slug: space.slug,
        type: space.type,
        status: space.status,
        createdAt: space.createdAt.toISOString(),
        updatedAt: space.updatedAt.toISOString(),
      })),
    };
  }

  @Put("me/context")
  async switchContext(@Req() req: AuthedRequest, @Body() body: SwitchContextDto) {
    const ctx = await this.context.switchSpace(req.principal!, body.spaceId);
    req.authz = ctx;
    return mapAuthorizationContext(ctx);
  }

  @Post("me/onboarding")
  @HttpCode(200)
  async completeOnboarding(@Req() req: AuthedRequest) {
    const principal = await this.identity.completeOnboarding(req.principal!.id);
    return mapPrincipal(principal);
  }

  @Get("me/following")
  async following(@Req() req: AuthedRequest) {
    const rows = await this.memberships.listFollowing(req.principal!.id);
    return { spaces: rows.map(mapSpace) };
  }

  @Get("me/capabilities")
  capabilities(@Req() req: AuthedRequest) {
    return { capabilities: req.authz?.capabilities ?? [] };
  }

  @Get("me/entitlements")
  async entitlementsForMe(@Req() req: AuthedRequest) {
    const rows = await this.entitlements.listForContext(req.authz!);
    return {
      entitlements: rows.map((row) => ({
        id: row.id,
        capability: row.capability,
        source: row.source,
        status: row.status,
        subjectType: row.subjectType,
        subjectId: row.subjectId,
      })),
    };
  }
}
