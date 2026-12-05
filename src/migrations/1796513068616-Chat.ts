import { MigrationInterface, QueryRunner } from 'typeorm';

export class Chat1796513068616 implements MigrationInterface {
  name = 'Chat1796513068616';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "tb_conversations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "business_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "last_message_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_ff2e7e580e29894b409a0858dc8" UNIQUE ("user_id", "business_id"),
                CONSTRAINT "PK_ea7ba8ab2d3a7f9fbd8cd9a6a62" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_5322119900a90eaf2df28270d7" ON "tb_conversations" ("business_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_fded15e6d7b9a6a2485076f3ff" ON "tb_conversations" ("last_message_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_messages" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "conversation_id" uuid NOT NULL,
                "sender_id" uuid NOT NULL,
                "body" character varying(2000) NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "read_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_257686a810319e58c03a9d094aa" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_37b62eb4f432f4ba64ac0fbf3f" ON "tb_messages" ("conversation_id", "created_at")
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_conversations"
            ADD CONSTRAINT "FK_d4385e7707bc62ed4ea728d6efe" FOREIGN KEY ("user_id") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_conversations"
            ADD CONSTRAINT "FK_5322119900a90eaf2df28270d78" FOREIGN KEY ("business_id") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_messages"
            ADD CONSTRAINT "FK_0c06b1e61a278946291c193ebab" FOREIGN KEY ("conversation_id") REFERENCES "tb_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "tb_messages" DROP CONSTRAINT "FK_0c06b1e61a278946291c193ebab"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_conversations" DROP CONSTRAINT "FK_5322119900a90eaf2df28270d78"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_conversations" DROP CONSTRAINT "FK_d4385e7707bc62ed4ea728d6efe"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_37b62eb4f432f4ba64ac0fbf3f"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_messages"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_fded15e6d7b9a6a2485076f3ff"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_5322119900a90eaf2df28270d7"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_conversations"
        `);
  }
}
