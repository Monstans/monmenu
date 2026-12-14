-- ═══════════════════════════════════════════════════════════════
-- Rastreamento de vendas da plataforma Mon Menu via Kirvano
-- Execute no Supabase SQL Editor (seguro para rodar mais de uma vez)
-- ═══════════════════════════════════════════════════════════════

-- Tabela de vendas da plataforma (receita do SaaS, não dos restaurantes)
CREATE TABLE IF NOT EXISTS vendas_plataforma (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id          UUID REFERENCES lojas(id) ON DELETE SET NULL,
  email_cliente    TEXT NOT NULL,
  nome_cliente     TEXT NOT NULL,
  telefone_cliente TEXT,
  plano            TEXT NOT NULL,
  valor            DECIMAL(10,2) NOT NULL DEFAULT 0,
  kirvano_sale_id  TEXT UNIQUE,
  status           TEXT NOT NULL DEFAULT 'ATIVA',
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE vendas_plataforma
  DROP CONSTRAINT IF EXISTS vendas_plataforma_status_check;
ALTER TABLE vendas_plataforma
  ADD CONSTRAINT vendas_plataforma_status_check
  CHECK (status IN ('ATIVA', 'CANCELADA', 'REEMBOLSADA'));

-- Status de onboarding em lojas
ALTER TABLE lojas
  ADD COLUMN IF NOT EXISTS onboarding_status TEXT NOT NULL DEFAULT 'ATIVO';

ALTER TABLE lojas
  DROP CONSTRAINT IF EXISTS lojas_onboarding_status_check;
ALTER TABLE lojas
  ADD CONSTRAINT lojas_onboarding_status_check
  CHECK (onboarding_status IN ('PENDENTE_SETUP', 'ATIVO'));
