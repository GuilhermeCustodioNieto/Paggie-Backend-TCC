import { MigrationInterface, QueryRunner } from 'typeorm';

export class ModerationAndFavorites1796512086672 implements MigrationInterface {
  name = 'ModerationAndFavorites1796512086672';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "tb_favorite_businesses" (
                "user_id" uuid NOT NULL,
                "business_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_90a13f4ea084198ee1515109a8f" PRIMARY KEY ("user_id", "business_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_91c948f9d2f652fe8634b82a80" ON "tb_favorite_businesses" ("business_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report"
            ADD "status" character varying(20) NOT NULL DEFAULT 'OPEN'
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report"
            ADD "response" text
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report"
            ADD "resolved_at" TIMESTAMP WITH TIME ZONE
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports"
            ADD "status" character varying(20) NOT NULL DEFAULT 'OPEN'
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports"
            ADD "response" text
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports"
            ADD "resolved_at" TIMESTAMP WITH TIME ZONE
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_5d98a76e0d8dc7aa6918aaf3b6" ON "business-report" ("status")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_677842a9197850eabe70580d29" ON "tb_product_reports" ("status")
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_favorite_businesses"
            ADD CONSTRAINT "FK_d14d3da68a19363d995d2efa774" FOREIGN KEY ("user_id") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_favorite_businesses"
            ADD CONSTRAINT "FK_91c948f9d2f652fe8634b82a80d" FOREIGN KEY ("business_id") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "tb_favorite_businesses" DROP CONSTRAINT "FK_91c948f9d2f652fe8634b82a80d"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_favorite_businesses" DROP CONSTRAINT "FK_d14d3da68a19363d995d2efa774"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_677842a9197850eabe70580d29"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_5d98a76e0d8dc7aa6918aaf3b6"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports" DROP COLUMN "resolved_at"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports" DROP COLUMN "response"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports" DROP COLUMN "status"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report" DROP COLUMN "resolved_at"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report" DROP COLUMN "response"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report" DROP COLUMN "status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_91c948f9d2f652fe8634b82a80"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_favorite_businesses"
        `);
  }
}
