import { SpaceType } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import {
  assertCanFollowSpace,
  assertCanJoinSpace,
  assertMutableStoredType,
} from "../../src/relationships/relationship.policy";

describe("relationship policy", () => {
  it("blocks follow on personal and private Spaces", () => {
    expect(() =>
      assertCanFollowSpace({ spaceType: SpaceType.PERSONAL, spaceActive: true, visibility: "public" }),
    ).toThrow(AppException);
    expect(() =>
      assertCanFollowSpace({ spaceType: SpaceType.CREATOR, spaceActive: true, visibility: "private" }),
    ).toThrow(AppException);
    expect(() =>
      assertCanFollowSpace({ spaceType: SpaceType.CREATOR, spaceActive: true, visibility: "public" }),
    ).not.toThrow();
  });

  it("distinguishes open join from approval and invite-only", () => {
    expect(
      assertCanJoinSpace({
        spaceType: SpaceType.GROUP,
        spaceActive: true,
        visibility: "public",
        joinPolicy: "anyone",
      }),
    ).toBe("anyone");
    expect(
      assertCanJoinSpace({
        spaceType: SpaceType.GROUP,
        spaceActive: true,
        visibility: "public",
        joinPolicy: "approval_required",
      }),
    ).toBe("approval_required");
    expect(() =>
      assertCanJoinSpace({
        spaceType: SpaceType.GROUP,
        spaceActive: true,
        visibility: "public",
        joinPolicy: "invite_only",
      }),
    ).toThrow(AppException);
  });

  it("rejects forged ownership and membership types", () => {
    expect(() => assertMutableStoredType("OWNERSHIP")).toThrow(AppException);
    expect(() => assertMutableStoredType("MEMBERSHIP")).toThrow(AppException);
    expect(() => assertMutableStoredType("FOLLOW")).toThrow(AppException);
  });
});
