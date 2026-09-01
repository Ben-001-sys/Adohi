import { slugify, uniqueSlug } from "../../src/common/ids";

describe("ids", () => {
  it("slugifies names used on the create-product form", () => {
    expect(slugify("Product")).toBe("product");
    expect(slugify("  Alice Tripod  ")).toBe("alice-tripod");
  });

  it("builds a unique slug so Vendure product_translation.slug is never null or colliding", () => {
    const first = uniqueSlug("Product");
    const second = uniqueSlug("Product");
    expect(first).toMatch(/^product-[a-f0-9]{8}$/);
    expect(second).toMatch(/^product-[a-f0-9]{8}$/);
    expect(first).not.toBe(second);
  });
});
