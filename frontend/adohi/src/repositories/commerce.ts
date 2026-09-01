import { adohiFetch, api } from "@/services/api/client";
import type {
  AdohiCart,
  AdohiDashboard,
  AdohiInventoryRow,
  AdohiOrder,
  AdohiProduct,
  CheckoutRequest,
  CheckoutResult,
  SavedItemResponse,
} from "@/services/api/types";

export const productRepository = {
  list: (spaceId?: string | null, query = "") =>
    api.get<{ items: AdohiProduct[]; totalItems: number }>(`/commerce/products${query}`, spaceId),
  get: (id: string, spaceId?: string | null) => api.get<AdohiProduct>(`/commerce/products/${id}`, spaceId),
  save: (id: string, spaceId: string) => api.post<SavedItemResponse>(`/commerce/products/${id}/save`, {}, spaceId),
};

export const collectionCatalogRepository = {
  list: (spaceId?: string | null) => api.get<{ items: Array<{ id: string; name: string; slug: string }> }>("/commerce/collections", spaceId),
};

export const cartRepository = {
  get: (spaceId: string) => api.get<AdohiCart>("/commerce/cart", spaceId),
  add: (variantId: string, quantity: number, spaceId: string) =>
    api.post<AdohiCart>("/commerce/cart/items", { variantId, quantity }, spaceId),
  adjust: (lineId: string, quantity: number, spaceId: string) =>
    api.patch<AdohiCart>(`/commerce/cart/items/${lineId}`, { quantity }, spaceId),
  remove: (lineId: string, spaceId: string) => api.delete<AdohiCart>(`/commerce/cart/items/${lineId}`, spaceId),
};

export const checkoutRepository = {
  shippingMethods: (spaceId: string) =>
    api.get<{ items: Array<{ id: string; name: string; price: { amount: number; currency: string } }> }>("/commerce/checkout/shipping-methods", spaceId),
  paymentMethods: (spaceId: string) =>
    api.get<{ items: Array<{ id: string; name: string; code: string; isEligible: boolean }> }>("/commerce/checkout/payment-methods", spaceId),
  place: (body: CheckoutRequest, spaceId: string) =>
    adohiFetch<CheckoutResult>("/commerce/checkout", {
      method: "POST",
      body,
      spaceId,
      headers: { "Idempotency-Key": typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `checkout-${Date.now()}` },
    }),
  finalize: (orderCode: string, spaceId: string) =>
    api.post<AdohiOrder>("/commerce/checkout/finalize", { orderCode }, spaceId),
};

export const orderRepository = {
  list: (spaceId: string) => api.get<{ items: AdohiOrder[] }>("/commerce/orders", spaceId),
  get: (id: string, spaceId: string) => api.get<AdohiOrder>(`/commerce/orders/${id}`, spaceId),
  requestReturn: (id: string, reason: string, spaceId: string) =>
    api.post<AdohiOrder>(`/commerce/orders/${id}/returns`, { reason }, spaceId),
};

export const sellerCommerceRepository = {
  dashboard: (spaceId: string) => api.get<AdohiDashboard>("/commerce/dashboard", spaceId),
  products: (spaceId: string) => api.get<{ items: AdohiProduct[]; totalItems: number }>("/commerce/seller/products", spaceId),
  uploadAssets: (files: File[], spaceId: string) => {
    const body = new FormData();
    for (const file of files) body.append("files", file);
    return adohiFetch<{ items: Array<{ id: string; name: string; previewUrl: string | null }> }>("/commerce/seller/assets", {
      method: "POST",
      body,
      spaceId,
    });
  },
  createProduct: (
    input: {
      name: string;
      slug?: string;
      description?: string;
      price: number;
      sku?: string;
      stockOnHand?: number;
      enabled?: boolean;
      featuredAssetId?: string;
      assetIds?: string[];
      collectionIds?: string[];
      optionGroups?: Array<{ name: string; options: string[] }>;
      variants?: Array<{ name?: string; sku?: string; price: number; stockOnHand?: number; optionValues?: string[] }>;
    },
    spaceId: string,
  ) => api.post<AdohiProduct>("/commerce/seller/products", input, spaceId),
  updateProduct: (id: string, input: { name?: string; description?: string; enabled?: boolean }, spaceId: string) =>
    api.patch<AdohiProduct>(`/commerce/seller/products/${id}`, input, spaceId),
  updateVariant: (productId: string, variantId: string, input: { price?: number; stockOnHand?: number }, spaceId: string) =>
    api.patch(`/commerce/seller/products/${productId}/variants/${variantId}`, input, spaceId),
  inventory: (spaceId: string) => api.get<{ items: AdohiInventoryRow[] }>("/commerce/inventory", spaceId),
  orders: (spaceId: string) => api.get<{ items: AdohiOrder[] }>("/commerce/seller/orders", spaceId),
  order: (id: string, spaceId: string) => api.get<AdohiOrder>(`/commerce/seller/orders/${id}`, spaceId),
  fulfill: (id: string, lines: Array<{ orderLineId: string; quantity: number }>, spaceId: string, trackingCode?: string) =>
    api.post<AdohiOrder>(`/commerce/seller/orders/${id}/fulfill`, { lines, trackingCode }, spaceId),
  customers: (spaceId: string) => api.get<{ items: Array<{ id: string; name: string; email: string }> }>("/commerce/customers", spaceId),
  promotions: (spaceId: string) => api.get<{ items: Array<{ id: string; name: string; enabled: boolean; couponCode: string | null }> }>("/commerce/promotions", spaceId),
  createPromotion: (input: { name: string; couponCode?: string; percentOff?: number }, spaceId: string) =>
    api.post("/commerce/promotions", input, spaceId),
  channels: (spaceId: string) => api.get<{ items: Array<{ id: string; code: string; token: string; currencyCode: string }> }>("/commerce/channels", spaceId),
};
