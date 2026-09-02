import type { CreateChoice, MobileNavItem, NavItem, Space, SpaceId } from "@/domains/types";

const personalNav: NavItem[] = [
  { href: "/", icon: "home", label: "Home" },
  { href: "/saved", icon: "heart", label: "Saved" },
  { href: "/collections", icon: "collections", label: "Collections" },
  { href: "/plans", icon: "check", label: "Plans" },
  { href: "/discover", icon: "search", label: "Discover" },
  { href: "/purchases", icon: "package", label: "Purchases" },
  { href: "/offline", icon: "wifi-off", label: "Offline" },
];

const personalMobile: MobileNavItem[] = [
  { href: "/", icon: "home", label: "Home" },
  { href: "/discover", icon: "search", label: "Discover" },
  { href: "create", icon: "plus", label: "Create" },
  { href: "/notifications", icon: "bell", label: "Activity" },
  { href: "/settings", icon: "user", label: "You" },
];

const personalCreate: CreateChoice[] = [
  { icon: "document", kind: "Content", slug: "content", description: "Write a page or article" },
  { icon: "collections", kind: "Collection", slug: "collection", description: "Save things around a purpose" },
  { icon: "list", kind: "List", slug: "list", description: "Simple or collaborative list" },
  { icon: "note", kind: "Note", slug: "note", description: "Capture an idea" },
  { icon: "check", kind: "Plan", slug: "plan", description: "Dates, tasks, people and files" },
  { icon: "calendar", kind: "Event", slug: "event", description: "Private or shareable event" },
  { icon: "compare", kind: "Comparison", slug: "comparison", description: "Compare saved options" },
  { icon: "help", kind: "Request", slug: "request", description: "Ask for something you need" },
];

const creatorCreate: CreateChoice[] = [
  { icon: "idea", kind: "Post", slug: "post", description: "Publish an update" },
  { icon: "collections", kind: "Collection", slug: "collection", description: "Recommendations or resources" },
  { icon: "share", kind: "Recommendation", slug: "recommendation", description: "Connect content to an object" },
  { icon: "calendar", kind: "Event", slug: "event", description: "Host something" },
  { icon: "package", kind: "Product", slug: "product", description: "Sell where enabled" },
  { icon: "megaphone", kind: "Campaign", slug: "campaign", description: "Promote a public object" },
];

const businessCreate: CreateChoice[] = [
  { icon: "package", kind: "Product", slug: "product", description: "Add to catalog" },
  { icon: "document", kind: "Content", slug: "post", description: "Publish useful content" },
  { icon: "discount", kind: "Offer", slug: "offer", description: "Create an offer" },
  { icon: "calendar", kind: "Event", slug: "event", description: "Create an event" },
  { icon: "help", kind: "Request", slug: "request", description: "Post a business need" },
  { icon: "megaphone", kind: "Campaign", slug: "campaign", description: "Promote an eligible object" },
  { icon: "invite", kind: "Team invitation", slug: "invitation", description: "Invite a teammate" },
];

const groupCreate: CreateChoice[] = [
  { icon: "check", kind: "Plan", slug: "plan", description: "Shared plan" },
  { icon: "list", kind: "List", slug: "list", description: "Collaborative list" },
  { icon: "calendar", kind: "Event", slug: "event", description: "Group event" },
  { icon: "collections", kind: "Collection", slug: "collection", description: "Shared collection" },
  { icon: "help", kind: "Poll", slug: "poll", description: "Make a decision together" },
];

export const SPACE_CATALOG: Record<"personal" | "creator" | "business" | "group", Space> = {
  personal: {
    id: "personal",
    name: "Ama's Personal Space",
    type: "Personal",
    role: "Owner",
    accent: "#4b275f",
    nav: personalNav,
    mobile: personalMobile,
    create: personalCreate,
  },
  creator: {
    id: "creator",
    name: "Ama Creates",
    type: "Creator",
    role: "Owner",
    accent: "#a44634",
    nav: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/creator", icon: "idea", label: "Public Space" },
      { href: "/content", icon: "document", label: "Content" },
      { href: "/collections", icon: "collections", label: "Collections" },
      { href: "/audience", icon: "people", label: "Audience" },
      { href: "/affiliate", icon: "share", label: "Affiliate" },
      { href: "/promote", icon: "megaphone", label: "Promote" },
      { href: "/analytics", icon: "chart", label: "Analytics" },
    ],
    mobile: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/creator", icon: "idea", label: "Space" },
      { href: "create", icon: "plus", label: "Create" },
      { href: "/notifications", icon: "bell", label: "Activity" },
      { href: "/settings", icon: "user", label: "You" },
    ],
    create: creatorCreate,
  },
  business: {
    id: "business",
    name: "Acme Studio",
    type: "Business",
    role: "Administrator",
    accent: "#245c56",
    nav: [
      { href: "/", icon: "home", label: "Overview" },
      { href: "/catalog", icon: "collections", label: "Catalog" },
      { href: "/orders", icon: "package", label: "Orders" },
      { href: "/customers", icon: "people", label: "Customers" },
      { href: "/content", icon: "document", label: "Content" },
      { href: "/promote", icon: "megaphone", label: "Promotions" },
      { href: "/analytics", icon: "chart", label: "Analytics" },
      { href: "/integrations", icon: "plugin", label: "Integrations" },
    ],
    mobile: [
      { href: "/", icon: "home", label: "Overview" },
      { href: "/catalog", icon: "collections", label: "Catalog" },
      { href: "create", icon: "plus", label: "Create" },
      { href: "/notifications", icon: "bell", label: "Activity" },
      { href: "/settings", icon: "user", label: "You" },
    ],
    create: businessCreate,
  },
  group: {
    id: "group",
    name: "Friends Trip",
    type: "Group",
    role: "Collaborator",
    accent: "#7b5c1a",
    nav: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/plans", icon: "check", label: "Plan" },
      { href: "/collections", icon: "collections", label: "Collections" },
      { href: "/events/meetup", icon: "calendar", label: "Events" },
      { href: "/activity", icon: "bell", label: "Activity" },
      { href: "/members", icon: "people", label: "People" },
    ],
    mobile: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/plans", icon: "check", label: "Plan" },
      { href: "create", icon: "plus", label: "Create" },
      { href: "/activity", icon: "bell", label: "Activity" },
      { href: "/settings", icon: "user", label: "You" },
    ],
    create: groupCreate,
  },
};

export const SPACE_INTENTS = [
  "Something for me",
  "Family / group",
  "Creator presence",
  "Community",
  "Church / ministry",
  "Business",
  "Store",
  "Organization",
  "Developer project",
] as const;

export function isCoreSpace(id: SpaceId): id is "personal" | "creator" | "business" | "group" {
  return id === "personal" || id === "creator" || id === "business" || id === "group";
}

export function spaceFromCatalog(id: SpaceId): Space | undefined {
  if (!isCoreSpace(id)) return undefined;
  return SPACE_CATALOG[id];
}
