'use client';

export const runtime = 'edge'

import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, Loader2,
  Clock, CheckCircle2, XCircle, AlertCircle, CreditCard, User,
  RefreshCw, Package, Monitor,
} from 'lucide-react';
import Link from 'next/link';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

// ──────────────────────────────────────────────────────────────────
// Status config — "PREPARANDO" aparece como "Em Produção"
// ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; cor: string; bg: string; icon: React.ReactNode }> = {
  PENDENTE:    { label: 'Pendente',     cor: 'text-amber-400',   bg: 'bg-amber-400/10 border-amber-400/30',   icon: <AlertCircle className="w-3.5 h-3.5" /> },
  PREPARANDO:  { label: 'Em Produção',  cor: 'text-blue-400',    bg: 'bg-blue-400/10 border-blue-400/30',     icon: <Clock className="w-3.5 h-3.5" /> },
  ENTREGA:     { label: 'Saiu p/ Entrega', cor: 'text-purple-400', bg: 'bg-purple-400/10 border-purple-400/30', icon: <Package className="w-3.5 h-3.5" /> },
  NA_RUA:      { label: 'A Caminho',    cor: 'text-purple-400',  bg: 'bg-purple-400/10 border-purple-400/30', icon: <Package className="w-3.5 h-3.5" /> },
  CONCLUIDO:   { label: 'Concluído',    cor: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/30', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  CANCELADO:   { label: 'Cancelado',    cor: 'text-red-400',     bg: 'bg-red-400/10 border-red-400/30',       icon: <XCircle className="w-3.5 h-3.5" /> },
  RECUSADO:    { label: 'Recusado',     cor: 'text-red-400',     bg: 'bg-red-400/10 border-red-400/30',       icon: <XCircle className="w-3.5 h-3.5" /> },
};

const PAGAMENTO_CONFIG: Record<string, { label: string; cor: string }> = {
  aprovado:  { label: 'Pago', cor: 'text-emerald-400' },
  pendente:  { label: 'Aguardando Pgto', cor: 'text-amber-400' },
  cancelado: { label: 'Cancelado', cor: 'text-red-400' },
};

function formatarData(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function semana(offset: number): Date[] {
  const hoje = new Date();
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(hoje);
    d.setDate(hoje.getDate() + offset * 7 + i);
    dias.push(d);
  }
  return dias;
}

function toISO(d: Date) {
  return d.toISOString().split('T')[0];
}

function nomeDia(d: Date) {
  return d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

export default function AgendamentosPage() {
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [semanaOffset, setSemanaOffset] = useState(0);
  const [dataSelecionada, setDataSelecionada] = useState(toISO(new Date()));
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [pedidoExpandido, setPedidoExpandido] = useState<string | null>(null);

  // Contagem de agendamentos por data para mostrar bolinha no calendário
  const [contagemPorDia, setContagemPorDia] = useState<Record<string, number>>({});

  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id');
    if (!id) { window.location.href = '/login'; return; }
    setLojaId(id);
  }, []);

  const buscarPedidosDia = useCallback(async (data: string) => {
    if (!lojaId) return;
    setCarregando(true);
    try {
      const res = await fetch(`${API}/api/v1/pedidos/agendamentos?data=${data}`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        const dados = await res.json();
        setPedidos(dados.pedidos || []);
      }
    } catch {}
    finally { setCarregando(false); }
  }, [lojaId]);

  // Pré-carrega contagem da semana visível (para exibir dots no calendário)
  const buscarContagemSemana = useCallback(async (dias: Date[]) => {
    if (!lojaId) return;
    const promises = dias.map(d =>
      fetch(`${API}/api/v1/pedidos/agendamentos?data=${toISO(d)}`, {
        headers: authHeaders(),
        credentials: 'include',
      })
        .then(r => r.ok ? r.json() : { pedidos: [] })
        .then(dados => ({ data: toISO(d), count: (dados.pedidos || []).length }))
        .catch(() => ({ data: toISO(d), count: 0 }))
    );
    const resultados = await Promise.all(promises);
    const mapa: Record<string, number> = {};
    resultados.forEach(r => { mapa[r.data] = r.count; });
    setContagemPorDia(prev => ({ ...prev, ...mapa }));
  }, [lojaId]);

  useEffect(() => {
    if (lojaId) {
      buscarPedidosDia(dataSelecionada);
    }
  }, [lojaId, dataSelecionada, buscarPedidosDia]);

  const diasSemana = semana(semanaOffset);

  useEffect(() => {
    if (lojaId) buscarContagemSemana(diasSemana);
  }, [lojaId, semanaOffset]);

  // Agrupar pedidos por slot
  const pedidosPorSlot: Record<string, any[]> = {};
  pedidos.forEach(p => {
    const slot = p.agendamento_slot || '(sem horário)';
    if (!pedidosPorSlot[slot]) pedidosPorSlot[slot] = [];
    pedidosPorSlot[slot].push(p);
  });
  const slots = Object.keys(pedidosPorSlot).sort();

  const hoje = toISO(new Date());

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Agendamentos</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Visualize e acompanhe os pedidos agendados por data.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => buscarPedidosDia(dataSelecionada)}
            className="flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded-lg transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
          <Link
            href="/painel/cozinha"
            className="flex items-center gap-2 text-xs font-bold text-purple-400 hover:text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 px-3 py-2 rounded-lg transition-colors"
          >
            <Monitor className="w-3.5 h-3.5" />
            Modo Limpo
          </Link>
        </div>
      </div>

      {/* Calendário semanal */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => setSemanaOffset(s => s - 1)}
            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold text-zinc-300">
            {diasSemana[0].toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })} —{' '}
            {diasSemana[6].toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={() => setSemanaOffset(s => s + 1)}
            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {diasSemana.map(d => {
            const iso = toISO(d);
            const selected = iso === dataSelecionada;
            const isHoje = iso === hoje;
            const count = contagemPorDia[iso] || 0;
            return (
              <button
                key={iso}
                onClick={() => setDataSelecionada(iso)}
                className={`flex flex-col items-center gap-1 py-3 px-1 rounded-xl transition-all ${
                  selected
                    ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
                    : 'hover:bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <span className={`text-[10px] font-bold uppercase ${selected ? 'text-purple-200' : 'text-zinc-600'}`}>
                  {nomeDia(d)}
                </span>
                <span className={`text-base font-black leading-none ${isHoje && !selected ? 'text-purple-400' : ''}`}>
                  {d.getDate()}
                </span>
                {count > 0 ? (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${selected ? 'bg-purple-500 text-white' : 'bg-zinc-700 text-zinc-300'}`}>
                    {count}
                  </span>
                ) : (
                  <span className="h-4" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pedidos do dia */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="w-4 h-4 text-purple-400" />
          <h2 className="text-sm font-bold text-zinc-300">
            {new Date(dataSelecionada + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
          </h2>
          <span className="ml-1 text-xs font-bold text-zinc-600">
            {pedidos.length} pedido{pedidos.length !== 1 ? 's' : ''}
          </span>
        </div>

        {carregando ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
          </div>
        ) : pedidos.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 border-dashed rounded-2xl py-16 text-center">
            <CalendarDays className="w-8 h-8 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 font-medium text-sm">Nenhum agendamento para este dia.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {slots.map(slot => (
              <div key={slot}>
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-3.5 h-3.5 text-zinc-600" />
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">{slot}</span>
                  <div className="flex-1 h-px bg-zinc-800" />
                  <span className="text-xs text-zinc-600">{pedidosPorSlot[slot].length} pedido{pedidosPorSlot[slot].length !== 1 ? 's' : ''}</span>
                </div>

                <div className="space-y-2">
                  {pedidosPorSlot[slot].map(pedido => {
                    const st = STATUS_CONFIG[pedido.status] ?? { label: pedido.status, cor: 'text-zinc-400', bg: 'bg-zinc-800 border-zinc-700', icon: null };
                    const pgto = PAGAMENTO_CONFIG[pedido.status_pagamento] ?? { label: pedido.status_pagamento, cor: 'text-zinc-400' };
                    const expandido = pedidoExpandido === pedido.id;
                    const itens: any[] = pedido.itens_pedido || [];
                    const resumo = itens.map((it: any) => `${it.quantidade}x ${it.produtos?.nome || '?'}`).join(', ');

                    return (
                      <div
                        key={pedido.id}
                        className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden hover:border-zinc-700 transition-colors"
                      >
                        <button
                          className="w-full flex items-center gap-4 p-4 text-left"
                          onClick={() => setPedidoExpandido(expandido ? null : pedido.id)}
                        >
                          {/* Status badge */}
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full border ${st.bg} ${st.cor} shrink-0`}>
                            {st.icon}
                            {st.label}
                          </span>

                          {/* Cliente */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <User className="w-3.5 h-3.5 text-zinc-600" />
                            <span className="text-sm font-bold text-white">{pedido.clientes?.nome || 'Cliente'}</span>
                          </div>

                          {/* Resumo dos itens */}
                          <span className="text-xs text-zinc-500 font-medium truncate flex-1">{resumo}</span>

                          {/* Pagamento */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <CreditCard className="w-3.5 h-3.5 text-zinc-600" />
                            <span className={`text-xs font-bold ${pgto.cor}`}>{pgto.label}</span>
                          </div>

                          {/* Método */}
                          <span className="text-xs text-zinc-500 font-medium shrink-0 hidden sm:block">
                            {pedido.metodo_pagamento || '—'}
                          </span>

                          {/* Total */}
                          <span className="text-sm font-black text-white shrink-0">
                            R$ {Number(pedido.total || 0).toFixed(2)}
                          </span>
                        </button>

                        {/* Detalhes expandidos */}
                        {expandido && (
                          <div className="border-t border-zinc-800 px-4 py-3 bg-zinc-900/50 space-y-3">
                            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-400">
                              <span><span className="text-zinc-600">Código:</span> <span className="font-bold text-zinc-300">#{pedido.codigo_curto}</span></span>
                              <span><span className="text-zinc-600">WhatsApp:</span> <span className="font-bold text-zinc-300">{pedido.clientes?.whatsapp || '—'}</span></span>
                              <span><span className="text-zinc-600">Entrega:</span> <span className="font-bold text-zinc-300">{pedido.tipo_entrega || '—'}</span></span>
                              <span><span className="text-zinc-600">Pgto:</span> <span className="font-bold text-zinc-300">{pedido.metodo_pagamento || '—'}</span></span>
                            </div>

                            <div className="space-y-1">
                              {itens.map((it: any, idx: number) => (
                                <div key={idx} className="flex items-center gap-2 text-xs">
                                  <span className="text-zinc-500 w-6 text-right font-bold">{it.quantidade}x</span>
                                  <span className="text-zinc-300 font-medium">{it.produtos?.nome || '?'}</span>
                                  <span className="text-zinc-600 ml-auto">R$ {Number(it.preco_unitario || 0).toFixed(2)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
