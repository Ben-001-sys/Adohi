"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MetricStrip, ObjectRow, PageHeader, PolicyNote, SectionHead } from "@/components/patterns";
import { Button, Chip, EmptyState, Field, Select, TextArea, TextInput } from "@/components/primitives";
import { useApp } from "@/context/AppProvider";
import type { ContentBlock, ContentBlockType } from "@/domains/types";
import { ContentRenderer } from "@/components/content/BlockRenderer";
import { LiveCreateProduct, LiveCustomersPage } from "@/features/commerce/LiveCommerce";
import { ObjectPicker } from "@/components/objects/ObjectPicker";
import { AUDIENCE, BUSINESS_INSIGHTS, CREATOR_INSIGHTS, CUSTOMERS, MEMBERS } from "@/fixtures/ama";
import { formatCharge } from "@/domains/money";
import { ContentEditor } from "@/features/content/ContentEditor";
import { CreateContentChooser } from "@/features/content/CreateContentChooser";

function invitationAcceptUrl(invite: { id: string; acceptUrl?: string }) {
  const fallback = typeof window === "undefined" ? `/invitations/${invite.id}` : `${window.location.origin}/invitations/${invite.id}`;
  const raw = invite.acceptUrl?.trim();
  if (!raw || raw.includes(",")) return fallback;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return fallback;
    if (!url.pathname.startsWith("/invitations/")) return fallback;
    return url.toString();
  } catch {
    return fallback;
  }
}
import { libraryRepository, membershipRepository, spaceRepository } from "@/repositories/tools";
import { AdohiApiError } from "@/services/api/errors";
import type { InvitationResponse, LibraryItem, MembershipResponse, SpaceFollower } from "@/services/api/types";

export function ContentPage() {
  const app = useApp();
  const items = app.content.filter((item) => {
    if (item.spaceId === app.activeSpace.id) return true;
    if (app.activeSpace.type === "Creator") return item.spaceId === "creator";
    if (app.activeSpace.type === "Business") return item.spaceId === "business";
    return false;
  });
  return (
    <div className="page">
      <PageHeader
        kicker={app.activeSpace.type}
        title="Content"
        subtitle="Draft, preview and publish in this Space."
        actions={<Link href="/create/content" className="button">＋ New</Link>}
      />
      {items.length ? (
        <div className="card">
          {items.map((item) => (
            <ObjectRow
              key={item.id}
              thumb="▤"
              title={item.title}
              meta={`${item.kind} · ${item.status} · ${item.updatedAt}`}
              action={
                <>
                  <Chip tone={item.status === "Published" ? "public" : "unlisted"}>{item.status}</Chip>
                  <Link href={`/content/${item.id}`} className="button ghost small">Open</Link>
                </>
              }
            />
          ))}
        </div>
      ) : (
        <EmptyState emoji="✦" title="No content yet" body="Write a post, page or collection note in this Space.">
          <Link href="/create/content" className="button">Create content</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function ContentDetailPage({ id }: { id: string }) {
  const app = useApp();
  if (app.dataMode === "live") {
    return <ContentEditor id={id} />;
  }
  const item = app.content.find((entry) => entry.id === id);
  if (!item) {
    return (
      <div className="page">
        <EmptyState emoji="⌕" title="That draft isn't here" body="It may still be syncing, or it belongs to another Space.">
          <Link href="/content" className="button">Back to Content</Link>
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker={item.kind} title={item.title} subtitle={`${item.status} · ${item.updatedAt}`} actions={<Chip tone={item.status === "Published" ? "public" : "unlisted"}>{item.status}</Chip>} />
      <div className="grid cols-2">
        <section className="card">
          <ContentRenderer blocks={item.blocks} />
        </section>
        <aside className="card">
          <h3>Publishing</h3>
          <p>Preview stays in Adohi. Publishing is a server-confirmed action.</p>
          <div className="card-actions">
            {item.canPublish !== false ? <Button onClick={() => void app.publishContent(item.id)}>{app.online ? "Publish" : "Needs a connection"}</Button> : null}
            <Link href="/content" className="button secondary">All content</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function AudiencePage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker="Creator" title="Audience" subtitle="People, participation and relationships — not a vanity follower count." />
        <EmptyState emoji="◌" title="Audience insights aren't connected yet" body="This Space can still create and share content." />
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Creator" title="Audience" subtitle="People, participation and relationships — not a vanity follower count." />
      <MetricStrip items={[
        { value: "2,418", label: "Followers" },
        { value: "186", label: "Active this week" },
        { value: "64", label: "Collaborators" },
        { value: "9", label: "Pending affiliates" },
      ]} />
      <section className="section">
        <SectionHead title="People close to this Space" />
        <div className="card">
          {AUDIENCE.map((person) => (
            <ObjectRow key={person.id} thumb={person.initials} title={person.name} meta={`${person.relationship} · ${person.detail}`} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function AnalyticsPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker={app.activeSpace.type} title="Analytics" subtitle="Actionable insights, not decorative dashboards." />
        <EmptyState emoji="⌁" title="Analytics aren't connected yet" body="When they are, they'll use the same Adohi design as everything else." />
      </div>
    );
  }
  const insights = app.activeSpace.type === "Business" ? BUSINESS_INSIGHTS : CREATOR_INSIGHTS;
  return (
    <div className="page">
      <PageHeader
        kicker={app.activeSpace.type}
        title="Analytics"
        subtitle="Actionable insights, not decorative dashboards."
      />
      <MetricStrip items={app.activeSpace.type === "Business"
        ? [{ value: "$4.8k", label: "Revenue · 7 days" }, { value: "14", label: "Orders today" }, { value: "3", label: "Exceptions" }, { value: "2", label: "Failed syncs" }]
        : [{ value: "18.4k", label: "Views" }, { value: "2.3k", label: "Saves" }, { value: "74", label: "Event RSVPs" }, { value: "$284", label: "Available" }]
      } />
      <section className="section grid cols-2">
        {insights.map((insight) => (
          <article key={insight.title} className="card">
            <h3>{insight.title}</h3>
            <p>{insight.body}</p>
            <div className="card-actions"><Link href={insight.href} className="button">{insight.action}</Link></div>
          </article>
        ))}
      </section>
    </div>
  );
}

export function CustomersPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return <LiveCustomersPage />;
  }
  return (
    <div className="page">
      <PageHeader kicker="Business" title="Customers" subtitle="Orders, spend and relationship — not a CRM clone." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Customer</th><th>Orders</th><th>Spend</th><th>Status</th></tr></thead>
          <tbody>
            {CUSTOMERS.map((customer) => (
              <tr key={customer.id}>
                <td><strong>{customer.name}</strong></td>
                <td>{customer.orders}</td>
                <td>{formatCharge(customer.spend)}</td>
                <td><Chip tone={customer.status === "New" ? "unlisted" : "public"}>{customer.status}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MembersPage() {
  const app = useApp();
  const [members, setMembers] = useState<MembershipResponse[]>([]);
  const [invitations, setInvitations] = useState<InvitationResponse[]>([]);
  const [followers, setFollowers] = useState<SpaceFollower[] | null>(null);
  const [ownerTarget, setOwnerTarget] = useState("");
  useEffect(() => {
    if (app.dataMode !== "live" || !app.can("space.members.view")) return;
    void membershipRepository.list(app.activeSpace.id).then((body) => setMembers(body.members)).catch(() => setMembers([]));
    if (app.can("space.members.manage")) {
      void membershipRepository.listInvitations(app.activeSpace.id).then((body) => setInvitations(body.invitations)).catch(() => setInvitations([]));
    }
    void spaceRepository
      .followers(app.activeSpace.id)
      .then((body) => setFollowers(body.followers))
      .catch(() => setFollowers(null));
  }, [app.activeSpace.id, app.can, app.dataMode]);
  if (app.dataMode === "live") {
    if (!app.can("space.members.view")) {
      return (
        <div className="page">
          <EmptyState emoji="⊘" title="You can't see members" body="This Space requires space.members.view." />
        </div>
      );
    }
    return (
      <div className="page">
        <PageHeader
          kicker={app.activeSpace.type}
          title="People"
          subtitle="Members have roles. Followers of public Spaces are listed separately."
          actions={app.can("space.members.manage") ? <Link href="/create/invitation" className="button">Invite someone</Link> : null}
        />
        <section className="card">
          <h3>Members</h3>
          {members.length ? members.map((member) => (
            <ObjectRow
              key={member.id}
              thumb="people"
              title={member.displayName || member.username || member.principalId.slice(0, 8)}
              meta={[
                member.status === "PENDING" ? "Pending member"
                  : member.role === "OWNER" ? "Owner"
                  : member.role === "ADMIN" ? "Administrator"
                  : "Member",
                member.status,
              ].filter(Boolean).join(" · ")}
              action={
                app.can("space.members.manage") && member.status === "PENDING" ? (
                  <Button variant="ghost" small onClick={() => {
                    void membershipRepository.approve(member.id, app.activeSpace.id).then((updated) => {
                      setMembers((current) => current.map((row) => row.id === updated.id ? { ...row, ...updated, status: "ACTIVE", role: "MEMBER" } : row));
                      app.toast("Join approved");
                    }).catch((caught) => app.toast("Couldn't approve", caught instanceof Error ? caught.message : undefined));
                  }}>Approve</Button>
                ) : app.can("space.members.manage") && member.status === "ACTIVE" && member.principalId !== app.principalId && (
                  (member.role === "OWNER" || member.role === "ADMIN") ? app.activeSpace.role === "Owner" : true
                ) ? (
                  <Button variant="ghost" small onClick={() => {
                    void membershipRepository.remove(member.id, app.activeSpace.id).then(() => {
                      setMembers((current) => current.filter((row) => row.id !== member.id));
                      app.toast("Member removed");
                    }).catch((caught) => app.toast("Couldn't remove", caught instanceof Error ? caught.message : undefined));
                  }}>Remove</Button>
                ) : null
              }
            />
          )) : <p>No members listed.</p>}
          <div className="card-actions">
            <Button variant="secondary" onClick={() => {
              void membershipRepository.leave(app.activeSpace.id).then(() => {
                app.toast("You left this Space");
                const next = app.spaces.find((space) => space.id !== app.activeSpace.id);
                if (next) app.switchSpace(next.id);
                else window.location.href = "/";
              }).catch((caught) => app.toast("Couldn't leave", caught instanceof Error ? caught.message : undefined));
            }}>Leave this Space</Button>
          </div>
        </section>
        {followers !== null ? (
          <section className="card" style={{ marginTop: 16 }}>
            <h3>Followers</h3>
            {followers.length ? followers.map((person) => (
              <ObjectRow
                key={person.id}
                thumb="people"
                title={person.displayName}
                meta={person.username === person.displayName ? "Following" : `@${person.username} · Following`}
              />
            )) : <p>No followers yet. People who follow this public Space appear here.</p>}
          </section>
        ) : null}
        {app.can("space.members.manage") ? (
          <section className="card" style={{ marginTop: 16 }}>
            <h3>Invitations</h3>
            {invitations.length ? invitations.map((invite) => (
              <ObjectRow
                key={invite.id}
                thumb="✉"
                title={invite.inviteeEmail || invite.inviteePrincipalId.slice(0, 8)}
                meta={`${invite.status} · ${invite.intendedRole}`}
                action={
                  invite.status === "PENDING" ? (
                    <>
                      <Button variant="ghost" small onClick={() => {
                        void navigator.clipboard.writeText(invitationAcceptUrl(invite));
                        app.toast("Invitation link copied");
                      }}>Copy link</Button>
                      <Button variant="ghost" small onClick={() => {
                        void membershipRepository.resend(invite.id).then(() => app.toast("Invitation kept pending")).catch((caught) => app.toast("Couldn't resend", caught instanceof Error ? caught.message : undefined));
                      }}>Resend</Button>
                      <Button variant="ghost" small onClick={() => {
                        void membershipRepository.cancel(invite.id).then(() => {
                          setInvitations((current) => current.map((row) => row.id === invite.id ? { ...row, status: "CANCELLED" } : row));
                          app.toast("Invitation cancelled");
                        }).catch((caught) => app.toast("Couldn't cancel", caught instanceof Error ? caught.message : undefined));
                      }}>Cancel</Button>
                    </>
                  ) : null
                }
              />
            )) : <p>No invitations yet.</p>}
          </section>
        ) : null}
        {app.activeSpace.role === "Owner" ? (
          <section className="card" style={{ marginTop: 16 }}>
            <h3>Ownership</h3>
            <p>Transfer ownership to another active member. You become an administrator. This cannot be done from the browser by spoofing a role.</p>
            <Select value={ownerTarget} onChange={(event) => setOwnerTarget(event.target.value)}>
              <option value="">Choose a member</option>
              {members
                .filter((member) => member.status === "ACTIVE" && member.principalId !== app.principalId)
                .map((member) => (
                  <option key={member.id} value={member.principalId}>
                    {member.displayName || member.username} · {member.role === "ADMIN" ? "Administrator" : "Member"}
                  </option>
                ))}
            </Select>
            <div className="card-actions">
              <Button
                disabled={!ownerTarget}
                onClick={() => {
                  void membershipRepository.transferOwnership(app.activeSpace.id, ownerTarget).then(() => {
                    app.toast("Ownership transferred");
                    void app.refreshSpace();
                  }).catch((caught) => app.toast("Couldn't transfer ownership", caught instanceof Error ? caught.message : undefined));
                }}
              >
                Transfer ownership
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Group" title="People" subtitle="Roles stay understandable: owner, collaborator, guest." actions={<Link href="/create/invitation" className="button">＋ Invite</Link>} />
      <div className="card">
        {MEMBERS.map((member) => (
          <ObjectRow key={member.id} thumb={member.initials} title={member.name} meta={`${member.role} · ${member.detail}`} />
        ))}
      </div>
    </div>
  );
}

const BLOCK_TYPES: Array<{ type: ContentBlockType; label: string }> = [
  { type: "hero", label: "Hero" },
  { type: "rich-text", label: "Rich Text" },
  { type: "image", label: "Image" },
  { type: "product-collection", label: "Product Collection" },
  { type: "cta", label: "Call to Action" },
];

export function CreatePage({ slug }: { slug: string }) {
  const app = useApp();
  const router = useRouter();
  const choice = app.activeSpace.create.find((item) => item.slug === slug);
  const kind = choice?.kind ?? slug.charAt(0).toUpperCase() + slug.slice(1);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [blocks, setBlocks] = useState<ContentBlock[]>([{ id: "b1", type: "rich-text", body: "" }]);
  const [picked, setPicked] = useState<LibraryItem[]>([]);
  const canPick = ["collection", "list", "plan", "note", "comparison", "poll"].includes(slug);

  const destination = useMemo(() => {
    if (slug === "collection") return "/collections";
    if (slug === "list") return "/lists";
    if (slug === "note") return "/notes";
    if (slug === "plan") return "/plans";
    if (slug === "comparison" || slug === "poll") return "/decisions";
    if (slug === "save") return "/saved";
    if (slug === "event") return "/events/meetup";
    if (slug === "request") return "/requests/photo";
    if (slug === "product") return "/catalog";
    if (slug === "campaign") return "/promote";
    if (slug === "post" || slug === "recommendation") return "/content";
    return "/";
  }, [slug]);

  if (app.dataMode === "live" && slug === "invitation") {
    return <CreateInvitationForm />;
  }

  if (app.dataMode === "live" && slug === "product") {
    return <LiveCreateProduct />;
  }

  if (app.dataMode === "live" && ["content", "post", "recommendation", "article", "page", "landing"].includes(slug)) {
    return <CreateContentChooser initial={slug === "page" ? "page" : slug === "landing" ? "landing" : "article"} />;
  }

  function addBlock(type: ContentBlockType) {
    setBlocks((current) => [...current, { id: `b${current.length + 1}`, type, body: "" }]);
  }

  async function save() {
    const id = await app.createDraft(kind, title || `Untitled ${kind}`, note, blocks);
    if (!id) return;
    if (picked.length && app.dataMode === "live") {
      const targetType =
        slug === "collection" ? "collection"
        : slug === "list" ? "list"
        : slug === "plan" ? "plan"
        : slug === "note" ? "note"
        : "decision";
      await libraryRepository.attach({
        targetType,
        targetId: id,
        items: picked.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
      }, app.activeSpace.id).catch(() => undefined);
      void app.refreshSpace();
    }
    const next =
      slug === "collection" ? `/collections/${id}`
      : slug === "list" ? `/lists/${id}`
      : slug === "plan" ? `/plans/${id}`
      : slug === "comparison" || slug === "poll" ? `/decisions/${id}`
      : slug === "post" ? `/content/${id}`
      : destination;
    router.push(next);
  }

  return (
    <div className="page">
      <PageHeader kicker={`Create · ${app.activeSpace.name}`} title={kind} subtitle={choice?.description ?? "A draft in the current Space."} />
      <div className="grid cols-2">
        <section className="card">
          <Field label="Title">
            <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder={`Name this ${kind.toLowerCase()}`} />
          </Field>
          <Field label="Note">
            <TextArea value={note} onChange={(event) => setNote(event.target.value)} placeholder="What is this for?" />
          </Field>
          {(slug === "post" || slug === "recommendation") ? (
            <>
              <h3>Blocks</h3>
              {blocks.map((block, index) => (
                <Field key={block.id} label={block.type}>
                  <TextArea value={block.body} onChange={(event) => {
                    const value = event.target.value;
                    setBlocks((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, body: value } : item));
                  }} />
                </Field>
              ))}
              <div className="card-actions">
                {BLOCK_TYPES.map((item) => (
                  <Button key={item.type} variant="ghost" small onClick={() => addBlock(item.type)}>{item.label}</Button>
                ))}
              </div>
            </>
          ) : null}
          {slug === "product" ? (
            <Field label="Starting price">
              <Select defaultValue="USD"><option>USD</option><option>GHS</option><option>EUR</option><option>GBP</option><option>NGN</option><option>KES</option></Select>
            </Field>
          ) : null}
          {canPick ? <ObjectPicker selected={picked} onChange={setPicked} /> : null}
        </section>
        <aside className="card">
          <h3>Visibility</h3>
          <p>Starts as Only me. You can share or publish later.</p>
          <PolicyNote>
            {app.dataMode === "live"
              ? "This is saved in your current Space. Publishing content requires a live connection."
              : "This draft is stored through a mock repository. Offline drafts wait in the sync queue and never claim a server publish."}
          </PolicyNote>
          <div className="card-actions">
            <Button onClick={() => void save()}>Save draft</Button>
            <Link href="/" className="button secondary">Cancel</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function CreateInvitationForm() {
  const app = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [link, setLink] = useState<string | null>(null);
  const canAdmin = app.activeSpace.role === "Owner";
  if (!app.can("space.members.manage")) {
    return (
      <div className="page">
        <EmptyState emoji="⊘" title="You can't invite people" body="Inviting requires space.members.manage.">
          <Link href="/members" className="button">Back</Link>
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Invite" title="Invite someone" subtitle="Email creates a pending invitation. The person signs in with Keycloak and accepts." />
      <section className="card" style={{ maxWidth: 560 }}>
        <Field label="Email">
          <TextInput type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="MEMBER">Member</option>
            {canAdmin ? <option value="ADMIN">Admin</option> : null}
          </Select>
        </Field>
        {link ? (
          <PolicyNote>Invitation link (no email is sent in this environment): {link}</PolicyNote>
        ) : null}
        <div className="card-actions">
          <Button onClick={() => {
            if (!email.trim()) {
              app.toast("Add an email");
              return;
            }
            void membershipRepository.invite(app.activeSpace.id, { inviteeEmail: email.trim(), role }).then((invite) => {
              const url = invitationAcceptUrl(invite);
              setLink(url);
              void navigator.clipboard.writeText(url).catch(() => undefined);
              app.toast("Invitation created", "Link copied. Share it with the person you invited.");
            }).catch((caught) => app.toast("Couldn't invite", caught instanceof Error ? caught.message : undefined));
          }}>Send invitation</Button>
          <Button variant="secondary" onClick={() => router.push("/members")}>People</Button>
        </div>
      </section>
    </div>
  );
}
