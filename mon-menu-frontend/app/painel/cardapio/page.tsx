'use client';

export const runtime = 'edge'

import React, { useState, useEffect } from 'react';
import { Plus, Search, Image as ImageIcon, Trash2, CheckCircle2, Tag, UploadCloud, AlertCircle, Calculator, Loader2, Layers, ChevronDown, ChevronUp, X as XIcon, Minus, BookOpen } from 'lucide-react';
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface Categoria {
  id: string;
  nome: string;
}

interface Produto {
  id: string;
  loja_id: string;
  categoria_id: string;
  nome: string;
  descricao: string | null;
  preco_venda: number;
  preco_custo: number;
  ativo: boolean;
  imagem_url: string | null;
  preco_promocional?: number | null;
  prazo_producao_dias?: number | null;
  quantidade_estoque?: number | null;
  cores_disponiveis?: string | null;
  tamanhos_disponiveis?: string | null;
  upsells?: string[];
}

export default function GestaoCardapio() {
  const [busca, setBusca] = useState('');
  const [itemExpandido, setItemExpandido] = useState<string | null>(null);
  
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  
  const [carregando, setCarregando] = useState(true);
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [fazendoUpload, setFazendoUpload] = useState<string | null>(null);

  // OPCIONAIS / INGREDIENTES
  const [gruposDaLoja, setGruposDaLoja] = useState<any[]>([]);
  const [gruposVinculados, setGruposVinculados] = useState<Record<string, string[]>>({});
  const [modalGruposAberto, setModalGruposAberto] = useState(false);
  const [abaModal, setAbaModal] = useState<'OPCAO' | 'INGREDIENTE'>('OPCAO');
  const [grupoExpandido, setGrupoExpandido] = useState<string | null>(null);
  const [nomeNovoGrupo, setNomeNovoGrupo] = useState('');
  const [tipoNovoGrupo, setTipoNovoGrupo] = useState<'OPCAO' | 'INGREDIENTE'>('OPCAO');
  const [minEscolhas, setMinEscolhas] = useState(0);
  const [maxEscolhas, setMaxEscolhas] = useState(1);
  const [nomeNovoItem, setNomeNovoItem] = useState('');
  const [precoNovoItem, setPrecoNovoItem] = useState('');
  const [itemsBatch, setItemsBatch] = useState('');

  // CRIAÇÃO DE CATEGORIA
  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState('');
  const [salvandoCategoria, setSalvandoCategoria] = useState(false);

  // FICHA TÉCNICA / ERP
  const [fichasTecnicas, setFichasTecnicas] = useState<Record<string, any[]>>({});
  const [insumosDisponiveis, setInsumosDisponiveis] = useState<any[]>([]);
  const [fichaFormInsumoId, setFichaFormInsumoId] = useState('');
  const [fichaFormQtd, setFichaFormQtd] = useState('1');
  const [salvandoFicha, setSalvandoFicha] = useState(false);

  // TOASTS
  const [toasts, setToasts] = useState<{ id: number; msg: string; ok: boolean }[]>([]);
  const toast = (msg: string, ok = true) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  };
  async function extrairErro(res: Response): Promise<string> {
    try {
      const body = await res.json();
      return body?.detail || body?.message || `Erro ${res.status}`;
    } catch { return `Erro ${res.status}`; }
  }

  // ESTADO DINÂMICO DA LOJA
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [lojaInfo, setLojaInfo] = useState<any>(null);

  // 1. DESCOBRE QUEM É A LOJA LOGADA
  useEffect(() => {
    const idLogado = localStorage.getItem('monmenu_loja_id');
    if (!idLogado) { window.location.href = '/login'; return; }
    setLojaId(idLogado);
  }, []);

  // 2. CARREGA TUDO (Produtos e Categorias da Loja Certa)
  useEffect(() => {
    async function carregarDados() {
      if (!lojaId) return;

      try {
        const [resProd, resCat, resLoja] = await Promise.all([
          fetch(`${API}/api/v1/produtos/${lojaId}`, { headers: authHeaders(), credentials: 'include' }),
          fetch(`${API}/api/v1/categorias/${lojaId}`, { headers: authHeaders(), credentials: 'include' }),
          fetch(`${API}/api/v1/lojas/${lojaId}`, { headers: authHeaders(), credentials: 'include' }),
        ]);
        if (resLoja.ok) setLojaInfo(await resLoja.json());
        
        if (resProd.ok) setProdutos(await resProd.json());
        if (resCat.ok) setCategorias(await resCat.json());

        const resGrupos = await fetch(`${API}/api/v1/opcionais/grupos/${lojaId}`, { headers: authHeaders(), credentials: 'include' });
        if (resGrupos.ok) setGruposDaLoja(await resGrupos.json());
      } catch (error) {
        console.error("Erro ao puxar dados do banco:", error);
      } finally {
        setCarregando(false);
      }
    }
    carregarDados();
  }, [lojaId]);

  // Carrega insumos disponíveis para o seletor de ficha técnica
  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/erp/insumos`, { headers: authHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : [])
      .then(setInsumosDisponiveis)
      .catch(console.error);
  }, [lojaId]);

  const toggleExpansao = async (id: string) => {
    const novoExpandido = itemExpandido === id ? null : id;
    setItemExpandido(novoExpandido);

    if (novoExpandido && !id.startsWith('novo-') && !gruposVinculados[id]) {
      try {
        const res = await fetch(`${API}/api/v1/opcionais/produto/${id}/grupos-vinculados`, { headers: authHeaders(), credentials: 'include' });
        if (res.ok) {
          const vinculos = await res.json();
          setGruposVinculados(prev => ({ ...prev, [id]: vinculos }));
        }
      } catch (e) {
        console.error("Erro ao buscar vínculos:", e);
      }
    }
    // Carrega ficha técnica do produto
    if (novoExpandido && !id.startsWith('novo-') && fichasTecnicas[id] === undefined) {
      try {
        const res = await fetch(`${API}/api/v1/erp/fichas/${id}`, { headers: authHeaders(), credentials: 'include' });
        if (res.ok) {
          const linhas = await res.json();
          setFichasTecnicas(prev => ({ ...prev, [id]: linhas }));
        }
      } catch (e) {
        console.error("Erro ao buscar ficha técnica:", e);
      }
    }
  };

  const atualizarProdutoLocal = (id: string, campo: keyof Produto, valor: any) => {
    setProdutos(produtos.map(p => p.id === id ? { ...p, [campo]: valor } : p));
  };

  // 3. ATIVAR/DESATIVAR
  const toggleAtivo = async (produto: Produto, e: React.MouseEvent) => {
    e.stopPropagation();
    if (produto.id.startsWith('novo-')) return;

    const novoStatus = !produto.ativo;
    atualizarProdutoLocal(produto.id, 'ativo', novoStatus);

    try {
      await fetch(`${API}/api/v1/produtos/${produto.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ ativo: novoStatus })
      });
    } catch (error) {
      console.error("Erro ao mudar status:", error);
      atualizarProdutoLocal(produto.id, 'ativo', produto.ativo);
    }
  };

  const adicionarNovoProduto = () => {
    if (!lojaId) {
      alert("Aguarde a loja ser identificada.");
      return;
    }

    const idProvisorio = 'novo-' + Date.now();
    const novoProduto: Produto = {
      id: idProvisorio,
      loja_id: lojaId,
      categoria_id: categorias.length > 0 ? categorias[0].id : '',
      nome: '',
      descricao: '',
      preco_venda: 0,
      preco_custo: 0,
      ativo: false,
      imagem_url: null,
      prazo_producao_dias: null,
      quantidade_estoque: null,
      cores_disponiveis: null,
      tamanhos_disponiveis: null,
      upsells: []
    };
    setProdutos([novoProduto, ...produtos]);
    setItemExpandido(idProvisorio);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 4. UPLOAD DE FOTO PARA O SUPABASE
  const handleUploadFoto = async (produtoId: string, arquivo: File) => {
    setFazendoUpload(produtoId);
    try {
      const formData = new FormData();
      formData.append('file', arquivo); 

      const res = await fetch(`${API}/api/v1/upload/`, {
        method: 'POST',
        headers: { ...authHeaders() }, // Não adicionamos Content-Type para FormData
        credentials: 'include',
        body: formData,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.detail || `HTTP ${res.status}`);
      }

      const dados = await res.json();
      if (dados.url) {
        atualizarProdutoLocal(produtoId, 'imagem_url', dados.url);
      } else {
        alert("Upload concluído mas URL não veio. Verifique se o bucket 'imagens' existe e é público no Supabase.");
      }

    } catch (error: any) {
      console.error("Erro no upload:", error);
      alert(`Erro no upload da imagem:\n${error.message || error}`);
    } finally {
      setFazendoUpload(null);
    }
  };

  // 5. SALVAR DE VERDADE
  const salvarProduto = async (produto: Produto) => {
    if (!produto.nome || !produto.categoria_id) {
       alert("O produto precisa de um nome e de uma categoria!");
       return;
    }

    setSalvandoId(produto.id);
    
    const isLP = lojaInfo?.store_layout_type === 'landing_page';
    const isVD = lojaInfo?.store_layout_type === 'vitrine_digital';
    const dadosParaAPI = {
      loja_id: produto.loja_id,
      categoria_id: produto.categoria_id,
      nome: produto.nome,
      descricao: produto.descricao,
      preco_custo: produto.preco_custo,
      preco_venda: produto.preco_venda,
      preco_promocional: produto.preco_promocional || null,
      imagem_url: produto.imagem_url,
      ...(isLP ? { prazo_producao_dias: produto.prazo_producao_dias ?? null } : {}),
      ...(isVD ? {
        quantidade_estoque: produto.quantidade_estoque ?? null,
        cores_disponiveis: produto.cores_disponiveis?.trim() || null,
        tamanhos_disponiveis: produto.tamanhos_disponiveis?.trim() || null,
      } : {}),
    };

    const isNovo = produto.id.startsWith('novo-');
    const url = isNovo 
      ? `${API}/api/v1/produtos/` 
      : `${API}/api/v1/produtos/${produto.id}`;
    
    try {
      const res = await fetch(url, {
        method: isNovo ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify(dadosParaAPI)
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody?.detail || errBody?.message || `HTTP ${res.status}`;
        throw new Error(msg);
      }

      const retorno = await res.json();

      if (isNovo && retorno.produto) {
        setProdutos(produtos.map(p => p.id === produto.id ? { ...retorno.produto, ativo: true } : p));
      }

      setItemExpandido(null);
      toast("Sucesso! Cardápio atualizado.");

    } catch (error: any) {
      console.error("Falha na gravação:", error);
      alert(`Erro ao salvar o produto:\n${error.message || error}`);
    } finally {
      setSalvandoId(null);
    }
  };

  // 6. DELETAR DE VERDADE
  const deletarProduto = async (id: string, nome: string) => {
    if (!window.confirm(`Tem certeza absoluta que deseja excluir "${nome || 'esse produto'}"? Isso não tem volta.`)) return;

    if (id.startsWith('novo-')) {
      setProdutos(produtos.filter(p => p.id !== id));
      return;
    }

    try {
      const res = await fetch(`${API}/api/v1/produtos/${id}`, { 
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Erro ao deletar");
      
      setProdutos(produtos.filter(p => p.id !== id));
      setItemExpandido(null);
      toast("Produto excluído com sucesso.");
    } catch (error) {
      console.error("Erro ao deletar:", error);
      alert("Não foi possível excluir o produto.");
    }
  };

  // ─── HANDLERS DE OPCIONAIS ─────────────────────────────────────────────
  const toggleVinculoGrupo = async (produtoId: string, grupoId: string, jaVinculado: boolean) => {
    try {
      if (jaVinculado) {
        await fetch(`${API}/api/v1/opcionais/desvincular/${produtoId}/${grupoId}`, { method: 'DELETE', headers: authHeaders(), credentials: 'include' });
        setGruposVinculados(prev => ({ ...prev, [produtoId]: (prev[produtoId] || []).filter(id => id !== grupoId) }));
      } else {
        await fetch(`${API}/api/v1/opcionais/vincular/${produtoId}/${grupoId}`, { method: 'POST', headers: authHeaders(), credentials: 'include' });
        setGruposVinculados(prev => ({ ...prev, [produtoId]: [...(prev[produtoId] || []), grupoId] }));
      }
    } catch (e) { console.error("Erro ao alterar vínculo:", e); }
  };

  const criarGrupo = async () => {
    if (!nomeNovoGrupo.trim() || !lojaId) return;
    try {
      const res = await fetch(`${API}/api/v1/opcionais/grupos`, {
        method: 'POST', 
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ loja_id: lojaId, nome: nomeNovoGrupo, min_escolhas: minEscolhas, max_escolhas: maxEscolhas, tipo: tipoNovoGrupo })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Erro ao criar grupo');
      }
      const dados = await res.json();
      const grupoId = dados.grupo.id;

      // Cria todos os itens do batch de uma vez
      const linhas = itemsBatch.split(/[\n,]/).map(l => l.trim()).filter(Boolean);
      const itensAdicionados: any[] = [];
      for (const linha of linhas) {
        const partes = linha.split(/\s*[-–:]\s*/);
        const nome = partes[0].trim();
        const preco = tipoNovoGrupo === 'INGREDIENTE' ? 0 : (parseFloat(partes[1]?.replace(',', '.') || '0') || 0);
        if (!nome) continue;
        const resItem = await fetch(`${API}/api/v1/opcionais/grupos/${grupoId}/itens`, {
          method: 'POST', 
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          credentials: 'include',
          body: JSON.stringify({ nome, preco_adicional: preco })
        });
        if (resItem.ok) {
          const di = await resItem.json();
          itensAdicionados.push(di.item);
        }
      }

      setGruposDaLoja(prev => [...prev, { ...dados.grupo, itens_opcionais: itensAdicionados }]);
      setNomeNovoGrupo(''); setMinEscolhas(0); setMaxEscolhas(1); setItemsBatch('');
      toast("Grupo criado com sucesso!");
    } catch (e: any) { alert(e.message || 'Erro ao criar grupo'); }
  };

  const adicionarItemAoGrupo = async (grupoId: string, tipo: string) => {
    if (!nomeNovoItem.trim()) return;
    const preco = tipo === 'INGREDIENTE' ? 0 : parseFloat(precoNovoItem) || 0;
    try {
      const res = await fetch(`${API}/api/v1/opcionais/grupos/${grupoId}/itens`, {
        method: 'POST', 
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ nome: nomeNovoItem, preco_adicional: preco })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Erro ao adicionar item');
      }
      const dados = await res.json();
      setGruposDaLoja(prev => prev.map(g => g.id === grupoId ? { ...g, itens_opcionais: [...(g.itens_opcionais || []), dados.item] } : g));
      setNomeNovoItem(''); setPrecoNovoItem('');
    } catch (e: any) { alert(e.message || 'Erro ao adicionar item'); }
  };

  const deletarItemOpcional = async (grupoId: string, itemId: string) => {
    try {
      await fetch(`${API}/api/v1/opcionais/itens/${itemId}`, { method: 'DELETE', headers: authHeaders(), credentials: 'include' });
      setGruposDaLoja(prev => prev.map(g => g.id === grupoId ? { ...g, itens_opcionais: g.itens_opcionais.filter((i: any) => i.id !== itemId) } : g));
    } catch (e) { alert('Erro ao excluir item'); }
  };

  const deletarGrupo = async (grupoId: string) => {
    if (!confirm('Excluir este grupo e todos os seus itens? Isso removerá os vínculos com produtos.')) return;
    try {
      await fetch(`${API}/api/v1/opcionais/grupos/${grupoId}`, { method: 'DELETE', headers: authHeaders(), credentials: 'include' });
      setGruposDaLoja(prev => prev.filter(g => g.id !== grupoId));
    } catch (e) { alert('Erro ao excluir grupo'); }
  };

  const criarCategoria = async () => {
    if (!novaCategoriaNome.trim() || !lojaId) return;
    setSalvandoCategoria(true);
    try {
      const res = await fetch(`${API}/api/v1/categorias/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ loja_id: lojaId, nome: novaCategoriaNome.trim() })
      });
      if (!res.ok) throw new Error('Erro ao criar categoria');
      const dados = await res.json();
      setCategorias(prev => [...prev, dados.categoria]);
      setNovaCategoriaNome('');
      setCriandoCategoria(false);
      toast("Categoria criada com sucesso!");
    } catch {
      alert('Erro ao criar categoria. Tente novamente.');
    } finally {
      setSalvandoCategoria(false);
    }
  };

  if (carregando) {
    return (
      <div className="min-h-full bg-zinc-950 flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold text-lg">Buscando cardápio no cofre...</p>
      </div>
    );
  }

  const atualizarQtdFicha = async (produtoId: string, fichaId: string, novaQtd: number) => {
    if (novaQtd <= 0) return;
    try {
      const res = await fetch(`${API}/api/v1/erp/fichas/${fichaId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ quantidade_necessaria: novaQtd }),
      });
      if (!res.ok) { toast(await extrairErro(res), false); return; }
      setFichasTecnicas(prev => ({
        ...prev,
        [produtoId]: (prev[produtoId] || []).map(l =>
          l.id === fichaId ? { ...l, quantidade_necessaria: novaQtd } : l
        ),
      }));
    } catch {
      toast('Falha ao atualizar quantidade.', false);
    }
  };

  const adicionarLinhaFicha = async (produtoId: string) => {
    if (!fichaFormInsumoId || !fichaFormQtd || !lojaId) return;
    setSalvandoFicha(true);
    try {
      const res = await fetch(`${API}/api/v1/erp/fichas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({
          produto_id: produtoId,
          insumo_id: fichaFormInsumoId,
          quantidade_necessaria: parseFloat(fichaFormQtd.replace(',', '.')) || 1,
        }),
      });
      if (!res.ok) { toast(await extrairErro(res), false); return; }
      const dados = await res.json();
      // POST returns raw row without joined insumos — attach from local state
      const insumoObj = insumosDisponiveis.find(i => i.id === fichaFormInsumoId);
      const fichaComInsumo = { ...dados.ficha, insumos: insumoObj || null };
      setFichasTecnicas(prev => {
        const atual = prev[produtoId] || [];
        const semDuplicata = atual.filter(l => l.insumo_id !== fichaFormInsumoId);
        return { ...prev, [produtoId]: [...semDuplicata, fichaComInsumo] };
      });
      setFichaFormInsumoId('');
      setFichaFormQtd('1');
      toast('Insumo vinculado à ficha técnica!');
    } catch (e) {
      toast('Falha de conexão ao vincular insumo.', false);
    } finally {
      setSalvandoFicha(false);
    }
  };

  const removerLinhaFicha = async (produtoId: string, fichaId: string) => {
    try {
      const res = await fetch(`${API}/api/v1/erp/fichas/${fichaId}`, {
        method: 'DELETE', 
        headers: authHeaders(),
        credentials: 'include'
      });
      if (!res.ok) { toast(await extrairErro(res), false); return; }
      setFichasTecnicas(prev => ({
        ...prev,
        [produtoId]: (prev[produtoId] || []).filter(l => l.id !== fichaId),
      }));
      toast('Insumo removido da ficha técnica.');
    } catch (e) {
      toast('Falha de conexão ao remover insumo.', false);
    }
  };

  const produtosFiltrados = produtos.filter(p => p.nome.toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="min-h-full bg-zinc-950 p-6 flex flex-col font-sans animate-in fade-in duration-500">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            {lojaInfo?.store_layout_type === 'landing_page' ? 'Catálogo de Produtos' : 'Gestão de Cardápio'}
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            {lojaInfo?.store_layout_type === 'landing_page'
              ? 'Gerencie os produtos do seu catálogo e prazos de produção.'
              : 'Gerencie seus produtos, custos e margens de lucro.'}
          </p>
        </div>

        <div className="flex w-full md:w-auto gap-3">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input 
              type="text" 
              placeholder="Buscar produto..." 
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
            />
          </div>
          <button 
            onClick={adicionarNovoProduto}
            className="flex items-center bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-colors whitespace-nowrap"
          >
            <Plus className="w-5 h-5 md:mr-2" />
            <span className="hidden md:inline">Novo Produto</span>
          </button>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex-1">
        
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900 text-xs font-bold text-zinc-400 uppercase tracking-wider">
          <div className="w-14 text-center">Foto</div>
          <div className="flex-1 px-4">Produto & Detalhes</div>
          <div className="w-28 text-right px-4">Preço</div>
          <div className="w-32 text-center">Status</div>
        </div>

        <div className="divide-y divide-zinc-800/50">
          {produtosFiltrados.map((produto) => {
            
            const lucroBruto = (produto.preco_venda || 0) - (produto.preco_custo || 0);
            const margemLucro = produto.preco_venda > 0 ? (lucroBruto / produto.preco_venda) * 100 : 0;
            const corMargem = margemLucro >= 40 ? 'text-emerald-400' : margemLucro >= 20 ? 'text-amber-400' : 'text-red-400';

            return (
            <div key={produto.id} className="group flex flex-col transition-colors hover:bg-zinc-800/30">
              
              <div 
                className="flex items-center justify-between p-4 cursor-pointer"
                onClick={() => toggleExpansao(produto.id)}
              >
                <div className="w-14 h-14 bg-zinc-800 rounded-xl overflow-hidden border border-zinc-700 flex items-center justify-center shrink-0 shadow-inner">
                  {produto.imagem_url ? (
                    <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-zinc-600" />
                  )}
                </div>

                <div className="flex-1 px-4 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className={`text-base font-bold truncate ${produto.ativo ? 'text-white' : 'text-zinc-500'}`}>
                      {produto.nome || "Novo Produto Sem Nome"}
                    </h3>
                    {produto.preco_promocional && (
                      <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-black px-2 py-0.5 rounded border border-emerald-500/20 uppercase">
                        Promo
                      </span>
                    )}
                    {lojaInfo?.store_layout_type === 'landing_page' && produto.prazo_producao_dias != null && produto.prazo_producao_dias > 0 && (
                      <span className="bg-amber-500/10 text-amber-400 text-[10px] font-black px-2 py-0.5 rounded border border-amber-500/20 uppercase">
                        {produto.prazo_producao_dias}d
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-zinc-500 truncate w-full">
                    {produto.descricao || "Sem descrição"}
                  </p>
                </div>

                <div className="w-28 text-right px-4">
                  {produto.preco_promocional ? (
                    <div className="flex flex-col items-end leading-tight">
                      <span className="text-xs text-zinc-500 line-through">R$ {produto.preco_venda.toFixed(2)}</span>
                      <span className="text-sm font-black text-emerald-400">R$ {produto.preco_promocional.toFixed(2)}</span>
                    </div>
                  ) : (
                    <span className="text-sm font-bold text-white">R$ {produto.preco_venda.toFixed(2)}</span>
                  )}
                </div>

                <div className="w-32 flex flex-col items-center justify-center border-l border-zinc-800/50 pl-2">
                  <span className={`text-[10px] font-black mb-1.5 uppercase tracking-wider ${produto.ativo ? 'text-emerald-400' : 'text-red-400'}`}>
                    {produto.ativo ? 'Em Estoque' : 'Esgotado'}
                  </span>
                  <button 
                    onClick={(e) => toggleAtivo(produto, e)}
                    disabled={produto.id.startsWith('novo-')}
                    className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors focus:outline-none shadow-inner ${produto.ativo ? 'bg-emerald-500' : 'bg-zinc-700'} ${produto.id.startsWith('novo-') ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${produto.ativo ? 'translate-x-7' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              {itemExpandido === produto.id && (
                <div className="bg-zinc-950/80 border-t border-zinc-800 p-6 animate-in slide-in-from-top-2 duration-300 shadow-inner">
                  <div className={`grid grid-cols-1 ${lojaInfo?.store_layout_type === 'landing_page' ? 'lg:grid-cols-2' : 'lg:grid-cols-3'} gap-8`}>
                    
                    <div className="space-y-4">
                      <h4 className="text-sm font-black text-white flex items-center border-b border-zinc-800/80 pb-2 uppercase tracking-wide">
                        <Tag className="w-4 h-4 mr-2 text-purple-500" /> Informações
                      </h4>
                      <div>
                        <label className="text-xs font-bold text-zinc-400 uppercase">Nome do Produto</label>
                        <input 
                          type="text" 
                          value={produto.nome ?? ''} 
                          onChange={(e) => atualizarProdutoLocal(produto.id, 'nome', e.target.value)}
                          className="mt-1.5 w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 focus:outline-none transition-all" 
                        />
                      </div>

                      {/* CAIXA DE CATEGORIAS */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-zinc-400 uppercase">Categoria</label>
                          {!criandoCategoria && (
                            <button
                              type="button"
                              onClick={() => setCriandoCategoria(true)}
                              className="text-xs font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors"
                            >
                              <Plus className="w-3 h-3" /> Nova
                            </button>
                          )}
                        </div>
                        <select
                          value={produto.categoria_id ?? ''}
                          onChange={(e) => atualizarProdutoLocal(produto.id, 'categoria_id', e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-purple-500/50 focus:outline-none transition-all"
                        >
                          <option value="" disabled>Selecione uma categoria...</option>
                          {categorias.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.nome}</option>
                          ))}
                        </select>
                        {criandoCategoria && (
                          <div className="flex gap-2 mt-2 animate-in slide-in-from-top-1 duration-200">
                            <input
                              autoFocus
                              type="text"
                              value={novaCategoriaNome}
                              onChange={(e) => setNovaCategoriaNome(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') criarCategoria(); if (e.key === 'Escape') { setCriandoCategoria(false); setNovaCategoriaNome(''); } }}
                              placeholder="Nome da categoria..."
                              className="flex-1 bg-zinc-800 border border-purple-500/50 rounded-lg px-3 py-2 text-white text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                            />
                            <button
                              type="button"
                              onClick={criarCategoria}
                              disabled={salvandoCategoria || !novaCategoriaNome.trim()}
                              className="px-3 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
                            >
                              {salvandoCategoria ? '...' : 'Criar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => { setCriandoCategoria(false); setNovaCategoriaNome(''); }}
                              className="px-2 py-2 text-zinc-500 hover:text-zinc-300 transition-colors"
                            >
                              <XIcon className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-xs font-bold text-zinc-400 uppercase">Descrição</label>
                        <textarea 
                          value={produto.descricao ?? ''} 
                          onChange={(e) => atualizarProdutoLocal(produto.id, 'descricao', e.target.value)}
                          rows={2} 
                          className="mt-1.5 w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 focus:outline-none resize-none transition-all" 
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-bold text-zinc-400 uppercase">Preço de Custo</label>
                          <input 
                            type="number" 
                            value={produto.preco_custo ?? ''} 
                            onChange={(e) => atualizarProdutoLocal(produto.id, 'preco_custo', Number(e.target.value))}
                            className="mt-1.5 w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2 text-zinc-300 font-bold text-sm focus:ring-2 focus:ring-purple-500/50 focus:outline-none" 
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-white uppercase">Preço de Venda</label>
                          <input 
                            type="number" 
                            value={produto.preco_venda ?? ''} 
                            onChange={(e) => atualizarProdutoLocal(produto.id, 'preco_venda', Number(e.target.value))}
                            className="mt-1.5 w-full bg-zinc-800 border border-purple-500/30 rounded-xl px-4 py-2 text-white font-black text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none" 
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-zinc-800 border border-zinc-700 rounded-lg p-3">
                        <div className="flex items-center text-xs font-medium text-zinc-400">
                          <Calculator className="w-4 h-4 mr-2" />
                          Lucro Estimado
                        </div>
                        <div className="text-right">
                          <span className={`text-sm font-black ${corMargem}`}>
                            R$ {lucroBruto.toFixed(2)} ({margemLucro.toFixed(1)}%)
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-zinc-800">
                        <label className="text-xs font-black text-emerald-400 uppercase">Preço Promocional (Opcional)</label>
                        <input
                          type="number"
                          value={produto.preco_promocional ?? ''}
                          onChange={(e) => atualizarProdutoLocal(produto.id, 'preco_promocional', Number(e.target.value))}
                          placeholder="Ex: 29.90"
                          className="mt-1.5 w-full bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5 text-emerald-400 font-bold text-sm focus:ring-2 focus:ring-emerald-500/50 focus:outline-none placeholder-emerald-900/50"
                        />
                        <p className="text-[10px] text-zinc-500 mt-1.5">
                          Preencher isso fará o produto aparecer na aba Promoções riscando o valor original.
                        </p>
                      </div>

                      {lojaInfo?.store_layout_type === 'landing_page' && (
                        <div className="pt-2 border-t border-zinc-800">
                          <label className="text-xs font-black text-amber-400 uppercase">Prazo de Produção</label>
                          <div className="mt-1.5 flex items-center gap-3">
                            <input
                              type="number"
                              min={0}
                              value={produto.prazo_producao_dias ?? ''}
                              onChange={e => atualizarProdutoLocal(produto.id, 'prazo_producao_dias', e.target.value === '' ? null : Number(e.target.value))}
                              placeholder="0"
                              className="w-24 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 text-amber-400 font-bold text-sm focus:ring-2 focus:ring-amber-500/50 focus:outline-none"
                            />
                            <span className="text-xs text-zinc-400 font-medium">dias úteis</span>
                          </div>
                          <p className="text-[10px] text-zinc-500 mt-1.5">
                            Deixe vazio ou 0 para pronta entrega. O checkout bloqueia datas menores que o prazo.
                          </p>
                        </div>
                      )}

                      {lojaInfo?.store_layout_type === 'vitrine_digital' && (
                        <div className="pt-2 border-t border-zinc-800 space-y-4">
                          {/* Estoque */}
                          <div>
                            <label className="text-xs font-black text-blue-400 uppercase">Estoque disponível</label>
                            <div className="mt-1.5 flex items-center gap-3">
                              <input
                                type="number"
                                min={0}
                                value={produto.quantidade_estoque ?? ''}
                                onChange={e => atualizarProdutoLocal(produto.id, 'quantidade_estoque', e.target.value === '' ? null : Number(e.target.value))}
                                placeholder="∞"
                                className="w-24 bg-blue-500/10 border border-blue-500/30 rounded-xl px-4 py-2.5 text-blue-300 font-bold text-sm focus:ring-2 focus:ring-blue-500/50 focus:outline-none"
                              />
                              <span className="text-xs text-zinc-400 font-medium">unidades (vazio = ilimitado)</span>
                            </div>
                          </div>
                          {/* Cores */}
                          <div>
                            <label className="text-xs font-black text-pink-400 uppercase">Cores disponíveis</label>
                            <input
                              type="text"
                              value={produto.cores_disponiveis ?? ''}
                              onChange={e => atualizarProdutoLocal(produto.id, 'cores_disponiveis', e.target.value || null)}
                              placeholder="Preto, Branco, Azul Marinho"
                              className="mt-1.5 w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-pink-500/50 focus:outline-none"
                            />
                            <p className="text-[10px] text-zinc-500 mt-1">Separe por vírgula. Deixe vazio para não exibir seletor de cor.</p>
                          </div>
                          {/* Tamanhos */}
                          <div>
                            <label className="text-xs font-black text-violet-400 uppercase">Tamanhos disponíveis</label>
                            <input
                              type="text"
                              value={produto.tamanhos_disponiveis ?? ''}
                              onChange={e => atualizarProdutoLocal(produto.id, 'tamanhos_disponiveis', e.target.value || null)}
                              placeholder="PP, P, M, G, GG  ou  36, 38, 40, 42"
                              className="mt-1.5 w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-violet-500/50 focus:outline-none"
                            />
                            <p className="text-[10px] text-zinc-500 mt-1">Separe por vírgula. Deixe vazio para não exibir seletor de tamanho.</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {lojaInfo?.store_layout_type !== 'landing_page' && <div className="space-y-5">
                      {/* ── INGREDIENTES ── */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
                          <h4 className="text-sm font-black text-white flex items-center uppercase tracking-wide">
                            <span className="w-4 h-4 mr-2 text-base leading-none">🥗</span> Ingredientes
                          </h4>
                          {(gruposVinculados[produto.id] || []).filter(id => gruposDaLoja.find(g => g.id === id && g.tipo === 'INGREDIENTE')).length > 0 && (
                            <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                              {(gruposVinculados[produto.id] || []).filter(id => gruposDaLoja.find(g => g.id === id && g.tipo === 'INGREDIENTE')).length} ativo(s)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          Marque os grupos que este produto oferece — o cliente poderá remover itens sem custo.
                        </p>
                        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1">
                          {gruposDaLoja.filter(g => g.tipo === 'INGREDIENTE').map(grupo => {
                            const vinculado = (gruposVinculados[produto.id] || []).includes(grupo.id);
                            return (
                              <label key={grupo.id} className={`flex items-center gap-3 p-2 hover:bg-zinc-800/80 rounded-lg cursor-pointer transition-colors ${vinculado ? 'bg-emerald-500/5' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={vinculado}
                                  onChange={() => toggleVinculoGrupo(produto.id, grupo.id, vinculado)}
                                  className="w-4 h-4 rounded border-zinc-600 text-emerald-500 focus:ring-emerald-500/50 bg-zinc-950"
                                />
                                <div className="flex-1 min-w-0">
                                  <span className={`text-sm font-bold ${vinculado ? 'text-emerald-400' : 'text-white'}`}>{grupo.nome}</span>
                                  <span className="text-[10px] text-zinc-500 ml-2">
                                    {grupo.itens_opcionais?.length || 0} ingredientes
                                  </span>
                                </div>
                                {vinculado && <span className="text-[10px] text-emerald-500 font-black shrink-0">✓ Ativo</span>}
                              </label>
                            );
                          })}
                          {gruposDaLoja.filter(g => g.tipo === 'INGREDIENTE').length === 0 && (
                            <div className="text-center py-3">
                              <p className="text-xs text-zinc-500">Nenhum grupo criado ainda.</p>
                              <button onClick={() => setModalGruposAberto(true)} className="text-xs text-purple-400 font-bold mt-1 hover:text-purple-300">
                                + Criar grupo de ingredientes
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* ── OPCIONAIS ── */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
                          <h4 className="text-sm font-black text-white flex items-center uppercase tracking-wide">
                            <Layers className="w-4 h-4 mr-2 text-purple-500" /> Opcionais
                          </h4>
                          {(gruposVinculados[produto.id] || []).filter(id => gruposDaLoja.find(g => g.id === id && (!g.tipo || g.tipo === 'OPCAO'))).length > 0 && (
                            <span className="text-[10px] font-black text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full">
                              {(gruposVinculados[produto.id] || []).filter(id => gruposDaLoja.find(g => g.id === id && (!g.tipo || g.tipo === 'OPCAO'))).length} ativo(s)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          Marque os grupos que este produto oferece — adicionais e escolhas com custo extra.
                        </p>
                        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1">
                          {gruposDaLoja.filter(g => !g.tipo || g.tipo === 'OPCAO').map(grupo => {
                            const vinculado = (gruposVinculados[produto.id] || []).includes(grupo.id);
                            return (
                              <label key={grupo.id} className={`flex items-center gap-3 p-2 hover:bg-zinc-800/80 rounded-lg cursor-pointer transition-colors ${vinculado ? 'bg-purple-500/5' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={vinculado}
                                  onChange={() => toggleVinculoGrupo(produto.id, grupo.id, vinculado)}
                                  className="w-4 h-4 rounded border-zinc-600 text-purple-600 focus:ring-purple-500/50 bg-zinc-950"
                                />
                                <div className="flex-1 min-w-0">
                                  <span className={`text-sm font-bold ${vinculado ? 'text-purple-400' : 'text-white'}`}>{grupo.nome}</span>
                                  <span className="text-[10px] text-zinc-500 ml-2">
                                    {grupo.min_escolhas > 0 ? `obrigatório` : `opcional`} • {grupo.itens_opcionais?.length || 0} itens
                                  </span>
                                </div>
                                {vinculado && <span className="text-[10px] text-purple-400 font-black shrink-0">✓ Ativo</span>}
                              </label>
                            );
                          })}
                          {gruposDaLoja.filter(g => !g.tipo || g.tipo === 'OPCAO').length === 0 && (
                            <div className="text-center py-3">
                              <p className="text-xs text-zinc-500">Nenhum grupo criado ainda.</p>
                              <button onClick={() => setModalGruposAberto(true)} className="text-xs text-purple-400 font-bold mt-1 hover:text-purple-300">
                                + Criar grupo de opcionais
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setModalGruposAberto(true)}
                        className="w-full flex items-center justify-center bg-purple-600/10 hover:bg-purple-600/20 text-purple-400 text-sm font-bold py-2.5 rounded-xl transition-colors border border-purple-500/20"
                      >
                        <Layers className="w-4 h-4 mr-2" /> Criar / Editar Grupos
                      </button>
                    </div>}

                    <div className="space-y-4 flex flex-col justify-between">
                      <div>
                         <h4 className="text-sm font-black text-white flex items-center border-b border-zinc-800/80 pb-2 uppercase tracking-wide">
                          <ImageIcon className="w-4 h-4 mr-2 text-blue-400" /> Imagem do Produto
                        </h4>
                        <div className="mt-3 w-full h-32 bg-zinc-900 rounded-xl border-2 border-dashed border-zinc-700 flex flex-col items-center justify-center overflow-hidden group hover:border-purple-500/50 transition-colors relative">
                          {produto.imagem_url ? (
                            <>
                              <img src={produto.imagem_url} alt="Preview" className="w-full h-full object-cover opacity-60 group-hover:opacity-30 transition-opacity" />
                              {fazendoUpload === produto.id ? (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                                   <Loader2 className="w-8 h-8 text-white animate-spin" />
                                </div>
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <UploadCloud className="w-8 h-8 text-white" />
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center text-zinc-500">
                              {fazendoUpload === produto.id ? (
                                <Loader2 className="w-8 h-8 mb-2 text-purple-500 animate-spin" />
                              ) : (
                                <UploadCloud className="w-8 h-8 mb-2 opacity-50" />
                              )}
                              <span className="text-xs font-bold">{fazendoUpload === produto.id ? 'Enviando...' : 'Nenhuma foto'}</span>
                            </div>
                          )}
                        </div>
                        
                        <label className={`mt-3 w-full flex items-center justify-center text-white text-sm font-bold py-2.5 rounded-xl transition-colors border shadow-sm ${fazendoUpload === produto.id ? 'bg-zinc-800 border-zinc-700 opacity-50 cursor-not-allowed' : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 cursor-pointer'}`}>
                          <UploadCloud className="w-4 h-4 mr-2" />
                          {fazendoUpload === produto.id ? 'Fazendo Upload...' : 'Enviar Nova Foto'}
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            disabled={fazendoUpload === produto.id}
                            onChange={(e) => {
                              if (e.target.files && e.target.files[0]) {
                                handleUploadFoto(produto.id, e.target.files[0]);
                              }
                            }}
                          />
                        </label>
                      </div>
                      
                      <button 
                        onClick={() => deletarProduto(produto.id, produto.nome)}
                        className="w-full flex items-center justify-center bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-sm font-bold py-2.5 rounded-xl transition-colors border border-red-500/20 group"
                      >
                        <Trash2 className="w-4 h-4 mr-2 group-hover:scale-110 transition-transform" /> Excluir Permanentemente
                      </button>
                    </div>

                  </div>
                  
                  {/* ── FICHA TÉCNICA ─────────────────────────────────────────────── */}
                  {!produto.id.startsWith('novo-') && lojaInfo?.store_layout_type !== 'landing_page' && (
                    <div className="mt-6 pt-5 border-t border-zinc-800/50">
                      <h4 className="text-sm font-black text-white flex items-center gap-2 mb-4 uppercase tracking-wide">
                        <BookOpen className="w-4 h-4 text-amber-400" /> Ficha Técnica / Receita
                        <span className="text-[10px] font-normal text-zinc-500 normal-case tracking-normal ml-1">
                          — insumos consumidos por unidade vendida (baixa automática no estoque)
                        </span>
                      </h4>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Lista de linhas da ficha */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
                          {(fichasTecnicas[produto.id] || []).length === 0 ? (
                            <div className="text-center py-6 text-zinc-500 text-xs">
                              Nenhum insumo vinculado. Vincule abaixo para baixa automática.
                            </div>
                          ) : (
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b border-zinc-800 bg-zinc-900/80">
                                  <th className="text-left py-2 px-3 text-[10px] font-black text-zinc-500 uppercase">Insumo</th>
                                  <th className="text-left py-2 px-3 text-[10px] font-black text-zinc-500 uppercase">Qtd</th>
                                  <th className="py-2 px-3"></th>
                                </tr>
                              </thead>
                              <tbody>
                                {(fichasTecnicas[produto.id] || []).map((linha: any) => (
                                  <tr key={linha.id} className="border-b border-zinc-800/30">
                                    <td className="py-2 px-3 font-medium text-white text-xs">
                                      {linha.insumos?.nome || linha.insumo_id}
                                    </td>
                                    <td className="py-2 px-3">
                                      <div className="flex items-center gap-1">
                                        <button
                                          onClick={() => atualizarQtdFicha(produto.id, linha.id, Math.max(0.001, parseFloat((Number(linha.quantidade_necessaria) - 0.1).toFixed(3))))}
                                          className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center text-xs font-bold leading-none transition-colors"
                                        >−</button>
                                        <input
                                          key={`${linha.id}-${linha.quantidade_necessaria}`}
                                          type="number"
                                          step="0.001"
                                          min="0.001"
                                          defaultValue={Number(linha.quantidade_necessaria)}
                                          onBlur={e => {
                                            const v = parseFloat(e.target.value);
                                            if (!isNaN(v) && v > 0 && v !== Number(linha.quantidade_necessaria)) {
                                              atualizarQtdFicha(produto.id, linha.id, v);
                                            }
                                          }}
                                          className="w-14 bg-zinc-800 border border-zinc-700 text-white text-xs text-center rounded px-1 py-0.5 font-mono focus:outline-none focus:border-purple-500/50"
                                        />
                                        <span className="text-zinc-500 text-[10px]">{linha.insumos?.unidade_medida || ''}</span>
                                        <button
                                          onClick={() => atualizarQtdFicha(produto.id, linha.id, parseFloat((Number(linha.quantidade_necessaria) + 0.1).toFixed(3)))}
                                          className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center text-xs font-bold leading-none transition-colors"
                                        >+</button>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3">
                                      <button
                                        onClick={() => removerLinhaFicha(produto.id, linha.id)}
                                        className="p-1 hover:bg-red-500/10 text-zinc-600 hover:text-red-400 rounded transition-colors"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                        {/* Form adicionar insumo */}
                        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
                          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Adicionar Insumo</p>
                          {insumosDisponiveis.length === 0 ? (
                            <p className="text-xs text-zinc-500 text-center py-2">
                              Nenhum insumo cadastrado. Cadastre em{' '}
                              <a href="/painel/estoque" className="text-purple-400 hover:underline">Estoque</a>.
                            </p>
                          ) : (
                            <>
                              <select
                                value={fichaFormInsumoId}
                                onChange={e => setFichaFormInsumoId(e.target.value)}
                                className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-amber-500/50 cursor-pointer"
                              >
                                <option value="">Selecione o insumo...</option>
                                {insumosDisponiveis.map((ins: any) => (
                                  <option key={ins.id} value={ins.id}>
                                    {ins.nome} ({ins.unidade_medida})
                                  </option>
                                ))}
                              </select>
                              <div className="flex gap-2">
                                <div className="flex-1">
                                  <label className="block text-[10px] text-zinc-500 mb-1">Qtd por unidade</label>
                                  <input
                                    type="number" step="0.001" min="0.001"
                                    value={fichaFormQtd}
                                    onChange={e => setFichaFormQtd(e.target.value)}
                                    className="w-full bg-zinc-800 border border-zinc-700 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-amber-500/50"
                                  />
                                </div>
                                <button
                                  onClick={() => adicionarLinhaFicha(produto.id)}
                                  disabled={salvandoFicha || !fichaFormInsumoId}
                                  className="self-end px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 rounded-xl text-xs font-bold disabled:opacity-40 transition-colors flex items-center gap-1"
                                >
                                  {salvandoFicha ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                  Vincular
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-8 pt-5 border-t border-zinc-800/80 flex items-center justify-between">
                    <p className="text-xs text-zinc-500 flex items-center hidden md:flex">
                      <AlertCircle className="w-4 h-4 mr-1 text-purple-500" />
                      Não esqueça de salvar para que os clientes vejam a alteração no cardápio.
                    </p>
                    <button 
                      onClick={() => salvarProduto(produto)}
                      disabled={salvandoId === produto.id}
                      className="flex items-center bg-purple-600 hover:bg-purple-500 text-white px-8 py-3 rounded-xl text-sm font-black transition-colors disabled:opacity-50"
                    >
                      {salvandoId === produto.id ? (
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                      )}
                      {salvandoId === produto.id ? 'SALVANDO...' : 'SALVAR PRODUTO'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )})}
          {produtosFiltrados.length === 0 && (
             <div className="p-12 flex flex-col items-center justify-center text-zinc-500">
               <Search className="w-12 h-12 mb-4 opacity-20" />
               <p className="font-bold text-lg">Nenhum produto encontrado.</p>
             </div>
          )}
        </div>

      </div>

      {/* TOASTS */}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className={`px-4 py-3 rounded-xl text-sm font-semibold shadow-xl border pointer-events-auto animate-in slide-in-from-bottom-4 duration-300 ${t.ok ? 'bg-emerald-900/90 border-emerald-700 text-emerald-200' : 'bg-red-900/90 border-red-700 text-red-200'}`}>
            {t.msg}
          </div>
        ))}
      </div>

      {/* ── MODAL GERENCIAR GRUPOS OPCIONAIS ──────────────────────────────── */}
      {modalGruposAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 w-full max-w-2xl rounded-2xl border border-zinc-800 shadow-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 shrink-0">
              <div>
                <h3 className="text-lg font-black text-white">Grupos de Opcionais</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Crie grupos (ex: Adicionais, Tamanho) e seus itens.</p>
              </div>
              <button onClick={() => setModalGruposAberto(false)} className="p-2 hover:bg-zinc-800 rounded-lg transition-colors">
                <XIcon className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">

              {/* Criar novo grupo */}
              <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-4 space-y-3">
                <p className="text-xs font-black text-purple-400 uppercase tracking-wider">Novo Grupo</p>

                {/* Tipo */}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setTipoNovoGrupo('OPCAO'); setMinEscolhas(0); setMaxEscolhas(1); setItemsBatch(''); }}
                    className={`py-2.5 rounded-lg text-xs font-bold border-2 transition-all ${tipoNovoGrupo === 'OPCAO' ? 'border-purple-500 bg-purple-500/10 text-purple-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400'}`}>
                    ➕ Opcional<p className="text-[10px] font-medium opacity-70 mt-0.5">Adiciona custo extra</p>
                  </button>
                  <button type="button" onClick={() => { setTipoNovoGrupo('INGREDIENTE'); setMinEscolhas(0); setMaxEscolhas(10); setItemsBatch(''); }}
                    className={`py-2.5 rounded-lg text-xs font-bold border-2 transition-all ${tipoNovoGrupo === 'INGREDIENTE' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400'}`}>
                    🥗 Ingrediente<p className="text-[10px] font-medium opacity-70 mt-0.5">Cliente pode remover</p>
                  </button>
                </div>

                <input
                  type="text" placeholder={tipoNovoGrupo === 'INGREDIENTE' ? 'Ex: Ingredientes do Hambúrguer' : 'Ex: Adicionais, Molhos'}
                  value={nomeNovoGrupo} onChange={e => setNomeNovoGrupo(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-purple-500/50 focus:outline-none"
                />

                {tipoNovoGrupo === 'OPCAO' && (
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase">Mín. Escolhas</label>
                      <input type="number" min={0} value={minEscolhas} onChange={e => setMinEscolhas(Number(e.target.value))}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none mt-1" />
                    </div>
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase">Máx. Escolhas</label>
                      <input type="number" min={1} value={maxEscolhas} onChange={e => setMaxEscolhas(Number(e.target.value))}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none mt-1" />
                    </div>
                  </div>
                )}

                {/* Itens em lote */}
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">
                    {tipoNovoGrupo === 'INGREDIENTE'
                      ? 'Ingredientes — um por linha (ou separados por vírgula)'
                      : 'Itens — um por linha, formato: Nome - Preço (ex: Bacon - 3.50)'}
                  </label>
                  <textarea
                    rows={4}
                    placeholder={tipoNovoGrupo === 'INGREDIENTE'
                      ? 'Alface\nTomate\nCebola\nPickles'
                      : 'Bacon - 3.50\nQueijo extra - 2.00\nOvo frito - 2.50'}
                    value={itemsBatch}
                    onChange={e => setItemsBatch(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-purple-500/50 focus:outline-none mt-1 resize-none font-mono"
                  />
                  {itemsBatch.trim() && (
                    <p className="text-[10px] text-zinc-500 mt-1">
                      {itemsBatch.split(/[\n,]/).filter(l => l.trim()).length} item(ns) serão criados junto com o grupo
                    </p>
                  )}
                </div>

                <button onClick={criarGrupo} disabled={!nomeNovoGrupo.trim()}
                  className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white py-2 rounded-lg text-sm font-bold transition-all">
                  <Plus className="w-4 h-4 inline mr-1" /> Criar Grupo{itemsBatch.trim() ? ' com Itens' : ''}
                </button>
              </div>

              {/* Tabs para filtrar grupos no modal */}
              <div className="flex gap-2">
                <button onClick={() => setAbaModal('OPCAO')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${abaModal === 'OPCAO' ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30' : 'bg-zinc-800 text-zinc-500'}`}>
                  Opcionais ({gruposDaLoja.filter(g => !g.tipo || g.tipo === 'OPCAO').length})
                </button>
                <button onClick={() => setAbaModal('INGREDIENTE')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${abaModal === 'INGREDIENTE' ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-800 text-zinc-500'}`}>
                  Ingredientes ({gruposDaLoja.filter(g => g.tipo === 'INGREDIENTE').length})
                </button>
              </div>

              {/* Lista de grupos filtrada pela aba */}
              {gruposDaLoja.filter(g => abaModal === 'INGREDIENTE' ? g.tipo === 'INGREDIENTE' : (!g.tipo || g.tipo === 'OPCAO')).length === 0 ? (
                <div className="text-center py-10">
                  <Layers className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500 font-bold">Nenhum grupo aqui ainda.</p>
                </div>
              ) : gruposDaLoja.filter(g => abaModal === 'INGREDIENTE' ? g.tipo === 'INGREDIENTE' : (!g.tipo || g.tipo === 'OPCAO')).map(grupo => (
                <div key={grupo.id} className="group bg-zinc-950/40 border border-zinc-800 rounded-xl overflow-hidden">

                  {/* Header do grupo */}
                  <div
                    className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-zinc-800/50 transition-colors"
                    onClick={() => setGrupoExpandido(grupoExpandido === grupo.id ? null : grupo.id)}
                  >
                    <div className="flex items-center gap-3">
                      {grupoExpandido === grupo.id ? <ChevronUp className="w-4 h-4 text-zinc-500" /> : <ChevronDown className="w-4 h-4 text-zinc-500" />}
                      <span className="font-bold text-white text-sm">{grupo.nome}</span>
                      <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full font-bold">
                        {grupo.tipo === 'INGREDIENTE'
                          ? `${grupo.itens_opcionais?.length || 0} ingredientes`
                          : `${grupo.min_escolhas}-${grupo.max_escolhas} • ${grupo.itens_opcionais?.length || 0} itens`}
                      </span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); deletarGrupo(grupo.id); }}
                      className="p-1.5 hover:bg-red-500/20 rounded-lg transition-colors text-red-400 opacity-0 group-hover:opacity-100"
                      title="Excluir grupo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Itens do grupo */}
                  {grupoExpandido === grupo.id && (
                    <div className="border-t border-zinc-800 px-4 py-3 space-y-2 animate-in slide-in-from-top-2 duration-200">
                      {(grupo.itens_opcionais || []).map((item: any) => (
                        <div key={item.id} className="flex items-center justify-between py-2 px-3 bg-zinc-800 rounded-lg">
                          <div>
                            <span className="text-sm text-white font-medium">{item.nome}</span>
                            {item.preco_adicional > 0 && (
                              <span className="text-xs text-emerald-400 font-bold ml-2">+ R$ {Number(item.preco_adicional).toFixed(2)}</span>
                            )}
                          </div>
                          <button onClick={() => deletarItemOpcional(grupo.id, item.id)}
                            className="p-1 hover:bg-red-500/20 rounded text-red-400 transition-colors">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {/* Adicionar item */}
                      <div className="flex gap-2 pt-2 border-t border-zinc-800/50">
                        <input type="text" placeholder={grupo.tipo === 'INGREDIENTE' ? 'Ex: Cebola' : 'Nome do item'} value={nomeNovoItem} onChange={e => setNomeNovoItem(e.target.value)}
                          className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:ring-1 focus:ring-purple-500/50" />
                        {grupo.tipo !== 'INGREDIENTE' && (
                          <input type="number" step="0.01" placeholder="Preço" value={precoNovoItem} onChange={e => setPrecoNovoItem(e.target.value)}
                            className="w-24 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:ring-1 focus:ring-purple-500/50" />
                        )}
                        <button onClick={() => adicionarItemAoGrupo(grupo.id, grupo.tipo || 'OPCAO')} disabled={!nomeNovoItem.trim()}
                          className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}