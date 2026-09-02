"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/patterns";
import { Button, EmptyState, Field, TextInput } from "@/components/primitives";
import { useApp } from "@/context/AppProvider";
import { contentRepository } from "@/repositories/tools";
import { AdohiApiError } from "@/services/api/errors";
import type { AdohiLayoutBlock, ContentSchema } from "@/services/api/types";

type Presentation = {
  slug: string;
  persistAs: string;
  label: string;
  description: string;
  templates: string[];
};

type Template = {
  slug: string;
  type: string;
  persistAs: string;
  label: string;
  description: string;
  layout: Array<{ blockType: string; data?: Record<string, unknown> }>;
};

const FALLBACK_PRESENTATION: Presentation[] = [
  { slug: "article", persistAs: "article", label: "Article", description: "A post, guide, or announcement.", templates: ["article-blank", "article-standard", "article-announcement"] },
  { slug: "page", persistAs: "page", label: "Page", description: "A page in this Space.", templates: ["page-blank", "page-about", "page-marketing"] },
  { slug: "landing", persistAs: "page", label: "Landing Page", description: "A focused page for a product, creator, or campaign.", templates: ["landing-product", "landing-creator", "landing-campaign"] },
  { slug: "collection-page", persistAs: "page", label: "Collection Page", description: "A public page built around a collection.", templates: ["collection-page"] },
];

const FALLBACK_TEMPLATES: Template[] = [
  { slug: "article-blank", type: "article", persistAs: "article", label: "Blank Article", description: "Title and empty canvas.", layout: [] },
  { slug: "article-standard", type: "article", persistAs: "article", label: "Standard Post", description: "Opening plus written body.", layout: [{ blockType: "content", data: {} }] },
  { slug: "article-announcement", type: "article", persistAs: "article", label: "Announcement", description: "Short notice with a call to action.", layout: [{ blockType: "content", data: {} }, { blockType: "cta", data: {} }] },
  { slug: "page-blank", type: "page", persistAs: "page", label: "Blank Page", description: "Start from an empty page.", layout: [{ blockType: "content", data: {} }] },
  { slug: "page-about", type: "page", persistAs: "page", label: "About Page", description: "Written intro.", layout: [{ blockType: "content", data: {} }] },
  { slug: "page-marketing", type: "page", persistAs: "page", label: "Marketing Page", description: "Message and a call to action.", layout: [{ blockType: "content", data: {} }, { blockType: "cta", data: {} }] },
  { slug: "landing-product", type: "landing", persistAs: "page", label: "Product Landing", description: "Introduce a product and link to it.", layout: [{ blockType: "content", data: {} }, { blockType: "productCollection", data: { heading: "Featured", products: [] } }, { blockType: "cta", data: {} }] },
  { slug: "landing-creator", type: "landing", persistAs: "page", label: "Creator Landing", description: "A public intro for a creator Space.", layout: [{ blockType: "content", data: {} }, { blockType: "cta", data: {} }] },
  { slug: "landing-campaign", type: "landing", persistAs: "page", label: "Campaign Landing", description: "A focused campaign page.", layout: [{ blockType: "banner", data: { style: "info", text: "" } }, { blockType: "content", data: {} }, { blockType: "cta", data: {} }] },
  { slug: "collection-page", type: "collection-page", persistAs: "page", label: "Collection Page", description: "Present an Adohi collection on a public page.", layout: [{ blockType: "content", data: {} }] },
];

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `b-${Date.now()}`;
}

export function CreateContentChooser({ initial }: { initial: string }) {
  const app = useApp();
  const router = useRouter();
  const [schema, setSchema] = useState<ContentSchema | null>(null);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState(initial === "page" ? "page" : initial === "landing" ? "landing" : initial === "collection-page" ? "collection-page" : "article");
  const [template, setTemplate] = useState<string>("");
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    void contentRepository.schema(app.activeSpace.id)
      .then((next) => {
        setSchema(next);
        setSchemaError(null);
      })
      .catch(() => {
        setSchema(null);
        setSchemaError("Content types aren't available right now.");
      });
  }, [app.activeSpace.id]);

  const presentation = schema?.presentation?.length ? schema.presentation : FALLBACK_PRESENTATION;
  const templates = schema?.templates?.length ? schema.templates : FALLBACK_TEMPLATES;
  const selectedType = presentation.find((item) => item.slug === type) ?? presentation[0];
  const typeTemplates = useMemo(
    () => templates.filter((item) => selectedType?.templates.includes(item.slug) || item.type === selectedType?.slug),
    [templates, selectedType],
  );
  const selectedTemplate = typeTemplates.find((item) => item.slug === template) ?? typeTemplates[0];

  useEffect(() => {
    if (!selectedTemplate) return;
    setTemplate(selectedTemplate.slug);
  }, [selectedTemplate]);

  if (!app.can("content.manage")) {
    return (
      <div className="page">
        <EmptyState emoji="⊘" title="You can't create content here" body="This Space requires permission to create content.">
          <Link href="/content" className="button">Back</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader kicker="Create" title="Create content" subtitle="Choose a type and a starting layout. You can change blocks in the editor." />
      <section className="card" style={{ maxWidth: 720 }}>
        {schemaError ? <p className="library-picker-kicker">{schemaError} Using built-in types.</p> : null}
        {!schema && !schemaError ? <p>Loading content types…</p> : null}
        <Field label="Title">
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Name this piece" />
        </Field>
        <p className="library-picker-kicker">Choose what you are creating</p>
        <div className="create-type-grid">
          {presentation.map((item) => (
            <button
              key={item.slug}
              type="button"
              className={`create-type ${type === item.slug ? "active" : ""}`}
              onClick={() => {
                setType(item.slug);
                setTemplate(item.templates[0] ?? "");
              }}
            >
              <strong>{item.label}</strong>
              <span>{item.description}</span>
            </button>
          ))}
        </div>
        <p className="library-picker-kicker">Template</p>
        {typeTemplates.length ? (
          <div className="create-type-grid">
            {typeTemplates.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={`create-type ${selectedTemplate?.slug === item.slug ? "active" : ""}`}
                onClick={() => setTemplate(item.slug)}
              >
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </button>
            ))}
          </div>
        ) : (
          <p>No templates for this type. A blank document will be created.</p>
        )}
        <div className="card-actions">
          <Button
            disabled={opening}
            onClick={() => {
              if (!title.trim()) {
                app.toast("Add a title");
                return;
              }
              if (opening) return;
              setOpening(true);
              const layout: AdohiLayoutBlock[] = (selectedTemplate?.layout ?? []).map((block) => ({
                id: newId(),
                blockType: block.blockType,
                data: block.data ?? {},
              }));
              void contentRepository.create({
                type: selectedType?.persistAs ?? type,
                title: title.trim(),
                layout,
              }, app.activeSpace.id).then((row) => {
                void app.refreshSpace();
                router.push(`/content/${row.id}`);
              }).catch((caught) => {
                setOpening(false);
                app.toast("Couldn't create that", caught instanceof AdohiApiError || caught instanceof Error ? caught.message : undefined);
              });
            }}
          >
            {opening ? "Opening…" : "Open editor"}
          </Button>
          <Link href="/content" className="button secondary">Cancel</Link>
        </div>
      </section>
    </div>
  );
}
