export type PrincipalStatus = "ACTIVE" | "SUSPENDED" | "DISABLED";
export type AccountType = "PERSONAL" | "CREATOR" | "BUSINESS" | "ORGANIZATION";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";
export type BrandStatus = "ACTIVE" | "DISABLED";
export type ApiSpaceType = "PERSONAL" | "CREATOR" | "BUSINESS" | "GROUP";
export type SpaceStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";
export type MembershipStatus = "ACTIVE" | "SUSPENDED" | "PENDING" | "REMOVED";
export type PlatformRole = "OWNER" | "ADMIN" | "MEMBER";
export type SavedItemState = "INBOX" | "ORGANIZED" | "ARCHIVED";
export type ToolMemberType = "saved_item" | "external_reference";

export type PrincipalResponse = {
  id: string;
  status: PrincipalStatus;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
};

export type AccountResponse = {
  id: string;
  name: string;
  type: AccountType;
  status: AccountStatus;
  ownerPrincipalId: string;
  createdAt: string;
  updatedAt: string;
};

export type BrandResponse = {
  id: string;
  name: string;
  slug: string;
  status: BrandStatus;
  createdAt: string;
  updatedAt: string;
};

export type SpaceResponse = {
  id: string;
  accountId: string;
  brandId: string | null;
  name: string;
  slug: string;
  type: ApiSpaceType;
  status: SpaceStatus;
  createdAt: string;
  updatedAt: string;
};

export type SpaceVisibility = "private" | "unlisted" | "public";
export type SpaceJoinPolicy = "invite_only" | "anyone" | "approval_required";
export type InvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "EXPIRED";

export type InvitationResponse = {
  id: string;
  spaceId: string;
  invitedByPrincipalId: string;
  inviteePrincipalId: string;
  inviteeEmail: string | null;
  intendedRole: PlatformRole;
  expiresAt: string;
  status: InvitationStatus;
  acceptUrl?: string;
  createdAt: string;
  updatedAt: string;
  alreadyMember?: boolean;
  space?: PublicSpaceSummary;
};

export type MembershipResponse = {
  id: string;
  principalId: string;
  spaceId: string;
  status: MembershipStatus;
  createdAt: string;
  updatedAt: string;
  username?: string;
  displayName?: string;
  role?: PlatformRole | null;
  roles?: PlatformRole[];
};

export type SpaceAccessRelationship =
  | "ANONYMOUS_VISITOR"
  | "AUTHENTICATED_VISITOR"
  | "FOLLOWER"
  | "INVITED"
  | "PENDING_MEMBER"
  | "MEMBER"
  | "ADMIN"
  | "OWNER";

export type RelationshipFact = {
  type: "FOLLOW" | "MEMBERSHIP" | "INVITATION" | "COLLABORATOR" | "CUSTOMER" | "SUBSCRIBER";
  state: string;
  targetType: "SPACE" | "PRINCIPAL" | "OBJECT" | "ACCOUNT";
  targetId: string;
  targetKind?: string | null;
  role?: PlatformRole | null;
  source?: string | null;
};

export type SpaceFollower = {
  id: string;
  principalId: string;
  spaceId: string;
  username: string;
  displayName: string;
  createdAt: string;
};

export type EntitlementSummary = {
  id: string;
  capability: string;
  source: string;
};

export type ActiveContext = {
  account: AccountResponse | null;
  brand: BrandResponse | null;
  space: SpaceResponse | null;
  membership: MembershipResponse | null;
};

export type MeContextResponse = {
  principal: PrincipalResponse;
  accounts: AccountResponse[];
  spaces: SpaceResponse[];
  activeContext: ActiveContext | null;
  relationship?: SpaceAccessRelationship;
  role?: PlatformRole | null;
  roles: PlatformRole[];
  capabilities: string[];
  entitlements: EntitlementSummary[];
};

export type SavedItemResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  objectType: string;
  source: string;
  externalId: string | null;
  title: string;
  metadata: Record<string, unknown>;
  state: SavedItemState;
  createdAt: string;
  updatedAt: string;
};

export type CollectionResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  name: string;
  visibility?: "private" | "public";
  createdAt: string;
  updatedAt: string;
  members?: CollectionMemberResponse[];
};

export type CollectionMemberResponse = {
  id: string;
  collectionId: string;
  spaceId: string;
  memberType: ToolMemberType;
  memberId: string;
  createdAt: string;
  updatedAt: string;
};

export type ListResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  items?: ListItemResponse[];
};

export type ListItemResponse = {
  id: string;
  listId: string;
  spaceId: string;
  title: string;
  checked: boolean;
  position: number;
  memberType?: ToolMemberType | null;
  memberId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PlanResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  name: string;
  context: string | null;
  createdAt: string;
  updatedAt: string;
  tasks?: TaskResponse[];
};

export type TaskResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  planId: string | null;
  title: string;
  dueAt: string | null;
  status: string;
  subjectType?: string | null;
  subjectId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReminderResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  title: string;
  remindAt: string;
  subjectType: string | null;
  subjectId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TodayResponse = {
  tasks: TaskResponse[];
  reminders: ReminderResponse[];
};

export type DecisionResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  candidates?: CandidateResponse[];
  criteria?: CriterionResponse[];
};

export type CandidateResponse = {
  id: string;
  decisionId: string;
  spaceId: string;
  label: string;
  memberType: ToolMemberType | null;
  memberId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CriterionResponse = {
  id: string;
  decisionId: string;
  spaceId: string;
  label: string;
  weight: number;
  createdAt: string;
  updatedAt: string;
};

export type NoteResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  body: string;
  subjectType: string | null;
  subjectId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OwnedItemResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  title: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ShareResponse = {
  id: string;
  spaceId: string;
  principalId: string;
  token: string;
  targetType: string;
  targetId: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdohiLayoutBlock = {
  id: string;
  blockType: string;
  data: Record<string, unknown>;
};

export type PublicShareItem = {
  id: string;
  title: string;
  subtitle?: string;
  href?: string;
  imageUrl?: string | null;
  checked?: boolean;
};

export type PublicShareResponse = {
  token: string;
  targetType: string;
  targetId: string;
  expiresAt: string | null;
  title: string;
  description?: string;
  body?: string;
  href?: string;
  imageUrl?: string | null;
  layout?: AdohiLayoutBlock[];
  items: PublicShareItem[];
};

export type AdohiContent = {
  id: string;
  type: string;
  title: string;
  state: string;
  editorialState?: string;
  slug?: string;
  layout?: AdohiLayoutBlock[];
  hero?: unknown;
  meta?: { title?: string; description?: string; image?: string | null };
  updatedAt?: string;
  space: { id: string; name: string };
  capabilities: { edit: boolean; publish: boolean };
  publicUrl?: string | null;
};

export type PublicSpaceSummary = {
  id: string;
  name: string;
  slug: string;
  type: ApiSpaceType;
  status: SpaceStatus;
};

export type PublicSpaceCollection = {
  id: string;
  name: string;
  items: Array<{ id: string; title: string; href?: string; imageUrl?: string | null }>;
};

export type PublicSpaceProfile = {
  space: PublicSpaceSummary;
  description: string;
  visibility: SpaceVisibility;
  joinPolicy: SpaceJoinPolicy;
  memberCount: number;
  followerCount: number;
  following: boolean;
  member: boolean;
  relationship?: SpaceAccessRelationship;
  relationships?: RelationshipFact[];
  canFollow: boolean;
  canJoin: boolean;
  canRequestJoin?: boolean;
  canManage: boolean;
  pendingInvitationId: string | null;
  pendingMember?: boolean;
  publicUrl: string;
  content: AdohiContent[];
  collections: PublicSpaceCollection[];
};

export type ContentSchema = {
  types: Array<{
    slug: string;
    label: string;
    description: string;
    workflow: string[];
    fields: Array<{ name: string; label: string; kind: string; required?: boolean }>;
    blocks: string[];
  }>;
  presentation?: Array<{
    slug: string;
    persistAs: string;
    label: string;
    description: string;
    templates: string[];
  }>;
  templates?: Array<{
    slug: string;
    type: string;
    persistAs: string;
    label: string;
    description: string;
    layout: Array<{ blockType: string; data?: Record<string, unknown> }>;
  }>;
  blocks: Array<{
    slug: string;
    label: string;
    description: string;
    fields: Array<{
      name: string;
      label: string;
      kind: string;
      required?: boolean;
      options?: Array<{ label: string; value: string }>;
      itemFields?: Array<{ name: string; label: string; kind: string; required?: boolean }>;
    }>;
  }>;
  workflow: string[];
};

export type ContentMedia = {
  id: string;
  alt: string;
  url: string;
  filename?: string;
};

export type CaptureRequest = {
  objectType: string;
  source: string;
  externalId?: string;
  title: string;
  metadata?: Record<string, unknown>;
};

export type LibraryItem = {
  id: string;
  title: string;
  subtitle: string;
  memberType: ToolMemberType;
  memberId: string;
  href?: string;
  imageUrl?: string | null;
  reasons: string[];
};

export type LibraryAttachRequest = {
  targetType: "collection" | "list" | "plan" | "decision" | "note" | "share";
  targetId: string;
  items: Array<{ memberType: ToolMemberType; memberId: string; title?: string }>;
};

export type CreateSpaceRequest = {
  accountId: string;
  name: string;
  type: ApiSpaceType;
  slug?: string;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  correlationId?: string;
};

export type AdohiPrice = { amount: number; currency: string };

export type AdohiProductVariant = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  price: AdohiPrice;
  priceWithTax: AdohiPrice;
  stockLevel: string;
  stockOnHand?: number;
  options: Array<{ id: string; code: string; name: string; groupName?: string }>;
};

export type AdohiProduct = {
  id: string;
  providerRef: string;
  name: string;
  slug: string;
  description: string;
  enabled: boolean;
  imageUrl: string | null;
  imageUrls?: string[];
  seller: string;
  price: AdohiPrice;
  availability: string;
  variants: AdohiProductVariant[];
  optionGroups: Array<{ id: string; code: string; name: string; options: Array<{ id: string; code: string; name: string }> }>;
  collections: Array<{ id: string; name: string; slug: string }>;
};

export type AdohiCartLine = {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  unitPrice: AdohiPrice;
  linePrice: AdohiPrice;
  imageUrl: string | null;
};

export type AdohiCart = {
  id: string | null;
  code?: string;
  state?: string;
  totalQuantity: number;
  subTotal?: AdohiPrice;
  shipping?: AdohiPrice;
  total?: AdohiPrice;
  lines: AdohiCartLine[];
};

export type AdohiOrder = AdohiCart & {
  id: string;
  code: string;
  state: string;
  providerRef: string;
  paymentState?: string | null;
  customerName?: string | null;
  fulfillments?: Array<{ id: string; state: string; trackingCode?: string | null }>;
};

export type AdohiDashboard = {
  productCount: number;
  orderCount: number;
  pendingFulfillment: number;
  lowStock: number;
  recentOrders: AdohiOrder[];
};

export type AdohiInventoryRow = {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  sku: string;
  stockOnHand: number | null;
  available: string;
};

export type CheckoutRequest = {
  email: string;
  firstName: string;
  lastName: string;
  shippingMethodId: string;
  paymentMethodCode?: string;
  couponCode?: string;
  shippingAddress: {
    fullName: string;
    streetLine1: string;
    city: string;
    postalCode: string;
    countryCode: string;
    province?: string;
    phoneNumber?: string;
  };
};

export type CheckoutResult = AdohiOrder & {
  requiresAction?: boolean;
  clientSecret?: string | null;
  publishableKey?: string | null;
  paymentProvider?: string;
};

