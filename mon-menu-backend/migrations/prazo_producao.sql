-- Migração: Prazo de produção por produto
-- Rodar no SQL Editor do Supabase

ALTER TABLE produtos
  ADD COLUMN IF NOT EXISTS prazo_producao_dias INTEGER DEFAULT NULL;

-- NULL = pronta entrega / sem prazo exibido
-- 1    = 1 dia útil
-- 3    = 3 dias úteis
-- etc.
