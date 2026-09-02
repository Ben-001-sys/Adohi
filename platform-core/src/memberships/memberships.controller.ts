import { Body, Controller, Delete, Get, Param, Post, Req } from "@nestjs/common";
import { CapabilityKey } from "../common/enums";
import { mapInvitation, mapMembership, mapPublicSpace, mapRoleBinding, mapSpace } from "../common/dto/mappers";
import { AssignRoleDto, CreateInvitationDto, TransferOwnershipDto } from "../common/dto/request.dto";
import { forbidden } from "../common/errors";
import { Public } from "../identity/public.decorator";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { ContextService } from "../spaces/context.service";
import { SpacesService } from "../spaces/spaces.service";
import { MembershipsService } from "./memberships.service";

@Controller()
export class MembershipsController {
  constructor(
    private readonly memberships: MembershipsService,
    private readonly context: ContextService,
    private readonly spaces: SpacesService,
  ) {}

  @Get("spaces/:id/members")
  async listMembers(@Req() req: AuthedRequest, @Param("id") id: string) {
    const ctx = await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_VIEW);
    return { members: await this.memberships.listMemberPeople(ctx.space!.id) };
  }

  @Post("spaces/:id/invitations")
  async invite(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: CreateInvitationDto,
  ) {
    const ctx = await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_MANAGE);
    return mapInvitation(
      await this.memberships.invite(req.principal!, ctx, id, body, correlationIdOf(req)),
    );
  }

  @Get("spaces/:id/invitations")
  async listInvitations(@Req() req: AuthedRequest, @Param("id") id: string) {
    await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_VIEW);
    return { invitations: (await this.memberships.listInvitations(id)).map((row) => mapInvitation(row)) };
  }

  @Get("invitations")
  async mine(@Req() req: AuthedRequest) {
    const rows = await this.memberships.listMine(req.principal!);
    return {
      invitations: await Promise.all(
        rows.map(async (invitation) => ({
          ...mapInvitation(invitation),
          space: mapSpace(await this.spaces.get(invitation.spaceId)),
        })),
      ),
    };
  }

  @Public()
  @Get("invitations/:id")
  async getInvitation(@Req() req: AuthedRequest, @Param("id") id: string) {
    const { invitation, alreadyMember } = await this.memberships.previewInvitation(id, req.principal);
    const space = await this.spaces.get(invitation.spaceId);
    return {
      ...mapInvitation(invitation, { includeEmail: false }),
      alreadyMember,
      space: mapPublicSpace(space),
    };
  }

  @Post("invitations/:id/accept")
  async accept(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapMembership(await this.memberships.accept(req.principal!, id, correlationIdOf(req)));
  }

  @Post("invitations/:id/decline")
  async decline(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapInvitation(await this.memberships.decline(req.principal!, id, correlationIdOf(req)));
  }

  @Post("invitations/:id/resend")
  async resend(@Req() req: AuthedRequest, @Param("id") id: string) {
    const invitation = await this.memberships.getInvitation(id);
    const ctx = await this.requireSpaceCapability(req, invitation.spaceId, CapabilityKey.SPACE_MEMBERS_MANAGE);
    return mapInvitation(await this.memberships.resend(req.principal!, ctx, id, correlationIdOf(req)));
  }

  @Post("invitations/:id/cancel")
  async cancel(@Req() req: AuthedRequest, @Param("id") id: string) {
    const invitation = await this.memberships.getInvitation(id);
    const ctx = await this.requireSpaceCapability(req, invitation.spaceId, CapabilityKey.SPACE_MEMBERS_MANAGE);
    return mapInvitation(await this.memberships.cancel(req.principal!, ctx, id, correlationIdOf(req)));
  }

  @Post("memberships/:id/suspend")
  async suspend(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapMembership(
      await this.memberships.suspend(req.principal!, req.authz!, id, correlationIdOf(req)),
    );
  }

  @Post("memberships/:id/approve")
  async approve(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapMembership(
      await this.memberships.approve(req.principal!, req.authz!, id, correlationIdOf(req)),
    );
  }

  @Post("memberships/:id/remove")
  async remove(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapMembership(
      await this.memberships.remove(req.principal!, req.authz!, id, correlationIdOf(req)),
    );
  }

  @Get("spaces/:id/role-bindings")
  async listRoles(@Req() req: AuthedRequest, @Param("id") id: string) {
    const ctx = await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_VIEW);
    return { roleBindings: (await this.memberships.listRoleBindings(ctx.space!.id)).map(mapRoleBinding) };
  }

  @Post("spaces/:id/role-bindings")
  async assignRole(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: AssignRoleDto,
  ) {
    const ctx = await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_MANAGE);
    return mapRoleBinding(
      await this.memberships.assignRole(req.principal!, ctx, id, body, correlationIdOf(req)),
    );
  }

  @Post("spaces/:id/ownership")
  async transferOwnership(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: TransferOwnershipDto,
  ) {
    const ctx = await this.requireSpaceCapability(req, id, CapabilityKey.SPACE_MEMBERS_MANAGE);
    return this.memberships.transferOwnership(
      req.principal!,
      ctx,
      id,
      body.principalId,
      correlationIdOf(req),
    );
  }

  @Post("spaces/:id/follow")
  async follow(@Req() req: AuthedRequest, @Param("id") id: string) {
    const follow = await this.memberships.follow(req.principal!, id, correlationIdOf(req));
    return { id: follow.id, principalId: follow.principalId, spaceId: follow.spaceId, following: true };
  }

  @Post("spaces/:id/join")
  async join(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapMembership(await this.memberships.join(req.principal!, id, correlationIdOf(req)));
  }

  @Post("spaces/:id/unfollow")
  async unfollow(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.memberships.unfollow(req.principal!, id, correlationIdOf(req));
  }

  @Post("spaces/:id/leave")
  async leave(@Req() req: AuthedRequest, @Param("id") id: string) {
    const ctx = await this.context.resolve(req.principal!, id);
    return mapMembership(await this.memberships.leave(req.principal!, ctx, id, correlationIdOf(req)));
  }

  @Delete("role-bindings/:id")
  async removeRole(@Req() req: AuthedRequest, @Param("id") id: string) {
    await this.memberships.removeRole(req.principal!, req.authz!, id, correlationIdOf(req));
    return { ok: true };
  }

  private async requireSpaceCapability(req: AuthedRequest, spaceId: string, capability: string) {
    const ctx = await this.context.resolve(req.principal!, spaceId);
    if (!ctx.capabilities.includes(capability)) {
      throw forbidden();
    }
    return ctx;
  }
}
