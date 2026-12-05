# Schema do banco (gerado)

> Gerado por `npm run db:docs` a partir das migrations aplicadas. Não edite à mão.

Migrations: `InitialSchema1796503098162`

```mermaid
erDiagram
  tb_business ||--o{ business_evaluation : "businessId"
  tb_users ||--o{ business_evaluation : "valuerId"
  tb_users ||--o{ business_report : "authorId"
  tb_business ||--o{ business_report : "businessId"
  tb_page ||--o{ component : "pageId"
  component ||--o{ component_data : "componentId"
  component_data ||--o{ component_data_products : "component_data_id"
  tb_products ||--o{ component_data_products : "product_id"
  tb_orders ||--o{ order_items : "order_id"
  tb_products ||--o{ order_items : "product_id"
  tb_users ||--o{ tb_address : "userId"
  tb_address ||--o{ tb_business : "address_id"
  tb_sellers ||--o{ tb_business : "seller_id"
  tb_business ||--o{ tb_business_categories : "business_id"
  tb_category ||--o{ tb_business_categories : "category_id"
  tb_carts ||--o{ tb_cart_items : "cart_id"
  tb_products ||--o{ tb_cart_items : "product_id"
  tb_business ||--o{ tb_carts : "business_id"
  tb_users ||--o{ tb_carts : "userId"
  tb_address ||--o{ tb_orders : "addressId"
  tb_business ||--o{ tb_orders : "business_id"
  tb_users ||--o{ tb_orders : "user_id"
  tb_site ||--o{ tb_page : "siteId"
  tb_orders ||--o{ tb_payments : "order_id"
  tb_products ||--o{ tb_product_images : "productId"
  tb_products ||--o{ tb_product_reports : "productId"
  tb_users ||--o{ tb_product_reports : "userId"
  order_items ||--o{ tb_product_reviews : "orderItemId"
  tb_products ||--o{ tb_product_reviews : "productId"
  tb_business ||--o{ tb_products : "businessId"
  tb_products ||--o{ tb_reviews : "productId"
  tb_users ||--o{ tb_reviews : "userId"
  tb_plans ||--o{ tb_sellers : "plan_id"
  tb_users ||--o{ tb_sellers : "user_id"
  tb_business ||--o{ tb_site : "businessId"
  tb_page ||--o{ tb_site : "index_page_id"
  tb_access_levels ||--o{ tb_users : "access_level_id"
```

## `business-evaluation`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `description` | character varying | não |  |  |
| `note` | integer | não |  |  |
| `date` | timestamp without time zone | não |  |  |
| `valuerId` | uuid | sim |  | tb_users (on delete cascade) |
| `businessId` | uuid | sim |  | tb_business (on delete cascade) |

## `business-report`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `description` | character varying | não |  |  |
| `date` | timestamp without time zone | não |  |  |
| `authorId` | uuid | sim |  | tb_users (on delete cascade) |
| `businessId` | uuid | sim |  | tb_business (on delete cascade) |

## `component`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não |  |  |
| `parentId` | uuid | sim |  |  |
| `componentName` | character varying | não |  |  |
| `x` | integer | sim |  |  |
| `y` | integer | sim |  |  |
| `width` | character varying | não |  |  |
| `height` | character varying | não |  |  |
| `pageId` | uuid | não |  | tb_page (on delete cascade) |
| `props` | text | não |  |  |

## `component_data`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não |  |  |
| `type` | character varying | não |  |  |
| `image` | bytea | sim |  |  |
| `componentId` | uuid | sim |  | component (on delete cascade) |

## `component_data_products`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `component_data_id` | uuid | não |  | component_data (on delete cascade) |
| `product_id` | uuid | não |  | tb_products (on delete cascade) |

## `order_items`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `quantidade` | integer | não |  |  |
| `precoUnitario` | numeric | não |  |  |
| `product_id` | uuid | não |  | tb_products (on delete no action) |
| `order_id` | uuid | não |  | tb_orders (on delete cascade) |

## `tb_access_levels`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `name` | character varying | não |  |  |

## `tb_address`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `street` | character varying | não |  |  |
| `number` | character varying | sim |  |  |
| `complement` | character varying | sim |  |  |
| `district` | character varying | sim |  |  |
| `city` | character varying | não |  |  |
| `state` | character varying | não |  |  |
| `zipCode` | character varying | não |  |  |
| `userId` | uuid | sim |  | tb_users (on delete cascade) |

## `tb_business`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `name` | character varying | não |  |  |
| `document` | character varying | sim |  |  |
| `description` | character varying | sim |  |  |
| `createdAt` | timestamp without time zone | sim |  |  |
| `logo` | bytea | sim |  |  |
| `banner` | bytea | sim |  |  |
| `deliveryMethods` | text | não |  |  |
| `minimumTargetAge` | integer | não |  |  |
| `maximumTargetAge` | integer | não |  |  |
| `targetGender` | text | não |  |  |
| `status` | character varying | não | 'UNDER_ANALYSIS'::character varying |  |
| `seller_id` | uuid | não |  | tb_sellers (on delete cascade) |
| `address_id` | uuid | sim |  | tb_address (on delete set null) |

## `tb_business_categories`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `business_id` | uuid | não |  | tb_business (on delete cascade) |
| `category_id` | uuid | não |  | tb_category (on delete cascade) |

## `tb_cart_items`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `quantity` | integer | não |  |  |
| `unit_price` | numeric | não |  |  |
| `created_at` | timestamp without time zone | não | now() |  |
| `updated_at` | timestamp without time zone | não | now() |  |
| `cart_id` | uuid | não |  | tb_carts (on delete cascade) |
| `product_id` | uuid | não |  | tb_products (on delete cascade) |

## `tb_carts`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `coupon` | integer | sim |  |  |
| `freight` | integer | não | 0 |  |
| `userId` | uuid | sim |  | tb_users (on delete cascade) |
| `business_id` | uuid | sim |  | tb_business (on delete cascade) |

## `tb_category`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `name` | character varying | não |  |  |

## `tb_email_verifications`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `email` | character varying | não |  |  |
| `code_hash` | character varying | não |  |  |
| `expires_at` | timestamp with time zone | não |  |  |
| `attempts` | integer | não | 0 |  |
| `verified_at` | timestamp with time zone | sim |  |  |
| `created_at` | timestamp with time zone | não | now() |  |

## `tb_orders`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `total_amount` | numeric | não |  |  |
| `status` | USER-DEFINED | não | 'PENDING'::tb_orders_status_enum |  |
| `paymentMethod` | USER-DEFINED | não |  |  |
| `created_at` | timestamp without time zone | não | now() |  |
| `updated_at` | timestamp without time zone | não | now() |  |
| `user_id` | uuid | não |  | tb_users (on delete cascade) |
| `addressId` | uuid | sim |  | tb_address (on delete set null) |
| `business_id` | uuid | não |  | tb_business (on delete cascade) |

## `tb_page`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `title` | character varying | não |  |  |
| `status` | character varying | não | 'SKETCH'::character varying |  |
| `slug` | character varying | sim |  |  |
| `type` | character varying | não | 'CUSTOMER_VIEW'::character varying |  |
| `siteId` | uuid | sim |  | tb_site (on delete cascade) |

## `tb_paggie_reviews`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `text` | text | não |  |  |
| `reviewerName` | character varying | não |  |  |
| `reviewerJob` | character varying | não |  |  |

## `tb_payments`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `provider` | character varying | não | 'MERCADO_PAGO'::character varying |  |
| `preference_id` | character varying | não |  |  |
| `provider_payment_id` | character varying | sim |  |  |
| `status` | character varying | não | 'PENDING'::character varying |  |
| `provider_status` | character varying | sim |  |  |
| `amount` | numeric | não |  |  |
| `created_at` | timestamp without time zone | não | now() |  |
| `updated_at` | timestamp without time zone | não | now() |  |
| `order_id` | uuid | não |  | tb_orders (on delete cascade) |

## `tb_plans`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `name` | character varying | não |  |  |
| `price` | numeric | não |  |  |
| `durationInMonths` | integer | não |  |  |
| `templatesLimit` | integer | sim |  |  |
| `pagesLimit` | integer | sim |  |  |
| `componentsLimit` | integer | sim |  |  |
| `domainIncluded` | boolean | não | false |  |
| `description` | text | sim |  |  |

## `tb_product_images`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `imageData` | bytea | não |  |  |
| `productId` | uuid | sim |  | tb_products (on delete cascade) |

## `tb_product_reports`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `reason` | text | não |  |  |
| `createdAt` | timestamp without time zone | não | now() |  |
| `userId` | uuid | não |  | tb_users (on delete cascade) |
| `productId` | uuid | não |  | tb_products (on delete cascade) |

## `tb_product_reviews`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `description` | character varying | não |  |  |
| `rate` | integer | não |  |  |
| `data` | timestamp without time zone | não |  |  |
| `productId` | uuid | sim |  | tb_products (on delete cascade) |
| `orderItemId` | uuid | sim |  | order_items (on delete cascade) |

## `tb_products`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `preco` | numeric | não |  |  |
| `name` | character varying | sim |  |  |
| `descricao` | character varying | sim |  |  |
| `quantidade` | integer | não | 0 |  |
| `media_avaliacoes` | double precision | não | '0'::double precision |  |
| `tipoProduto` | text | sim |  |  |
| `altura` | double precision | sim |  |  |
| `peso` | double precision | sim |  |  |
| `largura` | double precision | sim |  |  |
| `businessId` | uuid | sim |  | tb_business (on delete cascade) |

## `tb_reviews`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `rating` | integer | não |  |  |
| `comment` | text | sim |  |  |
| `createdAt` | timestamp without time zone | não | now() |  |
| `userId` | uuid | não |  | tb_users (on delete cascade) |
| `productId` | uuid | não |  | tb_products (on delete cascade) |

## `tb_sellers`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `document` | character varying | não |  |  |
| `user_id` | uuid | sim |  | tb_users (on delete cascade) |
| `plan_id` | uuid | sim |  | tb_plans (on delete set null) |

## `tb_site`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `url` | character varying | não |  |  |
| `name` | character varying | não |  |  |
| `type` | character varying | não | 'RASCUNHO'::character varying |  |
| `businessId` | uuid | não |  | tb_business (on delete cascade) |
| `index_page_id` | uuid | sim |  | tb_page (on delete set null) |

## `tb_users`

| Coluna | Tipo | Nulo | Padrão | FK |
|---|---|---|---|---|
| `id` | uuid | não | uuid_generate_v4() |  |
| `name` | character varying | não |  |  |
| `email` | character varying | não |  |  |
| `phone` | character varying | sim |  |  |
| `password` | character varying | não |  |  |
| `birth_date` | date | sim |  |  |
| `profilePicture` | bytea | sim |  |  |
| `status` | character varying | não | 'ACTIVE'::character varying |  |
| `createdAt` | timestamp without time zone | sim |  |  |
| `user_type` | character varying | não |  |  |
| `access_level_id` | uuid | sim |  | tb_access_levels (on delete no action) |
