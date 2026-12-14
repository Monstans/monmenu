-- ============================================================
-- MIGRATION: Variantes de produto (cores e tamanhos disponíveis)
-- Rodar no SQL Editor do Supabase
-- ============================================================

ALTER TABLE produtos
  ADD COLUMN IF NOT EXISTS cores_disponiveis TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tamanhos_disponiveis TEXT DEFAULT NULL;

-- cores_disponiveis: string separada por vírgulas, ex: "Preto, Branco, Azul"
-- tamanhos_disponiveis: ex: "PP, P, M, G, GG"  ou  "36, 38, 40, 42"
-- NULL = produto sem opção de variante (não exibe seletor no vitrine)
