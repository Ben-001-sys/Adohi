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
  event: {
    slug: "event",
    label: "Event",
    description: "A reference to an Adohi Event. Does not copy event data.",
    fields: [
      { name: "title", label: "Title", kind: "text" },
      { name: "href", label: "Event URL", kind: "url", required: true },
    ],
  },
  collection: {
    slug: "collection",
    label: "Collection",
    description: "A reference to an Adohi collection. Payload does not own collections.",
    fields: [
      { name: "title", label: "Title", kind: "text" },
      { name: "href", label: "Collection URL", kind: "url", required: true },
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
    blocks: ["content", "mediaBlock", "gallery", "video", "cta", "quote", "embed", "productCollection", "event", "collection"],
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
      "event",
      "collection",
      "banner",
      "archive",
      "carousel",
      "threeItemGrid",
      "formBlock",
    ],
  },
];

export type ContentTemplateSchema = {
  slug: string;
  type: string;
  persistAs: "article" | "page";
  label: string;
  description: string;
  layout: Array<{ blockType: string; data: Record<string, unknown> }>;
};

export type ContentTypePresentation = {
  slug: string;
  persistAs: "article" | "page";
  label: string;
  description: string;
  templates: string[];
};

export const CONTENT_TYPE_PRESENTATION: ContentTypePresentation[] = [
  {
    slug: "article",
    persistAs: "article",
    label: "Article",
    description: "A post, guide, or announcement.",
    templates: ["article-blank", "article-standard", "article-announcement"],
  },
  {
    slug: "page",
    persistAs: "page",
    label: "Page",
    description: "A page in this Space.",
    templates: ["page-blank", "page-about", "page-marketing"],
  },
  {
    slug: "landing",
    persistAs: "page",
    label: "Landing Page",
    description: "A focused page for a product, creator, or campaign.",
    templates: ["landing-product", "landing-creator", "landing-campaign"],
  },
  {
    slug: "collection-page",
    persistAs: "page",
    label: "Collection Page",
    description: "A public page built around a collection.",
    templates: ["collection-page"],
  },
];

export const CONTENT_TEMPLATES: ContentTemplateSchema[] = [
  {
    slug: "article-blank",
    type: "article",
    persistAs: "article",
    label: "Blank Article",
    description: "Title and empty canvas.",
    layout: [],
  },
  {
    slug: "article-standard",
    type: "article",
    persistAs: "article",
    label: "Standard Post",
    description: "Opening with written body.",
    layout: [
      { blockType: "content", data: { text: "" } },
    ],
  },
  {
    slug: "article-announcement",
    type: "article",
    persistAs: "article",
    label: "Announcement",
    description: "Short notice with a call to action.",
    layout: [
      { blockType: "content", data: { text: "" } },
      { blockType: "cta", data: {} },
    ],
  },
  {
    slug: "page-blank",
    type: "page",
    persistAs: "page",
    label: "Blank Page",
    description: "Start from an empty page.",
    layout: [{ blockType: "content", data: { text: "" } }],
  },
  {
    slug: "page-about",
    type: "page",
    persistAs: "page",
    label: "About Page",
    description: "Written intro.",
    layout: [
      { blockType: "content", data: { text: "" } },
    ],
  },
  {
    slug: "page-marketing",
    type: "page",
    persistAs: "page",
    label: "Marketing Page",
    description: "Message and a call to action.",
    layout: [
      { blockType: "content", data: { text: "" } },
      { blockType: "cta", data: {} },
    ],
  },
  {
    slug: "landing-product",
    type: "landing",
    persistAs: "page",
    label: "Product Landing",
    description: "Introduce a product and link to it.",
    layout: [
      { blockType: "content", data: { text: "" } },
      { blockType: "productCollection", data: { heading: "Featured", products: [] } },
      { blockType: "cta", data: {} },
    ],
  },
  {
    slug: "landing-creator",
    type: "landing",
    persistAs: "page",
    label: "Creator Landing",
    description: "A public intro for a creator Space.",
    layout: [
      { blockType: "content", data: { text: "" } },
      { blockType: "cta", data: {} },
    ],
  },
  {
    slug: "landing-campaign",
    type: "landing",
    persistAs: "page",
    label: "Campaign Landing",
    description: "A focused campaign page.",
    layout: [
      { blockType: "banner", data: { style: "info", text: "" } },
      { blockType: "content", data: { text: "" } },
      { blockType: "cta", data: {} },
    ],
  },
  {
    slug: "collection-page",
    type: "collection-page",
    persistAs: "page",
    label: "Collection Page",
    description: "Present an Adohi collection on a public page.",
    layout: [
      { blockType: "content", data: { text: "" } },
    ],
  },
];

export function contentSchema() {
  return {
    types: CONTENT_TYPES,
    presentation: CONTENT_TYPE_PRESENTATION,
    templates: CONTENT_TEMPLATES,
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
