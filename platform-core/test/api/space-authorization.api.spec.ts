import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("space authorization and removal", () => {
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

  async function createGroup(subject: string) {
    const ctx = await provision(subject);
    const created = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader(subject))
      .send({ accountId: ctx.accounts[0].id, name: `${subject}-GROUP`, type: "GROUP" })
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

  async function inviteAndAccept(owner: string, spaceId: string, subject: string, role = "MEMBER") {
    const person = await provision(subject);
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${spaceId}/invitations`)
      .set(subjectHeader(owner))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ inviteePrincipalId: person.principal.id, role })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader(subject))
      .expect(201);
    return person;
  }

  it("stops role spoofing and keeps owner/admin boundaries", async () => {
    const { ctx, space } = await createGroup("authz-owner");
    const member = await inviteAndAccept("authz-owner", space.id, "authz-member");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/role-bindings`)
      .set(subjectHeader("authz-member"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ principalId: member.principal.id, role: "OWNER" })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("authz-member"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteeEmail: "x@example.com", role: "ADMIN" })
      .expect(403);
    const adminInvitee = await inviteAndAccept("authz-owner", space.id, "authz-admin", "ADMIN");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/role-bindings`)
      .set(subjectHeader("authz-admin"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ principalId: member.principal.id, role: "ADMIN" })
      .expect(403);
    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("authz-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    const ownerMembership = members.body.members.find(
      (row: { principalId: string }) => row.principalId === ctx.principal.id,
    );
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${ownerMembership.id}/remove`)
      .set(subjectHeader("authz-admin"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/ownership`)
      .set(subjectHeader("authz-admin"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ principalId: adminInvitee.principal.id })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/spaces/${space.id}`)
      .set(subjectHeader("authz-admin"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ status: "ARCHIVED" })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/ownership`)
      .set(subjectHeader("authz-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ principalId: adminInvitee.principal.id })
      .expect(201);
    const transferred = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("authz-admin"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    expect(transferred.body.roles).toContain("OWNER");
    expect(transferred.body.relationship).toBe("OWNER");
  });

  it("revokes internal access immediately while keeping follow and public profile", async () => {
    const { space } = await createGroup("remove-owner");
    await makePublic("remove-owner", space.id, "anyone");
    const member = await provision("remove-member");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/follow`)
      .set(subjectHeader("remove-member"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/join`)
      .set(subjectHeader("remove-member"))
      .expect(201);
    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("remove-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    const target = members.body.members.find(
      (row: { principalId: string }) => row.principalId === member.principal.id,
    );
    expect(target.role).toBe("MEMBER");
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${target.id}/remove`)
      .set(subjectHeader("remove-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(201);
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/members`)
      .set(subjectHeader("remove-member"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(403);
    await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(subjectHeader("remove-member"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ objectType: "note", source: "inbox", title: "Should fail" })
      .expect(403);
    const profile = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.slug}/profile`)
      .set(subjectHeader("remove-member"))
      .expect(200);
    expect(profile.body.member).toBe(false);
    expect(profile.body.following).toBe(true);
    expect(profile.body.relationship).toBe("FOLLOWER");
    const following = await request(app.getHttpServer())
      .get("/api/v1/me/following")
      .set(subjectHeader("remove-member"))
      .expect(200);
    expect(following.body.spaces.some((row: { id: string }) => row.id === space.id)).toBe(true);
    const recovered = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("remove-member"))
      .expect(200);
    expect(recovered.body.activeContext?.space?.id).not.toBe(space.id);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/join`)
      .set(subjectHeader("remove-member"))
      .expect(201);
    const rejoined = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("remove-member"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(200);
    expect(rejoined.body.roles).toEqual(["MEMBER"]);
    expect(rejoined.body.roles).not.toContain("ADMIN");
  });

  it("keeps private spaces hidden after removal and denies spoofed space headers", async () => {
    const a = await createGroup("priv-owner");
    const other = await createGroup("priv-other");
    const member = await inviteAndAccept("priv-owner", a.space.id, "priv-member");
    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.id}/members`)
      .set(subjectHeader("priv-owner"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(200);
    const target = members.body.members.find(
      (row: { principalId: string }) => row.principalId === member.principal.id,
    );
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${target.id}/remove`)
      .set(subjectHeader("priv-owner"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(201);
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.slug}/profile`)
      .set(subjectHeader("priv-member"))
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.id}/members`)
      .set(subjectHeader("priv-other"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(403);
    expect(other.space.id).not.toBe(a.space.id);
  });
});
