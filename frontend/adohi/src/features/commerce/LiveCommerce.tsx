"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ObjectRow, PageHeader, PolicyNote } from "@/components/patterns";
import { Button, Chip, EmptyState, Field, Select, Switch, TextArea, TextInput } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { useApp } from "@/context/AppProvider";
import { formatCharge } from "@/domains/money";
import { AdohiApiError } from "@/services/api/errors";
import type { AdohiCart, AdohiOrder, AdohiProduct, CheckoutResult } from "@/services/api/types";
import {
  cartRepository,
  checkoutRepository,
  collectionCatalogRepository,
  orderRepository,
  productRepository,
  sellerCommerceRepository,
} from "@/repositories/commerce";
import { decisionRepository, planRepository, taskRepository } from "@/repositories/tools";
import { StripeCardForm } from "@/features/commerce/StripeCardForm";
import { resumeCopy } from "@/services/identity/continue";
import { useResumeIntent } from "@/services/identity/use-resume-intent";

function money(value?: { amount: number; currency: string }) {
  if (!value) return formatCharge({ amount: 0, currency: "USD" });
  const currency = ["USD", "GHS", "EUR", "GBP", "NGN", "KES"].includes(value.currency)
    ? value.currency
    : "USD";
  return formatCharge({ amount: value.amount, currency: currency as "USD" });
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof AdohiApiError) return error.message;
  return fallback;
}

function lineThumb(imageUrl: string | null | undefined) {
  if (!imageUrl) return "package";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={imageUrl} alt="" />
  );
}

export function LiveProductPage({ id }: { id: string }) {
  const app = useApp();
  const router = useRouter();
  const [product, setProduct] = useState<AdohiProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const spaceForRead = app.authenticated && app.activeSpace.id !== "guest" ? app.activeSpace.id : null;

  useEffect(() => {
    let cancelled = false;
    void productRepository
      .get(id, spaceForRead)
      .then((row) => {
        if (cancelled) return;
        setProduct(row);
        setVariantId(row.variants[0]?.id ?? "");
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, "This product isn't available."));
      });
    return () => {
      cancelled = true;
    };
  }, [id, spaceForRead]);

  const saveProduct = useCallback(async () => {
    const spaceId = app.personalSpaceId;
    if (!spaceId) {
      app.toast("Couldn't save", "Your Personal Space isn't ready yet.");
      return;
    }
    setBusy("save");
    try {
      await productRepository.save(id, spaceId);
      setSaved(true);
      app.toast("Saved to your Personal Space");
      void app.refreshSpace();
    } catch (caught) {
      app.toast(errorMessage(caught, "We couldn't save this because the item is no longer available."));
    } finally {
      setBusy(null);
    }
  }, [app, id]);

  useResumeIntent(app.authenticated && Boolean(product) && !saved && busy !== "save", "save", () => saveProduct());

  if (error) {
    return (
      <div className="page">
        <PageHeader kicker="Product" title="Product isn't available" />
        <EmptyState emoji="◇" title="Couldn't load this product" body={error}>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </EmptyState>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="page">
        <PageHeader kicker="Product" title="Loading" />
        <p>Loading product…</p>
      </div>
    );
  }
  const variant = product.variants.find((item) => item.id === variantId) ?? product.variants[0];
  const groups = product.optionGroups;
  return (
    <div className="page">
      <PageHeader kicker="Product" title={product.name} subtitle={`Sold by ${product.seller}`} />
      <div className="product-layout">
        <div>
          <div className="product-media">
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt={product.name} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 16 }} />
            ) : (
              <NavIcon glyph="package" size={120} className="i8-icon" />
            )}
          </div>
          {product.imageUrls && product.imageUrls.length > 1 ? (
            <div className="product-image-picker" style={{ marginTop: 12 }}>
              {product.imageUrls.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" />
              ))}
            </div>
          ) : null}
          <section className="section">
            <h2>About</h2>
            <div className="page-subtitle" dangerouslySetInnerHTML={{ __html: product.description || "No description yet." }} />
          </section>
        </div>
        <aside className="product-panel card">
          <Chip tone={variant?.stockLevel === "OUT_OF_STOCK" ? "unlisted" : "public"}>{variant?.stockLevel ?? product.availability}</Chip>
          <h2 style={{ fontSize: 28, marginBottom: 8 }}>{product.name}</h2>
          <p>{product.seller}</p>
          <p className="price">{money(variant?.priceWithTax ?? product.price)}</p>
          {groups.map((group) => (
            <div className="field" key={group.id}>
              <label>{group.name}</label>
              <div className="option-group">
                {group.options.map((option) => {
                  const match = product.variants.find((item) => item.options.some((entry) => entry.id === option.id || entry.code === option.code));
                  const selected = Boolean(variant?.options.some((entry) => entry.id === option.id || entry.code === option.code));
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className="chip"
                      aria-pressed={selected}
                      onClick={() => match && setVariantId(match.id)}
                      style={selected ? { border: "1px solid var(--space-accent)" } : undefined}
                    >
                      {option.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="card-actions" style={{ display: "grid" }}>
            <Button
              disabled={!variant || busy !== null || !app.authenticated}
              onClick={() => {
                if (!variant) return;
                setBusy("cart");
                void cartRepository
                  .add(variant.id, 1, app.activeSpace.id)
                  .then(() => {
                    app.toast("Added to cart");
                    void app.refreshSpace();
                  })
                  .catch((caught) => app.toast(errorMessage(caught, "Could not add to cart")))
                  .finally(() => setBusy(null));
              }}
            >
              {busy === "cart" ? "Adding…" : "Add to cart"}
            </Button>
            <Button
              variant="secondary"
              disabled={!variant}
              onClick={() => {
                if (!variant) return;
                if (!app.authenticated) {
                  app.signIn(`/products/${id}`, "buy");
                  return;
                }
                void cartRepository.add(variant.id, 1, app.activeSpace.id).then(() => router.push("/checkout"));
              }}
            >
              Buy
            </Button>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {app.authenticated ? (
                <Button
                  variant="ghost"
                  disabled={busy === "save"}
                  onClick={() => void saveProduct()}
                >
                  {busy === "save" ? resumeCopy("save") : saved ? "Saved ✓" : "Save"}
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => app.signIn(`/products/${id}`, "save")}>
                  Save
                </Button>
              )}
              <Button
                variant="ghost"
                disabled={!app.authenticated}
                onClick={() => {
                  void decisionRepository.create(`Compare ${product.name}`, app.activeSpace.id).then(async (decision) => {
                    await decisionRepository.addCandidate(decision.id, product.name, app.activeSpace.id, {
                      memberType: "external_reference",
                      memberId: product.id,
                    });
                    void app.refreshSpace();
                    router.push(`/decisions/${decision.id}`);
                  });
                }}
              >
                Compare
              </Button>
            </div>
            <Button
              variant="ghost"
              disabled={!app.authenticated}
              onClick={() => {
                void productRepository.save(product.id, app.activeSpace.id).then(() => {
                  app.shareObject("product", product.id);
                  void app.refreshSpace();
                });
              }}
            >
              Share
            </Button>
            <Button
              variant="ghost"
              disabled={!app.authenticated}
              onClick={() => {
                void planRepository.create(`Buy ${product.name}`, app.activeSpace.id, "commerce").then(async (plan) => {
                  await taskRepository.create(
                    {
                      title: `Research ${product.name}`,
                      planId: plan.id,
                      subjectType: "external_reference",
                      subjectId: product.id,
                    },
                    app.activeSpace.id,
                  );
                  void app.refreshSpace();
                  router.push(`/plans/${plan.id}`);
                });
              }}
            >
              Add to plan
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function LiveCartPage() {
  const app = useApp();
  const [cart, setCart] = useState<AdohiCart | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!app.authenticated) return;
    void cartRepository
      .get(app.activeSpace.id)
      .then(setCart)
      .catch((caught) => setError(errorMessage(caught, "Cart isn't available.")));
  }, [app.activeSpace.id, app.authenticated]);
  if (!app.ready) {
    return (
      <div className="page">
        <PageHeader kicker="Commerce" title="Cart" />
        <p>Loading cart…</p>
      </div>
    );
  }
  if (!app.authenticated) {
    return (
      <div className="page">
        <PageHeader kicker="Commerce" title="Cart" />
        <EmptyState emoji="◇" title="Sign in to use cart" body="Cart stays inside Adohi and uses your current Space.">
          <Button onClick={() => app.signIn("/cart")}>Sign in</Button>
        </EmptyState>
      </div>
    );
  }
  if (error) {
    return (
      <div className="page">
        <PageHeader kicker="Commerce" title="Cart" />
        <EmptyState emoji="◇" title="Couldn't load cart" body={error}>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </EmptyState>
      </div>
    );
  }
  if (!cart) {
    return (
      <div className="page">
        <PageHeader kicker="Commerce" title="Cart" />
        <p>Loading cart…</p>
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Commerce" title="Cart" subtitle="Price and stock are confirmed by Adohi's commerce API." />
      {cart.lines.length ? (
        <div className="grid cols-2">
          <section className="card">
            {cart.lines.map((line) => (
              <ObjectRow
                key={line.id}
                thumb={lineThumb(line.imageUrl)}
                title={line.productName}
                meta={`${line.variantName} · qty ${line.quantity} · ${money(line.linePrice)}`}
                action={
                  <span className="header-actions">
                    <Button
                      variant="ghost"
                      small
                      onClick={() => void cartRepository.adjust(line.id, line.quantity + 1, app.activeSpace.id).then(setCart)}
                    >
                      +
                    </Button>
                    <Button
                      variant="ghost"
                      small
                      onClick={() => void cartRepository.adjust(line.id, Math.max(0, line.quantity - 1), app.activeSpace.id).then(setCart)}
                    >
                      −
                    </Button>
                    <Button variant="link" onClick={() => void cartRepository.remove(line.id, app.activeSpace.id).then(setCart)}>
                      Remove
                    </Button>
                  </span>
                }
              />
            ))}
          </section>
          <aside className="card">
            <h2 style={{ marginTop: 0 }}>Summary</h2>
            <div className="setting-row"><span>Items</span><strong>{money(cart.subTotal)}</strong></div>
            <div className="setting-row"><span>Total</span><strong>{money(cart.total)}</strong></div>
            <div className="card-actions">
              <Link href="/checkout" className="button">Continue to checkout</Link>
            </div>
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

function isStripeCode(code: string) {
  return code === "stripe" || code.startsWith("stripe");
}

async function waitForPaidOrder(orderCode: string, spaceId: string): Promise<AdohiOrder> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      return await checkoutRepository.finalize(orderCode, spaceId);
    } catch (caught) {
      lastError = caught;
      await new Promise((resolve) => setTimeout(resolve, 750 + attempt * 150));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Payment is still processing");
}

export function LiveCheckoutPage() {
  const app = useApp();
  const router = useRouter();
  const [cart, setCart] = useState<AdohiCart | null>(null);
  const [shippingId, setShippingId] = useState("");
  const [methods, setMethods] = useState<Array<{ id: string; name: string }>>([]);
  const [stripeMethod, setStripeMethod] = useState<{ code: string } | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<CheckoutResult | null>(null);

  useEffect(() => {
    if (!app.authenticated) return;
    void Promise.all([
      cartRepository.get(app.activeSpace.id),
      checkoutRepository.shippingMethods(app.activeSpace.id),
      checkoutRepository.paymentMethods(app.activeSpace.id),
    ]).then(([nextCart, shipping, payments]) => {
      setCart(nextCart);
      setMethods(shipping.items);
      setShippingId(shipping.items[0]?.id ?? "");
      const stripe = payments.items.find((item) => item.isEligible && isStripeCode(item.code));
      setStripeMethod(stripe ? { code: stripe.code } : null);
    });
  }, [app.activeSpace.id, app.authenticated]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderCode = params.get("order_code");
    if (params.get("stripe_return") !== "1" || !orderCode || !app.authenticated) return;
    setBusy(true);
    void waitForPaidOrder(orderCode, app.activeSpace.id)
      .then((order) => {
        app.toast("Order placed", order.code);
        router.push(`/orders/${order.id}`);
      })
      .catch((caught) => setError(errorMessage(caught, "Payment is still processing")))
      .finally(() => setBusy(false));
  }, [app.activeSpace.id, app.authenticated, router]);

  function completeStripe(orderCode: string) {
    setBusy(true);
    setError(null);
    void waitForPaidOrder(orderCode, app.activeSpace.id)
      .then((order) => {
        app.toast("Order placed", order.code);
        router.push(`/orders/${order.id}`);
      })
      .catch((caught) => setError(errorMessage(caught, "Payment is still processing")))
      .finally(() => setBusy(false));
  }

  if (!cart?.lines.length && !pending) return <LiveCartPage />;

  return (
    <div className="page">
      <PageHeader kicker="Checkout" title="Confirm purchase" subtitle={stripeMethod ? "Pay with Stripe. Adohi confirms the order after the webhook settles." : "Adohi will not report success until Vendure accepts payment."} />
      <div className="grid cols-2">
        <section className="card">
          <Field label="Email">
            <TextInput value={email} onChange={(event) => setEmail(event.target.value)} disabled={Boolean(pending)} />
          </Field>
          <Field label="Full name">
            <TextInput value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={Boolean(pending)} />
          </Field>
          <Field label="Street">
            <TextInput value={street} onChange={(event) => setStreet(event.target.value)} disabled={Boolean(pending)} />
          </Field>
          <Field label="City">
            <TextInput value={city} onChange={(event) => setCity(event.target.value)} disabled={Boolean(pending)} />
          </Field>
          <Field label="Shipping">
            <Select value={shippingId} onChange={(event) => setShippingId(event.target.value)} disabled={Boolean(pending)}>
              {methods.map((method) => (
                <option key={method.id} value={method.id}>{method.name}</option>
              ))}
            </Select>
          </Field>
        </section>
        <aside className="card">
          {(pending ? pending.lines : cart?.lines ?? []).map((line) => (
            <ObjectRow key={line.id} thumb={lineThumb(line.imageUrl)} title={line.productName} meta={money(line.linePrice)} />
          ))}
          <div className="setting-row"><span>Total</span><strong>{money(pending?.total ?? cart?.total)}</strong></div>
          {error ? <PolicyNote tone="warning">{error}</PolicyNote> : null}
          {pending?.clientSecret && pending.publishableKey ? (
            <StripeCardForm
              clientSecret={pending.clientSecret}
              publishableKey={pending.publishableKey}
              orderCode={pending.code}
              onPaid={() => completeStripe(pending.code)}
              onError={(message) => setError(message)}
            />
          ) : pending?.clientSecret ? (
            <PolicyNote tone="warning">
              Stripe is waiting for a publishable key. Add STRIPE_PUBLISHABLE_KEY (starts with pk_) to platform-core/.env and restart Core.
            </PolicyNote>
          ) : (
            <div className="card-actions">
              <Button
                disabled={busy || !email || !fullName || !street || !city || !shippingId}
                onClick={() => {
                  setBusy(true);
                  setError(null);
                  const [firstName, ...rest] = fullName.trim().split(" ");
                  void checkoutRepository
                    .place(
                      {
                        email,
                        firstName: firstName || "Customer",
                        lastName: rest.join(" ") || "Adohi",
                        shippingMethodId: shippingId,
                        paymentMethodCode: stripeMethod?.code ?? "standard-payment",
                        shippingAddress: {
                          fullName,
                          streetLine1: street,
                          city,
                          postalCode: "00000",
                          countryCode: "US",
                        },
                      },
                      app.activeSpace.id,
                    )
                    .then((order) => {
                      if (order.requiresAction && order.clientSecret && order.publishableKey) {
                        setPending(order);
                        return;
                      }
                      app.toast("Order placed", order.code);
                      router.push(`/orders/${order.id}`);
                    })
                    .catch((caught) => setError(errorMessage(caught, "Checkout failed")))
                    .finally(() => setBusy(false));
                }}
              >
                {busy ? "Preparing payment…" : stripeMethod ? "Continue to payment" : "Place order"}
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export function LiveOrdersPage() {
  const app = useApp();
  const seller = app.activeSpace.type === "Business" && app.can("commerce.orders.manage");
  const [orders, setOrders] = useState<AdohiOrder[]>([]);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!app.authenticated) return;
    const load = seller
      ? sellerCommerceRepository.orders(app.activeSpace.id)
      : orderRepository.list(app.activeSpace.id);
    void load
      .then((response) => {
        setOrders(response.items);
        setEmpty(response.items.length === 0);
      })
      .catch((caught) => setError(errorMessage(caught, "Orders aren't available.")));
  }, [app.activeSpace.id, app.authenticated, seller]);

  return (
    <div className="page">
      <PageHeader kicker={seller ? "Business" : "Personal"} title={seller ? "Orders" : "Purchases"} />
      {error ? (
        <EmptyState emoji="◇" title="Couldn't load orders" body={error}><Button onClick={() => window.location.reload()}>Retry</Button></EmptyState>
      ) : empty ? (
        <EmptyState emoji="◇" title={seller ? "No orders yet" : "No purchases yet"} body="This list stays empty until a real order exists." />
      ) : (
        <div className="card">
          {orders.map((order) => (
            <ObjectRow
              key={order.id}
              thumb="package"
              title={order.code}
              meta={`${order.state} · ${money(order.total)}`}
              action={<Link href={`/orders/${seller ? order.id : order.id}`} className="button secondary small">Open</Link>}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function LiveOrderDetailPage({ id }: { id: string }) {
  const app = useApp();
  const seller = app.activeSpace.type === "Business" && app.can("commerce.orders.manage");
  const [order, setOrder] = useState<AdohiOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = seller
      ? sellerCommerceRepository.order(id, app.activeSpace.id)
      : orderRepository.get(id, app.activeSpace.id);
    void load.then(setOrder).catch((caught) => setError(errorMessage(caught, "Order isn't available.")));
  }, [app.activeSpace.id, id, seller]);

  if (error) {
    return (
      <div className="page">
        <PageHeader kicker="Order" title="Order isn't available" />
        <EmptyState emoji="◇" title="Couldn't load this order" body={error}>
          <Link href={seller ? "/orders" : "/purchases"} className="button">Back</Link>
        </EmptyState>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="page">
        <PageHeader kicker="Order" title="Loading" />
        <p>Loading order…</p>
      </div>
    );
  }
  return (
    <div className="page">
      <PageHeader kicker="Order" title={order.code} subtitle={order.state} actions={<Chip>{order.paymentState ?? order.state}</Chip>} />
      <div className="grid cols-2">
        <section className="card">
          {order.lines.map((line) => (
            <ObjectRow key={line.id} thumb={lineThumb(line.imageUrl)} title={line.productName} meta={`${line.quantity} × ${money(line.unitPrice)}`} />
          ))}
        </section>
        <aside className="card">
          <div className="setting-row"><span>Total</span><strong>{money(order.total)}</strong></div>
          <div className="setting-row"><span>Fulfillment</span><span>{order.fulfillments?.[0]?.state ?? "Not fulfilled"}</span></div>
          {seller ? (
            <Button
              onClick={() => {
                void sellerCommerceRepository
                  .fulfill(
                    order.id,
                    order.lines.map((line) => ({ orderLineId: line.id, quantity: line.quantity })),
                    app.activeSpace.id,
                  )
                  .then(setOrder)
                  .catch((caught) => app.toast(errorMessage(caught, "Fulfillment failed")));
              }}
            >
              Fulfill
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                void orderRepository
                  .requestReturn(order.id, "changed_mind", app.activeSpace.id)
                  .then(setOrder)
                  .catch((caught) => app.toast(errorMessage(caught, "Return was not accepted")));
              }}
            >
              Request return
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}

export function LiveDiscoverProducts() {
  const app = useApp();
  const [products, setProducts] = useState<AdohiProduct[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void productRepository
      .list(app.activeSpace.id, "?take=54")
      .then((response) => setProducts(response.items))
      .catch((caught) => setError(errorMessage(caught, "Catalog isn't available.")));
  }, [app.activeSpace.id]);
  if (error) {
    return <EmptyState emoji="⌕" title="Couldn't load products" body={error}><Button onClick={() => window.location.reload()}>Retry</Button></EmptyState>;
  }
  if (!products.length) {
    return <EmptyState emoji="⌕" title="No products yet" body="When the catalog has items, they appear here." />;
  }
  return (
    <div className="grid cols-3">
      {products.map((product) => (
        <Link
          href={`/products/${product.id}`}
          className="card interactive"
          key={product.id}
          style={{ textDecoration: "none", color: "inherit" }}
          aria-label={`View ${product.name}`}
        >
          <div className="object-thumb" style={{ width: "100%", height: 150, marginBottom: 14, overflow: "hidden" }}>
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <NavIcon glyph="package" size={64} className="i8-icon" />
            )}
          </div>
          <Chip tone="public">{product.availability}</Chip>
          <h3 style={{ marginTop: 10 }}>{product.name}</h3>
          <p>{product.seller}</p>
          <p className="price" style={{ fontSize: 21, marginTop: 10 }}>{money(product.price)}</p>
          <div className="card-actions">
            <span className="button secondary small">View</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

export function LiveCatalogPage() {
  const app = useApp();
  const [products, setProducts] = useState<AdohiProduct[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void sellerCommerceRepository
      .products(app.activeSpace.id)
      .then((response) => setProducts(response.items))
      .catch((caught) => setError(errorMessage(caught, "Catalog isn't available.")));
  }, [app.activeSpace.id]);
  return (
    <div className="page">
      <PageHeader kicker="Business · Catalog" title="Catalog" actions={app.can("commerce.products.manage") ? <Link href="/create/product" className="button">＋ Add product</Link> : null} />
      {error ? <EmptyState emoji="▦" title="Couldn't load catalog" body={error} /> : null}
      {!error && !products.length ? <EmptyState emoji="▦" title="No products yet" body="Create a product in this Space. Sample store products stay in Discover, not in your catalog." /> : null}
      {products.length ? (
        <>
          <div className="table-wrap seller-table">
            <table>
              <thead>
                <tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{money(product.price)}</td>
                    <td>{product.variants[0]?.stockOnHand ?? product.availability}</td>
                    <td><Chip tone={product.enabled ? "public" : "unlisted"}>{product.enabled ? "Active" : "Disabled"}</Chip></td>
                    <td><Link href={`/products/${product.id}`} className="link-button">Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="seller-cards">
            {products.map((product) => (
              <article className="card" key={product.id}>
                <h3 style={{ marginTop: 0 }}>{product.name}</h3>
                <p>{money(product.price)} · {product.availability}</p>
                <Link href={`/products/${product.id}`} className="button secondary small">Open</Link>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

export function LiveInventoryPage() {
  const app = useApp();
  const [rows, setRows] = useState<Array<{ productId: string; productName: string; variantId: string; variantName: string; sku: string; stockOnHand: number | null; available: string }>>([]);
  useEffect(() => {
    void sellerCommerceRepository.inventory(app.activeSpace.id).then((response) => setRows(response.items));
  }, [app.activeSpace.id]);
  return (
    <div className="page">
      <PageHeader kicker="Business" title="Inventory" />
      {!rows.length ? <EmptyState emoji="▦" title="No inventory yet" body="Products you create in this Space appear here." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Variant</th><th>SKU</th><th>On hand</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.variantId}>
                  <td>{row.productName}</td>
                  <td>{row.variantName}</td>
                  <td>{row.sku}</td>
                  <td>{row.stockOnHand ?? "—"}</td>
                  <td>{row.available}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function LivePromotionsPage() {
  const app = useApp();
  const [items, setItems] = useState<Array<{ id: string; name: string; enabled: boolean; couponCode: string | null }>>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    void sellerCommerceRepository.promotions(app.activeSpace.id).then((response) => setItems(response.items));
  }, [app.activeSpace.id]);
  return (
    <div className="page">
      <PageHeader kicker="Business" title="Promotions" subtitle="Coupon promotions are stored in Vendure. Adohi advertising stays on Promote." />
      <section className="card">
        <Field label="Name"><TextInput value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Coupon code"><TextInput value={code} onChange={(event) => setCode(event.target.value)} /></Field>
        <Button
          onClick={() => {
            void sellerCommerceRepository.createPromotion({ name, couponCode: code, percentOff: 10 }, app.activeSpace.id).then(() =>
              sellerCommerceRepository.promotions(app.activeSpace.id).then((response) => setItems(response.items)),
            );
          }}
        >
          Create promotion
        </Button>
      </section>
      {!items.length ? <EmptyState emoji="◎" title="No promotions yet" body="Create a coupon when you have a discount to offer." /> : (
        <div className="card" style={{ marginTop: 16 }}>
          {items.map((item) => (
            <ObjectRow key={item.id} thumb="discount" title={item.name} meta={item.couponCode ?? "No coupon"} action={<Chip>{item.enabled ? "On" : "Off"}</Chip>} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LiveChannelsPage() {
  const app = useApp();
  const [items, setItems] = useState<Array<{ id: string; code: string; currencyCode: string }>>([]);
  useEffect(() => {
    void sellerCommerceRepository.channels(app.activeSpace.id).then((response) => setItems(response.items)).catch(() => setItems([]));
  }, [app.activeSpace.id]);
  return (
    <div className="page">
      <PageHeader kicker="Business" title="Channels" subtitle="A Space is not a channel. This lists Vendure sales channels you are entitled to see." />
      {!items.length ? <EmptyState emoji="▦" title="No extra channels" body="The default store channel remains in use." /> : (
        <div className="card">
          {items.map((item) => (
            <ObjectRow key={item.id} thumb="plugin" title={item.code} meta={item.currencyCode} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LiveCustomersPage() {
  const app = useApp();
  const [items, setItems] = useState<Array<{ id: string; name: string; email: string }>>([]);
  useEffect(() => {
    void sellerCommerceRepository.customers(app.activeSpace.id).then((response) => setItems(response.items)).catch(() => setItems([]));
  }, [app.activeSpace.id]);
  return (
    <div className="page">
      <PageHeader kicker="Business" title="Customers" subtitle="Commerce customers are not Adohi identities. Emails are masked." />
      {!items.length ? <EmptyState emoji="◌" title="No customers yet" body="People who buy from this store appear here." /> : (
        <div className="card">
          {items.map((item) => (
            <ObjectRow key={item.id} thumb="people" title={item.name} meta={item.email} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LiveDashboardCards() {
  const app = useApp();
  const [stats, setStats] = useState<{ productCount: number; orderCount: number; pendingFulfillment: number; lowStock: number } | null>(null);
  useEffect(() => {
    if (!app.can("commerce.analytics")) return;
    void sellerCommerceRepository.dashboard(app.activeSpace.id).then(setStats).catch(() => setStats({ productCount: 0, orderCount: 0, pendingFulfillment: 0, lowStock: 0 }));
  }, [app.activeSpace.id, app.can]);
  if (!stats) {
    return <PolicyNote>Orders and catalog in this Space use the Adohi commerce API. Nothing here is fabricated.</PolicyNote>;
  }
  if (!stats.orderCount && !stats.productCount) {
    return <EmptyState emoji="◇" title="No sales yet" body="Create a product, then orders will appear here when buyers check out." />;
  }
  return (
    <section className="section grid cols-2">
      <article className="card">
        <h2 style={{ marginTop: 0 }}>Needs attention</h2>
        <p>{stats.pendingFulfillment} orders waiting for fulfillment</p>
        <p>{stats.lowStock} low-stock variants</p>
        <Link href="/orders" className="button">Open orders</Link>
      </article>
      <article className="card">
        <h2 style={{ marginTop: 0 }}>Catalog</h2>
        <p>{stats.productCount} products · {stats.orderCount} orders</p>
        <Link href="/catalog" className="button secondary">Catalog</Link>
      </article>
    </section>
  );
}

export function LiveCreateProduct() {
  const app = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("10");
  const [stock, setStock] = useState("5");
  const [enabled, setEnabled] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [collections, setCollections] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [optionGroups, setOptionGroups] = useState<Array<{ name: string; options: string }>>([]);
  const [variants, setVariants] = useState<Array<{ name: string; sku: string; price: string; stock: string; optionValues: string[] }>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void collectionCatalogRepository
      .list(app.activeSpace.id)
      .then((response) => setCollections(response.items ?? []))
      .catch(() => setCollections([]));
  }, [app.activeSpace.id]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  function generateVariants() {
    const groups = optionGroups
      .map((group) => ({
        name: group.name.trim(),
        options: group.options.split(",").map((option) => option.trim()).filter(Boolean),
      }))
      .filter((group) => group.name && group.options.length);
    if (!groups.length) {
      setVariants([]);
      return;
    }
    const combos = groups.reduce<string[][]>((acc, group) => acc.flatMap((prefix) => group.options.map((option) => [...prefix, option])), [[]] as string[][]);
    setVariants(
      combos.map((optionValues, index) => ({
        name: optionValues.join(" / "),
        sku: sku ? `${sku}-${index + 1}` : "",
        price,
        stock,
        optionValues,
      })),
    );
  }

  return (
    <div className="page">
      <PageHeader
        kicker="Create"
        title="Product"
        subtitle="Creates the product in Vendure: images, description, variants, collections and catalog visibility."
      />
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <Field label="Name">
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="32-Inch Monitor" />
        </Field>
        <Field label="Slug" hint="Leave blank to generate from the name.">
          <TextInput value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="32-inch-monitor" />
        </Field>
        <Field label="Description">
          <TextArea value={description} onChange={(event) => setDescription(event.target.value)} rows={5} placeholder="What the buyer should know." />
        </Field>
        <div className="grid cols-3">
          <Field label="SKU">
            <TextInput value={sku} onChange={(event) => setSku(event.target.value)} placeholder="MON-32" />
          </Field>
          <Field label="Price">
            <TextInput value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" />
          </Field>
          <Field label="Stock">
            <TextInput value={stock} onChange={(event) => setStock(event.target.value)} inputMode="numeric" />
          </Field>
        </div>
        <div className="setting-row">
          <div>
            <strong>Enabled in catalog</strong>
            <p>Off keeps the product as a Vendure draft until you enable it.</p>
          </div>
          <Switch on={enabled} label="Enabled in catalog" onToggle={() => setEnabled((current) => !current)} />
        </div>
        <Field label="Images" hint="First image becomes the featured Vendure asset. You can add a gallery.">
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
          {previews.length ? (
            <div className="product-image-picker">
              {previews.map((src, index) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" data-featured={index === 0 ? "true" : undefined} />
              ))}
            </div>
          ) : null}
        </Field>
        {collections.length ? (
          <Field label="Collections">
            <div className="modal-list">
              {collections.map((collection) => {
                const on = collectionIds.includes(collection.id);
                return (
                  <button
                    key={collection.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setCollectionIds((current) =>
                        on ? current.filter((id) => id !== collection.id) : [...current, collection.id],
                      )
                    }
                  >
                    <span className="glyph">{on ? "✓" : ""}</span>
                    <span>
                      <strong>{collection.name}</strong>
                      <small>{collection.slug}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </Field>
        ) : null}
        <div>
          <SectionHeadInline title="Option groups" />
          <p className="page-subtitle">Optional. Size, color and other Vendure options generate a variant for each combination.</p>
          {optionGroups.map((group, index) => (
            <div className="grid cols-2" key={index} style={{ marginTop: 10 }}>
              <Field label="Group name">
                <TextInput
                  value={group.name}
                  onChange={(event) =>
                    setOptionGroups((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, name: event.target.value } : row)))
                  }
                  placeholder="Size"
                />
              </Field>
              <Field label="Options" hint="Comma-separated">
                <TextInput
                  value={group.options}
                  onChange={(event) =>
                    setOptionGroups((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, options: event.target.value } : row)))
                  }
                  placeholder="S, M, L"
                />
              </Field>
            </div>
          ))}
          <div className="card-actions" style={{ marginTop: 12 }}>
            <Button variant="secondary" onClick={() => setOptionGroups((current) => [...current, { name: "", options: "" }])}>
              Add option group
            </Button>
            {optionGroups.length ? (
              <Button variant="ghost" onClick={generateVariants}>
                Generate variants
              </Button>
            ) : null}
          </div>
        </div>
        {variants.length ? (
          <div>
            <SectionHeadInline title="Variants" />
            {variants.map((variant, index) => (
              <div className="grid cols-4" key={`${variant.optionValues.join("-")}-${index}`} style={{ marginTop: 10 }}>
                <Field label="Name">
                  <TextInput
                    value={variant.name}
                    onChange={(event) =>
                      setVariants((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, name: event.target.value } : row)))
                    }
                  />
                </Field>
                <Field label="SKU">
                  <TextInput
                    value={variant.sku}
                    onChange={(event) =>
                      setVariants((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, sku: event.target.value } : row)))
                    }
                  />
                </Field>
                <Field label="Price">
                  <TextInput
                    value={variant.price}
                    onChange={(event) =>
                      setVariants((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, price: event.target.value } : row)))
                    }
                  />
                </Field>
                <Field label="Stock">
                  <TextInput
                    value={variant.stock}
                    onChange={(event) =>
                      setVariants((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, stock: event.target.value } : row)))
                    }
                  />
                </Field>
              </div>
            ))}
          </div>
        ) : null}
        <Button
          disabled={busy || !name}
          onClick={() => {
            setBusy(true);
            void (async () => {
              let featuredAssetId: string | undefined;
              let assetIds: string[] = [];
              if (files.length) {
                const uploaded = await sellerCommerceRepository.uploadAssets(files, app.activeSpace.id);
                assetIds = uploaded.items.map((item) => item.id);
                featuredAssetId = assetIds[0];
              }
              const groups = optionGroups
                .map((group) => ({
                  name: group.name.trim(),
                  options: group.options.split(",").map((option) => option.trim()).filter(Boolean),
                }))
                .filter((group) => group.name && group.options.length);
              const product = await sellerCommerceRepository.createProduct(
                {
                  name,
                  slug: slug.trim() || undefined,
                  description: description.trim() || undefined,
                  sku: sku.trim() || undefined,
                  price: Number(price),
                  stockOnHand: Number(stock),
                  enabled,
                  featuredAssetId,
                  assetIds: assetIds.length ? assetIds : undefined,
                  collectionIds: collectionIds.length ? collectionIds : undefined,
                  optionGroups: groups.length ? groups : undefined,
                  variants: variants.length
                    ? variants.map((variant) => ({
                        name: variant.name,
                        sku: variant.sku || undefined,
                        price: Number(variant.price || price),
                        stockOnHand: Number(variant.stock || stock),
                        optionValues: variant.optionValues,
                      }))
                    : undefined,
                },
                app.activeSpace.id,
              );
              router.push(`/products/${product.id}`);
            })()
              .catch((caught) => app.toast(errorMessage(caught, "Could not create product")))
              .finally(() => setBusy(false));
          }}
        >
          {busy ? "Saving in Vendure…" : "Save and publish"}
        </Button>
      </section>
    </div>
  );
}

function SectionHeadInline({ title }: { title: string }) {
  return <h3 style={{ margin: "8px 0 0" }}>{title}</h3>;
}

export function useLiveProductNames() {
  return useMemo(() => [] as string[], []);
}
