"use client"

export const runtime = 'edge'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCartStore } from '../../store/cart'
import ModalProduto from '../../components/ModalProduto'
import {
  Loader2, Flame, Clock, Search, ChevronRight,
  AlertCircle, ShoppingBag, X, ClipboardList, MapPin, Star
} from 'lucide-react'
import { API } from '../../lib/api'
import LandingPageStore from '../../components/LandingPageStore'
import VitrinDigitalStore from '../../components/VitrinDigitalStore'
import VitrineMinimal from '../../components/VitrineMinimal'
import VitrineLuxury from '../../components/VitrineLuxury'
import VitrineFeminine from '../../components/VitrineFeminine'
import VitrineBold from '../../components/VitrineBold'

export default function VitrineCardapio() {
  const params = useParams()
  const slugDaUrl = params.slug as string

  const { itens, valorTotal, setLoja } = useCartStore()
  const [produtoSelecionado, setProdutoSelecionado] = useState<any | null>(null)

  const [lojaId, setLojaId] = useState<string | null>(null)
  const [loja, setLoja2] = useState<any>(null)
  const [produtos, setProdutos] = useState<any[]>([])
  const [categorias, setCategorias] = useState<any[]>([])
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('todos')
  const [busca, setBusca] = useState('')
  const [buscaAberta, setBuscaAberta] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [fechadoPorHorario, setFechadoPorHorario] = useState(false)
  const buscaRef = useRef<HTMLInputElement>(null)
  const categoriasRef = useRef<Record<string, HTMLElement | null>>({})

  useEffect(() => {
    async function init() {
      try {
        const resLoja = await fetch(`${API}/api/v1/lojas/slug/${slugDaUrl}`)
        if (!resLoja.ok) throw new Error()
        const dadosLoja = await resLoja.json()

        setLojaId(dadosLoja.id)
        setLoja(dadosLoja.id)
        setLoja2(dadosLoja)
        localStorage.setItem('monmenu_loja_slug', String(slugDaUrl))
        localStorage.setItem('monmenu_loja_cor', dadosLoja.cor_primaria || '#ea580c')

        const [resProd, resCat, resHorarios] = await Promise.all([
          fetch(`${API}/api/v1/produtos/${dadosLoja.id}`),
          fetch(`${API}/api/v1/categorias/${dadosLoja.id}`),
          fetch(`${API}/api/v1/horarios/${dadosLoja.id}`)
        ])
        if (resCat.ok) setCategorias(await resCat.json())
        if (resProd.ok) setProdutos((await resProd.json()).filter((p: any) => p.ativo))

        // Checar horário de funcionamento no client (fuso de Brasília)
        if (resHorarios.ok) {
          const hrs = await resHorarios.json()
          if (hrs.length > 0) {
            const agora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
            const dia = agora.getDay() === 0 ? 6 : agora.getDay() - 1 // JS: 0=dom → nosso: 6=dom
            const horaAtual = agora.getHours().toString().padStart(2, '0') + ':' + agora.getMinutes().toString().padStart(2, '0')
            const h = hrs.find((x: any) => x.dia_semana === dia)
            if (h) {
              if (h.fechado || horaAtual < h.hora_abertura || horaAtual >= h.hora_fechamento) {
                setFechadoPorHorario(true)
              }
            }
          }
        }
      } catch {
        setErro(true)
      } finally {
        setCarregando(false)
      }
    }
    if (slugDaUrl) init()
  }, [slugDaUrl])

// ── PINTA O NAVEGADOR COM A COR DA LOJA ─────────────────────────
  useEffect(() => {
    if (loja?.cor_primaria) {
      // 1. Muda a cor de fundo "vazada" do <body> para a cor da loja
      document.body.style.backgroundColor = loja.cor_primaria

      // 2. Muda a cor da barra de status do celular (onde fica a bateria/relógio)
      let metaThemeColor = document.querySelector("meta[name=theme-color]")
      if (!metaThemeColor) {
        metaThemeColor = document.createElement("meta")
        metaThemeColor.setAttribute("name", "theme-color")
        document.head.appendChild(metaThemeColor)
      }
      metaThemeColor.setAttribute("content", loja.cor_primaria)
    }
    
    // Limpeza (opcional) caso o usuário saia da página
    return () => {
      document.body.style.backgroundColor = ''
    }
  }, [loja?.cor_primaria])  

  const brand = loja?.cor_primaria || '#ea580c'

  const produtosEmPromocao = useMemo(
    () => produtos.filter(p => p.preco_promocional && p.preco_promocional > 0),
    [produtos]
  )

  const produtosFiltrados = useMemo(() => {
    let lista = busca.trim()
      ? produtos.filter(p =>
          p.nome.toLowerCase().includes(busca.toLowerCase()) ||
          (p.descricao || '').toLowerCase().includes(busca.toLowerCase())
        )
      : categoriaAtiva === 'todos'
        ? produtos
        : produtos.filter(p => p.categoria_id === categoriaAtiva)
    return lista
  }, [produtos, busca, categoriaAtiva])

  const contPorCategoria = useMemo(() => {
    const m: Record<string, number> = {}
    produtos.forEach(p => {
      m[p.categoria_id] = (m[p.categoria_id] || 0) + 1
    })
    return m
  }, [produtos])

  // Agrupa por categoria quando "todos" está ativo e sem busca
  const mostrarAgrupado = categoriaAtiva === 'todos' && !busca.trim()

  const gruposPorCategoria = useMemo(() => {
    if (!mostrarAgrupado) return []
    return categorias
      .map(cat => ({
        ...cat,
        produtos: produtos.filter(p => p.categoria_id === cat.id)
      }))
      .filter(g => g.produtos.length > 0)
  }, [categorias, produtos, mostrarAgrupado])

  const scrollParaCategoria = (catId: string) => {
    setCategoriaAtiva(catId)
    setBusca('')
    const el = categoriasRef.current[catId]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (carregando) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white gap-3">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: brand }} />
        <p className="font-bold text-zinc-400 text-xs uppercase tracking-widest">Carregando</p>
      </div>
    )
  }

  if (erro || !loja) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 p-6 text-center">
        <AlertCircle className="w-14 h-14 text-zinc-200 mb-4" />
        <h1 className="text-xl font-black text-zinc-900 mb-1">Loja não encontrada</h1>
        <p className="text-zinc-400 font-medium text-sm">O link acessado não está disponível.</p>
      </div>
    )
  }

  // Lojas do tipo landing_page têm layout próprio com agendamento
  if (loja.store_layout_type === 'landing_page') {
    return <LandingPageStore loja={loja} produtos={produtos} categorias={categorias} />
  }

  // Lojas do tipo vitrine_digital (moda/roupas) têm layout de vitrine com retirada
  if (loja.store_layout_type === 'vitrine_digital') {
    const preset = loja.vitrine_preset || 'minimal'
    if (preset === 'luxury')   return <VitrineLuxury   loja={loja} produtos={produtos} categorias={categorias} />
    if (preset === 'feminine') return <VitrineFeminine loja={loja} produtos={produtos} categorias={categorias} />
    if (preset === 'bold')     return <VitrineBold     loja={loja} produtos={produtos} categorias={categorias} />
    return <VitrineMinimal loja={loja} produtos={produtos} categorias={categorias} />
  }

  const lojaAberta = loja.ativo !== false && loja.loja_aberta !== false && !fechadoPorHorario

  return (
    <main
      className="min-h-screen pb-32 font-sans"
      style={{ '--brand': brand, backgroundColor: '#f5f5f5' } as React.CSSProperties}
    >
      {/* ── HERO / HEADER ─────────────────────────────────────────────── */}
      <header className="relative bg-white shadow-sm overflow-hidden">
        {/* Banner */}
        <div className="h-36 w-full overflow-hidden relative">
          <img
            src={loja.banner_url || `https://images.unsplash.com/photo-1565299507177-b0ac66763828?q=80&w=800&auto=format&fit=crop`}
            alt="Banner"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

          {/* Ações no topo do banner */}
          <div className="absolute top-3 right-3 flex gap-2">
            <Link
              href={`/${slugDaUrl}/meus-pedidos`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white bg-black/40 backdrop-blur-sm border border-white/20 hover:bg-black/60 transition-all"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              Meus Pedidos
            </Link>
          </div>
        </div>

        {/* Info da loja */}
        <div className="relative px-4 pb-4">
          {/* Logo */}
          <div
            className="absolute -top-10 left-4 w-20 h-20 rounded-2xl border-4 border-white bg-white shadow-lg overflow-hidden"
          >
            {loja.logo_url ? (
              <img src={loja.logo_url} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-white text-2xl font-black"
                style={{ background: brand }}
              >
                {loja.nome?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="pt-12 flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-black text-zinc-900 leading-tight">{loja.nome}</h1>

              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    lojaAberta
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                      : 'bg-red-50 text-red-700 border border-red-100'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${lojaAberta ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                  {lojaAberta ? 'Aberto' : 'Fechado'}
                </span>

                {loja.horario_funcionamento && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500">
                    <Clock className="w-3 h-3" />
                    {loja.horario_funcionamento}
                  </span>
                )}

                {loja.endereco_completo && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500">
                    <MapPin className="w-3 h-3" />
                    {loja.endereco_completo}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── ALERTA LOJA FECHADA ─────────────────────────────────────────── */}
      {!lojaAberta && (
        <div className="mx-4 mt-4 bg-red-50 border border-red-100 rounded-2xl p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <div>
            <p className="font-black text-red-900 text-sm">Estamos fechados no momento</p>
            <p className="text-xs text-red-600 font-medium mt-0.5">Pedidos pausados. Volte em breve!</p>
          </div>
        </div>
      )}

      {/* ── PROMOÇÕES ──────────────────────────────────────────────────── */}
      {produtosEmPromocao.length > 0 && lojaAberta && (
        <section className="mt-5">
          <div className="px-4 mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4" style={{ color: brand, fill: brand }} />
              <h2 className="font-black text-zinc-900 text-base">Ofertas do dia</h2>
            </div>
            <span className="text-xs font-bold text-zinc-400">{produtosEmPromocao.length} itens</span>
          </div>

          <div className="flex overflow-x-auto gap-3 px-4 pb-1 no-scrollbar snap-x">
            {produtosEmPromocao.map(promo => {
              const desc = Math.round((1 - promo.preco_promocional / promo.preco_venda) * 100)
              return (
                <button
                  key={promo.id}
                  onClick={() => lojaAberta && setProdutoSelecionado(promo)}
                  className="flex-shrink-0 w-52 bg-white rounded-2xl overflow-hidden shadow-sm border border-zinc-100 snap-start text-left active:scale-95 transition-transform"
                >
                  <div className="relative h-28 bg-zinc-50">
                    {promo.imagem_url ? (
                      <img src={promo.imagem_url} alt={promo.nome} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-300 text-xs font-bold uppercase tracking-widest">
                        Sem foto
                      </div>
                    )}
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black text-white uppercase tracking-wider"
                      style={{ background: brand }}
                    >
                      -{desc}%
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="font-bold text-zinc-900 text-sm leading-tight line-clamp-1 mb-1">{promo.nome}</p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-black text-base" style={{ color: brand }}>
                        R$ {promo.preco_promocional.toFixed(2).replace('.', ',')}
                      </span>
                      <span className="text-[11px] font-semibold text-zinc-400 line-through">
                        R$ {promo.preco_venda.toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* ── BARRA DE BUSCA + CATEGORIAS ─────────────────────────────────── */}
      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-zinc-100 mt-5 shadow-sm">
        {/* Busca */}
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              ref={buscaRef}
              type="text"
              placeholder="Buscar no cardápio…"
              value={busca}
              onChange={e => {
                setBusca(e.target.value)
                if (e.target.value) setCategoriaAtiva('busca')
              }}
              className="w-full bg-zinc-100 rounded-xl pl-9 pr-9 py-2.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 transition-all"
              style={{ '--tw-ring-color': `${brand}60` } as React.CSSProperties}
            />
            {busca && (
              <button
                onClick={() => { setBusca(''); setCategoriaAtiva('todos') }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-zinc-400 text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Categorias */}
        {!busca && (
          <div className="flex overflow-x-auto gap-2 px-4 pb-3 no-scrollbar">
            <button
              onClick={() => scrollParaCategoria('todos')}
              className="flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-all"
              style={
                categoriaAtiva === 'todos'
                  ? { background: brand, color: '#fff' }
                  : { background: '#f4f4f5', color: '#71717a' }
              }
            >
              Todos ({produtos.length})
            </button>
            {categorias.map(cat => (
              <button
                key={cat.id}
                onClick={() => scrollParaCategoria(cat.id)}
                className="flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-all"
                style={
                  categoriaAtiva === cat.id
                    ? { background: brand, color: '#fff' }
                    : { background: '#f4f4f5', color: '#71717a' }
                }
              >
                {cat.nome}
                {contPorCategoria[cat.id] ? ` (${contPorCategoria[cat.id]})` : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── PRODUTOS ────────────────────────────────────────────────────── */}
      <div className="px-4 max-w-2xl mx-auto mt-5 space-y-8">

        {/* Busca ativa */}
        {busca && (
          <>
            {produtosFiltrados.length > 0 ? (
              <div>
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
                  {produtosFiltrados.length} resultado{produtosFiltrados.length !== 1 ? 's' : ''} para &ldquo;{busca}&rdquo;
                </p>
                <div className="space-y-2">
                  {produtosFiltrados.map(p => (
                    <CardProduto
                      key={p.id}
                      produto={p}
                      brand={brand}
                      lojaAberta={lojaAberta}
                      onClick={() => lojaAberta && setProdutoSelecionado(p)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-2xl border border-zinc-100">
                <Search className="w-10 h-10 text-zinc-200 mx-auto mb-2" />
                <p className="font-black text-zinc-800">Nada encontrado</p>
                <p className="text-sm text-zinc-400 font-medium mt-1">Tente outro termo</p>
              </div>
            )}
          </>
        )}

        {/* Modo agrupado por categoria */}
        {!busca && mostrarAgrupado && gruposPorCategoria.map(grupo => (
          <div
            key={grupo.id}
            ref={el => { categoriasRef.current[grupo.id] = el }}
          >
            <div className="flex items-center gap-3 mb-3">
              <h2 className="font-black text-zinc-900 text-base">{grupo.nome}</h2>
              <div className="flex-1 h-px bg-zinc-200" />
              <span className="text-xs font-bold text-zinc-400">{grupo.produtos.length} itens</span>
            </div>
            <div className="space-y-2">
              {grupo.produtos.map((p: any) => (
                <CardProduto
                  key={p.id}
                  produto={p}
                  brand={brand}
                  lojaAberta={lojaAberta}
                  onClick={() => lojaAberta && setProdutoSelecionado(p)}
                />
              ))}
            </div>
          </div>
        ))}

        {/* Categoria específica selecionada */}
        {!busca && !mostrarAgrupado && (
          <div ref={el => { categoriasRef.current[categoriaAtiva] = el }}>
            {produtosFiltrados.length > 0 ? (
              <div className="space-y-2">
                {produtosFiltrados.map(p => (
                  <CardProduto
                    key={p.id}
                    produto={p}
                    brand={brand}
                    lojaAberta={lojaAberta}
                    onClick={() => lojaAberta && setProdutoSelecionado(p)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-white rounded-2xl border border-zinc-100">
                <ShoppingBag className="w-10 h-10 text-zinc-200 mx-auto mb-2" />
                <p className="font-black text-zinc-800">Nenhum produto aqui</p>
              </div>
            )}
          </div>
        )}

        {produtos.length === 0 && !carregando && (
          <div className="text-center py-16 bg-white rounded-2xl border border-zinc-100">
            <ShoppingBag className="w-10 h-10 text-zinc-200 mx-auto mb-2" />
            <p className="font-black text-zinc-800">Cardápio em breve</p>
            <p className="text-sm text-zinc-400 font-medium mt-1">Ainda não há produtos cadastrados.</p>
          </div>
        )}
      </div>

      {/* ── CARRINHO FLUTUANTE ─────────────────────────────────────────── */}
      {itens.length > 0 && lojaAberta && (
        <div className="fixed bottom-5 left-0 right-0 px-4 z-40 flex justify-center">
          <Link
            href={`/${slugDaUrl}/carrinho`}
            className="w-full max-w-md flex items-center justify-between p-3.5 rounded-2xl shadow-xl active:scale-95 transition-all"
            style={{ background: brand }}
          >
            <div className="flex items-center gap-3">
              <div className="bg-white/25 w-9 h-9 flex items-center justify-center rounded-xl font-black text-white text-sm">
                {itens.reduce((acc, i) => acc + i.quantidade, 0)}
              </div>
              <span className="font-black text-white text-sm tracking-wide">Ver Carrinho</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="font-black text-white text-base">
                R$ {valorTotal().toFixed(2).replace('.', ',')}
              </span>
              <ChevronRight className="w-4 h-4 text-white/80" />
            </div>
          </Link>
        </div>
      )}

      {/* MODAL */}
      {produtoSelecionado && (
        <ModalProduto
          produto={produtoSelecionado}
          onClose={() => setProdutoSelecionado(null)}
          produtosDaLoja={produtos}
        />
      )}
    </main>
  )
}

// ── Card de Produto ────────────────────────────────────────────────────────
function CardProduto({
  produto, brand, lojaAberta, onClick
}: {
  produto: any
  brand: string
  lojaAberta: boolean
  onClick: () => void
}) {
  const temPromo = produto.preco_promocional && produto.preco_promocional > 0
  const preco = temPromo ? produto.preco_promocional : produto.preco_venda
  const descPercent = temPromo
    ? Math.round((1 - produto.preco_promocional / produto.preco_venda) * 100)
    : 0

  return (
    <button
      onClick={onClick}
      disabled={!lojaAberta}
      className="w-full bg-white rounded-2xl border border-zinc-100 shadow-sm flex items-stretch gap-0 overflow-hidden text-left transition-all active:scale-[0.99] hover:shadow-md hover:border-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {/* Texto */}
      <div className="flex-1 p-3.5 flex flex-col justify-between min-h-[96px]">
        <div>
          <div className="flex items-start gap-2 flex-wrap">
            <h3 className="font-bold text-zinc-900 text-sm leading-snug flex-1">{produto.nome}</h3>
            {temPromo && (
              <span
                className="flex-shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded-lg text-white"
                style={{ background: brand }}
              >
                -{descPercent}%
              </span>
            )}
          </div>
          {produto.descricao && (
            <p className="text-xs text-zinc-500 font-medium mt-1 line-clamp-2 leading-relaxed">
              {produto.descricao}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2">
          <span className="font-black text-base" style={{ color: temPromo ? brand : '#18181b' }}>
            R$ {preco.toFixed(2).replace('.', ',')}
          </span>
          {temPromo && (
            <span className="text-[11px] font-semibold text-zinc-400 line-through">
              R$ {produto.preco_venda.toFixed(2).replace('.', ',')}
            </span>
          )}
        </div>
      </div>

      {/* Imagem */}
      <div className="w-28 flex-shrink-0 relative bg-zinc-50">
        {produto.imagem_url ? (
          <img
            src={produto.imagem_url}
            alt={produto.nome}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">Sem foto</span>
          </div>
        )}
        {lojaAberta && (
          <div
            className="absolute bottom-2 right-2 w-7 h-7 rounded-xl flex items-center justify-center shadow-md font-black text-white text-lg"
            style={{ background: brand }}
          >
            +
          </div>
        )}
      </div>
    </button>
  )
}
