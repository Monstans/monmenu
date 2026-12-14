'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ShoppingCart, Minus, Plus, X, Check, ChevronRight, MapPin, Clock, Phone } from 'lucide-react'
import { useCartStore } from '@/store/cart'
import { useEffect } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────────

interface Loja {
  id: string
  slug: string
  nome: string
  cor_primaria: string
  cor_secundaria?: string | null
  logo_url?: string
  banner_url?: string
  whatsapp_dono?: string
  endereco_completo?: string
  cidade_atendimento?: string
  horario_funcionamento?: string
  pedidos_online_ativo?: boolean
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
  quantidade_estoque?: number | null
  cores_disponiveis?: string | null
  tamanhos_disponiveis?: string | null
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

// ── Variant Drawer ─────────────────────────────────────────────────────────────

interface VariantDrawerProps {
  produto: Produto
  brand: string
  onClose: () => void
  onAdd: (produto: Produto, corTamanho: string, qtd: number) => void
}

function VariantDrawer({ produto, brand, onClose, onAdd }: VariantDrawerProps) {
  const cores = (produto.cores_disponiveis || '').split(',').map(c => c.trim()).filter(Boolean)
  const tamanhos = (produto.tamanhos_disponiveis || '').split(',').map(t => t.trim()).filter(Boolean)

  const [corSel, setCorSel] = useState('')
  const [tamSel, setTamSel] = useState('')
  const [qtd, setQtd] = useState(1)
  const preco = produto.preco_promocional || produto.preco_venda

  const corTamanho = [corSel, tamSel].filter(Boolean).join(' / ')

  const podeAdicionar = (cores.length === 0 || corSel) && (tamanhos.length === 0 || tamSel)

  const handleAdd = () => {
    if (!podeAdicionar) return
    onAdd(produto, corTamanho, qtd)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">

        {/* Product preview */}
        <div className="relative h-44 bg-zinc-100">
          {produto.imagem_url ? (
            <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover"
              onError={e => { e.currentTarget.style.display = 'none' }} />
          ) : (
            <div className="w-full h-full flex items-center justify-center" style={{ background: `${brand}15` }}>
              <span className="text-5xl">👗</span>
            </div>
          )}
          <button onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 bg-black/40 rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <h3 className="font-black text-zinc-900 text-lg leading-tight">{produto.nome}</h3>
            {produto.descricao && <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{produto.descricao}</p>}
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black" style={{ color: brand }}>{fmtPreco(preco)}</span>
              {produto.preco_promocional && (
                <span className="text-sm text-zinc-400 line-through">{fmtPreco(produto.preco_venda)}</span>
              )}
            </div>
          </div>

          {/* Cores */}
          {cores.length > 0 && (
            <div>
              <label className="block text-xs font-black text-zinc-500 uppercase tracking-widest mb-2">
                Cor {!corSel && <span className="text-red-400 font-normal normal-case tracking-normal ml-1">— selecione</span>}
              </label>
              <div className="flex flex-wrap gap-2">
                {cores.map(cor => (
                  <button
                    key={cor}
                    type="button"
                    onClick={() => setCorSel(corSel === cor ? '' : cor)}
                    className="px-3 py-1.5 rounded-xl border-2 text-sm font-bold transition-all"
                    style={corSel === cor
                      ? { borderColor: brand, background: `${brand}15`, color: brand }
                      : { borderColor: '#e4e4e7', background: '#fafafa', color: '#52525b' }}
                  >
                    {cor}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tamanhos */}
          {tamanhos.length > 0 && (
            <div>
              <label className="block text-xs font-black text-zinc-500 uppercase tracking-widest mb-2">
                Tamanho {!tamSel && <span className="text-red-400 font-normal normal-case tracking-normal ml-1">— selecione</span>}
              </label>
              <div className="flex flex-wrap gap-2">
                {tamanhos.map(tam => (
                  <button
                    key={tam}
                    type="button"
                    onClick={() => setTamSel(tamSel === tam ? '' : tam)}
                    className="px-3 py-1.5 rounded-xl border-2 text-sm font-bold transition-all min-w-[3rem] text-center"
                    style={tamSel === tam
                      ? { borderColor: brand, background: `${brand}15`, color: brand }
                      : { borderColor: '#e4e4e7', background: '#fafafa', color: '#52525b' }}
                  >
                    {tam}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-zinc-700">Quantidade</span>
            <div className="flex items-center gap-3 border-2 rounded-2xl overflow-hidden" style={{ borderColor: brand }}>
              <button onClick={() => setQtd(q => Math.max(1, q - 1))}
                className="w-10 h-10 flex items-center justify-center font-black transition-colors hover:opacity-80"
                style={{ background: brand, color: '#fff' }}>
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-black text-lg tabular-nums" style={{ color: brand }}>{qtd}</span>
              <button onClick={() => setQtd(q => q + 1)}
                className="w-10 h-10 flex items-center justify-center font-black transition-colors hover:opacity-80"
                style={{ background: brand, color: '#fff' }}>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Add button */}
          <button
            onClick={handleAdd}
            disabled={!podeAdicionar}
            className="w-full py-4 rounded-2xl text-white font-black text-base transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: brand }}
          >
            <Check className="w-5 h-5" />
            {podeAdicionar
              ? `Adicionar ao carrinho · ${fmtPreco(preco * qtd)}`
              : 'Selecione as opções acima'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function VitrineMinimal({ loja, produtos, categorias }: Props) {
  const brand = loja.cor_primaria || '#18181b'
  const brand2 = loja.cor_secundaria || '#71717a'
  const waNum = (loja.whatsapp_dono || '').replace(/\D/g, '')

  const { itens, setLoja, adicionarItem, removerItem, alterarQuantidade, totalItens, valorTotal } =
    useCartStore()

  useEffect(() => { setLoja(loja.id) }, [loja.id, setLoja])

  const [catAtiva, setCatAtiva] = useState('Todos')
  const [produtoDrawer, setProdutoDrawer] = useState<Produto | null>(null)

  const produtosFiltrados =
    catAtiva === 'Todos'
      ? produtos
      : produtos.filter(p => {
          const cat = categorias.find(c => c.id === p.categoria_id)
          return cat?.nome === catAtiva
        })

  // Quantity helpers (sums across all variants of same product)
  const qtdNoCarrinho = (produtoId: string) =>
    itens.filter(i => i.id === produtoId).reduce((s, i) => s + i.quantidade, 0)

  const handleAdd = (produto: Produto, corTamanho: string, qtd: number) => {
    const preco = produto.preco_promocional || produto.preco_venda
    adicionarItem({
      id: produto.id,
      nome: produto.nome,
      preco_venda: preco,
      imagem_url: produto.imagem_url,
      quantidade: qtd,
      cor_tamanho: corTamanho || undefined,
    })
  }

  const totalItensCarrinho = totalItens()
  const totalValorCarrinho = valorTotal()
  const pedidosAtivos = loja.pedidos_online_ativo !== false

  return (
    <div className="min-h-screen bg-zinc-50 font-sans">

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-zinc-100 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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

          {!pedidosAtivos ? (
            <span className="flex-shrink-0 px-4 py-2 rounded-xl text-sm font-bold bg-zinc-100 text-zinc-500">
              Pedidos suspensos
            </span>
          ) : totalItensCarrinho > 0 ? (
            <Link
              href={`/${loja.slug}/carrinho`}
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90"
              style={{ background: brand }}
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="font-black">{totalItensCarrinho}</span>
              <span className="hidden xs:inline">{fmtPreco(totalValorCarrinho)}</span>
            </Link>
          ) : (
            <a
              href="#produtos"
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90"
              style={{ background: brand }}
            >
              <span>Ver Coleção</span>
            </a>
          )}
        </div>
      </header>

      {/* ── HERO ───────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="h-44 sm:h-56 w-full relative">
          {loja.banner_url ? (
            <img
              src={loja.banner_url}
              alt=""
              className="w-full h-full object-cover"
              onError={e => {
                e.currentTarget.style.display = 'none'
                if (e.currentTarget.parentElement)
                  e.currentTarget.parentElement.style.background = `linear-gradient(135deg, ${brand}30, ${brand}10)`
              }}
            />
          ) : (
            <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${brand}30 0%, ${brand}08 100%)` }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 -mt-14 pb-8">
          <div className="bg-white rounded-2xl shadow-lg p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div
              className="w-20 h-20 rounded-2xl flex-shrink-0 overflow-hidden border-4 border-white shadow-md flex items-center justify-center text-white text-2xl font-black self-start"
              style={{ background: brand }}
            >
              {loja.logo_url
                ? <img src={loja.logo_url} alt="" className="w-full h-full object-cover" />
                : loja.nome.charAt(0).toUpperCase()}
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
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500">
                  <MapPin className="w-3.5 h-3.5" />Retirada na loja
                </span>
              </div>
            </div>
            <a
              href="#produtos"
              className="flex-shrink-0 px-6 py-2.5 rounded-xl text-white text-sm font-bold shadow-md transition-all active:scale-95 hover:opacity-90 self-start sm:self-center"
              style={{ background: brand }}
            >
              Ver Coleção
            </a>
          </div>
        </div>
      </section>

      {/* ── PRODUCTS ───────────────────────────────────────────────────────── */}
      <section id="produtos" className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <h2 className="text-xl font-black text-zinc-900 mb-5">Coleção</h2>

        {/* Category filter */}
        {categorias.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-6">
            {['Todos', ...categorias.map(c => c.nome)].map(cat => (
              <button
                key={cat}
                onClick={() => setCatAtiva(cat)}
                className="px-4 py-1.5 rounded-full text-sm font-bold transition-all"
                style={catAtiva === cat
                  ? { background: brand, color: '#fff' }
                  : { background: brand2 + '18', color: brand2 }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {produtosFiltrados.map(produto => {
            const preco = produto.preco_promocional || produto.preco_venda
            const temPromo = Boolean(produto.preco_promocional)
            const qtd = qtdNoCarrinho(produto.id)
            const semEstoque = produto.quantidade_estoque != null && produto.quantidade_estoque <= 0

            return (
              <div
                key={produto.id}
                className={`bg-white rounded-2xl overflow-hidden border flex flex-col transition-all ${
                  semEstoque || !pedidosAtivos ? 'opacity-60' : 'hover:shadow-lg cursor-pointer'
                }`}
                style={qtd > 0 ? { borderColor: brand, boxShadow: `0 0 0 2px ${brand}30` } : { borderColor: '#f4f4f5' }}
                onClick={() => pedidosAtivos && !semEstoque && setProdutoDrawer(produto)}
              >
                {/* Image */}
                <div className="h-48 sm:h-56 bg-zinc-100 relative overflow-hidden">
                  {produto.imagem_url ? (
                    <img
                      src={produto.imagem_url}
                      alt={produto.nome}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                      loading="lazy"
                      onError={e => { e.currentTarget.style.display = 'none' }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl">👗</div>
                  )}
                  {temPromo && (
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black text-white"
                      style={{ background: brand }}
                    >
                      OFERTA
                    </span>
                  )}
                  {semEstoque && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <span className="bg-black/60 text-white text-xs font-black px-3 py-1 rounded-full">Esgotado</span>
                    </div>
                  )}
                  {qtd > 0 && !semEstoque && (
                    <div
                      className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-black"
                      style={{ background: brand }}
                    >
                      {qtd}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-3 flex flex-col flex-1">
                  <p className="font-bold text-zinc-900 text-sm leading-tight line-clamp-2 mb-1">{produto.nome}</p>
                  {produto.descricao && (
                    <p className="text-[11px] text-zinc-400 line-clamp-2 mb-2 flex-1">{produto.descricao}</p>
                  )}
                  <div className="flex items-center justify-between mt-auto pt-1">
                    <div>
                      <span className="font-black text-sm" style={{ color: brand }}>{fmtPreco(preco)}</span>
                      {temPromo && (
                        <span className="block text-[10px] text-zinc-400 line-through">{fmtPreco(produto.preco_venda)}</span>
                      )}
                    </div>
                    {!semEstoque && pedidosAtivos && (
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-sm flex-shrink-0"
                        style={{ background: brand }}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    )}
                  </div>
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

      {/* ── FOOTER ─────────────────────────────────────────────────────────── */}
      <footer className="bg-zinc-900 text-zinc-400 pt-10 pb-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 gap-8 pb-10">
          <div>
            <div className="flex items-center gap-2 mb-3">
              {loja.logo_url ? (
                <img src={loja.logo_url} alt="" className="w-8 h-8 rounded-lg object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm" style={{ background: brand }}>
                  {loja.nome.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="font-black text-white">{loja.nome}</span>
            </div>
            {loja.cidade_atendimento && <p className="text-sm">{loja.cidade_atendimento}</p>}
            {loja.endereco_completo && (
              <p className="text-sm mt-1 flex items-start gap-1.5">
                <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />{loja.endereco_completo}
              </p>
            )}
          </div>
          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">Contato</h4>
            {loja.horario_funcionamento && (
              <p className="text-sm mb-2 flex items-center gap-1.5">
                <Clock className="w-4 h-4 flex-shrink-0" />{loja.horario_funcionamento}
              </p>
            )}
            {waNum && (
              <a
                href={`https://wa.me/${waNum}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 flex-shrink-0" />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="border-t border-zinc-800 py-5 text-center text-xs px-4">
          © {new Date().getFullYear()} {loja.nome}. Powered by <span className="font-bold text-zinc-300">Mon Menu</span>.
        </div>
      </footer>

      {/* ── FLOATING CART ──────────────────────────────────────────────────── */}
      {pedidosAtivos && totalItensCarrinho > 0 && (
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
              <span className="font-extrabold text-lg mt-0.5">{fmtPreco(totalValorCarrinho)}</span>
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

      {/* ── WHATSAPP FLOAT ─────────────────────────────────────────────────── */}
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

      {/* ── VARIANT DRAWER ─────────────────────────────────────────────────── */}
      {produtoDrawer && (
        <VariantDrawer
          produto={produtoDrawer}
          brand={brand}
          onClose={() => setProdutoDrawer(null)}
          onAdd={handleAdd}
        />
      )}

    </div>
  )
}
