import type { AccountEntity } from "../../accounts/persistence/account.entity";
import type { AuditEventEntity } from "../../audit/persistence/audit-event.entity";
import type { AuthorizationContext } from "../../authorization/authorization-context";
import type { BrandEntity } from "../../brands/persistence/brand.entity";
import type { ConfigurationEntity } from "../../configuration/persistence/configuration.entity";
import type { EntitlementEntity } from "../../entitlements/persistence/entitlement.entity";
import type { Principal } from "../../identity/domain/principal";
import { frontendPublicBaseUrl } from "../../identity/frontend-return";
import { deriveAccessRelationship, orderedRoles, primaryRole } from "../../memberships/role.rules";
import type { InvitationEntity } from "../../memberships/persistence/invitation.entity";
import type { MembershipEntity } from "../../memberships/persistence/membership.entity";
import type { RoleBindingEntity } from "../../memberships/persistence/role-binding.entity";
import type { RelationshipFact } from "../../relationships/relationship.types";
import type { SpaceEntity } from "../../spaces/persistence/space.entity";

export function mapPrincipal(principal: Principal) {
  return {
    id: principal.id,
    status: principal.status,
    createdAt: principal.createdAt.toISOString(),
    updatedAt: principal.updatedAt.toISOString(),
    metadata: principal.metadata,
  };
}

export function mapAccount(account: AccountEntity) {
  return {
    id: account.id,
    name: account.name,
    type: account.type,
    status: account.status,
    ownerPrincipalId: account.ownerPrincipalId,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };
}

export function mapBrand(brand: BrandEntity) {
  return {
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    status: brand.status,
    createdAt: brand.createdAt.toISOString(),
    updatedAt: brand.updatedAt.toISOString(),
  };
}

export function mapSpace(space: SpaceEntity) {
  return {
    id: space.id,
    accountId: space.accountId,
    brandId: space.brandId,
    name: space.name,
    slug: space.slug,
    type: space.type,
    status: space.status,
    createdAt: space.createdAt.toISOString(),
    updatedAt: space.updatedAt.toISOString(),
  };
}

export function mapPublicSpace(space: SpaceEntity) {
  return {
    id: space.id,
    name: space.name,
    slug: space.slug,
    type: space.type,
    status: space.status,
  };
}

export function mapMembership(membership: MembershipEntity) {
  return {
    id: membership.id,
    principalId: membership.principalId,
    spaceId: membership.spaceId,
    status: membership.status,
    createdAt: membership.createdAt.toISOString(),
    updatedAt: membership.updatedAt.toISOString(),
  };
}

export function mapInvitation(invitation: InvitationEntity, options?: { includeEmail?: boolean }) {
  const frontend = frontendPublicBaseUrl();
  return {
    id: invitation.id,
    spaceId: invitation.spaceId,
    invitedByPrincipalId: invitation.invitedByPrincipalId,
    inviteePrincipalId: invitation.inviteePrincipalId,
    inviteeEmail: options?.includeEmail === false ? null : invitation.inviteeEmail,
    intendedRole: invitation.intendedRole,
    expiresAt: invitation.expiresAt.toISOString(),
    status: invitation.status,
    acceptUrl: `${frontend}/invitations/${invitation.id}`,
    createdAt: invitation.createdAt.toISOString(),
    updatedAt: invitation.updatedAt.toISOString(),
  };
}

export function mapRoleBinding(binding: RoleBindingEntity) {
  return {
    id: binding.id,
    principalId: binding.principalId,
    spaceId: binding.spaceId,
    role: binding.role,
    scope: binding.scope,
    createdAt: binding.createdAt.toISOString(),
    updatedAt: binding.updatedAt.toISOString(),
  };
}

export function mapEntitlement(row: EntitlementEntity) {
  return {
    id: row.id,
    subjectType: row.subjectType,
    subjectId: row.subjectId,
    capability: row.capability,
    scopeType: row.scopeType,
    scopeId: row.scopeId,
    source: row.source,
    status: row.status,
    startsAt: row.startsAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
}

export function mapConfiguration(row: ConfigurationEntity) {
  return {
    id: row.id,
    key: row.key,
    value: row.value,
    scopeType: row.scopeType,
    scopeId: row.scopeId,
    version: row.version,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapAudit(row: AuditEventEntity) {
  return {
    id: row.id,
    actorPrincipalId: row.actorPrincipalId,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    context: row.context,
    reason: row.reason,
    correlationId: row.correlationId,
    occurredAt: row.occurredAt.toISOString(),
    metadata: row.metadata,
  };
}

export function mapRelationship(fact: RelationshipFact) {
  return {
    type: fact.type,
    state: fact.state,
    targetType: fact.targetType,
    targetId: fact.targetId,
    targetKind: fact.targetKind ?? null,
    role: fact.role ?? null,
    source: fact.source ?? null,
  };
}

export function mapRelationshipCollection(
  row: RelationshipFact & { collection: { id: string; name: string; spaceId: string; visibility: string } },
) {
  return {
    ...mapRelationship(row),
    collection: row.collection,
  };
}

export function mapAuthorizationContext(ctx: AuthorizationContext) {
  const roles = orderedRoles(ctx.roles);
  return {
    principal: mapPrincipal(ctx.principal),
    accounts: ctx.account ? [mapAccount(ctx.account)] : [],
    spaces: ctx.space ? [mapSpace(ctx.space)] : [],
    activeContext: ctx.space
      ? {
          account: ctx.account ? mapAccount(ctx.account) : null,
          brand: ctx.brand ? mapBrand(ctx.brand) : null,
          space: mapSpace(ctx.space),
          membership: ctx.membership ? mapMembership(ctx.membership) : null,
        }
      : null,
    relationship: deriveAccessRelationship({
      authenticated: true,
      roles: ctx.roles,
      member: Boolean(ctx.membership),
      following: Boolean(ctx.following),
      invited: false,
    }),
    role: primaryRole(ctx.roles),
    roles,
    capabilities: ctx.capabilities,
    entitlements: ctx.entitlements,
  };
}
