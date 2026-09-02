import { generateId } from "../common/ids";
import { lexicalFromPlain, plainFromLexical } from "./lexical";
import type { AdohiLayoutBlock } from "./content-provider";

function mediaId(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "id" in value) {
    return String((value as { id: unknown }).id);
  }
  return null;
}

function relationIdFromLayout(value: unknown): string | number | null {
  const id = mediaId(value);
  if (!id) return null;
  return /^\d+$/.test(id) ? Number(id) : id;
}

function firstLink(links: unknown): { label?: string; url?: string } {
  if (!Array.isArray(links) || !links[0] || typeof links[0] !== "object") {
    return {};
  }
  const row = links[0] as Record<string, unknown>;
  const url =
    typeof row.url === "string"
      ? row.url
      : row.link && typeof row.link === "object" && "url" in (row.link as object)
        ? String((row.link as { url?: unknown }).url ?? "")
        : "";
  const label = typeof row.label === "string" ? row.label : undefined;
  return { label, url: url || undefined };
}

function hrefPath(raw: string): string {
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      return new URL(raw).pathname;
    }
  } catch {
    return raw;
  }
  return raw;
}

function isEventHref(raw: string): boolean {
  const path = hrefPath(raw);
  return path.startsWith("/events/") || path === "/events";
}

function isCollectionHref(raw: string): boolean {
  const path = hrefPath(raw);
  return path.startsWith("/collections/") || path.startsWith("/shared/") || path === "/collections";
}

export function fromPayloadLayout(layout: unknown): AdohiLayoutBlock[] {
  if (!Array.isArray(layout)) {
    return [];
  }
  return layout.map((raw) => {
    const block = (raw ?? {}) as Record<string, unknown>;
    const blockType = String(block.blockType ?? "content");
    const id = String(block.id ?? generateId());
    const data: Record<string, unknown> = {};
    if (blockType === "content") {
      const columns = Array.isArray(block.columns) ? block.columns : [];
      const first = (columns[0] ?? {}) as Record<string, unknown>;
      data.text = plainFromLexical(first.richText);
    } else if (blockType === "mediaBlock") {
      data.media = mediaId(block.media);
    } else if (blockType === "cta") {
      data.text = plainFromLexical(block.richText);
      const link = firstLink(block.links);
      data.linkLabel = link.label;
      data.linkUrl = link.url;
    } else if (blockType === "quote") {
      data.quote = block.quote;
      data.attribution = block.attribution;
    } else if (blockType === "embed" || blockType === "video") {
      const url = String(block.url ?? "");
      if (blockType === "embed" && isEventHref(url)) {
        return { id, blockType: "event", data: { href: url, title: block.caption } };
      }
      if (blockType === "embed" && isCollectionHref(url)) {
        return { id, blockType: "collection", data: { href: url, title: block.caption } };
      }
      data.url = block.url;
      data.caption = block.caption;
    } else if (blockType === "event") {
      data.href = block.href ?? block.url;
      data.title = block.title ?? block.caption;
    } else if (blockType === "collection") {
      data.href = block.href ?? block.url;
      data.title = block.title ?? block.caption;
    } else if (blockType === "productCollection") {
      data.heading = block.heading;
      data.products = Array.isArray(block.products) ? block.products : [];
    } else if (blockType === "gallery") {
      data.heading = block.heading;
      data.items = Array.isArray(block.items)
        ? block.items.map((item) => {
            const row = (item ?? {}) as Record<string, unknown>;
            return { image: mediaId(row.image), caption: row.caption };
          })
        : [];
    } else if (blockType === "banner") {
      data.style = block.style ?? "info";
      data.text = plainFromLexical(block.content);
    } else {
      data.text = plainFromLexical(block.richText ?? block.introContent ?? block.content);
      data.heading = block.heading;
    }
    return { id, blockType, data };
  });
}

export function toPayloadLayout(blocks: AdohiLayoutBlock[] | undefined): unknown[] | undefined {
  if (!blocks) {
    return undefined;
  }
  return blocks.map((block) => {
    const data = block.data ?? {};
    const base = { id: block.id, blockType: block.blockType };
    if (block.blockType === "content") {
      return {
        ...base,
        columns: [{ size: "full", richText: lexicalFromPlain(String(data.text ?? "")) }],
      };
    }
    if (block.blockType === "mediaBlock") {
      return { ...base, media: relationIdFromLayout(data.media) };
    }
    if (block.blockType === "cta") {
      const links =
        data.linkUrl || data.linkLabel
          ? [{ link: { type: "custom", url: data.linkUrl ?? "/", label: data.linkLabel ?? "Continue", appearance: "default" } }]
          : [];
      return { ...base, richText: lexicalFromPlain(String(data.text ?? "")), links };
    }
    if (block.blockType === "quote") {
      return { ...base, quote: data.quote ?? "", attribution: data.attribution ?? "" };
    }
    if (block.blockType === "embed" || block.blockType === "video") {
      return { ...base, url: data.url ?? "", caption: data.caption ?? "" };
    }
    if (block.blockType === "event" || block.blockType === "collection") {
      return {
        id: block.id,
        blockType: "embed",
        url: String(data.href ?? data.url ?? ""),
        caption: String(data.title ?? data.caption ?? ""),
      };
    }
    if (block.blockType === "productCollection") {
      return { ...base, heading: data.heading ?? "", products: data.products ?? [] };
    }
    if (block.blockType === "gallery") {
      const items = Array.isArray(data.items) ? data.items : [];
      return {
        ...base,
        heading: data.heading ?? "",
        items: items.map((item) => {
          const row = (item ?? {}) as Record<string, unknown>;
          return { image: relationIdFromLayout(row.image), caption: row.caption ?? "" };
        }),
      };
    }
    if (block.blockType === "banner") {
      return { ...base, style: data.style ?? "info", content: lexicalFromPlain(String(data.text ?? "")) };
    }
    return { ...base, heading: data.heading, introContent: lexicalFromPlain(String(data.text ?? "")) };
  });
}
