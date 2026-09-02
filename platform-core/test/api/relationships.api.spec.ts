import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("universal relationships", () => {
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

  async function createSpace(subject: string, type: "GROUP" | "CREATOR" | "BUSINESS") {
    const ctx = await provision(subject);
    const created = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader(subject))
      .send({ accountId: ctx.accounts[0].id, name: `${subject}-${type}`, type })
      .expect(201);
    return { ctx, space: created.body };
  }

  async function makePublic(owner: string, spaceId: string, joinPolicy = "anyone") {
    await request(app.getHttpServer())
      .put("/api/v1/configuration")
      .set(subjectHeader(owner))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ key: "space.visibility", value: "public", scopeType: "SPACE", scopeId: spaceId })
      .expect(200);
    await request(app.getHttpServer())
      .put("/api/v1/configuration")
      .set(subjectHeader(owner))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ key: "space.join_policy", value: joinPolicy, scopeType: "SPACE", scopeId: spaceId })
      .expect(200);
  }

  it("keeps follow, membership, and customer-shaped facts independent", async () => {
    const { space } = await createSpace("rel-owner", "CREATOR");
    await makePublic("rel-owner", space.id, "anyone");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/follow`)
      .set(subjectHeader("rel-person"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/follow`)
      .set(subjectHeader("rel-person"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/join`)
      .set(subjectHeader("rel-person"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/subscribe`)
      .set(subjectHeader("rel-person"))
      .expect(201);

    const bundle = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/relationship`)
      .set(subjectHeader("rel-person"))
      .expect(200);
    const types = bundle.body.relationships.map((row: { type: string }) => row.type);
    expect(types).toEqual(expect.arrayContaining(["FOLLOW", "MEMBERSHIP", "SUBSCRIBER"]));
    expect(bundle.body.relationship).toBe("MEMBER");

    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("rel-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    const person = await provision("rel-person");
    const row = members.body.members.find((item: { principalId: string }) => item.principalId === person.principal.id);
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${row.id}/remove`)
      .set(subjectHeader("rel-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(201);

    const after = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/relationship`)
      .set(subjectHeader("rel-person"))
      .expect(200);
    const afterTypes = after.body.relationships.map((item: { type: string; state: string }) => `${item.type}:${item.state}`);
    expect(afterTypes).toEqual(expect.arrayContaining(["FOLLOW:ACTIVE", "SUBSCRIBER:ACTIVE"]));
    expect(after.body.relationship).toBe("FOLLOWER");
    expect(after.body.relationships.some((item: { type: string; state: string }) => item.type === "MEMBERSHIP" && item.state === "ACTIVE")).toBe(false);
  });

  it("isolates roles across Spaces and rejects relationship spoofing", async () => {
    const a = await createSpace("rel-a", "GROUP");
    const b = await createSpace("rel-b", "GROUP");
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${b.space.id}/members`)
      .set(subjectHeader("rel-a"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${a.space.id}/role-bindings`)
      .set(subjectHeader("rel-a"))
      .set("X-Adohi-Space-Id", a.space.id)
      .send({ principalId: a.ctx.principal.id, role: "OWNER" })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${a.space.id}/collaborators`)
      .set(subjectHeader("rel-a"))
      .set("X-Adohi-Space-Id", a.space.id)
      .send({ principalId: b.ctx.principal.id })
      .expect(404);
  });

  it("grants collection collaboration without Space membership", async () => {
    const { space } = await createSpace("col-owner", "CREATOR");
    await makePublic("col-owner", space.id, "invite_only");
    const collection = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(subjectHeader("col-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ name: "Cape Coast" })
      .expect(201);
    const follower = await provision("col-follow");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/follow`)
      .set(subjectHeader("col-follow"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${collection.body.id}/collaborators`)
      .set(subjectHeader("col-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ principalId: follower.principal.id })
      .expect(201);

    const collab = await request(app.getHttpServer())
      .get("/api/v1/me/collaborations")
      .set(subjectHeader("col-follow"))
      .expect(200);
    expect(collab.body.collaborations.some((row: { targetId: string }) => row.targetId === collection.body.id)).toBe(true);

    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("col-follow"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(403);

    const bundle = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/relationship`)
      .set(subjectHeader("col-follow"))
      .expect(200);
    expect(bundle.body.relationships.map((row: { type: string }) => row.type)).toEqual(
      expect.arrayContaining(["FOLLOW", "COLLABORATOR"]),
    );
    expect(bundle.body.relationship).toBe("FOLLOWER");
  });

  it("creates pending membership for approval_required join", async () => {
    const { space } = await createSpace("apr-owner", "GROUP");
    await makePublic("apr-owner", space.id, "approval_required");
    const joined = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/join`)
      .set(subjectHeader("apr-person"))
      .expect(201);
    expect(joined.body.status).toBe("PENDING");
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("apr-person"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(403);

    const listed = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("apr-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    const pending = listed.body.members.find((row: { status: string }) => row.status === "PENDING");
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${pending.id}/approve`)
      .set(subjectHeader("apr-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(201);

    const after = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/relationship`)
      .set(subjectHeader("apr-person"))
      .expect(200);
    expect(after.body.relationship).toBe("MEMBER");
  });

  it("keeps concurrent follow requests as one row", async () => {
    const { space } = await createSpace("race-owner", "CREATOR");
    await makePublic("race-owner", space.id);
    const results = await Promise.all([
      request(app.getHttpServer()).post(`/api/v1/spaces/${space.id}/follow`).set(subjectHeader("race-fan")),
      request(app.getHttpServer()).post(`/api/v1/spaces/${space.id}/follow`).set(subjectHeader("race-fan")),
    ]);
    expect(results.every((row) => row.status === 201)).toBe(true);
    const following = await request(app.getHttpServer())
      .get("/api/v1/me/following")
      .set(subjectHeader("race-fan"))
      .expect(200);
    expect(following.body.spaces.filter((row: { id: string }) => row.id === space.id)).toHaveLength(1);
  });
});
