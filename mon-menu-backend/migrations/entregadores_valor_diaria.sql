-- ═══════════════════════════════════════════════════════════════
-- Adiciona valor_diaria em entregadores
-- Execute no Supabase SQL Editor (seguro para rodar mais de uma vez)
-- ═══════════════════════════════════════════════════════════════
ALTER TABLE entregadores ADD COLUMN IF NOT EXISTS valor_diaria DECIMAL(8,2) NOT NULL DEFAULT 0;
