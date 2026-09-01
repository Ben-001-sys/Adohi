import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AccountType, SpaceType } from "../../src/common/enums";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

describe("Alice / Bob / Sarah demonstration", () => {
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

  it("isolates spaces, invites Sarah, and records audit", async () => {
    const alice = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("alice"))
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/accounts/${alice.body.accounts[0].id}`)
      .set(subjectHeader("alice"))
      .send({ name: "Alice Personal" })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/spaces/${alice.body.activeContext.space.id}`)
      .set(subjectHeader("alice"))
      .set("X-Adohi-Space-Id", alice.body.activeContext.space.id)
      .send({ name: "Alice Personal Space" })
      .expect(200);

    const bob = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("bob"))
      .expect(200);
    const acme = await request(app.getHttpServer())
      .post("/api/v1/accounts")
      .set(subjectHeader("bob"))
      .send({ name: "Acme Business", type: AccountType.BUSINESS })
      .expect(201);
    const acmeSpace = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader("bob"))
      .set("X-Adohi-Space-Id", bob.body.activeContext.space.id)
      .send({
        accountId: acme.body.id,
        name: "Acme Business Space",
        type: SpaceType.BUSINESS,
        slug: "acme-business",
      })
      .expect(201);

    const aliceCaps = await request(app.getHttpServer())
      .get("/api/v1/me/capabilities")
      .set(subjectHeader("alice"))
      .set("X-Adohi-Space-Id", alice.body.activeContext.space.id)
      .expect(200);
    expect(aliceCaps.body.capabilities).toContain("space.view");

    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${acmeSpace.body.id}`)
      .set(subjectHeader("alice"))
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/spaces/${alice.body.activeContext.space.id}`)
      .set(subjectHeader("bob"))
      .expect(403);

    const sarah = await request(app.getHttpServer())
      .get("/api/v1/me")
      .set(subjectHeader("sarah"))
      .expect(200);

    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/spaces/${acmeSpace.body.id}/invitations`)
      .set(subjectHeader("bob"))
      .set("X-Adohi-Space-Id", acmeSpace.body.id)
      .send({ inviteePrincipalId: sarah.body.id, role: "MEMBER" })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invitation.body.id}/accept`)
      .set(subjectHeader("sarah"))
      .expect(201);

    const sarahCtx = await request(app.getHttpServer())
      .put("/api/v1/me/context")
      .set(subjectHeader("sarah"))
      .send({ spaceId: acmeSpace.body.id })
      .expect(200);
    expect(sarahCtx.body.roles).toEqual(["MEMBER"]);
    expect(sarahCtx.body.capabilities).toContain("space.view");
    expect(sarahCtx.body.capabilities).not.toContain("space.members.manage");

    await request(app.getHttpServer())
      .post(`/api/v1/spaces/${acmeSpace.body.id}/role-bindings`)
      .set(subjectHeader("bob"))
      .set("X-Adohi-Space-Id", acmeSpace.body.id)
      .send({ principalId: sarah.body.id, role: "ADMIN" })
      .expect(201);

    const sarahAdmin = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("sarah"))
      .set("X-Adohi-Space-Id", acmeSpace.body.id)
      .expect(200);
    expect(sarahAdmin.body.roles).toEqual(expect.arrayContaining(["MEMBER", "ADMIN"]));
    expect(sarahAdmin.body.capabilities).toContain("space.members.manage");

    const audit = await request(app.getHttpServer())
      .get("/api/v1/audit-events")
      .set(subjectHeader("bob"))
      .set("X-Adohi-Space-Id", acmeSpace.body.id)
      .expect(200);
    const actions = audit.body.events.map((event: { action: string }) => event.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "space.created",
        "invitation.created",
        "invitation.accepted",
        "role.assigned",
      ]),
    );
  });
});
