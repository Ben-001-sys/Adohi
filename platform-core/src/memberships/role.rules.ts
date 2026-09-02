import { PlatformRole } from "../common/enums";
import { forbidden } from "../common/errors";

export type SpaceAccessRelationship =
  | "ANONYMOUS_VISITOR"
  | "AUTHENTICATED_VISITOR"
  | "FOLLOWER"
  | "INVITED"
  | "PENDING_MEMBER"
  | "MEMBER"
  | "ADMIN"
  | "OWNER";

const RANK: Record<PlatformRole, number> = {
  [PlatformRole.OWNER]: 3,
  [PlatformRole.ADMIN]: 2,
  [PlatformRole.MEMBER]: 1,
};

export function primaryRole(roles: PlatformRole[]): PlatformRole | null {
  let best: PlatformRole | null = null;
  for (const role of roles) {
    if (!best || RANK[role] > RANK[best]) {
      best = role;
    }
  }
  return best;
}

export function orderedRoles(roles: PlatformRole[]): PlatformRole[] {
  return [...new Set(roles)].sort((left, right) => RANK[right] - RANK[left]);
}

export function deriveAccessRelationship(input: {
  authenticated: boolean;
  roles: PlatformRole[];
  member: boolean;
  following: boolean;
  invited: boolean;
  pendingMember?: boolean;
}): SpaceAccessRelationship {
  const role = primaryRole(input.roles);
  if (role === PlatformRole.OWNER) return "OWNER";
  if (role === PlatformRole.ADMIN) return "ADMIN";
  if (input.member) return "MEMBER";
  if (input.pendingMember) return "PENDING_MEMBER";
  if (input.invited) return "INVITED";
  if (input.following) return "FOLLOWER";
  if (input.authenticated) return "AUTHENTICATED_VISITOR";
  return "ANONYMOUS_VISITOR";
}

export function assertCanAssignRole(actorRoles: PlatformRole[], requested: PlatformRole): void {
  if (requested === PlatformRole.OWNER) {
    throw forbidden("Ownership can only be transferred, not assigned");
  }
  if (requested === PlatformRole.ADMIN && !actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can grant administrator");
  }
  if (!actorRoles.includes(PlatformRole.OWNER) && !actorRoles.includes(PlatformRole.ADMIN)) {
    throw forbidden();
  }
}

export function assertCanRemoveRole(actorRoles: PlatformRole[], targetRole: PlatformRole): void {
  if (targetRole === PlatformRole.OWNER && !actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can change ownership roles");
  }
  if (targetRole === PlatformRole.ADMIN && !actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can manage administrators");
  }
  if (!actorRoles.includes(PlatformRole.OWNER) && !actorRoles.includes(PlatformRole.ADMIN)) {
    throw forbidden();
  }
}

export function assertCanRemoveMembership(
  actorRoles: PlatformRole[],
  targetRoles: PlatformRole[],
  isSelfLeave: boolean,
): void {
  if (isSelfLeave) {
    return;
  }
  const target = primaryRole(targetRoles);
  if (target === PlatformRole.OWNER) {
    if (!actorRoles.includes(PlatformRole.OWNER)) {
      throw forbidden("Only an owner can remove an owner");
    }
    return;
  }
  if (target === PlatformRole.ADMIN && !actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can remove an administrator");
  }
  if (!actorRoles.includes(PlatformRole.OWNER) && !actorRoles.includes(PlatformRole.ADMIN)) {
    throw forbidden();
  }
}

export function assertCanTransferOwnership(actorRoles: PlatformRole[]): void {
  if (!actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can transfer ownership");
  }
}

export function assertCanChangeSpaceStatus(actorRoles: PlatformRole[]): void {
  if (!actorRoles.includes(PlatformRole.OWNER)) {
    throw forbidden("Only an owner can archive or suspend a Space");
  }
}
