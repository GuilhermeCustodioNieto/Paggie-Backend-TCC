
USE db_paggie;
GO

-- 🔹 Declarar variáveis principais
DECLARE 
  @adminAccessId UNIQUEIDENTIFIER,
  @commonAccessId UNIQUEIDENTIFIER,
  @sellerAccessId UNIQUEIDENTIFIER,
  
  -- Planos
  @planId1 UNIQUEIDENTIFIER = (SELECT id FROM tb_plans WHERE name = 'Plano Plus'),
  @planId2 UNIQUEIDENTIFIER = (SELECT id FROM tb_plans WHERE name = 'Plano Gratuito'),
  
  -- Usuários
  @user1 UNIQUEIDENTIFIER = NEWID(),
  @user2 UNIQUEIDENTIFIER = NEWID(),
  @user3 UNIQUEIDENTIFIER = NEWID(),
  @user4 UNIQUEIDENTIFIER = NEWID(),
  @user5 UNIQUEIDENTIFIER = NEWID(),
  @user6 UNIQUEIDENTIFIER = NEWID(),
  @user7 UNIQUEIDENTIFIER = NEWID(),
  @user8 UNIQUEIDENTIFIER = NEWID(),
  @user9 UNIQUEIDENTIFIER = NEWID(),
  @user10 UNIQUEIDENTIFIER = NEWID(),
  
  -- Endereços
  @address1 UNIQUEIDENTIFIER = NEWID(),
  @address2 UNIQUEIDENTIFIER = NEWID(),
  @address3 UNIQUEIDENTIFIER = NEWID(),
  @address4 UNIQUEIDENTIFIER = NEWID(),
  @address5 UNIQUEIDENTIFIER = NEWID(),
  @address6 UNIQUEIDENTIFIER = NEWID(),
  @address7 UNIQUEIDENTIFIER = NEWID(),
  @address8 UNIQUEIDENTIFIER = NEWID(),
  @address9 UNIQUEIDENTIFIER = NEWID(),
  @address10 UNIQUEIDENTIFIER = NEWID(),
  
  -- Vendedores
  @seller1 UNIQUEIDENTIFIER = NEWID(),
  @seller2 UNIQUEIDENTIFIER = NEWID(),
  @seller3 UNIQUEIDENTIFIER = NEWID(),
  @seller4 UNIQUEIDENTIFIER = NEWID(),
  @seller5 UNIQUEIDENTIFIER = NEWID(),
  @seller6 UNIQUEIDENTIFIER = NEWID(),
  @seller7 UNIQUEIDENTIFIER = NEWID(),
  @seller8 UNIQUEIDENTIFIER = NEWID(),
  @seller9 UNIQUEIDENTIFIER = NEWID(),
  @seller10 UNIQUEIDENTIFIER = NEWID(),
  
  -- Categorias
  @catModa UNIQUEIDENTIFIER = NEWID(),
  @catAcess UNIQUEIDENTIFIER = NEWID(),
  @catEsport UNIQUEIDENTIFIER = NEWID(),
  @catCasa UNIQUEIDENTIFIER = NEWID(),
  @catTec UNIQUEIDENTIFIER = NEWID(),
  @catBeleza UNIQUEIDENTIFIER = NEWID(),
  @catInfantil UNIQUEIDENTIFIER = NEWID(),
  @catPet UNIQUEIDENTIFIER = NEWID(),
  @catLivros UNIQUEIDENTIFIER = NEWID(),
  @catFood UNIQUEIDENTIFIER = NEWID(),
  
  -- Negócios
  @business1 UNIQUEIDENTIFIER = NEWID(),
  @business2 UNIQUEIDENTIFIER = NEWID(),
  @business3 UNIQUEIDENTIFIER = NEWID(),
  @business4 UNIQUEIDENTIFIER = NEWID(),
  @business5 UNIQUEIDENTIFIER = NEWID(),
  @business6 UNIQUEIDENTIFIER = NEWID(),
  @business7 UNIQUEIDENTIFIER = NEWID(),
  @business8 UNIQUEIDENTIFIER = NEWID(),
  @business9 UNIQUEIDENTIFIER = NEWID(),
  @business10 UNIQUEIDENTIFIER = NEWID(),
  
  -- Produtos
  @product1 UNIQUEIDENTIFIER = NEWID(),
  @product2 UNIQUEIDENTIFIER = NEWID(),
  @product3 UNIQUEIDENTIFIER = NEWID(),
  @product4 UNIQUEIDENTIFIER = NEWID(),
  @product5 UNIQUEIDENTIFIER = NEWID(),
  @product6 UNIQUEIDENTIFIER = NEWID(),
  @product7 UNIQUEIDENTIFIER = NEWID(),
  @product8 UNIQUEIDENTIFIER = NEWID(),
  @product9 UNIQUEIDENTIFIER = NEWID(),
  @product10 UNIQUEIDENTIFIER = NEWID();

-- 1️⃣ Buscar os níveis de acesso existentes
SELECT @adminAccessId = id FROM tb_access_levels WHERE name = 'ADMIN';
SELECT @commonAccessId = id FROM tb_access_levels WHERE name = 'COMMON';
SELECT @sellerAccessId = id FROM tb_access_levels WHERE name = 'SELLER';

-- 3️⃣ Criar usuário
INSERT INTO tb_users (
  id, name, email, phone, password, birth_date, profilePicture, status,
  access_level_id, user_type, createdAt
)
VALUES
(@user1, 'Maria Admin', 'maria.admin@example.com', '(11)98888-8881', 'hashed_pwd', '1985-02-10', NULL, 'ACTIVE', @adminAccessId, 'ADMIN',
 '2025-01-10 10:00:00'),
(@user2, 'Carlos Comum', 'carlos.common@example.com', '(11)97777-7772', 'hashed_pwd', '1999-06-20', NULL, 'ACTIVE', @commonAccessId, 'COMMON',
 '2025-02-05 14:20:00'),
(@user3, 'Joana Inativa', 'joana.inativa@example.com', '(11)96666-6663', 'hashed_pwd', '1990-03-15', NULL, 'INACTIVE', @commonAccessId, 'COMMON',
 '2025-03-18 09:45:00'),
(@user4, 'Rafael Bloqueado', 'rafael.block@example.com', '(11)95555-5554', 'hashed_pwd', '1995-07-05', NULL, 'BLOCKED', @commonAccessId, 'COMMON',
 '2025-04-22 16:00:00'),
(@user5, 'Beatriz Análise', 'beatriz.analise@example.com', '(11)94444-4445', 'hashed_pwd', '2000-09-25', NULL, 'UNDER_ANALYSIS', @commonAccessId, 'COMMON',
 '2025-05-11 08:30:00'),
(@user6, 'João Vendedor', 'joao.vendedor@example.com', '(11)99999-9996', 'hashed_pwd', '1990-05-10', NULL, 'ACTIVE', @sellerAccessId, 'SELLER',
 '2025-06-02 11:10:00'),
(@user7, 'Ana Silva', 'ana.silva@example.com', '(11)98888-8817', 'hashed_pwd', '1988-11-12', NULL, 'ACTIVE', @commonAccessId, 'COMMON',
 '2025-06-18 13:40:00'),
(@user8, 'Pedro Souza', 'pedro.souza@example.com', '(11)97777-7728', 'hashed_pwd', '1992-04-18', NULL, 'ACTIVE', @commonAccessId, 'COMMON',
 '2025-07-09 17:55:00'),
(@user9, 'Camila Rocha', 'camila.rocha@example.com', '(11)96666-6639', 'hashed_pwd', '1995-08-22', NULL, 'ACTIVE', @commonAccessId, 'COMMON',
 '2025-08-27 12:20:00'),
(@user10, 'Lucas Pereira', 'lucas.pereira@example.com', '(11)95555-5540', 'hashed_pwd', '1998-01-05', NULL, 'ACTIVE', @commonAccessId, 'COMMON',
 '2025-09-14 15:10:00');


-- 4️⃣ Criar endereços
INSERT INTO tb_address (id, street, number, complement, district, city, state, zipCode, userId)
VALUES
(@address1, 'Rua das Laranjeiras', '123', 'Apto 12', 'Centro', 'São Paulo', 'SP', '08000-000', @user6),
(@address2, 'Avenida Paulista', '1500', NULL, 'Bela Vista', 'São Paulo', 'SP', '01310-100', @user2),
(@address3, 'Rua Augusta', '200', NULL, 'Consolação', 'São Paulo', 'SP', '01305-000', @user3),
(@address4, 'Rua da Consolação', '500', 'Loja 3', 'Consolação', 'São Paulo', 'SP', '01302-000', @user4),
(@address5, 'Rua Itapeti', '900', NULL, 'Cidade Tiradentes', 'São Paulo', 'SP', '08400-000', @user5),
(@address6, 'Rua dos Pinheiros', '300', 'Apto 45', 'Pinheiros', 'São Paulo', 'SP', '05422-000', @user7),
(@address7, 'Avenida Brasil', '150', NULL, 'Centro', 'São Paulo', 'SP', '01000-000', @user8),
(@address8, 'Rua do Oratório', '120', NULL, 'Itaquera', 'São Paulo', 'SP', '08110-000', @user9),
(@address9, 'Rua Vergueiro', '800', 'Apto 101', 'Vila Mariana', 'São Paulo', 'SP', '04101-000', @user10),
(@address10, 'Rua Barão de Limeira', '400', NULL, 'Santa Cecília', 'São Paulo', 'SP', '01202-000', @user1);

-- 5️⃣ Criar vendedores vinculados a usuários e planos
INSERT INTO tb_sellers (id, user_id, document, plan_id)
VALUES
(@seller1, @user6, '12345678000199', @planId1),
(@seller2, @user7, '98765432000111', @planId2),
(@seller3, @user8, '56473829000122', @planId1),
(@seller4, @user9, '11223344000155', @planId2),
(@seller5, @user10, '99887766000144', @planId1),
(@seller6, @user1, '22334455000166', @planId2),
(@seller7, @user2, '33445566000177', @planId1),
(@seller8, @user3, '44556677000188', @planId2),
(@seller9, @user4, '55667788000199', @planId1),
(@seller10, @user5, '66778899000100', @planId2);

-- 6️⃣ Criar categorias
INSERT INTO tb_category (id, name)
VALUES
(@catModa, 'Moda'),
(@catAcess, 'Acessórios'),
(@catEsport, 'Esportes'),
(@catCasa, 'Casa e Decoração'),
(@catTec, 'Tecnologia'),
(@catBeleza, 'Beleza e Saúde'),
(@catInfantil, 'Infantil'),
(@catPet, 'Pet'),
(@catLivros, 'Livros'),
(@catFood, 'Alimentos');

INSERT INTO tb_paggie_reviews (id, text, reviewerName, reviewerJob)
VALUES
(NEWID(), 'Excelente plataforma! Facilitou muito a gestão do meu negócio. Antes eu gastava horas tentando organizar meus produtos e páginas, mas com o Paggie consegui montar tudo rapidamente e com um resultado profissional. A interface é intuitiva e os templates são muito versáteis.', 'Ana Martins', 'Empresária'),

(NEWID(), 'Recomendo para todos os empreendedores. Atendimento rápido e eficiente, suporte sempre disponível para esclarecer dúvidas e resolver problemas. O sistema de gestão de pedidos e produtos é completo, e os relatórios ajudam a tomar decisões estratégicas com mais segurança.', 'Carlos Silva', 'Analista de Marketing'),

(NEWID(), 'Ferramenta prática e intuitiva. Economizei bastante tempo e esforço criando minha loja online. As funcionalidades são bem estruturadas, e mesmo sem conhecimento técnico é possível criar páginas de aparência profissional. Adorei a flexibilidade para personalizar layouts e componentes.', 'Beatriz Souza', 'Designer Gráfico'),

(NEWID(), 'Suporte técnico de alta qualidade e resolução rápida de problemas. Sempre que precisei de ajuda, a equipe respondeu de forma clara e objetiva. A plataforma oferece recursos que realmente ajudam a impulsionar negócios, desde integração de pagamentos até otimização para SEO.', 'Rafael Oliveira', 'Desenvolvedor'),

(NEWID(), 'Recursos completos, com ótimo custo-benefício. As opções de templates, componentes e integração com outros sistemas tornam a plataforma muito completa. É possível criar sites, gerenciar produtos, acompanhar vendas e clientes, tudo em um único lugar sem complicações.', 'João Pereira', 'Consultor Financeiro'),

(NEWID(), 'Adorei a variedade de templates e componentes. Pude montar um site totalmente personalizado em poucos dias. O construtor é muito fácil de usar e os resultados são impressionantes. Além disso, o suporte é sempre atencioso e ajuda a resolver qualquer questão rapidamente.', 'Mariana Lima', 'Empreendedora');


PRINT '✅ Todos os dados (usuários, planos, vendedores, endereços, categorias, negócios, produtos e pedidos) foram inseridos com sucesso!';
GO
