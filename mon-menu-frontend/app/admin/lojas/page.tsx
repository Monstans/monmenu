"use client"

export const runtime = 'edge'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Power, Trash2, Search, ExternalLink, Phone, Mail, ShoppingBag, TrendingUp } from 'lucide-react'
import { API } from '@/lib/api'
import { adminFetchOptionsWithToken } from '@/lib/auth'

interface LojaStats {
  id: string
  nome: string
  slug: string
  dominio: string
  email_dono: string
  whatsapp_dono: string
  cor_primaria: string
  ativo: boolean
  plano: string | null
  created_at: string
  total_pedidos: number
  gmv_loja: number
  ultimo_pedido: string | null
}

export default function GestaoLojas() {
  const [lojas, setLojas] = useState<LojaStats[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')

  useEffect(() => {
    adminFetchOptionsWithToken()
      .then(ao => fetch(`${API}/api/v1/lojas/admin-lojas-stats`, ao))
      .then(r => r.json())
      .then(data => setLojas(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setCarregando(false))
  }, [])

  const handleToggleStatus = async (id: string, ativoAtual: boolean) => {
    const novoStatus = !ativoAtual
    setLojas(prev => prev.map(l => l.id === id ? { ...l, ativo: novoStatus } : l))
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}/status`, await adminFetchOptionsWithToken({
        method: 'PATCH',
        body: JSON.stringify({ ativo: novoStatus })
      }))
      if (!res.ok) throw new Error()
    } catch {
      setLojas(prev => prev.map(l => l.id === id ? { ...l, ativo: ativoAtual } : l))
      alert('Erro ao mudar status. Revertendo.')
    }
  }

  const handleDeletar = async (id: string, nome: string) => {
    if (window.prompt(`ATENÇÃO: Digite "DELETAR" para confirmar a exclusão de "${nome}":`) !== 'DELETAR') return
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}`, await adminFetchOptionsWithToken({ method: 'DELETE' }))
      if (res.ok) setLojas(prev => prev.filter(l => l.id !== id))
      else throw new Error()
    } catch {
      alert('Não foi possível excluir a loja.')
    }
  }

  const lojasFiltradas = lojas.filter(l =>
    l.nome.toLowerCase().includes(busca.toLowerCase()) ||
    l.email_dono?.toLowerCase().includes(busca.toLowerCase()) ||
    l.slug?.toLowerCase().includes(busca.toLowerCase())
  )

  const totalGMV = lojas.reduce((s, l) => s + l.gmv_loja, 0)
  const totalAtivas = lojas.filter(l => l.ativo !== false).length

  function formatDate(iso: string | null) {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })
  }

  function formatPhone(raw: string) {
    if (!raw) return '—'
    const n = raw.replace(/\D/g, '')
    if (n.length === 11) return `(${n.slice(0,2)}) ${n.slice(2,7)}-${n.slice(7)}`
    if (n.length === 10) return `(${n.slice(0,2)}) ${n.slice(2,6)}-${n.slice(6)}`
    return raw
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">

      {/* Header */}
      <div>
        <h2 className="text-2xl font-black text-white tracking-tight">Gestão de Clientes</h2>
        <p className="text-zinc-500 text-sm mt-0.5">Todas as lojas ativas com dados detalhados.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total de Lojas', value: lojas.length, icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/><path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9"/><path d="M12 3v6"/></svg>, accent: 'text-orange-400 bg-orange-500/10' },
          { label: 'Lojas Ativas', value: totalAtivas, icon: <Power className="w-4 h-4" />, accent: 'text-emerald-400 bg-emerald-500/10' },
          { label: 'Total Pedidos', value: lojas.reduce((s, l) => s + l.total_pedidos, 0), icon: <ShoppingBag className="w-4 h-4" />, accent: 'text-blue-400 bg-blue-500/10' },
          { label: 'GMV Total', value: `R$ ${totalGMV.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: <TrendingUp className="w-4 h-4" />, accent: 'text-purple-400 bg-purple-500/10' },
        ].map(card => (
          <div key={card.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <div className={`inline-flex p-2 rounded-xl mb-3 ${card.accent}`}>{card.icon}</div>
            <p className="text-xs text-zinc-600 font-semibold">{card.label}</p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">{carregando ? '—' : card.value}</p>
          </div>
        ))}
      </div>

      {/* Tabela */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
            <input
              type="text"
              placeholder="Buscar nome, email ou slug..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white font-medium outline-none focus:border-orange-500/50 transition-colors placeholder-zinc-600"
            />
          </div>
          <span className="text-xs text-zinc-600 font-medium">{lojasFiltradas.length} resultado{lojasFiltradas.length !== 1 && 's'}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-600 text-xs uppercase tracking-wider">
                <th className="px-5 py-3 font-bold">Loja</th>
                <th className="px-5 py-3 font-bold">Contato</th>
                <th className="px-5 py-3 font-bold text-center">Pedidos</th>
                <th className="px-5 py-3 font-bold text-right">GMV</th>
                <th className="px-5 py-3 font-bold text-center">Último Pedido</th>
                <th className="px-5 py-3 font-bold text-center">Desde</th>
                <th className="px-5 py-3 font-bold text-center">Status</th>
                <th className="px-5 py-3 font-bold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {carregando ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-zinc-600 animate-pulse font-medium">
                    Carregando...
                  </td>
                </tr>
              ) : lojasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-zinc-600 font-medium">
                    Nenhuma loja encontrada.
                  </td>
                </tr>
              ) : lojasFiltradas.map(loja => (
                <tr
                  key={loja.id}
                  className={`transition-colors ${loja.ativo !== false ? 'hover:bg-zinc-800/40' : 'opacity-50 hover:bg-zinc-800/20'}`}
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white text-sm shrink-0"
                        style={{ backgroundColor: loja.cor_primaria || '#ea580c' }}
                      >
                        {loja.nome?.charAt(0)?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-white leading-tight">{loja.nome}</p>
                        <p className="text-xs text-zinc-600 font-mono">{loja.slug}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <Mail className="w-3 h-3 text-zinc-600 shrink-0" />
                        <span className="truncate max-w-[160px]">{loja.email_dono || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <Phone className="w-3 h-3 text-zinc-600 shrink-0" />
                        <span>{formatPhone(loja.whatsapp_dono)}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-center">
                    <span className="font-black text-white">{loja.total_pedidos}</span>
                  </td>

                  <td className="px-5 py-4 text-right">
                    <span className="font-bold text-zinc-300 tabular-nums">
                      R$ {loja.gmv_loja.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-center text-xs text-zinc-600 font-medium">
                    {formatDate(loja.ultimo_pedido)}
                  </td>

                  <td className="px-5 py-4 text-center text-xs text-zinc-600 font-medium">
                    {formatDate(loja.created_at)}
                  </td>

                  <td className="px-5 py-4 text-center">
                    <span className={`inline-flex px-2.5 py-1 text-xs font-bold rounded-full border ${
                      loja.ativo !== false
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {loja.ativo !== false ? 'Ativa' : 'Bloqueada'}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/admin/lojas/${loja.id}`}
                        title="Ver detalhes"
                        className="p-1.5 bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 rounded-lg transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        onClick={() => handleToggleStatus(loja.id, loja.ativo)}
                        title={loja.ativo !== false ? 'Bloquear' : 'Reativar'}
                        className={`p-1.5 rounded-lg transition-colors ${
                          loja.ativo !== false
                            ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletar(loja.id, loja.nome)}
                        title="Excluir permanentemente"
                        className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  )
}
