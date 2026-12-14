'use client';

export const runtime = 'edge'

import React, { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Settings, Truck, MapPin, Plus, Trash2, Loader2, Save, Store, CreditCard, Eye, EyeOff, CheckCircle2, X, Lock, User, Bike, Unplug } from 'lucide-react';

import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface Bairro { nome: string; taxa: number }

export default function Configuracoes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black flex items-center justify-center"><Loader2 className="w-6 h-6 text-purple-400 animate-spin" /></div>}>
      <ConfiguracoesInner />
    </Suspense>
  );
}

function ConfiguracoesInner() {
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [loja, setLoja] = useState<any>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Config geral
  const [lojaAberta, setLojaAberta] = useState(true);
  const [horario, setHorario] = useState('');
  const [endereco, setEndereco] = useState('');

  // Cidades de atendimento (IBGE)
  const [estados, setEstados] = useState<{ id: number; sigla: string; nome: string }[]>([]);
  const [estadoSelecionado, setEstadoSelecionado] = useState('');
  const [cidadesEstado, setCidadesEstado] = useState<string[]>([]);
  const [carregandoCidades, setCarregandoCidades] = useState(false);
  const [cidadesSelecionadas, setCidadesSelecionadas] = useState<string[]>([]);

  // Pagamentos (OAuth MP)
  const [mpConectado, setMpConectado] = useState(false);
  const [desconectandoMp, setDesconectandoMp] = useState(false);
  const [mpMsg, setMpMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const searchParams = useSearchParams();

  // WhatsApp do lojista (link manual)
  const [whatsappDono, setWhatsappDono] = useState('');

  // WhatsApp Business API
  const [wabaPhoneId, setWabaPhoneId] = useState('');
  const [wabaToken, setWabaToken] = useState('');
  const [wabaTokenVisivel, setWabaTokenVisivel] = useState(false);

  // PIN Cozinha
  const [pinCozinha, setPinCozinha] = useState('');
  const [salvandoPin, setSalvandoPin] = useState(false);
  const [msgPin, setMsgPin] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Entregadores
  const [entregadores, setEntregadores] = useState<any[]>([]);
  const [novoEntNome, setNovoEntNome] = useState('');
  const [novoEntTelefone, setNovoEntTelefone] = useState('');
  const [novoEntTaxa, setNovoEntTaxa] = useState('');
  const [novoEntDiaria, setNovoEntDiaria] = useState('');
  const [salvandoEnt, setSalvandoEnt] = useState(false);
  const [msgEnt, setMsgEnt] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Aceite automático
  const [aceiteAutomatico, setAceiteAutomatico] = useState(false);

  // Agendamento (apenas para lojas landing_page)
  const [minAntecedenciaHoras, setMinAntecedenciaHoras] = useState('0');
  const [maxPedidosPorSlot, setMaxPedidosPorSlot] = useState('5');
  const [salvandoAgendamento, setSalvandoAgendamento] = useState(false);
  const [msgAgendamento, setMsgAgendamento] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Horários de funcionamento (dia a dia)
  const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
  const [horariosDia, setHorariosDia] = useState(
    DIAS.map((_, i) => ({ dia_semana: i, hora_abertura: '08:00', hora_fechamento: '22:00', fechado: true }))
  );
  const [salvandoHorarios, setSalvandoHorarios] = useState(false);
  const [msgHorarios, setMsgHorarios] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // Aparência
  const [corPrimaria, setCorPrimaria] = useState('#ea580c')

  // Entrega
  const [tipoTaxa, setTipoTaxa] = useState<'FIXA' | 'BAIRROS'>('FIXA');
  const [taxaFixa, setTaxaFixa] = useState('0');
  const [bairros, setBairros] = useState<Bairro[]>([]);
  const [novoBairro, setNovoBairro] = useState('');
  const [novaTaxa, setNovaTaxa] = useState('');

  useEffect(() => {
    const id = localStorage.getItem('monmenu_loja_id');
    if (!id) { window.location.href = '/login'; return; }
    setLojaId(id);
  }, []);

  useEffect(() => {
    fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome')
      .then(r => r.json())
      .then(data => setEstados(data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!estadoSelecionado) { setCidadesEstado([]); return; }
    setCarregandoCidades(true);
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${estadoSelecionado}/municipios?orderBy=nome`)
      .then(r => r.json())
      .then(data => setCidadesEstado(data.map((c: any) => c.nome)))
      .catch(console.error)
      .finally(() => setCarregandoCidades(false));
  }, [estadoSelecionado]);

  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/lojas/${lojaId}`, { 
      headers: authHeaders(),
      credentials: 'include' // 🔥 Adicionado
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        setLoja(data);
        setLojaAberta(data.loja_aberta ?? true);
        setHorario(data.horario_funcionamento || '');
        setEndereco(data.endereco_completo || '');
        if (data.cidade_atendimento) {
          try {
            const parsed = JSON.parse(data.cidade_atendimento);
            setCidadesSelecionadas(Array.isArray(parsed) ? parsed : [data.cidade_atendimento]);
          } catch {
            setCidadesSelecionadas(data.cidade_atendimento ? [data.cidade_atendimento] : []);
          }
        }
        setCorPrimaria(data.cor_primaria || '#ea580c')
        setTipoTaxa(data.tipo_taxa_entrega || 'FIXA');
        setTaxaFixa(String(data.taxa_entrega_fixa ?? 0));
        setBairros(data.bairros_entrega || []);
        setMpConectado(!!data.mp_access_token);
        setWhatsappDono(data.whatsapp_dono || '');
        setWabaPhoneId(data.waba_phone_id || '');
        setWabaToken(data.waba_access_token || '');
        setPinCozinha(data.pin_cozinha || '');
        setAceiteAutomatico(data.aceite_automatico ?? false);
        setMinAntecedenciaHoras(String(data.scheduling_min_advance_hours ?? 0));
        setMaxPedidosPorSlot(String(data.max_orders_per_slot ?? 5));

        // Carregar horários de funcionamento
        fetch(`${API}/api/v1/horarios/`, { headers: authHeaders(), credentials: 'include' })
          .then(r => r.ok ? r.json() : [])
          .then((hrs: any[]) => {
            if (hrs.length > 0) {
              setHorariosDia(prev => prev.map(d => {
                const h = hrs.find((x: any) => x.dia_semana === d.dia_semana);
                return h ? { ...d, hora_abertura: h.hora_abertura?.slice(0, 5) || '08:00', hora_fechamento: h.hora_fechamento?.slice(0, 5) || '22:00', fechado: h.fechado } : d;
              }));
            }
          })
          .catch(console.error);
      })
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, [lojaId]);

  // Feedback do OAuth do Mercado Pago (redirect de /api/mp-callback)
  useEffect(() => {
    const mp = searchParams.get('mp');
    if (mp === 'sucesso') {
      setMpConectado(true);
      setMpMsg({ tipo: 'ok', texto: 'Mercado Pago conectado com sucesso! Seus clientes ja podem pagar online.' });
      window.history.replaceState({}, '', '/painel/configuracoes');
    } else if (mp === 'erro') {
      const motivos: Record<string, string> = {
        sem_code: 'Codigo de autorizacao nao recebido.',
        nao_autenticado: 'Voce precisa estar logado. Faca login e tente novamente.',
        backend: 'Erro ao processar a autorizacao no servidor.',
        rede: 'Falha de conexao. Verifique sua internet.',
        desconhecido: 'Erro inesperado.',
      };
      const motivo = searchParams.get('motivo') || 'desconhecido';
      setMpMsg({ tipo: 'erro', texto: motivos[motivo] || motivos.desconhecido });
      window.history.replaceState({}, '', '/painel/configuracoes');
    }
  }, [searchParams]);

  const mpOAuthUrl = `https://auth.mercadopago.com.br/authorization?client_id=${process.env.NEXT_PUBLIC_MP_CLIENT_ID}&response_type=code&platform_id=mp&redirect_uri=${encodeURIComponent(process.env.NEXT_PUBLIC_MP_REDIRECT_URI || 'https://monmenu.com.br/api/mp-callback')}`;

  const desconectarMp = async () => {
    if (!confirm('Tem certeza que deseja desconectar o Mercado Pago? Seus clientes nao poderao mais pagar online.')) return;
    setDesconectandoMp(true);
    setMpMsg(null);
    try {
      const res = await fetch(`${API}/api/v1/pagamento/mp-connect`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Falha ao desconectar.');
      setMpConectado(false);
      setMpMsg({ tipo: 'ok', texto: 'Mercado Pago desconectado com sucesso.' });
    } catch (e: any) {
      setMpMsg({ tipo: 'erro', texto: e.message });
    } finally {
      setDesconectandoMp(false);
    }
  };

  const carregarEntregadores = () => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/erp/entregadores`, { 
      headers: authHeaders(),
      credentials: 'include' // 🔥 Adicionado
    })
      .then(r => r.ok ? r.json() : [])
      .then(d => setEntregadores(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  useEffect(() => { carregarEntregadores(); }, [lojaId]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvarPin = async () => {
    if (!lojaId) return;
    const pin = pinCozinha.trim();
    if (pin && !/^\d{4,6}$/.test(pin)) {
      setMsgPin({ tipo: 'erro', texto: 'PIN deve ter 4 a 6 dígitos numéricos.' });
      return;
    }
    setSalvandoPin(true);
    setMsgPin(null);
    try {
      const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify({ pin_cozinha: pin || null }),
      });
      if (!res.ok) throw new Error('Falha ao salvar PIN.');
      setMsgPin({ tipo: 'ok', texto: pin ? 'PIN salvo!' : 'PIN removido.' });
    } catch (e: any) {
      setMsgPin({ tipo: 'erro', texto: e.message });
    } finally {
      setSalvandoPin(false);
    }
  };

  const salvarAgendamento = async () => {
    if (!lojaId) return;
    const horas = parseInt(minAntecedenciaHoras) || 0;
    const maxSlot = parseInt(maxPedidosPorSlot) || 5;
    if (horas < 0) return setMsgAgendamento({ tipo: 'erro', texto: 'Antecedência não pode ser negativa.' });
    if (maxSlot < 1) return setMsgAgendamento({ tipo: 'erro', texto: 'Máximo de pedidos deve ser pelo menos 1.' });
    setSalvandoAgendamento(true);
    setMsgAgendamento(null);
    try {
      const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({
          scheduling_min_advance_hours: horas,
          max_orders_per_slot: maxSlot,
        }),
      });
      if (!res.ok) throw new Error('Falha ao salvar configurações de agendamento.');
      setMsgAgendamento({ tipo: 'ok', texto: 'Configurações de agendamento salvas!' });
    } catch (e: any) {
      setMsgAgendamento({ tipo: 'erro', texto: e.message });
    } finally {
      setSalvandoAgendamento(false);
    }
  };

  const adicionarEntregador = async () => {
    if (!lojaId || !novoEntNome.trim()) return;
    setSalvandoEnt(true);
    setMsgEnt(null);
    try {
      const res = await fetch(`${API}/api/v1/erp/entregadores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify({
          nome: novoEntNome.trim(),
          telefone: novoEntTelefone.trim() || null,
          taxa_por_entrega: parseFloat(novoEntTaxa.replace(',', '.')) || 0,
          valor_diaria: parseFloat(novoEntDiaria.replace(',', '.')) || 0,
        }),
      });
      if (!res.ok) throw new Error('Falha ao criar entregador.');
      setNovoEntNome('');
      setNovoEntTelefone('');
      setNovoEntTaxa('');
      setNovoEntDiaria('');
      setMsgEnt({ tipo: 'ok', texto: 'Entregador adicionado!' });
      carregarEntregadores();
    } catch (e: any) {
      setMsgEnt({ tipo: 'erro', texto: e.message });
    } finally {
      setSalvandoEnt(false);
    }
  };

  const removerEntregador = async (id: string) => {
    if (!confirm('Remover este entregador?')) return;
    try {
      await fetch(`${API}/api/v1/erp/entregadores/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include' // 🔥 Adicionado
      });
      carregarEntregadores();
    } catch {}
  };

  const adicionarBairro = () => {
    const nome = novoBairro.trim();
    const taxa = parseFloat(novaTaxa.replace(',', '.')) || 0;
    if (!nome) return;
    if (bairros.find(b => b.nome.toLowerCase() === nome.toLowerCase())) {
      setMsg({ tipo: 'erro', texto: 'Bairro já cadastrado.' });
      return;
    }
    setBairros(prev => [...prev, { nome, taxa }]);
    setNovoBairro('');
    setNovaTaxa('');
  };

  const removerBairro = (nome: string) => {
    setBairros(prev => prev.filter(b => b.nome !== nome));
  };

  const salvar = async () => {
    if (!lojaId || salvando) return;
    setSalvando(true);
    setMsg(null);
    try {
      const payload: any = {
        loja_aberta: lojaAberta,
        horario_funcionamento: horario,
        endereco_completo: endereco,
        cidade_atendimento: cidadesSelecionadas.length > 0 ? JSON.stringify(cidadesSelecionadas) : null,
        cor_primaria: corPrimaria,
        tipo_taxa_entrega: tipoTaxa,
        taxa_entrega_fixa: parseFloat(taxaFixa.replace(',', '.')) || 0,
        bairros_entrega: bairros,
        whatsapp_dono: whatsappDono.trim() || null,
        waba_phone_id: wabaPhoneId.trim() || null,
        waba_access_token: wabaToken.trim() || null,
        aceite_automatico: aceiteAutomatico,
      };
      if (loja?.banner_url) payload.banner_url = loja.banner_url;
      if (loja?.logo_url) payload.logo_url = loja.logo_url;

      const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include', // 🔥 Adicionado
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Falha ao salvar.');
      const data = await res.json();
      setLoja(data.loja);
      setMsg({ tipo: 'ok', texto: 'Configurações salvas com sucesso!' });
    } catch (e: any) {
      setMsg({ tipo: 'erro', texto: e.message });
    } finally {
      setSalvando(false);
    }
  };

  const salvarHorarios = async () => {
    if (!lojaId || salvandoHorarios) return;
    setSalvandoHorarios(true);
    setMsgHorarios(null);
    try {
      const res = await fetch(`${API}/api/v1/horarios/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        credentials: 'include',
        body: JSON.stringify({ horarios: horariosDia }),
      });
      if (!res.ok) throw new Error('Falha ao salvar horários.');
      setMsgHorarios({ tipo: 'ok', texto: 'Horários salvos!' });
    } catch (e: any) {
      setMsgHorarios({ tipo: 'erro', texto: e.message });
    } finally {
      setSalvandoHorarios(false);
    }
  };

  const toggleDia = (idx: number) => {
    setHorariosDia(prev => prev.map((d, i) => i === idx ? { ...d, fechado: !d.fechado } : d));
  };

  const updateHoraDia = (idx: number, campo: 'hora_abertura' | 'hora_fechamento', valor: string) => {
    setHorariosDia(prev => prev.map((d, i) => i === idx ? { ...d, [campo]: valor } : d));
  };

  if (carregando) {
    return (
      <div className="min-h-full bg-zinc-950 flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="font-bold">Carregando configurações...</p>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-zinc-950 p-6 font-sans animate-in fade-in duration-500">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* HEADER */}
        <div className="flex items-center justify-between bg-zinc-900 p-5 rounded-2xl border border-zinc-800">
          <div>
            <h1 className="text-2xl font-black text-white flex items-center gap-3">
              <Settings className="w-7 h-7 text-purple-500" /> Configurações da Loja
            </h1>
            <p className="text-zinc-400 text-sm mt-1">Gerencie horários, entregas e taxa por bairro.</p>
          </div>
          <button
            onClick={salvar}
            disabled={salvando}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors ${salvando ? 'bg-zinc-700 cursor-wait text-zinc-400' : 'bg-purple-600 hover:bg-purple-500 text-white'}`}
          >
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {salvando ? 'Salvando...' : 'Salvar tudo'}
          </button>
        </div>

        {msg && (
          <div className={`px-5 py-3.5 rounded-xl font-bold text-sm ${msg.tipo === 'ok' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
            {msg.tipo === 'ok' ? '✅ ' : '❌ '}{msg.texto}
          </div>
        )}

        {/* INFORMAÇÕES GERAIS */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-purple-400" /> Informações da Loja
          </h2>

          <div className="flex items-center justify-between py-4 border-t border-zinc-800">
            <div>
              <p className="font-bold text-white">Status da Loja</p>
              <p className="text-sm text-zinc-500">{lojaAberta ? 'Recebendo pedidos agora' : 'Loja fechada para pedidos'}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={lojaAberta} onChange={e => setLojaAberta(e.target.checked)} />
              <div className="w-12 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          <div className="flex items-center justify-between py-4 border-t border-zinc-800">
            <div>
              <p className="font-bold text-white">Aceite Automático</p>
              <p className="text-sm text-zinc-500">{aceiteAutomatico ? 'Pedidos aceitos automaticamente' : 'Você confirma cada pedido manualmente'}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={aceiteAutomatico} onChange={e => setAceiteAutomatico(e.target.checked)} />
              <div className="w-12 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-500"></div>
            </label>
          </div>

          {/* HORÁRIO DE FUNCIONAMENTO — EDITOR DIA A DIA */}
          <div className="border-t border-zinc-800 pt-5">
            <label className="block text-sm font-black text-white mb-3">Horário de Funcionamento</label>
            <p className="text-xs text-zinc-500 mb-4">Clique nos dias em que a loja funciona. Dias sem marcação ficam fechados.</p>

            <div className="space-y-2">
              {horariosDia.map((dia, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                    !dia.fechado
                      ? 'border-purple-500/50 bg-purple-500/5'
                      : 'border-zinc-800 bg-zinc-900/50 opacity-60'
                  }`}
                  onClick={() => toggleDia(idx)}
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-black shrink-0 transition-colors ${
                    !dia.fechado ? 'bg-purple-500 text-white' : 'bg-zinc-800 text-zinc-500'
                  }`}>
                    {DIAS[idx].slice(0, 3)}
                  </div>

                  <span className={`text-sm font-bold flex-1 ${!dia.fechado ? 'text-white' : 'text-zinc-500'}`}>
                    {DIAS[idx]}
                  </span>

                  {!dia.fechado ? (
                    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                      <input
                        type="time"
                        value={dia.hora_abertura}
                        onChange={e => updateHoraDia(idx, 'hora_abertura', e.target.value)}
                        className="bg-zinc-800 border border-zinc-700 text-white text-xs font-bold rounded-lg px-2 py-1.5 outline-none focus:border-purple-500/50 w-[90px]"
                      />
                      <span className="text-zinc-500 text-xs">às</span>
                      <input
                        type="time"
                        value={dia.hora_fechamento}
                        onChange={e => updateHoraDia(idx, 'hora_fechamento', e.target.value)}
                        className="bg-zinc-800 border border-zinc-700 text-white text-xs font-bold rounded-lg px-2 py-1.5 outline-none focus:border-purple-500/50 w-[90px]"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-zinc-600 font-bold">Fechado</span>
                  )}
                </div>
              ))}
            </div>

            {msgHorarios && (
              <p className={`text-xs font-bold mt-3 ${msgHorarios.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                {msgHorarios.texto}
              </p>
            )}

            <button
              type="button"
              onClick={salvarHorarios}
              disabled={salvandoHorarios}
              className={`mt-4 w-full py-2.5 rounded-xl text-sm font-bold transition-colors ${
                salvandoHorarios ? 'bg-zinc-700 text-zinc-500 cursor-wait' : 'bg-purple-600 hover:bg-purple-500 text-white'
              }`}
            >
              {salvandoHorarios ? 'Salvando...' : 'Salvar Horários'}
            </button>
          </div>

          <div>
            <label className="block text-sm font-bold text-zinc-300 mb-2">Endereço (para retirada na loja)</label>
            <input
              type="text"
              placeholder="Ex: Rua das Flores, 123 — Centro"
              value={endereco}
              onChange={e => setEndereco(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-purple-500/50 transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-zinc-300 mb-2">Cidades de Atendimento</label>

            {/* Cidades selecionadas */}
            {cidadesSelecionadas.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {cidadesSelecionadas.map(cidade => (
                  <span key={cidade} className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {cidade}
                    <button type="button" onClick={() => setCidadesSelecionadas(prev => prev.filter(c => c !== cidade))} className="ml-0.5 hover:text-red-400 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Seletor de estado */}
            <select
              value={estadoSelecionado}
              onChange={e => setEstadoSelecionado(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-purple-500/50 transition-all mb-3 appearance-none cursor-pointer"
            >
              <option value="">Selecione um estado...</option>
              {estados.map(uf => (
                <option key={uf.sigla} value={uf.sigla}>{uf.nome} ({uf.sigla})</option>
              ))}
            </select>

            {/* Lista de cidades */}
            {estadoSelecionado && (
              <div className="bg-zinc-800 border border-zinc-700 rounded-xl max-h-52 overflow-y-auto">
                {carregandoCidades ? (
                  <div className="flex items-center justify-center py-6 text-zinc-500 text-sm gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Carregando cidades...
                  </div>
                ) : cidadesEstado.length === 0 ? (
                  <p className="text-center py-6 text-zinc-500 text-sm">Nenhuma cidade encontrada.</p>
                ) : (
                  cidadesEstado.map(cidade => {
                    const selecionada = cidadesSelecionadas.includes(cidade);
                    return (
                      <button
                        key={cidade}
                        type="button"
                        onClick={() => setCidadesSelecionadas(prev =>
                          selecionada ? prev.filter(c => c !== cidade) : [...prev, cidade]
                        )}
                        className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors border-b border-zinc-700/50 last:border-0 ${selecionada ? 'bg-emerald-500/10 text-emerald-400' : 'text-zinc-300 hover:bg-zinc-700/50'}`}
                      >
                        <span>{cidade}</span>
                        {selecionada && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
            <p className="text-xs text-zinc-600 mt-2">O sistema bloqueará pedidos de CEPs fora das cidades selecionadas no checkout.</p>
          </div>

          <div>
            <label className="block text-sm font-bold text-zinc-300 mb-2">Cor da Marca</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={corPrimaria}
                onChange={e => setCorPrimaria(e.target.value)}
                className="w-12 h-12 rounded-xl cursor-pointer border-0 p-0 bg-transparent"
              />
              <input
                type="text"
                value={corPrimaria}
                onChange={e => setCorPrimaria(e.target.value)}
                placeholder="#ea580c"
                className="flex-1 bg-zinc-800 border border-zinc-700 text-white font-mono font-bold rounded-xl px-4 py-3 outline-none focus:border-purple-500/50 transition-all uppercase"
              />
              <div
                className="w-12 h-12 rounded-xl border border-zinc-700 shrink-0"
                style={{ background: corPrimaria }}
              />
            </div>
            <p className="text-xs text-zinc-600 mt-2">Cor usada nos botões e destaques do seu cardápio online.</p>
          </div>
        </div>

        {/* CONFIGURAÇÕES DE ENTREGA */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-purple-400" /> Taxa de Entrega
          </h2>

          {/* Tipo de taxa */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTipoTaxa('FIXA')}
              className={`py-4 rounded-xl font-bold text-sm border-2 transition-all ${tipoTaxa === 'FIXA' ? 'border-purple-500 bg-purple-500/10 text-purple-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-zinc-600'}`}
            >
              Taxa Fixa
              <p className="text-xs font-medium mt-1 opacity-70">Mesmo valor para toda entrega</p>
            </button>
            <button
              type="button"
              onClick={() => setTipoTaxa('BAIRROS')}
              className={`py-4 rounded-xl font-bold text-sm border-2 transition-all ${tipoTaxa === 'BAIRROS' ? 'border-purple-500 bg-purple-500/10 text-purple-400' : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-zinc-600'}`}
            >
              Por Bairro
              <p className="text-xs font-medium mt-1 opacity-70">Taxa diferente por bairro</p>
            </button>
          </div>

          {/* Taxa Fixa */}
          {tipoTaxa === 'FIXA' && (
            <div className="animate-in fade-in">
              <label className="block text-sm font-bold text-zinc-300 mb-2">Valor da taxa (R$)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">R$</span>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  placeholder="0,00"
                  value={taxaFixa}
                  onChange={e => setTaxaFixa(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white font-bold rounded-xl pl-10 pr-4 py-3 outline-none focus:border-purple-500/50 transition-all"
                />
              </div>
              <p className="text-xs text-zinc-500 mt-2">Use 0 para entrega grátis.</p>
            </div>
          )}

          {/* Por Bairro */}
          {tipoTaxa === 'BAIRROS' && (
            <div className="animate-in fade-in space-y-4">
              <p className="text-sm text-zinc-400">
                O cliente verá um dropdown para escolher o bairro. Você define a taxa de cada um.
              </p>

              {/* Lista de bairros */}
              {bairros.length > 0 ? (
                <div className="space-y-2">
                  {bairros.map(b => (
                    <div key={b.nome} className="flex items-center justify-between bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-3">
                        <MapPin className="w-4 h-4 text-purple-400" />
                        <span className="font-bold text-white text-sm">{b.nome}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-black text-emerald-400 text-sm">
                          {b.taxa > 0 ? `R$ ${b.taxa.toFixed(2).replace('.', ',')}` : 'Grátis'}
                        </span>
                        <button
                          type="button"
                          onClick={() => removerBairro(b.nome)}
                          className="p-1.5 hover:bg-red-500/10 rounded-lg text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-zinc-800/50 border border-dashed border-zinc-700 rounded-xl">
                  <p className="text-zinc-500 text-sm">Nenhum bairro cadastrado ainda.</p>
                </div>
              )}

              {/* Adicionar bairro */}
              <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-4 space-y-3">
                <p className="text-xs font-black text-zinc-400 uppercase tracking-wider">Adicionar Bairro</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nome do bairro"
                    value={novoBairro}
                    onChange={e => setNovoBairro(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && adicionarBairro()}
                    className="flex-1 bg-zinc-900 border border-zinc-600 text-white font-medium rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
                  />
                  <div className="relative w-32">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold">R$</span>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      placeholder="0,00"
                      value={novaTaxa}
                      onChange={e => setNovaTaxa(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && adicionarBairro()}
                      className="w-full bg-zinc-900 border border-zinc-600 text-white font-bold rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={adicionarBairro}
                    disabled={!novoBairro.trim()}
                    className="bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* AGENDAMENTO — apenas para lojas landing_page */}
        {loja?.store_layout_type === 'landing_page' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <span className="text-purple-400">📅</span> Configurações de Agendamento
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                Controle o fluxo de pedidos da sua loja de agendamentos.
              </p>
            </div>

            {/* Antecedência mínima */}
            <div className="border-t border-zinc-800 pt-5">
              <label className="block text-sm font-black text-white mb-1">
                Antecedência mínima para agendamento
              </label>
              <p className="text-xs text-zinc-500 mb-3">
                Quantas horas de antecedência o cliente precisa para marcar um horário.
                Use <strong className="text-zinc-300">0</strong> para permitir agendamento imediato (no mesmo dia e horário).
              </p>
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-[200px]">
                  <input
                    type="number"
                    min="0"
                    max="168"
                    step="1"
                    value={minAntecedenciaHoras}
                    onChange={e => setMinAntecedenciaHoras(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-bold rounded-xl px-4 py-3 pr-16 outline-none focus:border-purple-500/50 transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-semibold pointer-events-none">
                    hora{parseInt(minAntecedenciaHoras) !== 1 ? 's' : ''}
                  </span>
                </div>
                <span className="text-xs text-zinc-500">
                  {parseInt(minAntecedenciaHoras) === 0
                    ? 'Agendamento imediato permitido'
                    : `Cliente precisa marcar com ${minAntecedenciaHoras}h de antecedência`}
                </span>
              </div>
            </div>

            {/* Máximo por slot */}
            <div className="border-t border-zinc-800 pt-5">
              <label className="block text-sm font-black text-white mb-1">
                Máximo de pedidos por horário/período
              </label>
              <p className="text-xs text-zinc-500 mb-3">
                Limite de pedidos aceitos em cada slot de agendamento. Quando atingido, o horário aparece como <strong className="text-zinc-300">Lotado</strong> para o cliente.
              </p>
              <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-[200px]">
                  <input
                    type="number"
                    min="1"
                    max="999"
                    step="1"
                    value={maxPedidosPorSlot}
                    onChange={e => setMaxPedidosPorSlot(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-bold rounded-xl px-4 py-3 pr-20 outline-none focus:border-purple-500/50 transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-semibold pointer-events-none">
                    pedido{parseInt(maxPedidosPorSlot) !== 1 ? 's' : ''}
                  </span>
                </div>
                <span className="text-xs text-zinc-500">
                  por {loja?.scheduling_mode === 'period' ? 'período' : 'horário'}
                </span>
              </div>
            </div>

            {/* Botão salvar */}
            <div className="border-t border-zinc-800 pt-4 flex items-center gap-4">
              <button
                onClick={salvarAgendamento}
                disabled={salvandoAgendamento}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-purple-600 hover:bg-purple-500 text-white transition-colors disabled:opacity-50 disabled:cursor-wait"
              >
                {salvandoAgendamento ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {salvandoAgendamento ? 'Salvando...' : 'Salvar agendamento'}
              </button>
              {msgAgendamento && (
                <span className={`text-sm font-bold ${msgAgendamento.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {msgAgendamento.tipo === 'ok' ? '✅' : '❌'} {msgAgendamento.texto}
                </span>
              )}
            </div>
          </div>
        )}

        {/* PAGAMENTOS ONLINE — MERCADO PAGO */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#009ee3]" />
                Pagamentos Online
                <span className="text-xs font-bold text-zinc-500">Mercado Pago</span>
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                Aceite Pix e cartao no checkout conectando sua conta do Mercado Pago.
              </p>
            </div>
            {/* Logo MP */}
            <div className="shrink-0 bg-white/5 border border-zinc-700/50 rounded-xl p-2.5">
              <svg width="28" height="28" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="48" height="48" rx="10" fill="#009ee3"/>
                <path d="M24 12c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm-2 17h-3v-8h3v8zm6 0h-3v-8h3v8z" fill="white"/>
              </svg>
            </div>
          </div>

          {/* Alerta OAuth callback */}
          {mpMsg && (
            <div className={`rounded-xl p-4 flex items-start gap-3 border ${
              mpMsg.tipo === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/20'
                : 'bg-red-500/10 border-red-500/20'
            }`}>
              {mpMsg.tipo === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <X className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className={`text-sm font-bold ${mpMsg.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {mpMsg.tipo === 'ok' ? 'Sucesso!' : 'Erro na conexao'}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">{mpMsg.texto}</p>
              </div>
              <button onClick={() => setMpMsg(null)} className="text-zinc-600 hover:text-zinc-400 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Estado: Conectado */}
          {mpConectado ? (
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 rounded-2xl p-5">
                <div className="flex items-center gap-4">
                  {/* Bolinha verde pulsando */}
                  <div className="relative shrink-0">
                    <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-30" />
                    <span className="relative block w-4 h-4 rounded-full bg-emerald-400 shadow-lg shadow-emerald-400/50" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-white">Conta Conectada e Ativa</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Pix e cartao habilitados automaticamente no checkout dos seus clientes.
                    </p>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                </div>

                {/* Badges de metodos aceitos */}
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-emerald-500/10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12l3 9H3l3-9z"/><path d="M3 12v6a3 3 0 003 3h12a3 3 0 003-3v-6"/></svg>
                    Pix
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">
                    <CreditCard className="w-3.5 h-3.5" />
                    Cartao de Credito
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">
                    <CreditCard className="w-3.5 h-3.5" />
                    Cartao de Debito
                  </span>
                </div>
              </div>

              {/* Botao desconectar */}
              <button
                type="button"
                onClick={desconectarMp}
                disabled={desconectandoMp}
                className="flex items-center gap-2 text-xs text-zinc-600 hover:text-red-400 font-bold transition-all duration-200 disabled:opacity-50 group"
              >
                <Unplug className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
                {desconectandoMp ? 'Desconectando...' : 'Desconectar conta'}
              </button>
            </div>
          ) : (
            /* Estado: Desconectado */
            <div className="space-y-5">
              {/* Passo a passo */}
              <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4 space-y-3">
                <p className="text-xs font-black text-zinc-300 uppercase tracking-wider">Como funciona</p>
                <div className="space-y-2.5">
                  {[
                    { n: '1', t: 'Clique no botao abaixo para ser redirecionado ao Mercado Pago' },
                    { n: '2', t: 'Faca login na sua conta e autorize o Mon Menu' },
                    { n: '3', t: 'Pronto! Pix e cartao ficam disponiveis automaticamente no checkout' },
                  ].map(step => (
                    <div key={step.n} className="flex items-start gap-3">
                      <span className="shrink-0 w-5 h-5 rounded-full bg-[#009ee3]/20 text-[#009ee3] text-xs font-black flex items-center justify-center mt-0.5">
                        {step.n}
                      </span>
                      <p className="text-xs text-zinc-400 font-medium leading-relaxed">{step.t}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Botao conectar — estilo Mercado Pago */}
              <a
                href={mpOAuthUrl}
                className="group relative w-full flex items-center justify-center gap-3 bg-[#009ee3] hover:bg-[#007eb5] active:scale-[0.98] text-white font-black px-6 py-4 rounded-2xl transition-all duration-200 text-sm shadow-lg shadow-[#009ee3]/20 hover:shadow-[#009ee3]/40"
              >
                {/* MP icon */}
                <svg width="22" height="22" viewBox="0 0 48 48" fill="none" className="shrink-0">
                  <rect width="48" height="48" rx="10" fill="white" fillOpacity="0.2"/>
                  <path d="M24 12c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm-2 17h-3v-8h3v8zm6 0h-3v-8h3v8z" fill="white"/>
                </svg>
                Conectar com Mercado Pago
                <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
              </a>

              {/* Aviso sutil */}
              <div className="flex items-center gap-2 px-1">
                <Lock className="w-3 h-3 text-zinc-700" />
                <p className="text-[11px] text-zinc-600 font-medium">
                  Conexao segura via OAuth 2.0 — seus dados nunca passam pelo Mon Menu.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* WHATSAPP BUSINESS API */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-400"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              WhatsApp Business API
              <span className="ml-auto px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">Automático</span>
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              Configure para enviar notificações de status do pedido automaticamente, sem precisar clicar em nada.
            </p>
          </div>

          <div>
            <label className="block text-sm font-bold text-zinc-300 mb-2">Seu número do WhatsApp</label>
            <input
              type="text"
              placeholder="Ex: 5511999990000 (com DDI e DDD)"
              value={whatsappDono}
              onChange={e => setWhatsappDono(e.target.value.replace(/\D/g, ''))}
              className="w-full bg-zinc-800 border border-zinc-700 text-white font-mono text-sm rounded-xl px-4 py-3 outline-none focus:border-emerald-500/50 transition-all"
            />
            <p className="text-xs text-zinc-500 mt-1 font-medium">Usado no botão de contato da página de acompanhamento de pedidos.</p>
          </div>

          <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4 text-xs text-zinc-400 space-y-1 font-medium">
            <p className="font-bold text-zinc-300">Como obter as credenciais (Meta):</p>
            <p>1. Acesse <span className="text-emerald-400">business.facebook.com</span> → WhatsApp → API Setup</p>
            <p>2. Copie o <span className="text-white font-bold">Phone Number ID</span> (não é o número em si)</p>
            <p>3. Gere um <span className="text-white font-bold">Permanent Access Token</span> no System Users</p>
            <p>4. Cole os dois abaixo e salve. Os avisos saem automáticos a partir daí.</p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-bold text-zinc-300 mb-2">Phone Number ID</label>
              <input
                type="text"
                placeholder="Ex: 123456789012345"
                value={wabaPhoneId}
                onChange={e => setWabaPhoneId(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 text-white font-mono text-sm rounded-xl px-4 py-3 outline-none focus:border-emerald-500/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-zinc-300 mb-2">Access Token permanente</label>
              <div className="relative">
                <input
                  type={wabaTokenVisivel ? 'text' : 'password'}
                  placeholder="EAAxxxxxxxx..."
                  value={wabaToken}
                  onChange={e => setWabaToken(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white font-mono text-sm rounded-xl px-4 pr-12 py-3 outline-none focus:border-emerald-500/50 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setWabaTokenVisivel(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  {wabaTokenVisivel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {wabaPhoneId && wabaToken ? (
            <p className="text-xs text-emerald-400 font-bold">
              ✅ WhatsApp Business configurado — mensagens enviadas automaticamente ao mudar status do pedido.
            </p>
          ) : (
            <p className="text-xs text-zinc-600 font-medium">
              Sem API configurada — o botão do WhatsApp abrirá o link manualmente como antes.
            </p>
          )}
        </div>

        {/* PIN DA COZINHA */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-purple-400" /> PIN do Modo Cozinha
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              Define uma senha numérica para sair da tela KDS. Deixe vazio para desativar o bloqueio.
            </p>
          </div>

          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-sm font-bold text-zinc-300 mb-2">PIN (4–6 dígitos)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                pattern="\d*"
                placeholder="Ex: 1234"
                value={pinCozinha}
                onChange={e => setPinCozinha(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-zinc-800 border border-zinc-700 text-white font-mono text-xl tracking-widest rounded-xl px-4 py-3 outline-none focus:border-purple-500/50 transition-all"
              />
            </div>
            <button
              onClick={salvarPin}
              disabled={salvandoPin}
              className="flex items-center gap-2 px-4 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl font-bold text-sm transition-colors"
            >
              {salvandoPin ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar PIN
            </button>
          </div>

          {msgPin && (
            <p className={`text-sm font-bold ${msgPin.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
              {msgPin.tipo === 'ok' ? '✅ ' : '❌ '}{msgPin.texto}
            </p>
          )}
        </div>

        {/* ENTREGADORES */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Bike className="w-5 h-5 text-purple-400" /> Entregadores
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              Cadastre seus motoboys para vincular às entregas e gerar o acerto diário.
            </p>
          </div>

          {/* Lista */}
          {entregadores.length > 0 ? (
            <div className="space-y-2">
              {entregadores.map(ent => (
                <div key={ent.id} className="flex items-center justify-between bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm">{ent.nome}</p>
                      <p className="text-xs text-zinc-500">
                        {ent.telefone ? `${ent.telefone} · ` : ''}
                        {ent.valor_diaria > 0 ? `R$ ${Number(ent.valor_diaria).toFixed(2)}/dia` : ''}
                        {ent.valor_diaria > 0 && ent.taxa_por_entrega > 0 ? ' + ' : ''}
                        {ent.taxa_por_entrega > 0 ? `R$ ${Number(ent.taxa_por_entrega).toFixed(2)}/entrega` : ''}
                        {!ent.valor_diaria && !ent.taxa_por_entrega ? 'Sem remuneração' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removerEntregador(ent.id)}
                    className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 bg-zinc-800/50 border border-dashed border-zinc-700 rounded-xl">
              <p className="text-zinc-500 text-sm">Nenhum entregador cadastrado ainda.</p>
            </div>
          )}

          {/* Adicionar */}
          <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-4 space-y-3">
            <p className="text-xs font-black text-zinc-400 uppercase tracking-wider">Adicionar Entregador</p>
            <input
              type="text"
              placeholder="Nome do entregador *"
              value={novoEntNome}
              onChange={e => setNovoEntNome(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-600 text-white font-medium rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
            />
            <input
              type="text"
              placeholder="Telefone (opcional)"
              value={novoEntTelefone}
              onChange={e => setNovoEntTelefone(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-600 text-white font-medium rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">R$ por entrega</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold">R$</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    placeholder="0,00"
                    value={novoEntTaxa}
                    onChange={e => setNovoEntTaxa(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-600 text-white font-bold rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">R$ diária fixa</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold">R$</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    placeholder="0,00"
                    value={novoEntDiaria}
                    onChange={e => setNovoEntDiaria(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-600 text-white font-bold rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-all"
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={adicionarEntregador}
              disabled={!novoEntNome.trim() || salvandoEnt}
              className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
            >
              {salvandoEnt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Adicionar
            </button>
          </div>

          {msgEnt && (
            <p className={`text-sm font-bold ${msgEnt.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
              {msgEnt.tipo === 'ok' ? '✅ ' : '❌ '}{msgEnt.texto}
            </p>
          )}
        </div>

        {/* SALVAR MOBILE */}
        <div className="md:hidden pb-4">
          <button
            onClick={salvar}
            disabled={salvando}
            className={`w-full flex items-center justify-center gap-2 px-5 py-4 rounded-xl font-bold transition-all ${salvando ? 'bg-zinc-700 cursor-wait text-zinc-400' : 'bg-purple-600 hover:bg-purple-500 text-white'}`}
          >
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {salvando ? 'Salvando...' : 'Salvar tudo'}
          </button>
        </div>

      </div>
    </div>
  );
}