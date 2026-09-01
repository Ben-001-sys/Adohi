import { MembershipStatus } from "../common/enums";
import { invalidState } from "../common/errors";

export function canAccessSpace(status: MembershipStatus): boolean {
  return status === MembershipStatus.ACTIVE;
}

export function activateMembership(current: MembershipStatus): MembershipStatus {
  if (current === MembershipStatus.ACTIVE) {
    return MembershipStatus.ACTIVE;
  }
  if (current === MembershipStatus.REMOVED || current === MembershipStatus.PENDING || current === MembershipStatus.SUSPENDED) {
    return MembershipStatus.ACTIVE;
  }
  throw invalidState(`Membership cannot be activated from ${current}`);
}

export function suspendMembership(current: MembershipStatus): MembershipStatus {
  if (current !== MembershipStatus.ACTIVE) {
    throw invalidState("Only an active membership can be suspended");
  }
  return MembershipStatus.SUSPENDED;
}

export function removeMembership(current: MembershipStatus): MembershipStatus {
  if (current === MembershipStatus.REMOVED) {
    throw invalidState("Membership is already removed");
  }
  return MembershipStatus.REMOVED;
}
