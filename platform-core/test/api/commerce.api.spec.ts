import type { INestApplication } from "@nestjs/common";
import { createHmac } from "node:crypto";
import request from "supertest";
import { InMemoryCommerceProvider } from "../../src/commerce/in-memory.commerce-provider";
import { SpaceType } from "../../src/common/enums";
import { COMMERCE_PROVIDER } from "../../src/common/tokens";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("commerce API", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
    const provider = app.get(COMMERCE_PROVIDER);
    if (provider instanceof InMemoryCommerceProvider) {
      provider.reset();
    }
  });

  async function provision(subject: string) {
    const response = await request(app.getHttpServer()).get("/api/v1/me/context").set(subjectHeader(subject)).expect(200);
    return response.body;
  }

  async function businessSpace(subject: string, name: string) {
    const ctx = await provision(subject);
    const created = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader(subject))
      .send({
        accountId: ctx.activeContext.account.id,
        name,
        type: SpaceType.BUSINESS,
      })
      .expect(201);
    return {
      headers: { ...subjectHeader(subject), "X-Adohi-Space-Id": created.body.id },
      spaceId: created.body.id as string,
      personalHeaders: { ...subjectHeader(subject), "X-Adohi-Space-Id": ctx.activeContext.space.id },
    };
  }

  it("lists real sample catalog products without auth", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const names = response.body.items.map((item: { name: string }) => item.name);
    expect(names).toEqual(expect.arrayContaining(["Instant Camera", "Camera Lens", "Laptop"]));
    expect(response.body.items[0].id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.body.items[0].price.amount).toBeGreaterThan(0);
  });

  it("returns product detail through an Adohi id", async () => {
    const listed = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const camera = listed.body.items.find((item: { name: string }) => item.name === "Instant Camera");
    const detail = await request(app.getHttpServer()).get(`/api/v1/commerce/products/${camera.id}`).expect(200);
    expect(detail.body.name).toBe("Instant Camera");
    expect(detail.body.variants.length).toBeGreaterThan(0);
  });

  it("rejects unauthenticated cart access", async () => {
    await request(app.getHttpServer()).get("/api/v1/commerce/cart").expect(401);
  });

  it("adds to cart, checks out, and lists the order", async () => {
    const alice = await provision("alice-buyer");
    const headers = { ...subjectHeader("alice-buyer"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const listed = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const camera = listed.body.items.find((item: { name: string }) => item.name === "Instant Camera");
    const variantId = camera.variants[0].id;
    await request(app.getHttpServer())
      .post("/api/v1/commerce/cart/items")
      .set(headers)
      .send({ variantId, quantity: 1 })
      .expect(201);
    const cart = await request(app.getHttpServer()).get("/api/v1/commerce/cart").set(headers).expect(200);
    expect(cart.body.totalQuantity).toBe(1);
    const methods = await request(app.getHttpServer()).get("/api/v1/commerce/checkout/shipping-methods").set(headers).expect(200);
    const checkout = await request(app.getHttpServer())
      .post("/api/v1/commerce/checkout")
      .set(headers)
      .set("Idempotency-Key", "checkout-1")
      .send({
        email: "alice@example.com",
        firstName: "Alice",
        lastName: "Buyer",
        shippingMethodId: methods.body.items[0].id,
        paymentMethodCode: "standard-payment",
        shippingAddress: {
          fullName: "Alice Buyer",
          streetLine1: "1 Market St",
          city: "Accra",
          postalCode: "00000",
          countryCode: "GH",
        },
      })
      .expect(201);
    expect(checkout.body.state).toBe("PaymentAuthorized");
    const replay = await request(app.getHttpServer())
      .post("/api/v1/commerce/checkout")
      .set(headers)
      .set("Idempotency-Key", "checkout-1")
      .send({
        email: "alice@example.com",
        firstName: "Alice",
        lastName: "Buyer",
        shippingMethodId: methods.body.items[0].id,
        paymentMethodCode: "standard-payment",
        shippingAddress: {
          fullName: "Alice Buyer",
          streetLine1: "1 Market St",
          city: "Accra",
          postalCode: "00000",
          countryCode: "GH",
        },
      })
      .expect(201);
    expect(replay.body.id).toBe(checkout.body.id);
    const orders = await request(app.getHttpServer()).get("/api/v1/commerce/orders").set(headers).expect(200);
    expect(orders.body.items.length).toBeGreaterThan(0);
  });

  it("saves a product as an Adohi SavedItem reference", async () => {
    const alice = await provision("alice-save");
    const headers = { ...subjectHeader("alice-save"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const listed = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const lens = listed.body.items.find((item: { name: string }) => item.name === "Camera Lens");
    const saved = await request(app.getHttpServer()).post(`/api/v1/commerce/products/${lens.id}/save`).set(headers).expect(201);
    expect(saved.body.objectType).toBe("product");
    expect(saved.body.source).toBe("vendure");
    const collection = await request(app.getHttpServer()).post("/api/v1/collections").set(headers).send({ name: "My Camera Setup" }).expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collection.body.id}/members`)
      .set(headers)
      .send({ memberType: "saved_item", memberId: saved.body.id })
      .expect(201);
    const decision = await request(app.getHttpServer()).post("/api/v1/decisions").set(headers).send({ title: "Which camera" }).expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/decisions/${decision.body.id}/candidates`)
      .set(headers)
      .send({ label: lens.name, memberType: "saved_item", memberId: saved.body.id })
      .expect(201);
  });

  it("isolates seller catalogs across Business Spaces", async () => {
    const alice = await businessSpace("seller-a", "Store A");
    const bob = await businessSpace("seller-b", "Store B");
    const created = await request(app.getHttpServer())
      .post("/api/v1/commerce/seller/products")
      .set(alice.headers)
      .send({ name: "Alice Tripod", price: 40, stockOnHand: 3, sku: "ALI-TRI" })
      .expect(201);
    const aliceList = await request(app.getHttpServer()).get("/api/v1/commerce/seller/products").set(alice.headers).expect(200);
    expect(aliceList.body.items.some((item: { name: string }) => item.name === "Alice Tripod")).toBe(true);
    const bobList = await request(app.getHttpServer()).get("/api/v1/commerce/seller/products").set(bob.headers).expect(200);
    expect(bobList.body.items.some((item: { name: string }) => item.name === "Alice Tripod")).toBe(false);
    await request(app.getHttpServer())
      .patch(`/api/v1/commerce/seller/products/${created.body.id}`)
      .set(bob.headers)
      .send({ name: "Hijacked" })
      .expect(403);
    await request(app.getHttpServer()).get("/api/v1/commerce/seller/products").set(alice.personalHeaders).expect(403);
  });

  it("uploads a seller product image and attaches it on create", async () => {
    const alice = await businessSpace("seller-img", "Store Images");
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const uploaded = await request(app.getHttpServer())
      .post("/api/v1/commerce/seller/assets")
      .set(alice.headers)
      .attach("files", png, { filename: "dot.png", contentType: "image/png" })
      .expect(201);
    expect(uploaded.body.items[0].id).toBeTruthy();
    const created = await request(app.getHttpServer())
      .post("/api/v1/commerce/seller/products")
      .set(alice.headers)
      .send({
        name: "Framed print",
        price: 25,
        stockOnHand: 2,
        description: "A print with a Vendure featured asset.",
        sku: "PRINT-01",
        featuredAssetId: uploaded.body.items[0].id,
        assetIds: [uploaded.body.items[0].id],
        optionGroups: [{ name: "Size", options: ["A4", "A3"] }],
        variants: [
          { name: "A4", sku: "PRINT-A4", price: 25, stockOnHand: 2, optionValues: ["A4"] },
          { name: "A3", sku: "PRINT-A3", price: 40, stockOnHand: 1, optionValues: ["A3"] },
        ],
      })
      .expect(201);
    expect(created.body.imageUrl).toContain("/commerce/assets/");
    expect(created.body.variants.length).toBe(2);
    expect(created.body.description).toBe("A print with a Vendure featured asset.");
  });

  it("returns 422 for an empty checkout", async () => {
    const alice = await provision("empty-cart");
    const headers = { ...subjectHeader("empty-cart"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    await request(app.getHttpServer())
      .post("/api/v1/commerce/checkout")
      .set(headers)
      .send({
        email: "a@example.com",
        firstName: "A",
        lastName: "B",
        shippingMethodId: "ship-standard",
        shippingAddress: {
          fullName: "A B",
          streetLine1: "1 St",
          city: "Accra",
          postalCode: "00000",
          countryCode: "GH",
        },
      })
      .expect(422);
  });

  it("returns 404 for an unknown product", async () => {
    await request(app.getHttpServer()).get("/api/v1/commerce/products/00000000-0000-7000-8000-000000000099").expect(404);
  });

  it("returns 409 when an idempotency key is reused with a different payload", async () => {
    const alice = await provision("alice-conflict");
    const headers = { ...subjectHeader("alice-conflict"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const listed = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const camera = listed.body.items.find((item: { name: string }) => item.name === "Instant Camera");
    await request(app.getHttpServer())
      .post("/api/v1/commerce/cart/items")
      .set(headers)
      .send({ variantId: camera.variants[0].id, quantity: 1 })
      .expect(201);
    const methods = await request(app.getHttpServer()).get("/api/v1/commerce/checkout/shipping-methods").set(headers).expect(200);
    const body = {
      email: "alice@example.com",
      firstName: "Alice",
      lastName: "Buyer",
      shippingMethodId: methods.body.items[0].id,
      paymentMethodCode: "standard-payment",
      shippingAddress: {
        fullName: "Alice Buyer",
        streetLine1: "1 Market St",
        city: "Accra",
        postalCode: "00000",
        countryCode: "GH",
      },
    };
    await request(app.getHttpServer()).post("/api/v1/commerce/checkout").set(headers).set("Idempotency-Key", "same-key").send(body).expect(201);
    await request(app.getHttpServer())
      .post("/api/v1/commerce/checkout")
      .set(headers)
      .set("Idempotency-Key", "same-key")
      .send({ ...body, email: "other@example.com" })
      .expect(409);
  });

  it("accepts HMAC-signed commerce events and rejects bad signatures", async () => {
    process.env.VENDURE_WEBHOOK_SECRET = "test-secret";
    const payload = { type: "order.state_changed", payload: { orderId: "1" } };
    const body = JSON.stringify({ type: payload.type, payload: payload.payload });
    const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
    await request(app.getHttpServer()).post("/api/v1/commerce/events").set("x-adhoi-signature", signature).send(payload).expect(201);
    await request(app.getHttpServer()).post("/api/v1/commerce/events").set("x-adhoi-signature", "deadbeefdeadbeef").send(payload).expect(403);
  });

  it("serves the commerce OpenAPI document", async () => {
    const response = await request(app.getHttpServer()).get("/api/openapi.json").expect(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.components.schemas.AdohiProduct).toBeTruthy();
  });
});
