import type { Money } from "./money";

export type SpaceId = "personal" | "creator" | "business" | "group" | (string & {});
export type SpaceType = "Personal" | "Creator" | "Business" | "Group";
export type Visibility = "Private" | "Unlisted" | "Public";
export type Theme = "light" | "dark";
export type ConnectionState = "online" | "offline" | "syncing";

export type NavItem = {
  href: string;
  icon: string;
  label: string;
};

export type MobileNavItem = NavItem | { href: "create"; icon: string; label: string };

export type CreateChoice = {
  icon: string;
  kind: string;
  slug: string;
  description: string;
};

export type Space = {
  id: SpaceId;
  name: string;
  type: SpaceType;
  role: string;
  accent: string;
  nav: NavItem[];
  mobile: MobileNavItem[];
  create: CreateChoice[];
};

export type Account = {
  id: string;
  name: string;
  initials: string;
  spacesLabel: string;
};

export type Product = {
  id: string;
  title: string;
  seller: string;
  price: Money;
  displayEstimate: Money;
  icon: string;
  state: string;
  verified: boolean;
  kind: "Physical" | "Digital";
  stock: number | null;
  imageUrl?: string | null;
};

export type CollectionMember = {
  id: string;
  collectionId: string;
  spaceId: string;
  memberType: "saved_item" | "external_reference";
  memberId: string;
};

export type Collection = {
  id: string;
  title: string;
  note: string;
  visibility: Visibility;
  qualifiedViews: number;
  itemIds: string[];
  owner: string;
  members?: CollectionMember[];
};

export type EventItem = {
  id: string;
  title: string;
  date: string;
  location: string;
  attendees: number;
  goal: number;
};

export type RequestItem = {
  id: string;
  title: string;
  budget: string;
  place: string;
  matches: number;
  summary: string;
};

export type Order = {
  id: string;
  state: string;
  productId: string;
  productTitle: string;
  amount: Money;
  confirmationCode: string;
  delivered: boolean;
  returnState: string | null;
};

export type SyncChange = {
  type: string;
  id?: string;
  label: string;
  queuedAt: number;
};

export type SearchResult = {
  type: "Product" | "Collection" | "Event" | "Request" | "Action";
  title: string;
  subtitle: string;
  icon: string;
  href?: string;
  action?: string;
};

export type ContentBlockType = string;

export type ContentBlock = {
  id: string;
  type: ContentBlockType;
  body: string;
  data?: Record<string, unknown>;
};

export type ContentStatus = "Draft" | "Published" | "In review" | "Unpublished" | "Archived";

export type ContentItem = {
  id: string;
  title: string;
  kind: string;
  status: ContentStatus;
  spaceId: SpaceId;
  updatedAt: string;
  blocks: ContentBlock[];
  editorialState?: string;
  canEdit?: boolean;
  canPublish?: boolean;
};

export type PlanItem = {
  id: string;
  title: string;
  visibility: Visibility;
  summary: string;
  href?: string;
};

export type AudiencePerson = {
  id: string;
  name: string;
  initials: string;
  relationship: string;
  detail: string;
};

export type Customer = {
  id: string;
  name: string;
  orders: number;
  spend: Money;
  status: string;
};

export type Member = {
  id: string;
  name: string;
  initials: string;
  role: string;
  detail: string;
};

export type NotificationCategory = "All" | "Orders" | "Collaboration" | "Promotion" | "Security";

export type NotificationItem = {
  id: string;
  category: Exclude<NotificationCategory, "All">;
  title: string;
  detail: string;
  icon: string;
  href: string;
};

export type ActivityItem = {
  id: string;
  actor: string;
  title: string;
  detail: string;
};

export type AffiliateLink = {
  id: string;
  privateLabel: string;
  destination: string;
  publicUrl: string;
  clicks: number;
  conversions: number;
};

export type Insight = {
  title: string;
  body: string;
  href: string;
  action: string;
};

export type Integration = {
  id: string;
  name: string;
  status: "Healthy" | "Needs attention";
  summary: string;
  lastSync: string;
};

export type ProviderMatch = {
  id: string;
  name: string;
  rating: string;
  price: string;
  reason: string;
};

export type ToastMessage = {
  id: string;
  title: string;
  detail?: string;
};

export type PromoteDraft = {
  goal: string;
  audience: string;
  budget: number;
  duration: number;
};

export type ShareLinkState = {
  url: string;
  paused: boolean;
  revoked: boolean;
};

export type PolicyConfig = {
  discoveryThreshold: number;
  displayCurrency: Money["currency"];
  catalogCurrency: Money["currency"];
  chargeCurrency: Money["currency"];
  affiliateWindowDays: number;
};
