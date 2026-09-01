"use client";

import { useEffect, useState } from "react";
import { ContentRenderer } from "@/components/content/BlockRenderer";
import { PageHeader, PolicyNote } from "@/components/patterns";
import { EmptyState } from "@/components/primitives";
import { contentRepository } from "@/repositories/tools";
import type { AdohiContent } from "@/services/api/types";

export function PublishedContentPage({ id }: { id: string }) {
  const [doc, setDoc] = useState<AdohiContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void contentRepository.published(id).then(setDoc).catch(() => setError("This page isn't published."));
  }, [id]);
  if (error) {
    return <EmptyState emoji="⌕" title={error} body="Only published documents are public." />;
  }
  if (!doc) {
    return <div className="page"><PageHeader kicker="Published" title="Opening…" /></div>;
  }
  return (
    <div className="page">
      <PageHeader kicker={doc.type} title={doc.title} subtitle={doc.meta?.description ?? "Published with Adohi."} />
      <article className="card">
        <ContentRenderer
          blocks={(doc.layout ?? []).map((block) => ({
            id: block.id,
            type: block.blockType,
            body: String(block.data?.text ?? block.data?.quote ?? ""),
            data: block.data,
          }))}
        />
      </article>
      <PolicyNote>This is the published representation from the content service. Payload remains the document store.</PolicyNote>
    </div>
  );
}
