-- ============================================================
-- SEED: Vitrine Roupas (vitrine_digital)
-- Rodar no SQL Editor do Supabase
-- ============================================================

DO $$
DECLARE
  v_user_id   UUID;
  v_loja_id   UUID;
  v_cat_cam   UUID;
  v_cat_cal   UUID;
  v_cat_vest  UUID;
  v_cat_over  UUID;
  v_cat_ace   UUID;
BEGIN

  -- ── 1. Auth user ───────────────────────────────────────────
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'vitrine-roupas@monmenu.com.br';

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role,
      email, encrypted_password,
      email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, email_change,
      email_change_token_new, recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated', 'authenticated',
      'vitrine-roupas@monmenu.com.br',
      crypt('12345678', gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}', '{}',
      NOW(), NOW(),
      '', '', '', ''
    );
  END IF;

  -- ── 2. Loja ────────────────────────────────────────────────
  SELECT id INTO v_loja_id FROM lojas WHERE slug = 'vitrine-roupas';

  IF v_loja_id IS NULL THEN
    INSERT INTO lojas (
      nome, slug, dominio,
      cor_primaria, whatsapp_dono, email_dono,
      ativo, loja_aberta, pedidos_online_ativo,
      store_layout_type, tipo_taxa_entrega, taxa_entrega_fixa,
      onboarding_status,
      logo_url, banner_url,
      endereco_completo
    ) VALUES (
      'Vitrine Roupas',
      'vitrine-roupas',
      'vitrine-roupas',
      '#18181b',
      '5511999990002',
      'vitrine-roupas@monmenu.com.br',
      true, true, true,
      'vitrine_digital',
      'FIXA', 0.00,
      'ATIVO',
      'https://images.pexels.com/photos/5709661/pexels-photo-5709661.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
      'https://images.pexels.com/photos/1884581/pexels-photo-1884581.jpeg?auto=compress&cs=tinysrgb&w=1400&h=500&fit=crop',
      'Rua da Moda, 100 — Centro'
    )
    RETURNING id INTO v_loja_id;
  END IF;

  -- ── 3. Categorias ──────────────────────────────────────────
  INSERT INTO categorias (loja_id, nome, ordem)
  VALUES (v_loja_id, 'Camisetas', 1)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_cat_cam;

  IF v_cat_cam IS NULL THEN
    SELECT id INTO v_cat_cam FROM categorias WHERE loja_id = v_loja_id AND nome = 'Camisetas';
  END IF;

  INSERT INTO categorias (loja_id, nome, ordem)
  VALUES (v_loja_id, 'Calças', 2)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_cat_cal;

  IF v_cat_cal IS NULL THEN
    SELECT id INTO v_cat_cal FROM categorias WHERE loja_id = v_loja_id AND nome = 'Calças';
  END IF;

  INSERT INTO categorias (loja_id, nome, ordem)
  VALUES (v_loja_id, 'Vestidos', 3)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_cat_vest;

  IF v_cat_vest IS NULL THEN
    SELECT id INTO v_cat_vest FROM categorias WHERE loja_id = v_loja_id AND nome = 'Vestidos';
  END IF;

  INSERT INTO categorias (loja_id, nome, ordem)
  VALUES (v_loja_id, 'Oversized & Moletom', 4)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_cat_over;

  IF v_cat_over IS NULL THEN
    SELECT id INTO v_cat_over FROM categorias WHERE loja_id = v_loja_id AND nome = 'Oversized & Moletom';
  END IF;

  INSERT INTO categorias (loja_id, nome, ordem)
  VALUES (v_loja_id, 'Acessórios', 5)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_cat_ace;

  IF v_cat_ace IS NULL THEN
    SELECT id INTO v_cat_ace FROM categorias WHERE loja_id = v_loja_id AND nome = 'Acessórios';
  END IF;

  -- ── 4. Produtos ────────────────────────────────────────────

  -- Camisetas
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, ativo, imagem_url, quantidade_estoque) VALUES
  (
    v_loja_id, v_cat_cam,
    'Camiseta Básica',
    'Algodão 100% penteado, caimento perfeito. Disponível nas cores branca, preta e cinza.',
    59.90, 25.90, true,
    'https://images.pexels.com/photos/1656684/pexels-photo-1656684.jpeg?auto=compress&cs=tinysrgb&w=600',
    30
  ),
  (
    v_loja_id, v_cat_cam,
    'Camiseta Cropped',
    'Cropped feminino com modelagem moderna. Tecido leve e respirável.',
    69.90, 38.90, true,
    'https://images.pexels.com/photos/6311392/pexels-photo-6311392.jpeg?auto=compress&cs=tinysrgb&w=600',
    25
  ),
  (
    v_loja_id, v_cat_cam,
    'Camiseta Estampada',
    'Estampas exclusivas, serigrafia de alta qualidade. Não desbota.',
    79.90, 40.00, true,
    'https://images.pexels.com/photos/8532616/pexels-photo-8532616.jpeg?auto=compress&cs=tinysrgb&w=600',
    20
  ),
  (
    v_loja_id, v_cat_cam,
    'Regata Canelada',
    'Tecido canelado de alta elasticidade. Ideal para o dia a dia.',
    49.90, 15.90, true,
    'https://images.pexels.com/photos/2220316/pexels-photo-2220316.jpeg?auto=compress&cs=tinysrgb&w=600',
    35
  );

  -- Calças
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, ativo, imagem_url, quantidade_estoque) VALUES
  (
    v_loja_id, v_cat_cal,
    'Calça Jeans Skinny',
    'Jeans premium com elastano para mais conforto. Corte skinny moderno.',
    159.90, 85.80, true,
    'https://images.pexels.com/photos/1082529/pexels-photo-1082529.jpeg?auto=compress&cs=tinysrgb&w=600',
    18
  ),
  (
    v_loja_id, v_cat_cal,
    'Calça Wide Leg',
    'Modelagem wide leg em tecido fluido. Trend da temporada.',
    179.90, 80.00, true,
    'https://images.pexels.com/photos/6311591/pexels-photo-6311591.jpeg?auto=compress&cs=tinysrgb&w=600',
    12
  ),
  (
    v_loja_id, v_cat_cal,
    'Short Jeans',
    'Short com acabamento desfiado, barra irregular. Look despojado e atual.',
    99.90, 70.00, true,
    'https://images.pexels.com/photos/1598507/pexels-photo-1598507.jpeg?auto=compress&cs=tinysrgb&w=600',
    22
  );

  -- Vestidos
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, ativo, imagem_url, quantidade_estoque) VALUES
  (
    v_loja_id, v_cat_vest,
    'Vestido Midi Floral',
    'Tecido viscose leve com estampa floral exclusiva. Comprimento midi.',
    189.90, 45.90, true,
    'https://images.pexels.com/photos/1126993/pexels-photo-1126993.jpeg?auto=compress&cs=tinysrgb&w=600',
    15
  ),
  (
    v_loja_id, v_cat_vest,
    'Vestido Slip Dress',
    'Inspirado na tendência slip dress. Tecido acetinado, decote V sutil.',
    219.90, 125.00, true,
    'https://images.pexels.com/photos/2065200/pexels-photo-2065200.jpeg?auto=compress&cs=tinysrgb&w=600',
    10
  ),
  (
    v_loja_id, v_cat_vest,
    'Vestido Casual Linho',
    'Linho com modelagem solta e confortável. Perfeito para o verão.',
    169.90, 55.00, true,
    'https://images.pexels.com/photos/5709665/pexels-photo-5709665.jpeg?auto=compress&cs=tinysrgb&w=600',
    14
  );

  -- Oversized & Moletom
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, ativo, imagem_url, quantidade_estoque) VALUES
  (
    v_loja_id, v_cat_over,
    'Moletom Oversized',
    'Moletom em fleece premium, caimento oversized. Bolso canguru frontal.',
    199.90, 145.00, true,
    'https://images.pexels.com/photos/5710082/pexels-photo-5710082.jpeg?auto=compress&cs=tinysrgb&w=600',
    20
  ),
  (
    v_loja_id, v_cat_over,
    'Camiseta Oversized Longa',
    'T-shirt oversized com comprimento alongado. Estilo streetwear.',
    89.90, 35.00, true,
    'https://images.pexels.com/photos/7691168/pexels-photo-7691168.jpeg?auto=compress&cs=tinysrgb&w=600',
    25
  ),
  (
    v_loja_id, v_cat_over,
    'Blazer Alfaiataria',
    'Blazer de alfaiataria com ombreira sutil. Peça coringa do guarda-roupa.',
    279.90, 115.00, true,
    'https://images.pexels.com/photos/3622608/pexels-photo-3622608.jpeg?auto=compress&cs=tinysrgb&w=600',
    8
  );

  -- Acessórios
  INSERT INTO produtos (loja_id, categoria_id, nome, descricao, preco_venda, preco_custo, ativo, imagem_url, quantidade_estoque) VALUES
  (
    v_loja_id, v_cat_ace,
    'Bolsa Tote Canvas',
    'Bolsa tote em canvas resistente. Espaçosa e estilosa para o dia a dia.',
    129.90, 65.00, true,
    'https://images.pexels.com/photos/1152077/pexels-photo-1152077.jpeg?auto=compress&cs=tinysrgb&w=600',
    30
  ),
  (
    v_loja_id, v_cat_ace,
    'Cinto Trançado',
    'Cinto em couro sintético trançado. Ajuste fácil, várias cores.',
    59.90, 20.00, true,
    'https://images.pexels.com/photos/1152077/pexels-photo-1152077.jpeg?auto=compress&cs=tinysrgb&w=600',
    40
  ),
  (
    v_loja_id, v_cat_ace,
    'Óculos Cat Eye',
    'Armação cat eye com lente UV400. Look retrô e elegante.',
    89.90, 50.00, true,
    'https://images.pexels.com/photos/1362558/pexels-photo-1362558.jpeg?auto=compress&cs=tinysrgb&w=600',
    20
  );

  RAISE NOTICE 'Seed concluído! Loja ID: %, User ID: %', v_loja_id, v_user_id;

END;
$$;
