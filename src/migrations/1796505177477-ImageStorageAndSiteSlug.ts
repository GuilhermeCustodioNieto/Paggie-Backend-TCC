import { MigrationInterface, QueryRunner } from 'typeorm';
import { uniqueSlug } from '../site/slug';

/**
 * E1.5 + E2.1: imagens passam a ser chaves do storage (bytea fica só para o
 * `npm run images:migrate`); sites ganham `slug` único no lugar da `url` com
 * host gravado; páginas ganham `version` (concorrência do editor) [B04, B12, B13].
 */
export class ImageStorageAndSiteSlug1796505177477
  implements MigrationInterface
{
  name = 'ImageStorageAndSiteSlug1796505177477';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" ADD "image_key" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" ADD "position" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" ALTER COLUMN "imageData" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "component_data" ADD "image_key" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_page" ADD "version" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_business" ADD "logo_key" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_business" ADD "banner_key" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_users" ADD "profile_picture_key" character varying(255)`,
    );

    // Slug a partir do nome do site, único, sem nomes reservados.
    await queryRunner.query(
      `ALTER TABLE "tb_site" ADD "slug" character varying(63)`,
    );
    const sites = (await queryRunner.query(
      `SELECT id, name FROM "tb_site" ORDER BY id`,
    )) as { id: string; name: string }[];
    const used = new Set<string>();
    for (const site of sites) {
      const slug = await uniqueSlug(site.name, (s) =>
        Promise.resolve(used.has(s)),
      );
      used.add(slug);
      await queryRunner.query(
        `UPDATE "tb_site" SET "slug" = $1 WHERE id = $2`,
        [slug, site.id],
      );
    }
    await queryRunner.query(
      `ALTER TABLE "tb_site" ALTER COLUMN "slug" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_site" ADD CONSTRAINT "UQ_ffaf86eccbe3e12ead25a2e53d3" UNIQUE ("slug")`,
    );
    await queryRunner.query(`ALTER TABLE "tb_site" DROP COLUMN "url"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tb_site" ADD "url" character varying NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`UPDATE "tb_site" SET "url" = "slug"`);
    await queryRunner.query(
      `ALTER TABLE "tb_site" ALTER COLUMN "url" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_site" DROP CONSTRAINT "UQ_ffaf86eccbe3e12ead25a2e53d3"`,
    );
    await queryRunner.query(`ALTER TABLE "tb_site" DROP COLUMN "slug"`);
    await queryRunner.query(
      `ALTER TABLE "tb_users" DROP COLUMN "profile_picture_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_business" DROP COLUMN "banner_key"`,
    );
    await queryRunner.query(`ALTER TABLE "tb_business" DROP COLUMN "logo_key"`);
    await queryRunner.query(`ALTER TABLE "tb_page" DROP COLUMN "version"`);
    await queryRunner.query(
      `ALTER TABLE "component_data" DROP COLUMN "image_key"`,
    );
    await queryRunner.query(
      `DELETE FROM "tb_product_images" WHERE "imageData" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" ALTER COLUMN "imageData" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" DROP COLUMN "position"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tb_product_images" DROP COLUMN "image_key"`,
    );
  }
}
