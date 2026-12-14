-- ============================================================
-- MIGRATION: Toggle de pagamento online separado
-- Rodar no SQL Editor do Supabase
-- ============================================================

ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS pagamento_online_ativo BOOLEAN NOT NULL DEFAULT TRUE;

-- pedidos_online_ativo = false  → bloqueia pedidos inteiramente (client não vê carrinho)
-- pagamento_online_ativo = false → mantém pedidos mas esconde opção de pagar online (Mercado Pago / Pix)
