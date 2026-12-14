'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ShoppingBag, X, Check, Minus, Plus, MapPin, Clock, Phone, Heart } from 'lucide-react'
import { useCartStore } from '@/store/cart'

interface Loja {
  id: string; slug: string; nome: string; cor_primaria: string; cor_secundaria?: string | null
  logo_url?: string; banner_url?: string; whatsapp_dono?: string
  endereco_completo?: string; cidade_atendimento?: string; horario_funcionamento?: string
  pedidos_online_ativo?: boolean
}
interface Produto {
  id: string; nome: string; descricao?: string; imagem_url?: string
  preco_venda: number; preco_promocional?: number; categoria_id?: string
  ativo: boolean; quantidade_estoque?: number | null
  cores_disponiveis?: string | null; tamanhos_disponiveis?: string | null
}
interface Categoria { id: string; nome: string }
interface Props { loja: Loja; produtos: Produto[]; categorias: Categoria[] }

const fmt = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`

function VariantDrawer({ produto, brand, onClose, onAdd }: {
  produto: Produto; brand: string; onClose: () => void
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
      <div className="absolute inset-0 bg-[#f5e6e8]/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-sm rounded-t-[2.5rem] sm:rounded-[2rem] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300 border border-[#f0d5d8]">
        <div className="relative h-52">
          {produto.imagem_url
            ? <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />
            : <div className="w-full h-full flex items-center justify-center text-5xl bg-[#fdf5f6]">🌸</div>
          }
          <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 bg-white/80 rounded-full flex items-center justify-center text-[#c4788a] shadow-sm hover:bg-white transition-colors">
            <X className="w-4 h-4" />
          </button>
          {produto.preco_promocional && (
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider text-white" style={{ background: brand }}>♡ Oferta</span>
          )}
        </div>
        <div className="p-5 space-y-4">
          <div>
            <h3 className="font-semibold text-[#4a3540] text-base tracking-wide">{produto.nome}</h3>
            {produto.descricao && <p className="text-xs text-[#b09aa0] mt-1 leading-relaxed">{produto.descricao}</p>}
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-semibold" style={{ color: brand }}>{fmt(preco)}</span>
              {produto.preco_promocional && <span className="text-sm text-[#c4b0b5] line-through">{fmt(produto.preco_venda)}</span>}
            </div>
          </div>
          {cores.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold tracking-widest uppercase text-[#b09aa0] mb-2">Cor {!corSel && <span style={{ color: brand }}>— escolha</span>}</p>
              <div className="flex flex-wrap gap-2">
                {cores.map(c => (
                  <button key={c} onClick={() => setCorSel(corSel === c ? '' : c)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all"
                    style={corSel === c ? { borderColor: brand, background: brand + '15', color: brand } : { borderColor: '#f0d5d8', background: '#fdf5f6', color: '#9a7a82' }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tamanhos.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold tracking-widest uppercase text-[#b09aa0] mb-2">Tamanho {!tamSel && <span style={{ color: brand }}>— escolha</span>}</p>
              <div className="flex flex-wrap gap-2">
                {tamanhos.map(t => (
                  <button key={t} onClick={() => setTamSel(tamSel === t ? '' : t)}
                    className="min-w-[3rem] px-3 py-1.5 rounded-full text-xs font-semibold border-2 text-center transition-all"
                    style={tamSel === t ? { borderColor: brand, background: brand + '15', color: brand } : { borderColor: '#f0d5d8', background: '#fdf5f6', color: '#9a7a82' }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#b09aa0] tracking-wider uppercase">Quantidade</span>
            <div className="flex items-center gap-2 border-2 rounded-full overflow-hidden px-1" style={{ borderColor: brand }}>
              <button onClick={() => setQtd(q => Math.max(1, q - 1))} className="w-8 h-8 flex items-center justify-center transition-colors hover:opacity-70" style={{ color: brand }}><Minus className="w-3 h-3" /></button>
              <span className="w-5 text-center text-sm font-semibold tabular-nums" style={{ color: brand }}>{qtd}</span>
              <button onClick={() => setQtd(q => q + 1)} className="w-8 h-8 flex items-center justify-center transition-colors hover:opacity-70" style={{ color: brand }}><Plus className="w-3 h-3" /></button>
            </div>
          </div>
          <button onClick={() => { if (pode) { onAdd(produto, [corSel, tamSel].filter(Boolean).join(' / '), qtd); onClose() } }}
            disabled={!pode}
            className="w-full py-4 rounded-2xl text-white text-sm font-semibold tracking-wide transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: pode ? brand : '#d4b0b8' }}>
            <Heart className="w-4 h-4" />
            {pode ? `Adicionar ao Carrinho — ${fmt(preco * qtd)}` : 'Escolha as opções acima'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function VitrineFeminine({ loja, produtos, categorias }: Props) {
  const brand = loja.cor_primaria || '#c4788a'
  const brand2 = loja.cor_secundaria || '#f5d0db'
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
    <div className="min-h-screen bg-[#fdf8f8] font-sans">

      {/* NAV */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-[#f5e0e3]">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {loja.logo_url
              ? <img src={loja.logo_url} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-[#f0d5d8]" />
              : <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ background: brand }}>{loja.nome.charAt(0)}</div>
            }
            <span className="font-semibold text-[#4a3540] tracking-wide text-sm">{loja.nome}</span>
          </div>

          {!pedidosAtivos ? (
            <span className="text-xs text-[#c4b0b5] font-medium">Pedidos suspensos</span>
          ) : totalItems > 0 ? (
            <Link href={`/${loja.slug}/carrinho`}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-white text-sm font-semibold shadow-md transition-all active:scale-95 hover:opacity-90"
              style={{ background: brand }}>
              <ShoppingBag className="w-4 h-4" />
              <span>{totalItems}</span>
              <span>{fmt(totalValue)}</span>
            </Link>
          ) : (
            <a href="#colecao" className="text-sm font-semibold text-[#b09aa0] hover:text-[#4a3540] transition-colors">♡ Ver Coleção</a>
          )}
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="h-56 sm:h-72 relative">
          {loja.banner_url
            ? <img src={loja.banner_url} alt="" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />
            : <div className="w-full h-full" style={{ background: `linear-gradient(135deg, ${brand}25 0%, ${brand2}30 50%, #fff8f9 100%)` }} />
          }
          <div className="absolute inset-0 bg-gradient-to-t from-[#fdf8f8] to-transparent" />
        </div>
        <div className="relative max-w-5xl mx-auto px-5 -mt-16 pb-8">
          <div className="bg-white rounded-3xl shadow-lg border border-[#f5e0e3] p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border-4 border-white shadow-md shrink-0 flex items-center justify-center text-white text-xl font-bold" style={{ background: brand }}>
              {loja.logo_url ? <img src={loja.logo_url} alt="" className="w-full h-full object-cover" /> : loja.nome.charAt(0)}
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-[#4a3540]">{loja.nome}</h1>
              <div className="flex flex-wrap gap-3 mt-1.5">
                {loja.cidade_atendimento && (
                  <span className="text-xs font-medium text-[#b09aa0] flex items-center gap-1"><MapPin className="w-3 h-3" />{loja.cidade_atendimento}</span>
                )}
                {loja.horario_funcionamento && (
                  <span className="text-xs font-medium text-[#b09aa0] flex items-center gap-1"><Clock className="w-3 h-3" />{loja.horario_funcionamento}</span>
                )}
                <span className="text-xs font-medium text-[#b09aa0] flex items-center gap-1"><Heart className="w-3 h-3" />Retirada na loja</span>
              </div>
            </div>
            <a href="#colecao" className="shrink-0 px-5 py-2.5 rounded-full text-white text-sm font-semibold shadow-md transition-all hover:opacity-90 active:scale-95" style={{ background: brand }}>Ver Coleção</a>
          </div>
        </div>
      </section>

      {/* PRODUCTS */}
      <section id="colecao" className="max-w-5xl mx-auto px-5 pb-24 pt-4">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-[#4a3540]">Nova Coleção ♡</h2>
        </div>

        {/* Category Filter */}
        {categorias.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-8">
            {['Todos', ...categorias.map(c => c.nome)].map(cat => (
              <button key={cat} onClick={() => setCatAtiva(cat)}
                className="px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition-all"
                style={catAtiva === cat
                  ? { borderColor: brand, background: brand, color: '#fff' }
                  : { borderColor: '#f0d5d8', background: '#fdf8f8', color: '#9a7a82' }}>
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtrados.map(p => {
            const preco = p.preco_promocional || p.preco_venda
            const semEstoque = p.quantidade_estoque != null && p.quantidade_estoque <= 0
            const qtd = qtdCarrinho(p.id)
            return (
              <div key={p.id}
                className={`bg-white rounded-3xl overflow-hidden border-2 flex flex-col transition-all ${semEstoque || !pedidosAtivos ? 'opacity-60' : 'hover:shadow-xl cursor-pointer'}`}
                style={qtd > 0 ? { borderColor: brand, boxShadow: `0 0 0 2px ${brand}30` } : { borderColor: '#f5e0e3' }}
                onClick={() => pedidosAtivos && !semEstoque && setDrawer(p)}>
                <div className="relative aspect-square bg-[#fdf5f6] overflow-hidden">
                  {p.imagem_url
                    ? <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} />
                    : <div className="w-full h-full flex items-center justify-center text-5xl">🌸</div>
                  }
                  {p.preco_promocional && !semEstoque && (
                    <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white" style={{ background: brand }}>♡ Oferta</span>
                  )}
                  {semEstoque && (
                    <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                      <span className="text-xs font-semibold text-[#c4b0b5] bg-white px-3 py-1 rounded-full border border-[#f0d5d8]">Esgotado</span>
                    </div>
                  )}
                  {qtd > 0 && !semEstoque && pedidosAtivos && (
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center" style={{ background: brand }}>{qtd}</div>
                  )}
                </div>
                <div className="p-3 flex flex-col flex-1">
                  <p className="font-semibold text-[#4a3540] text-sm leading-tight mb-1">{p.nome}</p>
                  {p.descricao && <p className="text-[11px] text-[#b09aa0] line-clamp-2 flex-1 mb-2">{p.descricao}</p>}
                  <div className="flex items-center justify-between mt-auto">
                    <div>
                      <span className="font-bold text-sm" style={{ color: brand }}>{fmt(preco)}</span>
                      {p.preco_promocional && <span className="block text-[10px] text-[#c4b0b5] line-through">{fmt(p.preco_venda)}</span>}
                    </div>
                    {!semEstoque && pedidosAtivos && (
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs" style={{ background: brand }}>+</div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#fdf0f2] border-t border-[#f5e0e3] pt-10 pb-6 px-5">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-8 pb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              {loja.logo_url
                ? <img src={loja.logo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                : <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ background: brand }}>{loja.nome.charAt(0)}</div>
              }
              <span className="font-bold text-[#4a3540]">{loja.nome}</span>
            </div>
            {loja.cidade_atendimento && <p className="text-sm text-[#b09aa0]">{loja.cidade_atendimento}</p>}
            {loja.endereco_completo && <p className="text-xs text-[#b09aa0] mt-1 flex items-start gap-1.5"><MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />{loja.endereco_completo}</p>}
          </div>
          <div>
            <h4 className="font-bold text-[#4a3540] text-sm mb-3">Contato ♡</h4>
            {loja.horario_funcionamento && <p className="text-sm text-[#b09aa0] flex items-center gap-1.5 mb-2"><Clock className="w-3.5 h-3.5" />{loja.horario_funcionamento}</p>}
            {waNum && (
              <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer" className="text-sm text-[#b09aa0] hover:text-[#4a3540] flex items-center gap-1.5 transition-colors">
                <Phone className="w-3.5 h-3.5" />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="border-t border-[#f0d5d8] pt-5 text-center text-xs text-[#c4b0b5]">
          © {new Date().getFullYear()} {loja.nome} ♡ Powered by MonMenu
        </div>
      </footer>

      {/* FLOATING CART */}
      {pedidosAtivos && totalItems > 0 && (
        <div className="fixed bottom-6 left-0 right-0 px-4 z-50 animate-in slide-in-from-bottom-4 duration-300">
          <Link href={`/${loja.slug}/carrinho`}
            className="max-w-md mx-auto flex justify-between items-center p-4 rounded-2xl text-white shadow-xl active:scale-95 transition-transform hover:opacity-95"
            style={{ background: brand }}>
            <div>
              <span className="text-xs font-semibold opacity-80 block">{totalItems} {totalItems === 1 ? 'peça' : 'peças'} no carrinho</span>
              <span className="font-bold text-lg">{fmt(totalValue)}</span>
            </div>
            <span className="text-sm font-bold flex items-center gap-1.5">Ver Pedido ♡</span>
          </Link>
        </div>
      )}

      {/* WHATSAPP */}
      {waNum && (
        <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer"
          className="fixed z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-all"
          style={{ background: 'linear-gradient(135deg,#25d366,#128c7e)', bottom: pedidosAtivos && totalItems > 0 ? '5.5rem' : '1.5rem', right: '1.5rem' }}>
          <svg viewBox="0 0 24 24" fill="white" className="w-7 h-7"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        </a>
      )}

      {drawer && <VariantDrawer produto={drawer} brand={brand} onClose={() => setDrawer(null)} onAdd={handleAdd} />}
    </div>
  )
}
