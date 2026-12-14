'use client';

export const runtime = 'edge'

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  ChevronLeft, Search, Plus, Minus, Trash2, Tag, CheckCircle2,
  Loader2, X, Percent, DollarSign, User, Phone, CreditCard,
  Banknote, QrCode, ShoppingBag,
} from 'lucide-react';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface Produto {
  id: string;
  nome: string;
  descricao?: string | null;
  preco_venda: number;
  preco_promocional?: number | null;
  categoria_id?: string;
  imagem_url?: string | null;
  ativo: boolean;
}

interface Categoria {
  id: string;
  nome: string;
}

interface ItemCarrinho {
  produto: Produto;
  quantidade: number;
  preco: number; // preço efetivo (promo ou normal)
}

const fmtR = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`

const METODOS = [
  { key: 'Pix',              icon: QrCode,     label: 'Pix' },
  { key: 'Cartão de Crédito', icon: CreditCard, label: 'Crédito' },
  { key: 'Cartão de Débito',  icon: CreditCard, label: 'Débito' },
  { key: 'Dinheiro',          icon: Banknote,   label: 'Dinheiro' },
]

export default function PDVPage() {
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState('');
  const [catAtiva, setCatAtiva] = useState('Todos');

  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);

  const [nomeCliente, setNomeCliente] = useState('');
  const [telefone, setTelefone] = useState('');

  const [descontoTipo, setDescontoTipo] = useState<'valor' | 'percentual'>('valor');
  const [descontoValor, setDescontoValor] = useState('');

  const [metodo, setMetodo] = useState('Pix');

  const [finalizando, setFinalizando] = useState(false);
  const [sucesso, setSucesso] = useState<{ codigo: string; total: number } | null>(null);

  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id');
    if (!id) { window.location.href = '/login'; return; }
    setLojaId(id);
  }, []);

  useEffect(() => {
    if (!lojaId) return;
    Promise.all([
      fetch(`${API}/api/v1/produtos/${lojaId}`, { headers: authHeaders(), credentials: 'include' }),
      fetch(`${API}/api/v1/categorias/${lojaId}`, { headers: authHeaders(), credentials: 'include' }),
    ])
      .then(async ([rP, rC]) => {
        if (rP.ok) setProdutos((await rP.json()).filter((p: Produto) => p.ativo));
        if (rC.ok) setCategorias(await rC.json());
      })
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, [lojaId]);

  // ── Carrinho helpers ─────────────────────────────────────────────────────
  const adicionarProduto = (p: Produto) => {
    const preco = p.preco_promocional || p.preco_venda;
    setCarrinho(prev => {
      const idx = prev.findIndex(i => i.produto.id === p.id);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantidade: next[idx].quantidade + 1 };
        return next;
      }
      return [...prev, { produto: p, quantidade: 1, preco }];
    });
  };

  const alterarQtd = (prodId: string, delta: number) => {
    setCarrinho(prev =>
      prev
        .map(i => i.produto.id === prodId ? { ...i, quantidade: i.quantidade + delta } : i)
        .filter(i => i.quantidade > 0)
    );
  };

  const removerItem = (prodId: string) => setCarrinho(prev => prev.filter(i => i.produto.id !== prodId));
  const limpar = () => { setCarrinho([]); setNomeCliente(''); setTelefone(''); setDescontoValor(''); };

  // ── Totais ───────────────────────────────────────────────────────────────
  const subtotal = carrinho.reduce((s, i) => s + i.preco * i.quantidade, 0);
  const desconto = useMemo(() => {
    const v = parseFloat(descontoValor) || 0;
    if (v <= 0) return 0;
    if (descontoTipo === 'percentual') return subtotal * (v / 100);
    return Math.min(v, subtotal);
  }, [subtotal, descontoTipo, descontoValor]);
  const total = subtotal - desconto;

  // ── Produtos filtrados ───────────────────────────────────────────────────
  const produtosFiltrados = produtos.filter(p => {
    const matchBusca = p.nome.toLowerCase().includes(busca.toLowerCase());
    if (catAtiva === 'Todos') return matchBusca;
    const cat = categorias.find(c => c.id === p.categoria_id);
    return matchBusca && cat?.nome === catAtiva;
  });

  // ── Finalizar ────────────────────────────────────────────────────────────
  const handleFinalizar = async () => {
    if (!lojaId || carrinho.length === 0) return;
    setFinalizando(true);
    try {
      const payload = {
        nome_cliente: nomeCliente.trim() || 'Cliente Balcão',
        telefone_cliente: telefone.replace(/\D/g, '') || null,
        itens: carrinho.map(i => ({
          produto_id: i.produto.id,
          nome: i.produto.nome,
          preco: i.preco,
          quantidade: i.quantidade,
        })),
        desconto_tipo: descontoTipo,
        desconto_valor: parseFloat(descontoValor) || 0,
        metodo_pagamento: metodo,
      };

      const res = await fetch(`${API}/api/v1/pdv/venda`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Erro ao registrar venda.');
      }

      const dados = await res.json();
      setSucesso({ codigo: dados.codigo_curto || '–', total: dados.total });
      limpar();
    } catch (e: any) {
      alert(e.message || 'Erro ao finalizar venda.');
    } finally {
      setFinalizando(false);
    }
  };

  // ── Tela de sucesso ──────────────────────────────────────────────────────
  if (sucesso) {
    return (
      <div className="min-h-full bg-zinc-950 flex items-center justify-center p-6">
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-sm w-full text-center animate-in zoom-in-95 duration-300">
          <div className="w-20 h-20 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-10 h-10 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-black text-white mb-1">Venda Registrada!</h2>
          <p className="text-zinc-400 text-sm mb-4">Pedido <span className="font-black text-white">{sucesso.codigo}</span></p>
          <p className="text-3xl font-black text-emerald-400 mb-8">{fmtR(sucesso.total)}</p>
          <button
            onClick={() => setSucesso(null)}
            className="w-full bg-purple-600 hover:bg-purple-500 text-white py-3.5 rounded-2xl font-bold transition-colors"
          >
            Nova Venda
          </button>
          <Link
            href="/painel/pedidos"
            className="mt-3 block text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            Ver todos os pedidos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-zinc-950 font-sans flex flex-col lg:flex-row h-screen overflow-hidden">

      {/* ── PAINEL ESQUERDO: Produtos ────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Header */}
        <div className="bg-zinc-900 border-b border-zinc-800 px-5 py-4 flex items-center gap-4 shrink-0">
          <Link href="/painel" className="w-9 h-9 bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors shrink-0">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-black text-white">Ponto de Venda</h1>
            <p className="text-xs text-zinc-500 font-medium">Registre vendas direto do balcão</p>
          </div>
        </div>

        {/* Search + categories */}
        <div className="bg-zinc-900 border-b border-zinc-800 px-5 pb-4 shrink-0">
          <div className="relative mt-4 mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Buscar produto..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {['Todos', ...categorias.map(c => c.nome)].map(cat => (
              <button
                key={cat}
                onClick={() => setCatAtiva(cat)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${catAtiva === cat ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {carregando ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {produtosFiltrados.map(p => {
                const preco = p.preco_promocional || p.preco_venda;
                const noCarrinho = carrinho.find(i => i.produto.id === p.id)?.quantidade || 0;
                return (
                  <button
                    key={p.id}
                    onClick={() => adicionarProduto(p)}
                    className={`bg-zinc-900 border rounded-2xl p-3 text-left flex flex-col gap-2 transition-all hover:border-purple-500/40 hover:bg-zinc-800/60 active:scale-95 relative ${noCarrinho > 0 ? 'border-purple-500/50 bg-purple-500/5' : 'border-zinc-800'}`}
                  >
                    {p.imagem_url ? (
                      <img src={p.imagem_url} alt={p.nome} className="w-full h-24 object-cover rounded-xl" />
                    ) : (
                      <div className="w-full h-24 bg-zinc-800 rounded-xl flex items-center justify-center text-3xl">
                        🛍️
                      </div>
                    )}
                    <p className="text-sm font-bold text-white leading-tight line-clamp-2">{p.nome}</p>
                    <p className="text-sm font-black text-purple-400">{fmtR(preco)}</p>
                    {noCarrinho > 0 && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center text-white text-xs font-black">
                        {noCarrinho}
                      </div>
                    )}
                  </button>
                );
              })}
              {produtosFiltrados.length === 0 && (
                <div className="col-span-full text-center py-16 text-zinc-600 font-medium">
                  Nenhum produto encontrado.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── PAINEL DIREITO: Carrinho ─────────────────────────────────────── */}
      <div className="w-full lg:w-96 bg-zinc-900 border-t lg:border-t-0 lg:border-l border-zinc-800 flex flex-col overflow-hidden shrink-0">

        {/* Cart header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <h2 className="font-black text-white flex items-center gap-2 text-base">
            <ShoppingBag className="w-5 h-5 text-purple-400" />
            Carrinho
            {carrinho.length > 0 && (
              <span className="bg-purple-600 text-white text-xs font-black px-2 py-0.5 rounded-full">
                {carrinho.reduce((s, i) => s + i.quantidade, 0)}
              </span>
            )}
          </h2>
          {carrinho.length > 0 && (
            <button onClick={limpar} className="text-zinc-600 hover:text-red-400 transition-colors text-xs font-bold">
              Limpar
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Itens */}
          {carrinho.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-zinc-600 text-sm font-medium">
              <ShoppingBag className="w-10 h-10 mb-3 opacity-30" />
              Adicione produtos ao lado
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {carrinho.map(item => (
                <div key={item.produto.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{item.produto.nome}</p>
                    <p className="text-xs text-zinc-500">{fmtR(item.preco)} × {item.quantidade} = <span className="text-zinc-300 font-bold">{fmtR(item.preco * item.quantidade)}</span></p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => alterarQtd(item.produto.id, -1)} className="w-7 h-7 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center justify-center text-zinc-400 transition-colors">
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-white font-bold text-sm">{item.quantidade}</span>
                    <button onClick={() => alterarQtd(item.produto.id, 1)} className="w-7 h-7 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center justify-center text-zinc-400 transition-colors">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removerItem(item.produto.id)} className="w-7 h-7 ml-1 bg-red-500/10 hover:bg-red-500/20 rounded-lg flex items-center justify-center text-red-400 transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {carrinho.length > 0 && (
            <div className="px-5 py-4 space-y-4 border-t border-zinc-800">

              {/* Cliente (opcional) */}
              <div className="space-y-2">
                <p className="text-xs font-black text-zinc-400 uppercase tracking-wider">Cliente (opcional)</p>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Nome do cliente"
                    value={nomeCliente}
                    onChange={e => setNomeCliente(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    type="tel"
                    placeholder="Telefone"
                    value={telefone}
                    onChange={e => setTelefone(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
              </div>

              {/* Desconto */}
              <div>
                <p className="text-xs font-black text-zinc-400 uppercase tracking-wider mb-2">Desconto</p>
                <div className="flex gap-2 mb-2">
                  <button
                    onClick={() => setDescontoTipo('valor')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${descontoTipo === 'valor' ? 'bg-zinc-700 border-zinc-600 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
                  >
                    <DollarSign className="w-3.5 h-3.5" /> Valor (R$)
                  </button>
                  <button
                    onClick={() => setDescontoTipo('percentual')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${descontoTipo === 'percentual' ? 'bg-zinc-700 border-zinc-600 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-500'}`}
                  >
                    <Percent className="w-3.5 h-3.5" /> Percentual (%)
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  value={descontoValor}
                  onChange={e => setDescontoValor(e.target.value)}
                  placeholder={descontoTipo === 'valor' ? '0,00' : '0%'}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                />
              </div>

              {/* Pagamento */}
              <div>
                <p className="text-xs font-black text-zinc-400 uppercase tracking-wider mb-2">Forma de Pagamento</p>
                <div className="grid grid-cols-2 gap-2">
                  {METODOS.map(m => (
                    <button
                      key={m.key}
                      onClick={() => setMetodo(m.key)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${metodo === m.key ? 'bg-purple-600 border-purple-500 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-white'}`}
                    >
                      <m.icon className="w-4 h-4" /> {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Total + Finalizar */}
        {carrinho.length > 0 && (
          <div className="px-5 py-4 border-t border-zinc-800 shrink-0 space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-sm text-zinc-400">
                <span>Subtotal</span><span>{fmtR(subtotal)}</span>
              </div>
              {desconto > 0 && (
                <div className="flex justify-between text-sm text-emerald-400">
                  <span>Desconto</span><span>− {fmtR(desconto)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-black text-white border-t border-zinc-800 pt-2 mt-2">
                <span>Total</span><span>{fmtR(total)}</span>
              </div>
            </div>
            <button
              onClick={handleFinalizar}
              disabled={finalizando}
              className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white py-4 rounded-2xl font-black text-base transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              {finalizando ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              {finalizando ? 'Registrando...' : `Finalizar Venda · ${fmtR(total)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
