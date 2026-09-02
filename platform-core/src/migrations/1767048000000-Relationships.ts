import { MigrationInterface, QueryRunner } from "typeorm";

export class Relationships1767048000000 implements MigrationInterface {
  name = "Relationships1767048000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS relationships (
        id uuid PRIMARY KEY,
        actor_type varchar(32) NOT NULL,
        actor_id uuid NOT NULL,
        target_type varchar(32) NOT NULL,
        target_id uuid NOT NULL,
        target_kind varchar(64) NULL,
        relationship_type varchar(32) NOT NULL,
        state varchar(32) NOT NULL,
        source varchar(32) NOT NULL DEFAULT 'DIRECT',
        starts_at timestamptz NULL,
        ends_at timestamptz NULL,
        revoked_at timestamptz NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_relationships_actor_target_type
        ON relationships (actor_type, actor_id, target_type, target_id, relationship_type)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_relationships_actor_state
        ON relationships (actor_type, actor_id, state)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_relationships_target_type_state
        ON relationships (target_type, target_id, relationship_type, state)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS relationships`);
  }
}
