import type {
  Account,
  ActivityItem,
  AffiliateLink,
  AudiencePerson,
  Collection,
  ContentItem,
  Customer,
  EventItem,
  Insight,
  Integration,
  Member,
  NotificationItem,
  Order,
  PlanItem,
  PolicyConfig,
  Product,
  ProviderMatch,
  RequestItem,
} from "@/domains/types";

export const POLICY: PolicyConfig = {
  discoveryThreshold: 20,
  displayCurrency: "GHS",
  catalogCurrency: "USD",
  chargeCurrency: "USD",
  affiliateWindowDays: 30,
};

export const ACCOUNTS: Account[] = [
  { id: "ama", name: "Ama Mensah", initials: "AM", spacesLabel: "Active account · 4 Spaces" },
  { id: "amak", name: "Ama K.", initials: "AK", spacesLabel: "Demo second account" },
];

export const PRODUCTS: Product[] = [
  {
    id: "backpack",
    title: "Everyday Canvas Backpack",
    seller: "North & Loom",
    price: { amount: 68, currency: "USD" },
    displayEstimate: { amount: 735, currency: "GHS" },
    icon: "bag",
    state: "Available",
    verified: true,
    kind: "Physical",
    stock: 6,
    imageUrl: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "laptop-a",
    title: "14-inch Studio Laptop",
    seller: "Orbit Systems",
    price: { amount: 748, currency: "USD" },
    displayEstimate: { amount: 8078, currency: "GHS" },
    icon: "laptop",
    state: "Available",
    verified: true,
    kind: "Physical",
    stock: 18,
    imageUrl: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "headphones",
    title: "Quiet Studio Headphones",
    seller: "Sound Form",
    price: { amount: 119, currency: "USD" },
    displayEstimate: { amount: 1285, currency: "GHS" },
    icon: "headphones",
    state: "Low stock",
    verified: true,
    kind: "Physical",
    stock: 4,
    imageUrl: "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "guide",
    title: "Workspace Setup Guide",
    seller: "Acme Studio",
    price: { amount: 12, currency: "USD" },
    displayEstimate: { amount: 130, currency: "GHS" },
    icon: "document",
    state: "Available",
    verified: true,
    kind: "Digital",
    stock: null,
    imageUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80",
  },
];

export const COLLECTIONS: Collection[] = [
  {
    id: "laptops",
    title: "Best laptops for university under GH₵10,000",
    note: "A practical shortlist for design, writing and everyday university work.",
    visibility: "Unlisted",
    qualifiedViews: 17,
    itemIds: ["laptop-a", "headphones"],
    owner: "Ama Mensah",
  },
  {
    id: "home-office",
    title: "Home office ideas",
    note: "7 saved things · 3 notes",
    visibility: "Private",
    qualifiedViews: 0,
    itemIds: ["backpack", "headphones"],
    owner: "Ama Mensah",
  },
  {
    id: "work-setup",
    title: "My everyday work setup",
    note: "Tools I actually use, with notes on what I would buy again.",
    visibility: "Public",
    qualifiedViews: 20,
    itemIds: ["backpack", "laptop-a", "headphones"],
    owner: "Ama Creates",
  },
];

export const EVENT: EventItem = {
  id: "meetup",
  title: "Accra Creators Meetup",
  date: "12 Sep · 4:00 PM",
  location: "Osu, Accra",
  attendees: 74,
  goal: 100,
};

export const REQUEST: RequestItem = {
  id: "photo",
  title: "Need a photographer Saturday",
  budget: "Up to GH₵5,000",
  place: "Accra",
  matches: 8,
  summary:
    "Portrait and candid photography for a small Saturday event, 3–4 hours, with light editing and fast delivery of selects.",
};

export const INITIAL_ORDER: Order = {
  id: "ADH-28417",
  state: "Awaiting delivery confirmation",
  productId: "backpack",
  productTitle: "Everyday Canvas Backpack",
  amount: { amount: 68, currency: "USD" },
  confirmationCode: "482 731",
  delivered: false,
  returnState: null,
};

export const PLANS: PlanItem[] = [
  {
    id: "laptop-plan",
    title: "Laptop purchase plan",
    visibility: "Private",
    summary: "Compare 3 options · Budget GH₵10,000 · Reminder Sep 3",
    href: "/collections/laptops",
  },
  {
    id: "cape-coast",
    title: "Cape Coast Weekend Plan",
    visibility: "Unlisted",
    summary: "5 people · 8 tasks · 3 places · 2 files",
  },
];

export const PROVIDER_MATCHES: ProviderMatch[] = [
  { id: "nii", name: "Nii Lens Studio", rating: "4.9 verified customer history", price: "GH₵4,400", reason: "Available Saturday · 6 km away" },
  { id: "abena", name: "Abena Visuals", rating: "4.8 verified customer history", price: "GH₵4,800", reason: "Available Saturday · 8 km away" },
  { id: "frame", name: "Frame & Light", rating: "4.7 verified customer history", price: "GH₵3,950", reason: "Available Saturday · 11 km away" },
];

export const INITIAL_CONTENT: ContentItem[] = [
  {
    id: "post-setup",
    title: "Why I still recommend a simple everyday bag",
    kind: "Post",
    status: "Published",
    spaceId: "creator",
    updatedAt: "Today",
    blocks: [
      { id: "b1", type: "hero", body: "A bag that survives real weeks, not just photos." },
      { id: "b2", type: "rich-text", body: "I keep coming back to the Everyday Canvas Backpack because the hardware is repairable and the sleeve actually fits a 14-inch laptop." },
      { id: "b3", type: "product-collection", body: "laptops" },
    ],
  },
  {
    id: "page-meetup",
    title: "Accra Creators Meetup — event page",
    kind: "Page",
    status: "Draft",
    spaceId: "creator",
    updatedAt: "Yesterday",
    blocks: [{ id: "b1", type: "rich-text", body: "A practical evening for creators working across design, media, commerce and community." }],
  },
  {
    id: "guide-acme",
    title: "Workspace Setup Guide",
    kind: "Article",
    status: "Published",
    spaceId: "business",
    updatedAt: "Today",
    blocks: [{ id: "b1", type: "cta", body: "See the products we use on set." }],
  },
];

export const AUDIENCE: AudiencePerson[] = [
  { id: "kofi", name: "Kofi Boateng", initials: "KB", relationship: "Follower", detail: "Saves your collections · Accra" },
  { id: "efua", name: "Efua Mensah", initials: "EM", relationship: "Collaborator", detail: "Cape Coast Weekend Plan" },
  { id: "yaw", name: "Yaw Darko", initials: "YD", relationship: "Subscriber", detail: "Opened last 3 posts" },
];

export const CUSTOMERS: Customer[] = [
  { id: "c1", name: "Ama K.", orders: 3, spend: { amount: 204, currency: "USD" }, status: "Repeat" },
  { id: "c2", name: "Kojo Asare", orders: 1, spend: { amount: 68, currency: "USD" }, status: "New" },
  { id: "c3", name: "Studio North", orders: 6, spend: { amount: 1840, currency: "USD" }, status: "Wholesale" },
];

export const MEMBERS: Member[] = [
  { id: "ama", name: "Ama Mensah", initials: "AM", role: "Owner", detail: "Started the plan" },
  { id: "kofi", name: "Kofi Boateng", initials: "KB", role: "Collaborator", detail: "Transport notes" },
  { id: "efua", name: "Efua Mensah", initials: "EM", role: "Collaborator", detail: "Packing list" },
];

export const NOTIFICATIONS: NotificationItem[] = [
  { id: "n1", category: "Collaboration", title: "Your collection is close to public eligibility", detail: "17 / 20 qualified viewers", icon: "share", href: "/collections/laptops" },
  { id: "n2", category: "Orders", title: "Your order is awaiting delivery confirmation", detail: "Only share the code after you receive and inspect the item.", icon: "package", href: "/orders/ADH-28417" },
  { id: "n3", category: "Promotion", title: "Promotion draft is ready", detail: "Accra Creators Meetup", icon: "megaphone", href: "/promote" },
  { id: "n4", category: "Security", title: "New sign-in on this device", detail: "Recognized · no action needed", icon: "shield", href: "/settings" },
];

export const ACTIVITY: ActivityItem[] = [
  { id: "a1", actor: "AM", title: "Ama added 3 items", detail: "Cape Coast Weekend Plan · 18 minutes ago" },
  { id: "a2", actor: "EK", title: "Efua voted on lunch options", detail: "Cape Coast Weekend Plan · 41 minutes ago" },
  { id: "a3", actor: "↗", title: "Collection gained 2 qualified viewers", detail: "Best laptops for university · Today" },
];

export const AFFILIATE_LINKS: AffiliateLink[] = [
  { id: "l1", privateLabel: "WhatsApp", destination: "Everyday Canvas Backpack", publicUrl: "go.adohi.com/K7mQ4x", clicks: 784, conversions: 31 },
  { id: "l2", privateLabel: "Instagram", destination: "My everyday work setup", publicUrl: "go.adohi.com/M2aP8v", clicks: 692, conversions: 24 },
  { id: "l3", privateLabel: "Newsletter", destination: "14-inch Studio Laptop", publicUrl: "go.adohi.com/Q9fL3n", clicks: 366, conversions: 9 },
];

export const CREATOR_INSIGHTS: Insight[] = [
  { title: "Your event is getting views but few RSVPs", body: "Accra Creators Meetup is being discovered. A nearby promotion may help more than posting again.", href: "/promote", action: "Promote event" },
  { title: "One collection is close to public eligibility", body: "Best laptops for university needs 3 more qualified viewers before publishing becomes available.", href: "/collections/laptops", action: "Open collection" },
];

export const BUSINESS_INSIGHTS: Insight[] = [
  { title: "3 products generate most abandoned carts", body: "The backpack, headphones and laptop account for most unfinished checkouts this week.", href: "/catalog", action: "Review catalog" },
  { title: "This integration has failed since yesterday", body: "Accounting last synced successfully yesterday. Reconnect before payouts and refunds drift.", href: "/integrations", action: "Open integrations" },
];

export const INTEGRATIONS: Integration[] = [
  { id: "calendar", name: "Calendar", status: "Healthy", summary: "Reads event availability · writes scheduled sessions.", lastSync: "8 min ago" },
  { id: "accounting", name: "Accounting", status: "Needs attention", summary: "Reads orders and refunds · writes summarized transactions.", lastSync: "Yesterday" },
];

export function productById(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

export function collectionById(id: string): Collection | undefined {
  return COLLECTIONS.find((collection) => collection.id === id);
}
