-- ============================================================
-- Migration: aceite_automatico + horarios_funcionamento
-- ============================================================

-- 1) Aceite automático de pedidos
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS aceite_automatico BOOLEAN NOT NULL DEFAULT FALSE;

-- 2) Tabela de horários de funcionamento (um registro por dia da semana por loja)
CREATE TABLE IF NOT EXISTS horarios_funcionamento (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loja_id     UUID NOT NULL REFERENCES lojas(id) ON DELETE CASCADE,
    dia_semana  SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),  -- 0=segunda, 6=domingo
    hora_abertura  TIME NOT NULL DEFAULT '08:00',
    hora_fechamento TIME NOT NULL DEFAULT '22:00',
    fechado     BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (loja_id, dia_semana)
);

-- Index para consulta rápida por loja
CREATE INDEX IF NOT EXISTS idx_horarios_loja ON horarios_funcionamento(loja_id);

-- RLS (opcional — backend usa service role, mas bom ter)
ALTER TABLE horarios_funcionamento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lojista vê próprios horários"
    ON horarios_funcionamento FOR SELECT
    USING (loja_id IN (SELECT id FROM lojas WHERE email_dono = auth.email()));

CREATE POLICY "Lojista gerencia próprios horários"
    ON horarios_funcionamento FOR ALL
    USING (loja_id IN (SELECT id FROM lojas WHERE email_dono = auth.email()));
