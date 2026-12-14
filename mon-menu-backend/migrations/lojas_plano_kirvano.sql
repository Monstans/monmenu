-- ═══════════════════════════════════════════════════════════════
-- Adiciona coluna `plano` em lojas para rastrear plano adquirido
-- Execute no Supabase SQL Editor (seguro para rodar mais de uma vez)
-- ═══════════════════════════════════════════════════════════════
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS plano VARCHAR(20) NOT NULL DEFAULT 'MENSAL';

-- Valores esperados: 'MENSAL' | 'SEMESTRAL' | 'ANUAL' | 'VITALICIO'
-- Uma constraint CHECK evita valores inválidos vindos de bugs futuros
ALTER TABLE lojas
  DROP CONSTRAINT IF EXISTS lojas_plano_check;

ALTER TABLE lojas
  ADD CONSTRAINT lojas_plano_check
  CHECK (plano IN ('MENSAL', 'SEMESTRAL', 'ANUAL', 'VITALICIO'));
