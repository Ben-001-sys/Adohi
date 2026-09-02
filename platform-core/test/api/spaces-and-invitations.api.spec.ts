import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DataSource } from "typeorm";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("public spaces and invitations", () => {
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

  async function makePublic(owner: string, spaceId: string, joinPolicy = "invite_only") {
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

  async function createTypedSpace(subject: string, type: "CREATOR" | "GROUP" | "BUSINESS") {
    const ctx = await provision(subject);
    const created = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader(subject))
      .send({
        accountId: ctx.accounts[0].id,
        name: `${subject}-${type}`,
        type,
      })
      .expect(201);
    return { ctx, space: created.body };
  }

  it("hides private spaces from the directory and profile", async () => {
    const { space } = await createTypedSpace("owner-a", "CREATOR");
    await request(app.getHttpServer()).get("/api/v1/spaces/directory").expect(200).then((res) => {
      expect(res.body.spaces).toEqual([]);
    });
    await request(app.getHttpServer()).get(`/api/v1/spaces/${space.id}/profile`).expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/profile`)
      .set(subjectHeader("owner-a"))
      .expect(200)
      .then((res) => {
        expect(res.body.visibility).toBe("private");
        expect(res.body.member).toBe(true);
      });
    await makePublic("owner-a", space.id);
    const listed = await request(app.getHttpServer()).get("/api/v1/spaces/directory").expect(200);
    expect(listed.body.spaces.some((row: { id: string }) => row.id === space.id)).toBe(true);
    const profile = await request(app.getHttpServer()).get(`/api/v1/spaces/${space.slug}/profile`).expect(200);
    expect(profile.body.space.id).toBe(space.id);
    expect(profile.body.visibility).toBe("public");
    expect(profile.body.following).toBe(false);
  });

  it("lets a user follow without becoming a member", async () => {
    const { space } = await createTypedSpace("creator-follow", "CREATOR");
    await makePublic("creator-follow", space.id, "invite_only");
    await provision("follower-one");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/follow`)
      .set(subjectHeader("follower-one"))
      .expect(201);
    const following = await request(app.getHttpServer())
      .get("/api/v1/me/following")
      .set(subjectHeader("follower-one"))
      .expect(200);
    expect(following.body.spaces.some((row: { id: string }) => row.id === space.id)).toBe(true);
    const spaces = await request(app.getHttpServer()).get("/api/v1/spaces").set(subjectHeader("follower-one")).expect(200);
    expect(spaces.body.spaces.some((row: { id: string }) => row.id === space.id)).toBe(false);
    const followers = await request(app.getHttpServer()).get(`/api/v1/spaces/${space.slug}/followers`).expect(200);
    expect(followers.body.followers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ username: "follower-one", displayName: "follower-one" }),
      ]),
    );
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${space.id}/followers`)
      .expect(200);
    const hidden = await createTypedSpace("private-owner", "CREATOR");
    await request(app.getHttpServer()).get(`/api/v1/spaces/${hidden.space.id}/followers`).expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/join`)
      .set(subjectHeader("follower-one"))
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/unfollow`)
      .set(subjectHeader("follower-one"))
      .expect(201);
  });

  it("joins when anyone can join and keeps spaces isolated", async () => {
    const a = await createTypedSpace("owner-join-a", "GROUP");
    const b = await createTypedSpace("owner-join-b", "GROUP");
    await makePublic("owner-join-a", a.space.id, "anyone");
    await makePublic("owner-join-b", b.space.id, "anyone");
    await provision("joiner");
    const joined = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${a.space.id}/join`)
      .set(subjectHeader("joiner"))
      .expect(201);
    expect(joined.body.spaceId).toBe(a.space.id);
    const people = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.id}/members`)
      .set(subjectHeader("owner-join-a"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(200);
    expect(people.body.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ username: "joiner", displayName: "joiner" }),
      ]),
    );
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.id}`)
      .set(subjectHeader("joiner"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${b.space.id}/invitations`)
      .set(subjectHeader("joiner"))
      .set("X-Adohi-Space-Id", a.space.id)
      .send({ inviteeEmail: "x@example.com" })
      .expect(403);
  });

  it("creates, accepts, and refuses reused invitations with role limits", async () => {
    const { space } = await createTypedSpace("invite-owner", "BUSINESS");
    const invitee = await provision("invitee-b");
    const member = await provision("plain-member");
    const asMember = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteePrincipalId: member.principal.id, role: "MEMBER" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${asMember.body.id}/accept`)
      .set(subjectHeader("plain-member"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("plain-member"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteeEmail: "other@example.com" })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteePrincipalId: invitee.principal.id, role: "OWNER" })
      .expect(403);
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteeEmail: "invitee-b@example.com", role: "MEMBER" })
      .expect(201);
    expect(invitation.body.acceptUrl).toContain("/invitations/");
    const publicView = await request(app.getHttpServer()).get(`/api/v1/invitations/${invitation.body.id}`).expect(200);
    expect(publicView.body.inviteeEmail).toBeNull();
    expect(publicView.body.space.id).toBe(space.id);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("invitee-b"))
      .expect(403);
    const matching = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteePrincipalId: invitee.principal.id })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${matching.body.id}/accept`)
      .set(subjectHeader("invitee-b"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${matching.body.id}/accept`)
      .set(subjectHeader("invitee-b"))
      .expect(201);
    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteeEmail: "revoked@example.com" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${cancelled.body.id}/cancel`)
      .set(subjectHeader("invite-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${cancelled.body.id}/accept`)
      .set(subjectHeader("invitee-b"))
      .expect(403);
  });

  it("keeps public slugs unique and omits internal ids from public profiles", async () => {
    const first = await createTypedSpace("slug-owner-a", "GROUP");
    const second = await createTypedSpace("slug-owner-b", "GROUP");
    const renamed = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader("slug-owner-b"))
      .send({ accountId: second.ctx.accounts[0].id, name: first.space.name, type: "GROUP" })
      .expect(201);
    expect(renamed.body.slug).not.toBe(first.space.slug);
    await makePublic("slug-owner-a", first.space.id);
    const profile = await request(app.getHttpServer()).get(`/api/v1/spaces/${first.space.slug}/profile`).expect(200);
    expect(profile.body.space.accountId).toBeUndefined();
    expect(profile.body.space.brandId).toBeUndefined();
    expect(profile.body.description).toBe("");
    expect(profile.body.collections).toEqual([]);
    expect(profile.body.canJoin).toBe(false);
  });

  it("lets unlisted spaces be opened by url but not listed", async () => {
    const { space } = await createTypedSpace("unlisted-owner", "CREATOR");
    await request(app.getHttpServer())
      .put("/api/v1/configuration")
      .set(subjectHeader("unlisted-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ key: "space.visibility", value: "unlisted", scopeType: "SPACE", scopeId: space.id })
      .expect(200);
    const listed = await request(app.getHttpServer()).get("/api/v1/spaces/directory").expect(200);
    expect(listed.body.spaces.some((row: { id: string }) => row.id === space.id)).toBe(false);
    await request(app.getHttpServer()).get(`/api/v1/spaces/${space.slug}/profile`).expect(200);
  });

  it("rejects inviting an existing member and lets a member leave", async () => {
    const { space } = await createTypedSpace("leave-owner", "GROUP");
    const member = await provision("leave-member");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("leave-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteePrincipalId: member.principal.id, role: "MEMBER" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("leave-member"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("leave-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteePrincipalId: member.principal.id, role: "MEMBER" })
      .expect(409);
    const preview = await request(app.getHttpServer())
      .get(`/api/v1/invitations/${invitation.body.id}`)
      .set(subjectHeader("leave-member"))
      .expect(200);
    expect(preview.body.alreadyMember).toBe(true);
    expect(preview.body.status).toBe("ACCEPTED");
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("leave-member"))
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/leave`)
      .set(subjectHeader("leave-member"))
      .set("X-Adohi-Space-Id", space.id)
      .expect(201);
  });

  it("stops a member from suspending others and still serves public profiles with a spoofed space header", async () => {
    const a = await createTypedSpace("authz-owner", "GROUP");
    await makePublic("authz-owner", a.space.id, "anyone");
    const member = await provision("authz-member");
    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${a.space.id}/join`)
      .set(subjectHeader("authz-member"))
      .expect(201);
    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.id}/members`)
      .set(subjectHeader("authz-owner"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(200);
    const ownerMembership = members.body.members.find(
      (row: { principalId: string }) => row.principalId === a.ctx.principal.id,
    );
    await request(app.getHttpServer())
      .post(`/api/v1/memberships/${ownerMembership.id}/suspend`)
      .set(subjectHeader("authz-member"))
      .set("X-Adohi-Space-Id", a.space.id)
      .expect(403);
    const other = await createTypedSpace("authz-other", "GROUP");
    const spoofed = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${a.space.slug}/profile`)
      .set(subjectHeader("authz-other"))
      .set("X-Adohi-Space-Id", a.space.id);
    expect(spoofed.status).toBe(200);
    expect(spoofed.body.space.id).toBe(a.space.id);
    expect(other.space.id).not.toBe(a.space.id);
  });

  it("exposes public collections and hides private saved items", async () => {
    const { space } = await createTypedSpace("collection-owner", "CREATOR");
    await makePublic("collection-owner", space.id);
    const created = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(subjectHeader("collection-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ name: "Public kit" })
      .expect(201);
    const saved = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(subjectHeader("collection-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ objectType: "note", source: "inbox", title: "Private note" })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/collections/${created.body.id}/members`)
      .set(subjectHeader("collection-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ memberType: "saved_item", memberId: saved.body.id })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/v1/collections/${created.body.id}`)
      .set(subjectHeader("collection-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ visibility: "public" })
      .expect(200);
    const profile = await request(app.getHttpServer()).get(`/api/v1/spaces/${space.slug}/profile`).expect(200);
    expect(profile.body.collections).toHaveLength(1);
    expect(profile.body.collections[0].name).toBe("Public kit");
    expect(profile.body.collections[0].items).toEqual([]);
  });

  it("excludes personal spaces from the directory and public profile", async () => {
    const ctx = await provision("personal-public");
    const personal = ctx.spaces.find((row: { type: string }) => row.type === "PERSONAL");
    expect(personal).toBeDefined();
    await request(app.getHttpServer())
      .put("/api/v1/configuration")
      .set(subjectHeader("personal-public"))
      .set("X-Adohi-Space-Id", personal.id)
      .send({ key: "space.visibility", value: "public", scopeType: "SPACE", scopeId: personal.id })
      .expect(200);
    const listed = await request(app.getHttpServer()).get("/api/v1/spaces/directory").expect(200);
    expect(listed.body.spaces.some((row: { id: string }) => row.id === personal.id)).toBe(false);
    await request(app.getHttpServer()).get(`/api/v1/spaces/${personal.slug}/profile`).expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${personal.slug}/profile`)
      .set(subjectHeader("personal-public"))
      .expect(404);
  });

  it("lazy-expires pending invitations on public GET", async () => {
    const { space } = await createTypedSpace("expire-owner", "GROUP");
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${space.id}/invitations`)
      .set(subjectHeader("expire-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ inviteeEmail: "expiree@example.com" })
      .expect(201);
    await app
      .get(DataSource)
      .query(`UPDATE invitations SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [invitation.body.id]);
    const preview = await request(app.getHttpServer()).get(`/api/v1/invitations/${invitation.body.id}`).expect(200);
    expect(preview.body.status).toBe("EXPIRED");
    expect(preview.body.token).toBeUndefined();
  });

  it("shares a public space through the existing share token", async () => {
    const { space } = await createTypedSpace("share-owner", "GROUP");
    await makePublic("share-owner", space.id);
    const share = await request(app.getHttpServer())
      .post("/api/v1/shares")
      .set(subjectHeader("share-owner"))
      .set("X-Adohi-Space-Id", space.id)
      .send({ targetType: "space", targetId: space.id })
      .expect(201);
    const publicShare = await request(app.getHttpServer()).get(`/api/v1/shares/${share.body.token}`).expect(200);
    expect(publicShare.body.href).toBe(`/space/${space.slug}`);
    expect(publicShare.body.targetType).toBe("space");
  });
});
