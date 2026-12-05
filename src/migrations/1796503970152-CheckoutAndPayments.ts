import { MigrationInterface, QueryRunner } from 'typeorm';

export class CheckoutAndPayments1796503970152 implements MigrationInterface {
  name = 'CheckoutAndPayments1796503970152';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD "freight" numeric(10, 2) NOT NULL DEFAULT '0'
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_payments"
            ADD "checkout_id" uuid NOT NULL
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."tb_orders_paymentmethod_enum"
            RENAME TO "tb_orders_paymentmethod_enum_old"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."tb_orders_paymentmethod_enum" AS ENUM(
                'PIX',
                'CREDIT_CARD',
                'DEBIT_CARD',
                'BOLETO',
                'MERCADO_PAGO',
                'TO_ARRANGE'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ALTER COLUMN "paymentMethod" TYPE "public"."tb_orders_paymentmethod_enum" USING "paymentMethod"::"text"::"public"."tb_orders_paymentmethod_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."tb_orders_paymentmethod_enum_old"
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_234a587c1e03d4f7ea2acaf355" ON "tb_payments" ("checkout_id")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "public"."IDX_234a587c1e03d4f7ea2acaf355"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."tb_orders_paymentmethod_enum_old" AS ENUM('PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'BOLETO')
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ALTER COLUMN "paymentMethod" TYPE "public"."tb_orders_paymentmethod_enum_old" USING "paymentMethod"::"text"::"public"."tb_orders_paymentmethod_enum_old"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."tb_orders_paymentmethod_enum"
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."tb_orders_paymentmethod_enum_old"
            RENAME TO "tb_orders_paymentmethod_enum"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_payments" DROP COLUMN "checkout_id"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP COLUMN "freight"
        `);
  }
}
