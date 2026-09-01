import { EntitlementStatus } from "../common/enums";

export function isEntitlementEffective(
  status: EntitlementStatus,
  now: Date,
  startsAt: Date | null,
  expiresAt: Date | null,
): boolean {
  if (status !== EntitlementStatus.ACTIVE) {
    return false;
  }
  if (startsAt && startsAt.getTime() > now.getTime()) {
    return false;
  }
  if (expiresAt && expiresAt.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}
