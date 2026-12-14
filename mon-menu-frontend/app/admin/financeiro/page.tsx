"use client"

export const runtime = 'edge'

import { useState, useEffect, useMemo } from 'react'
import { Plus, Trash2, TrendingUp, TrendingDown, DollarSign, Wallet, Target, BarChart3, PiggyBank, X } from 'lucide-react'
import { API } from '@/lib/api'
import { adminFetchOptionsWithToken } from '@/lib/auth'

interface Gasto {
  id: string
  nome: string
  valor: number
  tipo: 'mensal' | 'investimento' | 'eventual'
  data: string
}

interface Stats {
  total_lojas: number
  lojas_ativas: number
  lojas_pendentes: number
  gmv: number
  mrr: number
  receita_plataforma_total: number
  receita_adesao_total: number
}

const TIPOS: Record<Gasto['tipo'], { label: string; cor: string }> = {
  mensal:       { label: 'Mensal Fixo',  cor: 'bg-red-500/10 text-red-400 border-red-500/20' },
  investimento: { label: 'Investimento', cor: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  eventual:     { label: 'Eventual',     cor: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
}

const STORAGE_KEY = 'monmenu_admin_gastos'

function loadGastos(): Gasto[] {
  if (typeof window === 'undefined') return []
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') }
  catch { return [] }
}

function saveGastos(g: Gasto[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(g))
}

export default function FinanceiroAdmin() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [mounted, setMounted] = useState(false)

  const [modalAberto, setModalAberto] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const [novoValor, setNovoValor] = useState('')
  const [novoTipo, setNovoTipo] = useState<Gasto['tipo']>('mensal')

  useEffect(() => {
    adminFetchOptionsWithToken()
      .then(ao => fetch(`${API}/api/v1/lojas/admin-stats`, ao))
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setStats(data) })
      .catch(console.error)
      .finally(() => setCarregando(false))
  }, [])

  useEffect(() => {
    setMounted(true)
    setGastos(loadGastos())
  }, [])

  const adicionarGasto = () => {
    if (!novoNome.trim() || !novoValor || parseFloat(novoValor) <= 0) return
    const novo: Gasto = {
      id: Date.now().toString(),
      nome: novoNome.trim(),
      valor: parseFloat(novoValor),
      tipo: novoTipo,
      data: new Date().toISOString().split('T')[0],
    }
    const updated = [novo, ...gastos]
    setGastos(updated)
    saveGastos(updated)
    setNovoNome(''); setNovoValor(''); setNovoTipo('mensal')
    setModalAberto(false)
  }

  const removerGasto = (id: string) => {
    const updated = gastos.filter(g => g.id !== id)
    setGastos(updated)
    saveGastos(updated)
  }

  const metricas = useMemo(() => {
    const mrr = stats?.mrr ?? 0
    const adesoes = stats?.receita_plataforma_total ?? stats?.receita_adesao_total ?? 0
    const gmv = stats?.gmv ?? 0
    const arr = mrr * 12
    const gastosMensais = gastos.filter(g => g.tipo === 'mensal').reduce((s, g) => s + g.valor, 0)
    const gastosInvestimentos = gastos.filter(g => g.tipo === 'investimento').reduce((s, g) => s + g.valor, 0)
    const gastosEventuais = gastos.filter(g => g.tipo === 'eventual').reduce((s, g) => s + g.valor, 0)
    const totalGastos = gastosMensais + gastosInvestimentos + gastosEventuais
    const totalGastosMensais = gastosMensais + gastosEventuais
    const lucroLiquido = mrr - totalGastosMensais
    const margem = mrr > 0 ? (lucroLiquido / mrr) * 100 : 0
    return { mrr, arr, adesoes, gmv, gastosMensais, gastosInvestimentos, gastosEventuais, totalGastos, totalGastosMensais, lucroLiquido, margem }
  }, [stats, gastos])

  function fmt(v: number) {
    return v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
  }

  const corMargem = metricas.margem >= 50 ? 'text-emerald-400' : metricas.margem >= 20 ? 'text-amber-400' : 'text-red-400'
  const corLucro = metricas.lucroLiquido >= 0 ? 'text-emerald-400' : 'text-red-400'

  if (!mounted) return null

  return (
    <div className="space-y-8 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight">Faturamento Mon Menu</h2>
          <p className="text-zinc-500 text-sm mt-0.5">Receitas, gastos operacionais e margem de lucro.</p>
        </div>
        <button
          onClick={() => setModalAberto(true)}
          className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 font-bold py-2.5 px-4 rounded-xl transition-colors text-sm"
        >
          <Plus className="w-4 h-4" /> Registrar Gasto
        </button>
      </div>

      {/* Receita */}
      <section>
        <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-widest mb-3">Receita Recorrente</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'MRR', value: `R$ ${fmt(metricas.mrr)}`, sub: `${stats?.lojas_ativas ?? 0} lojas ativas`, icon: <DollarSign className="w-5 h-5" />, highlight: true },
            { label: 'ARR (Projeção)', value: `R$ ${fmt(metricas.arr)}`, sub: 'MRR × 12 meses', icon: <TrendingUp className="w-5 h-5" />, highlight: false },
            { label: 'Receita Total Kirvano', value: `R$ ${fmt(metricas.adesoes)}`, sub: `${stats?.total_lojas ?? 0} vendas acumuladas`, icon: <PiggyBank className="w-5 h-5" />, highlight: false },
            { label: 'GMV Plataforma', value: `R$ ${fmt(metricas.gmv)}`, sub: 'Total pedidos transacionados', icon: <BarChart3 className="w-5 h-5" />, highlight: false },
          ].map(card => (
            <div
              key={card.label}
              className={`rounded-2xl p-5 border ${card.highlight ? 'bg-orange-600 border-orange-500' : 'bg-zinc-900 border-zinc-800'}`}
            >
              <div className={`p-2 rounded-xl mb-3 inline-flex ${card.highlight ? 'bg-white/10 text-white' : 'bg-orange-500/10 text-orange-400'}`}>
                {card.icon}
              </div>
              <p className={`text-xs font-semibold ${card.highlight ? 'text-orange-200' : 'text-zinc-500'}`}>{card.label}</p>
              <p className={`text-2xl font-black mt-1 tabular-nums ${card.highlight ? 'text-white' : 'text-white'}`}>
                {carregando ? '—' : card.value}
              </p>
              <p className={`text-xs mt-1 ${card.highlight ? 'text-orange-200/70' : 'text-zinc-600'}`}>{card.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Resultado */}
      <section>
        <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-widest mb-3">Resultado Mensal</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-red-400" />
              <p className="text-xs font-semibold text-zinc-500">Gastos Mensais Fixos</p>
            </div>
            <p className="text-2xl font-black text-red-400 tabular-nums">R$ {fmt(metricas.gastosMensais)}</p>
            <p className="text-xs text-zinc-600 mt-1">{gastos.filter(g => g.tipo === 'mensal').length} item(ns)</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="w-4 h-4 text-zinc-500" />
              <p className="text-xs font-semibold text-zinc-500">Lucro Líquido Estimado</p>
            </div>
            <p className={`text-2xl font-black tabular-nums ${corLucro}`}>R$ {fmt(metricas.lucroLiquido)}</p>
            <p className="text-xs text-zinc-600 mt-1">MRR − gastos mensais e eventuais</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-zinc-500" />
              <p className="text-xs font-semibold text-zinc-500">Margem de Lucro</p>
            </div>
            <p className={`text-2xl font-black tabular-nums ${corMargem}`}>{metricas.margem.toFixed(1)}%</p>
            <div className="mt-2 bg-zinc-800 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${metricas.margem >= 50 ? 'bg-emerald-500' : metricas.margem >= 20 ? 'bg-amber-500' : 'bg-red-500'}`}
                style={{ width: `${Math.min(100, Math.max(0, metricas.margem))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Lista de gastos */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-widest">Gastos Cadastrados</p>
          <span className="text-xs text-zinc-600 font-medium">
            Total: <strong className="text-zinc-400">R$ {fmt(metricas.totalGastos)}</strong>
          </span>
        </div>

        {gastos.length === 0 ? (
          <div className="bg-zinc-900 border border-dashed border-zinc-700 rounded-2xl p-10 text-center">
            <Wallet className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-600 font-medium">Nenhum gasto cadastrado.</p>
            <p className="text-xs text-zinc-700 mt-1">Clique em "Registrar Gasto" para adicionar servidores, ferramentas, etc.</p>
          </div>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-600 text-xs uppercase tracking-wider">
                  <th className="px-5 py-3 text-left font-bold">Descrição</th>
                  <th className="px-5 py-3 text-left font-bold">Tipo</th>
                  <th className="px-5 py-3 text-right font-bold">Valor</th>
                  <th className="px-5 py-3 text-center font-bold">Data</th>
                  <th className="px-5 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {gastos.map(g => (
                  <tr key={g.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-zinc-200">{g.nome}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex px-2 py-0.5 text-xs font-bold rounded-full border ${TIPOS[g.tipo].cor}`}>
                        {TIPOS[g.tipo].label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-black text-red-400 tabular-nums">
                      − R$ {fmt(g.valor)}
                    </td>
                    <td className="px-5 py-3.5 text-center text-xs text-zinc-600 font-medium">
                      {new Date(g.data + 'T00:00:00').toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => removerGasto(g.id)}
                        className="p-1.5 text-zinc-700 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-zinc-700">
                <tr>
                  <td className="px-5 py-3 font-black text-zinc-400 text-sm" colSpan={2}>TOTAL</td>
                  <td className="px-5 py-3 text-right font-black text-red-400 tabular-nums">
                    − R$ {fmt(metricas.totalGastos)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Breakdown por tipo */}
      {gastos.length > 0 && (
        <section>
          <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-widest mb-3">Breakdown por Tipo</p>
          <div className="grid grid-cols-3 gap-3">
            {(Object.entries(TIPOS) as [Gasto['tipo'], typeof TIPOS[Gasto['tipo']]][]).map(([tipo, meta]) => {
              const total = gastos.filter(g => g.tipo === tipo).reduce((s, g) => s + g.valor, 0)
              const count = gastos.filter(g => g.tipo === tipo).length
              return (
                <div key={tipo} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                  <span className={`inline-flex px-2 py-0.5 text-xs font-bold rounded-full border ${meta.cor} mb-3`}>
                    {meta.label}
                  </span>
                  <p className="text-xl font-black text-white tabular-nums">R$ {fmt(total)}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">{count} item{count !== 1 && 's'}</p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Modal de novo gasto */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-md rounded-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
              <div>
                <h3 className="font-black text-lg text-white">Registrar Gasto</h3>
                <p className="text-xs text-zinc-600 mt-0.5">Servidores, ferramentas, anúncios, etc.</p>
              </div>
              <button
                onClick={() => setModalAberto(false)}
                className="p-2 rounded-xl border border-zinc-700 text-zinc-500 hover:text-white hover:border-zinc-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Descrição</label>
                <input
                  autoFocus
                  type="text"
                  value={novoNome}
                  onChange={e => setNovoNome(e.target.value)}
                  placeholder="Ex: Render (backend)"
                  className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-orange-500/50 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Valor (R$)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={novoValor}
                    onChange={e => setNovoValor(e.target.value)}
                    placeholder="0,00"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-3 text-sm font-bold outline-none focus:border-orange-500/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Tipo</label>
                  <select
                    value={novoTipo}
                    onChange={e => setNovoTipo(e.target.value as Gasto['tipo'])}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-3 text-sm outline-none focus:border-orange-500/50 transition-colors"
                  >
                    {(Object.entries(TIPOS) as [Gasto['tipo'], typeof TIPOS[Gasto['tipo']]][]).map(([v, m]) => (
                      <option key={v} value={v}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  onClick={() => setModalAberto(false)}
                  className="flex-1 py-3 rounded-xl border border-zinc-700 text-zinc-400 font-bold text-sm hover:bg-zinc-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={adicionarGasto}
                  disabled={!novoNome.trim() || !novoValor || parseFloat(novoValor) <= 0}
                  className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold text-sm transition-colors active:scale-95"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
