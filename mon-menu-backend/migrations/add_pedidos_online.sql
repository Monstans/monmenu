-- ============================================================
-- MIGRATION: Habilitar/desabilitar pedidos online por loja
-- Rodar no SQL Editor do Supabase
-- ============================================================

ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS pedidos_online_ativo BOOLEAN NOT NULL DEFAULT TRUE;

-- Comentário: TRUE = aceita pedidos online (padrão)
--             FALSE = loja bloqueada para novos pedidos pelo admin
