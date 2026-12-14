-- ═══════════════════════════════════════════════════════════════
-- Migration: Colunas de configuração da loja + tabelas ERP
-- Execute no Supabase SQL Editor (seguro para rodar mais de uma vez)
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Colunas que podem estar faltando na tabela `lojas` ────────────────────
--    (usadas pela tela de Configurações e pelo ERP)

ALTER TABLE lojas ADD COLUMN IF NOT EXISTS horario_funcionamento  TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS endereco_completo       TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS tipo_taxa_entrega       VARCHAR(20)   DEFAULT 'FIXA';
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS taxa_entrega_fixa       DECIMAL(10,2) DEFAULT 0;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS bairros_entrega         JSONB         DEFAULT '[]'::jsonb;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS mp_access_token         TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS waba_phone_id           TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS waba_access_token       TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS cidade_atendimento      TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS banner_url              TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS logo_url                TEXT;


-- ── 2. Tabelas ERP (idempotente — IF NOT EXISTS) ─────────────────────────────

-- 2a. transacoes_financeiras
CREATE TABLE IF NOT EXISTS transacoes_financeiras (
    id               UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id          UUID          NOT NULL REFERENCES lojas(id) ON DELETE CASCADE,
    tipo             VARCHAR(10)   NOT NULL CHECK (tipo IN ('RECEITA', 'DESPESA')),
    descricao        TEXT          NOT NULL,
    valor            DECIMAL(10,2) NOT NULL,
    categoria        VARCHAR(100),
    metodo_pagamento VARCHAR(50),
    status           VARCHAR(10)   NOT NULL DEFAULT 'PAGO'
                                   CHECK (status IN ('PAGO', 'PENDENTE')),
    data_transacao   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    pedido_id        UUID          REFERENCES pedidos(id) ON DELETE SET NULL,
    operador_id      UUID,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transacoes_loja_data
    ON transacoes_financeiras (loja_id, data_transacao DESC);
-- Auth enforced at application layer (backend filters by loja_id); RLS off.
ALTER TABLE transacoes_financeiras DISABLE ROW LEVEL SECURITY;

-- 2b. insumos
CREATE TABLE IF NOT EXISTS insumos (
    id               UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id          UUID          NOT NULL REFERENCES lojas(id) ON DELETE CASCADE,
    nome             VARCHAR(255)  NOT NULL,
    unidade_medida   VARCHAR(10)   NOT NULL DEFAULT 'UN',
    quantidade_atual DECIMAL(10,3) NOT NULL DEFAULT 0,
    estoque_minimo   DECIMAL(10,3) NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);
-- Garantir coluna estoque_minimo mesmo que a tabela já exista sem ela
ALTER TABLE insumos ADD COLUMN IF NOT EXISTS estoque_minimo DECIMAL(10,3) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_insumos_loja ON insumos (loja_id);
ALTER TABLE insumos DISABLE ROW LEVEL SECURITY;

-- 2c. fichas_tecnicas
CREATE TABLE IF NOT EXISTS fichas_tecnicas (
    id                    UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id               UUID          NOT NULL REFERENCES lojas(id)    ON DELETE CASCADE,
    produto_id            UUID          NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    insumo_id             UUID          NOT NULL REFERENCES insumos(id)  ON DELETE CASCADE,
    quantidade_necessaria DECIMAL(10,3) NOT NULL,
    created_at            TIMESTAMPTZ   DEFAULT NOW(),
    UNIQUE (produto_id, insumo_id)
);
CREATE INDEX IF NOT EXISTS idx_fichas_produto ON fichas_tecnicas (produto_id);
ALTER TABLE fichas_tecnicas DISABLE ROW LEVEL SECURITY;
