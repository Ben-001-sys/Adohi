import { CapabilityKey, PlatformRole, SpaceType } from "../../src/common/enums";
import { capabilitiesForRoles, mergeCapabilities } from "../../src/authorization/capability-map";

describe("capability resolution", () => {
  it("gives owners every foundation capability", () => {
    const caps = capabilitiesForRoles([PlatformRole.OWNER]);
    expect(caps).toContain(CapabilityKey.SPACE_MANAGE);
    expect(caps).toContain(CapabilityKey.CONFIGURATION_MANAGE);
  });

  it("gives members a restricted set", () => {
    const caps = capabilitiesForRoles([PlatformRole.MEMBER]);
    expect(caps).toContain(CapabilityKey.SPACE_VIEW);
    expect(caps).toContain(CapabilityKey.TOOLS_MANAGE);
    expect(caps).toContain(CapabilityKey.CONTENT_VIEW);
    expect(caps).not.toContain(CapabilityKey.SPACE_MANAGE);
    expect(caps).not.toContain(CapabilityKey.SPACE_MEMBERS_MANAGE);
    expect(caps).not.toContain(CapabilityKey.CONTENT_PUBLISH);
    expect(caps).not.toContain(CapabilityKey.CONTENT_MANAGE);
  });

  it("unions multiple roles", () => {
    const caps = capabilitiesForRoles([PlatformRole.MEMBER, PlatformRole.ADMIN]);
    expect(caps).toContain(CapabilityKey.SPACE_MANAGE);
  });

  it("lets entitlements add capabilities", () => {
    const caps = mergeCapabilities(
      capabilitiesForRoles([PlatformRole.MEMBER]),
      [CapabilityKey.SPACE_MANAGE],
    );
    expect(caps).toContain(CapabilityKey.SPACE_MANAGE);
  });

  it("enables buyer commerce in any space and seller commerce only in business spaces", () => {
    const personalOwner = capabilitiesForRoles([PlatformRole.OWNER], SpaceType.PERSONAL);
    expect(personalOwner).toContain(CapabilityKey.COMMERCE_ENABLED);
    expect(personalOwner).not.toContain(CapabilityKey.COMMERCE_PRODUCTS_MANAGE);

    const businessOwner = capabilitiesForRoles([PlatformRole.OWNER], SpaceType.BUSINESS);
    expect(businessOwner).toContain(CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    expect(businessOwner).toContain(CapabilityKey.COMMERCE_ORDERS_MANAGE);

    const businessMember = capabilitiesForRoles([PlatformRole.MEMBER], SpaceType.BUSINESS);
    expect(businessMember).toContain(CapabilityKey.COMMERCE_ENABLED);
    expect(businessMember).not.toContain(CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
  });
});
