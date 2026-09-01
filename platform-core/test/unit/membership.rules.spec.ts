import { MembershipStatus } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import {
  activateMembership,
  canAccessSpace,
  removeMembership,
  suspendMembership,
} from "../../src/memberships/membership.rules";

describe("membership rules", () => {
  it("only active memberships can access a space", () => {
    expect(canAccessSpace(MembershipStatus.ACTIVE)).toBe(true);
    expect(canAccessSpace(MembershipStatus.SUSPENDED)).toBe(false);
    expect(canAccessSpace(MembershipStatus.REMOVED)).toBe(false);
  });

  it("reactivates a removed membership", () => {
    expect(activateMembership(MembershipStatus.REMOVED)).toBe(MembershipStatus.ACTIVE);
  });

  it("suspends only active memberships", () => {
    expect(suspendMembership(MembershipStatus.ACTIVE)).toBe(MembershipStatus.SUSPENDED);
    expect(() => suspendMembership(MembershipStatus.REMOVED)).toThrow(AppException);
  });

  it("cannot remove an already removed membership", () => {
    expect(() => removeMembership(MembershipStatus.REMOVED)).toThrow(AppException);
  });
});
