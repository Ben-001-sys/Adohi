export const COMMERCE_OPENAPI = {
  openapi: "3.0.3",
  info: {
    title: "Adohi Commerce API",
    version: "1.0.0",
    description: "Adohi-owned commerce contracts. Vendure remains the commerce authority behind NestJS.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    "/commerce/products": {
      get: {
        summary: "List catalog products",
        parameters: [
          { name: "skip", in: "query", schema: { type: "integer" } },
          { name: "take", in: "query", schema: { type: "integer" } },
          { name: "term", in: "query", schema: { type: "string" } },
          { name: "collectionId", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Paged AdohiProduct list" } },
      },
    },
    "/commerce/products/{id}": {
      get: { summary: "Product detail", responses: { "200": { description: "AdohiProduct" }, "404": { description: "Missing" } } },
    },
    "/commerce/cart": { get: { summary: "Active cart", responses: { "200": { description: "AdohiCart" }, "401": { description: "Unauthenticated" } } } },
    "/commerce/checkout": { post: { summary: "Checkout with dummy payment", responses: { "201": { description: "AdohiOrder" }, "422": { description: "Unprocessable" } } } },
    "/commerce/orders": { get: { summary: "Buyer orders", responses: { "200": { description: "Order list" } } } },
    "/commerce/seller/products": {
      get: { summary: "Seller catalog", responses: { "200": { description: "Seller products" }, "403": { description: "Forbidden" } } },
      post: { summary: "Create seller product", responses: { "201": { description: "AdohiProduct" } } },
    },
  },
  components: {
    schemas: {
      AdohiProduct: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          providerRef: { type: "string" },
          name: { type: "string" },
          slug: { type: "string" },
          description: { type: "string" },
          imageUrl: { type: "string", nullable: true },
          imageUrls: { type: "array", items: { type: "string" } },
          seller: { type: "string" },
          price: { $ref: "#/components/schemas/AdohiPrice" },
          availability: { type: "string" },
          variants: { type: "array", items: { $ref: "#/components/schemas/AdohiProductVariant" } },
        },
      },
      AdohiProductVariant: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          sku: { type: "string" },
          price: { $ref: "#/components/schemas/AdohiPrice" },
          stockLevel: { type: "string" },
        },
      },
      AdohiPrice: {
        type: "object",
        properties: { amount: { type: "number" }, currency: { type: "string" } },
      },
      AdohiCart: { type: "object" },
      AdohiOrder: { type: "object" },
      AdohiChannel: { type: "object" },
      AdohiPromotion: { type: "object" },
      AdohiFulfillment: { type: "object" },
      AdohiInventory: { type: "object" },
    },
  },
};
