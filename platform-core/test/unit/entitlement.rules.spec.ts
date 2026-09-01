import { EntitlementStatus } from "../../src/common/enums";
import { isEntitlementEffective } from "../../src/entitlements/entitlement.rules";

describe("entitlement resolution", () => {
  const now = new Date("2026-08-29T12:00:00.000Z");

  it("is effective when active and in window", () => {
    expect(
      isEntitlementEffective(
        EntitlementStatus.ACTIVE,
        now,
        new Date("2026-08-01T00:00:00.000Z"),
        new Date("2026-09-01T00:00:00.000Z"),
      ),
    ).toBe(true);
  });

  it("is not effective when expired or revoked", () => {
    expect(
      isEntitlementEffective(EntitlementStatus.EXPIRED, now, null, null),
    ).toBe(false);
    expect(
      isEntitlementEffective(
        EntitlementStatus.ACTIVE,
        now,
        null,
        new Date("2026-08-01T00:00:00.000Z"),
      ),
    ).toBe(false);
  });
});
