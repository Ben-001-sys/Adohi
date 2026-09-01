export type ContentFieldKind =
  | "text"
  | "textarea"
  | "url"
  | "select"
  | "richText"
  | "media"
  | "products"
  | "array";

export type ContentFieldSchema = {
  name: string;
  label: string;
  kind: ContentFieldKind;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
  itemFields?: ContentFieldSchema[];
};

export type ContentBlockSchema = {
  slug: string;
  label: string;
  description: string;
  fields: ContentFieldSchema[];
};

export type ContentTypeSchema = {
  slug: string;
  label: string;
  description: string;
  collection: "articles" | "pages";
  workflow: string[];
  fields: ContentFieldSchema[];
  blocks: string[];
};

export const CONTENT_BLOCKS: Record<string, ContentBlockSchema> = {
  content: {
    slug: "content",
    label: "Rich Text",
    description: "Written columns.",
    fields: [{ name: "text", label: "Body", kind: "richText", required: true }],
  },
  mediaBlock: {
    slug: "mediaBlock",
    label: "Image",
    description: "A single image from your media library.",
    fields: [{ name: "media", label: "Image", kind: "media", required: true }],
  },
  gallery: {
    slug: "gallery",
    label: "Gallery",
    description: "Several images.",
    fields: [
      { name: "heading", label: "Heading", kind: "text" },
      {
        name: "items",
        label: "Images",
        kind: "array",
        itemFields: [
          { name: "image", label: "Image", kind: "media", required: true },
          { name: "caption", label: "Caption", kind: "text" },
        ],
      },
    ],
  },
  video: {
    slug: "video",
    label: "Video",
    description: "A video URL.",
    fields: [
      { name: "url", label: "URL", kind: "url", required: true },
      { name: "caption", label: "Caption", kind: "text" },
    ],
  },
  cta: {
    slug: "cta",
    label: "Call to Action",
    description: "A prompt with a link.",
    fields: [
      { name: "text", label: "Message", kind: "richText" },
      { name: "linkLabel", label: "Button label", kind: "text" },
      { name: "linkUrl", label: "Button URL", kind: "url" },
    ],
  },
  quote: {
    slug: "quote",
    label: "Quote",
    description: "A pull quote.",
    fields: [
      { name: "quote", label: "Quote", kind: "textarea", required: true },
      { name: "attribution", label: "Attribution", kind: "text" },
    ],
  },
  embed: {
    slug: "embed",
    label: "Embed",
    description: "An external URL.",
    fields: [
      { name: "url", label: "URL", kind: "url", required: true },
      { name: "caption", label: "Caption", kind: "text" },
    ],
  },
  productCollection: {
    slug: "productCollection",
    label: "Product Collection",
    description: "References to Vendure products via Adohi.",
    fields: [
      { name: "heading", label: "Heading", kind: "text" },
      { name: "products", label: "Products", kind: "products" },
    ],
  },
  banner: {
    slug: "banner",
    label: "Banner",
    description: "A status banner.",
    fields: [
      {
        name: "style",
        label: "Style",
        kind: "select",
        options: [
          { label: "Info", value: "info" },
          { label: "Warning", value: "warning" },
          { label: "Error", value: "error" },
          { label: "Success", value: "success" },
        ],
      },
      { name: "text", label: "Message", kind: "richText", required: true },
    ],
  },
  archive: {
    slug: "archive",
    label: "Archive",
    description: "A list of related entries.",
    fields: [{ name: "introContent", label: "Introduction", kind: "richText" }],
  },
  carousel: {
    slug: "carousel",
    label: "Carousel",
    description: "A rotating set of items.",
    fields: [{ name: "heading", label: "Heading", kind: "text" }],
  },
  threeItemGrid: {
    slug: "threeItemGrid",
    label: "Three-item grid",
    description: "Three featured items.",
    fields: [{ name: "heading", label: "Heading", kind: "text" }],
  },
  formBlock: {
    slug: "formBlock",
    label: "Form",
    description: "An embedded form.",
    fields: [{ name: "heading", label: "Heading", kind: "text" }],
  },
};

const SHARED_FIELDS: ContentFieldSchema[] = [
  { name: "title", label: "Title", kind: "text", required: true },
  { name: "slug", label: "Slug", kind: "text" },
  { name: "metaTitle", label: "SEO title", kind: "text" },
  { name: "metaDescription", label: "SEO description", kind: "textarea" },
];

export const CONTENT_TYPES: ContentTypeSchema[] = [
  {
    slug: "article",
    label: "Article",
    description: "A long-form piece, guide or post.",
    collection: "articles",
    workflow: ["draft", "review", "published"],
    fields: [...SHARED_FIELDS, { name: "hero", label: "Hero image", kind: "media" }],
    blocks: ["content", "mediaBlock", "gallery", "video", "cta", "quote", "embed", "productCollection"],
  },
  {
    slug: "page",
    label: "Page",
    description: "A landing or collection page.",
    collection: "pages",
    workflow: ["draft", "review", "published"],
    fields: SHARED_FIELDS,
    blocks: [
      "content",
      "mediaBlock",
      "gallery",
      "video",
      "cta",
      "quote",
      "embed",
      "productCollection",
      "banner",
      "archive",
      "carousel",
      "threeItemGrid",
      "formBlock",
    ],
  },
];

export function contentSchema() {
  return {
    types: CONTENT_TYPES,
    blocks: CONTENT_TYPES.reduce<ContentBlockSchema[]>((list, type) => {
      for (const slug of type.blocks) {
        const block = CONTENT_BLOCKS[slug];
        if (block && !list.some((item) => item.slug === slug)) {
          list.push(block);
        }
      }
      return list;
    }, []),
    workflow: ["draft", "review", "published"],
  };
}

export function normalizeContentType(type: string): "article" | "page" {
  if (type === "page" || type === "landing" || type === "collection-page") {
    return "page";
  }
  return "article";
}
