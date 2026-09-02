"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent } from "react";
import { Button, Chip } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { formatApproximate, formatCharge } from "@/domains/money";
import type { Product } from "@/domains/types";
import { useApp } from "@/context/AppProvider";

export function ProductCard({ product }: { product: Product }) {
  const { saved, toggleSaved } = useApp();
  const router = useRouter();
  const isSaved = saved.includes(product.id);

  const openProduct = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    router.push(`/products/${product.id}`);
  };

  const openProductWithKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if ((event.target as HTMLElement).closest("a, button")) return;
    event.preventDefault();
    router.push(`/products/${product.id}`);
  };

  return (
    <article
      className="card interactive saved-product-card"
      role="link"
      tabIndex={0}
      onClick={openProduct}
      onKeyDown={openProductWithKeyboard}
      aria-label={`View ${product.title}`}
    >
      <div className="object-thumb" style={{ width: "100%", height: 150, marginBottom: 14, overflow: "hidden" }}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <NavIcon glyph={product.icon} size={64} className="i8-icon" />
        )}
      </div>
      <Chip tone={product.verified ? "verified" : undefined}>
        {product.verified ? "✓ Verified seller" : product.state}
      </Chip>
      <h3 style={{ marginTop: 10 }}>{product.title}</h3>
      <p>{product.seller}</p>
      <p className="price" style={{ fontSize: 21, marginTop: 10 }}>
        {formatCharge(product.price)}
        <small>{formatApproximate(product.displayEstimate)}</small>
      </p>
      <div className="card-actions">
        <Link href={`/products/${product.id}`} className="button secondary small">View</Link>
        <Button variant="ghost" small onClick={() => toggleSaved(product.id)}>
          {isSaved ? "Saved ✓" : "Save"}
        </Button>
      </div>
    </article>
  );
}
