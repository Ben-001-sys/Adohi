import { InMemoryContentProvider } from "../../src/content/in-memory.content-provider";

describe("in-memory content provider", () => {
  it("filters documents by content scope", async () => {
    const provider = new InMemoryContentProvider();
    const a = await provider.ensureScope({ kind: "space", label: "A", adohiSpaceId: "s-a" });
    const b = await provider.ensureScope({ kind: "space", label: "B", adohiSpaceId: "s-b" });
    const created = await provider.create({ type: "article", title: "Scoped", scopeId: a.externalId });
    await expect(provider.get(created.providerDocumentId, { scopeId: b.externalId, draft: true })).rejects.toBeDefined();
    const found = await provider.get(created.providerDocumentId, { scopeId: a.externalId, draft: true });
    expect(found.title).toBe("Scoped");
  });
});
