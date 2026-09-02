"use client";

import { Button } from "@/components/primitives";
import { PolicyNote } from "@/components/patterns";
import { useApp } from "@/context/AppProvider";
import { continueCopy, type ContinueIntent } from "@/services/identity/continue";

export function AuthRequiredAction({
  intent,
  next,
  objectTitle,
  spaceName,
  actionLabel,
}: {
  intent: ContinueIntent;
  next: string;
  objectTitle?: string;
  spaceName?: string;
  actionLabel?: string;
}) {
  const app = useApp();
  const copy = continueCopy(intent, { objectTitle, spaceName });
  return (
    <div>
      <PolicyNote>
        <strong>{copy.title}</strong>
        <br />
        {copy.body}
      </PolicyNote>
      <div className="card-actions">
        <Button onClick={() => app.signIn(next, intent)}>{actionLabel ?? "Continue"}</Button>
      </div>
    </div>
  );
}
