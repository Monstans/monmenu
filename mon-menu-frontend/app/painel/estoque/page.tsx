'use client';

export const runtime = 'edge'

import { useState, useEffect, useCallback } from 'react';
import {
  Package, Plus, Trash2, Loader2, AlertTriangle, CheckCircle2,
  Edit3, X, Save,
} from 'lucide-react';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface Insumo {
  id: string;
  nome: string;
  unidade_medida: string;
  quantidade_atual: number;
  estoque_minimo: number;
}

const UNIDADES = ['UN', 'KG', 'G', 'L', 'ML', 'CX', 'PCT', 'DÚZIA'];

function statusEstoque(insumo: Insumo): 'critico' | 'baixo' | 'ok' {
  if (insumo.quantidade_atual <= insumo.estoque_minimo) return 'critico';
  if (insumo.quantidade_atual <= insumo.estoque_minimo * 1.5) return 'baixo';
  return 'ok';
}

async function extrairErro(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return body?.detail || body?.message || `Erro ${res.status}`;
  } catch {
    return `Erro ${res.status}`;
  }
}

export default function EstoquePage() {
  const [isLandingPage, setIsLandingPage] = useState(false);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [qtdEditando, setQtdEditando] = useState('');

  // Form
  const [formNome, setFormNome] = useState('');
  const [formUnidade, setFormUnidade] = useState('UN');
  const [formQtdAtual, setFormQtdAtual] = useState('0');
  const [formQtdMinima, setFormQtdMinima] = useState('0');
  const [salvando, setSalvando] = useState(false);
  const [editandoInsumo, setEditandoInsumo] = useState<Insumo | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const toast = (msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  };

  const carregarInsumos = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch(`${API}/api/v1/erp/insumos`, { 
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Falha ao carregar insumos: ${msg}`, false);
        return;
      }
      const data: Insumo[] = await res.json();
      data.sort((a, b) => {
        const prioA = statusEstoque(a) === 'critico' ? 0 : statusEstoque(a) === 'baixo' ? 1 : 2;
        const prioB = statusEstoque(b) === 'critico' ? 0 : statusEstoque(b) === 'baixo' ? 1 : 2;
        return prioA !== prioB ? prioA - prioB : a.nome.localeCompare(b.nome);
      });
      setInsumos(data);
    } catch (e: any) {
      toast(`Erro de conexão: ${e?.message || 'verifique a internet'}`, false);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const lojaId = localStorage.getItem('monmenu_loja_id');
    if (!lojaId) return;
    fetch(`${API}/api/v1/lojas/${lojaId}`, { headers: authHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.store_layout_type === 'landing_page') setIsLandingPage(true); })
      .catch(() => {});
  }, []);

  useEffect(() => { carregarInsumos(); }, [carregarInsumos]);

  const abrirModalNovo = () => {
    setEditandoInsumo(null);
    setFormNome(''); setFormUnidade('UN'); setFormQtdAtual('0'); setFormQtdMinima('0');
    setModalAberto(true);
  };

  const abrirModalEditar = (insumo: Insumo) => {
    setEditandoInsumo(insumo);
    setFormNome(insumo.nome);
    setFormUnidade(insumo.unidade_medida);
    setFormQtdAtual(String(insumo.quantidade_atual));
    setFormQtdMinima(String(insumo.estoque_minimo));
    setModalAberto(true);
  };

  const salvar = async () => {
    if (!formNome.trim()) {
      toast('Informe o nome do insumo.', false);
      return;
    }
    setSalvando(true);
    try {
      const payload = {
        nome: formNome.trim(),
        unidade_medida: formUnidade,
        quantidade_atual: parseFloat(formQtdAtual.replace(',', '.')) || 0,
        estoque_minimo: parseFloat(formQtdMinima.replace(',', '.')) || 0,
      };

      const url = editandoInsumo
        ? `${API}/api/v1/erp/insumos/${editandoInsumo.id}`
        : `${API}/api/v1/erp/insumos`;
      const method = editandoInsumo ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Erro ao salvar: ${msg}`, false);
        return;
      }

      toast(editandoInsumo ? `${isLandingPage ? 'Produto' : 'Insumo'} atualizado!` : `${isLandingPage ? 'Produto' : 'Insumo'} criado com sucesso!`);
      setModalAberto(false);
      carregarInsumos();
    } catch (e: any) {
      toast(`Erro de conexão: ${e?.message || 'tente novamente'}`, false);
    } finally {
      setSalvando(false);
    }
  };

  const salvarQtdRapida = async (insumo: Insumo) => {
    const nova = parseFloat(qtdEditando.replace(',', '.'));
    if (isNaN(nova)) { setEditandoId(null); return; }
    try {
      const res = await fetch(`${API}/api/v1/erp/insumos/${insumo.id}/quantidade`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify({ quantidade_atual: nova }),
      });
      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Erro ao ajustar: ${msg}`, false);
        return;
      }
      setInsumos(prev => prev.map(i => i.id === insumo.id ? { ...i, quantidade_atual: nova } : i));
      toast('Quantidade atualizada!');
    } catch (e: any) {
      toast(`Erro: ${e?.message}`, false);
    }
    setEditandoId(null);
  };

  const deletar = async (id: string, nome: string) => {
    if (!confirm(`Excluir "${nome}"?\nEsta ação removerá também as fichas técnicas vinculadas.`)) return;
    try {
      const res = await fetch(`${API}/api/v1/erp/insumos/${id}`, {
        method: 'DELETE', 
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      if (!res.ok) {
        const msg = await extrairErro(res);
        toast(`Erro ao excluir: ${msg}`, false);
        return;
      }
      setInsumos(prev => prev.filter(i => i.id !== id));
      toast(`"${nome}" removido.`);
    } catch (e: any) {
      toast(`Erro: ${e?.message}`, false);
    }
  };

  const criticos = insumos.filter(i => statusEstoque(i) === 'critico').length;
  const baixos = insumos.filter(i => statusEstoque(i) === 'baixo').length;

  if (carregando) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold">Carregando estoque...</p>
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Estoque</h1>
          <p className="text-zinc-400 text-sm mt-1">
            {isLandingPage ? 'Controle de disponibilidade dos seus produtos.' : 'Controle físico de insumos e matérias-primas.'}
          </p>
        </div>
        <button onClick={abrirModalNovo}
          className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-colors">
          <Plus className="w-4 h-4" /> {isLandingPage ? 'Novo Produto' : 'Novo Insumo'}
        </button>
      </div>

      {/* ALERTAS */}
      {(criticos > 0 || baixos > 0) && (
        <div className="flex flex-wrap gap-3 mb-6">
          {criticos > 0 && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-2.5 rounded-xl text-sm font-bold">
              <AlertTriangle className="w-4 h-4" />
              {criticos} {isLandingPage ? 'produto' : 'insumo'}{criticos > 1 ? 's' : ''} em nível crítico — reposição urgente!
            </div>
          )}
          {baixos > 0 && (
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-4 py-2.5 rounded-xl text-sm font-bold">
              <AlertTriangle className="w-4 h-4" />
              {baixos} {isLandingPage ? 'produto' : 'insumo'}{baixos > 1 ? 's' : ''} com estoque baixo.
            </div>
          )}
        </div>
      )}

      {/* LISTA */}
      {insumos.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-12 text-center">
          <Package className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500 font-bold text-lg">Nenhum {isLandingPage ? 'produto' : 'insumo'} cadastrado.</p>
          <p className="text-zinc-600 text-sm mt-1">
            {isLandingPage ? 'Cadastre seus produtos para controlar a disponibilidade.' : 'Cadastre seus ingredientes para controle automático de estoque.'}
          </p>
          <button onClick={abrirModalNovo}
            className="mt-4 inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-colors">
            <Plus className="w-4 h-4" /> Cadastrar {isLandingPage ? 'primeiro produto' : 'primeiro insumo'}
          </button>
        </div>
      ) : (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900">
                  <th className="text-left py-3.5 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">{isLandingPage ? 'Produto' : 'Insumo'}</th>
                  <th className="text-left py-3.5 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Unidade</th>
                  <th className="text-left py-3.5 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Qtd. Atual</th>
                  <th className="text-left py-3.5 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Mínimo</th>
                  <th className="text-left py-3.5 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-wider">Status</th>
                  <th className="py-3.5 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {insumos.map(insumo => {
                  const st = statusEstoque(insumo);
                  const porcentagem = insumo.estoque_minimo > 0
                    ? Math.min(100, (insumo.quantidade_atual / (insumo.estoque_minimo * 2)) * 100)
                    : 100;
                  return (
                    <tr key={insumo.id}
                      className={`border-b border-zinc-800/30 hover:bg-zinc-800/20 transition-colors ${st === 'critico' ? 'bg-red-500/[0.03]' : st === 'baixo' ? 'bg-amber-500/[0.03]' : ''}`}>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          {st === 'critico' && <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
                          {st === 'baixo'   && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                          {st === 'ok'      && <CheckCircle2 className="w-4 h-4 text-zinc-600 shrink-0" />}
                          <span className={`font-bold ${st === 'critico' ? 'text-red-300' : st === 'baixo' ? 'text-amber-300' : 'text-white'}`}>
                            {insumo.nome}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 bg-zinc-800 rounded-full w-32 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${st === 'critico' ? 'bg-red-500' : st === 'baixo' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                            style={{ width: `${porcentagem}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-4 px-4 text-zinc-400 font-mono text-xs">{insumo.unidade_medida}</td>
                      <td className="py-4 px-4">
                        {editandoId === insumo.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number" step="0.001"
                              value={qtdEditando}
                              onChange={e => setQtdEditando(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') salvarQtdRapida(insumo);
                                if (e.key === 'Escape') setEditandoId(null);
                              }}
                              autoFocus
                              className="w-24 bg-zinc-800 border border-purple-500/50 text-white font-bold rounded-lg px-2 py-1 text-sm outline-none"
                            />
                            <button onClick={() => salvarQtdRapida(insumo)}
                              className="p-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg">
                              <Save className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setEditandoId(null)}
                              className="p-1 hover:bg-zinc-700 text-zinc-500 rounded-lg">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditandoId(insumo.id); setQtdEditando(String(insumo.quantidade_atual)); }}
                            className={`font-black text-base hover:underline cursor-pointer transition-colors ${st === 'critico' ? 'text-red-400' : st === 'baixo' ? 'text-amber-400' : 'text-emerald-400'}`}
                            title="Clique para editar quantidade"
                          >
                            {Number(insumo.quantidade_atual).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}
                          </button>
                        )}
                      </td>
                      <td className="py-4 px-4 text-zinc-400 font-medium">
                        {Number(insumo.estoque_minimo).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}
                      </td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                          st === 'critico' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                          st === 'baixo'   ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                             'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {st === 'critico' ? '⚠ Crítico' : st === 'baixo' ? '↓ Baixo' : '✓ Ok'}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1">
                          <button onClick={() => abrirModalEditar(insumo)}
                            className="p-1.5 hover:bg-zinc-700 text-zinc-500 hover:text-white rounded-lg transition-colors">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deletar(insumo.id, insumo.nome)}
                            className="p-1.5 hover:bg-red-500/10 text-zinc-600 hover:text-red-400 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-zinc-800 flex items-center gap-4 text-xs text-zinc-500">
            <span>{insumos.length} insumo(s)</span>
            <span>• Clique no valor de quantidade para edição rápida</span>
          </div>
        </div>
      )}

      {/* MODAL NOVO / EDITAR */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-zinc-800">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-purple-400" />
                {editandoInsumo ? `Editar ${isLandingPage ? 'Produto' : 'Insumo'}` : `Novo ${isLandingPage ? 'Produto' : 'Insumo'}`}
              </h2>
              <button onClick={() => setModalAberto(false)} className="p-1.5 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Nome {isLandingPage ? 'do Produto' : 'do Insumo'} *</label>
                <input value={formNome} onChange={e => setFormNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && salvar()}
                  placeholder="Ex: Pão Brioche, Carne 150g, Lata Coca-Cola"
                  className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Unidade de Medida</label>
                <div className="flex flex-wrap gap-2">
                  {UNIDADES.map(u => (
                    <button key={u} type="button" onClick={() => setFormUnidade(u)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${formUnidade === u ? 'border-purple-500 bg-purple-500/10 text-purple-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-zinc-600'}`}>
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Qtd. Atual</label>
                  <input value={formQtdAtual} onChange={e => setFormQtdAtual(e.target.value)}
                    type="number" step="0.001" min="0"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase">Estoque Mínimo</label>
                  <input value={formQtdMinima} onChange={e => setFormQtdMinima(e.target.value)}
                    type="number" step="0.001" min="0"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50" />
                  <p className="text-[10px] text-zinc-600 mt-1">Alerta em vermelho ao atingir este valor.</p>
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button onClick={() => setModalAberto(false)}
                className="flex-1 py-3 rounded-xl font-bold text-sm bg-zinc-800 text-zinc-400 hover:bg-zinc-700 transition-colors">
                Cancelar
              </button>
              <button onClick={salvar} disabled={salvando || !formNome.trim()}
                className="flex-1 py-3 rounded-xl font-bold text-sm bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white transition-colors flex items-center justify-center gap-2">
                {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {salvando ? 'Salvando...' : editandoInsumo ? 'Salvar' : 'Criar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}