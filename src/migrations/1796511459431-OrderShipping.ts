import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderShipping1796511459431 implements MigrationInterface {
  name = 'OrderShipping1796511459431';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD "tracking_code" character varying(60)
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD "carrier" character varying(60)
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD "shipped_at" TIMESTAMP WITH TIME ZONE
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD "delivered_at" TIMESTAMP WITH TIME ZONE
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP COLUMN "delivered_at"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP COLUMN "shipped_at"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP COLUMN "carrier"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP COLUMN "tracking_code"
        `);
  }
}
