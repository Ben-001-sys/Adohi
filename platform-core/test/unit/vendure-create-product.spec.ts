import { VendureAdapter } from "../../src/commerce/vendure/vendure.adapter";

describe("VendureAdapter.createProduct", () => {
  const product = {
    id: "1",
    name: "Product",
    slug: "product-abc12345",
    variants: [
      {
        id: "v1",
        name: "Product",
        sku: "SKU-1",
        price: 1000,
        priceWithTax: 1000,
        currencyCode: "USD",
        stockOnHand: 5,
      },
    ],
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("sends a generated slug so product_translation is never null", async () => {
    const calls: Array<{ query: string; variables?: { input?: { translations?: Array<{ slug?: string; name?: string }> } } }> = [];
    jest.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as (typeof calls)[number];
      calls.push(body);
      const query = String(body.query);
      const json = query.includes("AdminLogin")
        ? { data: { login: { __typename: "CurrentUser", id: "1" } } }
        : query.includes("AdminCreateProduct")
          ? { data: { createProduct: product } }
          : query.includes("AdminCreateVariants")
            ? { data: { createProductVariants: product.variants } }
            : { data: { product } };
      return {
        ok: true,
        headers: { get: (name: string) => (name === "vendure-auth-token" ? "admin-token" : null) },
        json: async () => json,
      } as unknown as Response;
    });

    const adapter = new VendureAdapter("http://shop", "http://admin", "u", "p");
    await adapter.createProduct({ name: "Product", price: 10, stockOnHand: 5 });

    const create = calls.find((call) => call.query.includes("AdminCreateProduct"));
    expect(create?.variables?.input?.translations?.[0]?.slug).toMatch(/^product-[a-f0-9]{8}$/);
  });
});
