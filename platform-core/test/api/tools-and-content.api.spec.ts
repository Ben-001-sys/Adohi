import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { ToolMemberType } from "../../src/common/enums";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("tools and content API", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  async function provision(subject: string) {
    const response = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader(subject))
      .expect(200);
    return response.body;
  }

  it("captures idempotently and keeps collections mixed", async () => {
    const alice = await provision("alice-tools");
    const headers = { ...subjectHeader("alice-tools"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const first = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(headers)
      .send({
        objectType: "url",
        source: "web",
        externalId: "https://example.com/a",
        title: "Example",
      })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(headers)
      .send({
        objectType: "url",
        source: "web",
        externalId: "https://example.com/a",
        title: "Example again",
      })
      .expect(201);
    expect(first.body.id).toBe(second.body.id);

    const collection = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(headers)
      .send({ name: "Photography" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collection.body.id}/members`)
      .set(headers)
      .send({ memberType: ToolMemberType.SAVED_ITEM, memberId: first.body.id })
      .expect(201);

    const content = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(headers)
      .send({ type: "article", title: "Guide" })
      .expect(201);
    expect(content.body.id).not.toBeUndefined();
    expect(content.body.state).toBe("draft");

    const refs = await request(app.getHttpServer())
      .get("/api/v1/content")
      .set(headers)
      .expect(200);
    expect(refs.body.items).toHaveLength(1);

    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collection.body.id}/members`)
      .set(headers)
      .send({ memberType: ToolMemberType.EXTERNAL_REFERENCE, memberId: content.body.id })
      .expect(201);
    const loaded = await request(app.getHttpServer())
      .get(`/api/v1/collections/${collection.body.id}`)
      .set(headers)
      .expect(200);
    expect(loaded.body.members).toHaveLength(2);
  });

  it("surfaces a saved product in the library for other tools", async () => {
    const alice = await provision("alice-library");
    const headers = { ...subjectHeader("alice-library"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const listed = await request(app.getHttpServer()).get("/api/v1/commerce/products").expect(200);
    const camera = listed.body.items.find((item: { name: string }) => item.name === "Instant Camera");
    expect(camera).toBeTruthy();
    const saved = await request(app.getHttpServer()).post(`/api/v1/commerce/products/${camera.id}/save`).set(headers).expect(201);

    const library = await request(app.getHttpServer()).get("/api/v1/library").set(headers).expect(200);
    expect(library.body.items.some((item: { title: string }) => item.title === "Instant Camera")).toBe(true);
    const pick = library.body.items.find((item: { title: string }) => item.title === "Instant Camera");

    const collection = await request(app.getHttpServer()).post("/api/v1/collections").set(headers).send({ name: "Travel Gear" }).expect(201);
    const list = await request(app.getHttpServer()).post("/api/v1/lists").set(headers).send({ name: "Packing" }).expect(201);
    const plan = await request(app.getHttpServer()).post("/api/v1/plans").set(headers).send({ name: "Trip" }).expect(201);
    const decision = await request(app.getHttpServer()).post("/api/v1/decisions").set(headers).send({ title: "Which camera" }).expect(201);
    const note = await request(app.getHttpServer()).post("/api/v1/notes").set(headers).send({ body: "Check the lens mount", subjectType: pick.memberType, subjectId: pick.memberId }).expect(201);

    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "collection",
      targetId: collection.body.id,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);
    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "list",
      targetId: list.body.id,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);
    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "plan",
      targetId: plan.body.id,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);
    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "decision",
      targetId: decision.body.id,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);
    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "note",
      targetId: note.body.id,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);
    await request(app.getHttpServer()).post("/api/v1/library/attach").set(headers).send({
      targetType: "share",
      targetId: pick.memberId,
      items: [{ memberType: pick.memberType, memberId: pick.memberId, title: pick.title }],
    }).expect(201);

    const loadedCollection = await request(app.getHttpServer()).get(`/api/v1/collections/${collection.body.id}`).set(headers).expect(200);
    expect(loadedCollection.body.members.some((member: { memberId: string }) => member.memberId === saved.body.id || member.memberId === pick.memberId)).toBe(true);
    const loadedList = await request(app.getHttpServer()).get(`/api/v1/lists/${list.body.id}`).set(headers).expect(200);
    expect(loadedList.body.items.some((item: { memberId: string }) => item.memberId === pick.memberId)).toBe(true);
    const loadedPlan = await request(app.getHttpServer()).get(`/api/v1/plans/${plan.body.id}`).set(headers).expect(200);
    expect(loadedPlan.body.tasks.some((task: { subjectId: string }) => task.subjectId === pick.memberId)).toBe(true);
    const loadedDecision = await request(app.getHttpServer()).get(`/api/v1/decisions/${decision.body.id}`).set(headers).expect(200);
    expect(loadedDecision.body.candidates.some((row: { memberId: string }) => row.memberId === pick.memberId)).toBe(true);
    const shares = await request(app.getHttpServer()).get("/api/v1/shares").set(headers).expect(200);
    expect(shares.body.shares.length).toBeGreaterThan(0);
  });

  it("projects today from tasks and reminders", async () => {
    const alice = await provision("planner");
    const headers = { ...subjectHeader("planner"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const plan = await request(app.getHttpServer())
      .post("/api/v1/plans")
      .set(headers)
      .send({ name: "Launch", context: "content" })
      .expect(201);
    await request(app.getHttpServer())
      .post("/api/v1/tasks")
      .set(headers)
      .send({
        title: "Write draft",
        planId: plan.body.id,
        dueAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      })
      .expect(201);
    await request(app.getHttpServer())
      .post("/api/v1/reminders")
      .set(headers)
      .send({
        title: "Review",
        remindAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      })
      .expect(201);
    const today = await request(app.getHttpServer()).get("/api/v1/today").set(headers).expect(200);
    expect(today.body.tasks).toHaveLength(1);
    expect(today.body.reminders).toHaveLength(1);
  });

  it("compares mixed decision candidates and keeps notes off Payload", async () => {
    const alice = await provision("decider");
    const headers = { ...subjectHeader("decider"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const saved = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(headers)
      .send({ objectType: "note", source: "inbox", title: "Idea" })
      .expect(201);
    const content = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(headers)
      .send({ type: "article", title: "Review" })
      .expect(201);
    const decision = await request(app.getHttpServer())
      .post("/api/v1/decisions")
      .set(headers)
      .send({ title: "Which camera" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/decisions/${decision.body.id}/candidates`)
      .set(headers)
      .send({
        label: "Saved idea",
        memberType: ToolMemberType.SAVED_ITEM,
        memberId: saved.body.id,
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/decisions/${decision.body.id}/candidates`)
      .set(headers)
      .send({
        label: "Payload review",
        memberType: ToolMemberType.EXTERNAL_REFERENCE,
        memberId: content.body.id,
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/decisions/${decision.body.id}/criteria`)
      .set(headers)
      .send({ label: "Price", weight: 2 })
      .expect(201);
    const note = await request(app.getHttpServer())
      .post("/api/v1/notes")
      .set(headers)
      .send({ body: "Personal thought", subjectType: "saved_item", subjectId: saved.body.id })
      .expect(201);
    expect(note.body.body).toBe("Personal thought");
    expect(note.body.id).not.toBe(content.body.id);
  });

  it("publishes through ContentService and records an ExternalReference", async () => {
    const alice = await provision("publisher");
    const headers = { ...subjectHeader("publisher"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const created = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(headers)
      .send({ type: "article", title: "Draft piece" })
      .expect(201);
    const published = await request(app.getHttpServer())
      .post(`/api/v1/content/${created.body.id}/publish`)
      .set(headers)
      .expect(201);
    expect(published.body.state).toBe("published");
    const preview = await request(app.getHttpServer())
      .get(`/api/v1/content/${created.body.id}/preview`)
      .set(headers)
      .expect(200);
    expect(preview.body.title).toBe("Draft piece");
  });

  it("saves layout, media, versions and isolates published reads", async () => {
    const alice = await provision("editor-alice");
    const bob = await provision("editor-bob");
    const headers = { ...subjectHeader("editor-alice"), "X-Adohi-Space-Id": alice.activeContext.space.id };
    const schema = await request(app.getHttpServer()).get("/api/v1/content/schema").set(headers).expect(200);
    expect(schema.body.types.some((item: { slug: string }) => item.slug === "article")).toBe(true);
    expect(schema.body.blocks.some((item: { slug: string }) => item.slug === "productCollection")).toBe(true);
    expect(schema.body.templates.some((item: { slug: string }) => item.slug === "page-blank")).toBe(true);
    expect(schema.body.presentation.some((item: { slug: string }) => item.slug === "landing")).toBe(true);

    const created = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(headers)
      .send({ type: "article", title: "Travel kit" })
      .expect(201);
    expect(created.body.state).toBe("draft");

    const media = await request(app.getHttpServer())
      .post("/api/v1/content/media")
      .set(headers)
      .attach("file", Buffer.from("fake-image"), { filename: "hero.png", contentType: "image/png" })
      .field("alt", "Hero")
      .expect(201);
    expect(media.body.id).toBeTruthy();

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/content/${created.body.id}`)
      .set(headers)
      .send({
        title: "Travel kit draft",
        slug: "travel-kit",
        meta: { title: "Travel kit", description: "Packing notes" },
        layout: [
          { blockType: "content", data: { text: "Bring a camera." } },
          { blockType: "productCollection", data: { heading: "Gear", products: [{ adohiProductId: "00000000-0000-7000-8000-000000000001", label: "Camera" }] } },
          { blockType: "gallery", data: { heading: "Shots", items: [{ image: media.body.id, caption: "Hero" }] } },
        ],
      })
      .expect(200);
    expect(updated.body.layout).toHaveLength(3);
    expect(updated.body.layout[0].data.text).toContain("camera");
    expect(updated.body.layout[2].blockType).toBe("gallery");
    expect(updated.body.slug).toBe("travel-kit");

    const versions = await request(app.getHttpServer()).get(`/api/v1/content/${created.body.id}/versions`).set(headers).expect(200);
    expect(versions.body.items.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .patch(`/api/v1/content/${created.body.id}`)
      .set(headers)
      .send({ editorialState: "review" })
      .expect(200);

    const copy = await request(app.getHttpServer()).post(`/api/v1/content/${created.body.id}/duplicate`).set(headers).expect(201);
    expect(copy.body.id).not.toBe(created.body.id);
    expect(copy.body.title).toContain("copy");

    await request(app.getHttpServer()).post(`/api/v1/content/${created.body.id}/publish`).set(headers).expect(201);
    const published = await request(app.getHttpServer()).get(`/api/v1/content/published/${created.body.id}`).expect(200);
    expect(published.body.title).toBe("Travel kit draft");
    expect(published.body.layout[1].blockType).toBe("productCollection");
    expect(published.body.publicUrl).toContain(`/read/${created.body.id}`);

    const file = await request(app.getHttpServer()).get(`/api/v1/content/media/${media.body.id}/file`).expect(200);
    expect(file.body.toString()).toBe("fake-image");

    await request(app.getHttpServer())
      .get(`/api/v1/content/${created.body.id}`)
      .set(subjectHeader("editor-bob"))
      .set("X-Adohi-Space-Id", bob.activeContext.space.id)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/content/${created.body.id}`)
      .set(subjectHeader("editor-bob"))
      .set("X-Adohi-Space-Id", bob.activeContext.space.id)
      .send({ title: "Hijack" })
      .expect(403);

    const library = await request(app.getHttpServer()).get("/api/v1/library").set(headers).expect(200);
    expect(library.body.items.some((item: { title: string }) => item.title === "Travel kit draft")).toBe(true);
  });

  it("forbids members from editing content", async () => {
    const owner = await provision("edit-owner");
    const member = await provision("edit-member");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("edit-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: member.principal.id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("edit-member"))
      .expect(201);
    const created = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(subjectHeader("edit-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ type: "page", title: "Landing" })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/v1/content/${created.body.id}`)
      .set(subjectHeader("edit-member"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ title: "Nope" })
      .expect(403);
    await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(subjectHeader("edit-member"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ type: "article", title: "Member draft" })
      .expect(403);
    await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(subjectHeader("edit-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ type: "article" })
      .expect(400);
  });

  it("rejects unauthenticated tools and content, and isolates spaces", async () => {
    await request(app.getHttpServer()).get("/api/v1/capture").expect(401);
    await request(app.getHttpServer()).get("/api/v1/content").expect(401);

    const alice = await provision("iso-alice");
    const bob = await provision("iso-bob");
    const aliceHeaders = {
      ...subjectHeader("iso-alice"),
      "X-Adohi-Space-Id": alice.activeContext.space.id,
    };
    const bobHeaders = {
      ...subjectHeader("iso-bob"),
      "X-Adohi-Space-Id": bob.activeContext.space.id,
    };
    const saved = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(aliceHeaders)
      .send({ objectType: "url", source: "web", title: "Private" })
      .expect(201);
    const content = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(aliceHeaders)
      .send({ type: "article", title: "Private page" })
      .expect(201);
    await request(app.getHttpServer()).get(`/api/v1/saved/${saved.body.id}`).set(bobHeaders).expect(403);
    await request(app.getHttpServer()).get(`/api/v1/content/${content.body.id}`).set(bobHeaders).expect(403);
  });

  it("forbids members from publishing", async () => {
    const owner = await provision("pub-owner");
    const member = await provision("pub-member");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("pub-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: member.principal.id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("pub-member"))
      .expect(201);
    const created = await request(app.getHttpServer())
      .post("/api/v1/content")
      .set(subjectHeader("pub-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ type: "article", title: "Needs review" })
      .expect(201);
    const denied = await request(app.getHttpServer())
      .post(`/api/v1/content/${created.body.id}/publish`)
      .set(subjectHeader("pub-member"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .expect(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("exposes an unlisted share token without leaking another space", async () => {
    const alice = await provision("share-alice");
    const bob = await provision("share-bob");
    const headers = {
      ...subjectHeader("share-alice"),
      "X-Adohi-Space-Id": alice.activeContext.space.id,
    };
    const collection = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(headers)
      .send({ name: "Public-ish" })
      .expect(201);
    const share = await request(app.getHttpServer())
      .post("/api/v1/shares")
      .set(headers)
      .send({ targetType: "collection", targetId: collection.body.id })
      .expect(201);
    const publicRead = await request(app.getHttpServer())
      .get(`/api/v1/shares/${share.body.token}`)
      .expect(200);
    expect(publicRead.body.targetId).toBe(collection.body.id);
    expect(publicRead.body.title).toBe("Public-ish");
    expect(Array.isArray(publicRead.body.items)).toBe(true);
    await request(app.getHttpServer())
      .get(`/api/v1/collections/${collection.body.id}`)
      .set(subjectHeader("share-bob"))
      .set("X-Adohi-Space-Id", bob.activeContext.space.id)
      .expect(403);
  });
});
