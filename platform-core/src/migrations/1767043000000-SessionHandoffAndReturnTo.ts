import { MigrationInterface, QueryRunner } from "typeorm";

export class SessionHandoffAndReturnTo1767043000000 implements MigrationInterface {
  name = "SessionHandoffAndReturnTo1767043000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE oidc_login_states
        ADD COLUMN IF NOT EXISTS return_to varchar(1024);

      CREATE TABLE IF NOT EXISTS session_handoffs (
        id uuid PRIMARY KEY,
        token varchar(128) NOT NULL,
        session_id uuid NOT NULL,
        expires_at timestamptz NOT NULL,
        consumed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_session_handoffs_token ON session_handoffs (token);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS session_handoffs;
      ALTER TABLE oidc_login_states DROP COLUMN IF EXISTS return_to;
    `);
  }
}
