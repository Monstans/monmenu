'use client';

export const runtime = 'edge'

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DollarSign, TrendingDown, TrendingUp, Wallet, Download, Plus, Loader2,
  X, Trash2, Calendar, Tag, CheckCircle2, Clock, AlertTriangle, Pencil, BarChart2,
  Bike, User, RefreshCw, Lock, Delete, Settings,
} from 'lucide-react';
import Link from 'next/link';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface Transacao {
  id: string;
  tipo: 'RECEITA' | 'DESPESA';
  descricao: string;
  valor: number;
  categoria: string | null;
  metodo_pagamento: string | null;
  status: 'PAGO' | 'PENDENTE';
  data_transacao: string;
  pedido_id: string | null;
}

const CATEGORIAS_DESPESA = [
  'Insumos', 'Embalagens', 'Gás / Energia', 'Aluguel', 'Mão de Obra',
  'Impostos', 'Marketing', 'Manutenção', 'Outros',
];
const CATEGORIAS_RECEITA = [
  'Vendas', 'Serviços', 'Reembolso', 'Investimento', 'Outras Receitas',
];
const METODOS = ['PIX', 'Dinheiro', 'Cartão Débito', 'Cartão Crédito', 'Boleto', 'Transferência'];
const MESES = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];

async function extrairErro(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return body?.detail || body?.message || `Erro ${res.status}`;
  } catch {
    return `Erro ${res.status}`;
  }
}

export default function FinanceiroERP() {
  // ── PIN Gate ────────────────────────────────────────────────────────────────
  const [pinLiberado, setPinLiberado] = useState(false);
  const [pinLoja, setPinLoja] = useState<string | null | undefined>(undefined); // undefined = loading
  const [pinDigitado, setPinDigitado] = useState('');
  const [pinErro, setPinErro] = useState(false);

  useEffect(() => {
    const lojaId = localStorage.getItem('monmenu_loja_id');
    if (!lojaId) return;
    (async () => {
      try {
        const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, {
          headers: authHeaders(),
          credentials: 'include',
        });
        if (!res.ok) return;
        const data = await res.json();
        setPinLoja(data.pin_cozinha || null);
      } catch {
        setPinLoja(null);
      }
    })();
  }, []);

  const adicionarDigitoPin = (d: string) => {
    if (pinErro) return;
    const novo = pinDigitado + d;
    setPinDigitado(novo);
    if (novo.length === (pinLoja?.length || 4)) {
      if (novo === pinLoja) {
        setPinLiberado(true);
      } else {
        setPinErro(true);
        setTimeout(() => { setPinDigitado(''); setPinErro(false); }, 600);
      }
    }
  };

  const backspacePin = () => {
    setPinDigitado(prev => prev.slice(0, -1));
    setPinErro(false);
  };

  // ── Main states ─────────────────────────────────────────────────────────────
  const hoje = new Date();
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [ano, setAno] = useState(hoje.getFullYear());
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Modal de lançamento / edição
  const [modalAberto, setModalAberto] = useState(false);
  const [formEditId, setFormEditId] = useState<string | null>(null);
  const [formTipo, setFormTipo] = useState<'RECEITA' | 'DESPESA'>('DESPESA');
  const [formDescricao, setFormDescricao] = useState('');
  const [formValor, setFormValor] = useState('');
  const [formCategoria, setFormCategoria] = useState('Insumos');
  const [formMetodo, setFormMetodo] = useState('PIX');
  const [formStatus, setFormStatus] = useState<'PAGO' | 'PENDENTE'>('PAGO');
  const [formData, setFormData] = useState(hoje.toISOString().slice(0, 10));
  const [salvando, setSalvando] = useState(false);

  // Acerto de motoboys
  const [acertoData, setAcertoData] = useState(hoje.toISOString().slice(0, 10));
  const [acerto, setAcerto] = useState<any>(null);
  const [carregandoAcerto, setCarregandoAcerto] = useState(false);

  const carregarAcerto = async (data?: string) => {
    const d = data || acertoData;
    setCarregandoAcerto(true);
    try {
      const res = await fetch(`${API}/api/v1/erp/acerto-entregadores?data=${d}`, { 
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      if (res.ok) setAcerto(await res.json());
    } catch {}
    setCarregandoAcerto(false);
  };

  useEffect(() => { carregarAcerto(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Toasts
  const [toasts, setToasts] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const toast = (msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  };

  const abrirModal = (tipo: 'RECEITA' | 'DESPESA') => {
    setFormEditId(null);
    setFormTipo(tipo);
    setFormDescricao('');
    setFormValor('');
    setFormCategoria(tipo === 'DESPESA' ? 'Insumos' : 'Vendas');
    setFormMetodo('PIX');
    setFormStatus('PAGO');
    setFormData(hoje.toISOString().slice(0, 10));
    setModalAberto(true);
  };

  const abrirModalEditar = (t: Transacao) => {
    setFormEditId(t.id);
    setFormTipo(t.tipo);
    setFormDescricao(t.descricao);
    setFormValor(String(t.valor));
    setFormCategoria(t.categoria || (t.tipo === 'DESPESA' ? 'Insumos' : 'Vendas'));
    setFormMetodo(t.metodo_pagamento || 'PIX');
    setFormStatus(t.status);
    setFormData(new Date(t.data_transacao).toISOString().slice(0, 10));
    setModalAberto(true);
  };

  const carregarTransacoes = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch(
        `${API}/api/v1/erp/transacoes?mes=${mes}&ano=${ano}`,
        { 
          headers: authHeaders(),
          credentials: 'include' // 🔥 Adicionado
        }
      );
      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Falha ao carregar transações: ${msg}`, false);
        return;
      }
      setTransacoes(await res.json());
    } catch (e: any) {
      toast(`Erro de conexão: ${e?.message || 'verifique a internet'}`, false);
    } finally {
      setCarregando(false);
    }
  }, [mes, ano]);

  useEffect(() => { carregarTransacoes(); }, [carregarTransacoes]);

  const receitas = useMemo(() => transacoes.filter(t => t.tipo === 'RECEITA' && t.status === 'PAGO'), [transacoes]);
  const despesas = useMemo(() => transacoes.filter(t => t.tipo === 'DESPESA' && t.status === 'PAGO'), [transacoes]);
  const pendentes = useMemo(() => transacoes.filter(t => t.status === 'PENDENTE'), [transacoes]);
  const totalReceitas = useMemo(() => receitas.reduce((s, t) => s + Number(t.valor), 0), [receitas]);
  const totalDespesas = useMemo(() => despesas.reduce((s, t) => s + Number(t.valor), 0), [despesas]);
  const saldo = totalReceitas - totalDespesas;
  const totalPendente = useMemo(() => pendentes.reduce((s, t) => s + Number(t.valor), 0), [pendentes]);

  const salvarLancamento = async () => {
    if (!formDescricao.trim() || !formValor) return;
    const valor = parseFloat(formValor.replace(',', '.'));
    if (isNaN(valor) || valor <= 0) {
      toast('Valor inválido. Informe um número positivo.', false);
      return;
    }
    setSalvando(true);
    const payload = {
      tipo: formTipo,
      descricao: formDescricao.trim(),
      valor,
      categoria: formCategoria,
      metodo_pagamento: formMetodo,
      status: formStatus,
      data_transacao: new Date(formData + 'T12:00:00-03:00').toISOString(),
    };
    try {
      if (formEditId) {
        // PATCH — editar existente
        const res = await fetch(`${API}/api/v1/erp/transacoes/${formEditId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          credentials: 'include', // 🔥 Adicionado
          body: JSON.stringify(payload),
        });
        if (!res.ok) { toast(`Erro ao editar: ${await extrairErro(res)}`, false); return; }
        const dados = await res.json();
        setTransacoes(prev => prev.map(t => t.id === formEditId ? dados.transacao : t));
        toast('Transação atualizada!');
      } else {
        // POST — novo lançamento
        const res = await fetch(`${API}/api/v1/erp/transacoes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          credentials: 'include', // 🔥 Adicionado
          body: JSON.stringify(payload),
        });
        if (!res.ok) { toast(`Erro ao lançar: ${await extrairErro(res)}`, false); return; }
        toast(`${formTipo === 'RECEITA' ? 'Receita' : 'Despesa'} lançada com sucesso!`);
        carregarTransacoes();
      }
      setModalAberto(false);
    } catch (e: any) {
      toast(`Erro de conexão: ${e?.message || 'tente novamente'}`, false);
    } finally {
      setSalvando(false);
    }
  };

  const deletarTransacao = async (id: string) => {
    if (!confirm('Remover esta transação?')) return;
    try {
      const res = await fetch(`${API}/api/v1/erp/transacoes/${id}`, {
        method: 'DELETE', 
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Erro ao remover: ${msg}`, false);
        return;
      }
      setTransacoes(prev => prev.filter(t => t.id !== id));
      toast('Transação removida.');
    } catch (e: any) {
      toast(`Erro de conexão: ${e?.message}`, false);
    }
  };

  const exportarPDF = () => {
    const nomeMes = MESES[mes - 1];
    const dataGeracao = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const linhas = transacoes.map(t => {
      const data = new Date(t.data_transacao).toLocaleDateString('pt-BR');
      const cor = t.tipo === 'RECEITA' ? '#10b981' : '#ef4444';
      return `<tr>
        <td>${data}</td><td>${t.descricao}</td><td>${t.categoria || '—'}</td>
        <td style="color:${cor};font-weight:700">${t.tipo === 'DESPESA' ? '- ' : '+ '}R$ ${Number(t.valor).toFixed(2)}</td>
        <td>${t.metodo_pagamento || '—'}</td>
        <td><span style="background:${t.status === 'PAGO' ? '#dcfce7' : '#fef9c3'};color:${t.status === 'PAGO' ? '#166534' : '#854d0e'};padding:2px 8px;border-radius:20px;font-size:10px;font-weight:800">${t.status}</span></td>
      </tr>`;
    }).join('');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Financeiro — ${nomeMes} ${ano}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;background:#f8f9fc;color:#1a1a2e;font-size:13px}.page{max-width:900px;margin:0 auto;padding:36px 28px}.header{display:flex;justify-content:space-between;border-bottom:3px solid #7c3aed;padding-bottom:18px;margin-bottom:28px}.header h1{font-size:24px;font-weight:900;color:#7c3aed}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px}.kpi{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px 18px}.kpi label{display:block;font-size:10px;font-weight:700;text-transform:uppercase;color:#94a3b8;margin-bottom:4px}.kpi .val{font-size:20px;font-weight:900}table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;border:1px solid #e2e8f0}th{padding:9px 12px;text-align:left;font-size:10px;font-weight:800;text-transform:uppercase;color:#64748b;background:#f1f5f9}td{padding:9px 12px;border-top:1px solid #f1f5f9;color:#334155}.footer{margin-top:24px;text-align:center;font-size:10px;color:#94a3b8}@media print{body{background:#fff}}</style>
</head><body><div class="page">
<div class="header"><div><h1>MonMenu</h1><p style="color:#64748b;margin-top:4px">Relatório Financeiro — <strong>${nomeMes} ${ano}</strong></p></div><div style="text-align:right;color:#64748b;font-size:11px">Gerado em: <strong>${dataGeracao}</strong></div></div>
<div class="kpis">
<div class="kpi"><label>Receitas</label><div class="val" style="color:#10b981">R$ ${totalReceitas.toFixed(2)}</div></div>
<div class="kpi"><label>Despesas</label><div class="val" style="color:#ef4444">R$ ${totalDespesas.toFixed(2)}</div></div>
<div class="kpi"><label>Saldo</label><div class="val" style="color:${saldo >= 0 ? '#7c3aed' : '#ef4444'}">R$ ${saldo.toFixed(2)}</div></div>
<div class="kpi"><label>Pendentes</label><div class="val" style="color:#f59e0b">R$ ${totalPendente.toFixed(2)}</div></div>
</div>
<table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Método</th><th>Status</th></tr></thead>
<tbody>${linhas || '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:20px">Sem transações</td></tr>'}</tbody></table>
<div class="footer">MonMenu ERP • ${dataGeracao}</div>
</div><script>window.onload=()=>window.print()</script></body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  const categoriasAtivas = formTipo === 'DESPESA' ? CATEGORIAS_DESPESA : CATEGORIAS_RECEITA;

  // ── JSX ──────────────────────────────────────────────────────────────────────

  // PIN Gate: loading
  if (pinLoja === undefined) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold">Verificando acesso...</p>
      </div>
    );
  }

  // PIN Gate: no PIN configured
  if (pinLoja === null && !pinLiberado) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-zinc-400 p-6">
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-sm w-full text-center space-y-5">
          <div className="mx-auto w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center">
            <Lock className="w-8 h-8 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white mb-1">PIN nao configurado</h2>
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
              Para acessar o financeiro, voce precisa criar um PIN de seguranca nas configuracoes da loja.
            </p>
          </div>
          <Link
            href="/painel/configuracoes"
            className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-bold px-6 py-3 rounded-xl transition-colors text-sm"
          >
            <Settings className="w-4 h-4" /> Ir para Configuracoes
          </Link>
        </div>
      </div>
    );
  }

  // PIN Gate: requires PIN entry
  if (pinLoja && !pinLiberado) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 w-full max-w-sm shadow-2xl">
          <div className="text-center mb-6">
            <div className="mx-auto w-14 h-14 bg-purple-500/10 rounded-full flex items-center justify-center mb-4">
              <Lock className="w-7 h-7 text-purple-400" />
            </div>
            <h2 className="text-xl font-black text-white">Acesso ao Financeiro</h2>
            <p className="text-sm text-zinc-500 font-medium mt-1">Digite o PIN de seguranca</p>
          </div>

          {/* PIN dots */}
          <div className="flex justify-center gap-3 mb-6">
            {Array.from({ length: pinLoja.length }).map((_, i) => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full border-2 transition-all duration-200 ${
                  pinDigitado.length > i
                    ? pinErro ? 'bg-red-500 border-red-500 scale-110' : 'bg-purple-500 border-purple-500 scale-110'
                    : 'border-zinc-600 bg-transparent'
                }`}
              />
            ))}
          </div>

          {pinErro && (
            <p className="text-center text-red-400 text-sm font-bold mb-4 animate-in shake-x">PIN incorreto. Tente novamente.</p>
          )}

          {/* Numpad */}
          <div className="grid grid-cols-3 gap-3">
            {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d) => (
              <button
                key={d}
                onClick={() => d === '⌫' ? backspacePin() : d !== '' ? adicionarDigitoPin(d) : undefined}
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
    );
  }

  if (carregando) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold">Carregando financeiro...</p>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-zinc-950 p-6 font-sans animate-in fade-in duration-500">

      {/* TOASTS */}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-sm font-bold border max-w-sm animate-in slide-in-from-right-4 duration-200 ${t.ok ? 'bg-zinc-900 border-emerald-500/40 text-emerald-300' : 'bg-zinc-900 border-red-500/40 text-red-300'}`}>
            {t.ok
              ? <CheckCircle2 className="w-4 h-4 shrink-0" />
              : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Financeiro</h1>
          <p className="text-zinc-400 text-sm mt-1">Receitas, despesas e saldo do período.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Filtro mês/ano */}
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2">
            <Calendar className="w-4 h-4 text-zinc-500" />
            <select value={mes} onChange={e => setMes(Number(e.target.value))}
              className="bg-transparent text-white text-sm font-bold outline-none cursor-pointer">
              {MESES.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </select>
            <select value={ano} onChange={e => setAno(Number(e.target.value))}
              className="bg-transparent text-white text-sm font-bold outline-none cursor-pointer">
              {[ano - 1, ano, ano + 1].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          <Link
            href="/painel/financeiro/metricas"
            className="flex items-center gap-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 text-purple-400 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors">
            <BarChart2 className="w-4 h-4" /> Métricas
          </Link>
          <button onClick={() => abrirModal('RECEITA')}
            className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors">
            <TrendingUp className="w-4 h-4" /> Lançar Receita
          </button>
          <button onClick={() => abrirModal('DESPESA')}
            className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors">
            <TrendingDown className="w-4 h-4" /> Lançar Despesa
          </button>
          <button onClick={exportarPDF}
            className="flex items-center bg-purple-600 hover:bg-purple-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-colors">
            <Download className="w-4 h-4 mr-2" /> Exportar PDF
          </button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-5">
          <div className="flex justify-between items-start mb-3">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Receitas (pagas)</p>
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-400">R$ {totalReceitas.toFixed(2)}</p>
          <p className="text-xs text-zinc-500 mt-1">{receitas.length} lançamento(s)</p>
        </div>
        <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-5">
          <div className="flex justify-between items-start mb-3">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Despesas (pagas)</p>
            <TrendingDown className="w-5 h-5 text-red-400" />
          </div>
          <p className="text-2xl font-black text-red-400">R$ {totalDespesas.toFixed(2)}</p>
          <p className="text-xs text-zinc-500 mt-1">{despesas.length} lançamento(s)</p>
        </div>
        <div className={`${saldo >= 0 ? 'bg-purple-500/5 border-purple-500/20' : 'bg-red-500/5 border-red-500/20'} border rounded-2xl p-5`}>
          <div className="flex justify-between items-start mb-3">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Saldo do Mês</p>
            <Wallet className={`w-5 h-5 ${saldo >= 0 ? 'text-purple-400' : 'text-red-400'}`} />
          </div>
          <p className={`text-2xl font-black ${saldo >= 0 ? 'text-purple-400' : 'text-red-400'}`}>
            R$ {saldo.toFixed(2)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">{saldo >= 0 ? 'Positivo' : 'Negativo'}</p>
        </div>
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5">
          <div className="flex justify-between items-start mb-3">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Pendentes</p>
            <Clock className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-amber-400">R$ {totalPendente.toFixed(2)}</p>
          <p className="text-xs text-zinc-500 mt-1">{pendentes.length} lançamento(s)</p>
        </div>
      </div>

      {/* TABELA */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <h3 className="text-base font-black text-white mb-5">Extrato — {MESES[mes - 1]} {ano}</h3>
        {transacoes.length === 0 ? (
          <div className="text-center py-12">
            <Wallet className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 font-bold">Nenhuma transação em {MESES[mes - 1]} {ano}.</p>
            <p className="text-zinc-600 text-sm mt-1">As vendas confirmadas aparecem aqui automaticamente ao confirmar pedidos.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  {['Data','Tipo','Descrição','Categoria','Valor','Método','Status',''].map(h => (
                    <th key={h} className="text-left py-3 px-2 text-[10px] font-black text-zinc-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transacoes.map(t => (
                  <tr key={t.id} className="border-b border-zinc-800/30 hover:bg-zinc-800/20 transition-colors">
                    <td className="py-3 px-2 text-zinc-400 text-xs whitespace-nowrap">
                      {new Date(t.data_transacao).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="py-3 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        t.tipo === 'RECEITA' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>{t.tipo}</span>
                    </td>
                    <td className="py-3 px-2 font-medium text-white max-w-[160px] truncate">{t.descricao}</td>
                    <td className="py-3 px-2">
                      {t.categoria && (
                        <span className="flex items-center gap-1 text-xs text-zinc-400">
                          <Tag className="w-3 h-3" />{t.categoria}
                        </span>
                      )}
                    </td>
                    <td className={`py-3 px-2 font-black text-sm ${t.tipo === 'RECEITA' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {t.tipo === 'DESPESA' ? '– ' : '+ '}R$ {Number(t.valor).toFixed(2)}
                    </td>
                    <td className="py-3 px-2 text-xs text-zinc-400">{t.metodo_pagamento || '—'}</td>
                    <td className="py-3 px-2">
                      <span className={`flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                        t.status === 'PAGO' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {t.status === 'PAGO'
                          ? <><CheckCircle2 className="w-3 h-3" /> Pago</>
                          : <><Clock className="w-3 h-3" /> Pendente</>}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => abrirModalEditar(t)}
                          className="p-1.5 hover:bg-blue-500/10 rounded-lg text-zinc-600 hover:text-blue-400 transition-colors"
                          title="Editar">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!t.pedido_id && (
                          <button onClick={() => deletarTransacao(t.id)}
                            className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-600 hover:text-red-400 transition-colors"
                            title="Excluir">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ACERTO DE MOTOBOYS */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 mt-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Bike className="w-5 h-5 text-blue-400" /> Acerto de Motoboys
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={acertoData}
              onChange={e => setAcertoData(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-2 text-sm outline-none focus:border-purple-500/50 transition-all"
            />
            <button
              onClick={() => carregarAcerto()}
              disabled={carregandoAcerto}
              className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 px-4 py-2 rounded-xl text-sm font-bold transition-colors"
            >
              {carregandoAcerto ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Buscar
            </button>
          </div>
        </div>

        {!acerto ? (
          <div className="text-center py-10">
            <Bike className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500 text-sm">Selecione uma data e clique em Buscar.</p>
          </div>
        ) : acerto.entregadores?.length === 0 ? (
          <div className="text-center py-10">
            <CheckCircle2 className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500 text-sm">Nenhuma entrega registrada em {acerto.data}.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {acerto.entregadores.map((ent: any) => (
              <div key={ent.entregador_id} className="bg-zinc-800 border border-zinc-700 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <User className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-black text-white">{ent.nome}</p>
                      <p className="text-xs text-zinc-500">
                        {ent.total_entregas} entrega{ent.total_entregas !== 1 ? 's' : ''}
                        {ent.valor_diaria > 0 ? ` · diária R$ ${ent.valor_diaria.toFixed(2)}` : ''}
                        {ent.taxa_por_entrega > 0 ? ` · R$ ${ent.taxa_por_entrega.toFixed(2)}/entrega` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">A pagar</p>
                    <p className="text-xl font-black text-emerald-400">R$ {ent.valor_a_pagar.toFixed(2)}</p>
                  </div>
                </div>
                <div className="border-t border-zinc-700/50 pt-3 space-y-1.5">
                  {ent.pedidos.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-bold text-zinc-300">{p.codigo_curto || '#'}</span>
                      <span>R$ {p.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-zinc-700/50 space-y-1.5">
                  {ent.valor_diaria > 0 && (
                    <div className="flex justify-between text-xs text-zinc-500">
                      <span>Diária fixa</span>
                      <span className="font-bold text-zinc-300">R$ {ent.valor_diaria.toFixed(2)}</span>
                    </div>
                  )}
                  {ent.taxa_por_entrega > 0 && (
                    <div className="flex justify-between text-xs text-zinc-500">
                      <span>{ent.total_entregas}× R$ {ent.taxa_por_entrega.toFixed(2)}</span>
                      <span className="font-bold text-zinc-300">R$ {(ent.taxa_por_entrega * ent.total_entregas).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>Total arrecadado (pedidos)</span>
                    <span className="font-bold text-zinc-300">R$ {ent.valor_total_pedidos.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL UNIFICADO RECEITA / DESPESA */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-zinc-800">
              <h2 className={`text-lg font-black flex items-center gap-2 ${formTipo === 'RECEITA' ? 'text-emerald-400' : 'text-red-400'}`}>
                {formEditId
                  ? <Pencil className="w-5 h-5" />
                  : formTipo === 'RECEITA' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                {formEditId ? 'Editar' : 'Lançar'} {formTipo === 'RECEITA' ? 'Receita' : 'Despesa'}
              </h2>
              <button onClick={() => setModalAberto(false)} className="p-1.5 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Toggle tipo */}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setFormTipo('RECEITA'); setFormCategoria('Vendas'); }}
                  className={`py-2 rounded-xl text-sm font-bold border-2 transition-all ${formTipo === 'RECEITA' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400'}`}>
                  + Receita
                </button>
                <button type="button" onClick={() => { setFormTipo('DESPESA'); setFormCategoria('Insumos'); }}
                  className={`py-2 rounded-xl text-sm font-bold border-2 transition-all ${formTipo === 'DESPESA' ? 'border-red-500 bg-red-500/10 text-red-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400'}`}>
                  – Despesa
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Descrição *</label>
                <input value={formDescricao} onChange={e => setFormDescricao(e.target.value)}
                  placeholder={formTipo === 'DESPESA' ? 'Ex: Compra de embalagens' : 'Ex: Venda delivery'}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Valor (R$) *</label>
                  <input value={formValor} onChange={e => setFormValor(e.target.value)}
                    placeholder="0,00" type="number" step="0.01" min="0.01"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Data</label>
                  <input type="date" value={formData} onChange={e => setFormData(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Categoria</label>
                  <select value={formCategoria} onChange={e => setFormCategoria(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 cursor-pointer">
                    {categoriasAtivas.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Método</label>
                  <select value={formMetodo} onChange={e => setFormMetodo(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 cursor-pointer">
                    {METODOS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Status</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['PAGO', 'PENDENTE'] as const).map(s => (
                    <button key={s} type="button" onClick={() => setFormStatus(s)}
                      className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${
                        formStatus === s
                          ? s === 'PAGO' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-amber-500 bg-amber-500/10 text-amber-400'
                          : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                      }`}>
                      {s === 'PAGO' ? '✓ Pago' : '⏳ Pendente'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button onClick={() => setModalAberto(false)}
                className="flex-1 py-3 rounded-xl font-bold text-sm bg-zinc-800 text-zinc-400 hover:bg-zinc-700 transition-colors">
                Cancelar
              </button>
              <button onClick={salvarLancamento}
                disabled={salvando || !formDescricao.trim() || !formValor}
                className={`flex-1 py-3 rounded-xl font-bold text-sm disabled:opacity-40 text-white transition-colors flex items-center justify-center gap-2 ${
                  formTipo === 'RECEITA'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-red-500 hover:bg-red-400'
                }`}>
                {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : formEditId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {salvando ? 'Salvando...' : formEditId ? 'Salvar Alterações' : `Lançar ${formTipo === 'RECEITA' ? 'Receita' : 'Despesa'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}