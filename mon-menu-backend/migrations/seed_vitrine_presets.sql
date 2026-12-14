-- ============================================================
-- SEED: 4 lojas demo de vitrine_digital (uma por preset)
-- Rodar no SQL Editor do Supabase
-- ATENÇÃO: Requer extensão pgcrypto (ativa por padrão no Supabase)
-- ============================================================

-- ══════════════════════════════════════════════════════════════
-- 1. MINIMAL — Base Studio (streetwear clean)
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE
  v_uid   uuid;
  v_loja  uuid;
  v_c1    uuid; v_c2 uuid; v_c3 uuid;
BEGIN
  -- Auth user
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    is_super_admin, role, aud
  ) VALUES (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'vitrine@minimal.com',
    crypt('12345678', gen_salt('bf', 10)),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    false, 'authenticated', 'authenticated'
  ) RETURNING id INTO v_uid;

  -- Loja
  INSERT INTO lojas (
    nome, slug, dominio, email_dono, whatsapp_dono,
    cor_primaria, cor_secundaria, store_layout_type, vitrine_preset,
    ativo, loja_aberta,
    cidade_atendimento, endereco_completo, horario_funcionamento,
    banner_url
  ) VALUES (
    'Base Studio',
    'vitrine-minimal',
    'vitrine-minimal',
    'vitrine@minimal.com',
    '5511999990001',
    '#18181b',
    '#71717a',
    'vitrine_digital',
    'minimal',
    true, true,
    'São Paulo, SP',
    'Rua Augusta, 1200 — Consolação, São Paulo',
    'Seg–Sáb 10h–20h',
    'https://images.pexels.com/photos/1884581/pexels-photo-1884581.jpeg?auto=compress&cs=tinysrgb&w=1200'
  ) RETURNING id INTO v_loja;

  -- Categorias
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Camisetas')   RETURNING id INTO v_c1;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Moletons')    RETURNING id INTO v_c2;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Calças')      RETURNING id INTO v_c3;

  -- Produtos
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, imagem_url, ativo, quantidade_estoque, cores_disponiveis, tamanhos_disponiveis) VALUES
  (v_loja, v_c1, 'Camiseta Básica Oversized', 'Algodão 100% ring-spun. Caimento oversized intencional.', 79.90, 28.00,
   'https://images.pexels.com/photos/5886041/pexels-photo-5886041.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 40, 'Preto, Branco, Cinza Chumbo, Verde Militar', 'P, M, G, GG'),

  (v_loja, v_c1, 'Camiseta Gráfica Print #01', 'Estampa serigrafada à mão. Tiragem limitada.', 99.90, 35.00,
   'https://images.pexels.com/photos/8532616/pexels-photo-8532616.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 25, 'Preto, Branco', 'P, M, G, GG'),

  (v_loja, v_c1, 'Camiseta Long Line', 'Corte alongado na parte traseira. Fit casual street.', 89.90, 30.00,
   'https://images.pexels.com/photos/7765651/pexels-photo-7765651.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 30, 'Preto, Off-White, Carvão', 'P, M, G, GG, XGG'),

  (v_loja, v_c2, 'Moletom Crew Neck', 'Fleece 320g. Interior felpudo. Logo bordado.', 189.90, 65.00,
   'https://images.pexels.com/photos/7691109/pexels-photo-7691109.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 20, 'Preto, Cinza Mescla, Bege', 'P, M, G, GG'),

  (v_loja, v_c2, 'Moletom Zip-Up Hoodie', 'Zíper YKK. Bolso canguru duplo. Algodão premium.', 229.90, 80.00,
   'https://images.pexels.com/photos/8532614/pexels-photo-8532614.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 15, 'Preto, Cinza Escuro', 'P, M, G, GG'),

  (v_loja, v_c3, 'Calça Cargo Relaxed', 'Seis bolsos. Tecido ripstop. Elástico na cintura.', 249.90, 90.00,
   'https://images.pexels.com/photos/1598507/pexels-photo-1598507.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 18, 'Preto, Caqui, Verde Militar', '36, 38, 40, 42, 44'),

  (v_loja, v_c3, 'Calça Jogger Slim', 'Elástico na barra. Punho ajustável. Conforto máximo.', 179.90, 60.00,
   'https://images.pexels.com/photos/2220317/pexels-photo-2220317.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 22, 'Preto, Cinza', '36, 38, 40, 42');

END $$;


-- ══════════════════════════════════════════════════════════════
-- 2. LUXURY — Maison V (alta moda, editorial)
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE
  v_uid   uuid;
  v_loja  uuid;
  v_c1    uuid; v_c2 uuid; v_c3 uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    is_super_admin, role, aud
  ) VALUES (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'vitrine@luxury.com',
    crypt('12345678', gen_salt('bf', 10)),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    false, 'authenticated', 'authenticated'
  ) RETURNING id INTO v_uid;

  INSERT INTO lojas (
    nome, slug, dominio, email_dono, whatsapp_dono,
    cor_primaria, cor_secundaria, store_layout_type, vitrine_preset,
    ativo, loja_aberta,
    cidade_atendimento, endereco_completo, horario_funcionamento,
    banner_url
  ) VALUES (
    'Maison V',
    'vitrine-luxury',
    'vitrine-luxury',
    'vitrine@luxury.com',
    '5511999990002',
    '#c9a96e',
    '#8B6914',
    'vitrine_digital',
    'luxury',
    true, true,
    'São Paulo, SP',
    'Av. Cidade Jardim, 400 — Jardim Europa, São Paulo',
    'Seg–Sex 10h–19h | Sáb 10h–16h',
    'https://images.pexels.com/photos/2220316/pexels-photo-2220316.jpeg?auto=compress&cs=tinysrgb&w=1200'
  ) RETURNING id INTO v_loja;

  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Blazers & Casacos') RETURNING id INTO v_c1;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Vestidos & Saias')  RETURNING id INTO v_c2;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Alfaiataria')       RETURNING id INTO v_c3;

  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, imagem_url, ativo, quantidade_estoque, cores_disponiveis, tamanhos_disponiveis) VALUES
  (v_loja, v_c1, 'Blazer Estruturado Milano', 'Lã 80% com forro acetinado. Caimento impecável.', 1290.00, 380.00,
   'https://images.pexels.com/photos/3622608/pexels-photo-3622608.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 8, 'Preto, Marfim, Nude', 'PP, P, M, G'),

  (v_loja, v_c1, 'Casaco Trench Premium', 'Gabardine italiana. Cinto regulável. Botões de chifre.', 1890.00, 560.00,
   'https://images.pexels.com/photos/1152077/pexels-photo-1152077.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 5, 'Caramelo, Preto, Bege', 'PP, P, M, G'),

  (v_loja, v_c1, 'Jaqueta Couro Legítimo', 'Couro bovino plena flor. Forro de seda. Artesanal.', 2490.00, 800.00,
   'https://images.pexels.com/photos/1124468/pexels-photo-1124468.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 4, 'Preto, Cognac', 'P, M, G'),

  (v_loja, v_c2, 'Vestido Midi Plissado', 'Tecido plissado fluid. Decote em V sutil. Versátil.', 890.00, 260.00,
   'https://images.pexels.com/photos/1536619/pexels-photo-1536619.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 10, 'Champagne, Preto, Verde Musgo', 'PP, P, M, G, GG'),

  (v_loja, v_c2, 'Saia Midi Lápis', 'Jersey premium. Fenda posterior discreta. Elegância absoluta.', 590.00, 175.00,
   'https://images.pexels.com/photos/2466756/pexels-photo-2466756.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 12, 'Preto, Nude, Vinho', '36, 38, 40, 42, 44'),

  (v_loja, v_c3, 'Calça Pantalona Alfaiatada', 'Tecido crepe de alta gramatura. Caimento perfeito.', 750.00, 220.00,
   'https://images.pexels.com/photos/1346187/pexels-photo-1346187.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 14, 'Preto, Caramelo, Off-White', '36, 38, 40, 42, 44'),

  (v_loja, v_c3, 'Camisa Social Oversized', 'Algodão egipcio. Botões de madrepérola. Cut oversized.', 490.00, 145.00,
   'https://images.pexels.com/photos/3775120/pexels-photo-3775120.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 16, 'Branco Óptico, Azul Claro, Champagne', 'PP, P, M, G, GG');

END $$;


-- ══════════════════════════════════════════════════════════════
-- 3. FEMININE — Flore (moda feminina, pastéis)
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE
  v_uid   uuid;
  v_loja  uuid;
  v_c1    uuid; v_c2 uuid; v_c3 uuid; v_c4 uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    is_super_admin, role, aud
  ) VALUES (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'vitrine@feminine.com',
    crypt('12345678', gen_salt('bf', 10)),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    false, 'authenticated', 'authenticated'
  ) RETURNING id INTO v_uid;

  INSERT INTO lojas (
    nome, slug, dominio, email_dono, whatsapp_dono,
    cor_primaria, cor_secundaria, store_layout_type, vitrine_preset,
    ativo, loja_aberta,
    cidade_atendimento, endereco_completo, horario_funcionamento,
    banner_url
  ) VALUES (
    'Flore',
    'vitrine-feminine',
    'vitrine-feminine',
    'vitrine@feminine.com',
    '5511999990003',
    '#d4609a',
    '#f5a7cc',
    'vitrine_digital',
    'feminine',
    true, true,
    'São Paulo, SP',
    'Rua Oscar Freire, 800 — Jardins, São Paulo',
    'Ter–Dom 10h–20h',
    'https://images.pexels.com/photos/1462637/pexels-photo-1462637.jpeg?auto=compress&cs=tinysrgb&w=1200'
  ) RETURNING id INTO v_loja;

  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Vestidos')     RETURNING id INTO v_c1;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Blusas & Tops') RETURNING id INTO v_c2;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Saias')        RETURNING id INTO v_c3;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Conjuntos')    RETURNING id INTO v_c4;

  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, imagem_url, ativo, quantidade_estoque, cores_disponiveis, tamanhos_disponiveis) VALUES
  (v_loja, v_c1, 'Vestido Floral Midi', 'Viscose estampada. Manga longa bufante. Romântico e versátil.', 219.90, 72.00,
   'https://images.pexels.com/photos/2220316/pexels-photo-2220316.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 18, 'Rosa Floral, Azul Floral, Amarelo Floral', 'PP, P, M, G, GG'),

  (v_loja, v_c1, 'Vestido Slip Acetinado', 'Cetim leve. Alças finas ajustáveis. Elegante e casual.', 189.90, 62.00,
   'https://images.pexels.com/photos/1536619/pexels-photo-1536619.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 14, 'Rosa Blush, Champagne, Lilás, Preto', 'PP, P, M, G'),

  (v_loja, v_c1, 'Vestido Babado Boho', 'Musselina com camadas sobrepostas. Decote off-shoulder.', 249.90, 82.00,
   'https://images.pexels.com/photos/2466756/pexels-photo-2466756.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 10, 'Terracota, Azul Petróleo, Branco', 'PP, P, M, G, GG'),

  (v_loja, v_c2, 'Blusa Cropped Tricô', 'Malha canelada. Alça larga. Peça-chave para looks verão.', 129.90, 42.00,
   'https://images.pexels.com/photos/1021693/pexels-photo-1021693.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 25, 'Rosa, Branco, Caramelo, Preto', 'PP, P, M, G'),

  (v_loja, v_c2, 'Top Franzido Elástico', 'Jersey suave. Franzido frontal. Fácil de combinar.', 89.90, 28.00,
   'https://images.pexels.com/photos/3622608/pexels-photo-3622608.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 30, 'Lilás, Rosa Chá, Azul Bebê, Menta', 'PP, P, M, G, GG'),

  (v_loja, v_c3, 'Saia Midi Plissada', 'Viscose fluida plissada. Cintura elástica. Máximo conforto.', 159.90, 52.00,
   'https://images.pexels.com/photos/2220317/pexels-photo-2220317.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 20, 'Rosa Velho, Bege, Verde Sálvia, Azul', '36, 38, 40, 42, 44'),

  (v_loja, v_c4, 'Conjunto Cropped + Saia', 'Top franzido + saia midi. Linho levinho. Looks perfeito.', 289.90, 95.00,
   'https://images.pexels.com/photos/1152077/pexels-photo-1152077.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 12, 'Branco Linho, Rosa Pêssego, Azul Claro', 'PP, P, M, G'),

  (v_loja, v_c4, 'Conjunto Calça + Blazer', 'Linho italiano. Alfaiataria feminina leve e sofisticada.', 459.90, 150.00,
   'https://images.pexels.com/photos/1462637/pexels-photo-1462637.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 8, 'Off-White, Cinza Claro, Rosa Nude', 'PP, P, M, G');

END $$;


-- ══════════════════════════════════════════════════════════════
-- 4. BOLD — DRIP (streetwear, hype, drops)
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE
  v_uid   uuid;
  v_loja  uuid;
  v_c1    uuid; v_c2 uuid; v_c3 uuid;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    is_super_admin, role, aud
  ) VALUES (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'vitrine@bold.com',
    crypt('12345678', gen_salt('bf', 10)),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    false, 'authenticated', 'authenticated'
  ) RETURNING id INTO v_uid;

  INSERT INTO lojas (
    nome, slug, dominio, email_dono, whatsapp_dono,
    cor_primaria, cor_secundaria, store_layout_type, vitrine_preset,
    ativo, loja_aberta,
    cidade_atendimento, endereco_completo, horario_funcionamento,
    banner_url
  ) VALUES (
    'DRIP',
    'vitrine-bold',
    'vitrine-bold',
    'vitrine@bold.com',
    '5511999990004',
    '#00ff87',
    '#ff3366',
    'vitrine_digital',
    'bold',
    true, true,
    'São Paulo, SP',
    'R. Haddock Lobo, 1307 — Pinheiros, São Paulo',
    'Ter–Dom 12h–21h',
    'https://images.pexels.com/photos/1884581/pexels-photo-1884581.jpeg?auto=compress&cs=tinysrgb&w=1200'
  ) RETURNING id INTO v_loja;

  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Hoodies & Moletons') RETURNING id INTO v_c1;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Camisetas Drop')     RETURNING id INTO v_c2;
  INSERT INTO categorias (loja_id, nome) VALUES (v_loja, 'Calças & Shorts')    RETURNING id INTO v_c3;

  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, preco_promocional, imagem_url, ativo, quantidade_estoque, cores_disponiveis, tamanhos_disponiveis) VALUES
  (v_loja, v_c1, 'DRIP Hoodie Vol.1', 'Drop exclusivo. Fleece 400g. Bordado reflectivo frontal.', 349.90, 120.00, NULL,
   'https://images.pexels.com/photos/7691109/pexels-photo-7691109.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 30, 'Preto, Cinza Carvão', 'P, M, G, GG, XGG'),

  (v_loja, v_c1, 'DRIP Zip Hoodie Drop', 'Zíper duplo. Caimento boxy. Costura contrastante.', 389.90, 135.00, 299.90,
   'https://images.pexels.com/photos/8532614/pexels-photo-8532614.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 20, 'Preto, Verde Musgo', 'P, M, G, GG'),

  (v_loja, v_c1, 'Moletom Crop Feminino', 'Cropped boxy. Caimento relaxado. Drop collab.', 269.90, 92.00, NULL,
   'https://images.pexels.com/photos/5886041/pexels-photo-5886041.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 18, 'Preto, Off-White', 'PP, P, M, G'),

  (v_loja, v_c2, 'Tee DRIP #01 — Edição Limitada', 'Serigrafada à mão. Tiragem: 50 unidades. Numerada.', 159.90, 48.00, NULL,
   'https://images.pexels.com/photos/8532616/pexels-photo-8532616.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 15, 'Preto', 'P, M, G, GG'),

  (v_loja, v_c2, 'Tee Gráfico Vol.2', 'Algodão 220g. Estampa cortex em silk UV.', 129.90, 40.00, 99.90,
   'https://images.pexels.com/photos/7765651/pexels-photo-7765651.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 22, 'Preto, Branco, Cinza', 'P, M, G, GG, XGG'),

  (v_loja, v_c2, 'Tee Collab Exclusiva', 'Parceria com artista local. Tiragem única.', 179.90, 58.00, NULL,
   'https://images.pexels.com/photos/6311392/pexels-photo-6311392.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 10, 'Preto, Verde Neon', 'P, M, G, GG'),

  (v_loja, v_c3, 'Calça Wide Leg Cargo', 'Ripstop militar. Bolsos laterais. Fit wide leg oversized.', 299.90, 100.00, NULL,
   'https://images.pexels.com/photos/1598507/pexels-photo-1598507.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 16, 'Preto, Caqui, Olive', '36, 38, 40, 42, 44'),

  (v_loja, v_c3, 'Shorts Cargo Tech', 'Nylon repelente. Bolso escondido. Logo em jacquard.', 199.90, 68.00, NULL,
   'https://images.pexels.com/photos/2220317/pexels-photo-2220317.jpeg?auto=compress&cs=tinysrgb&w=600',
   true, 24, 'Preto, Cinza', 'P, M, G, GG');

END $$;
