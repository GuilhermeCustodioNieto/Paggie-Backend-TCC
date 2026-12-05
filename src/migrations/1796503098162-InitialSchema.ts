import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796503098162 implements MigrationInterface {
  name = 'InitialSchema1796503098162';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "business-report" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "description" character varying NOT NULL,
                "date" TIMESTAMP NOT NULL,
                "authorId" uuid,
                "businessId" uuid,
                CONSTRAINT "PK_cfe6df2905f2ac2cafe42259d0e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_plans" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying NOT NULL,
                "price" numeric(10, 2) NOT NULL,
                "durationInMonths" integer NOT NULL,
                "templatesLimit" integer,
                "pagesLimit" integer,
                "componentsLimit" integer,
                "domainIncluded" boolean NOT NULL DEFAULT false,
                "description" text,
                CONSTRAINT "PK_a227c92b9ce082e9314d2331c81" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_sellers" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "document" character varying(14) NOT NULL,
                "user_id" uuid,
                "plan_id" uuid,
                CONSTRAINT "UQ_e1d32a21992501bd00892be57ae" UNIQUE ("document"),
                CONSTRAINT "REL_a4ae765395ba9f3d09fce9c111" UNIQUE ("user_id"),
                CONSTRAINT "PK_87ded236337e5f38236b93889ed" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_product_reviews" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "description" character varying NOT NULL,
                "rate" integer NOT NULL,
                "data" TIMESTAMP NOT NULL,
                "productId" uuid,
                "orderItemId" uuid,
                CONSTRAINT "REL_c60945aa70367982052b0a9c56" UNIQUE ("orderItemId"),
                CONSTRAINT "PK_6ee3c5753252061e3ba2d2d06ba" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_9f0d9db2296a0757aab6dc1a72" ON "tb_product_reviews" ("productId")
        `);
    await queryRunner.query(`
            CREATE TABLE "order_items" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "quantidade" integer NOT NULL,
                "precoUnitario" numeric(10, 2) NOT NULL,
                "product_id" uuid NOT NULL,
                "order_id" uuid NOT NULL,
                CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_145532db85752b29c57d2b7b1f" ON "order_items" ("order_id")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."tb_orders_status_enum" AS ENUM(
                'PENDING',
                'PAID',
                'SHIPPED',
                'DELIVERED',
                'CANCELLED'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."tb_orders_paymentmethod_enum" AS ENUM('PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'BOLETO')
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_orders" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "total_amount" numeric(10, 2) NOT NULL,
                "status" "public"."tb_orders_status_enum" NOT NULL DEFAULT 'PENDING',
                "paymentMethod" "public"."tb_orders_paymentmethod_enum" NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "addressId" uuid,
                "business_id" uuid NOT NULL,
                CONSTRAINT "PK_50da7a9a0729870bf2a8baed09f" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_abd17d349cdc6c7083e6dfe1f4" ON "tb_orders" ("user_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_e911912516e2f2a5d985061c2c" ON "tb_orders" ("business_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_address" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "street" character varying NOT NULL,
                "number" character varying,
                "complement" character varying,
                "district" character varying,
                "city" character varying NOT NULL,
                "state" character varying NOT NULL,
                "zipCode" character varying NOT NULL,
                "userId" uuid,
                CONSTRAINT "PK_080ebafd9159bd18d6332fe72c2" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_b6b7db00323562c4ab18083a31" ON "tb_address" ("userId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_reviews" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "rating" integer NOT NULL,
                "comment" text,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "userId" uuid NOT NULL,
                "productId" uuid NOT NULL,
                CONSTRAINT "PK_014d67c72764bb7134367e193b3" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_150f2f09fe25e2e3e9e81f1b44" ON "tb_reviews" ("userId")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_4965a5a975be202a8f70731d86" ON "tb_reviews" ("productId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_product_reports" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "reason" text NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "userId" uuid NOT NULL,
                "productId" uuid NOT NULL,
                CONSTRAINT "PK_4d95f65b52ba764a78a593d37f5" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_2d11ca3ab03f3119e416aadb9d" ON "tb_product_reports" ("userId")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_d74cf4ee304e01850de2e6d5f3" ON "tb_product_reports" ("productId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_cart_items" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "quantity" integer NOT NULL,
                "unit_price" numeric(10, 2) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "cart_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                CONSTRAINT "PK_c2ec3432cd77252e6e6cd76fe96" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_80aa0674595c2d949756f5f620" ON "tb_cart_items" ("cart_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_carts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "coupon" integer,
                "freight" integer NOT NULL DEFAULT '0',
                "userId" uuid,
                "business_id" uuid,
                CONSTRAINT "REL_859bd091120d09125d3bf55863" UNIQUE ("userId"),
                CONSTRAINT "PK_2b7ee2724af4aea9c757b2d3e95" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_access_levels" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(20) NOT NULL,
                CONSTRAINT "UQ_c3955d8f189571f47acfd548aec" UNIQUE ("name"),
                CONSTRAINT "PK_351ccd47d57edffb0f4711211aa" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_users" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(255) NOT NULL,
                "email" character varying(255) NOT NULL,
                "phone" character varying(20),
                "password" character varying(255) NOT NULL,
                "birth_date" date,
                "profilePicture" bytea,
                "status" character varying(20) NOT NULL DEFAULT 'ACTIVE',
                "createdAt" TIMESTAMP,
                "user_type" character varying NOT NULL,
                "access_level_id" uuid,
                CONSTRAINT "UQ_142ce3112f446974f1c96a5d3ff" UNIQUE ("email"),
                CONSTRAINT "PK_a2c23e0679749c22ffa6c2be910" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_35ba5f08ee41839790f40d28ac" ON "tb_users" ("user_type")
        `);
    await queryRunner.query(`
            CREATE TABLE "business-evaluation" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "description" character varying NOT NULL,
                "note" integer NOT NULL,
                "date" TIMESTAMP NOT NULL,
                "valuerId" uuid,
                "businessId" uuid,
                CONSTRAINT "PK_df766ac5b75ada8e129147e34c8" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_category" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying NOT NULL,
                CONSTRAINT "UQ_9735a683a9335b1262d66f0d064" UNIQUE ("name"),
                CONSTRAINT "PK_394d39970459679271183ff2bee" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_business" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying NOT NULL,
                "document" character varying,
                "description" character varying,
                "createdAt" TIMESTAMP,
                "logo" bytea,
                "banner" bytea,
                "deliveryMethods" text NOT NULL,
                "minimumTargetAge" integer NOT NULL,
                "maximumTargetAge" integer NOT NULL,
                "targetGender" text NOT NULL,
                "status" character varying(20) NOT NULL DEFAULT 'UNDER_ANALYSIS',
                "seller_id" uuid NOT NULL,
                "address_id" uuid,
                CONSTRAINT "PK_60bfeda179dd032ba17b78cdf01" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_55353c7d53da3f168574f74370" ON "tb_business" ("seller_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_d7fe8d7aee42f1af894d4c86d1" ON "tb_business" ("status")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_product_images" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "imageData" bytea NOT NULL,
                "productId" uuid,
                CONSTRAINT "PK_b52e25315bb1cd4aadeb9684b0f" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_4063285183a3eba0ec5b739cb6" ON "tb_product_images" ("productId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "preco" numeric(10, 2) NOT NULL,
                "name" character varying(1000),
                "descricao" character varying(1000),
                "quantidade" integer NOT NULL DEFAULT '0',
                "media_avaliacoes" double precision NOT NULL DEFAULT '0',
                "tipoProduto" text,
                "altura" double precision,
                "peso" double precision,
                "largura" double precision,
                "businessId" uuid,
                CONSTRAINT "PK_26292104cb895b49349b5353003" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_9a422b773fcf342abfb634ddff" ON "tb_products" ("businessId")
        `);
    await queryRunner.query(`
            CREATE TABLE "component_data" (
                "id" uuid NOT NULL,
                "type" character varying NOT NULL,
                "image" bytea,
                "componentId" uuid,
                CONSTRAINT "REL_9b1306b78162ad336eed238135" UNIQUE ("componentId"),
                CONSTRAINT "PK_bae578048b584742abe8a66cbb4" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "component" (
                "id" uuid NOT NULL,
                "parentId" uuid,
                "componentName" character varying NOT NULL,
                "x" integer,
                "y" integer,
                "width" character varying NOT NULL,
                "height" character varying NOT NULL,
                "pageId" uuid NOT NULL,
                "props" text NOT NULL,
                CONSTRAINT "PK_c084eba2d3b157314de79135f09" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_d253fc7b4db155e85e82c69da5" ON "component" ("parentId")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_ff964914859c7bfe532807d326" ON "component" ("pageId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_page" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "title" character varying NOT NULL,
                "status" character varying(20) NOT NULL DEFAULT 'SKETCH',
                "slug" character varying,
                "type" character varying(20) NOT NULL DEFAULT 'CUSTOMER_VIEW',
                "siteId" uuid,
                CONSTRAINT "PK_683bf89ac2e34a504ea9e04c8d6" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_e250e4556220fc0e21ad034175" ON "tb_page" ("siteId")
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_site" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "url" character varying NOT NULL,
                "name" character varying NOT NULL,
                "type" character varying(30) NOT NULL DEFAULT 'RASCUNHO',
                "businessId" uuid NOT NULL,
                "index_page_id" uuid,
                CONSTRAINT "REL_e4d45bbf21c55a2fbcc5995989" UNIQUE ("businessId"),
                CONSTRAINT "REL_7e1f7ceb359b9918f5e19d6647" UNIQUE ("index_page_id"),
                CONSTRAINT "PK_758754a0564405745b6bca631fa" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_payments" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "provider" character varying(30) NOT NULL DEFAULT 'MERCADO_PAGO',
                "preference_id" character varying(255) NOT NULL,
                "provider_payment_id" character varying(255),
                "status" character varying(20) NOT NULL DEFAULT 'PENDING',
                "provider_status" character varying(50),
                "amount" numeric(10, 2) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "order_id" uuid NOT NULL,
                CONSTRAINT "PK_e6d693f39e2a2ebd5d2700ef17a" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_82ea7a61b1753f921f9fd1247c" ON "tb_payments" ("order_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_fe473b3418ce3858f90832ba77" ON "tb_payments" ("preference_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_9e946b4334bf7b194cf94d7028" ON "tb_payments" ("provider_payment_id")
            WHERE "provider_payment_id" IS NOT NULL
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_paggie_reviews" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "text" text NOT NULL,
                "reviewerName" character varying NOT NULL,
                "reviewerJob" character varying NOT NULL,
                CONSTRAINT "PK_8f531e9e4995a38efcd58ae67e0" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_email_verifications" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "email" character varying(255) NOT NULL,
                "code_hash" character varying(128) NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "attempts" integer NOT NULL DEFAULT '0',
                "verified_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_47dc17bf02e516bd145684668df" UNIQUE ("email"),
                CONSTRAINT "PK_40151bc7914d7fa0b00cd76eb19" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "tb_business_categories" (
                "business_id" uuid NOT NULL,
                "category_id" uuid NOT NULL,
                CONSTRAINT "PK_52519ebf58fd08daa1d589c40fd" PRIMARY KEY ("business_id", "category_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_52ece36e2a80461cac88312c4d" ON "tb_business_categories" ("business_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_a52ff1c1984b8665fdf15a3717" ON "tb_business_categories" ("category_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "component_data_products" (
                "component_data_id" uuid NOT NULL,
                "product_id" uuid NOT NULL,
                CONSTRAINT "PK_8d310e7233f57c9bf3d9b70dc7f" PRIMARY KEY ("component_data_id", "product_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_554a8b7b5f197b27254934e951" ON "component_data_products" ("component_data_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_dedf2735d2168c2dc7c8a117f2" ON "component_data_products" ("product_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report"
            ADD CONSTRAINT "FK_7eb1dbc07d2316684a0a3e0836c" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report"
            ADD CONSTRAINT "FK_1044c66a9d01715c752040f8772" FOREIGN KEY ("businessId") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_sellers"
            ADD CONSTRAINT "FK_a4ae765395ba9f3d09fce9c111b" FOREIGN KEY ("user_id") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_sellers"
            ADD CONSTRAINT "FK_fe3d66298963a0cc09bc79f272d" FOREIGN KEY ("plan_id") REFERENCES "tb_plans"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reviews"
            ADD CONSTRAINT "FK_9f0d9db2296a0757aab6dc1a724" FOREIGN KEY ("productId") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reviews"
            ADD CONSTRAINT "FK_c60945aa70367982052b0a9c561" FOREIGN KEY ("orderItemId") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "order_items"
            ADD CONSTRAINT "FK_9263386c35b6b242540f9493b00" FOREIGN KEY ("product_id") REFERENCES "tb_products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "order_items"
            ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "tb_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD CONSTRAINT "FK_abd17d349cdc6c7083e6dfe1f42" FOREIGN KEY ("user_id") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD CONSTRAINT "FK_c2d3c65b7f602f4fd1977bf840e" FOREIGN KEY ("addressId") REFERENCES "tb_address"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders"
            ADD CONSTRAINT "FK_e911912516e2f2a5d985061c2cb" FOREIGN KEY ("business_id") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_address"
            ADD CONSTRAINT "FK_b6b7db00323562c4ab18083a31f" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_reviews"
            ADD CONSTRAINT "FK_150f2f09fe25e2e3e9e81f1b440" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_reviews"
            ADD CONSTRAINT "FK_4965a5a975be202a8f70731d860" FOREIGN KEY ("productId") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports"
            ADD CONSTRAINT "FK_2d11ca3ab03f3119e416aadb9d5" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports"
            ADD CONSTRAINT "FK_d74cf4ee304e01850de2e6d5f3c" FOREIGN KEY ("productId") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_cart_items"
            ADD CONSTRAINT "FK_80aa0674595c2d949756f5f6204" FOREIGN KEY ("cart_id") REFERENCES "tb_carts"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_cart_items"
            ADD CONSTRAINT "FK_55f324fc0dcd570ff169929c0a6" FOREIGN KEY ("product_id") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_carts"
            ADD CONSTRAINT "FK_859bd091120d09125d3bf558637" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_carts"
            ADD CONSTRAINT "FK_834495e974db79418453acb1983" FOREIGN KEY ("business_id") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_users"
            ADD CONSTRAINT "FK_3a526287d816279f003f3cd7b47" FOREIGN KEY ("access_level_id") REFERENCES "tb_access_levels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "business-evaluation"
            ADD CONSTRAINT "FK_2d7c572c356f8ab5777bf5d707c" FOREIGN KEY ("valuerId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "business-evaluation"
            ADD CONSTRAINT "FK_7b50628d78d7916db92aba32627" FOREIGN KEY ("businessId") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business"
            ADD CONSTRAINT "FK_55353c7d53da3f168574f743704" FOREIGN KEY ("seller_id") REFERENCES "tb_sellers"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business"
            ADD CONSTRAINT "FK_596cfff13e89f482b9bcd8c648b" FOREIGN KEY ("address_id") REFERENCES "tb_address"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_images"
            ADD CONSTRAINT "FK_4063285183a3eba0ec5b739cb61" FOREIGN KEY ("productId") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_products"
            ADD CONSTRAINT "FK_9a422b773fcf342abfb634ddff5" FOREIGN KEY ("businessId") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "component_data"
            ADD CONSTRAINT "FK_9b1306b78162ad336eed238135e" FOREIGN KEY ("componentId") REFERENCES "component"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "component"
            ADD CONSTRAINT "FK_ff964914859c7bfe532807d326c" FOREIGN KEY ("pageId") REFERENCES "tb_page"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_page"
            ADD CONSTRAINT "FK_e250e4556220fc0e21ad034175b" FOREIGN KEY ("siteId") REFERENCES "tb_site"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_site"
            ADD CONSTRAINT "FK_e4d45bbf21c55a2fbcc59959898" FOREIGN KEY ("businessId") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_site"
            ADD CONSTRAINT "FK_7e1f7ceb359b9918f5e19d66476" FOREIGN KEY ("index_page_id") REFERENCES "tb_page"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_payments"
            ADD CONSTRAINT "FK_82ea7a61b1753f921f9fd1247c9" FOREIGN KEY ("order_id") REFERENCES "tb_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business_categories"
            ADD CONSTRAINT "FK_52ece36e2a80461cac88312c4db" FOREIGN KEY ("business_id") REFERENCES "tb_business"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business_categories"
            ADD CONSTRAINT "FK_a52ff1c1984b8665fdf15a3717a" FOREIGN KEY ("category_id") REFERENCES "tb_category"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "component_data_products"
            ADD CONSTRAINT "FK_554a8b7b5f197b27254934e9516" FOREIGN KEY ("component_data_id") REFERENCES "component_data"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
    await queryRunner.query(`
            ALTER TABLE "component_data_products"
            ADD CONSTRAINT "FK_dedf2735d2168c2dc7c8a117f2b" FOREIGN KEY ("product_id") REFERENCES "tb_products"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "component_data_products" DROP CONSTRAINT "FK_dedf2735d2168c2dc7c8a117f2b"
        `);
    await queryRunner.query(`
            ALTER TABLE "component_data_products" DROP CONSTRAINT "FK_554a8b7b5f197b27254934e9516"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business_categories" DROP CONSTRAINT "FK_a52ff1c1984b8665fdf15a3717a"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business_categories" DROP CONSTRAINT "FK_52ece36e2a80461cac88312c4db"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_payments" DROP CONSTRAINT "FK_82ea7a61b1753f921f9fd1247c9"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_site" DROP CONSTRAINT "FK_7e1f7ceb359b9918f5e19d66476"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_site" DROP CONSTRAINT "FK_e4d45bbf21c55a2fbcc59959898"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_page" DROP CONSTRAINT "FK_e250e4556220fc0e21ad034175b"
        `);
    await queryRunner.query(`
            ALTER TABLE "component" DROP CONSTRAINT "FK_ff964914859c7bfe532807d326c"
        `);
    await queryRunner.query(`
            ALTER TABLE "component_data" DROP CONSTRAINT "FK_9b1306b78162ad336eed238135e"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_products" DROP CONSTRAINT "FK_9a422b773fcf342abfb634ddff5"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_images" DROP CONSTRAINT "FK_4063285183a3eba0ec5b739cb61"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business" DROP CONSTRAINT "FK_596cfff13e89f482b9bcd8c648b"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_business" DROP CONSTRAINT "FK_55353c7d53da3f168574f743704"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-evaluation" DROP CONSTRAINT "FK_7b50628d78d7916db92aba32627"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-evaluation" DROP CONSTRAINT "FK_2d7c572c356f8ab5777bf5d707c"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_users" DROP CONSTRAINT "FK_3a526287d816279f003f3cd7b47"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_carts" DROP CONSTRAINT "FK_834495e974db79418453acb1983"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_carts" DROP CONSTRAINT "FK_859bd091120d09125d3bf558637"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_cart_items" DROP CONSTRAINT "FK_55f324fc0dcd570ff169929c0a6"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_cart_items" DROP CONSTRAINT "FK_80aa0674595c2d949756f5f6204"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports" DROP CONSTRAINT "FK_d74cf4ee304e01850de2e6d5f3c"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reports" DROP CONSTRAINT "FK_2d11ca3ab03f3119e416aadb9d5"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_reviews" DROP CONSTRAINT "FK_4965a5a975be202a8f70731d860"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_reviews" DROP CONSTRAINT "FK_150f2f09fe25e2e3e9e81f1b440"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_address" DROP CONSTRAINT "FK_b6b7db00323562c4ab18083a31f"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP CONSTRAINT "FK_e911912516e2f2a5d985061c2cb"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP CONSTRAINT "FK_c2d3c65b7f602f4fd1977bf840e"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_orders" DROP CONSTRAINT "FK_abd17d349cdc6c7083e6dfe1f42"
        `);
    await queryRunner.query(`
            ALTER TABLE "order_items" DROP CONSTRAINT "FK_145532db85752b29c57d2b7b1f1"
        `);
    await queryRunner.query(`
            ALTER TABLE "order_items" DROP CONSTRAINT "FK_9263386c35b6b242540f9493b00"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reviews" DROP CONSTRAINT "FK_c60945aa70367982052b0a9c561"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_product_reviews" DROP CONSTRAINT "FK_9f0d9db2296a0757aab6dc1a724"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_sellers" DROP CONSTRAINT "FK_fe3d66298963a0cc09bc79f272d"
        `);
    await queryRunner.query(`
            ALTER TABLE "tb_sellers" DROP CONSTRAINT "FK_a4ae765395ba9f3d09fce9c111b"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report" DROP CONSTRAINT "FK_1044c66a9d01715c752040f8772"
        `);
    await queryRunner.query(`
            ALTER TABLE "business-report" DROP CONSTRAINT "FK_7eb1dbc07d2316684a0a3e0836c"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_dedf2735d2168c2dc7c8a117f2"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_554a8b7b5f197b27254934e951"
        `);
    await queryRunner.query(`
            DROP TABLE "component_data_products"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_a52ff1c1984b8665fdf15a3717"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_52ece36e2a80461cac88312c4d"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_business_categories"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_email_verifications"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_paggie_reviews"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_9e946b4334bf7b194cf94d7028"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_fe473b3418ce3858f90832ba77"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_82ea7a61b1753f921f9fd1247c"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_payments"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_site"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_e250e4556220fc0e21ad034175"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_page"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_ff964914859c7bfe532807d326"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_d253fc7b4db155e85e82c69da5"
        `);
    await queryRunner.query(`
            DROP TABLE "component"
        `);
    await queryRunner.query(`
            DROP TABLE "component_data"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_9a422b773fcf342abfb634ddff"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_products"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_4063285183a3eba0ec5b739cb6"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_product_images"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_d7fe8d7aee42f1af894d4c86d1"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_55353c7d53da3f168574f74370"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_business"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_category"
        `);
    await queryRunner.query(`
            DROP TABLE "business-evaluation"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_35ba5f08ee41839790f40d28ac"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_users"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_access_levels"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_carts"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_80aa0674595c2d949756f5f620"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_cart_items"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_d74cf4ee304e01850de2e6d5f3"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_2d11ca3ab03f3119e416aadb9d"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_product_reports"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_4965a5a975be202a8f70731d86"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_150f2f09fe25e2e3e9e81f1b44"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_reviews"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_b6b7db00323562c4ab18083a31"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_address"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_e911912516e2f2a5d985061c2c"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_abd17d349cdc6c7083e6dfe1f4"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_orders"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."tb_orders_paymentmethod_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."tb_orders_status_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_145532db85752b29c57d2b7b1f"
        `);
    await queryRunner.query(`
            DROP TABLE "order_items"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_9f0d9db2296a0757aab6dc1a72"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_product_reviews"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_sellers"
        `);
    await queryRunner.query(`
            DROP TABLE "tb_plans"
        `);
    await queryRunner.query(`
            DROP TABLE "business-report"
        `);
  }
}
