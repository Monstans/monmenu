'use client';

import React from 'react';
import Link from 'next/link';
import { TrendingUp, DollarSign, ShoppingBag, Activity, Trophy, BarChart3, Users } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// 1. Tipagem das Propriedades (O que o componente ESPERA receber do banco de dados)
interface SalesData {
  hora: string;
  vendas: number;
}

interface TopProduct {
  id: string;
  nome: string;
  quantidadeVendida: number;
  faturamentoGerado: number;
  // imagemUrl?: string; // Futuramente, adicione a URL da imagem aqui
}

interface DashboardProps {
  faturamentoDia?: number;
  lucroDia?: number;
  ticketMedio?: number;
  totalPedidosDia?: number;
  crescimentoFaturamento?: number;
  crescimentoLucro?: number;
  dadosGrafico?: SalesData[];
  produtosCampeoes?: TopProduct[];
  periodo?: 'hoje' | '7d' | '30d';
  onPeriodoChange?: (p: 'hoje' | '7d' | '30d') => void;
}

// 2. O Componente (recebendo os dados como propriedades)
export default function DashboardMonMenu({
  faturamentoDia = 0,
  lucroDia = 0,
  ticketMedio = 0,
  totalPedidosDia = 0,
  crescimentoFaturamento = 0,
  crescimentoLucro = 0,
  dadosGrafico = [],
  produtosCampeoes = [],
  periodo = 'hoje',
  onPeriodoChange,
}: DashboardProps) {
  
  // Função auxiliar para formatar moeda
  const formatarMoeda = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6 font-sans">

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 md:gap-0">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Visão Geral
            </h1>
            {/* Indicador de Status "Ao Vivo" */}
            <div className="flex items-center px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <span className="relative flex h-2 w-2 mr-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">Ao vivo</span>
            </div>
          </div>
          <p className="text-zinc-400 mt-1">
            Acompanhe a performance da sua operação em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-1">
            {([
              { key: 'hoje', label: 'Hoje' },
              { key: '7d',   label: '7 Dias' },
              { key: '30d',  label: '30 Dias' },
            ] as { key: 'hoje' | '7d' | '30d'; label: string }[]).map(p => (
              <button
                key={p.key}
                onClick={() => onPeriodoChange?.(p.key)}
                className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                  periodo === p.key
                    ? 'font-bold text-white bg-zinc-800'
                    : 'font-medium text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <Link
            href="/painel/clientes"
            className="flex items-center gap-2 px-4 py-1.5 h-[36px] bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-sm font-bold rounded-lg transition-colors"
          >
            <Users className="w-4 h-4" />
            Clientes
          </Link>
        </div>
      </div>

      {/* Grid de Métricas (Hero Metrics) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        
        {/* Card 1: Faturamento do Dia */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-colors group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-zinc-400">Faturamento do Dia</p>
              <h3 className="text-2xl font-bold text-white mt-2">{formatarMoeda(faturamentoDia)}</h3>
            </div>
            <div className="p-3 bg-purple-500/10 rounded-xl group-hover:bg-purple-500/20 transition-colors">
              <DollarSign className="w-5 h-5 text-purple-400" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <TrendingUp className="w-4 h-4 text-emerald-400 mr-1" />
            <span className="text-emerald-400 font-medium">+{crescimentoFaturamento}%</span>
            <span className="text-zinc-500 ml-2">vs. ontem</span>
          </div>
        </div>

        {/* Card 2: Lucro do Dia */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-colors group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-zinc-400">Lucro do Dia</p>
              <h3 className="text-2xl font-bold text-white mt-2">{formatarMoeda(lucroDia)}</h3>
            </div>
            <div className="p-3 bg-purple-500/10 rounded-xl group-hover:bg-purple-500/20 transition-colors">
              <Activity className="w-5 h-5 text-purple-400" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <TrendingUp className="w-4 h-4 text-emerald-400 mr-1" />
            <span className="text-emerald-400 font-medium">+{crescimentoLucro}%</span>
            <span className="text-zinc-500 ml-2">vs. ontem</span>
          </div>
        </div>

        {/* Card 3: Ticket Médio */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-colors group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-zinc-400">Ticket Médio</p>
              <h3 className="text-2xl font-bold text-white mt-2">{formatarMoeda(ticketMedio)}</h3>
            </div>
            <div className="p-3 bg-zinc-800 rounded-xl group-hover:bg-purple-500/10 transition-colors">
              <ShoppingBag className="w-5 h-5 text-zinc-400 group-hover:text-purple-400" />
            </div>
          </div>
        </div>

        {/* Card 4: Pedidos do Dia */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-colors group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-zinc-400">Pedidos do Dia</p>
              <h3 className="text-2xl font-bold text-white mt-2">{totalPedidosDia}</h3>
            </div>
            <div className="p-3 bg-zinc-800 rounded-xl group-hover:bg-purple-500/10 transition-colors">
              <Activity className="w-5 h-5 text-zinc-400 group-hover:text-purple-400" />
            </div>
          </div>
        </div>

      </div>

      {/* Gráficos e Top Produtos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Gráfico de Vendas por Hora */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-white">Pico de Vendas por Hora</h3>
              <p className="text-sm text-zinc-400">Acompanhe o fluxo da sua operação.</p>
            </div>
          </div>
          
          <div className="h-72 w-full flex items-center justify-center">
            {dadosGrafico.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dadosGrafico} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVendas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="hora" stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value: number) => `R$${value}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '8px', color: '#fff' }}
                    itemStyle={{ color: '#a855f7', fontWeight: 'bold' }}
                  />
                  <Area type="monotone" dataKey="vendas" stroke="#a855f7" strokeWidth={3} fillOpacity={1} fill="url(#colorVendas)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              // Estado Vazio (Empty State) Elegante
              <div className="flex flex-col items-center justify-center text-zinc-500">
                <BarChart3 className="w-12 h-12 mb-3 opacity-50" />
                <p>Aguardando dados de vendas do dia.</p>
              </div>
            )}
          </div>
        </div>

        {/* Top Produtos Campeões */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-white flex items-center">
              <Trophy className="w-5 h-5 text-purple-500 mr-2" />
              Top Produtos
            </h3>
          </div>
          
          <div className="flex-1 flex flex-col justify-start space-y-4">
             {produtosCampeoes.length > 0 ? (
               produtosCampeoes.map((produto) => (
                <div key={produto.id} className="flex items-center group cursor-pointer">
                  <div className="w-12 h-12 bg-zinc-800 rounded-xl overflow-hidden mr-4 border border-zinc-700 group-hover:border-purple-500 transition-colors flex-shrink-0">
                    <div className="w-full h-full bg-gradient-to-br from-zinc-700 to-zinc-800"></div>
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-white group-hover:text-purple-400 transition-colors">{produto.nome}</h4>
                    <p className="text-xs text-zinc-400">{produto.quantidadeVendida} vendidos</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-emerald-400">{formatarMoeda(produto.faturamentoGerado)}</p>
                  </div>
                </div>
               ))
             ) : (
                // Estado Vazio para Produtos
                <div className="flex flex-col items-center justify-center h-full text-zinc-500 pb-10">
                  <ShoppingBag className="w-10 h-10 mb-2 opacity-50" />
                  <p className="text-sm text-center">Nenhum produto vendido ainda hoje.</p>
                </div>
             )}
          </div>
          
          <button className="w-full mt-6 py-2 bg-zinc-800/50 hover:bg-zinc-800 text-sm text-zinc-300 font-medium rounded-lg border border-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" disabled={produtosCampeoes.length === 0}>
            Ver Cardápio Completo
          </button>
        </div>

      </div>
    </div>
  );
}