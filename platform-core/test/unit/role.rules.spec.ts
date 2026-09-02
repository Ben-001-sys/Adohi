import { PlatformRole } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import {
  assertCanAssignRole,
  assertCanChangeSpaceStatus,
  assertCanRemoveMembership,
  assertCanRemoveRole,
  assertCanTransferOwnership,
  deriveAccessRelationship,
  primaryRole,
} from "../../src/memberships/role.rules";

describe("role policy", () => {
  it("picks the highest role as primary", () => {
    expect(primaryRole([PlatformRole.MEMBER, PlatformRole.OWNER])).toBe(PlatformRole.OWNER);
    expect(primaryRole([PlatformRole.ADMIN, PlatformRole.MEMBER])).toBe(PlatformRole.ADMIN);
  });

  it("derives overlapping relationships without collapsing follow into membership", () => {
    expect(
      deriveAccessRelationship({
        authenticated: true,
        roles: [PlatformRole.MEMBER],
        member: true,
        following: true,
        invited: false,
      }),
    ).toBe("MEMBER");
    expect(
      deriveAccessRelationship({
        authenticated: true,
        roles: [],
        member: false,
        following: true,
        invited: false,
      }),
    ).toBe("FOLLOWER");
    expect(
      deriveAccessRelationship({
        authenticated: true,
        roles: [],
        member: false,
        following: true,
        invited: false,
        pendingMember: true,
      }),
    ).toBe("PENDING_MEMBER");
  });

  it("stops admins from granting owner or admin", () => {
    expect(() => assertCanAssignRole([PlatformRole.ADMIN], PlatformRole.OWNER)).toThrow(AppException);
    expect(() => assertCanAssignRole([PlatformRole.ADMIN], PlatformRole.ADMIN)).toThrow(AppException);
    expect(() => assertCanAssignRole([PlatformRole.OWNER], PlatformRole.ADMIN)).not.toThrow();
    expect(() => assertCanAssignRole([PlatformRole.ADMIN], PlatformRole.MEMBER)).not.toThrow();
  });

  it("stops admins from managing owners and other admins", () => {
    expect(() => assertCanRemoveRole([PlatformRole.ADMIN], PlatformRole.OWNER)).toThrow(AppException);
    expect(() => assertCanRemoveRole([PlatformRole.ADMIN], PlatformRole.ADMIN)).toThrow(AppException);
    expect(() =>
      assertCanRemoveMembership([PlatformRole.ADMIN], [PlatformRole.OWNER], false),
    ).toThrow(AppException);
    expect(() =>
      assertCanRemoveMembership([PlatformRole.ADMIN], [PlatformRole.ADMIN], false),
    ).toThrow(AppException);
    expect(() =>
      assertCanRemoveMembership([PlatformRole.ADMIN], [PlatformRole.MEMBER], false),
    ).not.toThrow();
  });

  it("reserves ownership transfer and archive for owners", () => {
    expect(() => assertCanTransferOwnership([PlatformRole.ADMIN])).toThrow(AppException);
    expect(() => assertCanChangeSpaceStatus([PlatformRole.ADMIN])).toThrow(AppException);
    expect(() => assertCanTransferOwnership([PlatformRole.OWNER])).not.toThrow();
    expect(() => assertCanChangeSpaceStatus([PlatformRole.OWNER])).not.toThrow();
  });
});
