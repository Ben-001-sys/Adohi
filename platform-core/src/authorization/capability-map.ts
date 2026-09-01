import { CapabilityKey, PlatformRole, SpaceType } from "../common/enums";

export const SELLER_CAPABILITIES: CapabilityKey[] = [
  CapabilityKey.COMMERCE_PRODUCTS_MANAGE,
  CapabilityKey.COMMERCE_INVENTORY_MANAGE,
  CapabilityKey.COMMERCE_ORDERS_MANAGE,
  CapabilityKey.COMMERCE_PROMOTIONS_MANAGE,
  CapabilityKey.COMMERCE_CHANNELS_MANAGE,
  CapabilityKey.COMMERCE_ANALYTICS,
];

export const ROLE_CAPABILITIES: Record<PlatformRole, CapabilityKey[]> = {
  [PlatformRole.OWNER]: [
    CapabilityKey.SPACE_VIEW,
    CapabilityKey.SPACE_MANAGE,
    CapabilityKey.SPACE_MEMBERS_VIEW,
    CapabilityKey.SPACE_MEMBERS_MANAGE,
    CapabilityKey.PROFILE_MANAGE,
    CapabilityKey.ACCOUNT_MANAGE,
    CapabilityKey.BRAND_MANAGE,
    CapabilityKey.CONFIGURATION_MANAGE,
    CapabilityKey.AUDIT_VIEW,
    CapabilityKey.CONTENT_VIEW,
    CapabilityKey.CONTENT_MANAGE,
    CapabilityKey.CONTENT_PUBLISH,
    CapabilityKey.TOOLS_MANAGE,
    CapabilityKey.SHARE_CREATE,
    CapabilityKey.COMMERCE_ENABLED,
  ],
  [PlatformRole.ADMIN]: [
    CapabilityKey.SPACE_VIEW,
    CapabilityKey.SPACE_MANAGE,
    CapabilityKey.SPACE_MEMBERS_VIEW,
    CapabilityKey.SPACE_MEMBERS_MANAGE,
    CapabilityKey.PROFILE_MANAGE,
    CapabilityKey.ACCOUNT_MANAGE,
    CapabilityKey.BRAND_MANAGE,
    CapabilityKey.CONFIGURATION_MANAGE,
    CapabilityKey.AUDIT_VIEW,
    CapabilityKey.CONTENT_VIEW,
    CapabilityKey.CONTENT_MANAGE,
    CapabilityKey.CONTENT_PUBLISH,
    CapabilityKey.TOOLS_MANAGE,
    CapabilityKey.SHARE_CREATE,
    CapabilityKey.COMMERCE_ENABLED,
  ],
  [PlatformRole.MEMBER]: [
    CapabilityKey.SPACE_VIEW,
    CapabilityKey.SPACE_MEMBERS_VIEW,
    CapabilityKey.PROFILE_MANAGE,
    CapabilityKey.CONTENT_VIEW,
    CapabilityKey.TOOLS_MANAGE,
    CapabilityKey.SHARE_CREATE,
    CapabilityKey.COMMERCE_ENABLED,
  ],
};

export function capabilitiesForRoles(roles: PlatformRole[], spaceType?: SpaceType): CapabilityKey[] {
  const set = new Set<CapabilityKey>();
  for (const role of roles) {
    for (const capability of ROLE_CAPABILITIES[role] ?? []) {
      set.add(capability);
    }
  }
  const managesSeller =
    spaceType === SpaceType.BUSINESS &&
    (roles.includes(PlatformRole.OWNER) || roles.includes(PlatformRole.ADMIN));
  if (managesSeller) {
    for (const capability of SELLER_CAPABILITIES) {
      set.add(capability);
    }
  }
  return [...set];
}

export function mergeCapabilities(
  roleCapabilities: string[],
  entitlementCapabilities: string[],
): string[] {
  return [...new Set([...roleCapabilities, ...entitlementCapabilities])];
}
