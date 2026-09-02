import { Chip } from "@/components/primitives";
import type { ContentBlock } from "@/domains/types";
import { mediaFileUrl } from "@/lib/media";

export function BlockRenderer({ block }: { block: ContentBlock }) {
  const data = block.data ?? {};
  const imageSrc = mediaFileUrl(data.media ?? data.image);
  if ((block.type === "mediaBlock" || block.type === "image") && imageSrc) {
    return (
      <article className="content-block">
        <Chip>Image</Chip>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageSrc} alt="" style={{ width: "100%", borderRadius: 16, marginTop: 10 }} />
      </article>
    );
  }
  if (block.type === "productCollection") {
    const products = Array.isArray(data.products) ? data.products as Array<{ label?: string; adohiProductId: string }> : [];
    return (
      <article className="content-block">
        <Chip>Products</Chip>
        {data.heading ? <h3>{String(data.heading)}</h3> : null}
        <ul>
          {products.map((item) => (
            <li key={item.adohiProductId}><a href={`/products/${item.adohiProductId}`}>{item.label || "Product"}</a></li>
          ))}
        </ul>
      </article>
    );
  }
  if (block.type === "quote") {
    return (
      <blockquote className="content-block">
        <p>{String(data.quote ?? block.body)}</p>
        {data.attribution ? <cite>{String(data.attribution)}</cite> : null}
      </blockquote>
    );
  }
  if (block.type === "embed" || block.type === "video") {
    return (
      <article className="content-block">
        <Chip>{block.type === "video" ? "Video" : "Embed"}</Chip>
        {data.url ? <p><a href={String(data.url)}>{String(data.url)}</a></p> : null}
      </article>
    );
  }
  if (block.type === "gallery") {
    const items = Array.isArray(data.items) ? data.items as Array<{ image?: unknown; caption?: unknown }> : [];
    return (
      <article className="content-block">
        <Chip>Gallery</Chip>
        {data.heading ? <h3>{String(data.heading)}</h3> : null}
        <div className="media-picker-grid" style={{ marginTop: 10 }}>
          {items.map((item, index) => {
            const src = mediaFileUrl(item.image);
            if (!src) return null;
            return (
              <figure key={`${block.id}-${index}`} className="media-thumb" style={{ aspectRatio: "1" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={String(item.caption ?? "")} />
              </figure>
            );
          })}
        </div>
      </article>
    );
  }
  if (block.type === "event") {
    return (
      <article className="content-block">
        <Chip>Event</Chip>
        {data.title ? <h3>{String(data.title)}</h3> : null}
        {data.href ? <p><a href={String(data.href)}>{String(data.href)}</a></p> : null}
      </article>
    );
  }
  if (block.type === "collection") {
    return (
      <article className="content-block">
        <Chip>Collection</Chip>
        {data.title ? <h3>{String(data.title)}</h3> : null}
        {data.href ? <p><a href={String(data.href)}>{String(data.href)}</a></p> : null}
      </article>
    );
  }
  if (block.type === "cta") {
    return (
      <article className="content-block">
        <Chip>Call to Action</Chip>
        {block.body ? <p>{block.body}</p> : null}
        {data.linkUrl ? <a className="button" href={String(data.linkUrl)}>{String(data.linkLabel ?? "Continue")}</a> : null}
      </article>
    );
  }
  return (
    <article className="content-block">
      <Chip>{labelFor(block.type)}</Chip>
      {block.body ? <p style={{ marginTop: 10 }}>{block.body}</p> : null}
    </article>
  );
}

export function ContentRenderer({ blocks }: { blocks: ContentBlock[] }) {
  if (!blocks.length) {
    return <p>No content yet. Add blocks in the editor to compose this page.</p>;
  }
  return (
    <div>
      {blocks.map((block) => (
        <BlockRenderer key={block.id} block={block} />
      ))}
    </div>
  );
}

function labelFor(type: string): string {
  if (type === "content" || type === "rich-text") return "Rich Text";
  if (type === "hero") return "Hero";
  if (type === "mediaBlock" || type === "image") return "Image";
  if (type === "productCollection" || type === "product-collection") return "Products";
  if (type === "cta") return "Call to Action";
  if (type === "gallery") return "Gallery";
  if (type === "video") return "Video";
  if (type === "quote") return "Quote";
  if (type === "embed") return "Embed";
  if (type === "event") return "Event";
  if (type === "collection") return "Collection";
  if (type === "banner") return "Banner";
  return type;
}
