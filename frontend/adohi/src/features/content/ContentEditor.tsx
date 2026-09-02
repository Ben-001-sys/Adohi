"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button, Chip, EmptyState, Field, Select, TextArea, TextInput } from "@/components/primitives";
import { ObjectPicker } from "@/components/objects/ObjectPicker";
import { ContentRenderer } from "@/components/content/BlockRenderer";
import { PageHeader, PolicyNote } from "@/components/patterns";
import { useApp } from "@/context/AppProvider";
import { captureRepository, contentRepository, libraryRepository } from "@/repositories/tools";
import type { AdohiContent, AdohiLayoutBlock, ContentMedia, ContentSchema, LibraryItem } from "@/services/api/types";
import { mediaFileUrl, mediaId } from "@/lib/media";

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `b-${Date.now()}`;
}

export function MediaPicker({
  value,
  onChange,
}: {
  value?: string | null;
  onChange: (id: string | null, preview?: ContentMedia) => void;
}) {
  const app = useApp();
  const [items, setItems] = useState<ContentMedia[]>([]);
  const [alt, setAlt] = useState("");
  useEffect(() => {
    void contentRepository.media(app.activeSpace.id).then((response) => setItems(response.items)).catch(() => setItems([]));
  }, [app.activeSpace.id]);

  return (
    <div className="media-picker">
      <div className="media-picker-grid">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`media-thumb ${value === item.id ? "active" : ""}`}
            onClick={() => onChange(item.id, item)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaFileUrl(item.url) ?? item.url} alt={item.alt || item.filename || "Media"} />
          </button>
        ))}
      </div>
      <Field label="Upload">
        <input
          type="file"
          accept="image/*,video/*,.pdf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void contentRepository.upload(file, alt || file.name, app.activeSpace.id).then((item) => {
              setItems((current) => [item, ...current]);
              onChange(item.id, item);
              app.toast("Media uploaded");
            }).catch(() => app.toast("Media upload failed"));
          }}
        />
      </Field>
      <Field label="Alt text">
        <TextInput value={alt} onChange={(event) => setAlt(event.target.value)} placeholder="Describe the file" />
      </Field>
      {value ? <Button variant="ghost" small onClick={() => onChange(null)}>Remove</Button> : null}
    </div>
  );
}

function BlockEditor({
  block,
  schema,
  onChange,
  onRemove,
  onMove,
  onDuplicate,
}: {
  block: AdohiLayoutBlock;
  schema: ContentSchema["blocks"][number] | undefined;
  onChange: (block: AdohiLayoutBlock) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const fields = schema?.fields ?? [{ name: "text", label: "Content", kind: "textarea" }];
  const data = block.data ?? {};
  function setField(name: string, value: unknown) {
    onChange({ ...block, data: { ...data, [name]: value } });
  }
  return (
    <article className="block-card">
      <div className="block-card-head">
        <strong>{schema?.label ?? block.blockType}</strong>
        <div className="card-actions">
          <Button variant="ghost" small onClick={() => onMove(-1)}>Up</Button>
          <Button variant="ghost" small onClick={() => onMove(1)}>Down</Button>
          <Button variant="ghost" small onClick={onDuplicate}>Duplicate</Button>
          <Button variant="ghost" small onClick={onRemove}>Remove</Button>
        </div>
      </div>
      {fields.map((field) => {
        if (field.kind === "richText" || field.kind === "textarea") {
          return (
            <Field key={field.name} label={field.label}>
              <TextArea
                value={String(data[field.name] ?? "")}
                onChange={(event) => setField(field.name, event.target.value)}
                placeholder={field.label}
              />
            </Field>
          );
        }
        if (field.kind === "select") {
          return (
            <Field key={field.name} label={field.label}>
              <Select value={String(data[field.name] ?? field.options?.[0]?.value ?? "")} onChange={(event) => setField(field.name, event.target.value)}>
                {(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </Field>
          );
        }
        if (field.kind === "media") {
          return (
            <Field key={field.name} label={field.label}>
              <MediaPicker value={mediaId(data[field.name])} onChange={(id) => setField(field.name, id)} />
            </Field>
          );
        }
        if (field.kind === "array") {
          const items = (Array.isArray(data[field.name]) ? data[field.name] : []) as Array<Record<string, unknown>>;
          const itemFields = field.itemFields ?? [];
          return (
            <div key={field.name} className="gallery-editor">
              <p className="library-picker-kicker">{field.label}</p>
              {items.map((item, index) => (
                <div key={`${field.name}-${index}`} className="gallery-item">
                  {itemFields.map((itemField) => {
                    if (itemField.kind === "media") {
                      return (
                        <Field key={itemField.name} label={itemField.label}>
                          <MediaPicker
                            value={mediaId(item[itemField.name])}
                            onChange={(id) => {
                              const next = items.map((row, rowIndex) => rowIndex === index ? { ...row, [itemField.name]: id } : row);
                              setField(field.name, next);
                            }}
                          />
                        </Field>
                      );
                    }
                    return (
                      <Field key={itemField.name} label={itemField.label}>
                        <TextInput
                          value={String(item[itemField.name] ?? "")}
                          onChange={(event) => {
                            const value = event.target.value;
                            const next = items.map((row, rowIndex) => rowIndex === index ? { ...row, [itemField.name]: value } : row);
                            setField(field.name, next);
                          }}
                        />
                      </Field>
                    );
                  })}
                  <Button variant="ghost" small onClick={() => setField(field.name, items.filter((_, rowIndex) => rowIndex !== index))}>Remove image</Button>
                </div>
              ))}
              <Button variant="secondary" small onClick={() => setField(field.name, [...items, {}])}>Add image</Button>
            </div>
          );
        }
        if (field.kind === "products") {
          const selected = (Array.isArray(data.products) ? data.products : []) as Array<{ adohiProductId: string; label?: string }>;
          return (
            <div key={field.name}>
              <Field label={field.label}>
                <p>{selected.length ? selected.map((item) => item.label || item.adohiProductId).join(", ") : "No products yet."}</p>
              </Field>
              <Button variant="secondary" small onClick={() => setPicking((value) => !value)}>{picking ? "Hide picker" : "Select products"}</Button>
              {picking ? (
                <ObjectPicker
                  onAdd={(items: LibraryItem[]) => {
                    setField("products", items.map((item) => ({ adohiProductId: item.memberId, label: item.title })));
                    setPicking(false);
                  }}
                  submitLabel="Add products"
                />
              ) : null}
            </div>
          );
        }
        return (
          <Field key={field.name} label={field.label}>
            <TextInput value={String(data[field.name] ?? "")} onChange={(event) => setField(field.name, event.target.value)} placeholder={field.label} />
          </Field>
        );
      })}
    </article>
  );
}

export function ContentEditor({ id }: { id: string }) {
  const app = useApp();
  const [doc, setDoc] = useState<AdohiContent | null>(null);
  const [schema, setSchema] = useState<ContentSchema | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      contentRepository.get(id, app.activeSpace.id),
      contentRepository.schema(app.activeSpace.id),
    ]).then(([next, nextSchema]) => {
      if (cancelled) return;
      setDoc(next);
      setSchema(nextSchema);
    }).catch((caught) => {
      if (!cancelled) setError(caught instanceof Error ? caught.message : "Couldn't load this draft.");
    });
    return () => { cancelled = true; };
  }, [app.activeSpace.id, id]);

  const type = schema?.types.find((item) => item.slug === doc?.type) ?? schema?.types[0];
  const availableBlocks = useMemo(
    () => (type?.blocks ?? []).map((slug) => schema?.blocks.find((item) => item.slug === slug)).filter(Boolean),
    [schema, type],
  );
  const publicHref = doc?.publicUrl || (doc?.state === "published" ? `/read/${id}` : null);

  async function publish() {
    const saved = await persist();
    if (!saved) return;
    setBusy("publish");
    try {
      const published = await contentRepository.publish(id, app.activeSpace.id);
      setDoc(published);
      app.toast("Published", published.publicUrl ? "Open the public page from the sidebar." : undefined);
      void app.refreshSpace();
    } catch {
      app.toast("Publish failed", "You may not have permission, or the content service is unavailable.");
    } finally {
      setBusy(null);
    }
  }

  async function persist(extra?: Partial<AdohiContent>) {
    if (!doc) return null;
    const payload = extra ? { ...doc, ...extra } : doc;
    setBusy("save");
    try {
      const saved = await contentRepository.update(id, {
        title: payload.title,
        slug: payload.slug,
        layout: payload.layout,
        hero: payload.hero,
        meta: payload.meta,
        editorialState: payload.editorialState,
      }, app.activeSpace.id);
      setDoc(saved);
      app.toast("Draft saved");
      void app.refreshSpace();
      return saved;
    } catch {
      app.toast("Save failed", "The draft is still on this screen. Try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  if (error) {
    return <EmptyState emoji="⌕" title="This draft isn't available" body={error}><Link href="/content" className="button">Back</Link></EmptyState>;
  }
  if (!doc || !schema) {
    return <div className="page"><PageHeader kicker="Content" title="Content editor" /><p>Loading…</p></div>;
  }

  const layout = doc.layout ?? [];
  return (
    <div className="page content-editor">
      <PageHeader
        kicker={type?.label ?? doc.type}
        title={doc.title || "Untitled"}
        subtitle="Compose, save a draft, preview, then publish when you're ready."
        actions={<Chip tone={doc.state === "published" ? "public" : "unlisted"}>{doc.editorialState ?? doc.state}</Chip>}
      />
      <div className="editor-toolbar" aria-label="Editor actions">
        {doc.capabilities.edit ? <Button disabled={busy !== null} onClick={() => void persist()}>{busy === "save" ? "Saving…" : "Save draft"}</Button> : null}
        <Button variant="secondary" onClick={() => { setMode("preview"); void persist(); }}>Preview</Button>
        {doc.capabilities.publish ? <Button disabled={busy !== null} onClick={() => void publish()}>{busy === "publish" ? "Publishing…" : "Publish"}</Button> : null}
      </div>
      <div className="editor-layout">
        <section className="card">
          <div className="segmented" role="tablist">
            <button type="button" className={mode === "edit" ? "active" : ""} onClick={() => setMode("edit")}>Edit</button>
            <button type="button" className={mode === "preview" ? "active" : ""} onClick={() => { setMode("preview"); void persist(); }}>Preview</button>
          </div>
          {mode === "preview" ? (
            <>
              {mediaFileUrl(doc.hero) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaFileUrl(doc.hero) ?? ""} alt="" style={{ width: "100%", borderRadius: 16, marginBottom: 16 }} />
              ) : null}
              <ContentRenderer
                blocks={layout.map((block) => ({
                  id: block.id,
                  type: block.blockType,
                  body: String(block.data?.text ?? block.data?.quote ?? ""),
                  data: block.data,
                }))}
              />
            </>
          ) : (
            <>
              <Field label="Title">
                <TextInput value={doc.title} onChange={(event) => setDoc({ ...doc, title: event.target.value })} />
              </Field>
              <Field label="Slug">
                <TextInput value={doc.slug ?? ""} onChange={(event) => setDoc({ ...doc, slug: event.target.value })} placeholder="url-name" />
              </Field>
              {type?.fields.some((field) => field.name === "hero" && field.kind === "media") ? (
                <Field label="Hero image">
                  <MediaPicker value={mediaId(doc.hero)} onChange={(id) => setDoc({ ...doc, hero: id })} />
                </Field>
              ) : null}
              <h3>Blocks</h3>
              {layout.map((block, index) => (
                <BlockEditor
                  key={block.id}
                  block={block}
                  schema={schema.blocks.find((item) => item.slug === block.blockType)}
                  onChange={(next) => setDoc({ ...doc, layout: layout.map((item) => item.id === next.id ? next : item) })}
                  onRemove={() => setDoc({ ...doc, layout: layout.filter((item) => item.id !== block.id) })}
                  onDuplicate={() => setDoc({
                    ...doc,
                    layout: [
                      ...layout.slice(0, index + 1),
                      { ...block, id: newId(), data: { ...(block.data ?? {}) } },
                      ...layout.slice(index + 1),
                    ],
                  })}
                  onMove={(dir) => {
                    const next = [...layout];
                    const swap = index + dir;
                    if (swap < 0 || swap >= next.length) return;
                    [next[index], next[swap]] = [next[swap], next[index]];
                    setDoc({ ...doc, layout: next });
                  }}
                />
              ))}
              <div className="add-block">
                <p className="library-picker-kicker">Add block</p>
                <div className="card-actions" style={{ flexWrap: "wrap" }}>
                  {availableBlocks.map((block) => (
                    <Button
                      key={block!.slug}
                      variant="ghost"
                      small
                      onClick={() => setDoc({
                        ...doc,
                        layout: [...layout, { id: newId(), blockType: block!.slug, data: {} }],
                      })}
                    >
                      {block!.label}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
        <aside className="card editor-aside">
          <h3>SEO</h3>
          <Field label="SEO title">
            <TextInput value={doc.meta?.title ?? ""} onChange={(event) => setDoc({ ...doc, meta: { ...doc.meta, title: event.target.value } })} />
          </Field>
          <Field label="SEO description">
            <TextArea value={doc.meta?.description ?? ""} onChange={(event) => setDoc({ ...doc, meta: { ...doc.meta, description: event.target.value } })} />
          </Field>
          <h3>Workflow</h3>
          <Select
            value={doc.editorialState ?? "draft"}
            onChange={(event) => setDoc({ ...doc, editorialState: event.target.value })}
            disabled={!doc.capabilities.edit}
          >
            {(type?.workflow ?? ["draft", "review", "published"]).map((state) => (
              <option key={state} value={state}>{state}</option>
            ))}
          </Select>
          <Versions id={id} />
          <PolicyNote>
            {doc.capabilities.publish
              ? "Draft stays private until you publish. Preview uses the same layout as the public page."
              : "You can edit and preview drafts. Publishing requires a separate permission."}
          </PolicyNote>
          {publicHref ? (
            <div className="publish-url">
              <strong>Public URL</strong>
              <Link href={`/read/${id}`}>{publicHref}</Link>
            </div>
          ) : (
            <p className="library-picker-kicker">A public URL appears after publish.</p>
          )}
          <div className="card-actions" style={{ flexWrap: "wrap" }}>
            {doc.capabilities.edit ? <Button disabled={busy !== null} onClick={() => void persist()}>{busy === "save" ? "Saving…" : "Save draft"}</Button> : null}
            {doc.capabilities.publish ? <Button variant="secondary" disabled={busy !== null} onClick={() => void publish()}>{busy === "publish" ? "Publishing…" : "Publish"}</Button> : null}
            {doc.capabilities.publish && doc.state === "published" ? <Button variant="ghost" onClick={() => void app.unpublishContent(id)}>Unpublish</Button> : null}
            {doc.capabilities.edit ? <Button variant="ghost" onClick={() => void contentRepository.duplicate(id, app.activeSpace.id).then((copy) => { app.toast("Duplicated"); void app.refreshSpace(); window.location.href = `/content/${copy.id}`; })}>Duplicate document</Button> : null}
            {publicHref ? <Link href={`/read/${id}`} className="button ghost">View public page</Link> : <span className="button ghost" aria-disabled="true">Preview unpublished only in the editor</span>}
          </div>
          <h3>Use in Adohi</h3>
          <div className="card-actions" style={{ flexWrap: "wrap" }}>
            <Button variant="ghost" small onClick={() => void captureRepository.create({ objectType: "content", source: "adohi", externalId: id, title: doc.title }, app.activeSpace.id).then(() => { app.toast("Saved"); void app.refreshSpace(); })}>Save</Button>
            <Button variant="ghost" small onClick={() => app.shareObject("content", id)}>Share</Button>
            <Button variant="ghost" small onClick={() => {
              const collection = app.collections[0];
              if (!collection) {
                app.toast("Create a collection first");
                return;
              }
              void libraryRepository.attach({
                targetType: "collection",
                targetId: collection.id,
                items: [{ memberType: "external_reference", memberId: id, title: doc.title }],
              }, app.activeSpace.id).then(() => { app.toast("Added to collection"); void app.refreshSpace(); });
            }}>Add to collection</Button>
            <Link href="/create/plan" className="button ghost small">Add to plan</Link>
            <Link href="/create/list" className="button ghost small">Add to list</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Versions({ id }: { id: string }) {
  const app = useApp();
  const [items, setItems] = useState<Array<{ id: string; updatedAt: string; title?: string }>>([]);
  useEffect(() => {
    void contentRepository.versions(id, app.activeSpace.id).then((response) => setItems(response.items)).catch(() => setItems([]));
  }, [app.activeSpace.id, id]);
  if (!items.length) return null;
  return (
    <div>
      <h3>Versions</h3>
      {items.slice(0, 8).map((item) => (
        <p key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span>{item.title ?? "Revision"} · {new Date(item.updatedAt).toLocaleString()}</span>
          <Button variant="ghost" small onClick={() => void contentRepository.restore(id, item.id, app.activeSpace.id).then(() => window.location.reload())}>Restore</Button>
        </p>
      ))}
    </div>
  );
}
