import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DataSource } from "typeorm";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("API security", () => {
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

  it("rejects unauthenticated requests", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/me").expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("prevents user A from accessing user B private space", async () => {
    const alice = await provision("alice");
    await provision("bob");
    const response = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${alice.activeContext.space.id}`)
      .set(subjectHeader("bob"))
      .expect(403);
    expect(["FORBIDDEN", "INVALID_CONTEXT"]).toContain(response.body.error.code);
  });

  it("prevents a member from performing owner-only member management", async () => {
    const owner = await provision("owner");
    const member = await provision("member");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: member.principal.id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("member"))
      .expect(201);

    const denied = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("member"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: owner.principal.id })
      .expect(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("blocks removed and suspended members", async () => {
    const owner = await provision("owner-2");
    const member = await provision("member-2");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("owner-2"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: member.principal.id })
      .expect(201);
    const accepted = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("member-2"))
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${accepted.body.id}/suspend`)
      .set(subjectHeader("owner-2"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${owner.activeContext.space.id}`)
      .set(subjectHeader("member-2"))
      .expect(403);

    const other = await provision("member-3");
    const invite2 = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("owner-2"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: other.principal.id })
      .expect(201);
    const accepted2 = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invite2.body.id}/accept`)
      .set(subjectHeader("member-3"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${accepted2.body.id}/remove`)
      .set(subjectHeader("owner-2"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .expect(201);
    await request(app.getHttpServer())
      .put("/api/v1/me/context")
      .set(subjectHeader("member-3"))
      .send({ spaceId: owner.activeContext.space.id })
      .expect(403);
  });

  it("ignores client-forged capabilities and account context", async () => {
    const alice = await provision("alice-forge");
    const bob = await provision("bob-forge");
    const forged = await request(app.getHttpServer())
      .patch(`/api/v1/accounts/${alice.accounts[0].id}`)
      .set(subjectHeader("bob-forge"))
      .send({ name: "Hijacked" })
      .expect(403);
    expect(forged.body.error.code).toBe("FORBIDDEN");

    const switched = await request(app.getHttpServer())
      .put("/api/v1/me/context")
      .set(subjectHeader("bob-forge"))
      .send({ spaceId: alice.activeContext.space.id })
      .expect(403);
    expect(["FORBIDDEN", "INVALID_CONTEXT"]).toContain(switched.body.error.code);
    expect(switched.body.error).not.toHaveProperty("stack");
  });

  it("accepts an invitation once and treats a retry as the same membership", async () => {
    const owner = await provision("owner-invite");
    const invitee = await provision("invitee");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("owner-invite"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: invitee.principal.id, expiresInHours: 1 })
      .expect(201);
    const first = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("invitee"))
      .expect(201);
    const second = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("invitee"))
      .expect(201);
    expect(second.body.id).toBe(first.body.id);

    const expiredInvite = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("owner-invite"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: (await provision("late")).principal.id, expiresInHours: 1 })
      .expect(201);
    const dataSource = app.get(DataSource);
    await dataSource.query("UPDATE invitations SET expires_at = now() - interval '1 hour' WHERE id = $1", [
      expiredInvite.body.id,
    ]);
    const expired = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${expiredInvite.body.id}/accept`)
      .set(subjectHeader("late"))
      .expect(409);
    expect(expired.body.error.code).toBe("INVALID_STATE");
  });

  it("rejects unauthorized configuration writes", async () => {
    const owner = await provision("cfg-owner");
    const member = await provision("cfg-member");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${owner.activeContext.space.id}/invitations`)
      .set(subjectHeader("cfg-owner"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({ inviteePrincipalId: member.principal.id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("cfg-member"))
      .expect(201);

    const denied = await request(app.getHttpServer())
      .put("/api/v1/configuration")
      .set(subjectHeader("cfg-member"))
      .set("X-Adohi-Space-Id", owner.activeContext.space.id)
      .send({
        key: "space.visibility",
        value: "public",
        scopeType: "SPACE",
        scopeId: owner.activeContext.space.id,
      })
      .expect(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("exposes health without authentication", async () => {
    await request(app.getHttpServer()).get("/health").expect(200);
    await request(app.getHttpServer()).get("/ready").expect(200);
    await request(app.getHttpServer()).get("/version").expect(200);
  });
});
