'use client'

export const runtime = 'edge'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { API } from '../../../lib/api'
import {
  ArrowLeft, Search, Package, Clock, CheckCircle2,
  XCircle, Bike, ChefHat, Loader2, ClipboardList, Store
} from 'lucide-react'

const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  PENDENTE:   { label: 'Aguardando',  color: '#d97706', bg: '#fffbeb', icon: <Clock className="w-3.5 h-3.5" /> },
  PREPARANDO: { label: 'Preparando', color: '#7c3aed', bg: '#f5f3ff', icon: <ChefHat className="w-3.5 h-3.5" /> },
  ENTREGA:    { label: 'Na Entrega', color: '#2563eb', bg: '#eff6ff', icon: <Bike className="w-3.5 h-3.5" /> },
  CONCLUIDO:  { label: 'Entregue',   color: '#059669', bg: '#ecfdf5', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  RECUSADO:   { label: 'Recusado',   color: '#dc2626', bg: '#fef2f2', icon: <XCircle className="w-3.5 h-3.5" /> },
}

function formatarInput(valor: string): string {
  const nums = valor.replace(/\D/g, '').slice(0, 11)
  if (nums.length <= 2) return `(${nums}`
  if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`
}

export default function MeusPedidosPage() {
  const params = useParams()
  const slug = params.slug as string

  const [wpp, setWpp] = useState('')
  const [resultado, setResultado] = useState<any>(null)
  const [carregando, setCarregando] = useState(false)
  const [buscado, setBuscado] = useState(false)

  // Controle de cor imediata
  const [brandColor, setBrandColor] = useState('#ea580c')

  // Ao abrir a página, tenta puxar a cor da loja que já foi salva na vitrine
  useEffect(() => {
    const corSalva = localStorage.getItem('monmenu_loja_cor')
    if (corSalva) setBrandColor(corSalva)
  }, [])

  // A MÁGICA DA COR: Injeta no fundo do navegador e na barra de bateria do celular
  useEffect(() => {
    const corFinal = resultado?.loja?.cor_primaria || brandColor
    if (corFinal) {
      document.body.style.backgroundColor = corFinal

      let metaThemeColor = document.querySelector("meta[name=theme-color]")
      if (!metaThemeColor) {
        metaThemeColor = document.createElement("meta")
        metaThemeColor.setAttribute("name", "theme-color")
        document.head.appendChild(metaThemeColor)
      }
      metaThemeColor.setAttribute("content", corFinal)

      return () => {
        document.body.style.backgroundColor = ''
      }
    }
  }, [resultado?.loja?.cor_primaria, brandColor])

  const handleBuscar = async (e: React.FormEvent) => {
    e.preventDefault()
    const nums = wpp.replace(/\D/g, '')
    if (nums.length < 10) return
    setCarregando(true)
    setBuscado(false)
    try {
      const res = await fetch(`${API}/api/v1/pedidos/por-whatsapp?slug=${slug}&whatsapp=${nums}`)
      if (res.ok) {
        const data = await res.json()
        setResultado(data)
        if (data.loja?.cor_primaria) {
          setBrandColor(data.loja.cor_primaria)
        }
      } else {
        setResultado({ pedidos: [], loja: null, cliente: null })
      }
    } catch {
      setResultado({ pedidos: [], loja: null, cliente: null })
    } finally {
      setCarregando(false)
      setBuscado(true)
    }
  }

  const pedidos: any[] = resultado?.pedidos || []

  return (
    <main className="min-h-screen bg-zinc-50 pb-16 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-zinc-100 sticky top-0 z-20 shadow-sm">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <Link
            href={`/${slug}`}
            className="p-2 -ml-2 rounded-xl hover:bg-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-zinc-600" />
          </Link>
          <h1 className="font-black text-zinc-900 text-base">Meus Pedidos</h1>
          {resultado?.loja && (
            <span className="ml-auto text-xs font-semibold text-zinc-400 truncate max-w-[120px]">
              {resultado.loja.nome}
            </span>
          )}
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-5">
        {/* Card de busca */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-5">
          <div className="flex items-center gap-3 mb-5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: `${brandColor}18` }}
            >
              <ClipboardList className="w-5 h-5" style={{ color: brandColor }} />
            </div>
            <div>
              <p className="font-black text-zinc-900 text-sm leading-tight">Acompanhe seus pedidos</p>
              <p className="text-xs text-zinc-500 font-medium mt-0.5">
                Digite o WhatsApp usado no momento do pedido
              </p>
            </div>
          </div>

          <form onSubmit={handleBuscar} className="flex gap-2">
            <input
              type="tel"
              inputMode="numeric"
              placeholder="(11) 99999-9999"
              value={wpp}
              onChange={e => setWpp(formatarInput(e.target.value))}
              className="flex-1 border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900 font-bold text-base focus:outline-none focus:ring-2 transition-all"
              style={{ '--tw-ring-color': brandColor } as React.CSSProperties}
              required
            />
            <button
              type="submit"
              disabled={carregando || wpp.replace(/\D/g, '').length < 10}
              className="px-5 py-3 rounded-xl font-bold text-white text-sm flex items-center gap-2 disabled:opacity-40 active:scale-95 transition-all"
              style={{ background: brandColor }}
            >
              {carregando
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Search className="w-4 h-4" />}
              {!carregando && 'Buscar'}
            </button>
          </form>
        </div>

        {/* Resultados */}
        {buscado && resultado && (
          <div className="space-y-3">
            {resultado.cliente && pedidos.length > 0 && (
              <p className="text-sm font-semibold text-zinc-500 px-1">
                Olá, <span className="text-zinc-900 font-black">{resultado.cliente.nome}</span>
                {' '}— {pedidos.length} pedido{pedidos.length !== 1 ? 's' : ''} encontrado{pedidos.length !== 1 ? 's' : ''}
              </p>
            )}

            {pedidos.length === 0 && (
              <div className="bg-white rounded-2xl border border-zinc-100 p-10 text-center">
                <Package className="w-12 h-12 text-zinc-200 mx-auto mb-3" />
                <h3 className="font-black text-zinc-800 mb-1">Nenhum pedido encontrado</h3>
                <p className="text-sm text-zinc-400 font-medium">
                  {resultado.cliente === null
                    ? 'Esse número não tem pedidos registrados aqui.'
                    : 'Nenhum pedido encontrado para esse número.'}
                </p>
                <Link
                  href={`/${slug}`}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white"
                  style={{ background: brandColor }}
                >
                  Ver cardápio
                </Link>
              </div>
            )}

            {pedidos.map((pedido: any) => {
              const st = STATUS_MAP[pedido.status] || STATUS_MAP['PENDENTE']
              const data = new Date(pedido.criado_em)
              const dataFmt = data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
              const horaFmt = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
              const itens: any[] = pedido.itens_pedido || []

              return (
                <Link
                  key={pedido.id}
                  href={`/acompanhar/${pedido.id}`}
                  className="block bg-white rounded-2xl border border-zinc-100 shadow-sm p-4 hover:border-zinc-200 transition-all active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <span className="font-black text-zinc-900 text-lg tracking-tight">
                        {pedido.codigo_curto || '#???'}
                      </span>
                      <p className="text-xs text-zinc-400 font-medium mt-0.5">
                        {dataFmt} · {horaFmt}
                      </p>
                    </div>
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border"
                      style={{ color: st.color, background: st.bg, borderColor: `${st.color}30` }}
                    >
                      {st.icon} {st.label}
                    </span>
                  </div>

                  {itens.length > 0 && (
                    <p className="text-xs text-zinc-500 font-medium mb-2 line-clamp-1">
                      {itens.map((i: any) => `${i.quantidade}x ${i.produtos?.nome || '?'}`).join(' · ')}
                    </p>
                  )}

                  {pedido.tipo_entrega === 'retirada' && resultado?.loja?.endereco_completo && (
                    <div className="flex items-start gap-1.5 mb-3 bg-zinc-50 rounded-xl px-3 py-2">
                      <Store className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                      <p className="text-xs font-medium text-zinc-500">
                        <span className="font-bold text-zinc-700">Retirada em: </span>
                        {resultado.loja.endereco_completo}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-50">
                    <span className="font-black text-zinc-900 text-base">
                      R$ {Number(pedido.total).toFixed(2).replace('.', ',')}
                    </span>
                    <span className="text-xs font-bold" style={{ color: brandColor }}>
                      Ver detalhes →
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}