import { CapabilityKey, MembershipStatus, PlatformRole, PrincipalStatus } from "../../src/common/enums";
import type { AuthorizationContext } from "../../src/authorization/authorization-context";
import { InProcessCapabilityPolicy } from "../../src/authorization/in-process.policy";

function ctx(overrides: Partial<AuthorizationContext> = {}): AuthorizationContext {
  return {
    principal: {
      id: "p1",
      status: PrincipalStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: {},
    },
    account: { id: "a1" } as AuthorizationContext["account"],
    brand: { id: "b1" } as AuthorizationContext["brand"],
    space: { id: "s1" } as AuthorizationContext["space"],
    membership: { id: "m1", status: MembershipStatus.ACTIVE } as AuthorizationContext["membership"],
    roles: [PlatformRole.MEMBER],
    capabilities: [CapabilityKey.SPACE_VIEW],
    entitlements: [],
    ...overrides,
  };
}

describe("in-process policy", () => {
  const pdp = new InProcessCapabilityPolicy();

  it("allows a capability present on the context", () => {
    expect(pdp.evaluate(ctx(), CapabilityKey.SPACE_VIEW, { type: "space" }).allow).toBe(true);
  });

  it("denies a missing capability", () => {
    expect(pdp.evaluate(ctx(), CapabilityKey.SPACE_MANAGE, { type: "space" }).allow).toBe(false);
  });

  it("denies space-scoped actions without an active membership", () => {
    expect(
      pdp.evaluate(
        ctx({
          membership: { id: "m1", status: MembershipStatus.SUSPENDED } as AuthorizationContext["membership"],
        }),
        CapabilityKey.SPACE_VIEW,
        { type: "space" },
      ).allow,
    ).toBe(false);
  });
});
