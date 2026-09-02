"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ProductCard } from "@/components/objects/ProductCard";
import { ActionRow } from "@/components/objects/ActionRow";
import { ObjectRow, PageHeader, PolicyNote, SectionHead, VisibilityBadge } from "@/components/patterns";
import { Button, Chip, EmptyState, Progress, Select, Tabs, TextInput } from "@/components/primitives";
import { ObjectPicker } from "@/components/objects/ObjectPicker";
import { useApp } from "@/context/AppProvider";
import { LiveDiscoverProducts } from "@/features/commerce/LiveCommerce";
import { collectionRepository, configurationRepository, libraryRepository, membershipRepository } from "@/repositories/tools";
import { DiscoverPublicSpaces } from "@/features/spaces/SpacePages";
import { SpaceVisibilitySettings } from "@/features/spaces/SpaceVisibilitySettings";
import { EVENT, PLANS, PRODUCTS, REQUEST, productById } from "@/fixtures/ama";
import { formatCharge } from "@/domains/money";

export function DiscoverPage() {
  const app = useApp();
  const [tab, setTab] = useState("For you");
  const [query, setQuery] = useState("");
  const live = app.dataMode === "live";
  const products = PRODUCTS.filter((product) => product.id !== "guide");
  const showProducts = tab === "For you" || tab === "Nearby" || tab === "Products";
  const showEvent = tab === "For you" || tab === "Nearby" || tab === "Events";
  const showRequest = tab === "For you" || tab === "Nearby" || tab === "Requests";
  const showSpaces = tab === "For you" || tab === "Spaces";

  return (
    <div className="page">
      <PageHeader kicker="Discover" title="Find things worth acting on" subtitle="Search people, products, events, Spaces, collections and requests" />
      <div className="search-hero">
        <TextInput value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search Adohi" placeholder="Try “Affordable laptops for design students”" />
        <Button onClick={() => { app.openModal("search"); void app.search(query); }}>Search</Button>
      </div>
      <div style={{ marginTop: 18 }}>
        <Tabs items={["For you", "Nearby", "Products", "Events", "Spaces", "Requests"]} value={tab} onChange={setTab} />
      </div>
      {live && showSpaces ? (
        <section className="section">
          <SectionHead title="Public Spaces" aside={<p>Follow without joining. Join only where the Space allows it.</p>} />
          <DiscoverPublicSpaces />
        </section>
      ) : null}
      {live && showProducts ? (
        <section className="section">
          <LiveDiscoverProducts />
        </section>
      ) : null}
      {!live ? (
      <section className="section">
        <SectionHead title="Useful near you" aside={<p>Because your locale is set to Accra.</p>} />
        <div className="grid cols-3">
          {showProducts ? <ProductCard product={products[0]} /> : null}
          {showEvent ? (
            <article className="card interactive">
              <Chip tone="public">Public event</Chip>
              <h3 style={{ marginTop: 11 }}>{EVENT.title}</h3>
              <p>{EVENT.date} · {EVENT.location}</p>
              <div className="card-actions"><Link href="/events/meetup" className="button secondary small">View event</Link></div>
            </article>
          ) : null}
          {showRequest ? (
            <article className="card interactive">
              <Chip>Request</Chip>
              <h3 style={{ marginTop: 11 }}>{REQUEST.title}</h3>
              <p>{REQUEST.budget} · {REQUEST.matches} explainable matches</p>
              <div className="card-actions"><Link href="/requests/photo" className="button secondary small">See matches</Link></div>
            </article>
          ) : null}
          {showSpaces ? (
            <article className="card interactive" onClick={() => app.switchSpace("creator")} role="button" tabIndex={0}>
              <Chip>Creator Space</Chip>
              <h3 style={{ marginTop: 11 }}>Ama Creates</h3>
              <p>Design, useful tech and thoughtful everyday systems.</p>
            </article>
          ) : null}
        </div>
      </section>
      ) : null}
      {!live && (tab === "For you" || tab === "Nearby") ? (
        <section className="section">
          <SectionHead title="Sponsored" aside={<p>Paid placement · separate from organic ranking.</p>} />
          <article className="card">
            <Chip tone="sponsored">Sponsored</Chip>
            <h3 style={{ marginTop: 11 }}>Maker Week — Creative Tools Expo</h3>
            <p>Promoted by Maker Week · Accra · Sep 18–20</p>
          </article>
        </section>
      ) : null}
    </div>
  );
}

export function SavedPage() {
  const app = useApp();
  const live = app.dataMode === "live";
  const products = PRODUCTS.filter((product) => app.saved.includes(product.id));
  return (
    <div className="page">
      <PageHeader kicker="Personal" title="Saved" subtitle="Your private library stays useful even before you follow anyone." actions={<Button type="button" onClick={() => app.openModal(live ? "capture" : "create")}>{live ? "＋ Save" : "＋ Organize"}</Button>} />
      {live ? (
        app.savedItems.length ? (
          <div className="card">
            {app.savedItems.map((item) => (
              <ObjectRow
                key={item.id}
                thumb="♡"
                title={item.title}
                meta={`${item.objectType} · ${item.state === "INBOX" ? "Inbox" : item.state}`}
                action={<ActionRow objectType="saved_item" objectId={item.id} />}
              />
            ))}
          </div>
        ) : (
          <EmptyState emoji="♡" title="Nothing saved yet" body="Save things you want to compare, remember or share.">
            <Button type="button" onClick={() => app.openModal("capture")}>Save something</Button>
          </EmptyState>
        )
      ) : products.length ? (
        <div className="grid cols-3">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      ) : (
        <EmptyState emoji="♡" title="Nothing saved yet" body="Save things you want to compare, remember or share.">
          <Link href="/discover" className="button">Discover something useful</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function CollectionsPage() {
  const app = useApp();
  const live = app.dataMode === "live";
  const rows = live ? app.collections : app.collections.filter((item) => item.id !== "work-setup");
  return (
    <div className="page">
      <PageHeader kicker={app.activeSpace.type} title="Collections" subtitle="Bring products, places, events, notes and files together around a purpose." actions={<Link href="/create/collection" className="button">＋ New collection</Link>} />
      {!rows.length ? (
        <EmptyState emoji="▦" title="Nothing here yet" body="Save things you want to compare, remember or share.">
          <Link href="/create/collection" className="button">Create a collection</Link>
        </EmptyState>
      ) : (
      <div className="grid cols-2">
        {rows.map((collection) =>
          collection.id === "laptops" ? (
            <Link key={collection.id} href={`/collections/${collection.id}`} className="collection-cover interactive" style={{ minHeight: 280, textDecoration: "none" }}>
              <Chip tone="unlisted" className="" >{collection.visibility}</Chip>
              <h1>{collection.title}</h1>
              <p>{collection.note}</p>
            </Link>
          ) : (
            <Link key={collection.id} href={`/collections/${collection.id}`} className="card" style={{ textDecoration: "none" }}>
              <VisibilityBadge value={collection.visibility} />
              <h3 style={{ marginTop: 12 }}>{collection.title}</h3>
              <p>{collection.note || `${collection.itemIds.length} items`}</p>
            </Link>
          ),
        )}
      </div>
      )}
    </div>
  );
}

export function CollectionDetailPage({ id }: { id: string }) {
  const app = useApp();
  const live = app.dataMode === "live";
  const collection = app.collections.find((item) => item.id === id) ?? (live ? undefined : app.collections[0]);
  if (!collection) {
    return <EmptyState emoji="⌕" title="This item is no longer available." body="It may belong to another Space."><Link href="/collections" className="button">Back to Collections</Link></EmptyState>;
  }
  const visibility = collection.id === "laptops" ? app.collectionVisibility : collection.visibility;
  const views = collection.id === "laptops" ? app.qualifiedViews : collection.qualifiedViews;
  const unlocked = views >= app.threshold;
  return (
    <div className="page">
      <PageHeader
        kicker="Collection"
        title={visibility === "Public" ? "Public collection" : "Shared collection"}
        subtitle="One object, different states and surfaces."
        actions={
          <>
            <Chip tone={visibility === "Public" ? "public" : "unlisted"}>{visibility}</Chip>
            <Link href="/create/comparison" className="button ghost">Compare</Link>
            <Link href="/create/note" className="button ghost">Notes</Link>
            <Button variant="secondary" onClick={() => app.shareCollection(collection.id)}>Share</Button>
          </>
        }
      />
      <div className="collection-hero">
        <article className="collection-cover">
          <Chip tone={visibility === "Public" ? "public" : "unlisted"}>{visibility === "Public" ? "Public · Discoverable" : "Anyone with the link"}</Chip>
          <h1>{collection.title}</h1>
          <p>{collection.note}</p>
        </article>
        <aside>
          {live ? (
            <div className="card">
              <h3>Share</h3>
              <p>Create an unlisted link. Guests can view what you share without joining this Space. Mark the collection public to show it on the Space page.</p>
              <div className="setting-row">
                <strong>Visibility</strong>
                <select
                  aria-label="Collection visibility"
                  value={visibility === "Public" ? "public" : "private"}
                  onChange={(event) => {
                    const next = event.target.value === "public" ? "public" : "private";
                    void collectionRepository.update(collection.id, { visibility: next }, app.activeSpace.id)
                      .then(() => app.refreshSpace())
                      .catch((caught) => app.toast("Couldn't update visibility", caught instanceof Error ? caught.message : undefined));
                  }}
                >
                  <option value="private">Private</option>
                  <option value="public">Public on this Space</option>
                </select>
              </div>
              <div className="card-actions">
                <Button onClick={() => app.shareCollection(collection.id)}>Share</Button>
              </div>
            </div>
          ) : (
          <>
          <div className="card">
            <h3>Earned Discovery</h3>
            {visibility === "Public" ? (
              <PolicyNote tone="success"><strong>Published publicly.</strong><br />This collection is now eligible for internal discovery according to policy.</PolicyNote>
            ) : (
              <>
                <p>Qualified engagement can unlock the option to publish. It never publishes automatically.</p>
                <div style={{ margin: "16px 0 8px" }}><Progress value={(views / app.threshold) * 100} /></div>
                <p><strong>{views} / {app.threshold}</strong> qualified people</p>
                <p>{unlocked ? "Public discovery is available. You decide whether to publish." : `${app.threshold - views} more genuine viewers until public discovery becomes available.`}</p>
                <div className="card-actions">
                  {unlocked ? <Button onClick={app.publishCollection}>Publish publicly</Button> : <Button variant="secondary" onClick={app.simulateViews}>Demo: add qualified views</Button>}
                  <Button variant="ghost" onClick={app.keepUnlisted}>Keep unlisted</Button>
                </div>
              </>
            )}
          </div>
          <div style={{ marginTop: 14 }}><PolicyNote><strong>Why this matters</strong><br />Sharing, organic discovery and paid promotion are separate reach systems.</PolicyNote></div>
          </>
          )}
        </aside>
      </div>
      <section className="section">
        <SectionHead title="Items" aside={<Button variant="link" onClick={() => live ? undefined : app.demoAction("Add item")}>Add item</Button>} />
        <div className="card">
          {live ? (
            (collection.members ?? []).length ? (collection.members ?? []).map((member) => {
              const saved = app.savedItems.find((item) => item.id === member.memberId || item.externalId === member.memberId);
              const content = app.content.find((item) => item.id === member.memberId);
              const owned = app.ownedItems.find((item) => item.metadata.adohiProductId === member.memberId);
              const title = saved?.title ?? owned?.title ?? content?.title ?? "Product";
              const href = saved?.externalId ? `/products/${saved.externalId}` : member.memberType === "external_reference" ? `/products/${member.memberId}` : "/saved";
              return (
                <ObjectRow
                  key={member.id}
                  thumb={member.memberType === "external_reference" ? "package" : "heart"}
                  title={title}
                  meta={saved?.objectType === "product" || member.memberType === "external_reference" ? "Product" : "Saved"}
                  action={<Link href={content ? `/content/${content.id}` : href} className="button ghost small">Open</Link>}
                />
              );
            }) : <p>Nothing here yet. Add something from your Adohi library.</p>
          ) : collection.itemIds.map((itemId) => {
            const product = productById(itemId);
            if (!product) return null;
            return (
              <ObjectRow
                key={itemId}
                thumb={product.icon}
                title={product.title}
                meta={`${product.seller} · ${formatCharge(product.price)}`}
                action={<Link href={`/products/${product.id}`} className="button ghost small">Open</Link>}
              />
            );
          })}
        </div>
        {live ? (
          <div className="card" style={{ marginTop: 14 }}>
            <ObjectPicker
              onAdd={(items) => {
                void libraryRepository.attach({
                  targetType: "collection",
                  targetId: collection.id,
                  items: items.map((item) => ({ memberType: item.memberType, memberId: item.memberId, title: item.title })),
                }, app.activeSpace.id).then(() => void app.refreshSpace());
              }}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}

export function PlansPage() {
  const app = useApp();
  const live = app.dataMode === "live";
  const group = app.activeSpace.id === "group";
  return (
    <div className="page">
      <PageHeader
        kicker={app.activeSpace.type}
        title={live ? "Plans" : group ? "Cape Coast Weekend Plan" : "Plans"}
        subtitle={group && !live ? "Dates, people, products, places, files and budget can belong to the same plan." : "Personal planning stays lightweight and connected to saved objects."}
        actions={<Link href="/create/plan" className="button">＋ New plan</Link>}
      />
      {live ? (
        app.plans.length ? (
          <div className="grid cols-2">
            {app.plans.map((plan) => (
              <Link key={plan.id} href={`/plans/${plan.id}`} className="card" style={{ textDecoration: "none" }}>
                <h3 style={{ marginTop: 0 }}>{plan.name}</h3>
                <p>{plan.context ?? "Open to add tasks and reminders."}</p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState emoji="✓" title="Turn something you want to do into a plan." body="Add tasks and reminders when you're ready.">
            <Link href="/create/plan" className="button">New plan</Link>
          </EmptyState>
        )
      ) : (
      <div className="grid cols-2">
        {PLANS.map((plan) => (
          <article key={plan.id} className="card">
            <VisibilityBadge value={plan.visibility} />
            <h3 style={{ marginTop: 10 }}>{plan.title}</h3>
            <p>{plan.summary}</p>
            {plan.href ? (
              <div className="card-actions"><Link href={plan.href} className="button secondary small">Open comparison</Link></div>
            ) : null}
          </article>
        ))}
      </div>
      )}
    </div>
  );
}

export function OfflinePage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader
        kicker="Resilience"
        title="Offline & sync"
        subtitle="Offline is a product state, not an error page."
        actions={<Button variant={app.online ? "secondary" : "primary"} onClick={app.toggleNetwork}>{app.online ? "Go offline (demo)" : "Reconnect (demo)"}</Button>}
      />
      <div className="grid cols-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>{app.online ? "Online" : "Offline"}</h2>
          <p>{app.online ? "New server-authoritative actions can be confirmed." : "Safe local edits still work. Payments and other authoritative actions wait for a connection."}</p>
          <div className="card-actions">
            <Chip tone={app.online ? "public" : "offline"}>{app.online ? "Online" : "Offline"}</Chip>
            {app.syncQueue.length ? <Chip tone="syncing">{app.syncQueue.length} waiting</Chip> : null}
          </div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Data Saver</h2>
          <p>{app.dataSaver ? "On — smaller media, reduced prefetching and lighter background behavior." : "Off — standard media and background behavior."}</p>
          <div className="card-actions">
            <Button variant="secondary" onClick={app.toggleDataSaver}>{app.dataSaver ? "Turn off" : "Turn on"}</Button>
          </div>
        </section>
      </div>
      <section className="section">
        <SectionHead title="Changes waiting" aside={<p>Local changes reconcile when connection returns.</p>} />
        {app.syncQueue.length ? (
          <div className="card">
            {app.syncQueue.map((item) => (
              <ObjectRow key={`${item.label}-${item.queuedAt}`} thumb="↻" title={item.label} meta="Saved on this device · will sync when online" action={<Chip tone="syncing">Waiting</Chip>} />
            ))}
          </div>
        ) : (
          <EmptyState emoji="✓" title="Everything is synced" body="Your locally safe changes are reconciled." />
        )}
      </section>
    </div>
  );
}

export function SettingsPage() {
  const app = useApp();
  const [tab, setTab] = useState("Account");
  const [visibility, setVisibility] = useState("private");
  const [joinPolicy, setJoinPolicy] = useState("invite_only");
  useEffect(() => {
    if (app.dataMode !== "live" || !app.can("configuration.manage")) return;
    const spaceId = app.activeSpace.id;
    void configurationRepository.get("space.visibility", "SPACE", spaceId, spaceId)
      .then((row) => { if (typeof row.value === "string") setVisibility(row.value); })
      .catch(() => undefined);
    void configurationRepository.get("space.join_policy", "SPACE", spaceId, spaceId)
      .then((row) => { if (typeof row.value === "string") setJoinPolicy(row.value); })
      .catch(() => undefined);
  }, [app.activeSpace.id, app.can, app.dataMode]);
  return (
    <div className="page">
      <PageHeader kicker="Settings" title="Your settings" subtitle="Scope stays explicit: account preferences are separate from Space configuration." />
      <div className="settings-layout">
        <nav className="settings-nav">
          {["Account", "Preferences", "Privacy", "Notifications", "Space settings"].map((item) => (
            <button key={item} type="button" className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>
          ))}
        </nav>
        <section>
          {tab === "Account" ? (
            <>
              <div className="card">
                <h2 style={{ marginTop: 0 }}>Appearance & data</h2>
                <div className="setting-row"><div><strong>Dark mode</strong><p>Use a darker interface on this device.</p></div><button className={`switch ${app.theme === "dark" ? "on" : ""}`} aria-label="Toggle dark mode" onClick={app.toggleTheme} /></div>
                <div className="setting-row"><div><strong>Data Saver</strong><p>Prefer smaller media, less prefetching and lighter background updates.</p></div><button className={`switch ${app.dataSaver ? "on" : ""}`} aria-label="Toggle Data Saver" onClick={app.toggleDataSaver} /></div>
                <div className="setting-row"><div><strong>Display currency</strong><p>Local estimates help you compare. Transaction currency is confirmed at checkout.</p></div><strong>GHS</strong></div>
                <div className="setting-row"><div><strong>External ads</strong><p>Preference may be available by plan/policy. Adohi-native Sponsored objects remain separately labelled.</p></div><button className="switch on" aria-label="External ads enabled" /></div>
              </div>
              <div className="card" style={{ marginTop: 14 }}>
                <h2 style={{ marginTop: 0 }}>Current scope</h2>
                <div className="setting-row"><span>Account</span><strong>{app.account.name}</strong></div>
                <div className="setting-row"><span>Space</span><strong>{app.activeSpace.name}</strong></div>
                <div className="setting-row"><span>Role</span><strong>{app.activeSpace.role}</strong></div>
                {app.dataMode === "live" ? (
                  <div className="card-actions">
                    <Button variant="secondary" onClick={app.signOut}>Sign out</Button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
          {tab === "Preferences" ? (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Preferences</h2>
              <div className="setting-row"><div><strong>Locale</strong><p>Dates, names and number formats follow this device locale.</p></div><strong>en · Accra</strong></div>
              <div className="setting-row"><div><strong>Reduced motion</strong><p>Honours your system preference automatically.</p></div><strong>System</strong></div>
            </div>
          ) : null}
          {tab === "Privacy" ? (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Privacy</h2>
              <p>New objects start as Only me. Sharing is explicit. Unlisted links do not appear in public discovery.</p>
              <div className="setting-row"><div><strong>Default visibility</strong><p>Applied to new collections, notes and plans.</p></div><strong>Only me</strong></div>
              <div className="setting-row"><div><strong>Allow resharing</strong><p>Collaborators cannot create public links unless you allow it.</p></div><button className="switch" aria-label="Allow resharing" /></div>
            </div>
          ) : null}
          {tab === "Notifications" ? (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Notifications</h2>
              <div className="setting-row"><div><strong>Orders and delivery</strong><p>Codes and confirmation requests stay out of analytics.</p></div><button className="switch on" aria-label="Order notifications" /></div>
              <div className="setting-row"><div><strong>Collaboration</strong><p>When someone edits a shared plan or collection.</p></div><button className="switch on" aria-label="Collaboration notifications" /></div>
            </div>
          ) : null}
          {tab === "Space settings" ? (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{app.activeSpace.name}</h2>
              <div className="setting-row"><span>Type</span><strong>{app.activeSpace.type}</strong></div>
              <div className="setting-row"><span>Your role</span><strong>{app.activeSpace.role}</strong></div>
              {app.dataMode === "live" && app.can("configuration.manage") && app.activeSpace.type !== "Personal" ? (
                <>
                  <div className="setting-row">
                    <div>
                      <strong>Visibility</strong>
                      <p>Public Spaces appear in Discover. Unlisted is reachable by URL. Private stays member-only.</p>
                    </div>
                    <Select value={visibility} onChange={(event) => {
                      const value = event.target.value;
                      setVisibility(value);
                      void configurationRepository.set({
                        key: "space.visibility",
                        value,
                        scopeType: "SPACE",
                        scopeId: app.activeSpace.id,
                      }, app.activeSpace.id).then(() => app.toast("Visibility updated")).catch((caught) => app.toast("Couldn't save", caught instanceof Error ? caught.message : undefined));
                    }}>
                      <option value="private">Private</option>
                      <option value="unlisted">Unlisted</option>
                      <option value="public">Public</option>
                    </Select>
                  </div>
                  <div className="setting-row">
                    <div>
                      <strong>Join policy</strong>
                      <p>Anyone can join creates membership. Invite only uses invitations.</p>
                    </div>
                    <Select value={joinPolicy} onChange={(event) => {
                      const value = event.target.value;
                      setJoinPolicy(value);
                      void configurationRepository.set({
                        key: "space.join_policy",
                        value,
                        scopeType: "SPACE",
                        scopeId: app.activeSpace.id,
                      }, app.activeSpace.id).then(() => app.toast("Join policy updated")).catch((caught) => app.toast("Couldn't save", caught instanceof Error ? caught.message : undefined));
                    }}>
                      <option value="invite_only">Invite only</option>
                      <option value="anyone">Anyone can join</option>
                      <option value="approval_required">Approval required</option>
                    </Select>
                  </div>
                  {visibility !== "private" ? (
                    <div className="card-actions">
                      <Link href={`/space/${app.activeSpace.id}`} className="button secondary">View public page</Link>
                    </div>
                  ) : null}
                </>
              ) : null}
              <PolicyNote>Account settings stay separate from this Space. Switching Space does not change who you are signed in as.</PolicyNote>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const app = useApp();
  const [tab, setTab] = useState("All");
  const [invites, setInvites] = useState<Array<{ id: string; intendedRole: string; status: string; space?: { name: string } }>>([]);
  useEffect(() => {
    if (app.dataMode !== "live" || !app.authenticated) return;
    void membershipRepository.mine().then((body) => setInvites(body.invitations.filter((row) => row.status === "PENDING"))).catch(() => setInvites([]));
  }, [app.authenticated, app.dataMode]);
  const items = useMemo(() => {
    const all = [
      { category: "Collaboration", title: "Your collection is close to public eligibility", detail: "Qualified viewers toward public eligibility", icon: "share", href: "/collections/laptops" },
      { category: "Orders", title: "Your order is awaiting delivery confirmation", detail: "Only share the code after you receive and inspect the item.", icon: "package", href: "/orders/ADH-28417" },
      { category: "Promotion", title: "Promotion draft is ready", detail: EVENT.title, icon: "megaphone", href: "/promote" },
      { category: "Security", title: "New sign-in on this device", detail: "Recognized · no action needed", icon: "shield", href: "/settings" },
    ];
    return tab === "All" ? all : all.filter((item) => item.category === tab);
  }, [tab]);
  return (
    <div className="page">
      <PageHeader kicker="Attention" title="Notifications" subtitle="What needs your attention is distinct from general activity and authoritative audit history." />
      {app.dataMode === "live" ? (
        <>
          <h3>Invitations</h3>
          {invites.length ? (
            <div className="card">
              {invites.map((invite) => (
                <ObjectRow
                  key={invite.id}
                  thumb="invite"
                  title={invite.space?.name ?? "Space invitation"}
                  meta={`Invited as ${invite.intendedRole}`}
                  action={<Link href={`/invitations/${invite.id}`} className="button small">Open</Link>}
                />
              ))}
            </div>
          ) : (
            <EmptyState emoji="◉" title="Nothing needs your attention" body="Pending invitations and alerts will appear here when they exist." />
          )}
        </>
      ) : (
        <>
          <Tabs items={["All", "Orders", "Collaboration", "Promotion", "Security"]} value={tab} onChange={setTab} />
          <div className="card" style={{ marginTop: 16 }}>
            {items.map((item) => (
              <ObjectRow key={item.title} thumb={item.icon} title={item.title} meta={item.detail} action={<Link href={item.href} className="link-button">Open</Link>} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ActivityPage() {
  const app = useApp();
  return (
    <div className="page">
      <PageHeader kicker="Context" title="Activity" subtitle="What happened around objects and relationships." />
      {app.dataMode === "live" ? (
        <EmptyState emoji="◉" title="No activity yet" body="Changes to shared plans and collections will show up here." />
      ) : (
      <div className="card">
        <ObjectRow thumb="AM" title="Ama added 3 items" meta="Cape Coast Weekend Plan · 18 minutes ago" />
        <ObjectRow thumb="EK" title="Efua voted on lunch options" meta="Cape Coast Weekend Plan · 41 minutes ago" />
        <ObjectRow thumb="↗" title="Collection gained 2 qualified viewers" meta="Best laptops for university · Today" />
      </div>
      )}
    </div>
  );
}
