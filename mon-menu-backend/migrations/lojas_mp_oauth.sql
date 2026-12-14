-- ═══════════════════════════════════════════════════════════════
-- Migration: Colunas OAuth do Mercado Pago na tabela `lojas`
-- Execute no Supabase SQL Editor (seguro para rodar mais de uma vez)
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE lojas ADD COLUMN IF NOT EXISTS mp_refresh_token TEXT;
ALTER TABLE lojas ADD COLUMN IF NOT EXISTS mp_public_key    TEXT;
