import { MigrationInterface, QueryRunner } from "typeorm";

export class LibraryAndListMembers1767045000000 implements MigrationInterface {
  name = "LibraryAndListMembers1767045000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE list_items
        ADD COLUMN IF NOT EXISTS member_type varchar(32),
        ADD COLUMN IF NOT EXISTS member_id uuid;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE list_items
        DROP COLUMN IF EXISTS member_id,
        DROP COLUMN IF EXISTS member_type;
    `);
  }
}
