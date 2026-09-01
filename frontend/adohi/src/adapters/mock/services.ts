import { COLLECTIONS, EVENT, PRODUCTS, REQUEST } from "@/fixtures/ama";
import type { SearchResult, SyncChange } from "@/domains/types";
import { sleep } from "./persistence";

export class MockSearchService {
  async search(query: string, pendingCount: number): Promise<SearchResult[]> {
    await sleep(180);
    const q = query.toLowerCase();
    const objects: SearchResult[] = [
      ...PRODUCTS.filter((product) => product.id !== "guide").map((product) => ({
        type: "Product" as const,
        title: product.title,
        subtitle: product.seller,
        icon: product.icon,
        href: `/products/${product.id}`,
      })),
      {
        type: "Collection",
        title: COLLECTIONS[0].title,
        subtitle: "Ama Mensah · Unlisted",
        icon: "collections",
        href: "/collections/laptops",
      },
      {
        type: "Event",
        title: EVENT.title,
        subtitle: `${EVENT.date} · ${EVENT.location}`,
        icon: "calendar",
        href: "/events/meetup",
      },
      {
        type: "Request",
        title: REQUEST.title,
        subtitle: `${REQUEST.budget} · ${REQUEST.place}`,
        icon: "help",
        href: "/requests/photo",
      },
    ];
    const actions: SearchResult[] = [
      { type: "Action", title: "Create event", subtitle: "Create in current Space", icon: "plus", action: "create-event" },
      { type: "Action", title: "Switch to Acme Studio", subtitle: "Business Space", icon: "compare", action: "switch-business" },
      { type: "Action", title: "Show things waiting to sync", subtitle: `${pendingCount} pending`, icon: "wifi-off", action: "show-offline" },
      { type: "Action", title: "Promote this event", subtitle: "Open a simple promotion flow", icon: "megaphone", action: "promote-event" },
    ];
    return [...objects, ...actions].filter(
      (item) => !q || `${item.title} ${item.subtitle} ${item.type}`.toLowerCase().includes(q),
    );
  }
}

export class MockCommerceService {
  async checkout(online: boolean): Promise<{ orderId: string; simulated: true }> {
    if (!online) throw new Error("SERVER_CONFIRMATION_REQUIRED");
    await sleep(700);
    return { orderId: "ADH-28417", simulated: true };
  }
}

export class MockSyncService {
  async reconcile(online: boolean, queue: SyncChange[]): Promise<SyncChange[]> {
    if (!online || queue.length === 0) return queue;
    await sleep(900);
    return [];
  }
}

export class MockPromotionService {
  async launch(online: boolean, draft: { goal: string }): Promise<{ id: string; status: string; goal: string }> {
    if (!online) throw new Error("SERVER_CONFIRMATION_REQUIRED");
    await sleep(600);
    return { id: "CMP-7312", status: "Pending review", goal: draft.goal };
  }
}

export const mockSearch = new MockSearchService();
export const mockCommerce = new MockCommerceService();
export const mockSync = new MockSyncService();
export const mockPromotion = new MockPromotionService();
