import { MigrationInterface, QueryRunner } from "typeorm";

export class HandoffContinuation1767049000000 implements MigrationInterface {
  name = "HandoffContinuation1767049000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE session_handoffs
        ADD COLUMN IF NOT EXISTS return_path varchar(1024),
        ADD COLUMN IF NOT EXISTS intent varchar(32)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE session_handoffs
        DROP COLUMN IF EXISTS return_path,
        DROP COLUMN IF EXISTS intent
    `);
  }
}
