import { SPACE_CATALOG } from "@/config/capabilities";
import type { Account, CreateChoice, NavItem, Space, SpaceType } from "@/domains/types";
import type { AccountResponse, ApiSpaceType, MeContextResponse, PlatformRole, SpaceResponse } from "@/services/api/types";

const ACCENTS: Record<SpaceType, string> = {
  Personal: "#4b275f",
  Creator: "#a44634",
  Business: "#245c56",
  Group: "#7b5c1a",
};

export function mapSpaceType(type: ApiSpaceType): SpaceType {
  if (type === "CREATOR") return "Creator";
  if (type === "BUSINESS") return "Business";
  if (type === "GROUP") return "Group";
  return "Personal";
}

export function mapAccountTypeToSpaceType(type: AccountResponse["type"]): ApiSpaceType {
  if (type === "CREATOR") return "CREATOR";
  if (type === "BUSINESS" || type === "ORGANIZATION") return "BUSINESS";
  return "PERSONAL";
}

export function intentToSpaceType(intent: string): ApiSpaceType {
  if (intent.includes("Business") || intent.includes("Store") || intent.includes("Organization")) return "BUSINESS";
  if (intent.includes("Creator")) return "CREATOR";
  if (intent.includes("group") || intent.includes("Family") || intent.includes("Community") || intent.includes("Church")) {
    return "GROUP";
  }
  return "PERSONAL";
}

function catalogFor(type: SpaceType): Space {
  if (type === "Creator") return SPACE_CATALOG.creator;
  if (type === "Business") return SPACE_CATALOG.business;
  if (type === "Group") return SPACE_CATALOG.group;
  return SPACE_CATALOG.personal;
}

function liveCreate(type: SpaceType, capabilities: string[]): CreateChoice[] {
  const canTools = capabilities.includes("tools.manage");
  const canContent = capabilities.includes("content.manage");
  const canInvite = capabilities.includes("space.members.manage");
  const canSell = capabilities.includes("commerce.products.manage");
  const items: CreateChoice[] = [];
  if (canTools) {
    items.push({ icon: "download", kind: "Save", slug: "save", description: "Capture a link, note or idea" });
    items.push({ icon: "collections", kind: "Collection", slug: "collection", description: "Save things around a purpose" });
    items.push({ icon: "list", kind: "List", slug: "list", description: "Simple checklist" });
    items.push({ icon: "note", kind: "Note", slug: "note", description: "Capture an idea" });
    items.push({ icon: "check", kind: "Plan", slug: "plan", description: "Dates, tasks and reminders" });
    items.push({ icon: "compare", kind: "Comparison", slug: "comparison", description: "Compare options" });
  }
  if (canContent) {
    items.push({ icon: "document", kind: "Content", slug: "content", description: "Write and publish a page or article" });
  }
  if (canSell) {
    items.push({ icon: "package", kind: "Product", slug: "product", description: "Add to this Space catalog" });
  }
  if (canInvite && (type === "Business" || type === "Group")) {
    items.push({ icon: "invite", kind: "Invitation", slug: "invitation", description: "Invite someone" });
  }
  return items;
}

function liveNav(type: SpaceType, capabilities: string[]): NavItem[] {
  if (type === "Business") {
    const items: NavItem[] = [{ href: "/", icon: "home", label: "Overview" }];
    if (capabilities.includes("commerce.enabled") || capabilities.includes("commerce.products.manage")) {
      items.push({ href: "/catalog", icon: "collections", label: "Catalog" });
    }
    if (capabilities.includes("commerce.inventory.manage")) {
      items.push({ href: "/inventory", icon: "package", label: "Inventory" });
    }
    if (capabilities.includes("commerce.orders.manage")) {
      items.push({ href: "/orders", icon: "package", label: "Orders" });
    }
    if (capabilities.includes("commerce.orders.manage") || capabilities.includes("commerce.analytics")) {
      items.push({ href: "/customers", icon: "people", label: "Customers" });
    }
    if (capabilities.includes("content.view")) {
      items.push({ href: "/content", icon: "document", label: "Content" });
    }
    if (capabilities.includes("space.members.view")) {
      items.push({ href: "/members", icon: "people", label: "People" });
    }
    items.push({ href: "/promote", icon: "megaphone", label: "Promote" });
    if (capabilities.includes("commerce.promotions.manage")) {
      items.push({ href: "/promotions", icon: "discount", label: "Promotions" });
    }
    if (capabilities.includes("commerce.channels.manage")) {
      items.push({ href: "/channels", icon: "plugin", label: "Channels" });
    }
    if (capabilities.includes("commerce.analytics")) {
      items.push({ href: "/analytics", icon: "chart", label: "Analytics" });
    }
    items.push({ href: "/integrations", icon: "plugin", label: "Integrations" });
    return items;
  }
  const catalog = catalogFor(type);
  if (type === "Personal") {
    let nav = catalog.nav.filter((item) => item.href !== "/cart");
    if (capabilities.includes("content.view") && !nav.some((item) => item.href === "/content")) {
      const collections = nav.findIndex((item) => item.href === "/collections");
      nav = [...nav];
      nav.splice(collections >= 0 ? collections + 1 : 3, 0, { href: "/content", icon: "document", label: "Content" });
    }
    if (capabilities.includes("commerce.enabled")) {
      const discover = nav.findIndex((item) => item.href === "/discover");
      const withCart = [...nav];
      withCart.splice(discover >= 0 ? discover + 1 : withCart.length, 0, { href: "/cart", icon: "package", label: "Cart" });
      return withCart;
    }
    return nav;
  }
  return catalog.nav;
}

export function presentSpace(
  space: SpaceResponse,
  role: string,
  capabilities: string[],
): Space {
  const type = mapSpaceType(space.type);
  const catalog = catalogFor(type);
  let nav = liveNav(type, capabilities);
  if (type === "Creator") {
    nav = nav.map((item) => (item.href === "/creator" ? { ...item, href: `/space/${space.slug}` } : item));
    if (capabilities.includes("space.members.view") && !nav.some((item) => item.href === "/members")) {
      nav = [...nav.slice(0, 3), { href: "/members", icon: "people", label: "People" }, ...nav.slice(3)];
    }
  }
  return {
    id: space.id,
    name: space.name,
    type,
    role: roleLabel(role),
    accent: ACCENTS[type],
    nav,
    mobile: catalog.mobile.map((item) =>
      item.href === "/creator" ? { ...item, href: `/space/${space.slug}` } : item,
    ),
    create: liveCreate(type, capabilities),
  };
}

export function presentSpaces(context: MeContextResponse): Space[] {
  const role = context.roles[0] ?? "MEMBER";
  return context.spaces.map((space) => {
    const active = context.activeContext?.space?.id === space.id;
    return presentSpace(space, active ? role : membershipGuess(space, context), context.capabilities);
  });
}

export function personalSpaceIdFromContext(context: MeContextResponse | null | undefined): string | null {
  return context?.spaces.find((space) => space.type === "PERSONAL")?.id ?? null;
}

function membershipGuess(space: SpaceResponse, context: MeContextResponse): string {
  if (context.activeContext?.space?.id === space.id) {
    return context.roles[0] ?? "MEMBER";
  }
  return space.accountId === context.activeContext?.account?.id ? "Member" : "Member";
}

export function roleLabel(role: string): string {
  if (role === "OWNER") return "Owner";
  if (role === "ADMIN") return "Administrator";
  if (role === "MEMBER") return "Member";
  return role;
}

export function presentAccount(account: AccountResponse | null, principalName: string, spaceCount: number): Account {
  const name = account?.name || principalName || "You";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "YO";
  return {
    id: account?.id ?? "account",
    name,
    initials,
    spacesLabel: `${spaceCount} Space${spaceCount === 1 ? "" : "s"}`,
  };
}

export function displayNameFromPrincipal(metadata: Record<string, unknown>, fallback = "there"): string {
  const name = typeof metadata.name === "string" ? metadata.name : "";
  const email = typeof metadata.email === "string" ? metadata.email : "";
  if (name.trim()) return name.trim();
  if (email.includes("@")) return email.split("@")[0] ?? fallback;
  return fallback;
}

export function guestSpace(): Space {
  return {
    id: "guest",
    name: "Adohi",
    type: "Personal",
    role: "Guest",
    accent: ACCENTS.Personal,
    nav: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/discover", icon: "search", label: "Discover" },
    ],
    mobile: [
      { href: "/", icon: "home", label: "Home" },
      { href: "/discover", icon: "search", label: "Discover" },
      { href: "/login", icon: "login", label: "Sign in" },
    ],
    create: [],
  };
}

export function capabilitiesInclude(capabilities: string[], key: string): boolean {
  return capabilities.includes(key);
}

export type { PlatformRole };
