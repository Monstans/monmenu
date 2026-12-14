"use client"

export const runtime = 'edge'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ExternalLink, Power, Trash2, X, ShoppingBag, CreditCard } from 'lucide-react'
import { API } from '@/lib/api'
import { adminFetchOptionsWithToken } from '@/lib/auth'
import { supabase } from '@/lib/supabase' // ou de onde você exporta o seu cliente

export default function AdminDashboard() {
  const [lojas, setLojas] = useState<any[]>([])
  const [carregandoLojas, setCarregandoLojas] = useState(true)
  const [stats, setStats] = useState<{ gmv: number; mrr: number; receita_adesao_total: number } | null>(null)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [criando, setCriando] = useState(false)
  const [nomeLoja, setNomeLoja] = useState('')
  const [corPrimaria, setCorPrimaria] = useState('#ea580c')
  const [whatsappDono, setWhatsappDono] = useState('')
  const [emailDono, setEmailDono] = useState('')
  const [senhaLojista, setSenhaLojista] = useState('')
  const [dominioCustom, setDominioCustom] = useState('')
  const [storeLayoutType, setStoreLayoutType] = useState('cardapio')
  const [vitrinePreset, setVitrinePreset] = useState('minimal')
  const [corSecundaria, setCorSecundaria] = useState('#52525b')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState('')
  const [bannerPreview, setBannerPreview] = useState('')

  const sanitizeSlug = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')

  const slugGerado = sanitizeSlug(nomeLoja)
  const slugFinal = dominioCustom.trim() ? sanitizeSlug(dominioCustom) : slugGerado

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>, tipo: 'logo' | 'banner') => {
    const file = e.target.files?.[0]
    if (!file) return
    const previewUrl = URL.createObjectURL(file)
    if (tipo === 'logo') { setLogoFile(file); setLogoPreview(previewUrl) }
    else { setBannerFile(file); setBannerPreview(previewUrl) }
  }

  useEffect(() => {
    async function buscarLojas() {
      try {
        // Pega o token fresquinho direto da fonte
        const { data } = await supabase.auth.getSession()
        const token = data.session?.access_token

        // Monta o cabeçalho manualmente para essa requisição inicial
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
        }

        const [resLojas, resStats] = await Promise.all([
          fetch(`${API}/api/v1/lojas/`, { headers }),
          fetch(`${API}/api/v1/lojas/admin-stats`, { headers }),
        ])
        if (resLojas.ok) setLojas(await resLojas.json())
        if (resStats.ok) setStats(await resStats.json())
      } catch (error) {
        console.error("Erro ao buscar lojas:", error)
      } finally {
        setCarregandoLojas(false)
      }
    }
    buscarLojas()
  }, [])

  const handleCriarLoja = async (e: React.FormEvent) => {
      e.preventDefault()
      if (criando) return
      setCriando(true)
      // const token = localStorage.getItem('monmenu_auth_token')
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token

      if (!token) {
         alert("Sessão inválida! Faça login novamente.")
         setCriando(false)
         return
      }
      console.log("🚨 TESTE: Agora sim, o Token é:", token)
      console.log("🚨 TESTE: O Token resgatado foi:", token)
      try {
        let logo_url: string | undefined
        if (logoFile) {
          const fd = new FormData()
          fd.append('file', logoFile)
          
          // ATENÇÃO: Nunca defina 'Content-Type' manualmente ao enviar FormData com Fetch
          const up = await fetch(`${API}/api/v1/upload/`, { 
            method: 'POST', 
            body: fd, 
            headers: { 
               'Authorization': `Bearer ${token}` 
               // Deixe o navegador calcular o "boundary" automaticamente
            },
            // A LINHA MÁGICA PARA REQUISIÇÕES CROSS-ORIGIN COM TOKENS:
            credentials: 'omit' // Ou tente 'include' se o 'omit' continuar dando 401
          })
          
          if (!up.ok) {
              const errTxt = await up.text()
              console.error("Erro no upload da logo:", errTxt)
              throw new Error(`Falha no upload da logo. Status: ${up.status}`)
          }
          logo_url = (await up.json()).url
        }

        let banner_url: string | undefined
        if (bannerFile) {
          const fd = new FormData()
          fd.append('file', bannerFile)
          
          const up = await fetch(`${API}/api/v1/upload/`, { 
            method: 'POST', 
            body: fd,
            headers: { 
               'Authorization': `Bearer ${token}` 
            },
            credentials: 'omit' // Evita que cookies tentem sobrescrever o Bearer Token
          })
          
          if (!up.ok) {
              const errTxt = await up.text()
              console.error("Erro no upload do banner:", errTxt)
              throw new Error(`Falha no upload do banner. Status: ${up.status}`)
          }
          banner_url = (await up.json()).url
        }

        const payload: Record<string, any> = {
          nome_loja: nomeLoja, slug: slugFinal, dominio: slugFinal,
          whatsapp_dono: whatsappDono, cor_primaria: corPrimaria,
          email_dono: emailDono, senha_lojista: senhaLojista,
          store_layout_type: storeLayoutType,
          vitrine_preset: storeLayoutType === 'vitrine_digital' ? vitrinePreset : 'minimal',
          ...(storeLayoutType === 'vitrine_digital' ? { cor_secundaria: corSecundaria } : {}),
        }
        if (logo_url) payload.logo_url = logo_url
        if (banner_url) payload.banner_url = banner_url

        const res = await fetch(`${API}/api/v1/auth/criar-lojista`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            // 4. Injetando o token na criação da loja
            "Authorization": `Bearer ${token}` 
          },
          body: JSON.stringify(payload)
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.detail || "Falha ao criar loja.")
        }
        alert(`Loja criada!\nLogin: ${emailDono}\nSenha: ${senhaLojista}`)
        setIsModalOpen(false)
        setNomeLoja(''); setWhatsappDono(''); setEmailDono('')
        setSenhaLojista(''); setDominioCustom(''); setStoreLayoutType('cardapio'); setVitrinePreset('minimal'); setCorSecundaria('#52525b')
        setLogoFile(null); setBannerFile(null)
        setLogoPreview(''); setBannerPreview('')
        window.location.reload()
      } catch (error: any) {
        alert("Erro ao criar loja:\n" + error.message)
      } finally {
        setCriando(false)
      }
    }

  const handleToggleStatus = async (id: string, ativoAtual: boolean) => {
    const novoStatus = !ativoAtual
    setLojas(lojas.map(l => l.id === id ? { ...l, ativo: novoStatus } : l))
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}/status`,
        await adminFetchOptionsWithToken({ method: "PATCH", body: JSON.stringify({ ativo: novoStatus }) })
      )
      if (!res.ok) throw new Error()
    } catch {
      setLojas(lojas.map(l => l.id === id ? { ...l, ativo: ativoAtual } : l))
      alert("Erro ao mudar status. Revertendo.")
    }
  }

  const handleTogglePedidosOnline = async (id: string, ativoAtual: boolean) => {
    const novo = !ativoAtual
    setLojas(lojas.map(l => l.id === id ? { ...l, pedidos_online_ativo: novo } : l))
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}/pedidos-online`,
        await adminFetchOptionsWithToken({ method: "PATCH", body: JSON.stringify({ pedidos_online_ativo: novo }) })
      )
      if (!res.ok) throw new Error()
    } catch {
      setLojas(lojas.map(l => l.id === id ? { ...l, pedidos_online_ativo: ativoAtual } : l))
      alert("Erro ao mudar status. Revertendo.")
    }
  }

  const handleTogglePagamentoOnline = async (id: string, ativoAtual: boolean) => {
    const novo = !ativoAtual
    setLojas(lojas.map(l => l.id === id ? { ...l, pagamento_online_ativo: novo } : l))
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}/pagamento-online`,
        await adminFetchOptionsWithToken({ method: "PATCH", body: JSON.stringify({ pagamento_online_ativo: novo }) })
      )
      if (!res.ok) throw new Error()
    } catch {
      setLojas(lojas.map(l => l.id === id ? { ...l, pagamento_online_ativo: ativoAtual } : l))
      alert("Erro ao mudar status. Revertendo.")
    }
  }

  const handleDeletarLoja = async (id: string, nome: string) => {
    if (window.prompt(`ATENÇÃO: Digite "DELETAR" para confirmar a exclusão de "${nome}":`) !== 'DELETAR') return
    try {
      const res = await fetch(`${API}/api/v1/lojas/${id}`, await adminFetchOptionsWithToken({ method: "DELETE" }))
      if (res.ok) setLojas(lojas.filter(l => l.id !== id))
      else throw new Error()
    } catch {
      alert("Não foi possível excluir a loja.")
    }
  }

  const qtdLojasAtivas = lojas.filter(l => l.ativo !== false).length

  return (
    <div className="space-y-8 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight">Visão Global</h2>
          <p className="text-zinc-500 text-sm mt-0.5">Ecossistema Mon Menu em tempo real.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-orange-600 hover:bg-orange-500 text-white font-bold py-2.5 px-5 rounded-xl transition-colors active:scale-95 text-sm"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          Nova Loja
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="inline-flex p-2.5 bg-orange-500/10 text-orange-400 rounded-xl mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/><path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9"/><path d="M12 3v6"/></svg>
          </div>
          <p className="text-zinc-500 font-semibold text-xs uppercase tracking-wider">Lojas Ativas</p>
          <p className="text-3xl font-black text-white mt-1 tabular-nums">
            {carregandoLojas ? '—' : qtdLojasAtivas}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="inline-flex p-2.5 bg-blue-500/10 text-blue-400 rounded-xl mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <p className="text-zinc-500 font-semibold text-xs uppercase tracking-wider">GMV Total</p>
          <p className="text-3xl font-black text-white mt-1 tabular-nums">
            {carregandoLojas ? '—' : stats ? `R$ ${stats.gmv.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'R$ 0,00'}
          </p>
        </div>

        <div className="bg-orange-600 rounded-2xl p-5">
          <div className="inline-flex p-2.5 bg-white/10 text-white rounded-xl mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <p className="text-orange-200 font-semibold text-xs uppercase tracking-wider">MRR</p>
          <p className="text-3xl font-black text-white mt-1 tabular-nums">
            {carregandoLojas ? '—' : stats ? `R$ ${stats.mrr.toLocaleString('pt-BR')}` : 'R$ 0'}
          </p>
          <p className="text-xs text-orange-200/70 mt-1">
            {stats ? `+ R$ ${stats.receita_adesao_total.toLocaleString('pt-BR')} em adesões` : ''}
          </p>
        </div>
      </div>

      {/* Tabela de lojas */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center">
          <h3 className="font-bold text-white">Lojas Cadastradas</h3>
          <span className="text-xs text-zinc-600 font-medium">{lojas.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-600 text-xs uppercase tracking-wider">
                <th className="px-6 py-3 font-bold">Loja</th>
                <th className="px-6 py-3 font-bold">Plano</th>
                <th className="px-6 py-3 font-bold">Domínio</th>
                <th className="px-6 py-3 font-bold">Status</th>
                <th className="px-6 py-3 font-bold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {carregandoLojas ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-zinc-600 font-medium animate-pulse">
                    Carregando lojas...
                  </td>
                </tr>
              ) : lojas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-zinc-600 font-medium">
                    Nenhuma loja. Cadastre a primeira!
                  </td>
                </tr>
              ) : lojas.map((loja) => (
                <tr
                  key={loja.id}
                  className={`transition-colors ${loja.ativo !== false ? 'hover:bg-zinc-800/40' : 'opacity-50 hover:bg-zinc-800/20'}`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white text-sm shrink-0"
                        style={{ backgroundColor: loja.cor_primaria || '#ea580c' }}
                      >
                        {loja.nome?.charAt(0)?.toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-white text-sm">{loja.nome}</p>
                        <p className="text-xs text-zinc-600">{loja.email_dono}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-zinc-500 font-medium">{loja.plano || 'Básico'}</td>
                  <td className="px-6 py-4">
                    <a
                      href={`/${loja.slug || loja.dominio}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-zinc-500 hover:text-orange-400 transition-colors inline-flex items-center gap-1"
                    >
                      {loja.slug || loja.dominio}
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2.5 py-1 text-xs font-bold rounded-full border ${
                      loja.ativo !== false
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {loja.ativo !== false ? 'Ativa' : 'Bloqueada'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/admin/lojas/${loja.id}`}
                        className="text-xs font-bold text-orange-400 hover:text-orange-300 px-3 py-1.5 bg-orange-500/10 hover:bg-orange-500/15 rounded-lg transition-colors"
                      >
                        Gerenciar
                      </Link>
                      <button
                        onClick={() => handleTogglePedidosOnline(loja.id, loja.pedidos_online_ativo !== false)}
                        title={loja.pedidos_online_ativo !== false ? "Bloquear pedidos online" : "Liberar pedidos online"}
                        className={`p-1.5 rounded-lg transition-colors ${
                          loja.pedidos_online_ativo !== false
                            ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-500'
                        }`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleTogglePagamentoOnline(loja.id, loja.pagamento_online_ativo !== false)}
                        title={loja.pagamento_online_ativo !== false ? "Desativar pagamento online (Mercado Pago)" : "Ativar pagamento online"}
                        className={`p-1.5 rounded-lg transition-colors ${
                          loja.pagamento_online_ativo !== false
                            ? 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-500'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(loja.id, loja.ativo)}
                        title={loja.ativo !== false ? "Bloquear acesso" : "Reativar acesso"}
                        className={`p-1.5 rounded-lg transition-colors ${
                          loja.ativo !== false
                            ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletarLoja(loja.id, loja.nome)}
                        title="Excluir permanentemente"
                        className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de criação */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 animate-in fade-in duration-200 p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-lg rounded-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center">
              <div>
                <h3 className="font-black text-lg text-white">Nova Loja</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Preencha os dados do lojista.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl border border-zinc-700 text-zinc-500 hover:text-white hover:border-zinc-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCriarLoja} className="p-6 space-y-4 overflow-y-auto max-h-[65vh]">
              {[
                { label: 'Nome da Loja', placeholder: 'Ex: Burger da Rita', value: nomeLoja, onChange: (v: string) => setNomeLoja(v), type: 'text', required: true },
                { label: 'E-mail de Login', placeholder: 'contato@loja.com.br', value: emailDono, onChange: (v: string) => setEmailDono(v), type: 'email', required: true },
                { label: 'Senha do Lojista', placeholder: 'Mínimo 8 caracteres', value: senhaLojista, onChange: (v: string) => setSenhaLojista(v), type: 'password', required: true },
                { label: 'WhatsApp do Proprietário', placeholder: '(00) 00000-0000', value: whatsappDono, onChange: (v: string) => setWhatsappDono(v), type: 'tel', required: true },
              ].map(f => (
                <div key={f.label}>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">{f.label}</label>
                  <input
                    type={f.type}
                    required={f.required}
                    placeholder={f.placeholder}
                    value={f.value}
                    onChange={e => f.onChange(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors text-sm"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Domínio (slug)</label>
                <input
                  type="text"
                  placeholder={slugGerado || 'burger-da-rita'}
                  value={dominioCustom}
                  onChange={e => setDominioCustom(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors text-sm"
                />
                <p className="text-xs text-zinc-600 mt-1">URL: <span className="font-mono font-bold text-zinc-500">{slugFinal || '...'}</span></p>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Tipo de Loja</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'cardapio',        label: 'Cardápio',        desc: 'Restaurante / delivery',      icon: '🍔' },
                    { value: 'landing_page',    label: 'Floricultura',    desc: 'Agendamento + catálogo',       icon: '💐' },
                    { value: 'vitrine_digital', label: 'Vitrine Digital', desc: 'Moda / roupas / retirada',     icon: '👗' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStoreLayoutType(opt.value)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all text-center ${
                        storeLayoutType === opt.value
                          ? 'border-orange-500 bg-orange-500/10'
                          : 'border-zinc-700 hover:border-zinc-600 bg-zinc-800'
                      }`}
                    >
                      <span className="text-xl">{opt.icon}</span>
                      <span className={`text-xs font-black ${storeLayoutType === opt.value ? 'text-orange-400' : 'text-zinc-300'}`}>{opt.label}</span>
                      <span className="text-[9px] text-zinc-600 leading-tight">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {storeLayoutType === 'vitrine_digital' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Preset Visual</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: 'minimal',  label: 'Minimal',  desc: 'Limpo e funcional',          icon: '⬜' },
                      { value: 'luxury',   label: 'Luxury',   desc: 'Dark, refinado, dourado',    icon: '🖤' },
                      { value: 'feminine', label: 'Feminine', desc: 'Pastéis, moda feminina',     icon: '🌸' },
                      { value: 'bold',     label: 'Bold',     desc: 'Imersivo, hero animado',     icon: '⚡' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setVitrinePreset(opt.value)}
                        className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all text-center ${
                          vitrinePreset === opt.value
                            ? 'border-orange-500 bg-orange-500/10'
                            : 'border-zinc-700 hover:border-zinc-600 bg-zinc-800'
                        }`}
                      >
                        <span className="text-xl">{opt.icon}</span>
                        <span className={`text-xs font-black ${vitrinePreset === opt.value ? 'text-orange-400' : 'text-zinc-300'}`}>{opt.label}</span>
                        <span className="text-[9px] text-zinc-600 leading-tight">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Cor da Marca</label>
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
                    className="flex-1 bg-zinc-800 border border-zinc-700 text-white font-mono font-bold rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors uppercase text-sm"
                  />
                  <div className="w-12 h-12 rounded-xl border border-zinc-700 shrink-0" style={{ background: corPrimaria }} />
                </div>
              </div>

              {storeLayoutType === 'vitrine_digital' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Cor Secundária</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={corSecundaria} onChange={e => setCorSecundaria(e.target.value)}
                      className="w-12 h-12 rounded-xl cursor-pointer border-0 p-0 bg-transparent" />
                    <input type="text" value={corSecundaria} onChange={e => setCorSecundaria(e.target.value)}
                      className="flex-1 bg-zinc-800 border border-zinc-700 text-white font-mono font-bold rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors uppercase text-sm" />
                    <div className="w-12 h-12 rounded-xl border border-zinc-700 shrink-0" style={{ background: corSecundaria }} />
                  </div>
                  <p className="text-xs text-zinc-600 mt-1">Usada em hovers, degradês e acentos secundários do preset.</p>
                </div>
              )}

              {/* Upload logo */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Logo <span className="font-normal text-zinc-700 normal-case tracking-normal">(opcional)</span>
                </label>
                <label className="cursor-pointer block">
                  <div className={`border-2 border-dashed rounded-xl overflow-hidden transition-colors ${logoPreview ? 'border-zinc-600' : 'border-zinc-700 hover:border-zinc-600'}`}>
                    {logoPreview ? (
                      <img src={logoPreview} alt="Preview" className="w-full h-20 object-cover" />
                    ) : (
                      <div className="h-20 flex flex-col items-center justify-center gap-1 text-zinc-600">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                        <span className="text-xs font-medium">Clique para adicionar logo</span>
                      </div>
                    )}
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={e => handleImageChange(e, 'logo')} />
                </label>
              </div>

              {/* Upload banner */}
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Banner <span className="font-normal text-zinc-700 normal-case tracking-normal">(opcional)</span>
                </label>
                <label className="cursor-pointer block">
                  <div className={`border-2 border-dashed rounded-xl overflow-hidden transition-colors ${bannerPreview ? 'border-zinc-600' : 'border-zinc-700 hover:border-zinc-600'}`}>
                    {bannerPreview ? (
                      <img src={bannerPreview} alt="Preview" className="w-full h-28 object-cover" />
                    ) : (
                      <div className="h-28 flex flex-col items-center justify-center gap-1 text-zinc-600">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                        <span className="text-xs font-medium">Clique para adicionar banner</span>
                      </div>
                    )}
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={e => handleImageChange(e, 'banner')} />
                </label>
              </div>

              <div className="pt-3 border-t border-zinc-800">
                <button
                  type="submit"
                  disabled={criando}
                  className={`w-full font-bold text-white py-3.5 rounded-xl transition-all text-sm ${
                    criando ? 'bg-zinc-700 cursor-wait' : 'bg-orange-600 hover:bg-orange-500 active:scale-95'
                  }`}
                >
                  {criando ? 'Criando loja...' : 'Criar e Gerar Acesso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}
