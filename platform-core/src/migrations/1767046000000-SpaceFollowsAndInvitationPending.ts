import { MigrationInterface, QueryRunner } from "typeorm";

export class SpaceFollowsAndInvitationPending1767046000000 implements MigrationInterface {
  name = "SpaceFollowsAndInvitationPending1767046000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS space_follows (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL,
        space_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_space_follows_principal_space
        ON space_follows (principal_id, space_id)
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS uq_invitations_pending_space_invitee`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_invitations_pending_space_invitee
        ON invitations (space_id, invitee_principal_id)
        WHERE status = 'PENDING'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uq_invitations_pending_space_invitee`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_invitations_pending_space_invitee
        ON invitations (space_id, invitee_principal_id)
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS space_follows`);
  }
}
