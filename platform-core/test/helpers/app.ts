import { INestApplication } from "@nestjs/common";
import { Test, TestingModuleBuilder } from "@nestjs/testing";
import { DataSource } from "typeorm";
import { AppModule } from "../../src/app.module";
import { CapabilitySeed } from "../../src/authorization/capability.seed";
import { BrandsService } from "../../src/brands/brands.service";
import { AppExceptionFilter } from "../../src/common/http-exception.filter";
import { configureHttpApp } from "../../src/common/http-app";

/** Deduplicate legacy slugs so TypeORM can create uq_spaces_slug under DB_SYNC. */
async function prepareTestDatabase(): Promise<void> {
  const dataSource = new DataSource({
    type: "postgres",
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME ?? "postgres",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "adohi_platform_test",
    entities: [],
    synchronize: false,
  });
  await dataSource.initialize();
  try {
    const table: Array<{ exists: string | null }> = await dataSource.query(
      `SELECT to_regclass('public.spaces') AS exists`,
    );
    if (!table[0]?.exists) {
      return;
    }
    await dataSource.query(`
      WITH ranked AS (
        SELECT id, slug, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY created_at, id) AS rn
        FROM spaces
      )
      UPDATE spaces s
      SET slug = concat(left(s.slug, 70), '-', ranked.rn::text)
      FROM ranked
      WHERE s.id = ranked.id AND ranked.rn > 1
    `);
    await dataSource.query(`
      WITH dups AS (
        SELECT slug FROM spaces GROUP BY slug HAVING COUNT(*) > 1
      )
      UPDATE spaces s
      SET slug = concat(left(s.slug, 60), '-', replace(s.id::text, '-', ''))
      WHERE s.slug IN (SELECT slug FROM dups)
    `);
  } finally {
    await dataSource.destroy();
  }
}

export async function createTestApp(
  customize?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
): Promise<INestApplication> {
  await prepareTestDatabase();
  let builder = Test.createTestingModule({
    imports: [AppModule],
  });
  if (customize) {
    builder = customize(builder);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  configureHttpApp(app);
  app.useGlobalFilters(new AppExceptionFilter());
  await app.init();
  return app;
}

export async function resetDatabase(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.query(`
    TRUNCATE TABLE
      audit_events,
      configurations,
      entitlements,
      capabilities,
      role_bindings,
      invitations,
      space_follows,
      relationships,
      memberships,
      spaces,
      brands,
      accounts,
      oidc_login_states,
      session_handoffs,
      application_sessions,
      identity_references,
      principals,
      external_references,
      object_links,
      shares,
      owned_items,
      notes,
      decision_criteria,
      decision_candidates,
      decisions,
      reminders,
      tasks,
      plans,
      list_items,
      lists,
      collection_members,
      collections,
      saved_items,
      commerce_policy_snapshots,
      commerce_policies,
      idempotency_keys,
      outbox_events,
      commerce_sessions,
      commerce_stores
    RESTART IDENTITY CASCADE
  `);
  await app.get(CapabilitySeed).onModuleInit();
  await app.get(BrandsService).ensureDefault();
}

export function authHeader(principalId: string): { Authorization: string } {
  return { Authorization: `Bearer dev:${principalId}` };
}

export function subjectHeader(subject: string): { Authorization: string } {
  return { Authorization: `Bearer dev-subject:${subject}` };
}
