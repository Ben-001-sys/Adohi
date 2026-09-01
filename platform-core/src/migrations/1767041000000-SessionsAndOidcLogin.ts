import { MigrationInterface, QueryRunner } from "typeorm";

export class SessionsAndOidcLogin1767041000000 implements MigrationInterface {
  name = "SessionsAndOidcLogin1767041000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE application_sessions (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        expires_at timestamptz NOT NULL,
        id_token_hint text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_application_sessions_principal ON application_sessions (principal_id);

      CREATE TABLE oidc_login_states (
        id uuid PRIMARY KEY,
        state varchar(128) NOT NULL,
        nonce varchar(128) NOT NULL,
        code_verifier varchar(128) NOT NULL,
        redirect_uri varchar(512) NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_oidc_login_states_state ON oidc_login_states (state);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS oidc_login_states;
      DROP TABLE IF EXISTS application_sessions;
    `);
  }
}
