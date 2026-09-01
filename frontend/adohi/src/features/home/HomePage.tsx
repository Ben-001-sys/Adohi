"use client";

import Link from "next/link";
import { ProductCard } from "@/components/objects/ProductCard";
import { AttentionItem, DemoBanner, MetricStrip, PageHeader, SectionHead } from "@/components/patterns";
import { Button, Chip, EmptyState, Progress } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { greetingName, timeGreeting, useApp } from "@/context/AppProvider";
import { LiveDashboardCards } from "@/features/commerce/LiveCommerce";
import { EVENT, PRODUCTS } from "@/fixtures/ama";
import { formatCharge } from "@/domains/money";

function PersonalHome() {
  const app = useApp();
  const live = app.dataMode === "live";
  const firstName = live ? app.principalName.split(" ")[0] || greetingName(app.account) : greetingName(app.account);
  const pending = app.syncQueue.length;
  const greeting = live ? `${timeGreeting()}, ${firstName}` : `Good evening, ${firstName}`;
  const todayCount = app.todayBundle.tasks.length + app.todayBundle.reminders.length;
  const continueCollection = app.collections[0];
  const savedProducts = PRODUCTS.filter((product) => product.id !== "guide");
  return (
    <div className="page">
      <DemoBanner />
      <PageHeader
        kicker="Personal"
        title={greeting}
        subtitle="What matters to you right now?"
        actions={
          <>
            <Button variant="secondary" onClick={() => app.openModal("search")}><NavIcon glyph="search" size={16} className="i8-icon" /> Search</Button>
            <Button onClick={() => app.openModal("create")}><NavIcon glyph="plus" size={16} className="i8-icon" /> Create</Button>
          </>
        }
      />
      <section className="grid cols-2">
        <article className="card">
          <SectionHead title="Today" aside={<Chip>{live ? `${todayCount || 0} things` : "3 things"}</Chip>} />
          <div className="attention-list">
            {live ? (
              <>
                {app.todayBundle.tasks.slice(0, 2).map((task) => (
                  <AttentionItem key={task.id} icon="✓" title={task.title} meta={task.dueAt ? new Date(task.dueAt).toLocaleString() : "Task"} action={<Link href="/today" className="link-button">Open</Link>} />
                ))}
                {app.todayBundle.reminders.slice(0, 1).map((item) => (
                  <AttentionItem key={item.id} icon="◷" title={item.title} meta={new Date(item.remindAt).toLocaleString()} action={<Link href="/today" className="link-button">Open</Link>} />
                ))}
                {!todayCount ? <AttentionItem icon="✓" title="You're all caught up." meta="Nothing due in the next two days" action={<Link href="/today" className="link-button">Today</Link>} /> : null}
              </>
            ) : (
              <>
                <AttentionItem icon="◷" title={EVENT.title} meta={EVENT.date} action={<Link href="/events/meetup" className="link-button">Open</Link>} />
                <AttentionItem icon="↓" title="Canvas Backpack price changed" meta={`Saved item · now ${formatCharge({ amount: 68, currency: "USD" })}`} action={<Link href="/products/backpack" className="link-button">View</Link>} />
              </>
            )}
            <AttentionItem
              icon={pending ? "↻" : "✓"}
              title={pending ? `${pending} change${pending === 1 ? "" : "s"} waiting to sync` : "Everything is synced"}
              meta={app.online ? "Your local library is current" : "Safe edits remain available offline"}
              action={<Link href="/offline" className="link-button">Details</Link>}
            />
          </div>
        </article>
        <article className="card">
          <SectionHead title="Continue" aside={live ? (continueCollection ? <Chip>Collection</Chip> : null) : <Chip tone="unlisted">Unlisted</Chip>} />
          {live ? (
            continueCollection ? (
              <>
                <h3>{continueCollection.title}</h3>
                <p>{continueCollection.note || "Pick this back up."}</p>
                <div className="card-actions">
                  <Link href={`/collections/${continueCollection.id}`} className="button secondary">Open collection</Link>
                  <Button variant="ghost" onClick={() => app.shareCollection(continueCollection.id)}>Share</Button>
                </div>
              </>
            ) : (
              <p>Nothing in progress. Save something or start a collection.</p>
            )
          ) : (
            <>
              <h3>{app.collections.find((item) => item.id === "laptops")?.title}</h3>
              <p>{app.collections.find((item) => item.id === "laptops")?.note}</p>
              <div style={{ margin: "18px 0 8px" }}><Progress value={(app.qualifiedViews / app.threshold) * 100} /></div>
              <p><strong>{app.qualifiedViews} / {app.threshold}</strong> qualified viewers toward public eligibility.</p>
              <div className="card-actions">
                <Link href="/collections/laptops" className="button secondary">Open collection</Link>
                <Button variant="ghost" onClick={() => app.shareCollection()}>Share</Button>
              </div>
            </>
          )}
        </article>
      </section>
      <section className="section">
        <SectionHead title="Saved for later" aside={<Link href="/saved" className="link-button">See all</Link>} />
        {live ? (
          app.savedItems.length ? (
            <div className="card">
              {app.savedItems.slice(0, 3).map((item) => (
                <AttentionItem key={item.id} icon="♡" title={item.title} meta={item.state === "INBOX" ? "Inbox" : item.state} action={<Link href="/saved" className="link-button">Open</Link>} />
              ))}
            </div>
          ) : (
            <EmptyState emoji="♡" title="Nothing saved yet" body="Save things you want to compare, remember or share.">
              <Button onClick={() => app.openModal("capture")}>Save something</Button>
            </EmptyState>
          )
        ) : (
          <div className="grid cols-3">
            {savedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
      {live ? (
        <section className="section">
          <SectionHead title="Notes" aside={<Link href="/notes" className="link-button">See all</Link>} />
          {app.notes.length ? (
            <div className="card">
              {app.notes.slice(0, 3).map((note) => (
                <AttentionItem key={note.id} icon="✎" title={note.body.slice(0, 72)} meta={new Date(note.createdAt).toLocaleString()} action={<Link href="/notes" className="link-button">Open</Link>} />
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--text-secondary)" }}>Notes stay with the things they belong to. Capture one from Create or an object.</p>
          )}
        </section>
      ) : null}
      {live ? (
        <section className="section">
          <SectionHead title="Shared with you" aside={<Link href="/shares" className="link-button">Manage</Link>} />
          {app.shares.length ? (
            <div className="card">
              {app.shares.slice(0, 3).map((share) => (
                <AttentionItem key={share.id} icon="↗" title={`${share.targetType} · ${share.token.slice(0, 8)}`} meta={share.expiresAt ? `Expires ${new Date(share.expiresAt).toLocaleDateString()}` : "Unlisted"} action={<Link href={`/shared/${share.token}`} className="link-button">Open</Link>} />
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--text-secondary)" }}>When someone shares a collection or plan, it will show up here.</p>
          )}
        </section>
      ) : null}
      <section className="section">
        <SectionHead title="Your recent spaces" aside={<p>One account, separate contexts.</p>} />
        <div className="grid cols-3">
          {(live ? app.spaces.filter((space) => space.id !== app.activeSpace.id).slice(0, 3) : (["creator", "business", "group"] as const).map((id) => app.spaces.find((item) => item.id === id)).filter(Boolean)).map((space) => {
            if (!space) return null;
            return (
              <article key={space.id} className="card interactive" onClick={() => app.switchSpace(space.id)} onKeyDown={(event) => event.key === "Enter" && app.switchSpace(space.id)} role="button" tabIndex={0}>
                <Chip>{space.type}</Chip>
                <h3 style={{ marginTop: 10 }}>{space.name}</h3>
                <p>{space.role}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function CreatorHome() {
  const app = useApp();
  const live = app.dataMode === "live";
  return (
    <div className="page">
      <DemoBanner />
      <PageHeader
        kicker={`${app.activeSpace.type} · ${app.activeSpace.role}`}
        title={app.activeSpace.name}
        subtitle="Create, grow and earn without losing the human side of your Space."
        actions={
          <>
            <Link href="/creator" className="button secondary">View public Space</Link>
            <Button onClick={() => app.openModal("create")}>＋ Create</Button>
          </>
        }
      />
      {live ? (
        <section className="section">
          <SectionHead title="Content" aside={<Link href="/content" className="link-button">See all</Link>} />
          {app.content.length ? (
            <div className="card">
              {app.content.slice(0, 4).map((item) => (
                <AttentionItem key={item.id} icon="▤" title={item.title} meta={item.status} action={<Link href={`/content/${item.id}`} className="link-button">Open</Link>} />
              ))}
            </div>
          ) : (
            <EmptyState emoji="✦" title="No content yet" body="Write a draft in this Space. Publishing stays in Adohi.">
              <Link href="/create/post" className="button">Create content</Link>
            </EmptyState>
          )}
        </section>
      ) : (
      <MetricStrip items={[
        { value: "18.4k", label: "Views this month" },
        { value: "2.3k", label: "Saves" },
        { value: "418", label: "New followers" },
        { value: "$284", label: "Available earnings" },
      ]} />
      )}
      {live ? null : (
      <section className="section grid cols-2">
        <article className="card">
          <SectionHead title="Needs attention" />
          <div className="attention-list">
            <AttentionItem icon="↗" title="9 affiliate conversions pending" meta="Awaiting eligibility window" action={<Link href="/affiliate" className="link-button">Review</Link>} />
            <AttentionItem icon="◷" title={EVENT.title} meta="74 / 100 attendee goal" action={<Link href="/promote" className="link-button">Promote</Link>} />
          </div>
        </article>
        <article className="card">
          <h2 style={{ marginTop: 0 }}>Best next action</h2>
          <p>Your event is getting views but fewer RSVPs than similar public events. A small nearby promotion may help more than increasing posting frequency.</p>
          <div className="card-actions">
            <Link href="/promote" className="button">Promote event</Link>
            <Link href="/events/meetup" className="button secondary">View event</Link>
          </div>
        </article>
      </section>
      )}
    </div>
  );
}

function BusinessHome() {
  const app = useApp();
  const live = app.dataMode === "live";
  return (
    <div className="page">
      <DemoBanner />
      <PageHeader
        kicker={`${app.activeSpace.type} · ${app.activeSpace.role}`}
        title={app.activeSpace.name}
        subtitle="Operational overview focused on what needs attention."
        actions={
          <>
            <Button variant="secondary" onClick={() => app.openModal("search")}>⌘ Command</Button>
            <Button onClick={() => app.openModal("create")}>＋ Create</Button>
          </>
        }
      />
      {live ? (
        <LiveDashboardCards />
      ) : (
      <MetricStrip items={[
        { value: "14", label: "Orders today" },
        { value: "3", label: "Need attention" },
        { value: "$4.8k", label: "Revenue · 7 days" },
        { value: "2", label: "Pending approvals" },
      ]} />
      )}
      {live ? null : (
      <section className="section grid cols-2">
        <article className="card">
          <SectionHead title="Needs attention" aside={<Chip>5 items</Chip>} />
          <div className="attention-list">
            <AttentionItem icon="◇" title="2 orders awaiting fulfillment" meta="Oldest: 2h 18m" action={<Link href="/orders" className="link-button">Open</Link>} />
            <AttentionItem icon="!" title="Canvas Backpack stock is low" meta="6 units remaining" action={<Link href="/catalog" className="link-button">Review</Link>} />
            <AttentionItem icon="⌘" title="Accounting connection needs attention" meta="Last successful sync: yesterday" action={<Link href="/integrations" className="link-button">Reconnect</Link>} />
          </div>
        </article>
        <article className="card">
          <h2 style={{ marginTop: 0 }}>Fulfill today&apos;s orders</h2>
          <p><strong>14 total</strong> · 11 on track · 3 need action.</p>
          <div style={{ margin: "18px 0 8px" }}><Progress value={79} /></div>
          <p>Recommended next action: resolve the two oldest fulfillment exceptions first.</p>
          <div className="card-actions"><Link href="/orders" className="button">Review orders</Link></div>
        </article>
      </section>
      )}
    </div>
  );
}

function GroupHome() {
  const app = useApp();
  const live = app.dataMode === "live";
  return (
    <div className="page">
      <DemoBanner />
      <PageHeader
        kicker={`${app.activeSpace.type} · ${app.activeSpace.role}`}
        title={app.activeSpace.name}
        subtitle="A shared plan that grew naturally from personal lists and notes."
        actions={
          <>
            <Link href="/activity" className="button secondary">Activity</Link>
            <Button onClick={() => app.openModal("create")}>＋ Add</Button>
          </>
        }
      />
      {live ? (
        <section className="section">
          {app.plans.length ? (
            <div className="grid cols-2">
              {app.plans.map((plan) => (
                <Link key={plan.id} href={`/plans/${plan.id}`} className="card" style={{ textDecoration: "none" }}>
                  <h3 style={{ marginTop: 0 }}>{plan.name}</h3>
                  <p>{plan.context ?? "Shared plan"}</p>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState emoji="✓" title="Turn something you want to do into a plan." body="Add tasks and reminders when you're ready.">
              <Link href="/create/plan" className="button">New plan</Link>
            </EmptyState>
          )}
        </section>
      ) : (
      <section className="grid cols-2">
        <article className="card">
          <h2 style={{ marginTop: 0 }}>Saturday plan</h2>
          <div className="attention-list">
            <AttentionItem icon="✓" title="Leave Accra" meta="7:00 AM · Ama, Kofi, Efua" />
            <AttentionItem icon="○" title="Cape Coast Castle" meta="10:30 AM · tickets saved" />
            <AttentionItem icon="○" title="Lunch shortlist" meta="3 places · poll open" />
          </div>
        </article>
        <article className="card">
          <h2 style={{ marginTop: 0 }}>Live collaborators</h2>
          <p>Efua is viewing the packing list. Kofi edited transport notes 4 minutes ago.</p>
          <div className="card-actions"><Link href="/activity" className="button secondary">See changes</Link></div>
        </article>
      </section>
      )}
    </div>
  );
}

export function HomePage() {
  const { activeSpace, dataMode, authenticated } = useApp();
  if (dataMode === "live" && !authenticated) return <WelcomePage />;
  if (activeSpace.type === "Creator") return <CreatorHome />;
  if (activeSpace.type === "Business") return <BusinessHome />;
  if (activeSpace.type === "Group") return <GroupHome />;
  return <PersonalHome />;
}

export function WelcomePage() {
  const app = useApp();
  return (
    <div className="page">
      <DemoBanner />
      <section className="hero-band">
        <div>
          <p className="page-kicker" style={{ color: "#ffd8c9" }}>Useful alone. Better together.</p>
          <h1>One place for what you want to save, plan, decide, remember and do.</h1>
          <p>Adohi starts as personal utility. Share when it helps. Grow into communities, commerce, creator work and serious operations only when your context needs them.</p>
          <div className="header-actions">
            {app.dataMode === "live" ? (
              <Button onClick={() => app.signIn("/")}>Sign in</Button>
            ) : (
              <Button onClick={() => { app.switchSpace("personal"); }}>Open Ama&apos;s Personal Space</Button>
            )}
            <Link href="/creator" className="button ghost" style={{ color: "#fff", borderColor: "rgba(255,255,255,.4)" }}>View a public Creator Space</Link>
          </div>
        </div>
        <div className="hero-visual" aria-label="Adohi object progression">
          <div className="orbit">
            <div className="orbit-card"><strong>Saved</strong><small>14-inch Studio Laptop</small></div>
            <div className="orbit-card"><strong>Plan</strong><small>Cape Coast Weekend</small></div>
            <div className="orbit-card"><strong>Shared</strong><small>University laptop shortlist</small></div>
            <div className="orbit-center">A</div>
          </div>
        </div>
      </section>
      <section className="section">
        <SectionHead title="The same Adohi, different context" aside={<p>Switch Spaces without rebuilding your work.</p>} />
        <div className="grid cols-4">
          {(app.dataMode === "live"
            ? app.spaces.filter((space) => space.id !== "guest").slice(0, 4)
            : app.spaces.filter((space) => ["personal", "creator", "business", "group"].includes(space.id))
          ).map((space) => (
            <article key={space.id} className="card interactive" onClick={() => app.authenticated ? app.switchSpace(space.id) : app.signIn("/")} role="button" tabIndex={0} onKeyDown={(event) => event.key === "Enter" && (app.authenticated ? app.switchSpace(space.id) : app.signIn("/"))}>
              <Chip>{space.type}</Chip>
              <h3 style={{ marginTop: 12 }}>{space.name}</h3>
              <p>{space.role}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
