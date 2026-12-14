'use client';

export const runtime = 'edge'

import React, { useState, useEffect, useRef } from 'react';
import {
  Clock, AlertTriangle, CheckCircle2, XCircle, Bike, ChefHat,
  Volume2, VolumeX, Settings2, BellRing, Loader2, RefreshCw,
  Printer, MapPin, CreditCard, User, MonitorSmartphone, X
} from 'lucide-react';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

const CONCLUIDO_LIMIT = 10;

function imprimirPedido(pedido: any, via: 'cozinha' | 'entregador') {
  const nomeCliente = pedido.clientes?.nome || 'Cliente Balcão';
  const itens: any[] = pedido.itens_pedido || [];
  const endereco = pedido.endereco_entrega;
  const isDelivery = (pedido.tipo_entrega || '').toUpperCase() === 'DELIVERY';
  const dataHora = new Date(pedido.criado_em).toLocaleString('pt-BR');

  let html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Courier New',monospace; font-size:12px; width:80mm; padding:4mm; }
  h1 { font-size:15px; text-align:center; margin-bottom:3px; }
  .sub { text-align:center; font-size:10px; margin-bottom:6px; color:#444; }
  hr { border:none; border-top:1px dashed #000; margin:5px 0; }
  .row { margin:3px 0; }
  .obs { font-size:10px; padding-left:10px; color:#555; }
  .label { font-weight:bold; }
  @media print { body { width:80mm; } }
</style></head><body>`;

  html += `<h1>${via === 'cozinha' ? '*** COZINHA ***' : '*** ENTREGADOR ***'}</h1>`;
  html += `<div class="sub">${dataHora}</div>`;
  html += `<hr>`;
  html += `<div class="row"><span class="label">Pedido: </span>${pedido.codigo_curto || '#'}</div>`;
  html += `<div class="row"><span class="label">Cliente: </span>${nomeCliente}</div>`;
  if (pedido.clientes?.whatsapp) {
    html += `<div class="row"><span class="label">Fone: </span>${pedido.clientes.whatsapp}</div>`;
  }
  html += `<hr>`;
  html += `<div class="row"><span class="label">ITENS</span></div>`;

  itens.forEach((item: any) => {
    const nome = item.produtos?.nome || 'Produto';
    html += `<div class="row">${item.quantidade}x ${nome}</div>`;
    if (item.observacoes) html += `<div class="obs">Obs: ${item.observacoes}</div>`;
  });

  html += `<hr>`;
  html += `<div class="row"><span class="label">Total: </span>R$ ${Number(pedido.total || 0).toFixed(2)}</div>`;
  if (Number(pedido.taxa_entrega) > 0) {
    html += `<div class="row"><span class="label">Taxa entrega: </span>R$ ${Number(pedido.taxa_entrega).toFixed(2)}</div>`;
  }

  if (via === 'entregador') {
    html += `<hr>`;
    if (isDelivery && endereco) {
      html += `<div class="row"><span class="label">ENDEREÇO DE ENTREGA</span></div>`;
      if (endereco.rua) html += `<div class="row">${endereco.rua}, ${endereco.numero || ''}</div>`;
      if (endereco.bairro) html += `<div class="row">${endereco.bairro}${endereco.cidade ? ' — ' + endereco.cidade : ''}</div>`;
      if (endereco.complemento) html += `<div class="row">Compl: ${endereco.complemento}</div>`;
      if (endereco.cep) html += `<div class="row">CEP: ${endereco.cep}</div>`;
    } else {
      html += `<div class="row"><span class="label">RETIRADA NO BALCÃO</span></div>`;
    }
    html += `<hr>`;
    if (pedido.metodo_pagamento) {
      html += `<div class="row"><span class="label">Pagamento: </span>${pedido.metodo_pagamento}</div>`;
    }
  }

  html += `</body></html>`;
  const win = window.open('', '_blank', 'width=340,height=640');
  if (win) {
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 400);
  }
}

export default function KanbanPedidos() {
  const [slaBase, setSlaBase] = useState(30);
  const [agora, setAgora] = useState(new Date());
  const [somAtivo, setSomAtivo] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [lojaId, setLojaId] = useState<string | null>(null);
  const [isVitrineDigital, setIsVitrineDigital] = useState(false);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizandoId, setAtualizandoId] = useState<string | null>(null);
  const idsConhecidos = useRef<Set<string>>(new Set());

  // Entregador dispatch modal
  const [entregadores, setEntregadores] = useState<any[]>([]);
  const [modalDespacho, setModalDespacho] = useState<{ pedidoId: string } | null>(null);

  useEffect(() => {
    const idLogado = localStorage.getItem('monmenu_loja_id');
    if (!idLogado) { window.location.href = '/login'; return; }
    setLojaId(idLogado);
  }, []);

  // Detect vitrine_digital store type
  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/lojas/${lojaId}`, { headers: authHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.store_layout_type === 'vitrine_digital') setIsVitrineDigital(true); })
      .catch(() => {});
  }, [lojaId]);

  // Fetch entregadores
  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/erp/entregadores`, {
      headers: authHeaders(),
      credentials: 'include' // 🔥 Adicionado
    })
      .then(r => r.ok ? r.json() : [])
      .then(d => setEntregadores(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [lojaId]);

  const buscarPedidos = async () => {
    if (!lojaId) return;
    try {
      const res = await fetch(`${API}/api/v1/pedidos/painel`, {
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      if (res.ok) {
        const dados = await res.json();
        const lista = dados.pedidos || [];
        idsConhecidos.current = new Set(lista.map((p: any) => p.id));
        setPedidos(lista);
      }
    } catch (e) {
      console.error('Erro ao buscar pedidos:', e);
    }
  };

  useEffect(() => {
    if (!lojaId) return;

    // 🔥 BYPASS DO NEXT.JS: Conecta direto no backend (Render) para evitar o travamento de 60s
    const URL_SSE = process.env.NODE_ENV === 'development'
      ? 'http://localhost:8000'
      : 'https://api.monmenu.com.br';

    // Cria a conexão direta com o parâmetro de credenciais ativado para o CORS
    const es = new EventSource(`${URL_SSE}/api/v1/pedidos/sse?loja_id=${lojaId}`, {
      withCredentials: true 
    });

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.tipo === 'initial') {
          const lista = data.pedidos || [];
          lista.forEach((p: any) => idsConhecidos.current.add(p.id));
          setPedidos(lista);
          setCarregando(false);
        } else if (data.tipo === 'novo_pedido') {
          const novos = (data.pedidos || []).filter((p: any) => !idsConhecidos.current.has(p.id));
          novos.forEach((p: any) => {
            idsConhecidos.current.add(p.id);
            dispararAlarmeReal(p);
          });
          if (novos.length > 0) setPedidos(prev => [...novos, ...prev]);
        } else if (data.tipo === 'pedido_atualizado' && data.pedido) {
          const atualizado = data.pedido;
          idsConhecidos.current.add(atualizado.id);
          setPedidos(prev => prev.map(p => p.id === atualizado.id ? atualizado : p));
        }
      } catch { /* JSON parse error */ }
    };
    
    es.onerror = () => setCarregando(false);
    return () => es.close();
  }, [lojaId]);

  useEffect(() => {
    const intervalo = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const tocarBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const beeps = [0, 150, 300];
      beeps.forEach(delay => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.6, ctx.currentTime + delay / 1000);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay / 1000 + 0.25);
        osc.start(ctx.currentTime + delay / 1000);
        osc.stop(ctx.currentTime + delay / 1000 + 0.25);
      });
    } catch {}
  };

  const dispararAlarmeReal = (pedido: any) => {
    if (somAtivo) tocarBeep();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('NOVO PEDIDO MONMENU!', {
        body: `Pedido ${pedido.codigo_curto || '#...'} chegou!`,
      });
    }
  };

  const testarAlarme = () => {
    if (somAtivo) tocarBeep();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Teste de Volume', { body: 'O som da cozinha está funcionando!' });
    }
  };

  const alterarStatus = async (id: string, novoStatus: string, entregadorId?: string) => {
    if (!lojaId) return;

    // Intercept NA_RUA to optionally assign a courier before dispatching
    if (novoStatus === 'NA_RUA' && !entregadorId && entregadores.length > 0) {
      setModalDespacho({ pedidoId: id });
      return;
    }

    setAtualizandoId(id);
    setPedidos(pedidos.map(p => p.id === id ? { ...p, status: novoStatus } : p));

    try {
      const body: any = { status: novoStatus };
      if (entregadorId) body.entregador_id = entregadorId;

      const res = await fetch(`${API}/api/v1/pedidos/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const dados = await res.json();
        if (dados.whatsapp?.link && !dados.whatsapp?.enviado_automaticamente) {
          window.open(dados.whatsapp.link, '_blank');
        }
      }
    } catch {
      buscarPedidos();
    } finally {
      setAtualizandoId(null);
    }
  };

  const confirmarRetirada = async (id: string) => {
    if (!lojaId || !window.confirm('Confirmar a retirada e registrar como concluído? O estoque será deduzido.')) return;
    setAtualizandoId(id);
    try {
      const res = await fetch(`${API}/api/v1/pedidos/${id}/confirmar-retirada`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        setPedidos(pedidos.map(p => p.id === id ? { ...p, status: 'CONCLUIDO' } : p));
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || 'Erro ao confirmar retirada.');
        buscarPedidos();
      }
    } catch {
      buscarPedidos();
    } finally {
      setAtualizandoId(null);
    }
  };

  const confirmarDespacho = (entregadorId: string | null) => {
    if (!modalDespacho) return;
    const { pedidoId } = modalDespacho;
    setModalDespacho(null);
    alterarStatus(pedidoId, 'NA_RUA', entregadorId || undefined);
  };

  const calcularTempo = (dataCriacao: string) => {
    if (!dataCriacao) return { tempoFormatado: '00:00', cor: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20', icone: <Clock className="w-4 h-4 mr-1" />, animacao: '' };

    const criadoEm = new Date(dataCriacao);
    const diffEmMinutos = Math.floor((agora.getTime() - criadoEm.getTime()) / 60000);
    const diffEmSegundos = Math.floor((agora.getTime() - criadoEm.getTime()) / 1000) % 60;
    const tempoFormatado = `${String(Math.max(0, diffEmMinutos)).padStart(2, '0')}:${String(Math.max(0, diffEmSegundos)).padStart(2, '0')}`;

    let cor = 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
    let icone = <Clock className="w-4 h-4 mr-1" />;
    let animacao = '';

    if (diffEmMinutos >= slaBase) {
      cor = 'text-red-500 bg-red-500/10 border-red-500/50';
      icone = <AlertTriangle className="w-4 h-4 mr-1 text-red-500" />;
      animacao = 'animate-pulse border-red-500';
    } else if (diffEmMinutos >= slaBase * 0.7) {
      cor = 'text-amber-400 bg-amber-400/10 border-amber-400/30';
    }

    return { tempoFormatado, cor, icone, animacao };
  };

  const CardPedido = ({ pedido }: { pedido: any }) => {
    const { tempoFormatado, cor, icone, animacao } = calcularTempo(pedido.criado_em);
    const nomeCliente = pedido.clientes?.nome || 'Cliente Balcão';
    const isDelivery = (pedido.tipo_entrega || '').toUpperCase() === 'DELIVERY';
    const endereco = pedido.endereco_entrega;

    return (
      <div className={`bg-zinc-900 border ${animacao ? 'border-red-500/50' : 'border-zinc-800'} rounded-xl p-4 mb-4 transition-colors ${animacao}`}>

        {/* Header: código + cliente + timer */}
        <div className="flex justify-between items-start mb-3">
          <div>
            <span className="text-lg font-black text-white tracking-tight">{pedido.codigo_curto || '#...'}</span>
            <p className="text-sm font-bold text-purple-400 truncate w-32">{nomeCliente}</p>
          </div>
          {pedido.status !== 'CONCLUIDO' && (
            <div className={`flex items-center px-2.5 py-1 rounded-md border ${cor}`}>
              {icone}
              <span className="font-bold text-sm tabular-nums">{tempoFormatado}</span>
            </div>
          )}
        </div>

        {/* Tipo de entrega */}
        <div className="mb-2">
          {isDelivery ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 bg-blue-400/10 border border-blue-400/20 px-2 py-0.5 rounded-md">
              <Bike className="w-3 h-3" /> Delivery
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md">
              Retirada
            </span>
          )}
          {pedido.metodo_pagamento && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 ml-2">
              <CreditCard className="w-3 h-3" /> {pedido.metodo_pagamento}
            </span>
          )}
        </div>

        {/* Itens com observações */}
        <div className="py-3 border-t border-b border-zinc-800/80 mb-3 space-y-1.5">
          {pedido.itens_pedido?.length > 0 ? (
            pedido.itens_pedido.map((ip: any, idx: number) => (
              <div key={idx}>
                <p className="text-sm font-medium text-zinc-300">
                  • {ip.quantidade}x {ip.produtos?.nome || 'Produto Indisponível'}
                </p>
                {ip.observacoes && (
                  <p className="text-xs text-zinc-500 pl-4 mt-0.5">↳ {ip.observacoes}</p>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-zinc-500">Sem itens registrados.</p>
          )}
        </div>

        {/* Endereço de entrega */}
        {isDelivery && endereco && (
          <div className="mb-3 p-2.5 bg-zinc-800/50 rounded-lg border border-zinc-700/50">
            <p className="text-xs font-bold text-zinc-400 flex items-center gap-1 mb-1">
              <MapPin className="w-3 h-3" /> Endereço
            </p>
            {endereco.rua && (
              <p className="text-xs text-zinc-300">{endereco.rua}{endereco.numero ? `, ${endereco.numero}` : ''}</p>
            )}
            {endereco.bairro && (
              <p className="text-xs text-zinc-400">{endereco.bairro}{endereco.cidade ? ` — ${endereco.cidade}` : ''}</p>
            )}
            {endereco.complemento && (
              <p className="text-xs text-zinc-500">Compl: {endereco.complemento}</p>
            )}
          </div>
        )}

        {/* Footer: total + ações + impressão */}
        <div className="flex justify-between items-center gap-2">
          <span className="font-bold text-emerald-400 shrink-0">R$ {(pedido.total || 0).toFixed(2)}</span>

          <div className="flex gap-1.5 flex-wrap justify-end">
            {/* Imprimir */}
            <div className="flex gap-1">
              <button
                onClick={() => imprimirPedido(pedido, 'cozinha')}
                title="Imprimir via cozinha"
                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-lg border border-zinc-700 transition-all"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => imprimirPedido(pedido, 'entregador')}
                title="Imprimir via entregador"
                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-blue-400 rounded-lg border border-zinc-700 transition-all"
              >
                <Bike className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Status actions */}
            {atualizandoId === pedido.id ? (
              <Loader2 className="w-5 h-5 text-purple-500 animate-spin" />
            ) : isVitrineDigital ? (
              <>
                {(pedido.status === 'PENDENTE' || pedido.status === 'PREPARANDO') && (
                  <button
                    onClick={() => confirmarRetirada(pedido.id)}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-lg text-sm font-bold transition-colors"
                  >
                    Confirmar Retirada
                  </button>
                )}
              </>
            ) : (
              <>
                {pedido.status === 'PENDENTE' && (
                  <>
                    <button
                      onClick={() => { if (confirm('Recusar este pedido?')) alterarStatus(pedido.id, 'RECUSADO'); }}
                      className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-3 py-1.5 rounded-lg text-sm font-bold border border-red-500/20 transition-all"
                    >
                      Recusar
                    </button>
                    <button
                      onClick={() => alterarStatus(pedido.id, 'PREPARANDO')}
                      className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-1.5 rounded-lg text-sm font-bold transition-colors"
                    >
                      Aceitar
                    </button>
                  </>
                )}
                {pedido.status === 'PREPARANDO' && (
                  <button
                    onClick={() => alterarStatus(pedido.id, 'ENTREGA')}
                    className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-1.5 rounded-lg text-sm font-bold border border-zinc-700 transition-all"
                  >
                    {isDelivery ? 'Pronto' : 'Pronto p/ Retirada'}
                  </button>
                )}
                {pedido.status === 'ENTREGA' && isDelivery && (
                  <button
                    onClick={() => alterarStatus(pedido.id, 'NA_RUA')}
                    className="bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 px-4 py-1.5 rounded-lg text-sm font-bold border border-blue-500/30 transition-all"
                  >
                    Mandar pra rua
                  </button>
                )}
                {pedido.status === 'ENTREGA' && !isDelivery && (
                  <button
                    onClick={() => alterarStatus(pedido.id, 'CONCLUIDO')}
                    className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-4 py-1.5 rounded-lg text-sm font-bold border border-emerald-500/30 transition-all"
                  >
                    Retirado
                  </button>
                )}
                {pedido.status === 'NA_RUA' && (
                  <button
                    onClick={() => alterarStatus(pedido.id, 'CONCLUIDO')}
                    className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-4 py-1.5 rounded-lg text-sm font-bold border border-emerald-500/30 transition-all"
                  >
                    Concluir Entrega
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (carregando) {
    return (
      <div className="min-h-full bg-zinc-950 flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold text-lg">Iniciando a Cozinha...</p>
      </div>
    );
  }

  const concluidos = pedidos.filter(p => p.status === 'CONCLUIDO');
  const recusados  = pedidos.filter(p => p.status === 'RECUSADO');

  return (
    <div className="min-h-full bg-zinc-950 p-6 flex flex-col font-sans animate-in fade-in duration-500">

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 bg-zinc-900 p-5 rounded-2xl border border-zinc-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center">
            <ChefHat className="w-7 h-7 mr-3 text-purple-500" />
            Operação Ao Vivo
          </h1>
          <p className="text-zinc-400 text-sm mt-1">Sincronizado diretamente com a API do Mon Menu.</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button onClick={buscarPedidos} className="flex items-center text-zinc-400 hover:text-white transition-colors text-sm font-bold">
            <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
          </button>

          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5">
            <Settings2 className="w-4 h-4 text-zinc-500 mr-2" />
            <span className="text-sm font-medium text-zinc-400 mr-2">SLA:</span>
            <input
              type="number"
              value={slaBase}
              onChange={(e) => setSlaBase(Number(e.target.value))}
              className="w-12 bg-transparent text-white font-bold text-center focus:outline-none focus:text-purple-400"
            />
            <span className="text-sm font-medium text-zinc-500 ml-1">min</span>
          </div>

          <button
            onClick={() => setSomAtivo(!somAtivo)}
            className={`p-2 rounded-lg border transition-all ${somAtivo ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
          >
            {somAtivo ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          <button
            onClick={testarAlarme}
            className="flex items-center bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm font-bold border border-zinc-700 transition-all"
          >
            <BellRing className="w-4 h-4 md:mr-2" />
            <span className="hidden md:inline">Testar Som</span>
          </button>

          <a
            href="/painel/cozinha"
            className="flex items-center bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors gap-2"
          >
            <MonitorSmartphone className="w-4 h-4" />
            <span className="hidden md:inline">Modo Cozinha</span>
          </a>
        </div>
      </div>

      {/* ACTIVE KANBAN — 5 colunas */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 items-start">

        {/* PENDENTE */}
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 p-4 min-h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center">
              <span className="w-2 h-2 rounded-full bg-purple-500 mr-2" /> Novos
            </h2>
            <span className="bg-zinc-800 text-white text-xs font-bold px-2 py-1 rounded-md">
              {pedidos.filter(p => p.status === 'PENDENTE').length}
            </span>
          </div>
          {pedidos.filter(p => p.status === 'PENDENTE').map(p => <CardPedido key={p.id} pedido={p} />)}
        </div>

        {/* PREPARANDO */}
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 p-4 min-h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center">
              <span className="w-2 h-2 rounded-full bg-amber-400 mr-2" /> Em Produção
            </h2>
            <span className="bg-zinc-800 text-white text-xs font-bold px-2 py-1 rounded-md">
              {pedidos.filter(p => p.status === 'PREPARANDO').length}
            </span>
          </div>
          {pedidos.filter(p => p.status === 'PREPARANDO').map(p => <CardPedido key={p.id} pedido={p} />)}
        </div>

        {/* AGUARDANDO ENTREGADOR — delivery saiu da cozinha */}
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 p-4 min-h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-blue-400/80 uppercase tracking-wider flex items-center">
              <Bike className="w-4 h-4 mr-2 text-blue-400" /> Ag. Entregador
            </h2>
            <span className="bg-zinc-800 text-blue-400 text-xs font-bold px-2 py-1 rounded-md">
              {pedidos.filter(p => p.status === 'ENTREGA' && (p.tipo_entrega || '').toUpperCase() === 'DELIVERY').length}
            </span>
          </div>
          {pedidos
            .filter(p => p.status === 'ENTREGA' && (p.tipo_entrega || '').toUpperCase() === 'DELIVERY')
            .map(p => <CardPedido key={p.id} pedido={p} />)}
        </div>

        {/* NA RUA — entregador despachado, WA enviado */}
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 p-4 min-h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-emerald-400/80 uppercase tracking-wider flex items-center">
              <Bike className="w-4 h-4 mr-2 text-emerald-400" /> Na Rua
            </h2>
            <span className="bg-zinc-800 text-emerald-400 text-xs font-bold px-2 py-1 rounded-md">
              {pedidos.filter(p => p.status === 'NA_RUA').length}
            </span>
          </div>
          {pedidos.filter(p => p.status === 'NA_RUA').map(p => <CardPedido key={p.id} pedido={p} />)}
        </div>

        {/* AGUARDANDO RETIRADA — balcão */}
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 p-4 min-h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-amber-400/80 uppercase tracking-wider flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-2 text-amber-400" /> Ag. Retirada
            </h2>
            <span className="bg-zinc-800 text-amber-400 text-xs font-bold px-2 py-1 rounded-md">
              {pedidos.filter(p => p.status === 'ENTREGA' && (p.tipo_entrega || '').toUpperCase() === 'RETIRADA').length}
            </span>
          </div>
          {pedidos
            .filter(p => p.status === 'ENTREGA' && (p.tipo_entrega || '').toUpperCase() === 'RETIRADA')
            .map(p => <CardPedido key={p.id} pedido={p} />)}
        </div>

      </div>

      {/* HISTÓRICO DO DIA — concluídos + recusados abaixo das colunas */}
      {(concluidos.length > 0 || recusados.length > 0) && (
        <div className="mt-8 bg-zinc-900/30 border border-zinc-800/60 rounded-2xl p-5">
          <h3 className="text-xs font-black text-zinc-500 uppercase tracking-widest mb-4">
            Histórico de Hoje — {concluidos.length + recusados.length} pedido(s)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {[...concluidos, ...recusados]
              .sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime())
              .map(p => (
                <div key={p.id} className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm ${
                  p.status === 'CONCLUIDO'
                    ? 'bg-emerald-500/5 border-emerald-500/15 text-zinc-400'
                    : 'bg-red-500/5 border-red-500/15 text-zinc-500'
                }`}>
                  <div className="flex items-center gap-2">
                    {p.status === 'CONCLUIDO'
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500/60 shrink-0" />
                      : <XCircle className="w-3.5 h-3.5 text-red-500/60 shrink-0" />}
                    <span className="font-black text-white">{p.codigo_curto || '#'}</span>
                    <span className="text-xs truncate max-w-[90px]">{p.clientes?.nome || 'Balcão'}</span>
                  </div>
                  <span className="font-bold text-xs shrink-0">R$ {(p.total || 0).toFixed(2)}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ENTREGADOR DISPATCH MODAL */}
      {modalDespacho && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Bike className="w-5 h-5 text-blue-400" /> Quem vai entregar?
              </h2>
              <button
                onClick={() => setModalDespacho(null)}
                className="p-1.5 text-zinc-500 hover:text-zinc-300 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 mb-4">
              {entregadores.map(ent => (
                <button
                  key={ent.id}
                  onClick={() => confirmarDespacho(ent.id)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-xl border border-zinc-700 hover:border-zinc-600 transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <User className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm">{ent.nome}</p>
                      {ent.taxa_por_entrega > 0 && (
                        <p className="text-xs text-zinc-500">R$ {Number(ent.taxa_por_entrega).toFixed(2)} por entrega</p>
                      )}
                    </div>
                  </div>
                  <Bike className="w-4 h-4 text-zinc-500" />
                </button>
              ))}
            </div>

            <button
              onClick={() => confirmarDespacho(null)}
              className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-xl text-sm font-bold border border-zinc-700 transition-all"
            >
              Despachar sem entregador
            </button>
          </div>
        </div>
      )}
    </div>
  );
}