"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ContentRenderer } from "@/components/content/BlockRenderer";
import { PageHeader, PolicyNote, SectionHead, ObjectRow } from "@/components/patterns";
import { Button, Chip, EmptyState, Progress, Tabs } from "@/components/primitives";
import { ProductCard } from "@/components/objects/ProductCard";
import { useApp } from "@/context/AppProvider";
import { membershipRepository, shareRepository, spaceRepository } from "@/repositories/tools";
import type { PublicSpaceProfile, RelationshipFact, SpaceFollower } from "@/services/api/types";
import { AdohiApiError } from "@/services/api/errors";
import { mediaFileUrl } from "@/lib/media";
import { SpaceVisibilitySettings } from "./SpaceVisibilitySettings";
import { EVENT, PRODUCTS, PROVIDER_MATCHES, REQUEST } from "@/fixtures/ama";

function relationshipLabels(facts: RelationshipFact[] | undefined): string[] {
  const labels: string[] = [];
  for (const fact of facts ?? []) {
    if (fact.type === "FOLLOW" && fact.state === "ACTIVE") labels.push("Following");
    if (fact.type === "MEMBERSHIP" && fact.state === "ACTIVE") {
      labels.push(fact.role === "OWNER" ? "Owner" : fact.role === "ADMIN" ? "Administrator" : "Member");
    }
    if (fact.type === "MEMBERSHIP" && fact.state === "PENDING") labels.push("Pending member");
    if (fact.type === "INVITATION" && fact.state === "PENDING") labels.push("Invited");
    if (fact.type === "CUSTOMER" && fact.state === "ACTIVE") labels.push("Customer");
    if (fact.type === "SUBSCRIBER" && fact.state === "ACTIVE") labels.push("Subscriber");
    if (fact.type === "COLLABORATOR" && fact.state === "ACTIVE") labels.push("Collaborator");
  }
  return [...new Set(labels)];
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "SP";
}

function profileErrorMessage(caught: unknown) {
  if (caught instanceof AdohiApiError) {
    if (caught.status === 404) return "This Space isn't available. It may be private, archived, or the link is wrong.";
    return caught.message;
  }
  return "This Space isn't available right now.";
}

export function PublicSpaceView({ idOrSlug }: { idOrSlug: string }) {
  const app = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState<PublicSpaceProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("About");
  const [busy, setBusy] = useState(false);
  const [followers, setFollowers] = useState<SpaceFollower[] | null>(null);
  const inflight = useRef(false);
  const intentDone = useRef(false);

  const load = useCallback(() => {
    void spaceRepository
      .profile(idOrSlug)
      .then((next) => {
        setProfile(next);
        setError(null);
        setFollowers(null);
      })
      .catch((caught) => {
        setError(profileErrorMessage(caught));
      });
  }, [idOrSlug]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!profile || tab !== "Followers" || profile.visibility === "private") return;
    let cancelled = false;
    void spaceRepository
      .followers(profile.space.slug)
      .then((body) => {
        if (!cancelled) setFollowers(body.followers);
      })
      .catch(() => {
        if (!cancelled) setFollowers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [profile, tab]);

  async function requireAuth(next: string, intent?: "follow" | "join") {
    if (!app.authenticated) {
      app.signIn(next, intent);
      return false;
    }
    return true;
  }

  async function onFollow() {
    if (!profile || inflight.current) return;
    inflight.current = true;
    if (!(await requireAuth(`/space/${profile.space.slug}`, "follow"))) {
      inflight.current = false;
      return;
    }
    setBusy(true);
    try {
      if (profile.following) {
        try {
          await membershipRepository.unfollow(profile.space.id);
        } catch (caught) {
          if (!(caught instanceof AdohiApiError && caught.status === 404)) throw caught;
        }
        app.toast("Unfollowed");
      } else {
        await membershipRepository.follow(profile.space.id);
        app.toast(`You're now following ${profile.space.name}`);
      }
      load();
    } catch (caught) {
      app.toast("Couldn't update follow", caught instanceof Error ? caught.message : undefined);
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }

  async function onJoin() {
    if (!profile) return;
    if (!(await requireAuth(`/space/${profile.space.slug}`, "join"))) return;
    setBusy(true);
    try {
      const membership = await membershipRepository.join(profile.space.id);
      if (membership.status === "PENDING") {
        app.toast("Join request sent");
        load();
        setBusy(false);
        return;
      }
      app.toast(`You're now a member of ${profile.space.name}`);
      app.switchSpace(profile.space.id);
    } catch (caught) {
      app.toast("Couldn't join", caught instanceof Error ? caught.message : undefined);
      setBusy(false);
    }
  }

  async function onLeave() {
    if (!profile) return;
    setBusy(true);
    try {
      await membershipRepository.leave(profile.space.id);
      app.toast("You left this Space");
      void app.refreshSpace();
      load();
    } catch (caught) {
      app.toast("Couldn't leave", caught instanceof Error ? caught.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  async function onShare() {
    if (!profile) return;
    const url = profile.publicUrl || `${window.location.origin}/space/${profile.space.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      app.toast("Link copied", "Anyone with the link can open this public Space.");
    } catch {
      app.toast("Public link", url);
    }
    if (app.authenticated && app.activeSpace.id !== "guest") {
      void shareRepository.create("space", profile.space.id, app.activeSpace.id).catch(() => undefined);
    }
  }

  useEffect(() => {
    if (!profile || !app.authenticated || intentDone.current) return;
    const intent = searchParams.get("intent");
    if (intent !== "follow" && intent !== "join") return;
    intentDone.current = true;
    router.replace(`/space/${profile.space.slug}`);
    if (intent === "follow" && !profile.following) {
      void onFollow();
    } else if (intent === "join" && !profile.member && (profile.canJoin || profile.canRequestJoin || profile.joinPolicy === "anyone" || profile.joinPolicy === "approval_required")) {
      void onJoin();
    }
    // Intent is consumed once after login return.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, app.authenticated, searchParams]);

  if (error) {
    const canPublish =
      app.dataMode === "live" &&
      app.can("configuration.manage") &&
      app.activeSpace.id === idOrSlug;
    return (
      <div className="page">
        <PageHeader kicker="Public Space" title={canPublish ? app.activeSpace.name : "Space not available"} />
        {canPublish ? (
          <>
            <EmptyState
              emoji="⌕"
              title="This Space isn't public yet"
              body="Make it public to appear in Discover. Unlisted stays reachable by URL only."
            />
            <SpaceVisibilitySettings onPublished={load} />
          </>
        ) : (
          <EmptyState emoji="⌕" title="Space not available" body={error}>
            <Link href="/discover" className="button">Discover public Spaces</Link>
          </EmptyState>
        )}
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="page">
        <PageHeader kicker="Public Space" title="Opening…" />
      </div>
    );
  }

  const canJoin = (profile.canJoin ?? (profile.visibility !== "private" && profile.joinPolicy === "anyone")) && !profile.member;
  const canRequestJoin = Boolean(profile.canRequestJoin) && !profile.member && !profile.pendingMember;
  const inviteOnly = profile.visibility !== "private" && profile.joinPolicy === "invite_only" && !profile.member;
  const canManage = profile.canManage && app.dataMode === "live";
  const managingHere = canManage && app.activeSpace.id === profile.space.id;
  const tabs = [
    "About",
    "Content",
    ...(profile.collections?.length ? ["Collections"] : []),
    ...(profile.visibility !== "private" && profile.space.type !== "PERSONAL" ? ["Followers"] : []),
  ];

  return (
    <div className="page">
      <PageHeader
        kicker="Public Space"
        title={profile.space.name}
        subtitle={
          profile.visibility === "public"
            ? "Listed in Discover. Published content only. Membership is separate from following."
            : profile.visibility === "unlisted"
              ? "Reachable by URL. Not listed in Discover."
              : "Private. Only members can open this Space until you make it public."
        }
        actions={
          <>
            {profile.visibility !== "private" ? (
              <Button variant="secondary" disabled={busy} onClick={() => void onFollow()}>
                {profile.following ? "Unfollow" : "Follow"}
              </Button>
            ) : null}
            {canJoin ? (
              <Button disabled={busy} onClick={() => void onJoin()}>Join</Button>
            ) : null}
            {canRequestJoin ? (
              <Button disabled={busy} onClick={() => void onJoin()}>Request to join</Button>
            ) : null}
            {profile.pendingMember ? (
              <Button variant="secondary" disabled>Join requested</Button>
            ) : null}
            {inviteOnly && profile.pendingInvitationId ? (
              <Link href={`/invitations/${profile.pendingInvitationId}`} className="button">Accept invitation</Link>
            ) : null}
            {inviteOnly && !profile.pendingInvitationId ? (
              <Button variant="secondary" disabled onClick={() => app.toast("Invite only", "Ask a member to invite you.")}>
                Invite only
              </Button>
            ) : null}
            {profile.member && !canManage ? (
              <Button variant="secondary" disabled={busy} onClick={() => void onLeave()}>Leave</Button>
            ) : null}
            {canManage && !managingHere ? (
              <Button variant="secondary" onClick={() => app.switchSpace(profile.space.id)}>Open in this Space</Button>
            ) : null}
            {managingHere ? (
              <Link href="/members" className="button secondary">Members</Link>
            ) : null}
            {profile.visibility !== "private" ? (
              <Button variant="secondary" onClick={() => void onShare()}>Share</Button>
            ) : null}
          </>
        }
      />
      <section className="profile-hero">
        <div className="profile-avatar" aria-hidden="true">{initials(profile.space.name)}</div>
        <div className="profile-copy">
          <h1>
            {profile.space.name}{" "}
            <Chip tone={profile.visibility === "public" ? "public" : profile.visibility === "unlisted" ? "unlisted" : "private"}>
              {profile.visibility === "public" ? "Public" : profile.visibility === "unlisted" ? "Unlisted" : "Private"}
            </Chip>
          </h1>
          <p>
            <button type="button" className="link-button" onClick={() => profile.visibility !== "private" && setTab("Followers")}>
              {profile.followerCount} {profile.followerCount === 1 ? "follower" : "followers"}
            </button>
            {" · "}
            {profile.memberCount} {profile.memberCount === 1 ? "member" : "members"}
            {relationshipLabels(profile.relationships).length
              ? ` · ${relationshipLabels(profile.relationships).join(" · ")}`
              : profile.member ? " · You're a member" : profile.following ? " · You're following" : ""}
          </p>
        </div>
      </section>
      <Tabs items={tabs} value={tab} onChange={setTab} />
      {tab === "About" ? (
        <section className="section">
          <article className="card">
            <h3>About</h3>
            <p>
              {profile.description?.trim()
                ? profile.description
                : profile.visibility === "public"
                  ? `This is a public ${profile.space.type.toLowerCase()} Space. Follow to keep it in your list. Join only if this Space allows anyone to join.`
                  : profile.visibility === "unlisted"
                    ? "This Space is unlisted. People with the link can open it. It is not listed in Discover."
                    : "This Space is private. Make it public so people can find it in Discover."}
            </p>
            <PolicyNote>
              Followers are not members. Private drafts, tools, and member-only data stay inside NestJS authorization.
            </PolicyNote>
          </article>
          {managingHere ? (
            <div style={{ marginTop: 14 }}>
              <SpaceVisibilitySettings onPublished={load} />
            </div>
          ) : null}
        </section>
      ) : null}
      {tab === "Content" ? (
        <section className="section">
          <SectionHead title="Published" aside={<p>Only published documents from Payload, via Core.</p>} />
          {profile.content.length ? (
            <div className="card">
              {profile.content.map((item) => (
                <article key={item.id} className="card" style={{ marginBottom: 12 }}>
                  <Chip>{item.type}</Chip>
                  <h3 style={{ marginTop: 11 }}>{item.title}</h3>
                  {mediaFileUrl(item.hero) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaFileUrl(item.hero) ?? ""} alt="" style={{ width: "100%", borderRadius: 16, margin: "10px 0" }} />
                  ) : null}
                  <ContentRenderer
                    blocks={(item.layout ?? []).map((block) => ({
                      id: block.id,
                      type: block.blockType,
                      body: String(block.data?.text ?? block.data?.quote ?? ""),
                      data: block.data,
                    }))}
                  />
                  <div className="card-actions">
                    <Link href={`/read/${item.id}`} className="button secondary small">Open</Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState emoji="▤" title="Nothing published yet" body="Public pages and articles appear here after they are published." />
          )}
        </section>
      ) : null}
      {tab === "Collections" ? (
        <section className="section">
          <SectionHead title="Public collections" aside={<p>Only collections marked public. Private saved items stay hidden.</p>} />
          {profile.collections?.length ? (
            <div className="grid cols-2">
              {profile.collections.map((collection) => (
                <article key={collection.id} className="card">
                  <Chip tone="public">Public</Chip>
                  <h3 style={{ marginTop: 11 }}>{collection.name}</h3>
                  {collection.items.length ? (
                    <ul>
                      {collection.items.map((item) => (
                        <li key={item.id}>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No public items in this collection yet.</p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState emoji="▦" title="No public collections" body="Collections appear here after they are marked public." />
          )}
        </section>
      ) : null}
      {tab === "Followers" ? (
        <section className="section">
          <SectionHead title="Followers" aside={<p>Following is not membership. These people keep this Space in their list.</p>} />
          {followers === null ? (
            <p>Loading followers…</p>
          ) : followers.length ? (
            <div className="card">
              {followers.map((person) => (
                <ObjectRow
                  key={person.id}
                  thumb="people"
                  title={person.displayName}
                  meta={person.username === person.displayName ? "Following" : `@${person.username} · Following`}
                />
              ))}
            </div>
          ) : (
            <EmptyState emoji="♡" title="No followers yet" body="When someone follows this public Space, they appear here." />
          )}
        </section>
      ) : null}
    </div>
  );
}

function LiveComingLater({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <div className="page">
      <PageHeader kicker={kicker} title={title} subtitle={body} />
      <EmptyState emoji="◌" title={title} body={body} />
    </div>
  );
}

export function CreatorPublicPage() {
  const app = useApp();
  const [tab, setTab] = useState("Home");
  if (app.dataMode === "live") {
    if (app.activeSpace.id === "guest") {
      return (
        <div className="page">
          <PageHeader kicker="Public Spaces" title="Discover public Spaces" subtitle="Open a public Space without joining it." />
          <DiscoverPublicSpaces />
        </div>
      );
    }
    return <PublicSpaceView idOrSlug={app.activeSpace.id} />;
  }
  const products = PRODUCTS.filter((product) => product.id !== "guide");
  return (
    <div className="page">
      <PageHeader
        kicker="Public Creator Space"
        title="Ama Creates"
        subtitle="A public surface with owner controls hidden from visitors."
        actions={
          <>
            <Button variant="secondary" onClick={() => app.demoAction("Follow")}>Follow</Button>
            <Button onClick={() => app.demoAction("Message")}>Message</Button>
          </>
        }
      />
      <section className="profile-hero">
        <div className="profile-avatar">AM</div>
        <div className="profile-copy">
          <h1>Ama Mensah <Chip tone="verified">✓ Verified</Chip></h1>
          <p>Design, useful tech and thoughtful everyday systems. I save what I use, explain why, and share the collections that survive real life.</p>
        </div>
        <div className="header-actions"><Button onClick={() => app.demoAction("Follow")}>Follow</Button></div>
      </section>
      <Tabs items={["Home", "Collections", "Recommendations", "Events", "Store", "Community"]} value={tab} onChange={setTab} />
      {(tab === "Home" || tab === "Collections") ? (
        <section className="section">
          <SectionHead title="Featured collection" aside={<Chip>Affiliate disclosure</Chip>} />
          <Link href="/collections/laptops" className="collection-cover interactive" style={{ minHeight: 300, textDecoration: "none" }}>
            <Chip tone="public">Public</Chip>
            <h1>My everyday work setup</h1>
            <p>Tools I actually use, with notes on what I would buy again.</p>
          </Link>
        </section>
      ) : null}
      {(tab === "Home" || tab === "Recommendations" || tab === "Store") ? (
        <section className="section">
          <SectionHead title="Recommended products" aside={<p>Commercial relationships shown where they affect trust.</p>} />
          <div className="grid cols-3">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
        </section>
      ) : null}
      {tab === "Events" ? (
        <section className="section">
          <article className="card">
            <Chip tone="public">Public event</Chip>
            <h3 style={{ marginTop: 11 }}>{EVENT.title}</h3>
            <p>{EVENT.date} · {EVENT.location}</p>
            <div className="card-actions"><Link href="/events/meetup" className="button secondary">View event</Link></div>
          </article>
        </section>
      ) : null}
      {tab === "Community" ? (
        <section className="section">
          <article className="card">
            <h3>Community</h3>
            <p>Conversation stays attached to this Space. Visitors can follow without seeing owner analytics or unpublished drafts.</p>
          </article>
        </section>
      ) : null}
    </div>
  );
}

export function DiscoverPublicSpaces() {
  const [spaces, setSpaces] = useState<Array<{ id: string; name: string; slug: string; type: string }>>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let cancelled = false;
    void spaceRepository
      .directory()
      .then((body) => {
        if (cancelled) return;
        setSpaces(body.spaces ?? []);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setSpaces([]);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  if (status === "loading") {
    return <p>Looking for public Spaces…</p>;
  }
  if (status === "error") {
    return <EmptyState emoji="⌕" title="Couldn't load public Spaces" body="The directory comes from NestJS. Try again in a moment." />;
  }
  if (!spaces.length) {
    return <EmptyState emoji="⌕" title="No public Spaces yet" body="A Space becomes discoverable when its visibility is set to public." />;
  }
  return (
    <div className="grid cols-3">
      {spaces.map((space) => (
        <Link key={space.id} href={`/space/${space.slug}`} className="card interactive" style={{ textDecoration: "none" }}>
          <Chip tone="public">{space.type}</Chip>
          <h3 style={{ marginTop: 11 }}>{space.name}</h3>
          <p>Public Space · follow or join where allowed</p>
        </Link>
      ))}
    </div>
  );
}

export function FollowingPage() {
  const app = useApp();
  const [spaces, setSpaces] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  useEffect(() => {
    if (!app.authenticated) return;
    void spaceRepository.following().then((body) => setSpaces(body.spaces)).catch(() => setSpaces([]));
  }, [app.authenticated]);
  if (!app.authenticated) {
    return (
      <div className="page">
        <PageHeader kicker="Following" title="Spaces you follow" subtitle="Following is not membership." />
        <Button onClick={() => app.signIn("/following")}>Sign in</Button>
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Following" title="Spaces you follow" subtitle="Follow stays separate from membership." />
      {spaces.length ? (
        <div className="card">
          {spaces.map((space) => (
            <div key={space.id} className="setting-row">
              <strong>{space.name}</strong>
              <Link href={`/space/${space.slug}`} className="button ghost small">Open</Link>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState emoji="♡" title="Not following anyone" body="Public Spaces you follow will show up here.">
          <Link href="/discover" className="button">Discover</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function EventPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <LiveComingLater
        kicker="Public Event"
        title="Events aren't connected yet"
        body="Public events and RSVP will use this page when that service is ready."
      />
    );
  }
  return (
    <div className="page">
      <PageHeader
        kicker="Public Event"
        title={EVENT.title}
        subtitle={`${EVENT.date} · ${EVENT.location}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => app.demoAction("Saved")}>Save</Button>
            <Button variant="secondary" onClick={() => app.demoAction("Share")}>Share</Button>
            <Button onClick={() => app.demoAction("RSVP")}>RSVP</Button>
          </>
        }
      />
      <section className="hero-band" style={{ minHeight: 360 }}>
        <div>
          <Chip tone="public">Public · Discoverable</Chip>
          <h1 style={{ marginTop: 14 }}>{EVENT.title}</h1>
          <p>A practical evening for creators working across design, media, commerce and community.</p>
        </div>
        <div>
          <div className="card" style={{ color: "var(--text-primary)" }}>
            <h3>Attendance goal</h3>
            <p><strong>{EVENT.attendees} confirmed</strong> of {EVENT.goal}</p>
            <div style={{ margin: "14px 0" }}><Progress value={(EVENT.attendees / EVENT.goal) * 100} /></div>
            <p>23 invitations are waiting for a response.</p>
            {app.activeSpace.type === "Creator" ? <div className="card-actions"><Link href="/promote" className="button">Promote</Link></div> : null}
          </div>
        </div>
      </section>
      <section className="section grid cols-3">
        <article className="card"><h3>Venue</h3><p>Osu Creative House<br />Accra, Ghana</p></article>
        <article className="card"><h3>Guests</h3><p>74 confirmed · 23 awaiting response</p></article>
        <article className="card"><h3>Guest-friendly</h3><p>People can understand and RSVP from the shared page before creating an account where policy allows.</p></article>
      </section>
    </div>
  );
}

export function RequestPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <LiveComingLater
        kicker="Request"
        title="Requests aren't connected yet"
        body="Matching and provider requests will appear here when that service is ready."
      />
    );
  }
  return (
    <div className="page">
      <PageHeader
        kicker="Request"
        title={REQUEST.title}
        subtitle={`${REQUEST.budget} · ${REQUEST.place}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => app.demoAction("Share")}>Share</Button>
            <Button onClick={() => app.demoAction("Edit request")}>Edit request</Button>
          </>
        }
      />
      <div className="grid cols-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>What I need</h2>
          <p>{REQUEST.summary}</p>
          <div className="card-actions"><Chip>Saturday</Chip><Chip>Accra</Chip><Chip>≤ GH₵5,000</Chip></div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>{REQUEST.matches} matches</h2>
          <p>Matching is based on explicit signals, not opaque personalization.</p>
        </section>
      </div>
      <section className="section">
        <SectionHead title="Strong matches" aside={<p>Why each one matches is visible.</p>} />
        <div className="grid cols-3">
          {PROVIDER_MATCHES.map((match) => (
            <article key={match.id} className="card">
              <Chip tone="verified">Verified</Chip>
              <h3 style={{ marginTop: 11 }}>{match.name}</h3>
              <p>{match.rating}</p>
              <p style={{ marginTop: 13 }}><strong>{match.price}</strong></p>
              <div style={{ marginTop: 13 }}><PolicyNote tone="success"><strong>Why this matches</strong><br />{match.reason} · within your budget.</PolicyNote></div>
              <div className="card-actions"><Button variant="secondary" small onClick={() => app.demoAction("Message")}>Message</Button></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
