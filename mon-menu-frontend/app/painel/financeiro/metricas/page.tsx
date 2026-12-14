'use client';

export const runtime = 'edge'

import { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import {
  TrendingUp, ShoppingBag, Users, ArrowLeft,
  Loader2, BarChart2, RefreshCw, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

// ── Types ───────────────────────────────────────────────────────────────────

interface Metricas {
  faturamento_total: number;
  ticket_medio: number;
  total_pedidos: number;
  produtos_campeoes: { nome: string; quantidade: number }[];
  horarios_pico: { hora: string; pedidos: number }[];
  retencao_clientes: { novos: number; recorrentes: number };
}

// ── Constants ───────────────────────────────────────────────────────────────

const PERIODOS = [
  { key: 'hoje', label: 'Hoje' },
  { key: '7d',   label: '7 Dias' },
  { key: '30d',  label: '30 Dias' },
] as const;

type Periodo = typeof PERIODOS[number]['key'];

const BAR_COLORS = ['#9333ea', '#a855f7', '#7c3aed', '#8b5cf6', '#6d28d9'];
const PIE_COLORS = ['#9333ea', '#10b981'];

const R = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Custom Tooltip (component reference — NOT JSX element) ───────────────────

function DarkTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 shadow-xl text-xs">
      {label && <p className="text-zinc-400 font-bold mb-1">{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color || p.fill }} className="font-black">
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function MetricasPage() {
  const [periodo, setPeriodo] = useState<Periodo>('7d');
  const [dados, setDados]     = useState<Metricas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro]       = useState<string | null>(null);
  // Previne render do recharts antes da hidratação do cliente
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  // ── Toasts ──────────────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const toast = (msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  };

  // ── Fetch ────────────────────────────────────────────────────────────────
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await fetch(`${API}/api/v1/erp/metricas?periodo=${periodo}`, {
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado o passe livre aqui
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = body?.detail || `Erro ${res.status}`;
        setErro(msg);
        toast(msg, false);
        return;
      }
      setDados(await res.json());
    } catch (e: any) {
      const msg = `Erro de conexão: ${e?.message || 'verifique a internet'}`;
      setErro(msg);
      toast(msg, false);
    } finally {
      setCarregando(false);
    }
  }, [periodo]);

  useEffect(() => { carregar(); }, [carregar]);

  // ── Derived (safe — never mutate dados) ────────────────────────────────
  const pieData = dados
    ? [
        { name: 'Novos', value: dados.retencao_clientes.novos },
        { name: 'Recorrentes', value: dados.retencao_clientes.recorrentes },
      ]
    : [];

  const pieTotalZero = pieData.every(d => d.value === 0);

  // Sorted copy — never mutate dados.horarios_pico in-place
  const horariosOrdenadosPorPico = dados
    ? [...dados.horarios_pico].sort((a, b) => b.pedidos - a.pedidos)
    : [];

  const horarioPico = horariosOrdenadosPorPico[0];
  const maxPedidosHora = horarioPico?.pedidos ?? 0;

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-zinc-950 p-6 font-sans animate-in fade-in duration-500">

      {/* TOASTS */}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-sm font-bold border max-w-sm animate-in slide-in-from-right-4 duration-200 ${t.ok ? 'bg-zinc-900 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-red-500/40 text-red-300'}`}>
            {t.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {t.msg}
          </div>
        ))}
      </div>

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
          <Link href="/painel/financeiro"
            className="p-2 hover:bg-zinc-800 rounded-xl transition-colors text-zinc-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <BarChart2 className="w-8 h-8 text-purple-400" />
              Business Intelligence
            </h1>
            <p className="text-zinc-400 text-sm mt-1">Análise de desempenho da sua operação.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-zinc-900 border border-zinc-800 rounded-xl p-1 gap-1">
            {PERIODOS.map(p => (
              <button key={p.key} onClick={() => setPeriodo(p.key)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  periodo === p.key
                    ? 'bg-purple-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}>
                {p.label}
              </button>
            ))}
          </div>
          <button onClick={carregar} disabled={carregando}
            className="p-2.5 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors text-zinc-400 hover:text-white disabled:opacity-50"
            title="Recarregar">
            <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* LOADING */}
      {carregando && (
        <div className="flex flex-col items-center justify-center py-32 text-zinc-400">
          <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
          <p className="font-bold">Calculando métricas...</p>
        </div>
      )}

      {/* ERROR */}
      {!carregando && erro && (
        <div className="flex flex-col items-center justify-center py-32 text-zinc-400">
          <AlertTriangle className="w-10 h-10 text-red-400 mb-4" />
          <p className="font-bold text-red-400">{erro}</p>
          <button onClick={carregar}
            className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm font-bold transition-colors">
            Tentar novamente
          </button>
        </div>
      )}

      {!carregando && !erro && dados && mounted && (
        <>
          {/* ── KPI CARDS ─────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <div className="flex items-start justify-between mb-4">
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Faturamento</p>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
              </div>
              <p className="text-3xl font-black text-white">R$ {R(dados.faturamento_total)}</p>
              <p className="text-xs text-zinc-500 mt-1">receita bruta no período</p>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <div className="flex items-start justify-between mb-4">
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Ticket Médio</p>
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-purple-400" />
                </div>
              </div>
              <p className="text-3xl font-black text-white">R$ {R(dados.ticket_medio)}</p>
              <p className="text-xs text-zinc-500 mt-1">valor médio por pedido</p>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <div className="flex items-start justify-between mb-4">
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Total de Pedidos</p>
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
                  <Users className="w-4 h-4 text-blue-400" />
                </div>
              </div>
              <p className="text-3xl font-black text-white">{dados.total_pedidos}</p>
              <p className="text-xs text-zinc-500 mt-1">pedidos no período</p>
            </div>
          </div>

          {/* ── GRÁFICOS LINHA 1 ───────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

            {/* Produtos Campeões */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-sm font-black text-white mb-5 flex items-center gap-2">
                <span className="text-lg">🏆</span> Produtos Campeões
                <span className="text-[10px] font-normal text-zinc-500 ml-1">top 5 por unidades vendidas</span>
              </h3>
              {dados.produtos_campeoes.length === 0 ? (
                <div className="flex items-center justify-center h-48 text-zinc-600 text-sm font-bold">
                  Sem pedidos no período
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dados.produtos_campeoes} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#71717a', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="nome"
                      width={110}
                      tick={{ fill: '#a1a1aa', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: string) => v.length > 16 ? v.slice(0, 14) + '…' : v}
                    />
                    <Tooltip content={DarkTooltip} cursor={{ fill: '#27272a' }} />
                    <Bar dataKey="quantidade" name="Vendas" radius={[0, 6, 6, 0]}>
                      {dados.produtos_campeoes.map((_, i) => (
                        <Cell key={`cell-produto-${i}`} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Horários de Pico — dados em hora de Brasília do backend */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-sm font-black text-white mb-5 flex items-center gap-2">
                <span className="text-lg">⏰</span> Volume por Horário
                <span className="text-[10px] font-normal text-zinc-500 ml-1">pedidos por hora (Brasília)</span>
              </h3>
              {dados.horarios_pico.length === 0 ? (
                <div className="flex items-center justify-center h-48 text-zinc-600 text-sm font-bold">
                  Sem pedidos no período
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dados.horarios_pico} margin={{ left: -16, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="hora" tick={{ fill: '#71717a', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={DarkTooltip} cursor={{ fill: '#27272a' }} />
                    <Bar dataKey="pedidos" name="Pedidos" fill="#9333ea" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* ── GRÁFICOS LINHA 2 ───────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Retenção */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-sm font-black text-white mb-5 flex items-center gap-2">
                <span className="text-lg">👥</span> Novos vs Recorrentes
              </h3>
              {pieTotalZero ? (
                <div className="flex items-center justify-center h-48 text-zinc-600 text-sm font-bold">
                  Sem pedidos no período
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {pieData.map((entry, i) => (
                          <Cell key={`cell-pie-${i}`} fill={entry.value > 0 ? PIE_COLORS[i % PIE_COLORS.length] : 'transparent'} />
                        ))}
                      </Pie>
                      <Tooltip content={DarkTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-6 mt-2">
                    {pieData.map((d, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs font-bold">
                        <span className="w-3 h-3 rounded-full" style={{ background: PIE_COLORS[i] }} />
                        <span className="text-zinc-300">{d.name}</span>
                        <span className="text-zinc-500">({d.value})</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Resumo textual */}
            <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-sm font-black text-white mb-5 flex items-center gap-2">
                <span className="text-lg">📋</span> Resumo do Período
              </h3>
              <div className="space-y-3">
                {[
                  {
                    label: 'Taxa de retenção',
                    value: dados.retencao_clientes.novos + dados.retencao_clientes.recorrentes > 0
                      ? `${Math.round((dados.retencao_clientes.recorrentes / (dados.retencao_clientes.novos + dados.retencao_clientes.recorrentes)) * 100)}%`
                      : '—',
                    sub: 'clientes que voltaram a pedir',
                    color: 'text-emerald-400',
                  },
                  {
                    label: 'Produto mais vendido',
                    value: dados.produtos_campeoes[0]?.nome || '—',
                    sub: dados.produtos_campeoes[0] ? `${dados.produtos_campeoes[0].quantidade} unidades` : 'sem pedidos',
                    color: 'text-purple-400',
                  },
                  {
                    label: 'Horário de pico (Brasília)',
                    value: horarioPico?.hora || '—',
                    sub: maxPedidosHora > 0 ? `${maxPedidosHora} pedidos` : 'sem pedidos',
                    color: 'text-amber-400',
                  },
                  {
                    label: 'Clientes únicos',
                    value: String(dados.retencao_clientes.novos + dados.retencao_clientes.recorrentes),
                    sub: `${dados.retencao_clientes.novos} novos · ${dados.retencao_clientes.recorrentes} recorrentes`,
                    color: 'text-blue-400',
                  },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between py-3 border-b border-zinc-800/50 last:border-0">
                    <div>
                      <p className="text-xs font-black text-zinc-400 uppercase tracking-wide">{item.label}</p>
                      {item.sub && <p className="text-[10px] text-zinc-600 mt-0.5">{item.sub}</p>}
                    </div>
                    <p className={`text-lg font-black ${item.color} max-w-[160px] text-right truncate`}>{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}