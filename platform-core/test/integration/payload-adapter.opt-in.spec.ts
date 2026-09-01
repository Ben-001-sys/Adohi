import { PayloadContentProvider } from "../../src/content/payload-content.provider";

const live = Boolean(process.env.PAYLOAD_LIVE_TEST && process.env.PAYLOAD_API_URL && process.env.PAYLOAD_SERVICE_TOKEN);

describe("payload HTTP adapter (opt-in)", () => {
  const itLive = live ? it : it.skip;

  itLive("creates a scoped article through Payload REST", async () => {
    const provider = new PayloadContentProvider(
      process.env.PAYLOAD_API_URL as string,
      process.env.PAYLOAD_SERVICE_TOKEN as string,
    );
    const scope = await provider.ensureScope({
      kind: "space",
      label: "opt-in test",
      adohiSpaceId: `opt-in-${Date.now()}`,
    });
    const created = await provider.create({
      type: "article",
      title: "Opt-in article",
      scopeId: scope.externalId,
    });
    expect(created.state).toBe("draft");
    const preview = await provider.preview(created.providerDocumentId, {
      scopeId: scope.externalId,
      type: "article",
    });
    expect(preview.title).toBe("Opt-in article");
    const published = await provider.publish(created.providerDocumentId, {
      scopeId: scope.externalId,
      type: "article",
    });
    expect(published.state).toBe("published");
  });
});
