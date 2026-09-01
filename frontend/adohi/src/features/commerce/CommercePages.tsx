"use client";

import Link from "next/link";
import { useState } from "react";
import { ObjectRow, PageHeader, PolicyNote, Timeline } from "@/components/patterns";
import { Button, Chip, EmptyState, Field, Select, TextInput } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { useApp } from "@/context/AppProvider";
import { LiveCartPage, LiveCheckoutPage, LiveOrderDetailPage, LiveOrdersPage, LiveProductPage } from "./LiveCommerce";
import { PRODUCTS, productById } from "@/fixtures/ama";
import { formatApproximate, formatCharge } from "@/domains/money";

export function ProductPage({ id }: { id: string }) {
  const app = useApp();
  const [color, setColor] = useState("Natural");
  if (app.dataMode === "live") {
    return <LiveProductPage id={id} />;
  }
  const product = productById(id) ?? PRODUCTS[0];
  const saved = app.saved.includes(product.id);
  const inCart = app.cart.includes(product.id);
  return (
    <div className="page">
      <PageHeader kicker="Product" title={product.title} subtitle={`Sold by ${product.seller}`} actions={<Chip tone="verified">✓ Verified seller</Chip>} />
      <div className="product-layout">
        <div>
          <div className="product-media" aria-label={`${product.title} visual placeholder`}>
            <NavIcon glyph={product.icon} size={120} className="i8-icon" />
          </div>
          <section className="section">
            <h2>Why people save it</h2>
            <p className="page-subtitle">A durable everyday carry with a padded laptop sleeve, simple interior organization and repairable hardware.</p>
          </section>
          <section className="section grid cols-2">
            <article className="card"><h3>Delivery</h3><p>Estimated 1–3 working days in your current region. Final options are confirmed at checkout.</p></article>
            <article className="card"><h3>Returns</h3><p>Eligible items can be requested for return within the purchase-specific policy window. Terms are snapshotted with the order.</p></article>
          </section>
        </div>
        <aside className="product-panel card">
          <Chip tone="public">{product.state === "Low stock" ? "Low stock" : "Available"}</Chip>
          <h2 style={{ fontSize: 28, marginBottom: 8 }}>{product.title}</h2>
          <p>{product.seller} · <Chip tone="verified">Verified</Chip></p>
          <p className="price">{formatCharge(product.price)}<small>{formatApproximate(product.displayEstimate)} · display estimate only</small></p>
          <div className="field">
            <label>Color</label>
            <div className="option-group">
              {["Natural", "Forest", "Black"].map((item) => (
                <button key={item} type="button" className="chip" aria-pressed={color === item} onClick={() => setColor(item)} style={color === item ? { border: "1px solid var(--space-accent)" } : undefined}>{item}</button>
              ))}
            </div>
          </div>
          <div className="card-actions" style={{ display: "grid" }}>
            <Button onClick={() => app.addToCart(product.id)}>{inCart ? "In cart ✓" : "Add to cart"}</Button>
            <Button variant="secondary" onClick={() => app.buyNow(product.id)}>Buy now</Button>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <Button variant="ghost" onClick={() => app.toggleSaved(product.id)}>{saved ? "Saved ✓" : "Save"}</Button>
              <Button variant="ghost" onClick={() => app.demoAction("Share")}>Share</Button>
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <PolicyNote tone={app.online ? undefined : "warning"}>
              {app.online ? "Checkout requires online confirmation for price, inventory and payment." : "Connect to the internet to confirm this purchase. Saving remains available offline."}
            </PolicyNote>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function CartPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return <LiveCartPage />;
  }
  const items = PRODUCTS.filter((product) => app.cart.includes(product.id));
  const total = items.reduce((sum, product) => sum + product.price.amount, 0);
  return (
    <div className="page">
      <PageHeader kicker="Commerce" title="Cart" subtitle="Commerce stays inside the Adohi object/action system." />
      {items.length ? (
        <div className="grid cols-2">
          <section className="card">
            {items.map((product) => (
              <ObjectRow
                key={product.id}
                thumb={product.icon}
                title={product.title}
                meta={`${product.seller} · ${formatCharge(product.price)}`}
                action={<Button variant="link" onClick={() => app.removeFromCart(product.id)}>Remove</Button>}
              />
            ))}
          </section>
          <aside className="card">
            <h2 style={{ marginTop: 0 }}>Summary</h2>
            <div className="setting-row"><span>Items</span><strong>{formatCharge({ amount: total, currency: "USD" })}</strong></div>
            <div className="setting-row"><span>Delivery</span><span>Confirmed at checkout</span></div>
            <div className="setting-row"><span>Total before delivery/tax</span><strong>{formatCharge({ amount: total, currency: "USD" })}</strong></div>
            <div className="card-actions">
              {app.online ? <Link href="/checkout" className="button">Continue to checkout</Link> : <Button disabled title="Connect to the internet to confirm checkout">Continue to checkout</Button>}
            </div>
            {!app.online ? <div style={{ marginTop: 12 }}><PolicyNote tone="warning">Connect to the internet to confirm current price, stock and payment options.</PolicyNote></div> : null}
          </aside>
        </div>
      ) : (
        <EmptyState emoji="◇" title="Your cart is empty" body="Saved products stay separate until you decide to buy.">
          <Link href="/discover" className="button">Discover</Link>
        </EmptyState>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return <LiveCheckoutPage />;
  }
  const items = PRODUCTS.filter((product) => app.cart.includes(product.id));
  const total = items.reduce((sum, product) => sum + product.price.amount, 0);
  if (!items.length) return <CartPage />;
  return (
    <div className="page">
      <PageHeader kicker="Checkout" title="Confirm purchase" subtitle="Provider availability is capability-driven; Adohi does not pretend one gateway or country is universal." />
      <div className="grid cols-2">
        <section>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Delivery</h2>
            <Field label="Country / region">
              <Select defaultValue="Ghana"><option>Ghana</option><option>Nigeria</option><option>United Kingdom</option><option>United States</option></Select>
            </Field>
            <Field label="Delivery address">
              <TextInput defaultValue="Osu, Accra" />
            </Field>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <h2 style={{ marginTop: 0 }}>Payment method</h2>
            <label className="setting-row"><span><strong>Card</strong><br /><small style={{ color: "var(--text-secondary)" }}>Available for this checkout configuration</small></span><input type="radio" defaultChecked name="payment" /></label>
            <label className="setting-row"><span><strong>Mobile money</strong><br /><small style={{ color: "var(--text-secondary)" }}>Availability depends on region/provider capability</small></span><input type="radio" name="payment" /></label>
          </div>
        </section>
        <aside className="card">
          <h2 style={{ marginTop: 0 }}>Order summary</h2>
          {items.map((product) => (
            <ObjectRow key={product.id} thumb={product.icon} title={product.title} meta={formatCharge(product.price)} />
          ))}
          <div className="setting-row"><span>Charge currency</span><strong>USD</strong></div>
          <div className="setting-row"><span>Estimated total</span><strong>{formatCharge({ amount: total, currency: "USD" })}</strong></div>
          <PolicyNote><strong>Return terms are snapshotted with this order.</strong><br />You can review the exact purchase terms later even if the seller changes future policy.</PolicyNote>
          <div className="card-actions">
            <Button disabled={!app.online} onClick={() => void app.placeOrder()}>Place simulated order</Button>
          </div>
          {!app.online ? <PolicyNote tone="warning">Server confirmation required. Adohi will not report an offline purchase as successful.</PolicyNote> : null}
        </aside>
      </div>
    </div>
  );
}

export function OrdersListPage() {
  const app = useApp();
  if (app.dataMode === "live") {
    return <LiveOrdersPage />;
  }
  const business = app.activeSpace.type === "Business";
  return (
    <div className="page">
      <PageHeader
        kicker={business ? "Business" : "Personal"}
        title={business ? "Orders" : "Purchases"}
        subtitle={business ? "Manage fulfillment and exceptions." : "Orders across participating stores appear here."}
      />
      <div className="card">
        <ObjectRow
          thumb="🎒"
          title={app.order.productTitle}
          meta={`${app.order.id} · ${formatCharge(app.order.amount)} · ${app.order.state}`}
          action={<Link href={`/orders/${app.order.id}`} className="button secondary small">Open</Link>}
        />
        {business ? (
          <ObjectRow
            thumb="📦"
            title="2 orders need fulfillment"
            meta="Oldest exception: 2h 18m"
            action={<Button variant="secondary" small onClick={() => app.demoAction("Review")}>Review</Button>}
          />
        ) : null}
      </div>
    </div>
  );
}

export function OrderDetailPage({ id }: { id: string }) {
  const app = useApp();
  if (app.dataMode === "live") {
    return <LiveOrderDetailPage id={id} />;
  }
  const order = { ...app.order, id: app.order.id || id };
  return (
    <div className="page">
      <PageHeader
        kicker="Order"
        title={order.id}
        subtitle={`${order.productTitle} · ${formatCharge(order.amount)}`}
        actions={<Chip tone={order.delivered ? "public" : "unlisted"}>{order.delivered ? "Delivered" : order.state}</Chip>}
      />
      <div className="grid cols-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Delivery progress</h2>
          <Timeline items={[
            { title: "Order paid", meta: "Payment confirmed", state: "done" },
            { title: "Ready", meta: "Seller prepared the order", state: "done" },
            { title: "Out for delivery", meta: "Today · 2:10 PM", state: "done" },
            { title: order.delivered ? "Delivered" : "Awaiting delivery confirmation", meta: order.delivered ? "Confirmed by authorized delivery actor" : "Receive and inspect the item before sharing your code", state: order.delivered ? "done" : "current" },
          ]} />
        </section>
        <aside className="card">
          {!order.delivered ? (
            <>
              <h2 style={{ marginTop: 0 }}>Your confirmation code</h2>
              <p style={{ fontSize: 36, letterSpacing: ".18em", fontWeight: 900 }}>{order.confirmationCode}</p>
              <PolicyNote tone="warning"><strong>Only give this code after you have actually received and inspected the order.</strong><br />The code is one delivery signal, not the only possible dispute evidence.</PolicyNote>
              <div className="card-actions">
                <Button variant="secondary" onClick={app.confirmDelivery}>Demo authorized confirmation</Button>
                <Button variant="ghost" onClick={() => app.openModal("delivery-problem")}>I have a delivery problem</Button>
              </div>
            </>
          ) : (
            <>
              <h2 style={{ marginTop: 0 }}>Delivered</h2>
              <PolicyNote tone="success">Delivery confirmation recorded. Purchase-specific return terms remain available below.</PolicyNote>
              <div className="card-actions"><Button variant="secondary" onClick={() => app.openModal("return")}>Request return/refund</Button></div>
            </>
          )}
          <hr style={{ border: 0, borderTop: "1px solid var(--border)", margin: "20px 0" }} />
          <h3>Return / refund</h3>
          <p>{order.returnState ? <Chip tone="unlisted">{order.returnState}</Chip> : "Eligible according to the terms captured when you purchased."}</p>
          <Button variant="link" onClick={() => app.openModal("policy")}>View purchase terms</Button>
        </aside>
      </div>
    </div>
  );
}
