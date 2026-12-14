-- ═══════════════════════════════════════════════════════════════
-- KDS + Entregadores — Execute no Supabase SQL Editor (uma vez)
-- ═══════════════════════════════════════════════════════════════

-- ── 1. PIN da cozinha na tabela lojas ───────────────────────────
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS pin_cozinha VARCHAR(6);

-- ── 2. Tabela entregadores ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS entregadores (
    id               UUID          DEFAULT gen_random_uuid() PRIMARY KEY,
    loja_id          UUID          NOT NULL REFERENCES lojas(id) ON DELETE CASCADE,
    nome             VARCHAR(100)  NOT NULL,
    telefone         VARCHAR(20),
    taxa_por_entrega DECIMAL(8,2)  NOT NULL DEFAULT 0,
    ativo            BOOLEAN       NOT NULL DEFAULT true,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entregadores_loja ON entregadores (loja_id);
ALTER TABLE entregadores DISABLE ROW LEVEL SECURITY;

-- ── 3. Coluna entregador_id em pedidos ──────────────────────────
ALTER TABLE pedidos
    ADD COLUMN IF NOT EXISTS entregador_id UUID
    REFERENCES entregadores(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_pedidos_entregador ON pedidos (entregador_id)
    WHERE entregador_id IS NOT NULL;
