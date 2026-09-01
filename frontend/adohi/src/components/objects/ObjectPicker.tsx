"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Field, TextInput } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { useApp } from "@/context/AppProvider";
import { PRODUCTS } from "@/fixtures/ama";
import { libraryRepository } from "@/repositories/tools";
import type { LibraryItem } from "@/services/api/types";

export function ObjectPicker({
  selected,
  onChange,
  onAdd,
  submitLabel = "Add selected",
}: {
  selected?: LibraryItem[];
  onChange?: (items: LibraryItem[]) => void;
  onAdd?: (items: LibraryItem[]) => void;
  submitLabel?: string;
}) {
  const app = useApp();
  const live = app.dataMode === "live";
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [picked, setPicked] = useState<LibraryItem[]>(selected ?? []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selected) setPicked(selected);
  }, [selected]);

  useEffect(() => {
    if (!live || !app.authenticated) {
      const local: LibraryItem[] = [
        ...app.savedItems.map((item) => ({
          id: item.objectType === "product" && item.externalId ? `product:${item.externalId}` : `saved:${item.id}`,
          title: item.title,
          subtitle: item.objectType === "product" ? "Saved product" : "Saved",
          memberType: (item.objectType === "product" && item.externalId ? "external_reference" : "saved_item") as LibraryItem["memberType"],
          memberId: item.objectType === "product" && item.externalId ? item.externalId : item.id,
          href: item.objectType === "product" && item.externalId ? `/products/${item.externalId}` : "/saved",
          imageUrl: typeof item.metadata?.imageUrl === "string" ? item.metadata.imageUrl : null,
          reasons: ["saved"],
        })),
        ...PRODUCTS.filter((product) => app.saved.includes(product.id)).map((product) => ({
          id: `product:${product.id}`,
          title: product.title,
          subtitle: "Saved product",
          memberType: "external_reference" as LibraryItem["memberType"],
          memberId: product.id,
          href: `/products/${product.id}`,
          imageUrl: product.imageUrl ?? null,
          reasons: ["saved"],
        })),
        ...app.ownedItems.map((item) => ({
          id: `owned:${item.id}`,
          title: item.title,
          subtitle: "Purchased",
          memberType: "external_reference" as LibraryItem["memberType"],
          memberId: typeof item.metadata.adohiProductId === "string" ? item.metadata.adohiProductId : item.id,
          href: "/remember",
          reasons: ["purchased"],
        })),
      ];
      const needle = query.trim().toLowerCase();
      setItems(local.filter((item, index, all) => all.findIndex((row) => row.id === item.id) === index && (!needle || item.title.toLowerCase().includes(needle))));
      return;
    }
    setLoading(true);
    const handle = window.setTimeout(() => {
      void libraryRepository
        .list(app.activeSpace.id, query)
        .then((response) => setItems(response.items))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(handle);
  }, [app.activeSpace.id, app.authenticated, app.ownedItems, app.saved, app.savedItems, live, query]);

  const current = selected ?? picked;
  const selectedIds = useMemo(() => new Set(current.map((item) => item.memberId)), [current]);

  function toggle(item: LibraryItem) {
    const next = selectedIds.has(item.memberId)
      ? current.filter((row) => row.memberId !== item.memberId)
      : [...current, item];
    if (onChange) onChange(next);
    else setPicked(next);
  }

  function submit() {
    onAdd?.(current);
  }

  return (
    <div className="library-picker">
      <Field label="Add items" hint="Products you saved, compared, planned, purchased or added to cart — plus other things in this Space.">
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search your Adohi…"
          aria-label="Search your Adohi"
        />
      </Field>
      <p className="library-picker-kicker">Recent</p>
      {loading ? <p>Loading…</p> : null}
      {!loading && !items.length ? <p>Nothing to add yet. Save a product or capture something first.</p> : null}
      <div className="library-picker-list">
        {items.map((item) => {
          const checked = selectedIds.has(item.memberId);
          return (
            <label key={item.id} className={`library-picker-row ${checked ? "active" : ""}`}>
              <input type="checkbox" checked={checked} onChange={() => toggle(item)} />
              <span className="library-picker-icon" aria-hidden="true">
                <NavIcon glyph={item.reasons.includes("purchased") ? "archive" : item.reasons.includes("saved") ? "heart" : "package"} size={18} />
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </span>
            </label>
          );
        })}
      </div>
      {onAdd ? (
        <div className="card-actions">
          <Button disabled={!current.length} onClick={submit}>{submitLabel}</Button>
        </div>
      ) : null}
    </div>
  );
}
