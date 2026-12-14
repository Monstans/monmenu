'use client'

export const runtime = 'edge'

import { useState, useEffect } from 'react'
import { Users, Clock, CheckCircle2, Send, Phone, Mail, Calendar, RefreshCw } from 'lucide-react'
import { API } from '@/lib/api'
import { adminFetchOptionsWithToken } from '@/lib/auth'

interface Loja {
  id: string
  nome: string
  slug: string
  ativo: boolean
  onboarding_status: 'PENDENTE_SETUP' | 'ATIVO'
  cor_primaria: string
}

interface Cliente {
  id: string
  loja_id: string
  email_cliente: string
  nome_cliente: string
  telefone_cliente: string | null
  plano: string
  valor: number
  kirvano_sale_id: string | null
  status: 'ATIVA' | 'CANCELADA' | 'REEMBOLSADA'
  created_at: string
  lojas: Loja | null
}

const PLANO_COR: Record<string, string> = {
  MENSAL:     'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  SEMESTRAL:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  ANUAL:      'bg-purple-500/10 text-purple-400 border-purple-500/20',
  VITALICIO:  'bg-amber-500/10 text-amber-400 border-amber-500/20',
}

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function ClientesAdmin() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState<string | null>(null)  // loja_id sendo processado

  const carregar = () => {
    setCarregando(true)
    adminFetchOptionsWithToken()
      .then(ao => fetch(`${API}/api/v1/lojas/clientes`, ao))
      .then(r => r.ok ? r.json() : [])
      .then(data => setClientes(data))
      .catch(console.error)
      .finally(() => setCarregando(false))
  }

  useEffect(() => { carregar() }, [])

  const enviarAcesso = async (lojaId: string, nomeCliente: string) => {
    if (!confirm(`Enviar acesso para ${nomeCliente}?\n\nO cliente receberá um e-mail do Supabase para definir a senha e acessar o painel.`)) return
    setEnviando(lojaId)
    try {
      const res = await fetch(
        `${API}/api/v1/lojas/${lojaId}/enviar-acesso`,
        await adminFetchOptionsWithToken({ method: 'POST' }),
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.detail || 'Erro desconhecido')
      alert(`✅ ${json.mensagem}`)
      carregar()
    } catch (e: any) {
      alert(`❌ Erro: ${e.message}`)
    } finally {
      setEnviando(null)
    }
  }

  const pendentes = clientes.filter(c => c.lojas?.onboarding_status === 'PENDENTE_SETUP')
  const ativos    = clientes.filter(c => c.lojas?.onboarding_status !== 'PENDENTE_SETUP')

  return (
    <div className="space-y-8 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight">Clientes</h2>
          <p className="text-zinc-500 text-sm mt-0.5">
            {pendentes.length > 0
              ? `${pendentes.length} aguardando setup · ${ativos.length} ativos`
              : `${ativos.length} clientes ativos`}
          </p>
        </div>
        <button
          onClick={carregar}
          disabled={carregando}
          className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-400 font-bold py-2 px-3 rounded-xl transition-colors text-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total clientes',    value: clientes.length,   icon: <Users className="w-4 h-4" />,        cor: 'text-white' },
          { label: 'Aguardando setup',  value: pendentes.length,  icon: <Clock className="w-4 h-4" />,        cor: pendentes.length > 0 ? 'text-amber-400' : 'text-white' },
          { label: 'Ativos',            value: ativos.length,     icon: <CheckCircle2 className="w-4 h-4" />, cor: 'text-emerald-400' },
          { label: 'Receita total',     value: `R$ ${fmt(clientes.reduce((s, c) => s + c.valor, 0))}`, icon: null, cor: 'text-orange-400' },
        ].map(k => (
          <div key={k.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-1">
              {k.icon && <span className="text-zinc-500">{k.icon}</span>}
              <p className="text-xs font-semibold text-zinc-500">{k.label}</p>
            </div>
            <p className={`text-2xl font-black tabular-nums ${k.cor}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Pendentes */}
      {pendentes.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-amber-400" />
            <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
              Aguardando Setup ({pendentes.length})
            </p>
          </div>

          <div className="space-y-3">
            {pendentes.map(c => (
              <div
                key={c.id}
                className="bg-zinc-900 border border-amber-500/30 rounded-2xl p-5 flex flex-col md:flex-row md:items-center gap-4"
              >
                {/* Info cliente */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <p className="text-xs text-zinc-600 font-medium mb-0.5">Cliente</p>
                    <p className="font-black text-white text-sm">{c.nome_cliente}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Mail className="w-3 h-3 text-zinc-600" />
                      <p className="text-xs text-zinc-400 font-medium">{c.email_cliente}</p>
                    </div>
                    {c.telefone_cliente && (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Phone className="w-3 h-3 text-zinc-600" />
                        <p className="text-xs text-zinc-400 font-medium">{c.telefone_cliente}</p>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-zinc-600 font-medium mb-0.5">Compra</p>
                    <span className={`inline-flex px-2 py-0.5 text-xs font-bold rounded-full border ${PLANO_COR[c.plano] ?? PLANO_COR.MENSAL}`}>
                      {c.plano}
                    </span>
                    <p className="text-sm font-black text-white mt-1">R$ {fmt(c.valor)}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Calendar className="w-3 h-3 text-zinc-600" />
                      <p className="text-xs text-zinc-500">{fmtDate(c.created_at)}</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-600 font-medium mb-0.5">Loja no painel</p>
                    {c.lojas ? (
                      <>
                        <p className="text-sm font-bold text-zinc-300">{c.lojas.nome}</p>
                        <p className="text-xs text-zinc-600 font-mono mt-0.5">/{c.lojas.slug}</p>
                        <a
                          href={`/admin/lojas/${c.lojas.id}`}
                          className="text-xs text-orange-400 hover:text-orange-300 font-bold mt-1 inline-block"
                        >
                          Configurar loja →
                        </a>
                      </>
                    ) : (
                      <p className="text-xs text-zinc-600">Sem loja vinculada</p>
                    )}
                  </div>
                </div>

                {/* Ação */}
                <div className="shrink-0">
                  <button
                    onClick={() => c.lojas && enviarAcesso(c.lojas.id, c.nome_cliente)}
                    disabled={!c.lojas || enviando === c.lojas?.id}
                    className="flex items-center gap-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-black py-2.5 px-5 rounded-xl transition-colors text-sm active:scale-95"
                  >
                    {enviando === c.lojas?.id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Enviar Acesso
                  </button>
                  <p className="text-[10px] text-zinc-700 mt-1.5 text-center">
                    Configure o cardápio antes
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Todos os clientes */}
      <section>
        <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-widest mb-3">
          Todos os Clientes ({clientes.length})
        </p>

        {carregando ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-10 text-center">
            <RefreshCw className="w-6 h-6 text-zinc-700 animate-spin mx-auto mb-2" />
            <p className="text-zinc-600 text-sm">Carregando...</p>
          </div>
        ) : clientes.length === 0 ? (
          <div className="bg-zinc-900 border border-dashed border-zinc-700 rounded-2xl p-10 text-center">
            <Users className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-600 font-medium">Nenhuma venda registrada ainda.</p>
            <p className="text-xs text-zinc-700 mt-1">As vendas da Kirvano aparecerão aqui automaticamente.</p>
          </div>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-600 text-xs uppercase tracking-wider">
                  <th className="px-5 py-3 text-left font-bold">Cliente</th>
                  <th className="px-5 py-3 text-left font-bold">Plano</th>
                  <th className="px-5 py-3 text-right font-bold">Valor</th>
                  <th className="px-5 py-3 text-center font-bold">Data</th>
                  <th className="px-5 py-3 text-center font-bold">Status</th>
                  <th className="px-5 py-3 text-center font-bold">Loja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {clientes.map(c => (
                  <tr key={c.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-zinc-200">{c.nome_cliente}</p>
                      <p className="text-xs text-zinc-600 mt-0.5">{c.email_cliente}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex px-2 py-0.5 text-xs font-bold rounded-full border ${PLANO_COR[c.plano] ?? PLANO_COR.MENSAL}`}>
                        {c.plano}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-black text-white tabular-nums">
                      R$ {fmt(c.valor)}
                    </td>
                    <td className="px-5 py-3.5 text-center text-xs text-zinc-500">
                      {fmtDate(c.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {c.lojas?.onboarding_status === 'PENDENTE_SETUP' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-full border bg-amber-500/10 text-amber-400 border-amber-500/20">
                          <Clock className="w-3 h-3" /> Setup
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-full border bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Ativo
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {c.lojas ? (
                        <a
                          href={`/admin/lojas/${c.lojas.id}`}
                          className="text-xs text-orange-400 hover:text-orange-300 font-bold"
                        >
                          {c.lojas.nome}
                        </a>
                      ) : (
                        <span className="text-xs text-zinc-700">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

    </div>
  )
}
