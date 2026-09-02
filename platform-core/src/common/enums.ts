export enum PrincipalStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  DISABLED = "DISABLED",
}

export enum IdentityProviderName {
  KEYCLOAK = "keycloak",
  OIDC = "oidc",
  DEV = "dev",
  INVITE = "invite",
}

export enum IdentityReferenceStatus {
  ACTIVE = "ACTIVE",
  REVOKED = "REVOKED",
}

export enum AccountType {
  PERSONAL = "PERSONAL",
  CREATOR = "CREATOR",
  BUSINESS = "BUSINESS",
  ORGANIZATION = "ORGANIZATION",
}

export enum AccountStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  ARCHIVED = "ARCHIVED",
}

export enum BrandStatus {
  ACTIVE = "ACTIVE",
  DISABLED = "DISABLED",
}

export enum SpaceType {
  PERSONAL = "PERSONAL",
  CREATOR = "CREATOR",
  BUSINESS = "BUSINESS",
  GROUP = "GROUP",
}

export enum SpaceStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  ARCHIVED = "ARCHIVED",
}

export enum MembershipStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  PENDING = "PENDING",
  REMOVED = "REMOVED",
}

export enum InvitationStatus {
  PENDING = "PENDING",
  ACCEPTED = "ACCEPTED",
  DECLINED = "DECLINED",
  CANCELLED = "CANCELLED",
  EXPIRED = "EXPIRED",
}

export enum PlatformRole {
  OWNER = "OWNER",
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
}

export enum EntitlementStatus {
  ACTIVE = "ACTIVE",
  EXPIRED = "EXPIRED",
  REVOKED = "REVOKED",
}

export enum EntitlementSubjectType {
  PRINCIPAL = "PRINCIPAL",
  ACCOUNT = "ACCOUNT",
  SPACE = "SPACE",
  MEMBERSHIP = "MEMBERSHIP",
}

export enum ConfigurationStatus {
  ACTIVE = "ACTIVE",
  DISABLED = "DISABLED",
}

export enum ConfigurationScopeType {
  PLATFORM = "PLATFORM",
  BRAND = "BRAND",
  ACCOUNT = "ACCOUNT",
  SPACE = "SPACE",
}

export enum CapabilityKey {
  SPACE_VIEW = "space.view",
  SPACE_MANAGE = "space.manage",
  SPACE_MEMBERS_VIEW = "space.members.view",
  SPACE_MEMBERS_MANAGE = "space.members.manage",
  PROFILE_MANAGE = "profile.manage",
  ACCOUNT_MANAGE = "account.manage",
  BRAND_MANAGE = "brand.manage",
  CONFIGURATION_MANAGE = "configuration.manage",
  AUDIT_VIEW = "audit.view",
  CONTENT_VIEW = "content.view",
  CONTENT_MANAGE = "content.manage",
  CONTENT_PUBLISH = "content.publish",
  TOOLS_MANAGE = "tools.manage",
  SHARE_CREATE = "share.create",
  COMMERCE_ENABLED = "commerce.enabled",
  COMMERCE_PRODUCTS_MANAGE = "commerce.products.manage",
  COMMERCE_INVENTORY_MANAGE = "commerce.inventory.manage",
  COMMERCE_ORDERS_MANAGE = "commerce.orders.manage",
  COMMERCE_PROMOTIONS_MANAGE = "commerce.promotions.manage",
  COMMERCE_CHANNELS_MANAGE = "commerce.channels.manage",
  COMMERCE_ANALYTICS = "commerce.analytics",
}

export enum SavedItemState {
  INBOX = "INBOX",
  ORGANIZED = "ORGANIZED",
  ARCHIVED = "ARCHIVED",
}

export enum ToolMemberType {
  SAVED_ITEM = "saved_item",
  EXTERNAL_REFERENCE = "external_reference",
}

export enum ObjectLinkKind {
  CAPTURED = "captured",
  COLLECTED = "collected",
  PLANNED = "planned",
  DECIDED = "decided",
  OWNED = "owned",
  NOTED = "noted",
  CARTED = "carted",
  SHARED = "shared",
}

export const ALL_CAPABILITIES = Object.values(CapabilityKey);

export const DEFAULT_BRAND_SLUG = "adohi";
export const DEFAULT_BRAND_NAME = "Adohi";

export enum RelationshipActorType {
  PRINCIPAL = "PRINCIPAL",
  SPACE = "SPACE",
  ACCOUNT = "ACCOUNT",
}

export enum RelationshipTargetType {
  SPACE = "SPACE",
  PRINCIPAL = "PRINCIPAL",
  OBJECT = "OBJECT",
  ACCOUNT = "ACCOUNT",
}

/** Persisted in `relationships`. FOLLOW / MEMBERSHIP / INVITATION stay on specialized tables. */
export enum StoredRelationshipType {
  COLLABORATOR = "COLLABORATOR",
  CUSTOMER = "CUSTOMER",
  SUBSCRIBER = "SUBSCRIBER",
}

export enum RelationshipState {
  ACTIVE = "ACTIVE",
  PENDING = "PENDING",
  PAUSED = "PAUSED",
  REVOKED = "REVOKED",
  ENDED = "ENDED",
  EXPIRED = "EXPIRED",
}

export enum RelationshipSource {
  DIRECT = "DIRECT",
  INVITATION = "INVITATION",
  PURCHASE = "PURCHASE",
  SYSTEM = "SYSTEM",
  ADMIN = "ADMIN",
}

export type SpaceJoinPolicy = "invite_only" | "anyone" | "approval_required";
