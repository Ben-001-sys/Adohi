import { MigrationInterface, QueryRunner } from "typeorm";

export class ContentAndTools1767042000000 implements MigrationInterface {
  name = "ContentAndTools1767042000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE saved_items (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        object_type varchar(64) NOT NULL,
        source varchar(128) NOT NULL,
        external_id varchar(255),
        title varchar(200) NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        state varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_saved_items_space ON saved_items (space_id);
      CREATE UNIQUE INDEX uq_saved_items_capture
        ON saved_items (space_id, source, external_id)
        WHERE external_id IS NOT NULL AND external_id <> '';

      CREATE TABLE collections (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        name varchar(200) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_collections_space ON collections (space_id);

      CREATE TABLE collection_members (
        id uuid PRIMARY KEY,
        collection_id uuid NOT NULL,
        space_id uuid NOT NULL,
        member_type varchar(32) NOT NULL,
        member_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_collection_members
        ON collection_members (collection_id, member_type, member_id);

      CREATE TABLE lists (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        name varchar(200) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_lists_space ON lists (space_id);

      CREATE TABLE list_items (
        id uuid PRIMARY KEY,
        list_id uuid NOT NULL,
        space_id uuid NOT NULL,
        title varchar(200) NOT NULL,
        checked boolean NOT NULL DEFAULT false,
        position int NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE plans (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        name varchar(200) NOT NULL,
        context varchar(64),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_plans_space ON plans (space_id);

      CREATE TABLE tasks (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        plan_id uuid,
        title varchar(200) NOT NULL,
        due_at timestamptz,
        status varchar(32) NOT NULL DEFAULT 'OPEN',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_tasks_space ON tasks (space_id);

      CREATE TABLE reminders (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        title varchar(200) NOT NULL,
        remind_at timestamptz NOT NULL,
        subject_type varchar(64),
        subject_id uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_reminders_space ON reminders (space_id);

      CREATE TABLE decisions (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        title varchar(200) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_decisions_space ON decisions (space_id);

      CREATE TABLE decision_candidates (
        id uuid PRIMARY KEY,
        decision_id uuid NOT NULL,
        space_id uuid NOT NULL,
        label varchar(200) NOT NULL,
        member_type varchar(32),
        member_id uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE decision_criteria (
        id uuid PRIMARY KEY,
        decision_id uuid NOT NULL,
        space_id uuid NOT NULL,
        label varchar(200) NOT NULL,
        weight int NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE notes (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        body text NOT NULL,
        subject_type varchar(64),
        subject_id uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_notes_space ON notes (space_id);

      CREATE TABLE owned_items (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        title varchar(200) NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_owned_items_space ON owned_items (space_id);

      CREATE TABLE shares (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        principal_id uuid NOT NULL,
        token varchar(64) NOT NULL,
        target_type varchar(64) NOT NULL,
        target_id uuid NOT NULL,
        expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_shares_token ON shares (token);
      CREATE INDEX idx_shares_space ON shares (space_id);

      CREATE TABLE object_links (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        from_type varchar(64) NOT NULL,
        from_id uuid NOT NULL,
        to_type varchar(64) NOT NULL,
        to_id uuid NOT NULL,
        kind varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_object_links
        ON object_links (from_type, from_id, to_type, to_id, kind);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS object_links;
      DROP TABLE IF EXISTS shares;
      DROP TABLE IF EXISTS owned_items;
      DROP TABLE IF EXISTS notes;
      DROP TABLE IF EXISTS decision_criteria;
      DROP TABLE IF EXISTS decision_candidates;
      DROP TABLE IF EXISTS decisions;
      DROP TABLE IF EXISTS reminders;
      DROP TABLE IF EXISTS tasks;
      DROP TABLE IF EXISTS plans;
      DROP TABLE IF EXISTS list_items;
      DROP TABLE IF EXISTS lists;
      DROP TABLE IF EXISTS collection_members;
      DROP TABLE IF EXISTS collections;
      DROP TABLE IF EXISTS saved_items;
    `);
  }
}
