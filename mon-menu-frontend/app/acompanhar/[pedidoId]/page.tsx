"use client"

export const runtime = 'edge'

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  CheckCircle2, Clock, ChefHat, Bike, XCircle,
  RefreshCw, ShoppingBag, MessageCircle, History, AlertTriangle
} from 'lucide-react'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const STATUS_CONFIG: Record<string, {
  label: string
  desc: string
  icon: React.ReactNode
  step: number
  cor: string
}> = {
  PENDENTE:   { label: 'Aguardando confirmação', desc: 'Sua mensagem chegou! A loja vai confirmar em breve.',    icon: <Clock className="w-8 h-8" />,         step: 1, cor: '#f59e0b' },
  PREPARANDO: { label: 'Em preparo',             desc: 'A cozinha está preparando seu pedido com carinho.',      icon: <ChefHat className="w-8 h-8" />,        step: 2, cor: '#8b5cf6' },
  ENTREGA:    { label: 'Saiu para entrega',       desc: 'Seu pedido está a caminho. Fique de olho!',             icon: <Bike className="w-8 h-8" />,           step: 3, cor: '#3b82f6' },
  NA_RUA:     { label: 'Na rua!',                desc: 'O entregador está a caminho da sua casa. 🛵',            icon: <Bike className="w-8 h-8" />,           step: 3, cor: '#3b82f6' },
  CONCLUIDO:  { label: 'Entregue!',              desc: 'Pedido entregue. Bom apetite!',                         icon: <CheckCircle2 className="w-8 h-8" />,    step: 4, cor: '#10b981' },
  FINALIZADO: { label: 'Finalizado',             desc: 'Pedido concluído com sucesso.',                         icon: <CheckCircle2 className="w-8 h-8" />,    step: 4, cor: '#10b981' },
  RECUSADO:   { label: 'Pedido recusado',        desc: 'A loja não pôde atender seu pedido. Tente novamente.',  icon: <XCircle className="w-8 h-8" />,         step: 0, cor: '#ef4444' },
  CANCELADO:  { label: 'Pedido cancelado',       desc: 'Este pedido foi cancelado.',                            icon: <XCircle className="w-8 h-8" />,         step: 0, cor: '#ef4444' },
}

const STATUS_LABEL: Record<string, string> = {
  PENDENTE: 'Aguardando', PREPARANDO: 'Em preparo', ENTREGA: 'Entrega', NA_RUA: 'Na rua',
  CONCLUIDO: 'Entregue', FINALIZADO: 'Finalizado', RECUSADO: 'Recusado', CANCELADO: 'Cancelado',
}

const STEPS = [
  { step: 1, label: 'Recebido',  icon: <ShoppingBag className="w-4 h-4" /> },
  { step: 2, label: 'Preparo',   icon: <ChefHat className="w-4 h-4" /> },
  { step: 3, label: 'Entrega',   icon: <Bike className="w-4 h-4" /> },
  { step: 4, label: 'Entregue',  icon: <CheckCircle2 className="w-4 h-4" /> },
]

function fmt(v: number) {
  return (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

function fmtData(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

// Banner de retorno do Checkout Pro (cartão MP)
function PagamentoBanner({ status }: { status: string | null }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setVisible(false), 8000)
    return () => clearTimeout(t)
  }, [status])

  if (!status || !visible) return null

  if (status === 'sucesso') {
    return (
      <div className="mx-4 mt-4 flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-bold text-emerald-800">Pagamento confirmado!</p>
          <p className="text-xs text-emerald-600 font-medium">Seu pagamento foi aprovado. A loja já recebeu seu pedido.</p>
        </div>
        <button onClick={() => setVisible(false)} className="ml-auto text-emerald-400 hover:text-emerald-600 text-lg leading-none">×</button>
      </div>
    )
  }

  if (status === 'pendente') {
    return (
      <div className="mx-4 mt-4 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
        <Clock className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-bold text-amber-800">Pagamento em análise</p>
          <p className="text-xs text-amber-600 font-medium">Seu pagamento está sendo processado. Aguarde a confirmação.</p>
        </div>
        <button onClick={() => setVisible(false)} className="ml-auto text-amber-400 hover:text-amber-600 text-lg leading-none">×</button>
      </div>
    )
  }

  if (status === 'falhou') {
    return (
      <div className="mx-4 mt-4 flex items-start gap-3 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
        <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-bold text-red-800">Pagamento não aprovado</p>
          <p className="text-xs text-red-600 font-medium">Houve um problema com seu pagamento. Entre em contato com a loja ou tente outro método.</p>
        </div>
        <button onClick={() => setVisible(false)} className="ml-auto text-red-400 hover:text-red-600 text-lg leading-none">×</button>
      </div>
    )
  }

  return null
}

export default function AcompanharPedido() {
  const { pedidoId } = useParams<{ pedidoId: string }>()
  const searchParams = useSearchParams()
  const pagamentoParam = searchParams.get('pagamento')

  const [pedido, setPedido] = useState<any>(null)
  const [carregando, setCarregando] = useState(true)
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date>(new Date())

  const buscar = async () => {
    try {
      const res = await fetch(`${API}/api/v1/pedidos/acompanhar/${pedidoId}`)
      if (res.ok) {
        setPedido(await res.json())
        setUltimaAtualizacao(new Date())
      }
    } catch { /* silencioso */ } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    buscar()
    const interval = setInterval(() => {
      if (!pedido || !['CONCLUIDO', 'FINALIZADO', 'RECUSADO', 'CANCELADO'].includes(pedido.status)) {
        buscar()
      }
    }, 10000)
    return () => clearInterval(interval)
  }, [pedidoId, pedido?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pedido?.loja_cor) return
    const cor = pedido.loja_cor
    document.body.style.backgroundColor = cor

    let metaThemeColor = document.querySelector("meta[name=theme-color]")
    if (!metaThemeColor) {
      metaThemeColor = document.createElement("meta")
      metaThemeColor.setAttribute("name", "theme-color")
      document.head.appendChild(metaThemeColor)
    }
    metaThemeColor.setAttribute("content", cor)

    return () => { document.body.style.backgroundColor = '' }
  }, [pedido?.loja_cor])

  if (carregando) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-zinc-200 border-t-orange-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (!pedido) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 text-center">
        <XCircle className="w-16 h-16 text-zinc-300 mb-4" />
        <h1 className="text-xl font-black text-zinc-800">Pedido não encontrado</h1>
        <p className="text-zinc-500 mt-2 text-sm">Verifique o link e tente novamente.</p>
      </div>
    )
  }

  const cfg = STATUS_CONFIG[pedido.status] || STATUS_CONFIG['PENDENTE']
  const brand = pedido.loja_cor || '#ea580c'
  const isTerminado = ['CONCLUIDO', 'FINALIZADO', 'RECUSADO', 'CANCELADO'].includes(pedido.status)
  const isRecusado = ['RECUSADO', 'CANCELADO'].includes(pedido.status)
  const itens: any[] = pedido.itens || []
  const historico: any[] = pedido.historico || []

  // Se pagamento está pendente e veio do cartão, mostra alerta específico
  const pagamentoPendente = pedido.status_pagamento === 'pendente' && pedido.metodo_pagamento?.toLowerCase().includes('cartão')

  return (
    <main className="min-h-screen bg-zinc-50 pb-10" style={{ '--brand': brand } as React.CSSProperties}>

      {/* Header colorido com status */}
      <div
        className="text-white px-6 pt-12 pb-16 text-center relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${brand} 0%, ${brand}cc 100%)` }}
      >
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_70%_50%,white,transparent_60%)]" />
        <div className="relative z-10">
          <div className="inline-flex w-20 h-20 rounded-[2rem] bg-white/20 items-center justify-center mb-4 shadow-xl">
            {cfg.icon}
          </div>
          <p className="text-white/70 text-xs font-bold uppercase tracking-widest mb-1">Pedido {pedido.codigo_curto}</p>
          <h1 className="text-3xl font-black tracking-tight">{cfg.label}</h1>
          <p className="text-white/80 text-sm mt-2 font-medium max-w-xs mx-auto">{cfg.desc}</p>
        </div>
      </div>

      {/* Banner de retorno do Checkout Pro */}
      <PagamentoBanner status={pagamentoParam} />

      {/* Aviso de pagamento pendente (cartão em análise, sem query param) */}
      {pagamentoPendente && !pagamentoParam && (
        <div className="mx-4 mt-4 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
          <Clock className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm font-medium text-amber-700">Aguardando confirmação do pagamento.</p>
        </div>
      )}

      <div className="max-w-md mx-auto px-4 mt-4 space-y-4">

        {/* Barra de progresso */}
        {!isRecusado && (
          <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-5">
            <div className="flex items-center justify-between relative">
              <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-zinc-100 mx-8" />
              <div
                className="absolute left-8 top-1/2 -translate-y-1/2 h-1 transition-all duration-500"
                style={{
                  width: `calc(${((cfg.step - 1) / 3) * 100}% - 0px)`,
                  backgroundColor: brand,
                }}
              />
              {STEPS.map(s => {
                const done = cfg.step >= s.step
                const active = cfg.step === s.step
                return (
                  <div key={s.step} className="relative flex flex-col items-center gap-2 z-10">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all ${done ? 'text-white' : 'bg-white text-zinc-300 border-zinc-200'}`}
                      style={done ? { backgroundColor: brand, borderColor: brand } : {}}
                    >
                      {s.icon}
                    </div>
                    <span className={`text-[10px] font-bold ${active ? 'text-zinc-900' : done ? 'text-zinc-500' : 'text-zinc-300'}`}>
                      {s.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Itens do pedido */}
        {itens.length > 0 && (
          <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-5 space-y-3">
            <h2 className="font-black text-zinc-900 text-sm uppercase tracking-wide">Itens</h2>
            <div className="space-y-2">
              {itens.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="font-medium text-zinc-700">
                    <span className="font-bold text-zinc-900 mr-1">{item.quantidade}×</span>
                    {item.produtos?.nome || 'Produto'}
                  </span>
                </div>
              ))}
            </div>
            {itens.map((item: any, i: number) => item.observacoes ? (
              <p key={`obs-${i}`} className="text-xs text-amber-600 font-medium pl-2 border-l-2 border-amber-300">
                {item.produtos?.nome}: {item.observacoes}
              </p>
            ) : null)}
          </div>
        )}

        {/* Resumo */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-5 space-y-3">
          <h2 className="font-black text-zinc-900 text-sm uppercase tracking-wide">Resumo</h2>
          <div className="space-y-2 text-sm">
            {[
              { label: 'Loja', value: pedido.loja_nome },
              { label: 'Tipo', value: pedido.tipo_entrega === 'RETIRADA' ? 'Retirada no local' : 'Entrega' },
              { label: 'Pagamento', value: pedido.metodo_pagamento },
              ...(Number(pedido.taxa_entrega) > 0 ? [{ label: 'Taxa entrega', value: `R$ ${fmt(pedido.taxa_entrega)}` }] : []),
              { label: 'Total', value: `R$ ${fmt(pedido.total)}` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-zinc-500 font-medium">{label}</span>
                <span className="font-bold text-zinc-900">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Atualização automática */}
        {!isTerminado && (
          <div className="flex items-center gap-2 text-xs text-zinc-400 justify-center">
            <RefreshCw className="w-3 h-3 animate-spin" style={{ animationDuration: '3s' }} />
            Atualizando automaticamente · {ultimaAtualizacao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        )}

        {/* Falar com a loja */}
        {pedido.loja_whatsapp && (
          <a
            href={`https://wa.me/${pedido.loja_whatsapp}?text=Oi!%20Tenho%20uma%20d%C3%BAvida%20sobre%20o%20pedido%20${pedido.codigo_curto || ''}.`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-bold text-white text-sm shadow-lg active:scale-[0.98] transition-all bg-emerald-500 hover:bg-emerald-400"
          >
            <MessageCircle className="w-4 h-4" />
            Falar com a loja
          </a>
        )}

        {/* Volta ao cardápio */}
        {pedido.loja_slug && (
          <Link
            href={`/${pedido.loja_slug}`}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-bold text-white text-sm shadow-lg active:scale-[0.98] transition-all"
            style={{ backgroundColor: brand }}
          >
            <ShoppingBag className="w-4 h-4" />
            {isTerminado ? 'Fazer novo pedido' : 'Ver cardápio'}
          </Link>
        )}

        {/* Histórico de pedidos */}
        {historico.length > 0 && (
          <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-5 space-y-3">
            <h2 className="font-black text-zinc-900 text-sm uppercase tracking-wide flex items-center gap-2">
              <History className="w-4 h-4 text-zinc-400" /> Seus pedidos anteriores
            </h2>
            <div className="space-y-3">
              {historico.map((h: any) => {
                const statusLabel = STATUS_LABEL[h.status] || h.status
                const isOk = ['CONCLUIDO', 'FINALIZADO'].includes(h.status)
                const isNeg = ['RECUSADO', 'CANCELADO'].includes(h.status)
                const hItens: any[] = h.itens_pedido || []
                return (
                  <div key={h.id} className="border border-zinc-100 rounded-xl p-3 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-black text-zinc-800 text-sm">{h.codigo_curto}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isOk ? 'bg-emerald-50 text-emerald-600' : isNeg ? 'bg-red-50 text-red-500' : 'bg-zinc-100 text-zinc-500'}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 font-medium">
                      {fmtData(h.criado_em)} · R$ {fmt(h.total)}
                    </p>
                    {hItens.length > 0 && (
                      <p className="text-xs text-zinc-400 truncate">
                        {hItens.map((it: any) => `${it.quantidade}× ${it.produtos?.nome || ''}`).join(', ')}
                      </p>
                    )}
                    <Link
                      href={`/acompanhar/${h.id}`}
                      className="text-xs font-bold underline"
                      style={{ color: brand }}
                    >
                      Ver pedido →
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>
    </main>
  )
}
