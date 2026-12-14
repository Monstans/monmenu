-- ============================================================
-- MIGRATION: Cor secundária das lojas vitrine_digital
-- Rodar no SQL Editor do Supabase
-- ============================================================

ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS cor_secundaria TEXT DEFAULT NULL;

-- cor_primaria  → cor de destaque principal (botões, badges, bordas ativas)
-- cor_secundaria → cor complementar (hover, tints, gradientes, acentos secundários)
-- NULL = cada preset usa seu fallback padrão
