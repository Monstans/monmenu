-- ============================================================
-- MIGRATION: Preset visual das lojas vitrine_digital
-- Rodar no SQL Editor do Supabase
-- ============================================================

ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS vitrine_preset TEXT NOT NULL DEFAULT 'minimal'
  CHECK (vitrine_preset IN ('minimal', 'luxury', 'feminine', 'bold'));

-- minimal  → limpo, direto, funcional
-- luxury   → dark/creme, tipografia refinada, toques dourados
-- feminine → pastéis, elegante, mood moda feminina
-- bold     → estilo imersivo com animação de camiseta no hero
