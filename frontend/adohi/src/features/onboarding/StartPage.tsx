"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/patterns";
import { Button } from "@/components/primitives";
import { useApp } from "@/context/AppProvider";
import {
  entryContextFromPath,
  isHomeLikePath,
  onboardingCopy,
  sanitizeContinuePath,
} from "@/services/identity/continue";

export function StartPage() {
  const app = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const next = sanitizeContinuePath(params.get("next"));
  const copy = useMemo(() => onboardingCopy(entryContextFromPath(next)), [next]);
  const stay = copy.primaryHref || (isHomeLikePath(next) ? "/" : next);

  async function finish(href: string) {
    if (busy) return;
    setBusy(true);
    await app.completeOnboarding();
    router.replace(href);
  }

  if (app.dataMode === "live" && app.authenticated && app.onboardingCompleted) {
    return (
      <div className="page">
        <PageHeader kicker="Welcome" title="You're set" subtitle="Continue wherever you were going." />
        <div className="card-actions">
          <Link href={stay} className="button">Continue</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page start-page">
      <PageHeader kicker={copy.kicker} title={copy.title} subtitle={copy.body} />
      <section className="card" style={{ maxWidth: 560 }}>
        <p>This is a first-run welcome, not a questionnaire. You can change Spaces later.</p>
        <div className="card-actions">
          <Button disabled={busy} onClick={() => void finish(stay)}>
            {busy ? "Continuing…" : copy.primary}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void finish(copy.secondaryHref)}>
            {copy.secondary}
          </Button>
        </div>
      </section>
    </div>
  );
}
