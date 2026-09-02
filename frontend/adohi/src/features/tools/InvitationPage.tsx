"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, PolicyNote } from "@/components/patterns";
import { Button, EmptyState } from "@/components/primitives";
import { AuthRequiredAction } from "@/components/auth/AuthRequiredAction";
import { useApp } from "@/context/AppProvider";
import { membershipRepository } from "@/repositories/tools";
import type { InvitationResponse } from "@/services/api/types";
import { AdohiApiError } from "@/services/api/errors";
import { resumeCopy } from "@/services/identity/continue";
import { useResumeIntent } from "@/services/identity/use-resume-intent";

type InviteView = InvitationResponse & { alreadyMember?: boolean };

function roleLabel(role?: string) {
  if (!role) return "member";
  return role.toLowerCase();
}

export function InvitationPage({ id }: { id: string }) {
  const app = useApp();
  const [invitation, setInvitation] = useState<InviteView | null>(null);
  const [error, setError] = useState<"invalid" | "network" | null>(null);
  const [done, setDone] = useState<"accepted" | "declined" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void membershipRepository
      .get(id)
      .then((row) => {
        setInvitation(row);
        setError(null);
      })
      .catch((caught) => {
        setError(caught instanceof AdohiApiError && caught.status === 404 ? "invalid" : "network");
      });
  }, [id]);

  const spaceId = invitation?.space?.id ?? invitation?.spaceId;
  const accept = useCallback(() => {
    setBusy(true);
    void membershipRepository
      .accept(id)
      .then(() => {
        setDone("accepted");
        if (spaceId) app.switchSpace(spaceId);
      })
      .catch((caught) => {
        const message = caught instanceof AdohiApiError ? caught.message : "Couldn't accept this invitation.";
        if (caught instanceof AdohiApiError && caught.status === 409 && /expired/i.test(caught.message)) {
          setInvitation((current) => (current ? { ...current, status: "EXPIRED" } : current));
        } else if (caught instanceof AdohiApiError && caught.status === 403) {
          app.toast("This invitation isn't for this account", message);
        } else {
          app.toast("Couldn't accept", message);
        }
      })
      .finally(() => setBusy(false));
  }, [app, id, spaceId]);

  useResumeIntent(
    app.authenticated && invitation?.status === "PENDING" && !done && !busy,
    "accept_invitation",
    () => accept(),
  );

  if (error === "invalid") {
    return (
      <div className="page">
        <EmptyState
          emoji="⌕"
          title="Invitation not found"
          body="This link is invalid or the invitation was removed. Ask the person who invited you for a new link."
        >
          <Link href="/" className="button">Home</Link>
        </EmptyState>
      </div>
    );
  }
  if (error === "network") {
    return (
      <div className="page">
        <EmptyState emoji="◌" title="Couldn't open this invitation" body="Check your connection and try again.">
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </EmptyState>
      </div>
    );
  }
  if (!invitation) {
    return (
      <div className="page">
        <PageHeader kicker="Invitation" title="Opening…" subtitle="Checking this invitation with NestJS." />
      </div>
    );
  }

  const spaceName = invitation.space?.name ?? "this Space";
  const next = `/invitations/${id}`;

  function openSpace() {
    if (spaceId) {
      app.switchSpace(spaceId);
      return;
    }
    window.location.href = "/";
  }

  if (done === "accepted") {
    return (
      <div className="page">
        <EmptyState emoji="✓" title="Invitation accepted" body={`You're now a member of ${spaceName}.`}>
          <Button onClick={openSpace}>Open {spaceName}</Button>
        </EmptyState>
      </div>
    );
  }
  if (done === "declined") {
    return (
      <div className="page">
        <EmptyState emoji="◌" title="Invitation declined" body="Nothing changed in your Spaces.">
          <Link href="/" className="button">Home</Link>
        </EmptyState>
      </div>
    );
  }

  if (invitation.alreadyMember || (app.authenticated && invitation.status === "ACCEPTED")) {
    return (
      <div className="page">
        <EmptyState
          emoji="✓"
          title="You already have access"
          body={`You're already a member of ${spaceName}.`}
        >
          <Button onClick={openSpace}>Open {spaceName}</Button>
        </EmptyState>
      </div>
    );
  }

  if (invitation.status === "EXPIRED") {
    return (
      <div className="page">
        <EmptyState
          emoji="◌"
          title="Invitation expired"
          body={`This invitation to ${spaceName} has expired. Ask the person who invited you for a new one.`}
        >
          <Link href="/" className="button">Home</Link>
        </EmptyState>
      </div>
    );
  }
  if (invitation.status === "CANCELLED") {
    return (
      <div className="page">
        <EmptyState
          emoji="⊘"
          title="Invitation revoked"
          body={`This invitation to ${spaceName} was cancelled. Contact the person who invited you if you still need access.`}
        >
          <Link href="/" className="button">Home</Link>
        </EmptyState>
      </div>
    );
  }
  if (invitation.status === "DECLINED") {
    return (
      <div className="page">
        <EmptyState emoji="◌" title="Invitation declined" body="This invitation was already declined.">
          <Link href="/" className="button">Home</Link>
        </EmptyState>
      </div>
    );
  }
  if (invitation.status === "ACCEPTED") {
    return (
      <div className="page">
        <EmptyState emoji="✓" title="Invitation already accepted" body={`Sign in with the invited account to open ${spaceName}.`}>
          {app.authenticated ? (
            <Button onClick={openSpace}>Open {spaceName}</Button>
          ) : (
            <Button onClick={() => app.signIn(next)}>Sign in</Button>
          )}
        </EmptyState>
      </div>
    );
  }

  if (!app.authenticated) {
    return (
      <div className="page">
        <PageHeader
          kicker="Invitation"
          title={`Join ${spaceName}`}
          subtitle={`You'll be a ${roleLabel(invitation.intendedRole)} after you accept.`}
        />
        <section className="card">
          <p>Expires {new Date(invitation.expiresAt).toLocaleString()}.</p>
          <PolicyNote>The invitation is checked on the server. Your browser cannot choose the Space or role.</PolicyNote>
          <AuthRequiredAction
            intent="accept_invitation"
            next={next}
            spaceName={spaceName}
            actionLabel="Sign in or create account"
          />
        </section>
      </div>
    );
  }

  const pending = invitation.status === "PENDING";
  return (
    <div className="page">
      <PageHeader
        kicker="Invitation"
        title={spaceName}
        subtitle={`Role: ${invitation.intendedRole}. Accepting creates membership through NestJS.`}
      />
      <section className="card">
        <p>Status: {invitation.status}</p>
        <p>Expires {new Date(invitation.expiresAt).toLocaleString()}</p>
        <PolicyNote>The invitation is checked on the server. Your browser cannot choose the Space or role.</PolicyNote>
        {pending ? (
          <div className="card-actions">
            <Button disabled={busy} onClick={() => accept()}>
              {busy ? resumeCopy("accept_invitation") : "Accept"}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void membershipRepository
                  .decline(id)
                  .then(() => setDone("declined"))
                  .catch((caught) => app.toast("Couldn't decline", caught instanceof Error ? caught.message : undefined))
                  .finally(() => setBusy(false));
              }}
            >
              Decline
            </Button>
          </div>
        ) : (
          <p>This invitation can no longer be accepted.</p>
        )}
      </section>
    </div>
  );
}
