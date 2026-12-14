-- ============================================================
-- SEED: Floricultura Vitrine  (loja landing_page de demonstração)
-- Rodar no SQL Editor do Supabase
-- Cria: loja + categorias + 16 produtos com fotos reais
-- ============================================================

-- Garante que as colunas de agendamento existem (idempotente)
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS store_layout_type TEXT NOT NULL DEFAULT 'cardapio'
    CHECK (store_layout_type IN ('cardapio', 'landing_page'));

ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS scheduling_mode TEXT
    CHECK (scheduling_mode IN ('hourly', 'period')),
  ADD COLUMN IF NOT EXISTS scheduling_config JSONB,
  ADD COLUMN IF NOT EXISTS max_orders_per_slot INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS scheduling_min_advance_hours INTEGER DEFAULT 0;

ALTER TABLE pedidos
  ADD COLUMN IF NOT EXISTS agendamento_data DATE,
  ADD COLUMN IF NOT EXISTS agendamento_slot TEXT;

ALTER TABLE produtos
  ADD COLUMN IF NOT EXISTS prazo_producao_dias INTEGER DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_pedidos_agendamento
  ON pedidos (loja_id, agendamento_data, agendamento_slot)
  WHERE agendamento_data IS NOT NULL;

DO $$
DECLARE
  v_loja_id      UUID;
  v_cat_buques   UUID;
  v_cat_flores   UUID;
  v_cat_arranjos UUID;
  v_cat_plantas  UUID;
BEGIN

-- ────────────────────────────────────────────────────────────
-- 1. LOJA — upsert: cria se não existe, atualiza se existe
-- ────────────────────────────────────────────────────────────
INSERT INTO lojas (
  nome,
  slug,
  dominio,
  cor_primaria,
  whatsapp_dono,
  email_dono,
  ativo,
  loja_aberta,
  store_layout_type,
  scheduling_mode,
  scheduling_config,
  max_orders_per_slot,
  scheduling_min_advance_hours,
  tipo_taxa_entrega,
  taxa_entrega_fixa,
  bairros_entrega,
  onboarding_status
) VALUES (
  'La Fleur – Floricultura',
  'vitrine-floricultura',
  'vitrine-floricultura',
  '#be185d',
  '5511999990000',
  'vitrine@monmenu.com.br',
  true,
  true,
  'landing_page',
  'hourly',
  '{"hora_min": "08:00", "hora_max": "18:00", "intervalo_minutos": 30}'::jsonb,
  3,
  2,
  'FIXA',
  15.00,
  '[]'::jsonb,
  'ATIVO'
)
ON CONFLICT (dominio) DO UPDATE SET
  store_layout_type            = EXCLUDED.store_layout_type,
  scheduling_mode              = EXCLUDED.scheduling_mode,
  scheduling_config            = EXCLUDED.scheduling_config,
  max_orders_per_slot          = EXCLUDED.max_orders_per_slot,
  scheduling_min_advance_hours = EXCLUDED.scheduling_min_advance_hours,
  cor_primaria                 = EXCLUDED.cor_primaria,
  ativo                        = EXCLUDED.ativo,
  loja_aberta                  = EXCLUDED.loja_aberta,
  onboarding_status            = EXCLUDED.onboarding_status
RETURNING id INTO v_loja_id;

RAISE NOTICE '✓ Loja pronta (ID: %)', v_loja_id;

-- Limpa categorias e produtos anteriores desta loja para reinserir limpo
DELETE FROM produtos   WHERE loja_id = v_loja_id;
DELETE FROM categorias WHERE loja_id = v_loja_id;
RAISE NOTICE '✓ Dados anteriores removidos.';

-- ────────────────────────────────────────────────────────────
-- 2. CATEGORIAS
-- ────────────────────────────────────────────────────────────
INSERT INTO categorias (loja_id, nome, ordem)
VALUES (v_loja_id, 'Buquês', 1) RETURNING id INTO v_cat_buques;

INSERT INTO categorias (loja_id, nome, ordem)
VALUES (v_loja_id, 'Flores Avulsas', 2) RETURNING id INTO v_cat_flores;

INSERT INTO categorias (loja_id, nome, ordem)
VALUES (v_loja_id, 'Arranjos', 3) RETURNING id INTO v_cat_arranjos;

INSERT INTO categorias (loja_id, nome, ordem)
VALUES (v_loja_id, 'Plantas', 4) RETURNING id INTO v_cat_plantas;

RAISE NOTICE '✓ 4 categorias criadas.';

-- ────────────────────────────────────────────────────────────
-- 3. PRODUTOS  (fotos via Pexels CDN — sem hotlink protection)
-- prazo_producao_dias = NULL → pronta entrega
-- prazo_producao_dias = N   → N dias úteis para produção
-- ────────────────────────────────────────────────────────────

-- ── BUQUÊS ──────────────────────────────────────────────────

-- Pronta entrega
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_buques,
    'Buquê de Rosas Vermelhas',
    '12 rosas nacionais frescas envoltas em papel kraft e laço de cetim. Ideal para declarações e datas especiais.',
    45.00, 89.90,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, NULL
  ),
  (
    v_loja_id, v_cat_buques,
    'Buquê Romântico Misto',
    'Combinação de rosas, gérberas e flores do campo em tons rosados, envoltas em papel vegetal.',
    50.00, 99.90,
    'https://images.pexels.com/photos/56866/garden-rose-red-pink-56866.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, NULL
  );

-- Com prazo de produção
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_buques,
    'Buquê Noiva Clássico',
    'Buquê branco e verde com callas, liliums e eucalipto. Produzido sob encomenda para o dia mais especial.',
    120.00, 259.90,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=top',
    true, 3
  ),
  (
    v_loja_id, v_cat_buques,
    'Buquê Luxo de Peônias',
    'Peônias importadas em tons de rosa suave, envoltas em papel kraft premium e fita de organza.',
    95.00, 189.90,
    'https://images.pexels.com/photos/1458736/pexels-photo-1458736.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, 5
  ),
  (
    v_loja_id, v_cat_buques,
    'Buquê Festa Colorido',
    'Explosão de cores com girassóis, margaridas e tulipas. Perfeito para aniversários e comemorações.',
    55.00, 109.90,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=bottom',
    true, 2
  );

-- ── FLORES AVULSAS ───────────────────────────────────────────

-- Pronta entrega
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_flores,
    'Rosa Nacional (unidade)',
    'Rosa de alta qualidade disponível em vermelho, rosa e branco. Informe a cor no campo de observações.',
    4.00, 8.90,
    'https://images.pexels.com/photos/56866/garden-rose-red-pink-56866.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
    true, NULL
  ),
  (
    v_loja_id, v_cat_flores,
    'Girassol (unidade)',
    'Girassol grande e vibrante, cheio de vida e alegria. Disponível no estoque.',
    5.00, 12.90,
    'https://images.pexels.com/photos/46253/sunflower-blossom-bloom-flower-46253.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, NULL
  );

-- Com prazo
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_flores,
    'Lírio Asiático (haste)',
    'Haste com 3 a 5 flores abertas, em branco ou laranja. Encomenda especial com prazo de produção.',
    12.00, 24.90,
    'https://images.pexels.com/photos/1407305/pexels-photo-1407305.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, 4
  ),
  (
    v_loja_id, v_cat_flores,
    'Tulipa Importada (haste)',
    'Tulipas holandesas em cores variadas. Disponíveis mediante encomenda com antecedência.',
    18.00, 39.90,
    'https://images.pexels.com/photos/842711/pexels-photo-842711.jpeg?auto=compress&cs=tinysrgb&w=800',
    true, 7
  );

-- ── ARRANJOS ─────────────────────────────────────────────────

-- Pronta entrega
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_arranjos,
    'Arranjo de Mesa Clássico',
    'Centro de mesa com rosas, folhagens e gypsophila em vaso de vidro. Entrega imediata.',
    60.00, 129.90,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=entropy',
    true, NULL
  );

-- Com prazo
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_arranjos,
    'Cesta Primavera',
    'Cesta decorativa com flores da estação, musgo e laço de juta. Produção artesanal em 2 dias.',
    70.00, 149.90,
    'https://images.pexels.com/photos/1458736/pexels-photo-1458736.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=top',
    true, 2
  ),
  (
    v_loja_id, v_cat_arranjos,
    'Arranjo Personalizado',
    'Criamos um arranjo único com as flores, cores e estilo que você escolher. Consulte-nos!',
    90.00, 199.90,
    'https://images.pexels.com/photos/56866/garden-rose-red-pink-56866.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=center',
    true, 5
  ),
  (
    v_loja_id, v_cat_arranjos,
    'Coroa Floral Fúnebre',
    'Coroa com crisântemos, flores brancas e folhagens. Produção com respeito e cuidado.',
    150.00, 320.00,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=faces',
    true, 10
  );

-- ── PLANTAS ──────────────────────────────────────────────────

-- Pronta entrega
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_plantas,
    'Orquídea Phalaenopsis',
    'Orquídea em vaso com musgo decorativo. Florescida por até 3 meses.',
    40.00, 89.90,
    'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=right',
    true, NULL
  ),
  (
    v_loja_id, v_cat_plantas,
    'Kit Suculentas Mini',
    '3 suculentas sortidas em vasinhos rústicos de cerâmica. Pronta entrega.',
    20.00, 49.90,
    'https://images.pexels.com/photos/1407305/pexels-photo-1407305.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=top',
    true, NULL
  );

-- Com prazo
INSERT INTO produtos
  (loja_id, categoria_id, nome, descricao, preco_custo, preco_venda, imagem_url, ativo, prazo_producao_dias)
VALUES
  (
    v_loja_id, v_cat_plantas,
    'Terrário de Vidro Personalizado',
    'Terrário artesanal com suculentas, seixos e musgo. Produção sob encomenda em até 8 dias.',
    55.00, 119.90,
    'https://images.pexels.com/photos/1458736/pexels-photo-1458736.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop&crop=bottom',
    true, 8
  );

-- Força banner e logo florais (substitui qualquer imagem anterior)
UPDATE lojas SET
  banner_url = 'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=1400&h=500&fit=crop',
  logo_url   = 'https://images.pexels.com/photos/56866/garden-rose-red-pink-56866.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop'
WHERE slug = 'vitrine-floricultura';

RAISE NOTICE '✓ 16 produtos criados.';
RAISE NOTICE '──────────────────────────────────────────────────';
RAISE NOTICE 'Seed concluído! Acesse: /vitrine-floricultura';
RAISE NOTICE 'ID da loja: %', v_loja_id;
RAISE NOTICE '──────────────────────────────────────────────────';

END $$;

-- ============================================================
-- CORREÇÃO RÁPIDA (rode separado se a loja já existe):
-- Atualiza apenas banner, logo e fotos dos produtos existentes.
-- ============================================================
-- UPDATE lojas SET
--   banner_url = 'https://images.pexels.com/photos/931177/pexels-photo-931177.jpeg?auto=compress&cs=tinysrgb&w=1400&h=500&fit=crop',
--   logo_url   = 'https://images.pexels.com/photos/56866/garden-rose-red-pink-56866.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop'
-- WHERE slug = 'vitrine-floricultura';
