import type { INestApplication } from "@nestjs/common";
import { DataSource } from "typeorm";
import { EntitlementSubjectType } from "../../src/common/enums";
import { EntitlementsService } from "../../src/entitlements/entitlements.service";
import { ExternalReferencesService } from "../../src/external-references/external-references.service";
import { IdentityService } from "../../src/identity/identity.service";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";
import request from "supertest";

describe("foundation integration", () => {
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

  it("provisions a principal, personal account, space, membership, and audit in one transaction", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("alice-subject"))
      .expect(200);

    expect(response.body.principal.id).toBeDefined();
    expect(response.body.accounts).toHaveLength(1);
    expect(response.body.spaces).toHaveLength(1);
    expect(response.body.activeContext.membership.status).toBe("ACTIVE");
    expect(response.body.roles).toContain("OWNER");
    expect(response.body.capabilities).toContain("space.manage");

    const events = await request(app.getHttpServer())
      .get("/api/v1/audit-events")
      .set(subjectHeader("alice-subject"))
      .set("X-Adohi-Space-Id", response.body.activeContext.space.id)
      .expect(200);
    const actions = events.body.events.map((event: { action: string }) => event.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "principal.created",
        "account.created",
        "space.created",
        "membership.created",
        "role.assigned",
      ]),
    );
  });

  it("persists identity mapping independently of the principal id", async () => {
    const first = await request(app.getHttpServer())
      .get("/api/v1/me")
      .set(subjectHeader("stable-subject"))
      .expect(200);
    const second = await request(app.getHttpServer())
      .get("/api/v1/me")
      .set(subjectHeader("stable-subject"))
      .expect(200);
    expect(first.body.id).toBe(second.body.id);
    expect(first.body.id).not.toBe("stable-subject");
  });

  it("creates a space and owner membership atomically", async () => {
    const me = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("owner"))
      .expect(200);
    const created = await request(app.getHttpServer())
      .post("/api/v1/spaces")
      .set(subjectHeader("owner"))
      .set("X-Adohi-Space-Id", me.body.activeContext.space.id)
      .send({
        accountId: me.body.activeContext.account.id,
        name: "Second Space",
        type: "CREATOR",
      })
      .expect(201);
    const members = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${created.body.id}/members`)
      .set(subjectHeader("owner"))
      .set("X-Adohi-Space-Id", created.body.id)
      .expect(200);
    expect(members.body.members).toHaveLength(1);
    expect(members.body.members[0].status).toBe("ACTIVE");
  });

  it("stores entitlements and external references", async () => {
    const identity = app.get(IdentityService);
    const principal = await identity.resolveFromToken("dev-subject:ref-user", "corr-1");
    const entitlements = app.get(EntitlementsService);
    const dataSource = app.get(DataSource);
    await dataSource.transaction(async (manager) => {
      await entitlements.grant(manager, {
        subjectType: EntitlementSubjectType.PRINCIPAL,
        subjectId: principal.id,
        capability: "space.manage",
        source: "manual",
      });
    });
    const refs = app.get(ExternalReferencesService);
    const saved = await refs.upsert({
      ownerType: "Principal",
      ownerId: principal.id,
      provider: "future-system",
      externalType: "user",
      externalId: "ext-1",
    });
    expect(saved.externalId).toBe("ext-1");
    const found = await refs.findByOwner("Principal", principal.id);
    expect(found).toHaveLength(1);
  });
});
