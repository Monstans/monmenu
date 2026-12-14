'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { ShoppingBag, X, Check, Minus, Plus, MapPin, Clock, Phone, ArrowRight } from 'lucide-react'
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

// ── Animated Hero ──────────────────────────────────────────────────────────────

function BoldHero({ nome, brand, brand2 }: { nome: string; brand: string; brand2: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let t = 0
    // Stamp-like words that trail across the shirt
    const stamps = ['NOVA', 'DROP', 'LIMITED', 'ESTILO', 'NOW', 'FIRE', 'HYPE', nome.toUpperCase().slice(0, 6)]

    function resize() {
      if (!canvas) return
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    function drawShirt(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, opacity: number) {
      ctx.save()
      ctx.globalAlpha = opacity
      ctx.translate(cx, cy)
      ctx.scale(scale, scale)
      ctx.strokeStyle = brand
      ctx.lineWidth = 2.5
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      // T-shirt silhouette path (centered at 0,0, ~200px wide)
      ctx.moveTo(-50, -90)     // left shoulder inner
      ctx.lineTo(-90, -70)     // left collar out
      ctx.lineTo(-115, -40)    // left sleeve tip top
      ctx.lineTo(-100, 30)     // left sleeve tip bottom
      ctx.lineTo(-75, 15)      // left armhole
      ctx.lineTo(-70, 90)      // left bottom
      ctx.lineTo(70, 90)       // right bottom
      ctx.lineTo(75, 15)       // right armhole
      ctx.lineTo(100, 30)      // right sleeve tip bottom
      ctx.lineTo(115, -40)     // right sleeve tip top
      ctx.lineTo(90, -70)      // right collar out
      ctx.lineTo(50, -90)      // right shoulder inner
      // Collar curve
      ctx.bezierCurveTo(30, -78, -30, -78, -50, -90)
      ctx.stroke()
      ctx.restore()
    }

    function loop() {
      if (!canvas || !ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const cx = canvas.width / 2
      const cy = canvas.height / 2

      // Multiple shirt outlines at different phases (trail effect)
      for (let i = 0; i < 5; i++) {
        const phase = (t * 0.008 + i * 0.3) % (Math.PI * 2)
        const scale = 1.2 + i * 0.25 + Math.sin(phase) * 0.08
        const opacity = 0.6 - i * 0.1 + Math.sin(phase) * 0.05
        drawShirt(ctx, cx, cy, scale, Math.max(0, opacity))
      }

      // Moving stamp words that trail across
      ctx.font = `bold ${Math.round(canvas.width * 0.055)}px monospace`
      ctx.textAlign = 'center'
      stamps.forEach((word, i) => {
        const speed = 0.3 + i * 0.07
        const xOff = ((t * speed + i * 220) % (canvas.width + 300)) - 150
        const y = cy - 30 + (i % 3 - 1) * 55
        const alpha = 0.06 + Math.abs(Math.sin(t * 0.015 + i)) * 0.08
        ctx.globalAlpha = alpha
        ctx.fillStyle = i % 2 === 0 ? brand : brand2
        ctx.fillText(word, xOff, y)
      })

      // Central shirt fill for depth
      ctx.globalAlpha = 0.04 + Math.sin(t * 0.02) * 0.02
      ctx.fillStyle = brand2
      ctx.beginPath()
      ctx.arc(cx, cy, 80, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1

      t++
      animRef.current = requestAnimationFrame(loop)
    }

    animRef.current = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [nome, brand])

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ display: 'block' }} />
}

// ── Variant Drawer ─────────────────────────────────────────────────────────────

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
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#111] border border-zinc-800 w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        <div className="relative h-48 overflow-hidden bg-zinc-900">
          {produto.imagem_url
            ? <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />
            : <div className="w-full h-full flex items-center justify-center text-5xl">👕</div>
          }
          <div className="absolute inset-0 bg-gradient-to-t from-[#111]/80 to-transparent" />
          <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center text-zinc-300 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
          {produto.preco_promocional && (
            <span className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-black tracking-widest uppercase text-black" style={{ background: brand }}>DROP</span>
          )}
        </div>
        <div className="p-5 space-y-4">
          <div>
            <h3 className="font-black text-white text-base uppercase tracking-wider">{produto.nome}</h3>
            {produto.descricao && <p className="text-xs text-zinc-500 mt-1">{produto.descricao}</p>}
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-black" style={{ color: brand }}>{fmt(preco)}</span>
              {produto.preco_promocional && <span className="text-sm text-zinc-600 line-through">{fmt(produto.preco_venda)}</span>}
            </div>
          </div>
          {cores.length > 0 && (
            <div>
              <p className="text-[10px] font-black tracking-[0.25em] uppercase text-zinc-500 mb-2">Cor {!corSel && <span style={{ color: brand }}>— escolha</span>}</p>
              <div className="flex flex-wrap gap-2">
                {cores.map(c => (
                  <button key={c} onClick={() => setCorSel(corSel === c ? '' : c)}
                    className="px-3 py-1.5 text-xs font-black uppercase tracking-wider border transition-all"
                    style={corSel === c ? { borderColor: brand, background: brand + '20', color: brand } : { borderColor: '#333', color: '#666' }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tamanhos.length > 0 && (
            <div>
              <p className="text-[10px] font-black tracking-[0.25em] uppercase text-zinc-500 mb-2">Tamanho {!tamSel && <span style={{ color: brand }}>— escolha</span>}</p>
              <div className="flex flex-wrap gap-2">
                {tamanhos.map(t => (
                  <button key={t} onClick={() => setTamSel(tamSel === t ? '' : t)}
                    className="min-w-[2.5rem] px-3 py-1.5 text-xs font-black uppercase tracking-wider border text-center transition-all"
                    style={tamSel === t ? { borderColor: brand, background: brand + '20', color: brand } : { borderColor: '#333', color: '#666' }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black tracking-[0.25em] uppercase text-zinc-600">QTD</span>
            <div className="flex items-center gap-3 border border-zinc-700">
              <button onClick={() => setQtd(q => Math.max(1, q - 1))} className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"><Minus className="w-3.5 h-3.5" /></button>
              <span className="w-6 text-center font-black text-white tabular-nums">{qtd}</span>
              <button onClick={() => setQtd(q => q + 1)} className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"><Plus className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <button onClick={() => { if (pode) { onAdd(produto, [corSel, tamSel].filter(Boolean).join(' / '), qtd); onClose() } }}
            disabled={!pode}
            className="w-full py-4 text-sm font-black uppercase tracking-[0.2em] transition-all disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 flex items-center justify-center gap-2"
            style={{ background: pode ? brand : '#222', color: pode ? '#000' : '#555' }}>
            <Check className="w-4 h-4" />
            {pode ? `Add ao Carrinho — ${fmt(preco * qtd)}` : 'Selecione as opções'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main ───────────────────────────────────────────────────────────────────────

export default function VitrineBold({ loja, produtos, categorias }: Props) {
  const brand = loja.cor_primaria || '#00ff87'
  const brand2 = loja.cor_secundaria || '#ff3366'
  const waNum = (loja.whatsapp_dono || '').replace(/\D/g, '')
  const { itens, setLoja, adicionarItem, totalItens, valorTotal } = useCartStore()
  useEffect(() => { setLoja(loja.id) }, [loja.id, setLoja])

  const [catAtiva, setCatAtiva] = useState('Todos')
  const [drawer, setDrawer] = useState<Produto | null>(null)
  const [heroVisto, setHeroVisto] = useState(false)
  const pedidosAtivos = loja.pedidos_online_ativo !== false

  useEffect(() => {
    const t = setTimeout(() => setHeroVisto(true), 100)
    return () => clearTimeout(t)
  }, [])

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
    <div className="min-h-screen bg-black text-white font-sans overflow-x-hidden">

      {/* NAV */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-black/90 backdrop-blur-xl border-b border-zinc-900">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between">
          <span className="font-black text-sm uppercase tracking-[0.25em]" style={{ color: brand }}>{loja.nome}</span>
          {!pedidosAtivos ? (
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-600">Pedidos suspensos</span>
          ) : totalItems > 0 ? (
            <Link href={`/${loja.slug}/carrinho`}
              className="flex items-center gap-2 px-4 py-2 font-black text-xs uppercase tracking-widest text-black transition-all active:scale-95"
              style={{ background: brand }}>
              <ShoppingBag className="w-3.5 h-3.5" />
              {totalItems} — {fmt(totalValue)}
            </Link>
          ) : (
            <a href="#drop" className="text-xs font-black uppercase tracking-widest text-zinc-600 hover:text-white transition-colors">Drop ↓</a>
          )}
        </div>
      </header>

      {/* HERO — animated t-shirt */}
      <section className="relative h-screen flex flex-col items-center justify-center overflow-hidden bg-black">
        <BoldHero nome={loja.nome} brand={brand} brand2={brand2} />

        {/* Hero content overlay */}
        <div className={`relative z-10 text-center transition-all duration-1000 ${heroVisto ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <p className="text-[10px] font-black tracking-[0.5em] uppercase mb-4" style={{ color: brand }}>
            Nova Coleção
          </p>
          <h1 className="text-5xl sm:text-7xl md:text-9xl font-black uppercase tracking-[-0.02em] leading-none">
            {loja.nome.split(' ').map((word, i) => (
              <span key={i} className={`block ${i % 2 === 1 ? 'pl-4 sm:pl-8' : ''}`}
                style={i % 2 === 1 ? { WebkitTextStroke: `2px ${brand2}`, color: 'transparent' } : { color: brand }}>
                {word}
              </span>
            ))}
          </h1>
          <a href="#drop"
            className="mt-10 inline-flex items-center gap-3 px-8 py-4 font-black text-sm uppercase tracking-[0.3em] text-black transition-all active:scale-95 hover:gap-5"
            style={{ background: brand }}>
            Ver Drop
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
          <div className="w-px h-8 bg-gradient-to-b from-transparent" style={{ backgroundImage: `linear-gradient(to bottom, transparent, ${brand})` }} />
        </div>
      </section>

      {/* CATEGORY MARQUEE (if categories exist) */}
      {categorias.length > 0 && (
        <div className="overflow-hidden border-y py-3" style={{ borderColor: brand + '40', background: brand + '08' }}>
          <div className="flex gap-8 animate-[marquee_20s_linear_infinite] whitespace-nowrap">
            {[...categorias, ...categorias].map((cat, i) => (
              <button key={i} onClick={() => setCatAtiva(catAtiva === cat.nome ? 'Todos' : cat.nome)}
                className="text-xs font-black uppercase tracking-[0.3em] transition-colors shrink-0"
                style={{ color: catAtiva === cat.nome ? brand : '#444' }}>
                {cat.nome}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      <section id="drop" className="max-w-6xl mx-auto px-5 py-16">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[10px] font-black tracking-[0.4em] uppercase mb-1" style={{ color: brand }}>Coleção</p>
            <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight">Drop Atual</h2>
          </div>
          {catAtiva !== 'Todos' && (
            <button onClick={() => setCatAtiva('Todos')} className="text-xs font-black uppercase tracking-widest text-zinc-600 hover:text-white transition-colors">
              Ver Tudo ×
            </button>
          )}
        </div>

        {/* Masonry-style grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {filtrados.map((p, idx) => {
            const preco = p.preco_promocional || p.preco_venda
            const semEstoque = p.quantidade_estoque != null && p.quantidade_estoque <= 0
            const qtd = qtdCarrinho(p.id)
            const tall = idx % 5 === 0 // every 5th card is tall
            return (
              <div key={p.id}
                className={`relative group overflow-hidden bg-zinc-950 border border-zinc-900 transition-all duration-300 ${tall ? 'row-span-2' : ''} ${semEstoque || !pedidosAtivos ? 'opacity-40' : 'cursor-pointer hover:border-zinc-700'}`}
                style={qtd > 0 ? { borderColor: brand } : {}}
                onClick={() => pedidosAtivos && !semEstoque && setDrawer(p)}>
                {/* Image */}
                <div className={`relative bg-zinc-900 overflow-hidden ${tall ? 'aspect-[3/5]' : 'aspect-[3/4]'}`}>
                  {p.imagem_url
                    ? <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} />
                    : <div className="w-full h-full flex items-center justify-center text-5xl">👕</div>
                  }
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  {p.preco_promocional && !semEstoque && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-black" style={{ background: brand }}>DROP</span>
                  )}
                  {semEstoque && <div className="absolute inset-0 bg-black/60 flex items-center justify-center"><span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600">Esgotado</span></div>}
                  {qtd > 0 && !semEstoque && pedidosAtivos && (
                    <div className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center font-black text-[10px] text-black" style={{ background: brand }}>{qtd}</div>
                  )}
                  {/* Hover reveal */}
                  {!semEstoque && pedidosAtivos && (
                    <div className="absolute bottom-3 left-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-black text-white">{fmt(preco)}</span>
                        <div className="w-8 h-8 flex items-center justify-center font-black text-black text-sm" style={{ background: brand }}>+</div>
                      </div>
                    </div>
                  )}
                </div>
                {/* Info (always visible) */}
                <div className="p-3">
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400 truncate">{p.nome}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm font-black" style={{ color: brand }}>{fmt(preco)}</span>
                    {p.preco_promocional && <span className="text-[10px] text-zinc-700 line-through">{fmt(p.preco_venda)}</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-900 py-12 px-5">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <p className="text-2xl font-black uppercase tracking-tight" style={{ color: brand }}>{loja.nome}</p>
            {loja.cidade_atendimento && <p className="text-xs text-zinc-600 mt-1 tracking-wider uppercase">{loja.cidade_atendimento}</p>}
          </div>
          <div className="flex flex-col sm:flex-row gap-4 text-xs text-zinc-600 font-bold uppercase tracking-widest">
            {loja.horario_funcionamento && <span className="flex items-center gap-1.5"><Clock className="w-3 h-3" />{loja.horario_funcionamento}</span>}
            {loja.endereco_completo && <span className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />{loja.endereco_completo}</span>}
            {waNum && (
              <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-white transition-colors">
                <Phone className="w-3 h-3" />WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-zinc-900 text-center text-[10px] font-black uppercase tracking-[0.3em] text-zinc-800">
          © {new Date().getFullYear()} {loja.nome} · Powered by MonMenu
        </div>
      </footer>

      {/* FLOATING CART */}
      {pedidosAtivos && totalItems > 0 && (
        <div className="fixed bottom-6 left-0 right-0 px-5 z-50 animate-in slide-in-from-bottom-4 duration-200">
          <Link href={`/${loja.slug}/carrinho`}
            className="max-w-md mx-auto flex justify-between items-center px-6 py-4 font-black text-black shadow-2xl active:scale-95 transition-transform hover:brightness-110"
            style={{ background: brand }}>
            <div>
              <p className="text-[9px] uppercase tracking-[0.3em]">{totalItems} {totalItems === 1 ? 'item' : 'itens'}</p>
              <p className="text-lg">{fmt(totalValue)}</p>
            </div>
            <span className="text-xs uppercase tracking-[0.3em] flex items-center gap-1.5">Carrinho <ArrowRight className="w-3.5 h-3.5" /></span>
          </Link>
        </div>
      )}

      {/* WHATSAPP */}
      {waNum && (
        <a href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer"
          className="fixed z-50 w-12 h-12 flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-all"
          style={{ background: 'linear-gradient(135deg,#25d366,#128c7e)', bottom: pedidosAtivos && totalItems > 0 ? '5.5rem' : '1.5rem', right: '1.5rem' }}>
          <svg viewBox="0 0 24 24" fill="white" className="w-6 h-6"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        </a>
      )}

      {drawer && <VariantDrawer produto={drawer} brand={brand} onClose={() => setDrawer(null)} onAdd={handleAdd} />}

      {/* Marquee keyframe */}
      <style>{`@keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>
    </div>
  )
}
