"use client"

import { useState, useEffect, useMemo } from 'react'
import { useCartStore } from '../store/cart'
import { X, Minus, Plus, Check } from 'lucide-react'
import { API } from '../lib/api'

interface ModalProdutoProps {
  produto: any
  onClose: () => void
  produtosDaLoja: any[]
}

interface ItemOpcional {
  id: string
  nome: string
  preco_adicional: number
}

interface GrupoOpcional {
  id: string
  nome: string
  min_escolhas: number
  max_escolhas: number
  tipo?: string   // 'OPCAO' | 'INGREDIENTE'
  itens_opcionais: ItemOpcional[]
}

const brl = (val: number) =>
  val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const CSS = `
  .mp-overlay {
    position: fixed; inset: 0; z-index: 100;
    display: flex; align-items: flex-end;
    background: rgba(0,0,0,0);
    transition: background 320ms ease;
  }
  .mp-overlay.open { background: rgba(0,0,0,0.55); }

  .mp-sheet {
    position: relative; width: 100%;
    background: #f2f2f7;
    border-radius: 22px 22px 0 0;
    max-height: 92dvh;
    display: flex; flex-direction: column;
    transform: translateY(100%);
    transition: transform 320ms cubic-bezier(0.32, 0.72, 0, 1);
    overflow: hidden;
    box-shadow: 0 -4px 40px rgba(0,0,0,0.18);
  }
  .mp-sheet.open { transform: translateY(0); }

  @media (min-width: 640px) {
    .mp-overlay { align-items: center; justify-content: center; padding: 1rem; }
    .mp-sheet { width: 100%; max-width: 430px; border-radius: 22px; max-height: 88dvh; }
  }

  .mp-body {
    flex: 1; overflow-y: auto; overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .mp-body::-webkit-scrollbar { display: none; }

  .mp-handle {
    width: 36px; height: 5px; border-radius: 3px;
    background: rgba(60,60,67,0.3);
    margin: 10px auto 6px; flex-shrink: 0;
  }

  .mp-foto {
    width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block;
  }

  .mp-card {
    background: #fff; border-radius: 16px; overflow: hidden;
  }
  .mp-card-error {
    box-shadow: 0 0 0 2px #ff3b30;
  }

  .mp-section-label {
    font-size: 13px; font-weight: 600;
    color: #8e8e93; text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 20px 16px 8px; margin: 0;
  }

  .mp-badge {
    font-size: 11px; font-weight: 700;
    padding: 4px 10px; border-radius: 20px;
    letter-spacing: 0.02em; white-space: nowrap; flex-shrink: 0;
  }
  .mp-badge.required { background: #fff3e6; color: #bf4800; }
  .mp-badge.optional { background: #f0f0f5; color: #8e8e93; }
  .mp-badge.error    { background: #ffe5e5; color: #ff3b30; }

  .mp-adc-row {
    display: flex; align-items: center; justify-content: space-between;
    padding: 13px 16px; background: #fff;
    border: none; width: 100%;
  }
  .mp-adc-row + .mp-adc-row { border-top: 0.5px solid #e5e5ea; }

  .mp-adc-btn {
    cursor: pointer; text-align: left;
    -webkit-tap-highlight-color: transparent;
    transition: background 120ms;
  }
  .mp-adc-btn:active   { background: #f8f8fc; }
  .mp-adc-btn.selected { background: #faf5ff; }

  .mp-radio {
    width: 24px; height: 24px; border-radius: 50%;
    border: 2px solid #d1d1d6;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; transition: all 200ms ease;
  }
  .mp-radio.checked { background: var(--brand); border-color: var(--brand); }

  .mp-step {
    width: 32px; height: 32px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer;
    transition: opacity 120ms, transform 120ms;
    -webkit-tap-highlight-color: transparent;
    border: none; outline: none;
  }
  .mp-step:active:not(:disabled) { opacity: 0.6; transform: scale(0.92); }
  .mp-step:disabled { opacity: 0.28; cursor: not-allowed; }
  .mp-step.minus { background: #e5e5ea; }
  .mp-step.plus  { background: var(--brand); }

  .mp-cross-scroll {
    display: flex; gap: 10px; overflow-x: auto;
    padding: 0 16px 24px; scrollbar-width: none;
  }
  .mp-cross-scroll::-webkit-scrollbar { display: none; }

  .cs-card {
    background: #fff; border-radius: 14px; overflow: hidden;
    width: 140px; flex-shrink: 0;
    display: flex; flex-direction: column;
    box-shadow: 0 1px 6px rgba(0,0,0,0.06);
  }
  .cs-btn {
    border: none; outline: none; cursor: pointer;
    width: 100%; padding: 9px;
    font-size: 13px; font-weight: 600;
    border-top: 0.5px solid #e5e5ea;
    transition: all 180ms;
    -webkit-tap-highlight-color: transparent;
  }
  .cs-btn.idle  { background: #fff; color: var(--brand); }
  .cs-btn.added { background: #f0faf0; color: #28a745; }

  .mp-footer {
    flex-shrink: 0; background: #f2f2f7;
    padding: 12px 16px max(16px, env(safe-area-inset-bottom));
    display: flex; align-items: center; gap: 10px;
    border-top: 0.5px solid rgba(0,0,0,0.08);
  }
  .mp-cta {
    flex: 1; height: 54px; border-radius: 14px;
    border: none; outline: none; cursor: pointer;
    background: var(--brand); color: #fff;
    font-size: 16px; font-weight: 700;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 20px;
    transition: opacity 120ms, transform 120ms;
    -webkit-tap-highlight-color: transparent;
  }
  .mp-cta:active { opacity: 0.88; transform: scale(0.98); }

  .mp-qty-wrap {
    height: 54px; border-radius: 14px;
    background: #fff; border: 1.5px solid #e5e5ea;
    display: flex; align-items: center; gap: 2px;
    padding: 4px; flex-shrink: 0;
  }
  .mp-qty-btn {
    width: 38px; height: 100%; border-radius: 10px;
    border: none; outline: none; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    background: transparent; color: #1c1c1e;
    font-size: 18px; font-weight: 600;
    -webkit-tap-highlight-color: transparent;
    transition: background 120ms;
  }
  .mp-qty-btn:active { background: #f0f0f5; }
  .mp-qty-num {
    min-width: 28px; text-align: center;
    font-size: 16px; font-weight: 700; color: #1c1c1e;
  }

  .mp-skeleton {
    background: linear-gradient(90deg, #f0f0f5 25%, #e5e5eb 50%, #f0f0f5 75%);
    background-size: 200% 100%;
    animation: mp-shimmer 1.4s infinite;
    border-radius: 6px;
  }
  @keyframes mp-shimmer {
    0%   { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`

export default function ModalProduto({ produto, onClose, produtosDaLoja }: ModalProdutoProps) {
  const { adicionarItem } = useCartStore()

  const precoBase =
    produto.preco_promocional && produto.preco_promocional > 0
      ? produto.preco_promocional
      : produto.preco_venda

  // ─── estado ───────────────────────────────────────────────────────────────
  const [quantidade, setQuantidade] = useState(1)
  const [observacao, setObservacao] = useState('')
  const [grupos, setGrupos] = useState<GrupoOpcional[]>([])
  const [carregandoOp, setCarregandoOp] = useState(true)
  // selecoes para OPCIONAIS: grupoId → { itemId: qty }
  const [selecoes, setSelecoes] = useState<Record<string, Record<string, number>>>({})
  // removidos para INGREDIENTES: grupoId → Set(itemId) de itens REMOVIDOS
  const [removidos, setRemovidos] = useState<Record<string, Set<string>>>({})
  const [crossAdicionados, setCrossAdicionados] = useState<Record<string, boolean>>({})
  const [visible, setVisible] = useState(false)
  const [gruposInvalidos, setGruposInvalidos] = useState<string[]>([])

  const gruposIngredientes = useMemo(() => grupos.filter(g => g.tipo === 'INGREDIENTE'), [grupos])
  const gruposOpcionais = useMemo(() => grupos.filter(g => !g.tipo || g.tipo === 'OPCAO'), [grupos])

  // ─── cross-sell: usa upsells curados se definidos, senão auto-seleciona ──
  const crossSell = useMemo(() => {
    if (produto.upsells && Array.isArray(produto.upsells) && produto.upsells.length > 0) {
      return produtosDaLoja
        .filter(p => produto.upsells.includes(p.id) && p.ativo !== false)
        .slice(0, 6)
    }
    const outros = produtosDaLoja.filter(p => p.id !== produto.id && p.ativo !== false)
    const difCat = outros.filter(p => p.categoria_id !== produto.categoria_id)
    const mesmaCat = outros.filter(p => p.categoria_id === produto.categoria_id)
    return [...difCat, ...mesmaCat].slice(0, 6)
  }, [produtosDaLoja, produto.id, produto.categoria_id, produto.upsells])

  // ─── animação de entrada ───────────────────────────────────────────────────
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const id = requestAnimationFrame(() => setVisible(true))
    return () => {
      cancelAnimationFrame(id)
      document.body.style.overflow = ''
    }
  }, [])

  // ─── busca grupos opcionais do banco ──────────────────────────────────────
  useEffect(() => {
    fetch(`${API}/api/v1/produtos/${produto.id}/opcionais`)
      .then(async r => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({}))
          console.error('[ModalProduto] Erro ao buscar grupos:', r.status, err)
          return []
        }
        return r.json()
      })
      .then(data => {
        const lista = Array.isArray(data) ? data : []
        console.log('[ModalProduto] grupos recebidos:', lista)
        setGrupos(lista)
      })
      .catch(e => { console.error('[ModalProduto] fetch falhou:', e); setGrupos([]) })
      .finally(() => setCarregandoOp(false))
  }, [produto.id])

  // ─── fechar com animação de saída ─────────────────────────────────────────
  const handleClose = () => {
    setVisible(false)
    setTimeout(onClose, 320)
  }

  // ─── seleção única (radio) ────────────────────────────────────────────────
  const toggleSingle = (grupoId: string, itemId: string) => {
    setSelecoes(prev => ({
      ...prev,
      [grupoId]: prev[grupoId]?.[itemId] ? {} : { [itemId]: 1 },
    }))
    setGruposInvalidos(prev => prev.filter(id => id !== grupoId))
  }

  // ─── múltipla escolha (stepper) ───────────────────────────────────────────
  const handleMulti = (grupoId: string, itemId: string, delta: number) => {
    setSelecoes(prev => {
      const grupoAtual = prev[grupoId] || {}
      const qtdAtual = grupoAtual[itemId] || 0

      if (delta > 0) {
        const grupo = grupos.find(g => g.id === grupoId)
        const totalGrupo = Object.values(grupoAtual).reduce((a, b) => a + b, 0)
        if (grupo && totalGrupo >= grupo.max_escolhas) return prev
      }

      return {
        ...prev,
        [grupoId]: { ...grupoAtual, [itemId]: Math.max(0, qtdAtual + delta) },
      }
    })
    setGruposInvalidos(prev => prev.filter(id => id !== grupoId))
  }

  // ─── toggle ingrediente (checkbox: desmarcado = removido) ────────────────
  const toggleIngrediente = (grupoId: string, itemId: string) => {
    setRemovidos(prev => {
      const atual = new Set(prev[grupoId] || [])
      if (atual.has(itemId)) atual.delete(itemId)
      else atual.add(itemId)
      return { ...prev, [grupoId]: atual }
    })
  }

  // ─── preços calculados ────────────────────────────────────────────────────
  const valorOpcionais = gruposOpcionais.reduce((total, grupo) => {
    const sels = selecoes[grupo.id] || {}
    return total + grupo.itens_opcionais.reduce(
      (acc, item) => acc + item.preco_adicional * (sels[item.id] || 0),
      0
    )
  }, 0)

  const valorUnitario = precoBase + valorOpcionais
  const valorTotal = valorUnitario * quantidade

  // ─── validação dos grupos obrigatórios (apenas opcionais) ────────────────
  const validarGrupos = (): boolean => {
    const invalidos: string[] = []
    for (const grupo of gruposOpcionais) {
      if (grupo.min_escolhas > 0) {
        const total = Object.values(selecoes[grupo.id] || {}).reduce((a, b) => a + b, 0)
        if (total < grupo.min_escolhas) invalidos.push(grupo.id)
      }
    }
    setGruposInvalidos(invalidos)
    return invalidos.length === 0
  }

  // ─── adicionar ao carrinho ────────────────────────────────────────────────
  const handleAdicionarAoCarrinho = () => {
    if (!validarGrupos()) {
      document.getElementById(`grupo-${gruposInvalidos[0]}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    const detalhes: string[] = []

    // ingredientes removidos
    gruposIngredientes.forEach(grupo => {
      const removidosGrupo = removidos[grupo.id] || new Set()
      grupo.itens_opcionais.forEach(item => {
        if (removidosGrupo.has(item.id)) {
          detalhes.push(`Sem ${item.nome}`)
        }
      })
    })

    // opcionais selecionados
    gruposOpcionais.forEach(grupo => {
      const sels = selecoes[grupo.id] || {}
      grupo.itens_opcionais.forEach(item => {
        const qty = sels[item.id] || 0
        if (qty > 0) {
          detalhes.push(grupo.max_escolhas === 1 ? item.nome : `${qty}x ${item.nome}`)
        }
      })
    })

    adicionarItem({
      id: produto.id,
      nome: produto.nome,
      preco_venda: valorUnitario,
      preco_extra: valorOpcionais,
      imagem_url: produto.imagem_url || produto.foto_url || null,
      quantidade,
      observacoes: [...detalhes, observacao.trim()].filter(Boolean).join(' | '),
    })

    handleClose()
  }

  const handleAdicionarCross = (item: any) => {
    if (crossAdicionados[item.id]) return
    const preco =
      item.preco_promocional && item.preco_promocional > 0
        ? item.preco_promocional
        : item.preco_venda
    adicionarItem({
      id: item.id,
      nome: item.nome,
      preco_venda: preco,
      imagem_url: item.imagem_url || item.foto_url || null,
      quantidade: 1,
      observacoes: '',
    })
    setCrossAdicionados(prev => ({ ...prev, [item.id]: true }))
  }

  // ─── render ───────────────────────────────────────────────────────────────
  return (
    <>
      <style>{CSS}</style>
      <style>{`:root { --brand: var(--brand-primary, #FF6B00); }`}</style>

      <div className={`mp-overlay${visible ? ' open' : ''}`} onClick={handleClose}>
        <div
          className={`mp-sheet${visible ? ' open' : ''}`}
          onClick={e => e.stopPropagation()}
        >
          <div className="mp-handle" />

          {/* ── corpo rolável ──────────────────────────────────────────────── */}
          <div className="mp-body">

            {/* Foto do produto */}
            <div style={{ position: 'relative' }}>
              {produto.imagem_url || produto.foto_url ? (
                <img
                  src={produto.imagem_url || produto.foto_url}
                  alt={produto.nome}
                  className="mp-foto"
                  loading="lazy"
                />
              ) : (
                <div
                  className="mp-foto"
                  style={{
                    background: '#e5e5ea', display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    color: '#8e8e93', fontSize: 13, fontWeight: 600,
                    letterSpacing: '0.08em', textTransform: 'uppercase',
                  }}
                >
                  Sem foto
                </div>
              )}
              <button
                onClick={handleClose}
                style={{
                  position: 'absolute', top: 12, right: 12,
                  width: 32, height: 32, borderRadius: '50%',
                  background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)',
                  border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff',
                }}
              >
                <X size={16} strokeWidth={2.5} />
              </button>
            </div>

            {/* Info do produto */}
            <div style={{ padding: '16px 16px 4px' }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1c1c1e', margin: '0 0 6px' }}>
                {produto.nome}
              </h2>
              <p style={{ fontSize: 14, color: '#8e8e93', margin: '0 0 12px', lineHeight: 1.5 }}>
                {produto.descricao || 'Preparado com carinho e ingredientes selecionados.'}
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand)' }}>
                  {brl(precoBase)}
                </span>
                {produto.preco_promocional > 0 && (
                  <span style={{ fontSize: 14, color: '#8e8e93', textDecoration: 'line-through', fontWeight: 500 }}>
                    {brl(produto.preco_venda)}
                  </span>
                )}
              </div>
            </div>

            {/* ── Ingredientes (remover sem custo) ───────────────────────── */}
            {!carregandoOp && gruposIngredientes.map(grupo => {
              const removidosGrupo = removidos[grupo.id] || new Set()
              return (
                <div key={grupo.id}>
                  <div style={{ padding: '20px 16px 8px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <p className="mp-section-label" style={{ padding: 0, margin: 0 }}>{grupo.nome}</p>
                      <p style={{ fontSize: 12, color: '#8e8e93', margin: '4px 0 0' }}>Desmarque o que não quiser</p>
                    </div>
                    <span className="mp-badge optional">Opcional</span>
                  </div>
                  <div className="mp-card" style={{ margin: '0 16px' }}>
                    {grupo.itens_opcionais.map(item => {
                      const removido = removidosGrupo.has(item.id)
                      return (
                        <button
                          key={item.id}
                          className={`mp-adc-row mp-adc-btn${!removido ? ' selected' : ''}`}
                          onClick={() => toggleIngrediente(grupo.id, item.id)}
                        >
                          <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: removido ? '#8e8e93' : '#1c1c1e', textDecoration: removido ? 'line-through' : 'none' }}>
                            {item.nome}
                          </p>
                          <div className={`mp-radio${!removido ? ' checked' : ''}`} style={{ flexShrink: 0 }}>
                            {!removido && <Check size={13} strokeWidth={3} color="#fff" />}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {/* ── Grupos opcionais ──────────────────────────────────────────── */}
            {carregandoOp ? (
              /* Skeleton shimmer enquanto carrega */
              <div style={{ padding: '4px 0' }}>
                {[0, 1].map(i => (
                  <div key={i}>
                    <div style={{ padding: '20px 16px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div className="mp-skeleton" style={{ height: 14, width: 130 }} />
                      <div className="mp-skeleton" style={{ height: 22, width: 72, borderRadius: 20 }} />
                    </div>
                    <div className="mp-card" style={{ margin: '0 16px' }}>
                      {[0, 1, 2].map(j => (
                        <div key={j} className="mp-adc-row" style={{ cursor: 'default' }}>
                          <div>
                            <div className="mp-skeleton" style={{ height: 14, width: 140, marginBottom: 6 }} />
                            <div className="mp-skeleton" style={{ height: 12, width: 60 }} />
                          </div>
                          <div className="mp-skeleton" style={{ height: 32, width: 32, borderRadius: '50%' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : gruposOpcionais.map(grupo => {
              const sels = selecoes[grupo.id] || {}
              const totalSel = Object.values(sels).reduce((a, b) => a + b, 0)
              const isInvalido = gruposInvalidos.includes(grupo.id)
              const isSingle = grupo.max_escolhas === 1

              return (
                <div key={grupo.id} id={`grupo-${grupo.id}`}>
                  <div style={{
                    padding: '20px 16px 8px',
                    display: 'flex', alignItems: 'flex-start',
                    justifyContent: 'space-between', gap: 8,
                  }}>
                    <div>
                      <p className="mp-section-label" style={{ padding: 0, margin: 0 }}>
                        {grupo.nome}
                      </p>
                      {!isSingle && (
                        <p style={{ fontSize: 12, color: '#8e8e93', margin: '4px 0 0' }}>
                          Escolha até {grupo.max_escolhas}
                          {totalSel > 0 && ` • ${totalSel} selecionado${totalSel !== 1 ? 's' : ''}`}
                        </p>
                      )}
                    </div>
                    <span className={`mp-badge ${isInvalido ? 'error' : grupo.min_escolhas > 0 ? 'required' : 'optional'}`}>
                      {isInvalido ? '⚠ Obrigatório' : grupo.min_escolhas > 0 ? 'Obrigatório' : 'Opcional'}
                    </span>
                  </div>

                  <div className={`mp-card${isInvalido ? ' mp-card-error' : ''}`} style={{ margin: '0 16px' }}>
                    {grupo.itens_opcionais.map(item => {
                      const qty = sels[item.id] || 0
                      const selecionado = qty > 0

                      if (isSingle) {
                        return (
                          <button
                            key={item.id}
                            className={`mp-adc-row mp-adc-btn${selecionado ? ' selected' : ''}`}
                            onClick={() => toggleSingle(grupo.id, item.id)}
                          >
                            <div>
                              <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#1c1c1e' }}>
                                {item.nome}
                              </p>
                              {item.preco_adicional > 0 && (
                                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--brand)', fontWeight: 600 }}>
                                  + {brl(item.preco_adicional)}
                                </p>
                              )}
                            </div>
                            <div className={`mp-radio${selecionado ? ' checked' : ''}`}>
                              {selecionado && <Check size={13} strokeWidth={3} color="#fff" />}
                            </div>
                          </button>
                        )
                      }

                      const maxAtingido = totalSel >= grupo.max_escolhas

                      return (
                        <div key={item.id} className="mp-adc-row">
                          <div>
                            <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#1c1c1e' }}>
                              {item.nome}
                            </p>
                            {item.preco_adicional > 0 && (
                              <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--brand)', fontWeight: 600 }}>
                                + {brl(item.preco_adicional)}
                              </p>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {qty > 0 && (
                              <>
                                <button
                                  className="mp-step minus"
                                  onClick={() => handleMulti(grupo.id, item.id, -1)}
                                  aria-label={`Remover ${item.nome}`}
                                >
                                  <Minus size={14} strokeWidth={2.5} color="#1c1c1e" />
                                </button>
                                <span style={{ fontSize: 15, fontWeight: 700, color: '#1c1c1e', minWidth: 16, textAlign: 'center' }}>
                                  {qty}
                                </span>
                              </>
                            )}
                            <button
                              className="mp-step plus"
                              onClick={() => handleMulti(grupo.id, item.id, 1)}
                              disabled={maxAtingido && qty === 0}
                              aria-label={`Adicionar ${item.nome}`}
                            >
                              <Plus size={14} strokeWidth={2.5} color="#fff" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {/* ── Observação ────────────────────────────────────────────────── */}
            <p className="mp-section-label" style={{ paddingTop: grupos.length > 0 ? 24 : 20 }}>
              Alguma observação?
            </p>
            <div style={{ padding: '0 16px' }}>
              <textarea
                placeholder="Ex: Sem cebola, ponto da carne bem passado…"
                value={observacao}
                onChange={e => setObservacao(e.target.value)}
                rows={2}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#fff', border: '1.5px solid #e5e5ea',
                  borderRadius: 14, padding: '12px 14px',
                  fontSize: 14, color: '#1c1c1e', resize: 'none',
                  outline: 'none', fontFamily: 'inherit', lineHeight: 1.5,
                  transition: 'border-color 150ms',
                }}
                onFocus={e => (e.target.style.borderColor = 'var(--brand)')}
                onBlur={e => (e.target.style.borderColor = '#e5e5ea')}
              />
            </div>

            {/* ── Leve também (cross-sell com produtos reais da loja) ────────── */}
            {crossSell.length > 0 && (
              <>
                <p className="mp-section-label" style={{ paddingTop: 24 }}>Leve também</p>
                <div className="mp-cross-scroll">
                  {crossSell.map(item => {
                    const adicionado = crossAdicionados[item.id] || false
                    const preco =
                      item.preco_promocional && item.preco_promocional > 0
                        ? item.preco_promocional
                        : item.preco_venda
                    return (
                      <div key={item.id} className="cs-card">
                        <div style={{ height: 90, overflow: 'hidden', background: '#f2f2f7', flexShrink: 0 }}>
                          {item.imagem_url || item.foto_url ? (
                            <img
                              src={item.imagem_url || item.foto_url}
                              alt={item.nome}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              loading="lazy"
                            />
                          ) : (
                            <div style={{
                              width: '100%', height: '100%',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                              <span style={{ fontSize: 10, color: '#8e8e93', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                Sem foto
                              </span>
                            </div>
                          )}
                        </div>
                        <div style={{ padding: '8px 10px 4px', flex: 1 }}>
                          <p style={{
                            margin: 0, fontSize: 13, fontWeight: 600, color: '#1c1c1e',
                            lineHeight: 1.3,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          } as React.CSSProperties}>
                            {item.nome}
                          </p>
                          <p style={{ margin: '3px 0 0', fontSize: 13, fontWeight: 700, color: 'var(--brand)' }}>
                            {brl(preco)}
                          </p>
                        </div>
                        <button
                          onClick={() => handleAdicionarCross(item)}
                          className={`cs-btn ${adicionado ? 'added' : 'idle'}`}
                        >
                          {adicionado ? '✓ Adicionado' : '+ Adicionar'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            <div style={{ height: 8 }} />
          </div>

          {/* ── Footer fixo ────────────────────────────────────────────────── */}
          <div className="mp-footer">
            <div className="mp-qty-wrap">
              <button
                className="mp-qty-btn"
                onClick={() => setQuantidade(q => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
              >
                <Minus size={16} strokeWidth={2.5} />
              </button>
              <span className="mp-qty-num">{quantidade}</span>
              <button
                className="mp-qty-btn"
                onClick={() => setQuantidade(q => q + 1)}
                aria-label="Aumentar quantidade"
              >
                <Plus size={16} strokeWidth={2.5} />
              </button>
            </div>

            <button className="mp-cta" onClick={handleAdicionarAoCarrinho}>
              <span>Adicionar</span>
              <span style={{ fontWeight: 800 }}>{brl(valorTotal)}</span>
            </button>
          </div>

        </div>
      </div>
    </>
  )
}
