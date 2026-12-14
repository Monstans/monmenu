'use client';

export const runtime = 'edge'

import { useState, useEffect, useMemo } from 'react';
import { Users, Search, Loader2, ArrowUpDown, Clock, MessageCircle, ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE = 20;
import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

export default function ClientesPage() {
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [lojaSlug, setLojaSlug] = useState<string>('');
  const [clientes, setClientes] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState('');
  const [ordemAsc, setOrdemAsc] = useState(true);
  const [pagina, setPagina] = useState(1); // true = mais antigos primeiro (padrão CRM)

  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id');
    if (!id) { window.location.href = '/login'; return; }
    setLojaId(id);
  }, []);

  useEffect(() => {
    if (!lojaId) return;
    async function carregar() {
      try {
        const hdrs = authHeaders()
        const [resClientes, resLoja] = await Promise.all([
          fetch(`${API}/api/v1/clientes/${lojaId}`, { 
            headers: hdrs, 
            credentials: 'include' // 🔥 Adicionado
          }),
          fetch(`${API}/api/v1/lojas/${lojaId}`, { 
            headers: hdrs, 
            credentials: 'include' // 🔥 Adicionado
          }),
        ]);
        if (resClientes.ok) setClientes(await resClientes.json());
        if (resLoja.ok) {
          const loja = await resLoja.json();
          setLojaSlug(loja.slug || '');
        }
      } catch (e) {
        console.error('Erro ao carregar clientes:', e);
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [lojaId]);

  const filtradosOrdenados = useMemo(() => {
    setPagina(1);
    const filtrados = clientes.filter(c =>
      c.nome?.toLowerCase().includes(busca.toLowerCase()) ||
      c.whatsapp?.includes(busca)
    );
    return [...filtrados].sort((a, b) => {
      const dataA = a.ultimo_pedido_em ? new Date(a.ultimo_pedido_em).getTime() : 0;
      const dataB = b.ultimo_pedido_em ? new Date(b.ultimo_pedido_em).getTime() : 0;
      return ordemAsc ? dataA - dataB : dataB - dataA;
    });
  }, [clientes, busca, ordemAsc]);

  const totalPaginas = Math.max(1, Math.ceil(filtradosOrdenados.length / PAGE_SIZE));
  const paginaAtual  = filtradosOrdenados.slice((pagina - 1) * PAGE_SIZE, pagina * PAGE_SIZE);

  const formatarUltimoPedido = (dataStr: string | null) => {
    if (!dataStr) return null;
    // Compara dias de calendário no fuso de Brasília, não janelas de 24h absolutas.
    // Ex: pedido às 21h UTC de ontem (18h BRT) não aparece como "Hoje" às 10h BRT.
    const toBR = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const hojeStr = toBR(new Date());
    const dataStr2 = toBR(new Date(dataStr));
    // Compara ao meio-dia para evitar problemas de DST
    const msHoje = Date.parse(hojeStr + 'T12:00:00Z');
    const msData = Date.parse(dataStr2 + 'T12:00:00Z');
    const diffDias = Math.round((msHoje - msData) / (1000 * 60 * 60 * 24));

    if (diffDias === 0) return 'Hoje';
    if (diffDias === 1) return 'Ontem';
    if (diffDias < 7) return `${diffDias} dias atrás`;
    if (diffDias < 30) return `${Math.floor(diffDias / 7)} sem. atrás`;
    if (diffDias < 365) return `${Math.floor(diffDias / 30)} mes${Math.floor(diffDias / 30) > 1 ? 'es' : ''} atrás`;
    return `${Math.floor(diffDias / 365)} ano${Math.floor(diffDias / 365) > 1 ? 's' : ''} atrás`;
  };

  const gerarMensagemReengajamento = (cliente: any) => {
    const ultimoPedido = formatarUltimoPedido(cliente.ultimo_pedido_em);
    const saudacao = ultimoPedido ? `Faz ${ultimoPedido.toLowerCase()} desde o seu último pedido` : 'Faz um tempo que você não nos visita';
    const link = lojaSlug ? `https://monmenu.com.br/${lojaSlug}` : '';
    const msg = `Olá, ${cliente.nome?.split(' ')[0] || 'tudo bem'}! 😊 ${saudacao}... Que tal dar uma olhada no nosso cardápio? Temos novidades esperando por você! ${link ? `\n\n👉 ${link}` : ''}`.trim();
    return encodeURIComponent(msg);
  };

  if (carregando) {
    return (
      <div className="min-h-full bg-zinc-950 flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold text-lg">Carregando clientes...</p>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-zinc-950 p-6 font-sans animate-in fade-in duration-500">
      <div className="max-w-4xl mx-auto">

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 bg-zinc-900 p-5 rounded-2xl border border-zinc-800">
          <div>
            <h1 className="text-2xl font-black text-white flex items-center">
              <Users className="w-7 h-7 mr-3 text-purple-500" />
              Meus Clientes
            </h1>
            <p className="text-zinc-400 text-sm mt-1">{clientes.length} cliente{clientes.length !== 1 ? 's' : ''} cadastrado{clientes.length !== 1 ? 's' : ''}</p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <button
              onClick={() => setOrdemAsc(p => !p)}
              title={ordemAsc ? 'Mais antigos primeiro (padrão CRM)' : 'Mais recentes primeiro'}
              className="flex items-center gap-2 px-3 py-2.5 bg-zinc-800 border border-zinc-700 hover:border-purple-500/50 text-zinc-300 text-sm font-bold rounded-xl transition-all shrink-0"
            >
              <ArrowUpDown className="w-4 h-4" />
              {ordemAsc ? 'Mais antigos' : 'Mais recentes'}
            </button>

            <div className="relative flex-1 md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Buscar por nome ou WhatsApp..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 text-white text-sm font-medium rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-purple-500/50 transition-all"
              />
            </div>
          </div>
        </div>

        {filtradosOrdenados.length === 0 ? (
          <div className="text-center py-20 bg-zinc-900 border border-zinc-800 rounded-2xl">
            <Users className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="font-bold text-zinc-400">Nenhum cliente encontrado.</p>
            <p className="text-sm text-zinc-600 mt-1">Os clientes aparecem aqui quando fazem pedidos na sua loja.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {paginaAtual.map(cliente => {
              const ultimoPedidoLabel = formatarUltimoPedido(cliente.ultimo_pedido_em);
              const numeroLimpo = cliente.whatsapp?.replace(/\D/g, '');
              const msgReengajamento = gerarMensagemReengajamento(cliente);
              const waLink = `https://wa.me/55${numeroLimpo}?text=${msgReengajamento}`;

              return (
                <div key={cliente.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-zinc-700 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-purple-500/10 border border-purple-500/20 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-purple-400 font-black text-sm">{cliente.nome?.charAt(0)?.toUpperCase() || '?'}</span>
                    </div>
                    <div>
                      <p className="font-bold text-white">{cliente.nome}</p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className="text-sm text-zinc-400">{cliente.whatsapp}</span>
                        {ultimoPedidoLabel && (
                          <span className="flex items-center gap-1 text-xs text-zinc-500">
                            <Clock className="w-3 h-3" />
                            Último pedido: {ultimoPedidoLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 md:gap-6">
                    <div className="text-right">
                      <p className="text-xs text-zinc-500 font-medium">Pedidos</p>
                      <p className="font-bold text-white">{cliente.quantidade_pedidos || 0}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-zinc-500 font-medium">Total gasto</p>
                      <p className="font-bold text-emerald-400">R$ {Number(cliente.total_gasto || 0).toFixed(2)}</p>
                    </div>
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Enviar mensagem de reengajamento"
                      className="flex items-center gap-2 px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Chamar
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-zinc-800">
            <p className="text-sm text-zinc-500">
              {filtradosOrdenados.length} clientes · página {pagina} de {totalPaginas}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPagina(p => Math.max(1, p - 1))}
                disabled={pagina === 1}
                className="flex items-center gap-1 px-3 py-2 bg-zinc-800 border border-zinc-700 hover:border-zinc-600 text-zinc-300 text-sm font-bold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>
              <button
                onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                disabled={pagina === totalPaginas}
                className="flex items-center gap-1 px-3 py-2 bg-zinc-800 border border-zinc-700 hover:border-zinc-600 text-zinc-300 text-sm font-bold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Próxima <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}