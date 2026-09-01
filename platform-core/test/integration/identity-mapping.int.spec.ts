import type { INestApplication } from "@nestjs/common";
import { DataSource } from "typeorm";
import { IdentityProviderName, IdentityReferenceStatus } from "../../src/common/enums";
import { IdentityReferenceEntity } from "../../src/identity/persistence/identity-reference.entity";
import { PrincipalEntity } from "../../src/identity/persistence/principal.entity";
import { IdentityService } from "../../src/identity/identity.service";
import { createTestApp, resetDatabase } from "../helpers/app";

describe("identity mapping", () => {
  let app: INestApplication;
  let identity: IdentityService;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    identity = app.get(IdentityService);
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  it("creates a principal on first login and reuses it afterwards", async () => {
    const first = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "first-sub", email: "a@example.com" },
      "corr-first",
    );
    const second = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "first-sub", email: "a@example.com" },
      "corr-second",
    );
    expect(first.id).toBe(second.id);
    const refs = await dataSource.getRepository(IdentityReferenceEntity).find();
    expect(refs).toHaveLength(1);
    expect(refs[0].provider).toBe(IdentityProviderName.KEYCLOAK);
    expect(refs[0].subject).toBe("first-sub");
    expect(refs[0].principalId).toBe(first.id);
  });

  it("does not use email as the identity key", async () => {
    const one = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "sub-a", email: "shared@example.com" },
      "corr-a",
    );
    const two = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "sub-b", email: "shared@example.com" },
      "corr-b",
    );
    expect(one.id).not.toBe(two.id);
    const principals = await dataSource.getRepository(PrincipalEntity).find();
    expect(principals).toHaveLength(2);
  });

  it("enforces unique (provider, subject)", async () => {
    await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "unique-sub" },
      "corr-1",
    );
    await expect(
      dataSource.getRepository(IdentityReferenceEntity).insert({
        id: "00000000-0000-7000-8000-000000000001",
        provider: IdentityProviderName.KEYCLOAK,
        subject: "unique-sub",
        principalId: "00000000-0000-7000-8000-000000000002",
        status: IdentityReferenceStatus.ACTIVE,
      }),
    ).rejects.toBeDefined();
  });

  it("collapses concurrent first logins into one principal", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        identity.resolveFromExternalIdentity(
          { provider: IdentityProviderName.KEYCLOAK, subject: "race-sub", email: "race@example.com" },
          `corr-race-${index}`,
        ),
      ),
    );
    const ids = new Set(results.map((principal) => principal.id));
    expect(ids.size).toBe(1);
    const refs = await dataSource.getRepository(IdentityReferenceEntity).findBy({
      provider: IdentityProviderName.KEYCLOAK,
      subject: "race-sub",
    });
    expect(refs).toHaveLength(1);
  });
});
