import { MigrationInterface, QueryRunner } from "typeorm";

export class CommerceFoundation1767044000000 implements MigrationInterface {
  name = "CommerceFoundation1767044000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tasks
        ADD COLUMN IF NOT EXISTS subject_type varchar(64),
        ADD COLUMN IF NOT EXISTS subject_id uuid;

      CREATE TABLE IF NOT EXISTS commerce_stores (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        name varchar(200) NOT NULL,
        status varchar(32) NOT NULL DEFAULT 'ACTIVE',
        channel_token varchar(128) NOT NULL DEFAULT '__default_channel__',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_commerce_stores_space ON commerce_stores (space_id);

      CREATE TABLE IF NOT EXISTS commerce_sessions (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        space_id uuid NOT NULL,
        shop_token text,
        order_code varchar(64),
        channel_token varchar(128) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_commerce_sessions_principal_space
        ON commerce_sessions (principal_id, space_id);

      CREATE TABLE IF NOT EXISTS outbox_events (
        id uuid PRIMARY KEY,
        type varchar(128) NOT NULL,
        payload jsonb NOT NULL,
        status varchar(32) NOT NULL DEFAULT 'pending',
        attempts int NOT NULL DEFAULT 0,
        published_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_outbox_events_status ON outbox_events (status);

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        id uuid PRIMARY KEY,
        key varchar(128) NOT NULL,
        principal_id uuid NOT NULL,
        operation varchar(64) NOT NULL,
        request_hash varchar(64) NOT NULL,
        response jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_idempotency_keys
        ON idempotency_keys (principal_id, operation, key);

      CREATE TABLE IF NOT EXISTS commerce_policies (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        kind varchar(32) NOT NULL,
        version int NOT NULL,
        document jsonb NOT NULL,
        status varchar(32) NOT NULL DEFAULT 'ACTIVE',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_commerce_policies_space_kind_version
        ON commerce_policies (space_id, kind, version);

      CREATE TABLE IF NOT EXISTS commerce_policy_snapshots (
        id uuid PRIMARY KEY,
        order_reference_id uuid NOT NULL,
        space_id uuid NOT NULL,
        kind varchar(32) NOT NULL,
        version int NOT NULL,
        document jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_commerce_policy_snapshots_order
        ON commerce_policy_snapshots (order_reference_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS commerce_policy_snapshots;
      DROP TABLE IF EXISTS commerce_policies;
      DROP TABLE IF EXISTS idempotency_keys;
      DROP TABLE IF EXISTS outbox_events;
      DROP TABLE IF EXISTS commerce_sessions;
      DROP TABLE IF EXISTS commerce_stores;
      ALTER TABLE tasks DROP COLUMN IF EXISTS subject_type;
      ALTER TABLE tasks DROP COLUMN IF EXISTS subject_id;
    `);
  }
}
