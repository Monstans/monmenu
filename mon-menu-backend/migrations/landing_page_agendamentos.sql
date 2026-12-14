-- ============================================================
-- Migração: Landing Page + Sistema de Agendamentos
-- Rodar no SQL Editor do Supabase
-- ============================================================

-- 1. Tipo de layout da loja (definido apenas pelo admin HQ)
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS store_layout_type TEXT NOT NULL DEFAULT 'cardapio'
    CHECK (store_layout_type IN ('cardapio', 'landing_page'));

-- 2. Configuração de agendamento (somente para store_layout_type = 'landing_page')
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS scheduling_mode TEXT
    CHECK (scheduling_mode IN ('hourly', 'period')),
  ADD COLUMN IF NOT EXISTS scheduling_config JSONB,
  ADD COLUMN IF NOT EXISTS max_orders_per_slot INTEGER DEFAULT 5;

-- scheduling_config para modo 'period':
-- [
--   {"valor": "manha", "label": "Manhã",  "horario": "08h–12h"},
--   {"valor": "tarde", "label": "Tarde",  "horario": "13h–18h"}
-- ]
--
-- scheduling_config para modo 'hourly':
-- {"hora_min": "08:00", "hora_max": "18:00", "intervalo_minutos": 60}

-- 3. Campos de agendamento no pedido
ALTER TABLE pedidos
  ADD COLUMN IF NOT EXISTS agendamento_data DATE,
  ADD COLUMN IF NOT EXISTS agendamento_slot TEXT;

-- 4. Antecedência mínima para agendar (em horas, 0 = pode agendar para hoje/agora)
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS scheduling_min_advance_hours INTEGER DEFAULT 0;

-- 5. Índice para contagem rápida de vagas por slot
CREATE INDEX IF NOT EXISTS idx_pedidos_agendamento
  ON pedidos (loja_id, agendamento_data, agendamento_slot)
  WHERE agendamento_data IS NOT NULL;
