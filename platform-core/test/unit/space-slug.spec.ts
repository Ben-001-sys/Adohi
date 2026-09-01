import { allocateUniqueSpaceSlug } from "../../src/spaces/space-slug";

describe("allocateUniqueSpaceSlug", () => {
  it("returns the base slug when it is free", async () => {
    await expect(allocateUniqueSpaceSlug(async () => false, "Hello World")).resolves.toBe("hello-world");
  });

  it("suffixes until a free slug is found", async () => {
    const taken = new Set(["studio", "studio-2"]);
    await expect(allocateUniqueSpaceSlug(async (slug) => taken.has(slug), "Studio")).resolves.toBe("studio-3");
  });
});
