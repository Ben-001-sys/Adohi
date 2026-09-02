import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomBytes } from "node:crypto";
import { DataSource, In, QueryFailedError, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { ConfigurationService } from "../configuration/configuration.service";
import { CapabilityKey, InvitationStatus, MembershipStatus, PlatformRole, SpaceStatus, SpaceType } from "../common/enums";
import { conflict, forbidden, invalidState, notFound, unprocessable } from "../common/errors";
import { generateId } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { IdentityService } from "../identity/identity.service";
import { nextInvitationStatus } from "./invitation.rules";
import { activateMembership, removeMembership, suspendMembership } from "./membership.rules";
import {
  assertCanAssignRole,
  assertCanRemoveMembership,
  assertCanRemoveRole,
  assertCanTransferOwnership,
  orderedRoles,
} from "./role.rules";
import { InvitationEntity } from "./persistence/invitation.entity";
import { MembershipEntity } from "./persistence/membership.entity";
import { RoleBindingEntity } from "./persistence/role-binding.entity";
import { SpaceFollowEntity } from "./persistence/space-follow.entity";
import { SpaceEntity } from "../spaces/persistence/space.entity";

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(MembershipEntity) private readonly memberships: Repository<MembershipEntity>,
    @InjectRepository(InvitationEntity) private readonly invitations: Repository<InvitationEntity>,
    @InjectRepository(RoleBindingEntity) private readonly roles: Repository<RoleBindingEntity>,
    @InjectRepository(SpaceFollowEntity) private readonly follows: Repository<SpaceFollowEntity>,
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    private readonly identity: IdentityService,
    private readonly configuration: ConfigurationService,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async findActive(principalId: string, spaceId: string): Promise<MembershipEntity | null> {
    return this.memberships.findOne({
      where: { principalId, spaceId, status: MembershipStatus.ACTIVE },
    });
  }

  async findForPrincipalSpace(principalId: string, spaceId: string): Promise<MembershipEntity | null> {
    return this.memberships.findOne({ where: { principalId, spaceId } });
  }

  async listForPrincipal(principalId: string): Promise<MembershipEntity[]> {
    return this.memberships.find({ where: { principalId }, order: { updatedAt: "DESC" } });
  }

  async listFollowingIds(principalId: string): Promise<string[]> {
    const rows = await this.follows.find({ where: { principalId } });
    return rows.map((row) => row.spaceId);
  }

  async findPendingInvitationByPrincipal(principalId: string, spaceId: string): Promise<InvitationEntity | null> {
    return this.invitations.findOne({
      where: { spaceId, inviteePrincipalId: principalId, status: InvitationStatus.PENDING },
    });
  }

  async listPendingInvitationsForPrincipal(principalId: string): Promise<InvitationEntity[]> {
    return this.invitations.find({
      where: { inviteePrincipalId: principalId, status: InvitationStatus.PENDING },
      order: { createdAt: "DESC" },
    });
  }

  async listMembers(spaceId: string): Promise<MembershipEntity[]> {
    return this.memberships.find({ where: { spaceId }, order: { createdAt: "ASC" } });
  }

  async listMemberPeople(spaceId: string) {
    const members = await this.listMembers(spaceId);
    const people = await this.identity.publicPeople(members.map((row) => row.principalId));
    const roleRows = await this.roles.find({ where: { spaceId } });
    const rolesByPrincipal = new Map<string, PlatformRole[]>();
    for (const row of roleRows) {
      const current = rolesByPrincipal.get(row.principalId) ?? [];
      current.push(row.role);
      rolesByPrincipal.set(row.principalId, current);
    }
    return members.map((row) => {
      const roles = orderedRoles(rolesByPrincipal.get(row.principalId) ?? []);
      return {
        id: row.id,
        principalId: row.principalId,
        spaceId: row.spaceId,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        username: people.get(row.principalId)?.username ?? row.principalId.slice(0, 8),
        displayName: people.get(row.principalId)?.displayName ?? row.principalId.slice(0, 8),
        roles,
        role: roles[0] ?? null,
      };
    });
  }

  async listFollowerPeople(spaceId: string) {
    const rows = await this.follows.find({ where: { spaceId }, order: { createdAt: "DESC" } });
    const people = await this.identity.publicPeople(rows.map((row) => row.principalId));
    return rows.map((row) => ({
      id: row.id,
      principalId: row.principalId,
      spaceId: row.spaceId,
      createdAt: row.createdAt.toISOString(),
      username: people.get(row.principalId)?.username ?? row.principalId.slice(0, 8),
      displayName: people.get(row.principalId)?.displayName ?? row.principalId.slice(0, 8),
    }));
  }

  async listRoleBindings(spaceId: string): Promise<RoleBindingEntity[]> {
    return this.roles.find({ where: { spaceId } });
  }

  async rolesFor(principalId: string, spaceId: string): Promise<PlatformRole[]> {
    const rows = await this.roles.find({ where: { principalId, spaceId } });
    return rows.map((row) => row.role);
  }

  async invite(
    actor: Principal,
    ctx: AuthorizationContext,
    spaceId: string,
    input: { inviteePrincipalId?: string; inviteeEmail?: string; role?: PlatformRole; expiresInHours?: number },
    correlationId: string,
  ): Promise<InvitationEntity> {
    if (ctx.space?.id !== spaceId) {
      throw forbidden();
    }
    const actorRoles = ctx.roles.length ? ctx.roles : await this.rolesFor(actor.id, spaceId);
    const intended = input.role ?? PlatformRole.MEMBER;
    assertCanAssignRole(actorRoles, intended);
    const email = input.inviteeEmail?.trim().toLowerCase();
    const invitee = input.inviteePrincipalId
      ? await this.identity.requireById(input.inviteePrincipalId)
      : email
        ? await this.identity.ensureFromEmail(email, correlationId)
        : null;
    if (!invitee) {
      throw unprocessable("Invite someone by email or principal id");
    }
    const existingMember = await this.findActive(invitee.id, spaceId);
    if (existingMember) {
      throw conflict("This person is already a member of this Space");
    }
    const expiresAt = new Date(Date.now() + (input.expiresInHours ?? 72) * 60 * 60 * 1000);
    return this.dataSource.transaction(async (manager) => {
      const invitation = await manager.save(
        manager.create(InvitationEntity, {
          id: generateId(),
          spaceId,
          invitedByPrincipalId: actor.id,
          inviteePrincipalId: invitee.id,
          inviteeEmail: email ?? input.inviteeEmail ?? null,
          token: randomBytes(32).toString("hex"),
          intendedRole: intended,
          expiresAt,
          status: InvitationStatus.PENDING,
        }),
      );
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "invitation.created",
        targetType: "Invitation",
        targetId: invitation.id,
        context: { spaceId, accountId: ctx.account?.id, brandId: ctx.brand?.id },
        correlationId,
        metadata: { inviteePrincipalId: invitee.id, role: invitation.intendedRole },
      });
      return invitation;
    }).catch((error) => {
      if (error instanceof QueryFailedError) {
        throw conflict("An invitation is already pending for this person");
      }
      throw error;
    });
  }

  async accept(actor: Principal, invitationId: string, correlationId: string): Promise<MembershipEntity> {
    return this.dataSource.transaction(async (manager) => {
      const invitation = await manager.findOne(InvitationEntity, { where: { id: invitationId } });
      if (!invitation) {
        throw notFound("Invitation");
      }
      if (!this.actorMatchesInvitation(invitation, actor)) {
        throw forbidden();
      }
      const now = new Date();
      if (invitation.status === InvitationStatus.PENDING && invitation.expiresAt.getTime() <= now.getTime()) {
        invitation.status = InvitationStatus.EXPIRED;
        await manager.save(invitation);
        throw invalidState("Invitation has expired");
      }
      let membership = await manager.findOne(MembershipEntity, {
        where: { principalId: actor.id, spaceId: invitation.spaceId },
      });
      if (membership?.status === MembershipStatus.ACTIVE) {
        if (invitation.status === InvitationStatus.PENDING) {
          invitation.status = InvitationStatus.ACCEPTED;
          await manager.save(invitation);
          await this.audit.record(manager, {
            actorPrincipalId: actor.id,
            action: "invitation.accepted",
            targetType: "Invitation",
            targetId: invitation.id,
            context: { spaceId: invitation.spaceId },
            correlationId,
          });
        }
        return membership;
      }
      invitation.status = nextInvitationStatus(invitation.status, "accept", now, invitation.expiresAt);
      await manager.save(invitation);

      if (membership) {
        membership.status = activateMembership(membership.status);
        membership = await manager.save(membership);
      } else {
        membership = await manager.save(
          manager.create(MembershipEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId: invitation.spaceId,
            status: MembershipStatus.ACTIVE,
          }),
        );
      }

      const existingRole = await manager.findOne(RoleBindingEntity, {
        where: {
          principalId: actor.id,
          spaceId: invitation.spaceId,
          role: invitation.intendedRole,
        },
      });
      if (!existingRole) {
        await manager.save(
          manager.create(RoleBindingEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId: invitation.spaceId,
            role: invitation.intendedRole,
            scope: null,
          }),
        );
      }

      const context = { spaceId: invitation.spaceId };
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "invitation.accepted",
        targetType: "Invitation",
        targetId: invitation.id,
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
        metadata: { role: invitation.intendedRole },
      });
      return membership;
    });
  }

  async decline(actor: Principal, invitationId: string, correlationId: string): Promise<InvitationEntity> {
    return this.changeInvitation(actor, invitationId, "decline", correlationId);
  }

  async cancel(
    actor: Principal,
    ctx: AuthorizationContext,
    invitationId: string,
    correlationId: string,
  ): Promise<InvitationEntity> {
    const invitation = await this.invitations.findOne({ where: { id: invitationId } });
    if (!invitation) {
      throw notFound("Invitation");
    }
    if (ctx.space?.id !== invitation.spaceId) {
      throw forbidden();
    }
    return this.changeInvitation(actor, invitationId, "cancel", correlationId);
  }

  async suspend(
    actor: Principal,
    ctx: AuthorizationContext,
    membershipId: string,
    correlationId: string,
  ): Promise<MembershipEntity> {
    return this.mutateMembership(actor, ctx, membershipId, "suspend", correlationId);
  }

  async remove(
    actor: Principal,
    ctx: AuthorizationContext,
    membershipId: string,
    correlationId: string,
  ): Promise<MembershipEntity> {
    return this.mutateMembership(actor, ctx, membershipId, "remove", correlationId);
  }

  async assignRole(
    actor: Principal,
    ctx: AuthorizationContext,
    spaceId: string,
    input: { principalId: string; role: PlatformRole; scope?: string },
    correlationId: string,
  ): Promise<RoleBindingEntity> {
    if (ctx.space?.id !== spaceId) {
      throw forbidden();
    }
    if (!ctx.capabilities.includes(CapabilityKey.SPACE_MEMBERS_MANAGE)) {
      throw forbidden();
    }
    const actorRoles = ctx.roles.length ? ctx.roles : await this.rolesFor(actor.id, spaceId);
    assertCanAssignRole(actorRoles, input.role);
    const membership = await this.findActive(input.principalId, spaceId);
    if (!membership) {
      throw invalidState("Principal is not an active member of this space");
    }
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(RoleBindingEntity, {
        where: { principalId: input.principalId, spaceId, role: input.role },
      });
      if (existing) {
        return existing;
      }
      const binding = await manager.save(
        manager.create(RoleBindingEntity, {
          id: generateId(),
          principalId: input.principalId,
          spaceId,
          role: input.role,
          scope: input.scope ?? null,
        }),
      );
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "role.assigned",
        targetType: "RoleBinding",
        targetId: binding.id,
        context: { spaceId, accountId: ctx.account?.id },
        correlationId,
        metadata: { role: input.role, principalId: input.principalId },
      });
      return binding;
    });
  }

  async removeRole(
    actor: Principal,
    ctx: AuthorizationContext,
    roleBindingId: string,
    correlationId: string,
  ): Promise<void> {
    const binding = await this.roles.findOne({ where: { id: roleBindingId } });
    if (!binding) {
      throw notFound("RoleBinding");
    }
    if (ctx.space?.id !== binding.spaceId) {
      throw forbidden();
    }
    if (!ctx.capabilities.includes(CapabilityKey.SPACE_MEMBERS_MANAGE)) {
      throw forbidden();
    }
    const actorRoles = ctx.roles.length ? ctx.roles : await this.rolesFor(actor.id, binding.spaceId);
    assertCanRemoveRole(actorRoles, binding.role);
    if (binding.role === PlatformRole.OWNER) {
      await this.assertNotLastOwner(binding.spaceId, binding.principalId);
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.remove(binding);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "role.removed",
        targetType: "RoleBinding",
        targetId: roleBindingId,
        context: { spaceId: binding.spaceId, accountId: ctx.account?.id },
        correlationId,
        metadata: { role: binding.role, principalId: binding.principalId },
      });
    });
  }

  private async changeInvitation(
    actor: Principal,
    invitationId: string,
    action: "decline" | "cancel",
    correlationId: string,
  ): Promise<InvitationEntity> {
    return this.dataSource.transaction(async (manager) => {
      const invitation = await manager.findOne(InvitationEntity, { where: { id: invitationId } });
      if (!invitation) {
        throw notFound("Invitation");
      }
      if (action === "decline" && !this.actorMatchesInvitation(invitation, actor)) {
        throw forbidden();
      }
      invitation.status = nextInvitationStatus(
        invitation.status,
        action,
        new Date(),
        invitation.expiresAt,
      );
      const saved = await manager.save(invitation);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: action === "decline" ? "invitation.declined" : "invitation.cancelled",
        targetType: "Invitation",
        targetId: saved.id,
        context: { spaceId: saved.spaceId },
        correlationId,
      });
      return saved;
    });
  }

  private async mutateMembership(
    actor: Principal,
    ctx: AuthorizationContext,
    membershipId: string,
    action: "suspend" | "remove",
    correlationId: string,
  ): Promise<MembershipEntity> {
    const membership = await this.memberships.findOne({ where: { id: membershipId } });
    if (!membership) {
      throw notFound("Membership");
    }
    if (ctx.space?.id !== membership.spaceId) {
      throw forbidden();
    }
    const isSelfLeave = action === "remove" && membership.principalId === actor.id;
    if (!isSelfLeave && !ctx.capabilities.includes(CapabilityKey.SPACE_MEMBERS_MANAGE)) {
      throw forbidden();
    }
    const actorRoles = ctx.roles.length ? ctx.roles : await this.rolesFor(actor.id, membership.spaceId);
    const targetRoles = await this.rolesFor(membership.principalId, membership.spaceId);
    assertCanRemoveMembership(actorRoles, targetRoles, isSelfLeave);
    await this.assertNotLastOwner(membership.spaceId, membership.principalId);
    membership.status =
      action === "suspend"
        ? suspendMembership(membership.status)
        : removeMembership(membership.status);
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(membership);
      if (action === "remove") {
        await manager.delete(RoleBindingEntity, {
          principalId: membership.principalId,
          spaceId: membership.spaceId,
        });
      }
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: action === "suspend" ? "membership.suspended" : "membership.removed",
        targetType: "Membership",
        targetId: saved.id,
        context: { spaceId: saved.spaceId, accountId: ctx.account?.id },
        correlationId,
        metadata: { principalId: saved.principalId },
      });
      return saved;
    });
  }

  async transferOwnership(
    actor: Principal,
    ctx: AuthorizationContext,
    spaceId: string,
    targetPrincipalId: string,
    correlationId: string,
  ): Promise<{ ok: true; ownerPrincipalId: string }> {
    if (ctx.space?.id !== spaceId) {
      throw forbidden();
    }
    const actorRoles = ctx.roles.length ? ctx.roles : await this.rolesFor(actor.id, spaceId);
    assertCanTransferOwnership(actorRoles);
    if (targetPrincipalId === actor.id) {
      return { ok: true, ownerPrincipalId: actor.id };
    }
    const target = await this.findActive(targetPrincipalId, spaceId);
    if (!target) {
      throw invalidState("The new owner must be an active member of this Space");
    }
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(RoleBindingEntity, {
        where: { principalId: targetPrincipalId, spaceId, role: PlatformRole.OWNER },
      });
      if (!existing) {
        await manager.save(
          manager.create(RoleBindingEntity, {
            id: generateId(),
            principalId: targetPrincipalId,
            spaceId,
            role: PlatformRole.OWNER,
            scope: null,
          }),
        );
      }
      await manager.delete(RoleBindingEntity, {
        principalId: actor.id,
        spaceId,
        role: PlatformRole.OWNER,
      });
      const admin = await manager.findOne(RoleBindingEntity, {
        where: { principalId: actor.id, spaceId, role: PlatformRole.ADMIN },
      });
      if (!admin) {
        await manager.save(
          manager.create(RoleBindingEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId,
            role: PlatformRole.ADMIN,
            scope: null,
          }),
        );
      }
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "ownership.transferred",
        targetType: "Space",
        targetId: spaceId,
        context: { spaceId, accountId: ctx.account?.id },
        correlationId,
        metadata: { previousOwnerPrincipalId: actor.id, ownerPrincipalId: targetPrincipalId },
      });
      return { ok: true as const, ownerPrincipalId: targetPrincipalId };
    });
  }

  async listInvitations(spaceId: string): Promise<InvitationEntity[]> {
    return this.invitations.find({ where: { spaceId }, order: { createdAt: "DESC" } });
  }

  async getInvitation(id: string): Promise<InvitationEntity> {
    const invitation = await this.invitations.findOne({ where: { id } });
    if (!invitation) {
      throw notFound("Invitation");
    }
    return invitation;
  }

  async previewInvitation(
    id: string,
    actor?: Principal,
  ): Promise<{ invitation: InvitationEntity; alreadyMember: boolean }> {
    const invitation = await this.getInvitation(id);
    const now = new Date();
    if (invitation.status === InvitationStatus.PENDING && invitation.expiresAt.getTime() <= now.getTime()) {
      invitation.status = InvitationStatus.EXPIRED;
      await this.invitations.save(invitation);
      await this.dataSource.transaction(async (manager) => {
        await this.audit.record(manager, {
          actorPrincipalId: actor?.id ?? null,
          action: "invitation.expired",
          targetType: "Invitation",
          targetId: invitation.id,
          context: { spaceId: invitation.spaceId },
          correlationId: invitation.id,
        });
      });
    }
    const alreadyMember = actor ? Boolean(await this.findActive(actor.id, invitation.spaceId)) : false;
    return { invitation, alreadyMember };
  }

  async findPendingInvitation(actor: Principal, spaceId: string): Promise<InvitationEntity | null> {
    const email = typeof actor.metadata.email === "string" ? actor.metadata.email.trim().toLowerCase() : "";
    const rows = await this.invitations.find({
      where: email
        ? [
            { spaceId, inviteePrincipalId: actor.id, status: InvitationStatus.PENDING },
            { spaceId, inviteeEmail: email, status: InvitationStatus.PENDING },
          ]
        : { spaceId, inviteePrincipalId: actor.id, status: InvitationStatus.PENDING },
    });
    return rows[0] ?? null;
  }

  async leave(actor: Principal, ctx: AuthorizationContext, spaceId: string, correlationId: string) {
    const membership = await this.findActive(actor.id, spaceId);
    if (!membership) {
      throw notFound("Membership");
    }
    return this.remove(actor, ctx, membership.id, correlationId);
  }

  async follow(actor: Principal, spaceId: string, correlationId: string): Promise<SpaceFollowEntity> {
    const space = await this.requireFollowableSpace(spaceId);
    const visibility = await this.configuration.spaceVisibility(space.id);
    if (visibility === "private") {
      throw notFound("Space");
    }
    const existing = await this.follows.findOne({ where: { principalId: actor.id, spaceId: space.id } });
    if (existing) {
      return existing;
    }
    try {
      return await this.dataSource.transaction(async (manager) => {
        const follow = await manager.save(
          manager.create(SpaceFollowEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId: space.id,
          }),
        );
        await this.audit.record(manager, {
          actorPrincipalId: actor.id,
          action: "space.followed",
          targetType: "SpaceFollow",
          targetId: follow.id,
          context: { spaceId: space.id },
          correlationId,
        });
        return follow;
      });
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const raced = await this.follows.findOne({ where: { principalId: actor.id, spaceId: space.id } });
        if (raced) {
          return raced;
        }
      }
      throw error;
    }
  }

  async join(actor: Principal, spaceId: string, correlationId: string): Promise<MembershipEntity> {
    const space = await this.requireFollowableSpace(spaceId);
    const visibility = await this.configuration.spaceVisibility(space.id);
    const joinPolicy = await this.configuration.spaceJoinPolicy(space.id);
    if (visibility === "private" || (joinPolicy !== "anyone" && joinPolicy !== "approval_required")) {
      throw invalidState("This Space is invite only");
    }
    const existing = await this.findForPrincipalSpace(actor.id, space.id);
    if (existing?.status === MembershipStatus.ACTIVE) {
      throw conflict("This person is already a member of this Space");
    }
    if (joinPolicy === "approval_required") {
      if (existing?.status === MembershipStatus.PENDING) {
        return existing;
      }
      return this.createPendingMembership(actor, space.id, correlationId);
    }
    return this.activateMembershipWithRole(actor, space.id, PlatformRole.MEMBER, correlationId, "space.joined");
  }

  async approve(
    actor: Principal,
    ctx: AuthorizationContext,
    membershipId: string,
    correlationId: string,
  ): Promise<MembershipEntity> {
    const membership = await this.memberships.findOne({ where: { id: membershipId } });
    if (!membership) {
      throw notFound("Membership");
    }
    if (ctx.space?.id !== membership.spaceId) {
      throw forbidden();
    }
    if (!ctx.capabilities.includes(CapabilityKey.SPACE_MEMBERS_MANAGE)) {
      throw forbidden();
    }
    if (membership.status !== MembershipStatus.PENDING) {
      throw invalidState("Only a pending join request can be approved");
    }
    const principal = await this.identity.requireById(membership.principalId);
    return this.activateMembershipWithRole(principal, membership.spaceId, PlatformRole.MEMBER, correlationId, "space.joined");
  }

  async unfollow(actor: Principal, spaceId: string, correlationId: string): Promise<{ ok: true }> {
    const follow = await this.follows.findOne({ where: { principalId: actor.id, spaceId } });
    if (!follow) {
      return { ok: true };
    }
    const followId = follow.id;
    await this.dataSource.transaction(async (manager) => {
      await manager.remove(follow);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "space.unfollowed",
        targetType: "SpaceFollow",
        targetId: followId,
        context: { spaceId },
        correlationId,
      });
    });
    return { ok: true };
  }

  async isFollowing(principalId: string, spaceId: string): Promise<boolean> {
    const row = await this.follows.findOne({ where: { principalId, spaceId } });
    return Boolean(row);
  }

  async listFollowing(principalId: string): Promise<SpaceEntity[]> {
    const rows = await this.follows.find({ where: { principalId } });
    if (rows.length === 0) {
      return [];
    }
    return this.spaces.find({ where: { id: In(rows.map((row) => row.spaceId)) } });
  }

  async memberCount(spaceId: string): Promise<number> {
    return this.memberships.count({ where: { spaceId, status: MembershipStatus.ACTIVE } });
  }

  async followerCount(spaceId: string): Promise<number> {
    return this.follows.count({ where: { spaceId } });
  }

  async listMine(actor: Principal): Promise<InvitationEntity[]> {
    const email = typeof actor.metadata.email === "string" ? actor.metadata.email.trim().toLowerCase() : "";
    const rows = await this.invitations.find({
      where: email
        ? [{ inviteePrincipalId: actor.id }, { inviteeEmail: email }]
        : { inviteePrincipalId: actor.id },
      order: { createdAt: "DESC" },
    });
    const seen = new Set<string>();
    return rows.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
  }

  async resend(
    actor: Principal,
    ctx: AuthorizationContext,
    invitationId: string,
    correlationId: string,
  ): Promise<InvitationEntity> {
    const invitation = await this.getInvitation(invitationId);
    if (ctx.space?.id !== invitation.spaceId) {
      throw forbidden();
    }
    if (invitation.status !== InvitationStatus.PENDING) {
      throw invalidState("Only pending invitations can be resent");
    }
    invitation.expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(invitation);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "invitation.resent",
        targetType: "Invitation",
        targetId: saved.id,
        context: { spaceId: saved.spaceId },
        correlationId,
      });
      return saved;
    });
  }

  private actorMatchesInvitation(invitation: InvitationEntity, actor: Principal): boolean {
    if (invitation.inviteePrincipalId === actor.id) {
      return true;
    }
    const email = typeof actor.metadata.email === "string" ? actor.metadata.email.trim().toLowerCase() : "";
    return Boolean(invitation.inviteeEmail && email && invitation.inviteeEmail.toLowerCase() === email);
  }

  private async assertNotLastOwner(spaceId: string, principalId: string): Promise<void> {
    const owners = await this.roles.find({
      where: { spaceId, role: PlatformRole.OWNER },
    });
    if (owners.length === 1 && owners[0].principalId === principalId) {
      throw invalidState("Cannot modify the last owner of a space");
    }
  }

  private async requireFollowableSpace(spaceId: string): Promise<SpaceEntity> {
    const space = await this.spaces.findOne({ where: { id: spaceId } });
    if (!space) {
      throw notFound("Space");
    }
    if (space.type === SpaceType.PERSONAL) {
      throw invalidState("Personal Spaces cannot be followed or joined this way");
    }
    if (space.status !== SpaceStatus.ACTIVE) {
      throw invalidState("This Space is not available");
    }
    return space;
  }

  private async createPendingMembership(
    actor: Principal,
    spaceId: string,
    correlationId: string,
  ): Promise<MembershipEntity> {
    return this.dataSource.transaction(async (manager) => {
      let membership = await manager.findOne(MembershipEntity, { where: { principalId: actor.id, spaceId } });
      if (membership) {
        membership.status = MembershipStatus.PENDING;
        membership = await manager.save(membership);
      } else {
        membership = await manager.save(
          manager.create(MembershipEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId,
            status: MembershipStatus.PENDING,
          }),
        );
      }
      await manager.delete(RoleBindingEntity, { principalId: actor.id, spaceId });
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "space.join_requested",
        targetType: "Membership",
        targetId: membership.id,
        context: { spaceId },
        correlationId,
      });
      return membership;
    });
  }

  private async activateMembershipWithRole(
    actor: Principal,
    spaceId: string,
    role: PlatformRole,
    correlationId: string,
    action: string,
  ): Promise<MembershipEntity> {
    return this.dataSource.transaction(async (manager) => {
      let membership = await manager.findOne(MembershipEntity, { where: { principalId: actor.id, spaceId } });
      if (membership) {
        membership.status = activateMembership(membership.status);
        membership = await manager.save(membership);
      } else {
        membership = await manager.save(
          manager.create(MembershipEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId,
            status: MembershipStatus.ACTIVE,
          }),
        );
      }
      const existingRole = await manager.findOne(RoleBindingEntity, {
        where: { principalId: actor.id, spaceId, role },
      });
      if (!existingRole) {
        await manager.save(
          manager.create(RoleBindingEntity, {
            id: generateId(),
            principalId: actor.id,
            spaceId,
            role,
            scope: null,
          }),
        );
      }
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action,
        targetType: "Membership",
        targetId: membership.id,
        context: { spaceId },
        correlationId,
        metadata: { role },
      });
      return membership;
    });
  }
}
