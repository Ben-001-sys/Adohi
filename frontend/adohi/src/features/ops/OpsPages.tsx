"use client";

import Link from "next/link";
import { MetricStrip, PageHeader, PolicyNote, Stepper } from "@/components/patterns";
import { Button, Chip, EmptyState, Field, Select, TextInput } from "@/components/primitives";
import { useApp } from "@/context/AppProvider";
import { EVENT, INTEGRATIONS } from "@/fixtures/ama";

const CATALOG_ROWS = [
  { id: "backpack", title: "Everyday Canvas Backpack", type: "Physical", price: "$68.00", stock: "6", status: "Active" },
  { id: "laptop-a", title: "14-inch Studio Laptop", type: "Physical", price: "$748.00", stock: "18", status: "Active" },
  { id: "headphones", title: "Quiet Studio Headphones", type: "Physical", price: "$119.00", stock: "4", status: "Low stock" },
  { id: "guide", title: "Workspace Setup Guide", type: "Digital", price: "$12.00", stock: "—", status: "Active" },
];

export function CatalogPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker="Business · Catalog" title="Catalog" subtitle="Products will appear here when commerce is connected." />
        <EmptyState emoji="▦" title="Catalog isn't connected yet" body="This workspace will list real products when a store exists. Nothing here is inventory." />
      </div>
    );
  }
  const ids = CATALOG_ROWS.map((row) => row.id);
  const count = app.selectedCatalog.length;
  return (
    <div className="page">
      <PageHeader kicker="Business · Catalog" title="Catalog" subtitle="Higher-density workspace with reusable bulk-job safeguards." actions={<Link href="/create/product" className="button">＋ Add product</Link>} />
      {count ? (
        <div className="bulk-bar">
          <strong>{count} selected</strong>
          <div className="header-actions">
            <Button variant="secondary" small onClick={() => app.openModal("bulk")}>Preview bulk action</Button>
            <Button variant="ghost" small onClick={app.clearCatalogSelection}>Clear</Button>
          </div>
        </div>
      ) : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th><input type="checkbox" checked={count === CATALOG_ROWS.length} aria-label="Select all products" onChange={(event) => app.selectAllCatalog(ids, event.target.checked)} /></th>
              <th>Product</th><th>Type</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {CATALOG_ROWS.map((row) => (
              <tr key={row.id}>
                <td><input type="checkbox" checked={app.selectedCatalog.includes(row.id)} aria-label={`Select ${row.title}`} onChange={(event) => app.toggleCatalogItem(row.id, event.target.checked)} /></td>
                <td><strong>{row.title}</strong><br /><small style={{ color: "var(--text-secondary)" }}>Updated today</small></td>
                <td>{row.type}</td>
                <td>{row.price}</td>
                <td>{row.stock}</td>
                <td><Chip tone={row.status === "Low stock" ? "unlisted" : "public"}>{row.status}</Chip></td>
                <td>{row.id === "backpack" ? <Link href="/products/backpack" className="link-button">Open</Link> : <Link href={`/products/${row.id === "guide" ? "backpack" : row.id}`} className="link-button">Open</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 14 }}>
        <PolicyNote>Destructive or high-impact bulk changes require preview, permission validation and explicit confirmation. Partial failures remain visible instead of being hidden.</PolicyNote>
      </div>
    </div>
  );
}

export function PromotePage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker="Promote" title="Reach more people" subtitle="Sponsored reach will use this flow when it is connected." />
        <EmptyState emoji="◎" title="Promotion isn't connected yet" body="Nothing here will spend money or change who sees your work." />
      </div>
    );
  }
  const step = app.promoteStep;
  const draft = app.promoteDraft;
  return (
    <div className="page">
      <PageHeader kicker="Promote" title="Reach more people" subtitle="A simple promotion flow for ordinary users; professional campaign controls remain available in higher-density contexts." />
      <div className="card" style={{ maxWidth: 760, margin: "0 auto" }}>
        <Stepper step={step} total={4} />
        {step === 1 ? (
          <>
            <h2>What do you want to achieve?</h2>
            <div className="grid cols-2">
              {["More views", "More followers", "More attendees", "More sales"].map((goal) => (
                <button key={goal} type="button" className="card interactive" onClick={() => app.setPromoteDraft({ goal })} style={{ textAlign: "left", borderColor: draft.goal === goal ? "var(--space-accent)" : undefined }}>
                  <strong>{goal}</strong>
                  <p>{goal === "More attendees" ? "Help relevant people discover and RSVP to your event." : "Choose this as the campaign outcome."}</p>
                </button>
              ))}
            </div>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <h2>Who should see it?</h2>
            <div className="grid cols-2">
              {["Recommended", "Nearby", "My country", "Custom"].map((audience) => (
                <button key={audience} type="button" className="card interactive" onClick={() => app.setPromoteDraft({ audience })} style={{ textAlign: "left", borderColor: draft.audience === audience ? "var(--space-accent)" : undefined }}>
                  <strong>{audience}</strong>
                  <p>{audience === "Recommended" ? "Use the event and public context to find relevant people." : "Audience option"}</p>
                </button>
              ))}
            </div>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <h2>Budget and duration</h2>
            <Field label="Budget" hint="Example amount shown in your current display currency. No result is guaranteed.">
              <TextInput type="number" min={10} value={draft.budget} onChange={(event) => app.setPromoteDraft({ budget: Number(event.target.value || 120) })} />
            </Field>
            <Field label="Duration">
              <Select value={String(draft.duration)} onChange={(event) => app.setPromoteDraft({ duration: Number(event.target.value) })}>
                <option value="3">3 days</option>
                <option value="5">5 days</option>
                <option value="7">7 days</option>
              </Select>
            </Field>
          </>
        ) : null}
        {step === 4 ? (
          <>
            <h2>Review promotion</h2>
            <div className="setting-row"><span>Object</span><strong>{EVENT.title}</strong></div>
            <div className="setting-row"><span>Goal</span><strong>{draft.goal}</strong></div>
            <div className="setting-row"><span>Audience</span><strong>{draft.audience}</strong></div>
            <div className="setting-row"><span>Budget</span><strong>GH₵{draft.budget}</strong></div>
            <div className="setting-row"><span>Duration</span><strong>{draft.duration} days</strong></div>
            <PolicyNote>Sponsored placement remains clearly labelled and does not increase organic trust or bypass privacy/publication rules.</PolicyNote>
          </>
        ) : null}
        <div className="card-actions" style={{ justifyContent: "space-between", marginTop: 22 }}>
          <Button variant="secondary" disabled={step === 1} onClick={() => app.setPromoteStep(Math.max(1, step - 1))}>Back</Button>
          <Button onClick={() => { if (step === 4) void app.launchPromotion(); else app.setPromoteStep(Math.min(4, step + 1)); }}>
            {step === 4 ? "Launch simulated promotion" : "Continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AffiliatePage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker="Creator · Earnings" title="Affiliate" subtitle="Opaque public links and private labels will live here." />
        <EmptyState emoji="◎" title="Affiliate links aren't connected yet" body="No demo clicks or earnings are shown on the live site." />
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Creator · Earnings" title="Affiliate" subtitle="Opaque public links, private source labels and transparent earning states." actions={<Button onClick={() => app.openModal("affiliate-link")}>＋ Create link</Button>} />
      <MetricStrip items={[
        { value: "1,842", label: "Clicks" },
        { value: "64", label: "Conversions" },
        { value: "$126", label: "Pending" },
        { value: "$284", label: "Available" },
      ]} />
      <section className="section">
        <div className="section-head"><h2>Your links</h2><p>Labels are private; public URLs stay opaque.</p></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Private label</th><th>Destination</th><th>Public link</th><th>Clicks</th><th>Conversions</th><th /></tr></thead>
            <tbody>
              {app.affiliateLinks.map((link) => (
                <tr key={link.id}>
                  <td><strong>{link.privateLabel}</strong></td>
                  <td>{link.destination}</td>
                  <td><code>{link.publicUrl}</code></td>
                  <td>{link.clicks}</td>
                  <td>{link.conversions}</td>
                  <td><Button variant="link" onClick={() => { void navigator.clipboard?.writeText(link.publicUrl); app.toast("Link copied", "The public link is opaque; attribution and access rules stay server-side."); }}>Copy</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div style={{ marginTop: 14 }}>
        <PolicyNote>Attribution windows and commission rules are policy-driven. This frontend does not expose affiliate identifiers in editable URLs.</PolicyNote>
      </div>
    </div>
  );
}

export function IntegrationsPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return (
      <div className="page">
        <PageHeader kicker="Business · Settings" title="Integrations" subtitle="Connections will appear here when adapters are available." />
        <EmptyState emoji="⌁" title="Integrations aren't connected yet" body="Nothing here is a live payment, inventory, or shipping connection." />
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Business · Settings" title="Integrations" subtitle="A consistent connection lifecycle; provider details appear only because this is an administrator context." actions={<Button onClick={() => app.demoAction("Connect")}>＋ Connect</Button>} />
      <div className="grid cols-2">
        {INTEGRATIONS.map((item) => (
          <article key={item.id} className="card">
            <Chip tone={item.status === "Healthy" ? "public" : "unlisted"}>{item.status}</Chip>
            <h3 style={{ marginTop: 11 }}>{item.name}</h3>
            <p>{item.summary}</p>
            <div className="setting-row"><span>Last successful sync</span><strong>{item.lastSync}</strong></div>
            <div className="card-actions">
              {item.status === "Healthy" ? <Button variant="secondary" small onClick={() => app.demoAction("Manage")}>Manage</Button> : <Button small onClick={app.reconnectIntegration}>Reconnect</Button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

