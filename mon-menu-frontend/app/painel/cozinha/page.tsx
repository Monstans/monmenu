'use client';

export const runtime = 'edge'

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChefHat, Clock, CheckCircle2, Lock, X, Loader2, Volume2, VolumeX, Package, AlertCircle, XCircle } from 'lucide-react';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

function calcularTempo(dataCriacao: string) {
  const diff = Math.floor((Date.now() - new Date(dataCriacao).getTime()) / 1000);
  const min = Math.floor(diff / 60);
  const seg = diff % 60;
  return {
    texto: `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`,
    urgente: min >= 20,
    atencao: min >= 10 && min < 20,
  };
}

export default function CozinhaKDS() {
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [loja, setLoja] = useState<any>(null);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [agora, setAgora] = useState(new Date());
  const [concluindo, setConcluindo] = useState<string | null>(null);
  const [somAtivo, setSomAtivo] = useState(true);
  const somAtivoRef = useRef(true);
  
  // keep ref in sync so SSE handler can read latest value without reconnecting
  useEffect(() => { somAtivoRef.current = somAtivo; }, [somAtivo]);

  const tocarBeep = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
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
  }, []);

  // PIN exit modal
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinDigitado, setPinDigitado] = useState('');
  const [pinErro, setPinErro] = useState(false);

  // ── Init: auth + kiosk lock ────────────────────────────────
  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id');
    if (!id) { window.location.href = '/login'; return; }
    setLojaId(id);

    // Mark as locked (persists on refresh)
    localStorage.setItem('monmenu_kds_locked', '1');

    // Trap browser back button
    window.history.pushState(null, '', window.location.pathname);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.pathname);
      setShowPinModal(true);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // ── Fetch loja (for PIN) ───────────────────────────────────
  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/lojas/${lojaId}`, { 
      headers: authHeaders(),
      credentials: 'include' // 🔥 Adicionado
    })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setLoja(d); })
      .catch(() => {});
  }, [lojaId]);

  // ── SSE para atualizações em tempo real ────────────────────
  useEffect(() => {
    if (!lojaId) return;

    // 🔥 BYPASS DO NEXT.JS: Evita o congelamento de 60 segundos
    const URL_SSE = process.env.NODE_ENV === 'development'
      ? 'http://localhost:8000'
      : 'https://api.monmenu.com.br';

    const es = new EventSource(`${URL_SSE}/api/v1/pedidos/sse`, { 
      withCredentials: true // 🔥 Garante que os cookies passem no Bypass
    });

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.tipo === 'initial') {
          setPedidos((data.pedidos || []).filter((p: any) => p.status === 'PREPARANDO'));
        } else if (data.tipo === 'novo_pedido') {
          const novos = (data.pedidos || []).filter((p: any) => p.status === 'PREPARANDO');
          if (novos.length > 0) {
            setPedidos(prev => [...novos, ...prev]);
            if (somAtivoRef.current) tocarBeep();
          }
        } else if (data.tipo === 'pedido_atualizado' && data.pedido) {
          const p = data.pedido;
          if (p.status === 'PREPARANDO') {
            setPedidos(prev => {
              const existe = prev.find(x => x.id === p.id);
              if (!existe) {
                if (somAtivoRef.current) tocarBeep();
                return [p, ...prev];
              }
              return prev.map(x => x.id === p.id ? p : x);
            });
          } else {
            // Saiu do PREPARANDO — remove do KDS
            setPedidos(prev => prev.filter(x => x.id !== p.id));
          }
        }
      } catch {}
    };

    es.onerror = () => {};
    return () => es.close();
  }, [lojaId, tocarBeep]);

  // ── Live timer ─────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── Mark PRONTO → ENTREGA ──────────────────────────────────
  const marcarPronto = async (pedidoId: string) => {
    setConcluindo(pedidoId);
    try {
      await fetch(`${API}/api/v1/pedidos/${pedidoId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify({ status: 'ENTREGA' }),
      });
      setPedidos(prev => prev.filter(p => p.id !== pedidoId));
    } catch {}
    setConcluindo(null);
  };

  // ── PIN modal ──────────────────────────────────────────────
  const abrirSaida = () => {
    if (!loja?.pin_cozinha) {
      // No PIN set — allow exit directly
      localStorage.removeItem('monmenu_kds_locked');
      window.location.href = '/painel/pedidos';
      return;
    }
    setPinDigitado('');
    setPinErro(false);
    setShowPinModal(true);
  };

  const adicionarDigito = (d: string) => {
    if (pinDigitado.length >= 6) return;
    const novo = pinDigitado + d;
    setPinDigitado(novo);
    setPinErro(false);
    if (novo.length === (loja?.pin_cozinha?.length || 6)) {
      if (novo === loja?.pin_cozinha) {
        localStorage.removeItem('monmenu_kds_locked');
        window.location.href = '/painel/pedidos';
      } else {
        setPinErro(true);
        setTimeout(() => setPinDigitado(''), 600);
      }
    }
  };

  const backspaceDigito = () => setPinDigitado(prev => prev.slice(0, -1));

  // ──────────────────────────────────────────────────────────
  // MODO LIMPO — para lojas do tipo landing_page
  // ──────────────────────────────────────────────────────────
  const isLandingPage = loja?.store_layout_type === 'landing_page';

  const STATUS_LIMPO: Array<{ key: string; label: string; cor: string; bg: string }> = [
    { key: 'PENDENTE',   label: 'Pendente',      cor: 'text-amber-400',   bg: 'bg-amber-400/10 border-amber-400/30' },
    { key: 'PREPARANDO', label: 'Em Produção',   cor: 'text-blue-400',    bg: 'bg-blue-400/10 border-blue-400/30' },
    { key: 'ENTREGA',    label: 'Saiu p/ Entrega', cor: 'text-purple-400', bg: 'bg-purple-400/10 border-purple-400/30' },
    { key: 'NA_RUA',     label: 'A Caminho',     cor: 'text-purple-400',  bg: 'bg-purple-400/10 border-purple-400/30' },
    { key: 'CONCLUIDO',  label: 'Concluído',     cor: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/30' },
    { key: 'CANCELADO',  label: 'Cancelado',     cor: 'text-red-400',     bg: 'bg-red-400/10 border-red-400/30' },
  ];

  const alterarStatusLimpo = async (pedidoId: string, novoStatus: string) => {
    try {
      await fetch(`${API}/api/v1/pedidos/${pedidoId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ status: novoStatus }),
      });
      setPedidos(prev => prev.map(p => p.id === pedidoId ? { ...p, status: novoStatus } : p));
    } catch {}
  };

  const PROXIMOS_STATUS: Record<string, string> = {
    PENDENTE: 'PREPARANDO',
    PREPARANDO: 'CONCLUIDO',
    ENTREGA: 'CONCLUIDO',
    NA_RUA: 'CONCLUIDO',
  };

  if (isLandingPage) {
    const pedidosAtivos = pedidos.filter(p => !['CANCELADO', 'RECUSADO'].includes(p.status));
    const pedidosCancelados = pedidos.filter(p => ['CANCELADO', 'RECUSADO'].includes(p.status));

    return (
      <div className="min-h-screen bg-zinc-950 text-white font-sans select-none overflow-hidden">
        {/* TOP BAR */}
        <div className="flex items-center justify-between px-6 py-4 bg-zinc-900 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <Package className="w-7 h-7 text-purple-500" />
            <span className="text-xl font-black tracking-tight">
              Mon<span className="text-purple-500">Menu</span>
              <span className="ml-2 text-zinc-400 font-medium text-base">— Modo Limpo</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-zinc-400 text-sm font-mono tabular-nums">
              {agora.toLocaleTimeString('pt-BR')}
            </span>
            <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-sm font-bold px-3 py-1 rounded-full">
              {pedidosAtivos.length} hoje
            </span>
            <button
              onClick={() => setSomAtivo(v => !v)}
              className={`p-2 rounded-lg border transition-all ${somAtivo ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
            >
              {somAtivo ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              onClick={abrirSaida}
              className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-xl border border-zinc-700 text-sm font-bold transition-all"
            >
              <Lock className="w-4 h-4" /> Sair
            </button>
          </div>
        </div>

        {/* STATUS COLUMNS */}
        <div className="p-6 overflow-x-auto">
          {pedidosAtivos.length === 0 ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-zinc-700">
              <CheckCircle2 className="w-20 h-20 mb-4" />
              <p className="text-2xl font-black">Nenhum pedido hoje.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {STATUS_LIMPO.filter(s => !['CANCELADO'].includes(s.key)).map(st => {
                const lista = pedidos.filter(p => p.status === st.key);
                if (lista.length === 0) return null;
                return (
                  <div key={st.key} className="flex flex-col gap-3">
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border self-start text-xs font-black ${st.bg} ${st.cor}`}>
                      {st.label} · {lista.length}
                    </div>
                    {lista.map(pedido => {
                      const proximo = PROXIMOS_STATUS[pedido.status];
                      const nextSt = proximo ? STATUS_LIMPO.find(s => s.key === proximo) : null;
                      return (
                        <div key={pedido.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
                          <div className="px-4 py-3 flex items-center justify-between border-b border-zinc-800">
                            <span className="text-lg font-black text-white">#{pedido.codigo_curto}</span>
                            <span className="text-sm font-bold text-purple-400">{pedido.clientes?.nome}</span>
                          </div>
                          <div className="px-4 py-3 space-y-1">
                            {(pedido.itens_pedido || []).map((it: any, i: number) => (
                              <p key={i} className="text-sm font-medium text-zinc-300">
                                <span className="text-purple-400 font-black">{it.quantidade}×</span> {it.produtos?.nome}
                              </p>
                            ))}
                          </div>
                          {pedido.agendamento_slot && (
                            <div className="px-4 pb-2">
                              <span className="text-[11px] font-bold text-zinc-500">
                                <Clock className="w-3 h-3 inline mr-1" />
                                {pedido.agendamento_slot}
                              </span>
                            </div>
                          )}
                          {proximo && nextSt && (
                            <div className="px-4 pb-4">
                              <button
                                onClick={() => alterarStatusLimpo(pedido.id, proximo)}
                                className={`w-full py-2.5 rounded-xl font-black text-sm transition-all active:scale-95 border ${nextSt.bg} ${nextSt.cor} hover:opacity-80`}
                              >
                                → {nextSt.label}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* PIN EXIT MODAL */}
        {showPinModal && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
            <div className="bg-zinc-900 border border-zinc-700 rounded-3xl p-8 w-full max-w-sm shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-black text-white flex items-center gap-2">
                  <Lock className="w-5 h-5 text-purple-500" /> PIN de saída
                </h2>
                <button onClick={() => setShowPinModal(false)} className="p-2 text-zinc-500 hover:text-zinc-300 rounded-lg transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex justify-center gap-3 mb-6">
                {Array.from({ length: loja?.pin_cozinha?.length || 4 }).map((_, i) => (
                  <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all ${pinDigitado.length > i ? pinErro ? 'bg-red-500 border-red-500' : 'bg-purple-500 border-purple-500' : 'border-zinc-600 bg-transparent'}`} />
                ))}
              </div>
              {pinErro && <p className="text-center text-red-400 text-sm font-bold mb-4">PIN incorreto.</p>}
              <div className="grid grid-cols-3 gap-3">
                {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d) => (
                  <button key={d} onClick={() => d === '⌫' ? backspaceDigito() : d !== '' ? adicionarDigito(d) : undefined} disabled={d === ''}
                    className={`h-16 rounded-2xl font-black text-2xl transition-all ${d === '' ? 'invisible' : d === '⌫' ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 active:scale-95' : 'bg-zinc-800 hover:bg-zinc-700 active:bg-purple-500/20 active:scale-95 text-white'}`}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────
  // KDS PADRÃO — para lojas do tipo cardapio
  // ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans select-none overflow-hidden">

      {/* TOP BAR */}
      <div className="flex items-center justify-between px-6 py-4 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <ChefHat className="w-7 h-7 text-purple-500" />
          <span className="text-xl font-black tracking-tight">
            Mon<span className="text-purple-500">Menu</span>
            <span className="ml-2 text-zinc-400 font-medium text-base">— Cozinha</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-zinc-400 text-sm font-mono tabular-nums">
            {agora.toLocaleTimeString('pt-BR')}
          </span>
          <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-sm font-bold px-3 py-1 rounded-full">
            {pedidos.length} na fila
          </span>
          <button
            onClick={() => setSomAtivo(v => !v)}
            className={`p-2 rounded-lg border transition-all ${somAtivo ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
            title={somAtivo ? 'Som ativo' : 'Som mudo'}
          >
            {somAtivo ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button
            onClick={abrirSaida}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-xl border border-zinc-700 text-sm font-bold transition-all"
          >
            <Lock className="w-4 h-4" /> Sair
          </button>
        </div>
      </div>

      {/* TICKETS GRID */}
      <div className="p-6">
        {pedidos.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-zinc-700">
            <CheckCircle2 className="w-20 h-20 mb-4" />
            <p className="text-2xl font-black">Tudo em dia!</p>
            <p className="text-base mt-2 text-zinc-600">Nenhum pedido em preparo no momento.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {pedidos.map(pedido => {
              const { texto, urgente, atencao } = calcularTempo(pedido.criado_em);
              const nomeCliente = pedido.clientes?.nome || 'Balcão';
              const isDelivery = (pedido.tipo_entrega || '').toUpperCase() === 'DELIVERY';
              const isConcluindo = concluindo === pedido.id;

              return (
                <div
                  key={pedido.id}
                  className={`flex flex-col bg-zinc-900 rounded-2xl border-2 overflow-hidden transition-all ${
                    urgente
                      ? 'border-red-500 shadow-lg shadow-red-500/10'
                      : atencao
                      ? 'border-amber-500/60'
                      : 'border-zinc-800'
                  }`}
                >
                  {/* Ticket header */}
                  <div className={`px-5 py-4 flex items-center justify-between ${urgente ? 'bg-red-500/10' : atencao ? 'bg-amber-500/5' : 'bg-zinc-800/50'}`}>
                    <div>
                      <p className="text-2xl font-black tracking-tight text-white">
                        {pedido.codigo_curto || '#???'}
                      </p>
                      <p className="text-sm font-bold text-purple-400 mt-0.5 truncate max-w-[140px]">
                        {nomeCliente}
                      </p>
                    </div>
                    <div className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-mono font-black text-xl ${
                      urgente ? 'bg-red-500/20 text-red-400 animate-pulse' : atencao ? 'bg-amber-500/15 text-amber-400' : 'bg-zinc-700/50 text-emerald-400'
                    }`}>
                      <Clock className="w-5 h-5" />
                      {texto}
                    </div>
                  </div>

                  {/* Badge entrega */}
                  <div className="px-5 pt-3">
                    <span className={`inline-flex items-center text-xs font-bold px-2 py-1 rounded-md ${
                      isDelivery ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {isDelivery ? 'Delivery' : 'Retirada'}
                    </span>
                  </div>

                  {/* Itens */}
                  <div className="px-5 py-4 flex-1 space-y-2">
                    {(pedido.itens_pedido || []).map((item: any, idx: number) => (
                      <div key={idx}>
                        <p className="text-lg font-bold text-white leading-tight">
                          <span className="text-purple-400 mr-1">{item.quantidade}×</span>
                          {item.produtos?.nome || 'Produto'}
                        </p>
                        {item.observacoes && (
                          <p className="text-sm text-amber-300 pl-5 mt-0.5">↳ {item.observacoes}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* PRONTO button */}
                  <div className="px-5 pb-5">
                    <button
                      onClick={() => marcarPronto(pedido.id)}
                      disabled={isConcluindo}
                      className="w-full py-4 rounded-xl font-black text-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-white transition-all flex items-center justify-center gap-3"
                    >
                      {isConcluindo ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-6 h-6" />
                          PRONTO
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PIN EXIT MODAL */}
      {showPinModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-3xl p-8 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-purple-500" /> PIN de saída
              </h2>
              <button
                onClick={() => setShowPinModal(false)}
                className="p-2 text-zinc-500 hover:text-zinc-300 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PIN dots */}
            <div className="flex justify-center gap-3 mb-6">
              {Array.from({ length: loja?.pin_cozinha?.length || 4 }).map((_, i) => (
                <div
                  key={i}
                  className={`w-4 h-4 rounded-full border-2 transition-all ${
                    pinDigitado.length > i
                      ? pinErro ? 'bg-red-500 border-red-500' : 'bg-purple-500 border-purple-500'
                      : 'border-zinc-600 bg-transparent'
                  }`}
                />
              ))}
            </div>

            {pinErro && (
              <p className="text-center text-red-400 text-sm font-bold mb-4">PIN incorreto. Tente novamente.</p>
            )}

            {/* Numpad */}
            <div className="grid grid-cols-3 gap-3">
              {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d) => (
                <button
                  key={d}
                  onClick={() => d === '⌫' ? backspaceDigito() : d !== '' ? adicionarDigito(d) : undefined}
                  disabled={d === ''}
                  className={`h-16 rounded-2xl font-black text-2xl transition-all ${
                    d === ''
                      ? 'invisible'
                      : d === '⌫'
                      ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 active:scale-95'
                      : 'bg-zinc-800 hover:bg-zinc-700 active:bg-purple-500/20 active:scale-95 text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}