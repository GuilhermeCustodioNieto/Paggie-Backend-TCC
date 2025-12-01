-- Active: 1757290680494@@127.0.0.1@1433@master
DROP DATABASE IF EXISTS db_paggie

CREATE DATABASE db_paggie

USE db_paggie

CREATE TABLE tb_access_levels (
    id INT PRIMARY KEY,
    name VARCHAR(20) UNIQUE NOT NULL
);

INSERT INTO tb_access_levels (id, name) VALUES
(1, 'COMMON'),
(2, 'ADMIN'),
(3, 'SELLER');

CREATE TABLE tb_users (
    id INT PRIMARY KEY,
    name VARCHAR(255),
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    password VARCHAR(255),
    birth_date DATE,
    profile_picture VARBINARY(MAX), 
    access_level VARCHAR(20) CHECK (access_level IN ('COMMON','ADMIN')) DEFAULT 'COMMON',
    status VARCHAR(20) CHECK (status IN ('ACTIVE','INACTIVE')) DEFAULT 'ACTIVE'
);


select * from tb_users

-- Carrinhos de compra por usuário (1:1)
CREATE TABLE tb_carts (
    id INT PRIMARY KEY,
    coupon INT NULL,
    freight DECIMAL(10,2) NOT NULL DEFAULT 0,
    user_id INT UNIQUE NOT NULL,
    FOREIGN KEY (user_id) REFERENCES tb_users(id)
);

CREATE TABLE tb_plans (
    id INT PRIMARY KEY,
    name VARCHAR(100),
    price DECIMAL(10,2)
);

CREATE TABLE tb_sellers (
    id INT PRIMARY KEY,
    user_id INT,
    cpf VARCHAR(11),
    plan_id INT,
    FOREIGN KEY (user_id) REFERENCES tb_users(id),
    FOREIGN KEY (plan_id) REFERENCES tb_plans(id)
);

CREATE TABLE tb_businesses (
    id INT PRIMARY KEY,
    name VARCHAR(255),
    cnpj VARCHAR(20),
    description TEXT,
    logo VARBINARY(MAX), 
    min_target_age INT,
    max_target_age INT,
    target_gender VARCHAR(20),
    seller_id INT,
    status VARCHAR(20) CHECK (status IN ('ACTIVE','INACTIVE','SUSPENDED')) DEFAULT 'ACTIVE',
    FOREIGN KEY (seller_id) REFERENCES tb_sellers(id)
);

CREATE TABLE tb_user_addresses (
    id INT PRIMARY KEY,
    cep VARCHAR(20),
    street VARCHAR(255),
    number INT,
    complement VARCHAR(100),
    district VARCHAR(100),
    city VARCHAR(100),
    state VARCHAR(50),
    user_id INT,
    FOREIGN KEY (user_id) REFERENCES tb_users(id)
);

CREATE TABLE tb_business_addresses (
    id INT PRIMARY KEY,
    cep VARCHAR(20),
    street VARCHAR(255),
    number INT,
    complement VARCHAR(100),
    district VARCHAR(100),
    city VARCHAR(100),
    state VARCHAR(50),
    business_id INT,
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

CREATE TABLE tb_categories (
    id INT PRIMARY KEY,
    name VARCHAR(100)
);

CREATE TABLE tb_business_categories (
    id INT PRIMARY KEY,
    category_id INT,
    business_id INT,
    FOREIGN KEY (category_id) REFERENCES tb_categories(id),
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

CREATE TABLE tb_business_reports (
    id INT PRIMARY KEY,
    reporter_user_id INT,
    business_id INT,
    reason TEXT,
    report_date DATE, 
    FOREIGN KEY (reporter_user_id) REFERENCES tb_users(id),
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

CREATE TABLE tb_business_reviews (
    id INT PRIMARY KEY,
    reviewer_user_id INT,
    business_id INT,
    description TEXT,
    rating DECIMAL(3,2) CHECK (rating > 0 AND rating <= 5),
    review_date DATE,
    FOREIGN KEY (reviewer_user_id) REFERENCES tb_users(id),
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

CREATE TABLE tb_sites (
    id INT PRIMARY KEY,
    url VARCHAR(255),
    home_page TEXT,
    favicon VARBINARY(MAX), 
    type VARCHAR(50),
    business_id INT,
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

CREATE TABLE tb_pages (
    id INT PRIMARY KEY,
    name VARCHAR(20),
    status VARCHAR(20) CHECK (status IN ('ACTIVE','INACTIVE')),
    site_id INT,
    FOREIGN KEY (site_id) REFERENCES tb_sites(id)
);

CREATE TABLE tb_components (
    id INT PRIMARY KEY,
    parent_id INT,
    page_id INT,
    name VARCHAR(100),
    class_name VARCHAR(100),
    style TEXT,
    value TEXT,
    src TEXT,
    href TEXT,
    on_click TEXT,
    on_mouse_over TEXT,
    on_mouse_leave TEXT,
    FOREIGN KEY (parent_id) REFERENCES tb_components(id),
    FOREIGN KEY (page_id) REFERENCES tb_pages(id)
);

CREATE TABLE tb_products (
    id INT PRIMARY KEY,
    name VARCHAR(20),
    price DECIMAL(10,2),
    description TEXT,
    quantity INT,
    category VARCHAR(100),
    height DECIMAL(10,2),
    weight DECIMAL(10,2),
    width DECIMAL(10,2),
    component_id INT,
    FOREIGN KEY (component_id) REFERENCES tb_components(id)
);

-- Itens do carrinho (1 carrinho possui N itens; cada item referencia 1 produto do catálogo)
CREATE TABLE tb_cart_items (
    id INT PRIMARY KEY,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    UNIQUE(cart_id, product_id),
    FOREIGN KEY (cart_id) REFERENCES tb_carts(id),
    FOREIGN KEY (product_id) REFERENCES tb_products(id)
);

CREATE TABLE tb_product_images (
    id INT PRIMARY KEY,
    product_id INT,
    image VARBINARY(MAX),
    alt VARCHAR(255),         
    file_name VARCHAR(255),   
    file_type VARCHAR(50),    
    is_main BIT DEFAULT 0,    
    FOREIGN KEY (product_id) REFERENCES tb_products(id)
);


CREATE TABLE tb_product_reviews (
    id INT PRIMARY KEY,
    product_id INT,
    description TEXT,
    rating INT,
    review_date DATE,
    reviewer_user_id INT,
    FOREIGN KEY (product_id) REFERENCES tb_products(id),
    FOREIGN KEY (reviewer_user_id) REFERENCES tb_users(id)
);

CREATE TABLE tb_product_reports (
    id INT PRIMARY KEY,
    product_id INT,
    reporter_user_id INT,
    reason TEXT,
    report_date DATE,
    FOREIGN KEY (product_id) REFERENCES tb_products(id),
    FOREIGN KEY (reporter_user_id) REFERENCES tb_users(id)
);

CREATE TABLE tb_media (
    id INT PRIMARY KEY,
    media VARBINARY(MAX), 
    alt VARCHAR(100),
    file_name VARCHAR(255),
    file_type VARCHAR(50),
    component_id INT,
    FOREIGN KEY (component_id) REFERENCES tb_components(id)
);

-- Itens do carrinho (um carrinho tem vários itens; item referencia produto)
CREATE TABLE tb_cart_items (
    id INT PRIMARY KEY,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (cart_id) REFERENCES tb_carts(id),
    FOREIGN KEY (product_id) REFERENCES tb_products(id)
);

CREATE TABLE tb_orders (
    id INT PRIMARY KEY,
    status VARCHAR(20) CHECK (status IN ('PENDING','PAID','SHIPPED','DELIVERED','CANCELLED', 'REIMBURSEMENT')),
    total_value DECIMAL(10,2),
    order_date DATE,
    delivery_address VARCHAR(255),
    shipping_cost DECIMAL(10,2),
    delivery_method VARCHAR(50),
    user_id INT,
    FOREIGN KEY (user_id) REFERENCES tb_users(id)
);

CREATE TABLE tb_order_items (
    id INT PRIMARY KEY,
    order_id INT,
    product_id INT,
    quantity INT,
    unit_price DECIMAL(10,2),
    FOREIGN KEY (order_id) REFERENCES tb_orders(id),
    FOREIGN KEY (product_id) REFERENCES tb_products(id)
);

CREATE TABLE tb_messages (
    id INT PRIMARY KEY,
    text TEXT,
    message_date DATE,
    status VARCHAR(20) CHECK (status IN ('SENT','DELIVERED','READ')),
    user_id INT,
    business_id INT,
    FOREIGN KEY (user_id) REFERENCES tb_users(id),
    FOREIGN KEY (business_id) REFERENCES tb_businesses(id)
);

SELECT * FROM tb_users;
SELECT * FROM tb_sellers;
SELECT * FROM tb_businesses;
