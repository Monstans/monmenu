'use client';

export const runtime = 'edge'

import React, { useState, useEffect } from 'react';
import DashboardMonMenu from '@/components/DashboardMonMenu';
import { Loader2, MonitorSmartphone } from 'lucide-react';
import Link from 'next/link';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface SalesData { hora: string; vendas: number }
interface TopProduct { id: string; nome: string; quantidadeVendida: number; faturamentoGerado: number }
interface DashboardData {
  faturamentoDia: number; lucroDia: number; ticketMedio: number; totalPedidosDia: number;
  crescimentoFaturamento: number; crescimentoLucro: number;
  dadosGrafico: SalesData[]; produtosCampeoes: TopProduct[];
}

/** Retorna meia-noite de hoje no fuso de Brasília (UTC-3) como objeto Date UTC */
function inicioDiaBrasilia(): Date {
  const dataBR = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  return new Date(dataBR + 'T00:00:00-03:00')
}

type Periodo = 'hoje' | '7d' | '30d'

function cortePeriodo(periodo: Periodo): Date {
  if (periodo === 'hoje') return inicioDiaBrasilia()
  const d = new Date()
  d.setDate(d.getDate() - (periodo === '7d' ? 7 : 30))
  return d
}

export default function PainelLojistaPage() {
  const [lojaId, setLojaId] = useState<string | null>(null)
  const [dadosDashboard, setDadosDashboard] = useState<DashboardData | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [periodo, setPeriodo] = useState<Periodo>('hoje')

  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id')
    if (!id) { window.location.href = '/login'; return }
    setLojaId(id)
  }, [])

  useEffect(() => {
    async function carregarDados() {
      if (!lojaId) return
      setCarregando(true)
      try {
        const res = await fetch(`${API}/api/v1/pedidos/painel`, { 
          headers: authHeaders(),
          credentials: 'include' // 🔥 Adicionado o passe livre aqui!
        })
        if (!res.ok) return

        const { pedidos: todosPedidos } = await res.json()

        // Filtra pedidos do período selecionado no fuso Brasília
        const corte = cortePeriodo(periodo)
        const pedidos = (todosPedidos || []).filter(
          (p: any) => p.criado_em && new Date(p.criado_em) >= corte
        )

        let faturamento = 0
        let custo = 0
        const vendasPorHora: Record<string, number> = {}
        const rankingProdutos: Record<string, TopProduct> = {}

        pedidos.forEach((p: any) => {
          faturamento += p.total || 0
          custo += p.custo_total || 0

          if (p.criado_em) {
            const hora = new Date(p.criado_em).toLocaleString('pt-BR', {
              timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit',
            }).slice(0, 5).replace(/:\d\d$/, ':00')
            vendasPorHora[hora] = (vendasPorHora[hora] || 0) + (p.total || 0)
          }

          // Usa itens_pedido (relacional) ou itens JSONB como fallback
          const linhas = p.itens_pedido?.length > 0
            ? p.itens_pedido.map((ip: any) => ({
                nome: ip.produtos?.nome || 'Produto Avulso',
                quantidade: ip.quantidade || 0,
                preco: ip.preco_unitario || 0,
              }))
            : (p.itens || []).map((i: any) => ({
                nome: i.nome || 'Produto Avulso',
                quantidade: i.quantidade || 0,
                preco: i.preco || 0,
              }))

          linhas.forEach(({ nome, quantidade, preco }: any) => {
            if (!rankingProdutos[nome]) rankingProdutos[nome] = { id: nome, nome, quantidadeVendida: 0, faturamentoGerado: 0 }
            rankingProdutos[nome].quantidadeVendida += quantidade
            rankingProdutos[nome].faturamentoGerado += quantidade * preco
          })
        })

        const lucro = faturamento - custo
        const ticket = pedidos.length > 0 ? faturamento / pedidos.length : 0

        const dadosGrafico = Object.keys(vendasPorHora).sort().map(hora => ({ hora, vendas: vendasPorHora[hora] }))
        const produtosCampeoes = Object.values(rankingProdutos)
          .sort((a, b) => b.quantidadeVendida - a.quantidadeVendida)
          .slice(0, 3)

        setDadosDashboard({
          faturamentoDia: faturamento,
          lucroDia: lucro,
          ticketMedio: ticket,
          totalPedidosDia: pedidos.length,
          crescimentoFaturamento: 0,
          crescimentoLucro: 0,
          dadosGrafico: dadosGrafico.length > 0 ? dadosGrafico : [{ hora: '--', vendas: 0 }],
          produtosCampeoes,
        })
      } catch (err) {
        console.error('Erro ao montar dashboard:', err)
      } finally {
        setCarregando(false)
      }
    }
    carregarDados()
  }, [lojaId, periodo])

  if (carregando || !dadosDashboard) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold text-lg">Processando a visão geral do seu negócio...</p>
      </div>
    )
  }

  return (
    <div className="animate-in fade-in duration-700">
      {/* PDV quick access */}
      <div className="px-6 pt-6 pb-0">
        <Link
          href="/painel/pdv"
          className="flex items-center gap-3 bg-purple-600 hover:bg-purple-500 text-white px-5 py-3 rounded-2xl font-bold text-sm transition-colors w-full sm:w-auto inline-flex shadow-lg shadow-purple-500/20"
        >
          <MonitorSmartphone className="w-5 h-5 shrink-0" />
          <span>Abrir Ponto de Venda (PDV)</span>
        </Link>
      </div>
      <DashboardMonMenu
        faturamentoDia={dadosDashboard.faturamentoDia}
        lucroDia={dadosDashboard.lucroDia}
        ticketMedio={dadosDashboard.ticketMedio}
        totalPedidosDia={dadosDashboard.totalPedidosDia}
        crescimentoFaturamento={dadosDashboard.crescimentoFaturamento}
        crescimentoLucro={dadosDashboard.crescimentoLucro}
        dadosGrafico={dadosDashboard.dadosGrafico}
        produtosCampeoes={dadosDashboard.produtosCampeoes}
        periodo={periodo}
        onPeriodoChange={setPeriodo}
      />
    </div>
  )
}