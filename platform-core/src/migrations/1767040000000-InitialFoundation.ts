import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialFoundation1767040000000 implements MigrationInterface {
  name = "InitialFoundation1767040000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE principals (
        id uuid PRIMARY KEY,
        status varchar(32) NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE identity_references (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        provider varchar(64) NOT NULL,
        subject varchar(255) NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_identity_references_provider_subject
        ON identity_references (provider, subject);

      CREATE TABLE accounts (
        id uuid PRIMARY KEY,
        name varchar(200) NOT NULL,
        type varchar(32) NOT NULL,
        status varchar(32) NOT NULL,
        owner_principal_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE brands (
        id uuid PRIMARY KEY,
        name varchar(200) NOT NULL,
        slug varchar(80) NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_brands_slug ON brands (slug);

      CREATE TABLE spaces (
        id uuid PRIMARY KEY,
        account_id uuid NOT NULL,
        brand_id uuid NOT NULL,
        name varchar(200) NOT NULL,
        slug varchar(80) NOT NULL,
        type varchar(32) NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_spaces_account_slug ON spaces (account_id, slug);

      CREATE TABLE memberships (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        space_id uuid NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_memberships_principal_space
        ON memberships (principal_id, space_id);

      CREATE TABLE invitations (
        id uuid PRIMARY KEY,
        space_id uuid NOT NULL,
        invited_by_principal_id uuid NOT NULL,
        invitee_principal_id uuid NOT NULL,
        invitee_email varchar(255),
        token varchar(128) NOT NULL,
        intended_role varchar(32) NOT NULL,
        expires_at timestamptz NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_invitations_pending_space_invitee
        ON invitations (space_id, invitee_principal_id)
        WHERE status = 'PENDING';

      CREATE TABLE role_bindings (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        space_id uuid NOT NULL,
        role varchar(32) NOT NULL,
        scope varchar(128),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_role_bindings_principal_space_role
        ON role_bindings (principal_id, space_id, role);

      CREATE TABLE capabilities (
        id uuid PRIMARY KEY,
        key varchar(80) NOT NULL,
        description varchar(200) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_capabilities_key ON capabilities (key);

      CREATE TABLE entitlements (
        id uuid PRIMARY KEY,
        subject_type varchar(32) NOT NULL,
        subject_id uuid NOT NULL,
        capability varchar(80) NOT NULL,
        scope_type varchar(32),
        scope_id uuid,
        source varchar(64) NOT NULL,
        status varchar(32) NOT NULL,
        starts_at timestamptz,
        expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE configurations (
        id uuid PRIMARY KEY,
        key varchar(80) NOT NULL,
        value jsonb NOT NULL,
        scope_type varchar(32) NOT NULL,
        scope_id uuid,
        version int NOT NULL,
        status varchar(32) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_configurations_scoped
        ON configurations (key, scope_type, scope_id)
        WHERE scope_id IS NOT NULL;
      CREATE UNIQUE INDEX uq_configurations_platform
        ON configurations (key, scope_type)
        WHERE scope_id IS NULL;

      CREATE TABLE audit_events (
        id uuid PRIMARY KEY,
        actor_principal_id uuid,
        action varchar(80) NOT NULL,
        target_type varchar(64) NOT NULL,
        target_id uuid NOT NULL,
        context jsonb NOT NULL DEFAULT '{}'::jsonb,
        reason varchar(500),
        correlation_id varchar(64) NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT now(),
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb
      );

      CREATE TABLE external_references (
        id uuid PRIMARY KEY,
        owner_type varchar(64) NOT NULL,
        owner_id uuid NOT NULL,
        provider varchar(64) NOT NULL,
        external_type varchar(64) NOT NULL,
        external_id varchar(255) NOT NULL,
        scope varchar(128),
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_external_references_natural
        ON external_references (provider, external_type, external_id, COALESCE(scope, ''));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS external_references;
      DROP TABLE IF EXISTS audit_events;
      DROP TABLE IF EXISTS configurations;
      DROP TABLE IF EXISTS entitlements;
      DROP TABLE IF EXISTS capabilities;
      DROP TABLE IF EXISTS role_bindings;
      DROP TABLE IF EXISTS invitations;
      DROP TABLE IF EXISTS memberships;
      DROP TABLE IF EXISTS spaces;
      DROP TABLE IF EXISTS brands;
      DROP TABLE IF EXISTS accounts;
      DROP TABLE IF EXISTS identity_references;
      DROP TABLE IF EXISTS principals;
    `);
  }
}
