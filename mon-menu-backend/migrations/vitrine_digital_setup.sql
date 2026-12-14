-- ============================================================
-- MIGRATION: Vitrine Digital (lojas de roupa / moda)
-- Rodar no SQL Editor do Supabase
-- ============================================================

-- 1. Adiciona 'vitrine_digital' ao CHECK constraint do store_layout_type
-- (Remove o antigo constraint e recria com o novo valor)
ALTER TABLE lojas
  DROP CONSTRAINT IF EXISTS lojas_store_layout_type_check;

ALTER TABLE lojas
  ADD CONSTRAINT lojas_store_layout_type_check
    CHECK (store_layout_type IN ('cardapio', 'landing_page', 'vitrine_digital'));

-- 2. Adiciona campo de estoque por produto (quantidade disponível para venda)
-- NULL = estoque ilimitado (padrão para cardápio/landing_page)
ALTER TABLE produtos
  ADD COLUMN IF NOT EXISTS quantidade_estoque INTEGER DEFAULT NULL;

-- ============================================================
-- 3. FUNÇÃO ATÔMICA: confirmar_retirada_vitrine
-- Garante que dois operadores não possam confirmar o mesmo
-- pedido simultaneamente (usa SELECT FOR UPDATE).
-- ============================================================
CREATE OR REPLACE FUNCTION confirmar_retirada_vitrine(
  p_pedido_id UUID,
  p_loja_id   UUID
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_status  TEXT;
  v_item    RECORD;
  v_estoque INTEGER;
BEGIN
  -- Bloqueia a linha do pedido para serializar requisições simultâneas
  SELECT status INTO v_status
  FROM pedidos
  WHERE id = p_pedido_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % não encontrado.', p_pedido_id;
  END IF;

  IF v_status = 'CONCLUIDO' THEN
    -- Idempotente: já confirmado, retorna ok
    RETURN jsonb_build_object('success', true, 'pedido_id', p_pedido_id, 'already_done', true);
  END IF;

  IF v_status NOT IN ('PENDENTE', 'PREPARANDO') THEN
    RAISE EXCEPTION 'Pedido já foi processado: %', v_status;
  END IF;

  -- Verifica e deduz estoque para cada item do pedido
  FOR v_item IN
    SELECT produto_id, quantidade
    FROM itens_pedido
    WHERE pedido_id = p_pedido_id
  LOOP
    -- Bloqueia a linha do produto para evitar race condition
    SELECT quantidade_estoque INTO v_estoque
    FROM produtos
    WHERE id = v_item.produto_id
    FOR UPDATE;

    -- NULL = estoque ilimitado, não deduz
    IF v_estoque IS NOT NULL THEN
      IF v_estoque < v_item.quantidade THEN
        RAISE EXCEPTION 'Estoque insuficiente para produto %: disponível %, necessário %',
          v_item.produto_id, v_estoque, v_item.quantidade;
      END IF;

      UPDATE produtos
      SET quantidade_estoque = quantidade_estoque - v_item.quantidade
      WHERE id = v_item.produto_id;
    END IF;
  END LOOP;

  -- Atualiza status do pedido para CONCLUIDO
  UPDATE pedidos
  SET
    status      = 'CONCLUIDO',
    atualizado_em = NOW()
  WHERE id = p_pedido_id;

  RETURN jsonb_build_object('success', true, 'pedido_id', p_pedido_id);
END;
$$;

-- ============================================================
-- 4. SEED DE EXEMPLO: Loja Vitrine Digital (opcional)
-- Descomente para criar uma loja de demonstração de moda.
-- ============================================================
-- INSERT INTO lojas (nome, slug, dominio, cor_primaria, whatsapp_dono, email_dono,
--   ativo, loja_aberta, store_layout_type, tipo_taxa_entrega, onboarding_status)
-- VALUES (
--   'Studio Moda', 'studio-moda', 'studio-moda',
--   '#18181b', '5511999990001', 'vitrine@monmenu.com.br',
--   true, true, 'vitrine_digital', 'FIXA', 'ATIVO'
-- )
-- ON CONFLICT (dominio) DO NOTHING;
