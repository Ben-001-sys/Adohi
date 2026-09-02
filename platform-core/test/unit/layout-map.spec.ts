import { fromPayloadLayout, toPayloadLayout } from "../../src/content/layout-map";

describe("layout map event and collection references", () => {
  it("stores event and collection blocks as embeds without copying those domains", () => {
    const payload = toPayloadLayout([
      { id: "e1", blockType: "event", data: { title: "Meetup", href: "/events/meetup" } },
      { id: "c1", blockType: "collection", data: { title: "Kit", href: "/collections/kit" } },
    ]);
    expect(payload).toEqual([
      { id: "e1", blockType: "embed", url: "/events/meetup", caption: "Meetup" },
      { id: "c1", blockType: "embed", url: "/collections/kit", caption: "Kit" },
    ]);
  });

  it("restores event and collection blocks from embed hrefs", () => {
    const blocks = fromPayloadLayout([
      { id: "e1", blockType: "embed", url: "/events/meetup", caption: "Meetup" },
      { id: "c1", blockType: "embed", url: "/shared/abc", caption: "Shared kit" },
      { id: "x1", blockType: "embed", url: "https://example.com", caption: "External" },
    ]);
    expect(blocks[0]).toMatchObject({ blockType: "event", data: { href: "/events/meetup", title: "Meetup" } });
    expect(blocks[1]).toMatchObject({ blockType: "collection", data: { href: "/shared/abc", title: "Shared kit" } });
    expect(blocks[2]).toMatchObject({ blockType: "embed", data: { url: "https://example.com", caption: "External" } });
  });
});
