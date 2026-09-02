"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { continueCopy, parseContinue, resumeCopy } from "@/services/identity/continue";
import { ObjectRow, PageHeader, PolicyNote, SectionHead } from "@/components/patterns";
import { Button, Chip, EmptyState, Field, TextArea, TextInput } from "@/components/primitives";
import { ActionRow } from "@/components/objects/ActionRow";
import { ObjectPicker } from "@/components/objects/ObjectPicker";
import { AuthRequiredAction } from "@/components/auth/AuthRequiredAction";
import { useApp } from "@/context/AppProvider";
import { ContentRenderer } from "@/components/content/BlockRenderer";
import { captureRepository, decisionRepository, libraryRepository, listRepository, noteRepository, ownedRepository, shareRepository, taskRepository } from "@/repositories/tools";
import type { PublicShareResponse } from "@/services/api/types";
import { AdohiApiError } from "@/services/api/errors";
import { useResumeIntent } from "@/services/identity/use-resume-intent";

export function LoginPage() {
  const app = useApp();
  const [subject, setSubject] = useState("alice");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("/");
  const [error, setError] = useState<string | null>(null);
  const [copy, setCopy] = useState(continueCopy(null));
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const parsed = parseContinue(params.get("next"));
    setNext(parsed.path);
    setCopy(continueCopy(parsed.intent));
    setError(params.get("error"));
  }, []);

  async function localSignIn() {
    setBusy(true);
    const response = await fetch("/auth/dev", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, name: subject, next }),
    });
    setBusy(false);
    if (!response.ok) {
      app.toast("Sign-in failed", "Local sign-in is only available in development.");
      return;
    }
    const body = (await response.json()) as { next?: string };
    window.location.href = body.next ?? next;
  }

  return (
    <div className="page">
      <PageHeader kicker="Welcome" title="Sign in to Adohi" subtitle={copy.body} />
      <section className="card" style={{ maxWidth: 520 }}>
        {error ? <PolicyNote tone="warning">Your session has expired. Sign in again — your original destination is still kept.</PolicyNote> : null}
        <p><strong>{copy.title}</strong></p>
        <p>You will return to the same object afterward, not a generic home screen.</p>
        <div className="card-actions">
          <Button onClick={() => app.signIn(next)}>Sign in</Button>
          <Link href={parseContinue(next).pathname === "/" ? "/welcome" : parseContinue(next).pathname} className="button secondary">Back</Link>
        </div>
        {process.env.NEXT_PUBLIC_ADOHI_DEV_AUTH === "true" ? (
          <div style={{ marginTop: 22 }}>
            <Field label="Local development sign-in" hint="Only shown when local sign-in is enabled.">
              <TextInput value={subject} onChange={(event) => setSubject(event.target.value)} aria-label="Local sign-in name" />
            </Field>
            <Button variant="secondary" disabled={busy} onClick={() => void localSignIn()}>
              {busy ? "Signing in…" : "Continue locally"}
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export function TodayPage() {
  const app = useApp();
  const tasks = app.todayBundle.tasks;
  const reminders = app.todayBundle.reminders;
  const empty = !tasks.length && !reminders.length;
  return (
    <div className="page">
      <PageHeader kicker={app.activeSpace.type} title="Today" subtitle="What's due now, drawn from your plans and reminders." />
      {app.spaceLoading ? <div className="card"><p>Loading…</p></div> : null}
      {empty && !app.spaceLoading ? (
        <EmptyState emoji="✓" title="You're all caught up." body="Tasks and reminders due soon will appear here.">
          <Link href="/create/plan" className="button">Start a plan</Link>
        </EmptyState>
      ) : (
        <div className="grid cols-2">
          <article className="card">
            <SectionHead title="Tasks" aside={<Chip>{tasks.length}</Chip>} />
            {tasks.map((task) => (
              <ObjectRow
                key={task.id}
                thumb={task.status === "DONE" ? "✓" : "○"}
                title={task.title}
                meta={task.dueAt ? new Date(task.dueAt).toLocaleString() : "No due date"}
                action={<Button variant="ghost" small onClick={() => void app.completeTask(task.id, task.status !== "DONE")}>{task.status === "DONE" ? "Reopen" : "Done"}</Button>}
              />
            ))}
          </article>
          <article className="card">
            <SectionHead title="Reminders" aside={<Chip>{reminders.length}</Chip>} />
            {reminders.map((item) => (
              <ObjectRow key={item.id} thumb="◷" title={item.title} meta={new Date(item.remindAt).toLocaleString()} />
            ))}
          </article>
        </div>
      )}
    </div>
  );
}

export function NotesPage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader kicker="Remember" title="Notes" subtitle="Quick thoughts attached to this Space." actions={<Link href="/create/note" className="button">＋ Note</Link>} />
      {app.notes.length ? (
        <div className="card">
          {app.notes.map((note) => (
            <ObjectRow
              key={note.id}
              thumb="✎"
              title={note.body.slice(0, 80)}
              meta={new Date(note.createdAt).toLocaleString()}
              action={<Button variant="ghost" small onClick={() => app.shareObject("note", note.id)}>Share</Button>}
            />
          ))}
        </div>
      ) : (
        <EmptyState emoji="✎" title="No notes yet" body="Capture an idea now and organize it later.">
          <Link href="/create/note" className="button">Write a note</Link>
        </EmptyState>
      )}
      {app.dataMode === "live" ? (
        <section className="section">
          <ObjectPicker
            onAdd={(items) => {
              void Promise.all(items.map((item) =>
                noteRepository.create(`About ${item.title}`, app.activeSpace.id, { subjectType: item.memberType, subjectId: item.memberId }),
              )).then(() => void app.refreshSpace());
            }}
            submitLabel="Attach to a note"
          />
        </section>
      ) : null}
    </div>
  );
}

export function ListsPage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader kicker="Organize" title="Lists" subtitle="Checklists stay simple." actions={<Link href="/create/list" className="button">＋ List</Link>} />
      {app.lists.length ? (
        <div className="grid cols-2">
          {app.lists.map((list) => (
            <Link key={list.id} href={`/lists/${list.id}`} className="card" style={{ textDecoration: "none" }}>
              <h3 style={{ marginTop: 0 }}>{list.name}</h3>
              <p>Open to add and check items.</p>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState emoji="≡" title="No lists yet" body="Make a checklist for anything you want to finish.">
          <Link href="/create/list" className="button">Create a list</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function ListDetailPage({ id }: { id: string }) {
  const app = useApp();
  const listed = app.lists.find((item) => item.id === id);
  const [detail, setDetail] = useState(listed);
  const [title, setTitle] = useState("");
  useEffect(() => {
    void listRepository.get(id, app.activeSpace.id).then(setDetail).catch(() => setDetail(listed));
  }, [app.activeSpace.id, id, listed]);
  const list = detail ?? listed;
  if (!list) {
    return <EmptyState emoji="⌕" title="This list is no longer available." body="It may belong to another Space."><Link href="/lists" className="button">Back to Lists</Link></EmptyState>;
  }
  return (
    <div className="page">
      <PageHeader kicker="List" title={list.name} actions={<Button variant="secondary" onClick={() => app.shareObject("list", list.id)}>Share</Button>} />
      <section className="card">
        {(list.items ?? []).map((item) => (
          <ObjectRow
            key={item.id}
            thumb={item.checked ? "✓" : "○"}
            title={item.title}
            meta={item.checked ? "Done" : "Open"}
            action={
              <Button
                variant="ghost"
                small
                onClick={() => {
                  void listRepository.updateItem(list.id, item.id, { checked: !item.checked }, app.activeSpace.id).then(() => {
                    void listRepository.get(list.id, app.activeSpace.id).then(setDetail);
                    void app.refreshSpace();
                  });
                }}
              >
                {item.checked ? "Reopen" : "Done"}
              </Button>
            }
          />
        ))}
        <Field label="Add item">
          <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Another step" />
        </Field>
        <Button onClick={() => {
          if (!title.trim()) return;
          void listRepository.addItem(list.id, title.trim(), app.activeSpace.id).then(() => {
            setTitle("");
            void listRepository.get(list.id, app.activeSpace.id).then(setDetail);
            void app.refreshSpace();
          });
        }}>Add</Button>
        {app.dataMode === "live" ? (
          <ObjectPicker
            onAdd={(items) => {
              void libraryRepository.attach({
                targetType: "list",
                targetId: list.id,
                items: items.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
              }, app.activeSpace.id).then(() => {
                void listRepository.get(list.id, app.activeSpace.id).then(setDetail);
                void app.refreshSpace();
              });
            }}
          />
        ) : null}
      </section>
    </div>
  );
}

export function DecisionsPage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader kicker="Decide" title="Decisions" subtitle="Compare options, then choose." actions={<Link href="/create/comparison" className="button">＋ Decision</Link>} />
      {app.decisions.length ? (
        <div className="grid cols-2">
          {app.decisions.map((decision) => (
            <Link key={decision.id} href={`/decisions/${decision.id}`} className="card" style={{ textDecoration: "none" }}>
              <h3 style={{ marginTop: 0 }}>{decision.title}</h3>
              <p>Open to add candidates and criteria.</p>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState emoji="⇄" title="Nothing to decide yet" body="Start with a question, then add the options you're comparing.">
          <Link href="/create/comparison" className="button">Start a decision</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function DecisionDetailPage({ id }: { id: string }) {
  const app = useApp();
  const listed = app.decisions.find((item) => item.id === id);
  const [decision, setDecision] = useState(listed);
  const [label, setLabel] = useState("");
  const [criterion, setCriterion] = useState("");
  useEffect(() => {
    void decisionRepository.get(id, app.activeSpace.id).then(setDecision).catch(() => setDecision(listed));
  }, [app.activeSpace.id, id, listed]);
  if (!decision) {
    return <EmptyState emoji="⌕" title="This decision is no longer available." body="It may belong to another Space."><Link href="/decisions" className="button">Back</Link></EmptyState>;
  }
  return (
    <div className="page">
      <PageHeader kicker="Decide" title={decision.title} subtitle="What are you deciding? Add candidates, then compare." actions={<Button variant="secondary" onClick={() => app.shareObject("decision", decision.id)}>Share</Button>} />
      <div className="grid cols-2">
        <article className="card">
          <h3>Candidates</h3>
          {(decision.candidates ?? []).map((item) => (
            <ObjectRow key={item.id} thumb="○" title={item.label} meta="Option" />
          ))}
          <Field label="Add a candidate">
            <TextInput value={label} onChange={(event) => setLabel(event.target.value)} placeholder="An option to compare" />
          </Field>
          <Button onClick={() => {
            if (!label.trim()) return;
            void decisionRepository.addCandidate(decision.id, label.trim(), app.activeSpace.id).then(() => {
              setLabel("");
              void decisionRepository.get(decision.id, app.activeSpace.id).then(setDecision);
              void app.refreshSpace();
            });
          }}>Add option</Button>
          {app.dataMode === "live" ? (
            <ObjectPicker
              onAdd={(items) => {
                void libraryRepository.attach({
                  targetType: "decision",
                  targetId: decision.id,
                  items: items.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
                }, app.activeSpace.id).then(() => {
                  void decisionRepository.get(decision.id, app.activeSpace.id).then(setDecision);
                  void app.refreshSpace();
                });
              }}
              submitLabel="Add from Adohi"
            />
          ) : null}
        </article>
        <article className="card">
          <h3>Criteria</h3>
          {(decision.criteria ?? []).map((item) => (
            <ObjectRow key={item.id} thumb="✓" title={item.label} meta={`Weight ${item.weight}`} />
          ))}
          <Field label="Add a criterion">
            <TextInput value={criterion} onChange={(event) => setCriterion(event.target.value)} placeholder="What matters?" />
          </Field>
          <Button onClick={() => {
            if (!criterion.trim()) return;
            void decisionRepository.addCriterion(decision.id, criterion.trim(), app.activeSpace.id).then(() => {
              setCriterion("");
              void decisionRepository.get(decision.id, app.activeSpace.id).then(setDecision);
              void app.refreshSpace();
            });
          }}>Add criterion</Button>
          <p>Asking others, polls and a final outcome stay with this decision when those actions exist.</p>
        </article>
      </div>
    </div>
  );
}

export function RememberPage() {
  const app = useApp();
  const [ownedTitle, setOwnedTitle] = useState("");
  return (
    <div className="page">
      <PageHeader kicker="Remember" title="Owned & history" subtitle="Things you've kept, bought, or finished — without turning this into a shop." />
      <section className="card">
        <Field label="Add something you own">
          <TextInput value={ownedTitle} onChange={(event) => setOwnedTitle(event.target.value)} placeholder="Camera, receipt, warranty…" />
        </Field>
        <Button onClick={() => {
          if (!ownedTitle.trim()) return;
          void ownedRepository.create(ownedTitle.trim(), app.activeSpace.id).then(() => {
            setOwnedTitle("");
            void app.refreshSpace();
          });
        }}>Keep this</Button>
      </section>
      {app.ownedItems.length ? (
        <div className="card" style={{ marginTop: 16 }}>
          {app.ownedItems.map((item) => (
            <ObjectRow
              key={item.id}
              thumb="archive"
              title={item.title}
              meta={item.metadata.orderCode ? `Purchased · ${String(item.metadata.orderCode)}` : "Owned"}
              action={<ActionRow objectType="owned_item" objectId={item.id} />}
            />
          ))}
        </div>
      ) : (
        <EmptyState emoji="▣" title="Nothing to remember yet" body="When you own something, keep the receipt, warranty or a note here." />
      )}
      {app.notes.length ? (
        <section className="section">
          <SectionHead title="Recent notes" />
          <div className="card">
            {app.notes.slice(0, 5).map((note) => (
              <ObjectRow key={note.id} thumb="✎" title={note.body.slice(0, 72)} meta="Note" />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function SharesPage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader kicker="Share" title="Shared links" subtitle="Unlisted links you created. Guests do not become members." />
      {app.shares.length ? (
        <div className="card">
          {app.shares.map((share) => (
            <ObjectRow
              key={share.id}
              thumb="↗"
              title={`${share.targetType} · ${share.token.slice(0, 8)}`}
              meta={share.expiresAt ? `Expires ${new Date(share.expiresAt).toLocaleDateString()}` : "Unlisted"}
              action={<Link href={`/shared/${share.token}`} className="button ghost small">Open</Link>}
            />
          ))}
        </div>
      ) : (
        <EmptyState emoji="↗" title="No shares yet" body="Share a collection or plan when you want someone else to see it." />
      )}
      {app.dataMode === "live" ? (
        <section className="section">
          <ObjectPicker
            onAdd={(items) => {
              const first = items[0];
              if (!first) return;
              void libraryRepository.attach({
                targetType: "share",
                targetId: first.memberId,
                items: items.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
              }, app.activeSpace.id).then(() => void app.refreshSpace());
            }}
            submitLabel="Share selected"
          />
        </section>
      ) : null}
    </div>
  );
}

export function SharedPage({ token }: { token: string }) {
  const app = useApp();
  const [share, setShare] = useState<PublicShareResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [saveDetail, setSaveDetail] = useState<string | null>(null);

  useEffect(() => {
    void shareRepository.public(token).then(setShare).catch(() => setError("This item is no longer available."));
  }, [token]);

  const saveCopy = useCallback(async () => {
    const spaceId = app.personalSpaceId;
    if (!spaceId) {
      setSaveState("failed");
      setSaveDetail("Your Personal Space isn't ready yet. Open Saved after a moment and try again.");
      return;
    }
    setSaveState("saving");
    try {
      const latest = await shareRepository.public(token);
      setShare(latest);
      await captureRepository.create({
        objectType: latest.targetType || "collection",
        source: "share",
        externalId: latest.token,
        title: latest.title,
      }, spaceId);
      setSaveState("saved");
      setSaveDetail("Saved to your Personal Space");
      app.toast("Saved to your Personal Space");
      void app.refreshSpace();
    } catch (caught) {
      const unavailable = caught instanceof AdohiApiError && (caught.status === 404 || caught.status === 403);
      setSaveState("failed");
      setSaveDetail(
        unavailable
          ? "We couldn't save this because the item is no longer available."
          : caught instanceof Error
            ? caught.message
            : "We couldn't save this right now.",
      );
    }
  }, [app, token]);

  useResumeIntent(app.authenticated && Boolean(share) && saveState === "idle", ["save", "collaborate"], (intent) => {
    if (intent === "save") {
      void saveCopy();
      return;
    }
    app.toast("Ask the owner to add you as a collaborator", "Signing in does not grant collaboration by itself.");
  });

  if (error) {
    return (
      <EmptyState emoji="⌕" title={error} body="The link may have expired or been removed.">
        <Link href="/" className="button">Go to Adohi</Link>
      </EmptyState>
    );
  }
  if (!share) {
    return <div className="page"><PageHeader kicker="Shared with you" title="Opening…" subtitle="Loading this unlisted link." /></div>;
  }
  const kind = share.targetType.replace("_", " ");
  return (
    <div className="page">
      <PageHeader
        kicker={`Shared ${kind}`}
        title={share.title}
        subtitle={share.expiresAt ? `Available until ${new Date(share.expiresAt).toLocaleString()}` : "Anyone with this link can view this."}
      />
      <article className="card">
        {share.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={share.imageUrl} alt="" style={{ width: "100%", borderRadius: 16, marginBottom: 16 }} />
        ) : null}
        {share.description ? <p>{share.description}</p> : null}
        {share.body ? <p style={{ whiteSpace: "pre-wrap" }}>{share.body}</p> : null}
        {share.layout?.length ? (
          <ContentRenderer
            blocks={share.layout.map((block) => ({
              id: block.id,
              type: block.blockType,
              body: String(block.data?.text ?? block.data?.quote ?? ""),
              data: block.data,
            }))}
          />
        ) : null}
        {share.items.length ? (
          <div style={{ marginTop: 12 }}>
            {share.items.map((item) => (
              <ObjectRow
                key={item.id}
                thumb={item.checked ? "✓" : "○"}
                title={item.title}
                meta={item.subtitle ?? (item.checked ? "Done" : "Item")}
                action={item.href ? <Link href={item.href} className="link-button">Open</Link> : undefined}
              />
            ))}
          </div>
        ) : null}
        {share.href ? <div className="card-actions"><Link href={share.href} className="button">Open original</Link></div> : null}
        <PolicyNote>This unlisted link does not grant membership. Save makes a copy in your Personal Space after you sign in.</PolicyNote>
        {saveState === "saving" ? <p>{resumeCopy("save")}</p> : null}
        {saveState === "saved" ? (
          <PolicyNote>
            {saveDetail}. <Link href="/saved">View saved items</Link>
          </PolicyNote>
        ) : null}
        {saveState === "failed" ? (
          <PolicyNote tone="warning">
            {saveDetail} Your account is still signed in.
            <div className="card-actions">
              <Link href="/" className="button secondary">Go to Adohi</Link>
            </div>
          </PolicyNote>
        ) : null}
        {saveState === "idle" || saveState === "failed" ? (
          app.authenticated ? (
            <div className="card-actions">
              <Button variant="secondary" disabled={saveState === "failed" && saveDetail?.includes("no longer available")} onClick={() => void saveCopy()}>
                Save to my Adohi
              </Button>
            </div>
          ) : (
            <AuthRequiredAction intent="save" next={`/shared/${token}`} objectTitle={share.title} actionLabel="Create an account to keep this saved" />
          )
        ) : null}
      </article>
    </div>
  );
}

export function PlanDetailPage({ id }: { id: string }) {
  const app = useApp();
  const router = useRouter();
  const plan = app.plans.find((item) => item.id === id);
  const tasks = app.tasks.filter((item) => item.planId === id);
  const [taskTitle, setTaskTitle] = useState("");
  if (!plan) {
    return <EmptyState emoji="⌕" title="This plan is no longer available." body="It may belong to another Space."><Button onClick={() => router.push("/plans")}>Back to Plans</Button></EmptyState>;
  }
  return (
    <div className="page">
      <PageHeader
        kicker="Plan"
        title={plan.name}
        subtitle={plan.context ?? "Tasks and reminders belong to this plan."}
        actions={
          <>
            <Link href="/create/note" className="button ghost">Notes</Link>
            <Button variant="secondary" onClick={() => app.shareObject("plan", plan.id)}>Share</Button>
          </>
        }
      />
      <article className="card">
        {tasks.length ? tasks.map((task) => (
          <ObjectRow
            key={task.id}
            thumb={task.status === "DONE" ? "✓" : "○"}
            title={task.title}
            meta={task.dueAt ? new Date(task.dueAt).toLocaleString() : "Open"}
            action={<Button variant="ghost" small onClick={() => void app.completeTask(task.id, task.status !== "DONE")}>{task.status === "DONE" ? "Reopen" : "Done"}</Button>}
          />
        )) : <p>No tasks yet.</p>}
        <Field label="Add a task">
          <TextInput value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="What needs doing?" />
        </Field>
        <Button onClick={() => {
          if (!taskTitle.trim()) return;
          void taskRepository.create({ title: taskTitle.trim(), planId: plan.id, dueAt: new Date().toISOString() }, app.activeSpace.id).then(() => {
            setTaskTitle("");
            void app.refreshSpace();
          });
        }}>Add task</Button>
        {app.dataMode === "live" ? (
          <ObjectPicker
            onAdd={(items) => {
              void libraryRepository.attach({
                targetType: "plan",
                targetId: plan.id,
                items: items.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
              }, app.activeSpace.id).then(() => void app.refreshSpace());
            }}
            submitLabel="Add from Adohi"
          />
        ) : null}
      </article>
    </div>
  );
}

export function CapturePage() {
  return (
    <div className="page">
      <PageHeader kicker="Capture" title="Save something" subtitle="Capture first. You can organize it later." />
      <section className="card" style={{ maxWidth: 520 }}>
        <CaptureForm />
      </section>
    </div>
  );
}

export function CaptureForm() {
  const app = useApp();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Field label="What are you saving?">
        <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="A link, idea, place, or receipt" />
      </Field>
      <Field label="URL (optional)">
        <TextInput value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" />
      </Field>
      <Field label="Note (optional)">
        <TextArea value={note} onChange={(event) => setNote(event.target.value)} placeholder="You can organize this later." />
      </Field>
      <div className="card-actions">
        <Button
          disabled={busy || !title.trim()}
          onClick={() => {
            setBusy(true);
            void app.captureSomething({ title: title.trim(), externalId: url || undefined, note }).then((id) => {
              setBusy(false);
              if (id) {
                app.closeModal();
              }
            });
          }}
        >
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
