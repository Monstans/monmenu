'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ShoppingBag, MapPin, Clock, Phone, Minus, Plus, ShoppingCart } from 'lucide-react'
import { useCartStore } from '@/store/cart'

// ── Types ──────────────────────────────────────────────────────────────────────

interface Loja {
  id: string
  slug: string
  nome: string
  cor_primaria: string
  logo_url?: string
  banner_url?: string
  whatsapp_dono?: string
  endereco_completo?: string
  cidade_atendimento?: string
  horario_funcionamento?: string
  taxa_entrega_fixa?: number
  scheduling_mode?: string
  scheduling_config?: unknown
  max_orders_per_slot?: number
}

interface Produto {
  id: string
  nome: string
  descricao?: string
  imagem_url?: string
  preco_venda: number
  preco_promocional?: number
  categoria_id?: string
  ativo: boolean
  prazo_producao_dias?: number | null
}

interface Categoria {
  id: string
  nome: string
}

interface Props {
  loja: Loja
  produtos: Produto[]
  categorias: Categoria[]
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const fmtPreco = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`

// ── Component ──────────────────────────────────────────────────────────────────

export default function LandingPageStore({ loja, produtos, categorias }: Props) {
  const brand = loja.cor_primaria || '#7c3aed'
  const waNum = (loja.whatsapp_dono || '').replace(/\D/g, '')

  const { itens, setLoja, adicionarItem, removerItem, alterarQuantidade, totalItens, valorTotal } =
    useCartStore()

  // Garante que o carrinho está associado a esta loja
  useEffect(() => {
    setLoja(loja.id)
  }, [loja.id, setLoja])

  // ── Category filter ──────────────────────────────────────────────────────────
  const [catAtiva, setCatAtiva] = useState('Todos')

  const produtosFiltrados =
    catAtiva === 'Todos'
      ? produtos
      : produtos.filter(p => {
          const cat = categorias.find(c => c.id === p.categoria_id)
          return cat?.nome === catAtiva
        })

  // ── Cart helpers ─────────────────────────────────────────────────────────────
  const qtdNoCarrinho = (produtoId: string) => {
    const item = itens.find(i => i.id === produtoId)
    return item?.quantidade ?? 0
  }

  const cartItemId = (produtoId: string) => itens.find(i => i.id === produtoId)?.cartItemId

  const adicionar = (produto: Produto) => {
    const preco = produto.preco_promocional || produto.preco_venda
    adicionarItem({
      id: produto.id,
      nome: produto.nome,
      preco_venda: preco,
      imagem_url: produto.imagem_url,
      quantidade: 1,
      prazo_producao_dias: produto.prazo_producao_dias,
    })
  }

  const decrementar = (produto: Produto) => {
    const cid = cartItemId(produto.id)
    if (!cid) return
    const qtd = qtdNoCarrinho(produto.id)
    if (qtd <= 1) removerItem(cid)
    else alterarQuantidade(cid, qtd - 1)
  }

  const incrementar = (produto: Produto) => {
    const cid = cartItemId(produto.id)
    if (!cid) {
      adicionar(produto)
    } else {
      alterarQuantidade(cid, qtdNoCarrinho(produto.id) + 1)
    }
  }

  const totalItensCarrinho = totalItens()
  const totalValorCarrinho = valorTotal()

  // ── Main render ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-zinc-50 font-sans">

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-zinc-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">

          <div className="flex items-center gap-3 min-w-0">
            {loja.logo_url ? (
              <img src={loja.logo_url} alt={loja.nome} className="w-9 h-9 rounded-xl object-cover flex-shrink-0" />
            ) : (
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-sm flex-shrink-0"
                style={{ background: brand }}
              >
                {loja.nome.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="font-black text-zinc-900 text-sm sm:text-base truncate">{loja.nome}</span>
          </div>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-semibold text-zinc-500">
            <a href="#produtos" className="hover:text-zinc-900 transition-colors">Produtos</a>
          </nav>

          {totalItensCarrinho > 0 ? (
            <Link
              href={`/${loja.slug}/carrinho`}
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90"
              style={{ background: brand }}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{totalItensCarrinho}</span>
              <span className="hidden xs:inline font-black">
                {fmtPreco(totalValorCarrinho)}
              </span>
            </Link>
          ) : (
            <a
              href="#produtos"
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90"
              style={{ background: brand }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden xs:inline">Ver Produtos</span>
            </a>
          )}
        </div>
      </header>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="h-44 sm:h-60 w-full relative">
          {loja.banner_url ? (
            <img
              src={loja.banner_url}
              alt=""
              className="w-full h-full object-cover"
              onError={e => {
                const t = e.currentTarget
                t.onerror = null
                t.style.display = 'none'
                if (t.parentElement) {
                  t.parentElement.style.background = `linear-gradient(135deg, ${brand}25 0%, ${brand}08 100%)`
                }
              }}
            />
          ) : (
            <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${brand}25 0%, ${brand}08 100%)` }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 -mt-14 pb-8">
          <div className="bg-white rounded-2xl shadow-lg p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div
              className="w-20 h-20 rounded-2xl flex-shrink-0 flex items-center justify-center text-white text-2xl font-black overflow-hidden border-4 border-white shadow-md self-start"
              style={{ background: brand }}
            >
              {loja.logo_url
                ? <img src={loja.logo_url} alt="" className="w-full h-full object-cover" />
                : loja.nome.charAt(0).toUpperCase()
              }
            </div>

            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-zinc-900 leading-tight">{loja.nome}</h1>
              <div className="flex flex-wrap gap-3 mt-2">
                {loja.cidade_atendimento && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500">
                    <MapPin className="w-3.5 h-3.5" />{loja.cidade_atendimento}
                  </span>
                )}
                {loja.horario_funcionamento && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500">
                    <Clock className="w-3.5 h-3.5" />{loja.horario_funcionamento}
                  </span>
                )}
              </div>
            </div>

            <a
              href="#produtos"
              className="flex-shrink-0 px-6 py-2.5 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90 self-start sm:self-center"
              style={{ background: brand }}
            >
              Ver Produtos
            </a>
          </div>
        </div>
      </section>

      {/* ── PRODUCTS ──────────────────────────────────────────────────────── */}
      <section id="produtos" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <h2 className="text-xl font-black text-zinc-900 mb-5">Nossos Produtos</h2>

        {/* Category filter */}
        {categorias.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-6">
            {['Todos', ...categorias.map(c => c.nome)].map(cat => (
              <button
                key={cat}
                onClick={() => setCatAtiva(cat)}
                className="px-4 py-1.5 rounded-full text-sm font-bold transition-all"
                style={
                  catAtiva === cat
                    ? { background: brand, color: '#fff' }
                    : { background: '#f4f4f5', color: '#71717a' }
                }
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {produtosFiltrados.map(produto => {
            const preco    = produto.preco_promocional || produto.preco_venda
            const temPromo = Boolean(produto.preco_promocional)
            const qtd      = qtdNoCarrinho(produto.id)

            return (
              <div
                key={produto.id}
                className="bg-white rounded-2xl overflow-hidden text-left transition-all hover:shadow-lg border flex flex-col"
                style={
                  qtd > 0
                    ? { borderColor: brand, boxShadow: `0 0 0 2px ${brand}30` }
                    : { borderColor: '#f4f4f5' }
                }
              >
                {/* Imagem */}
                <div className="h-36 bg-zinc-50 relative overflow-hidden flex-shrink-0">
                  {produto.imagem_url ? (
                    <img
                      src={produto.imagem_url}
                      alt={produto.nome}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={e => {
                        const t = e.currentTarget
                        t.onerror = null
                        t.style.display = 'none'
                        t.parentElement!.insertAdjacentHTML('beforeend',
                          `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${brand}10"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="${brand}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:.2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></div>`
                        )
                      }}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ background: `${brand}10` }}
                    >
                      <ShoppingBag className="w-8 h-8 opacity-20" style={{ color: brand }} />
                    </div>
                  )}

                  {temPromo && (
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black text-white"
                      style={{ background: brand }}
                    >
                      OFERTA
                    </span>
                  )}
                </div>

                {/* Info */}
                <div className="p-3 flex flex-col flex-1">
                  <p className="font-bold text-zinc-900 text-sm leading-tight line-clamp-2 mb-1">{produto.nome}</p>
                  {produto.descricao && (
                    <p className="text-[11px] text-zinc-400 line-clamp-2 mb-1 flex-1">{produto.descricao}</p>
                  )}
                  {produto.prazo_producao_dias != null && produto.prazo_producao_dias > 0 && (
                    <p className="text-[10px] font-bold text-amber-600 mb-1.5 flex items-center gap-1">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      Prazo: {produto.prazo_producao_dias} dia{produto.prazo_producao_dias > 1 ? 's' : ''}
                    </p>
                  )}
                  <div className="flex items-baseline gap-1.5 mb-3">
                    <span className="font-black text-base" style={{ color: brand }}>{fmtPreco(preco)}</span>
                    {temPromo && (
                      <span className="text-[11px] text-zinc-400 line-through">{fmtPreco(produto.preco_venda)}</span>
                    )}
                  </div>

                  {/* Cart controls */}
                  {qtd === 0 ? (
                    <button
                      onClick={() => adicionar(produto)}
                      className="w-full py-1.5 rounded-xl text-white text-xs font-bold transition-all active:scale-95 hover:opacity-90"
                      style={{ background: brand }}
                    >
                      Adicionar
                    </button>
                  ) : (
                    <div
                      className="flex items-center justify-between rounded-xl overflow-hidden border"
                      style={{ borderColor: brand }}
                    >
                      <button
                        onClick={() => decrementar(produto)}
                        className="flex-1 py-1.5 flex items-center justify-center text-white font-black transition-all hover:opacity-80"
                        style={{ background: brand }}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="flex-1 text-center text-sm font-black tabular-nums" style={{ color: brand }}>
                        {qtd}
                      </span>
                      <button
                        onClick={() => incrementar(produto)}
                        className="flex-1 py-1.5 flex items-center justify-center text-white font-black transition-all hover:opacity-80"
                        style={{ background: brand }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {produtosFiltrados.length === 0 && (
            <div className="col-span-full py-12 text-center text-zinc-400 font-medium text-sm">
              Nenhum produto nesta categoria.
            </div>
          )}
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────────────────── */}
      <footer className="bg-zinc-900 text-zinc-400 pt-10 pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-3 gap-8 pb-10">
          <div>
            <div className="flex items-center gap-2 mb-3">
              {loja.logo_url ? (
                <img src={loja.logo_url} alt="" className="w-8 h-8 rounded-lg object-cover" />
              ) : (
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm"
                  style={{ background: brand }}
                >
                  {loja.nome.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="font-black text-white">{loja.nome}</span>
            </div>
            {loja.cidade_atendimento && (
              <p className="text-sm">{loja.cidade_atendimento}</p>
            )}
          </div>

          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">Horário</h4>
            <p className="text-sm leading-relaxed">
              {loja.horario_funcionamento || 'Consulte nosso WhatsApp'}
            </p>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">Contato</h4>
            <div className="space-y-2 text-sm">
              {loja.endereco_completo && (
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{loja.endereco_completo}</span>
                </div>
              )}
              {waNum && (
                <a
                  href={`https://wa.me/${waNum}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-white transition-colors"
                >
                  <Phone className="w-4 h-4 flex-shrink-0" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800 py-5 text-center text-xs px-4">
          © {new Date().getFullYear()} {loja.nome}. Powered by{' '}
          <span className="font-bold text-zinc-300">Mon Menu</span>.
        </div>
      </footer>

      {/* ── FLOATING CART ─────────────────────────────────────────────────── */}
      {totalItensCarrinho > 0 && (
        <div className="fixed bottom-6 left-0 right-0 px-4 z-50 animate-in slide-in-from-bottom-4 fade-in duration-300">
          <Link
            href={`/${loja.slug}/carrinho`}
            className="max-w-md mx-auto flex justify-between items-center p-4 rounded-2xl text-white shadow-2xl active:scale-95 transition-transform"
            style={{ background: brand }}
          >
            <div className="flex flex-col">
              <span className="font-bold text-xs bg-white/20 w-max px-2 py-0.5 rounded-md uppercase tracking-wider">
                {totalItensCarrinho} {totalItensCarrinho === 1 ? 'item' : 'itens'}
              </span>
              <span className="font-extrabold text-lg mt-0.5">
                {fmtPreco(totalValorCarrinho)}
              </span>
            </div>
            <div className="font-bold text-sm flex items-center gap-2 uppercase tracking-wide">
              Ver Pedido
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
              </svg>
            </div>
          </Link>
        </div>
      )}

      {/* ── WHATSAPP FLOAT ────────────────────────────────────────────────── */}
      {waNum && (
        <a
          href={`https://wa.me/${waNum}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Fale conosco no WhatsApp"
          className="fixed z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all hover:scale-110 active:scale-95"
          style={{
            background: 'linear-gradient(135deg, #25d366, #128c7e)',
            bottom: totalItensCarrinho > 0 ? '5.5rem' : '1.5rem',
            right: '1.5rem',
          }}
        >
          <svg viewBox="0 0 24 24" fill="white" className="w-7 h-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
        </a>
      )}

    </div>
  )
}
