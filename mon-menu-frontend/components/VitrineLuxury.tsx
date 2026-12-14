'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ShoppingBag, X, Check, Minus, Plus, MapPin, Clock, Phone } from 'lucide-react'
import { useCartStore } from '@/store/cart'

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

interface Categoria { id: string; nome: string }
interface Props { loja: Loja; produtos: Produto[]; categorias: Categoria[] }

const fmt = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`

// ── Variant Drawer ─────────────────────────────────────────────────────────────

function VariantDrawer({ produto, gold, gold2, onClose, onAdd }: {
  produto: Produto; gold: string; gold2: string; onClose: () => void
  onAdd: (p: Produto, ct: string, q: number) => void
}) {
  const cores = (produto.cores_disponiveis || '').split(',').map(c => c.trim()).filter(Boolean)
  const tamanhos = (produto.tamanhos_disponiveis || '').split(',').map(t => t.trim()).filter(Boolean)
  const [corSel, setCorSel] = useState('')
  const [tamSel, setTamSel] = useState('')
  const [qtd, setQtd] = useState(1)
  const preco = produto.preco_promocional || produto.preco_venda
  const pode = (cores.length === 0 || corSel) && (tamanhos.length === 0 || tamSel)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#1a1a1a] border border-[#333] w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">
        <div className="relative h-52 bg-[#111]">
          {produto.imagem_url
            ? <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover opacity-90" onError={e => { e.currentTarget.style.display = 'none' }} />
            : <div className="w-full h-full flex items-center justify-center text-5xl">🖤</div>
          }
          <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center hover:bg-black/80 transition-colors" style={{ color: gold }}>
            <X className="w-4 h-4" />
          </button>
          {produto.preco_promocional && (
            <span className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase text-[#111]" style={{ background: gold2 }}>OFERTA</span>
          )}
        </div>
        <div className="p-5 space-y-4">
          <div>
            <h3 className="font-light tracking-[0.15em] uppercase text-[#f5f0e8] text-base">{produto.nome}</h3>
            {produto.descricao && <p className="text-xs text-[#888] mt-1 leading-relaxed">{produto.descricao}</p>}
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-light" style={{ color: gold }}>{fmt(preco)}</span>
              {produto.preco_promocional && <span className="text-sm text-[#555] line-through">{fmt(produto.preco_venda)}</span>}
            </div>
          </div>
          {cores.length > 0 && (
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#666] mb-2">Cor {!corSel && <span style={{ color: gold }}>— selecione</span>}</p>
              <div className="flex flex-wrap gap-2">
                {cores.map(c => (
                  <button key={c} onClick={() => setCorSel(corSel === c ? '' : c)}
                    className="px-3 py-1.5 text-xs tracking-widest uppercase border transition-all"
                    style={corSel === c ? { borderColor: gold, color: gold, background: gold + '18' } : { borderColor: '#333', color: '#888' }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tamanhos.length > 0 && (
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#666] mb-2">Tamanho {!tamSel && <span style={{ color: gold }}>— selecione</span>}</p>
              <div className="flex flex-wrap gap-2">
                {tamanhos.map(t => (
                  <button key={t} onClick={() => setTamSel(tamSel === t ? '' : t)}
                    className="min-w-[2.5rem] px-3 py-1.5 text-xs tracking-widest uppercase border text-center transition-all"
                    style={tamSel === t ? { borderColor: gold, color: gold, background: gold + '18' } : { borderColor: '#333', color: '#888' }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[10px] tracking-[0.2em] uppercase text-[#666]">Quantidade</span>
            <div className="flex items-center gap-3 border border-[#333]">
              <button onClick={() => setQtd(q => Math.max(1, q - 1))} className="w-9 h-9 flex items-center justify-center transition-colors" style={{ color: gold }}><Minus className="w-3 h-3" /></button>
              <span className="w-6 text-center text-sm font-light text-[#f5f0e8] tabular-nums">{qtd}</span>
              <button onClick={() => setQtd(q => q + 1)} className="w-9 h-9 flex items-center justify-center transition-colors" style={{ color: gold }}><Plus className="w-3 h-3" /></button>
            </div>
          </div>
          <button onClick={() => { if (pode) { onAdd(produto, [corSel, tamSel].filter(Boolean).join(' / '), qtd); onClose() } }}
            disabled={!pode}
            className="w-full py-4 text-sm tracking-[0.2em] uppercase font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: pode ? gold : '#333', color: pode ? '#111' : '#666' }}>
            <Check className="w-4 h-4" />
            {pode ? `Adicionar — ${fmt(preco * qtd)}` : 'Selecione as opções'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main ───────────────────────────────────────────────────────────────────────

export default function VitrineLuxury({ loja, produtos, categorias }: Props) {
  const gold = loja.cor_primaria || '#c9a96e'
  const gold2 = loja.cor_secundaria || '#8B6914'
  const waNum = (loja.whatsapp_dono || '').replace(/\D/g, '')
  const { itens, setLoja, adicionarItem, totalItens, valorTotal } = useCartStore()
  useEffect(() => { setLoja(loja.id) }, [loja.id, setLoja])

  const [catAtiva, setCatAtiva] = useState('Todos')
  const [drawer, setDrawer] = useState<Produto | null>(null)
  const pedidosAtivos = loja.pedidos_online_ativo !== false

  const filtrados = catAtiva === 'Todos'
    ? produtos
    : produtos.filter(p => categorias.find(c => c.id === p.categoria_id)?.nome === catAtiva)

  const qtdCarrinho = (id: string) => itens.filter(i => i.id === id).reduce((s, i) => s + i.quantidade, 0)

  const handleAdd = (p: Produto, ct: string, q: number) => {
    adicionarItem({ id: p.id, nome: p.nome, preco_venda: p.preco_promocional || p.preco_venda, imagem_url: p.imagem_url, quantidade: q, cor_tamanho: ct || undefined })
  }

  const totalItems = totalItens()
  const totalValue = valorTotal()

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-[#f5f0e8] font-sans">

      {/* NAV */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#0f0f0f]/95 backdrop-blur-xl border-b border-[#222]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {loja.logo_url
              ? <img src={loja.logo_url} alt="" className="w-8 h-8 object-cover" />
              : <span className="font-light tracking-[0.3em] uppercase text-sm" style={{ color: gold }}>{loja.nome.charAt(0)}</span>
            }
            <span className="tracking-[0.25em] uppercase text-sm font-light">{loja.nome}</span>
          </div>
          {!pedidosAtivos ? (
            <span className="text-xs tracking-widest uppercase text-[#555]">Pedidos suspensos</span>
          ) : totalItems > 0 ? (
            <Link href={`/${loja.slug}/carrinho`} className="flex items-center gap-2.5 px-5 py-2 text-xs tracking-[0.2em] uppercase transition-all" style={{ border: `1px solid ${gold}`, color: gold }}>
              <ShoppingBag className="w-3.5 h-3.5" />
              {totalItems} — {fmt(totalValue)}
            </Link>
          ) : (
            <a href="#colecao" className="text-xs tracking-[0.2em] uppercase text-[#888] hover:text-[#c9a96e] transition-colors">Coleção</a>
          )}
        </div>
      </header>

      {/* HERO */}
      <section className="relative pt-16 h-[70vh] sm:h-[80vh] overflow-hidden">
        {loja.banner_url
          ? <img src={loja.banner_url} alt="" className="absolute inset-0 w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />
          : <div className="absolute inset-0 bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a]" />
        }
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] via-[#0f0f0f]/40 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-8 sm:p-16">
          <p className="text-xs tracking-[0.4em] uppercase mb-3" style={{ color: gold }}>Coleção</p>
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extralight tracking-[0.1em] uppercase leading-none mb-6">{loja.nome}</h1>
          <a href="#colecao" className="inline-flex items-center gap-3 text-xs tracking-[0.3em] uppercase pb-1 hover:gap-5 transition-all" style={{ color: gold, borderBottom: `1px solid ${gold}` }}>
            Explorar Peças
          </a>
        </div>
      </section>

      {/* DIVIDER */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center gap-6">
          <div className="flex-1 h-px bg-[#222]" />
          <span className="text-[10px] tracking-[0.4em] uppercase text-[#555]">Coleção Atual</span>
          <div className="flex-1 h-px bg-[#222]" />
        </div>
      </div>

      {/* PRODUCTS */}
      <section id="colecao" className="max-w-6xl mx-auto px-6 pb-24">
        {/* Category Filter */}
        {categorias.length > 0 && (
          <div className="flex gap-6 mb-12 overflow-x-auto pb-2 scrollbar-none">
            {['Todos', ...categorias.map(c => c.nome)].map(cat => (
              <button key={cat} onClick={() => setCatAtiva(cat)}
                className="text-xs tracking-[0.25em] uppercase whitespace-nowrap transition-all pb-2 border-b"
                style={catAtiva === cat ? { color: gold, borderColor: gold } : { color: '#555', borderColor: 'transparent' }}>
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px bg-[#1a1a1a]">
          {filtrados.map(p => {
            const preco = p.preco_promocional || p.preco_venda
            const semEstoque = p.quantidade_estoque != null && p.quantidade_estoque <= 0
            const qtd = qtdCarrinho(p.id)
            return (
              <div key={p.id}
                className={`bg-[#0f0f0f] group relative overflow-hidden ${semEstoque || !pedidosAtivos ? 'opacity-50' : 'cursor-pointer'}`}
                onClick={() => pedidosAtivos && !semEstoque && setDrawer(p)}>
                {/* Image */}
                <div className="aspect-[3/4] bg-[#111] overflow-hidden">
                  {p.imagem_url
                    ? <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} />
                    : <div className="w-full h-full flex items-center justify-center text-4xl">🖤</div>
                  }
                  {semEstoque && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="text-[10px] tracking-[0.3em] uppercase text-[#888]">Esgotado</span></div>}
                  {p.preco_promocional && !semEstoque && <span className="absolute top-3 left-3 text-[9px] tracking-[0.2em] uppercase text-[#111] px-2 py-0.5 font-bold" style={{ background: gold2 }}>Oferta</span>}
                  {qtd > 0 && !semEstoque && pedidosAtivos && <div className="absolute top-3 right-3 w-5 h-5 text-[#111] text-[10px] font-black flex items-center justify-center" style={{ background: gold }}>{qtd}</div>}
                </div>
                {/* Info */}
                <div className="p-4">
                  <p className="text-[11px] tracking-[0.2em] uppercase text-[#888] truncate">{p.nome}</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-sm font-light" style={{ color: gold }}>{fmt(preco)}</span>
                    {p.preco_promocional && <span className="text-[10px] text-[#555] line-through">{fmt(p.preco_venda)}</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#1a1a1a] py-12 px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div>
            <p className="text-[10px] tracking-[0.4em] uppercase mb-3" style={{ color: gold }}>A Marca</p>
            <p className="text-sm font-light text-[#888] leading-relaxed">{loja.nome}</p>
            {loja.cidade_atendimento && <p className="text-xs text-[#555] mt-2">{loja.cidade_atendimento}</p>}
          </div>
          <div>
            <p className="text-[10px] tracking-[0.4em] uppercase mb-3" style={{ color: gold }}>Localização</p>
            {loja.endereco_completo && (
              <p className="text-xs text-[#888] flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-[#555]" />{loja.endereco_completo}
              </p>
            )}
          </div>
          <div>
            <p className="text-[10px] tracking-[0.4em] uppercase mb-3" style={{ color: gold }}>Contato</p>
            {loja.horario_funcionamento && (
              <p className="text-xs text-[#888] flex items-center gap-1.5 mb-2">
                <Clock className="w-3 h-3 text-[#555]" />{loja.horario_funcionamento}
              </p>
            )}
            {waNum && (
              <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer"
                className="text-xs text-[#888] flex items-center gap-1.5 transition-colors" style={{ '--hover': gold } as any}>
                <Phone className="w-3 h-3" />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-[#1a1a1a] text-center">
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#333]">© {new Date().getFullYear()} {loja.nome} · Powered by MonMenu</p>
        </div>
      </footer>

      {/* FLOATING CART */}
      {pedidosAtivos && totalItems > 0 && (
        <div className="fixed bottom-6 left-0 right-0 px-6 z-50 animate-in slide-in-from-bottom-4 duration-300">
          <Link href={`/${loja.slug}/carrinho`}
            className="max-w-md mx-auto flex justify-between items-center px-6 py-4 text-[#111] shadow-2xl active:scale-95 transition-all"
            style={{ background: gold }}>
            <div>
              <p className="text-[9px] tracking-[0.3em] uppercase font-bold mb-0.5">{totalItems} {totalItems === 1 ? 'peça' : 'peças'}</p>
              <p className="text-base font-light">{fmt(totalValue)}</p>
            </div>
            <span className="text-[10px] tracking-[0.3em] uppercase font-bold">Ver Pedido →</span>
          </Link>
        </div>
      )}

      {/* WHATSAPP */}
      {waNum && (
        <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer"
          className="fixed z-50 w-12 h-12 rounded-none flex items-center justify-center shadow-xl transition-all hover:scale-110 active:scale-95"
          style={{ background: 'linear-gradient(135deg,#25d366,#128c7e)', bottom: pedidosAtivos && totalItems > 0 ? '5.5rem' : '1.5rem', right: '1.5rem' }}>
          <svg viewBox="0 0 24 24" fill="white" className="w-6 h-6"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        </a>
      )}

      {drawer && <VariantDrawer produto={drawer} gold={gold} gold2={gold2} onClose={() => setDrawer(null)} onAdd={handleAdd} />}
    </div>
  )
}
