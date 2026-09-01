import { MigrationInterface, QueryRunner } from "typeorm";

export class PublicSpacesSlugAndCollections1767047000000 implements MigrationInterface {
  name = "PublicSpacesSlugAndCollections1767047000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE collections
        ADD COLUMN IF NOT EXISTS visibility varchar(16) NOT NULL DEFAULT 'private'
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_collections_space_visibility
        ON collections (space_id, visibility)
    `);

    const dupes: Array<{ slug: string }> = await queryRunner.query(`
      SELECT slug FROM spaces GROUP BY slug HAVING COUNT(*) > 1
    `);
    for (const row of dupes) {
      const spaces: Array<{ id: string; slug: string }> = await queryRunner.query(
        `SELECT id, slug FROM spaces WHERE slug = $1 ORDER BY created_at ASC, id ASC`,
        [row.slug],
      );
      for (let index = 1; index < spaces.length; index += 1) {
        const base = spaces[index].slug;
        let n = index + 1;
        let candidate = `${base.slice(0, Math.max(1, 80 - `-${n}`.length))}-${n}`;
        while (true) {
          const exists: Array<Record<string, unknown>> = await queryRunner.query(
            `SELECT 1 FROM spaces WHERE slug = $1 LIMIT 1`,
            [candidate],
          );
          if (!exists.length) break;
          n += 1;
          candidate = `${base.slice(0, Math.max(1, 80 - `-${n}`.length))}-${n}`;
        }
        await queryRunner.query(`UPDATE spaces SET slug = $1 WHERE id = $2`, [candidate, spaces[index].id]);
      }
    }

    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_spaces_slug ON spaces (slug)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uq_spaces_slug`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_collections_space_visibility`);
    await queryRunner.query(`ALTER TABLE collections DROP COLUMN IF EXISTS visibility`);
  }
}
