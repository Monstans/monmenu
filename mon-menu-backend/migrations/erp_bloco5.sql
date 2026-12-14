-- ═══════════════════════════════════════════════════════════════
-- BLOCO 5: ERP Core — Financeiro & Estoque Inteligente
-- Execute no Supabase SQL Editor (uma vez)
-- ═══════════════════════════════════════════════════════════════

-- ── 1. transacoes_financeiras ────────────────────────────────────
CREATE TABLE IF NOT EXISTS transacoes_financeiras (
    id               UUID         DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id          UUID         NOT NULL REFERENCES lojas(id)   ON DELETE CASCADE,
    tipo             VARCHAR(10)  NOT NULL CHECK (tipo IN ('RECEITA', 'DESPESA')),
    descricao        TEXT         NOT NULL,
    valor            DECIMAL(10,2) NOT NULL,
    categoria        VARCHAR(100),
    metodo_pagamento VARCHAR(50),
    status           VARCHAR(10)  NOT NULL DEFAULT 'PAGO'
                                  CHECK (status IN ('PAGO', 'PENDENTE')),
    data_transacao   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    pedido_id        UUID         REFERENCES pedidos(id) ON DELETE SET NULL,
    operador_id      UUID,
    created_at       TIMESTAMPTZ  DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transacoes_loja_data
    ON transacoes_financeiras (loja_id, data_transacao DESC);

-- ── 2. insumos ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS insumos (
    id               UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id          UUID          NOT NULL REFERENCES lojas(id) ON DELETE CASCADE,
    nome             VARCHAR(255)  NOT NULL,
    unidade_medida   VARCHAR(10)   NOT NULL DEFAULT 'UN',
    quantidade_atual DECIMAL(10,3) NOT NULL DEFAULT 0,
    estoque_minimo   DECIMAL(10,3) NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_insumos_loja
    ON insumos (loja_id);

-- ── 3. fichas_tecnicas ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fichas_tecnicas (
    id                   UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id              UUID          NOT NULL REFERENCES lojas(id)    ON DELETE CASCADE,
    produto_id           UUID          NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    insumo_id            UUID          NOT NULL REFERENCES insumos(id)  ON DELETE CASCADE,
    quantidade_necessaria DECIMAL(10,3) NOT NULL,
    created_at           TIMESTAMPTZ   DEFAULT NOW(),
    UNIQUE (produto_id, insumo_id)
);

CREATE INDEX IF NOT EXISTS idx_fichas_produto
    ON fichas_tecnicas (produto_id);

-- Auth enforced at application layer (backend filters by loja_id); RLS off.
ALTER TABLE transacoes_financeiras DISABLE ROW LEVEL SECURITY;
ALTER TABLE insumos                DISABLE ROW LEVEL SECURITY;
ALTER TABLE fichas_tecnicas        DISABLE ROW LEVEL SECURITY;
