// app/admin/lojas/[id]/page.tsx
"use client"

export const runtime = 'edge'

import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { API } from '@/lib/api'
import { adminFetchOptionsWithToken } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

export default function GerenciarLoja() {
  const params = useParams()
  const lojaId = params.id as string

  // ==============================
  // ESTADOS GERAIS
  // ==============================
  const [loja, setLoja] = useState<any>(null)
  const [carregandoLoja, setCarregandoLoja] = useState(true)
  const [abaAtiva, setAbaAtiva] = useState<'cardapio' | 'opcionais' | 'clientes' | 'config'>('cardapio')
  
  // ==============================
  // ESTADOS: CONFIGURAÇÕES DA LOJA
  // ==============================
  const [lojaAberta, setLojaAberta] = useState(true)
  const [horarioFuncionamento, setHorarioFuncionamento] = useState('')
  const [cidadeAtendimento, setCidadeAtendimento] = useState('')
  const [bannerArquivo, setBannerArquivo] = useState<File | null>(null)
  const [logoArquivo, setLogoArquivo] = useState<File | null>(null)
  const [salvandoConfig, setSalvandoConfig] = useState(false)
  const [resetandoPin, setResetandoPin] = useState(false)

  // ==============================
  // ESTADOS: LAYOUT DA LOJA (admin only)
  // ==============================
  const [layoutType, setLayoutType] = useState<'cardapio' | 'landing_page'>('cardapio')
  const [schedulingMode, setSchedulingMode] = useState<'hourly' | 'period'>('hourly')
  const [schedulingMaxOrders, setSchedulingMaxOrders] = useState('5')
  const [schedulingHoraMin, setSchedulingHoraMin] = useState('08:00')
  const [schedulingHoraMax, setSchedulingHoraMax] = useState('18:00')
  const [schedulingIntervalo, setSchedulingIntervalo] = useState('60')
  const [schedulingPeriodos, setSchedulingPeriodos] = useState([
    { valor: 'manha', label: 'Manhã', horario: '08h–12h' },
    { valor: 'tarde', label: 'Tarde', horario: '13h–18h' },
  ])
  const [salvandoLayout, setSalvandoLayout] = useState(false)
  const [msgLayout, setMsgLayout] = useState('')

  // ==============================
  // ESTADOS: CATEGORIAS
  // ==============================
  const [categorias, setCategorias] = useState<any[]>([])
  const [carregandoCategorias, setCarregandoCategorias] = useState(true)
  const [isModalCategoriaOpen, setIsModalCategoriaOpen] = useState(false)
  const [nomeCategoria, setNomeCategoria] = useState('')
  const [criandoCategoria, setCriandoCategoria] = useState(false)

  // ==============================
  // ESTADOS: PRODUTOS
  // ==============================
  const [produtos, setProdutos] = useState<any[]>([])
  const [carregandoProdutos, setCarregandoProdutos] = useState(true)
  const [isModalProdutoOpen, setIsModalProdutoOpen] = useState(false)
  const [salvandoProduto, setSalvandoProduto] = useState(false)
  
  const [produtoEditandoId, setProdutoEditandoId] = useState<string | null>(null)
  const [nomeProduto, setNomeProduto] = useState('')
  const [descricaoProduto, setDescricaoProduto] = useState('')
  const [precoCusto, setPrecoCusto] = useState('') // <-- NOVO ESTADO AQUI
  const [precoProduto, setPrecoProduto] = useState('')
  const [categoriaSelecionada, setCategoriaSelecionada] = useState('')
  const [arquivoImagem, setArquivoImagem] = useState<File | null>(null)
  const [imagemAtualUrl, setImagemAtualUrl] = useState('')
  const [prazoProduto, setPrazoProduto] = useState('')  // dias para produção; vazio = pronta entrega

  // ==============================
  // ESTADOS: OPCIONAIS
  // ==============================
  const [gruposDaLoja, setGruposDaLoja] = useState<any[]>([])
  const [gruposVinculados, setGruposVinculados] = useState<Record<string, string[]>>({})
  const [grupoExpandido, setGrupoExpandido] = useState<string | null>(null)
  const [nomeNovoGrupo, setNomeNovoGrupo] = useState('')
  const [minEscolhasGrupo, setMinEscolhasGrupo] = useState(0)
  const [maxEscolhasGrupo, setMaxEscolhasGrupo] = useState(1)
  const [nomeNovoItemOp, setNomeNovoItemOp] = useState('')
  const [precoNovoItemOp, setPrecoNovoItemOp] = useState('')
  const [vinculosProdutoEdit, setVinculosProdutoEdit] = useState<string[]>([])

  // ==============================
  // ESTADOS: CLIENTES
  // ==============================
  const [clientesDaLoja, setClientesDaLoja] = useState<any[]>([])
  const [carregandoClientes, setCarregandoClientes] = useState(false)
  const [buscaCliente, setBuscaCliente] = useState('')

  // ==============================
  // BUSCA INICIAL DE DADOS
  // ==============================
  useEffect(() => {
    async function buscarDados() {
      if (!lojaId) return
      try {
        const ao = await adminFetchOptionsWithToken()
        const resLoja = await fetch(`${API}/api/v1/lojas/${lojaId}`, ao)
        if (resLoja.ok) {
          const dadosLoja = await resLoja.json()
          setLoja(dadosLoja)
          setLojaAberta(dadosLoja.loja_aberta)
          setHorarioFuncionamento(dadosLoja.horario_funcionamento || '')
          setCidadeAtendimento(dadosLoja.cidade_atendimento || '')
          setLayoutType(dadosLoja.store_layout_type || 'cardapio')
          setSchedulingMode(dadosLoja.scheduling_mode || 'hourly')
          setSchedulingMaxOrders(String(dadosLoja.max_orders_per_slot ?? 5))
          if (dadosLoja.scheduling_mode === 'hourly' && dadosLoja.scheduling_config) {
            setSchedulingHoraMin(dadosLoja.scheduling_config.hora_min || '08:00')
            setSchedulingHoraMax(dadosLoja.scheduling_config.hora_max || '18:00')
            setSchedulingIntervalo(String(dadosLoja.scheduling_config.intervalo_minutos || 60))
          } else if (dadosLoja.scheduling_mode === 'period' && Array.isArray(dadosLoja.scheduling_config)) {
            setSchedulingPeriodos(dadosLoja.scheduling_config)
          }
        }

        const resCat = await fetch(`${API}/api/v1/categorias/${lojaId}`, ao)
        if (resCat.ok) setCategorias(await resCat.json())

        const resProd = await fetch(`${API}/api/v1/produtos/${lojaId}`, ao)
        if (resProd.ok) setProdutos(await resProd.json())

        const resGrupos = await fetch(`${API}/api/v1/opcionais/grupos/${lojaId}`, ao)
        if (resGrupos.ok) setGruposDaLoja(await resGrupos.json())
      } catch (error) {
        console.error("Erro na comunicação com o QG:", error)
      } finally {
        setCarregandoLoja(false)
        setCarregandoCategorias(false)
        setCarregandoProdutos(false)
      }
    }
    buscarDados()
  }, [lojaId])

  // ==============================
  // BUSCA CLIENTES QUANDO A ABA É ATIVADA
  // ==============================
  useEffect(() => {
    if (abaAtiva !== 'clientes' || !lojaId) return
    setCarregandoClientes(true)
    adminFetchOptionsWithToken()
      .then(ao => fetch(`${API}/api/v1/clientes/${lojaId}`, ao))
      .then(res => res.ok ? res.json() : [])
      .then(data => setClientesDaLoja(data))
      .catch(() => setClientesDaLoja([]))
      .finally(() => setCarregandoClientes(false))
  }, [abaAtiva, lojaId])

  const clientesFiltrados = clientesDaLoja.filter(c =>
    c.nome?.toLowerCase().includes(buscaCliente.toLowerCase()) ||
    c.whatsapp?.includes(buscaCliente)
  )

  // ==============================
  // FUNÇÕES: CONFIGURAÇÕES DA LOJA
  // ==============================
  const handleSalvarConfiguracoes = async (e: React.FormEvent) => {
    e.preventDefault()
    if (salvandoConfig) return
    setSalvandoConfig(true)

    let urlBanner = loja.banner_url
    let urlLogo = loja.logo_url

    try {
      // Pega token uma vez para todos os uploads
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token || ''
      const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

      if (bannerArquivo) {
        const formData = new FormData()
        formData.append("file", bannerArquivo)
        const resBanner = await fetch(`${API}/api/v1/upload/`, {
          method: "POST", body: formData, headers: authHeader, credentials: 'omit',
        })
        if (!resBanner.ok) throw new Error("Erro ao subir banner.")
        urlBanner = (await resBanner.json()).url
      }

      if (logoArquivo) {
        const formData = new FormData()
        formData.append("file", logoArquivo)
        const resLogo = await fetch(`${API}/api/v1/upload/`, {
          method: "POST", body: formData, headers: authHeader, credentials: 'omit',
        })
        if (!resLogo.ok) throw new Error("Erro ao subir logo.")
        urlLogo = (await resLogo.json()).url
      }

      const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, await adminFetchOptionsWithToken({
        method: "PUT",
        body: JSON.stringify({
          loja_aberta: lojaAberta,
          horario_funcionamento: horarioFuncionamento,
          cidade_atendimento: cidadeAtendimento.trim() || null,
          banner_url: urlBanner,
          logo_url: urlLogo
        }),
      }))

      if (!res.ok) throw new Error("Falha ao atualizar configurações da loja.")
      const dados = await res.json()
      
      setLoja(dados.loja)
      setBannerArquivo(null)
      setLogoArquivo(null)
      alert("✅ Configurações salvas com sucesso!")

    } catch (error: any) {
      alert("Erro do Sistema:\n" + error.message)
    } finally {
      setSalvandoConfig(false)
    }
  }

  const handleResetarPin = async () => {
    if (resetandoPin) return
    if (!confirm('Tem certeza que deseja resetar o PIN desta loja? O lojista precisará configurar um novo PIN.')) return
    setResetandoPin(true)
    try {
      const res = await fetch(`${API}/api/v1/lojas/${lojaId}`, await adminFetchOptionsWithToken({
        method: 'PUT',
        body: JSON.stringify({ pin_cozinha: null }),
      }))
      if (!res.ok) throw new Error('Falha ao resetar PIN.')
      const dados = await res.json()
      setLoja(dados.loja)
      alert('✅ PIN resetado com sucesso! O lojista precisará configurar um novo.')
    } catch (error: any) {
      alert('Erro ao resetar PIN:\n' + error.message)
    } finally {
      setResetandoPin(false)
    }
  }

  // ==============================
  // FUNÇÕES: LAYOUT DA LOJA (admin only)
  // ==============================
  const handleSalvarLayout = async () => {
    if (salvandoLayout) return
    setSalvandoLayout(true)
    setMsgLayout('')
    try {
      let scheduling_config: any = null
      if (layoutType === 'landing_page') {
        if (schedulingMode === 'hourly') {
          scheduling_config = {
            hora_min: schedulingHoraMin,
            hora_max: schedulingHoraMax,
            intervalo_minutos: parseInt(schedulingIntervalo) || 60,
          }
        } else {
          scheduling_config = schedulingPeriodos.filter(p => p.valor && p.label)
        }
      }
      const res = await fetch(`${API}/api/v1/lojas/${lojaId}/layout`, await adminFetchOptionsWithToken({
        method: 'PATCH',
        body: JSON.stringify({
          store_layout_type: layoutType,
          scheduling_mode: layoutType === 'landing_page' ? schedulingMode : null,
          scheduling_config: layoutType === 'landing_page' ? scheduling_config : null,
          max_orders_per_slot: layoutType === 'landing_page' ? (parseInt(schedulingMaxOrders) || 5) : null,
        }),
      }))
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Falha ao salvar layout.')
      }
      const dados = await res.json()
      setLoja(dados.loja)
      setMsgLayout('✅ Layout salvo com sucesso!')
    } catch (err: any) {
      setMsgLayout('❌ ' + err.message)
    } finally {
      setSalvandoLayout(false)
    }
  }

  const handleAdicionarPeriodo = () => {
    setSchedulingPeriodos(prev => [...prev, { valor: '', label: '', horario: '' }])
  }

  const handleRemoverPeriodo = (idx: number) => {
    setSchedulingPeriodos(prev => prev.filter((_, i) => i !== idx))
  }

  const handlePeriodoChange = (idx: number, field: 'valor' | 'label' | 'horario', value: string) => {
    setSchedulingPeriodos(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p))
  }

  // ==============================
  // FUNÇÕES: CATEGORIAS
  // ==============================
  const handleCriarCategoria = async (e: React.FormEvent) => {
    e.preventDefault()
    if (criandoCategoria || !nomeCategoria.trim()) return
    setCriandoCategoria(true)

try {
      // O fetch recebe a URL, e UMA única chave {} com todas as opções misturadas
      const res = await fetch(`${API}/api/v1/categorias/`, await adminFetchOptionsWithToken({
        method: "POST",
        body: JSON.stringify({ nome: nomeCategoria, loja_id: lojaId }),
      }))
      
      if (!res.ok) throw new Error("Falha ao forjar categoria.")
      
      const dados = await res.json()
      setCategorias([...categorias, dados.categoria])
      setIsModalCategoriaOpen(false)
      setNomeCategoria('')
    } catch (error: any) {
      alert("Erro do Sistema:\n" + error.message)
    } finally {
      setCriandoCategoria(false)
    }
  }

  // ==============================
  // FUNÇÕES: PRODUTOS (CRIAR E EDITAR)
  // ==============================
  const abrirModalNovoProduto = () => {
    if (categorias.length === 0) {
      alert("CEO, crie pelo menos UMA categoria antes de cadastrar um produto!")
      return
    }
    setProdutoEditandoId(null)
    setNomeProduto('')
    setDescricaoProduto('')
    setPrecoCusto('') // <-- LIMPA O CUSTO AQUI
    setPrecoProduto('')
    setCategoriaSelecionada(categorias[0].id)
    setArquivoImagem(null)
    setImagemAtualUrl('')
    setPrazoProduto('')
    setVinculosProdutoEdit([])
    setIsModalProdutoOpen(true)
  }

  const abrirModalEditarProduto = async (prod: any) => {
    setProdutoEditandoId(prod.id)
    setNomeProduto(prod.nome)
    setDescricaoProduto(prod.descricao || '')
    setPrecoCusto(prod.preco_custo?.toString() || '')
    setPrecoProduto(prod.preco_venda.toString())
    setCategoriaSelecionada(prod.categoria_id)
    setArquivoImagem(null)
    setImagemAtualUrl(prod.imagem_url || '')
    setPrazoProduto(prod.prazo_producao_dias != null ? String(prod.prazo_producao_dias) : '')
    setIsModalProdutoOpen(true)

    try {
      const res = await fetch(`${API}/api/v1/opcionais/produto/${prod.id}/grupos-vinculados`, await adminFetchOptionsWithToken())
      if (res.ok) setVinculosProdutoEdit(await res.json())
      else setVinculosProdutoEdit([])
    } catch { setVinculosProdutoEdit([]) }
  }

  const handleSalvarProduto = async (e: React.FormEvent) => {
    e.preventDefault()
    if (salvandoProduto) return
    setSalvandoProduto(true)

    const precoFormatado = parseFloat(precoProduto.replace(',', '.'))
    const custoFormatado = parseFloat(precoCusto.replace(',', '.')) || 0 // <-- FORMATA O CUSTO AQUI
    let urlDaImagem = imagemAtualUrl || ''

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token || ''
      const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

      if (arquivoImagem) {
        const formData = new FormData()
        formData.append("file", arquivoImagem)
        const resUpload = await fetch(`${API}/api/v1/upload/`, {
          method: "POST", body: formData, headers: authHeader, credentials: 'omit',
        })
        if (!resUpload.ok) throw new Error("Falha ao subir a foto para a nuvem.")
        urlDaImagem = (await resUpload.json()).url
      }

      const prazoInt = prazoProduto !== '' ? (parseInt(prazoProduto) || null) : null
      const payload: Record<string, any> = {
        loja_id: lojaId,
        categoria_id: categoriaSelecionada,
        nome: nomeProduto,
        descricao: descricaoProduto,
        preco_custo: custoFormatado,
        preco_venda: precoFormatado,
        prazo_producao_dias: prazoInt,
      }
      if (urlDaImagem) payload.imagem_url = urlDaImagem

      if (produtoEditandoId) {
        const resPut = await fetch(`${API}/api/v1/produtos/${produtoEditandoId}`,
          await adminFetchOptionsWithToken({ method: "PUT", body: JSON.stringify(payload) })
        )
        if (!resPut.ok) throw new Error("Falha ao atualizar produto.")
        const dadosPut = await resPut.json()
        setProdutos(produtos.map(p => p.id === produtoEditandoId ? dadosPut.produto : p))
      } else {
        const resPost = await fetch(`${API}/api/v1/produtos/`,
          await adminFetchOptionsWithToken({ method: "POST", body: JSON.stringify(payload) })
        )
        if (!resPost.ok) throw new Error("Falha ao criar produto.")
        const dadosPost = await resPost.json()
        setProdutos([dadosPost.produto, ...produtos])
      }
      
      setIsModalProdutoOpen(false)
    } catch (error: any) {
      alert("Erro do Sistema:\n" + error.message)
    } finally {
      setSalvandoProduto(false)
    }
  }

  const handleToggleStatus = async (produtoId: string, statusAtual: boolean) => {
    try {
      const res = await fetch(`${API}/api/v1/produtos/${produtoId}/status`,
        await adminFetchOptionsWithToken({ method: "PATCH", body: JSON.stringify({ ativo: !statusAtual }) })
      )
      if (!res.ok) throw new Error("Erro ao mudar visibilidade.")
      setProdutos(produtos.map(p => p.id === produtoId ? { ...p, ativo: !statusAtual } : p))
    } catch (error: any) {
      alert("Erro:\n" + error.message)
    }
  }

  const handleExcluirProduto = async (produtoId: string) => {
    if (!confirm("Tem certeza que deseja apagar este produto para sempre?")) return
    try {
      const res = await fetch(`${API}/api/v1/produtos/${produtoId}`, await adminFetchOptionsWithToken({ method: "DELETE" }))
      if (!res.ok) throw new Error("Erro ao excluir produto.")
      setProdutos(produtos.filter(p => p.id !== produtoId))
    } catch (error: any) {
      alert("Erro:\n" + error.message)
    }
  }


  // ==============================
  // FUNÇÕES: OPCIONAIS
  // ==============================
  const toggleVinculoProduto = async (grupoId: string) => {
    if (!produtoEditandoId) return
    const ja = vinculosProdutoEdit.includes(grupoId)
    try {
      if (ja) {
        await fetch(`${API}/api/v1/opcionais/desvincular/${produtoEditandoId}/${grupoId}`, await adminFetchOptionsWithToken({ method: 'DELETE' }))
        setVinculosProdutoEdit(prev => prev.filter(id => id !== grupoId))
      } else {
        await fetch(`${API}/api/v1/opcionais/vincular/${produtoEditandoId}/${grupoId}`, await adminFetchOptionsWithToken({ method: 'POST' }))
        setVinculosProdutoEdit(prev => [...prev, grupoId])
      }
    } catch (e) { console.error("Erro ao alterar vínculo:", e) }
  }

  const criarGrupoAdmin = async () => {
    if (!nomeNovoGrupo.trim()) return
    try {
      const res = await fetch(`${API}/api/v1/opcionais/grupos`, await adminFetchOptionsWithToken({
        method: 'POST',
        body: JSON.stringify({ loja_id: lojaId, nome: nomeNovoGrupo, min_escolhas: minEscolhasGrupo, max_escolhas: maxEscolhasGrupo }),
      }))
      if (!res.ok) throw new Error('Erro')
      const dados = await res.json()
      setGruposDaLoja(prev => [...prev, { ...dados.grupo, itens_opcionais: [] }])
      setNomeNovoGrupo(''); setMinEscolhasGrupo(0); setMaxEscolhasGrupo(1)
    } catch { alert('Erro ao criar grupo') }
  }

  const adicionarItemAdmin = async (grupoId: string) => {
    if (!nomeNovoItemOp.trim()) return
    try {
      const res = await fetch(`${API}/api/v1/opcionais/grupos/${grupoId}/itens`,
        await adminFetchOptionsWithToken({ method: 'POST', body: JSON.stringify({ nome: nomeNovoItemOp, preco_adicional: parseFloat(precoNovoItemOp) || 0 }) })
      )
      if (!res.ok) throw new Error('Erro')
      const dados = await res.json()
      setGruposDaLoja(prev => prev.map(g => g.id === grupoId ? { ...g, itens_opcionais: [...(g.itens_opcionais || []), dados.item] } : g))
      setNomeNovoItemOp(''); setPrecoNovoItemOp('')
    } catch { alert('Erro ao adicionar item') }
  }

  const deletarItemAdmin = async (grupoId: string, itemId: string) => {
    try {
      await fetch(`${API}/api/v1/opcionais/itens/${itemId}`, await adminFetchOptionsWithToken({ method: 'DELETE' }))
      setGruposDaLoja(prev => prev.map(g => g.id === grupoId ? { ...g, itens_opcionais: g.itens_opcionais.filter((i: any) => i.id !== itemId) } : g))
    } catch { alert('Erro ao excluir item') }
  }

  const deletarGrupoAdmin = async (grupoId: string) => {
    if (!confirm('Excluir este grupo, seus itens e vínculos com produtos?')) return
    try {
      await fetch(`${API}/api/v1/opcionais/grupos/${grupoId}`, await adminFetchOptionsWithToken({ method: 'DELETE' }))
      setGruposDaLoja(prev => prev.filter(g => g.id !== grupoId))
    } catch { alert('Erro ao excluir grupo') }
  }

  // ==============================
  // RENDERIZAÇÃO DA TELA
  // ==============================
  return (
    <div className="space-y-6 animate-in fade-in duration-500 relative">
      
      {/* HEADER DA LOJA */}
      <div className="flex items-center gap-4 pb-4">
        <Link href="/admin" className="p-2 bg-zinc-900 border border-zinc-800 rounded-xl hover:bg-zinc-800 transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-400"><path d="m15 18-6-6 6-6"/></svg>
        </Link>
        <div className="flex-1">
          {carregandoLoja ? (
            <div className="h-10 w-64 bg-zinc-800 animate-pulse rounded-lg mb-2"></div>
          ) : (
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-lg shrink-0 uppercase" style={{ backgroundColor: loja?.cor_primaria || '#ea580c' }}>
                {loja?.nome?.charAt(0) || 'M'}
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">{loja?.nome || "Loja Desconhecida"}</h2>
            </div>
          )}
          <div className="flex items-center gap-2 text-zinc-600 mt-1 text-sm font-medium">
            <span>Gerencie o cardápio, opcionais e configurações desta loja.</span>
            <span className="bg-zinc-900 text-zinc-600 px-2 py-0.5 rounded-md text-[10px] font-bold border border-zinc-800 font-mono uppercase">ID: {lojaId}</span>
          </div>
        </div>
      </div>

      {/* SISTEMA DE ABAS (TABS) */}
      <div className="flex gap-6 border-b border-zinc-800 mb-6 px-2">
        {[
          { key: 'cardapio', label: 'Cardápio' },
          { key: 'opcionais', label: 'Opcionais' },
          { key: 'clientes', label: 'Clientes' },
          { key: 'config', label: 'Configurações', badge: !lojaAberta },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setAbaAtiva(tab.key as any)}
            className={`pb-3 font-bold transition-all text-sm uppercase tracking-wider flex items-center gap-2 ${
              abaAtiva === tab.key
                ? 'border-b-2 border-orange-500 text-white'
                : 'text-zinc-600 hover:text-zinc-400'
            }`}
          >
            {tab.label}
            {tab.badge && <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>}
          </button>
        ))}
      </div>

      {/* CONTEÚDO DA ABA: CARDÁPIO */}
      {abaAtiva === 'cardapio' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* COLUNA ESQUERDA: CATEGORIAS */}
          <div className="lg:col-span-1 bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col max-h-[600px]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-lg text-zinc-300">Categorias</h3>
              <button onClick={() => setIsModalCategoriaOpen(true)} className="text-white bg-zinc-900 w-8 h-8 rounded-lg flex items-center justify-center font-bold hover:bg-zinc-800 active:scale-95 transition-all shadow-md">+</button>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2">
              {carregandoCategorias ? (
                <div className="text-center py-6 text-zinc-400 text-sm font-bold animate-pulse">Carregando prateleiras...</div>
              ) : categorias.length === 0 ? (
                <div className="text-center py-10 bg-zinc-900/50 border border-dashed border-zinc-700 rounded-xl"><p className="text-sm text-zinc-500 font-medium">Nenhuma categoria criada.</p></div>
              ) : (
                categorias.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between p-3 bg-zinc-800 border border-zinc-700 rounded-xl hover:border-orange-500/50 transition-colors group">
                    <span className="font-bold text-sm text-zinc-700">{cat.nome}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* COLUNA DIREITA: PRODUTOS */}
          <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-lg text-zinc-300">Produtos da Loja</h3>
              <button onClick={abrirModalNovoProduto} className="bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md transition-all active:scale-95 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                Novo Produto
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-3">
               {carregandoProdutos ? (
                <div className="text-center py-10 text-zinc-400 text-sm font-bold animate-pulse">Carregando</div>
              ) : produtos.length === 0 ? (
                <div className="text-center py-16 bg-zinc-900/50 border border-dashed border-zinc-700 rounded-xl">
                  <p className="font-bold text-zinc-700">Cardápio Vazio</p>
                  <p className="text-sm text-zinc-500 mt-1">Clique em "Novo Produto" para começar a vender.</p>
                </div>
              ) : (
                produtos.map((prod) => (
                  <div key={prod.id} className={`flex items-center gap-4 p-4 border border-zinc-800 rounded-2xl transition-all ${prod.ativo ? 'bg-zinc-900 hover:bg-zinc-800/50' : 'bg-zinc-900 opacity-50 grayscale-[50%]'}`}>
                    
                    <div className="w-16 h-16 bg-zinc-800 rounded-xl overflow-hidden shrink-0 flex items-center justify-center">
                      {prod.imagem_url ? (
                        <img src={prod.imagem_url} alt={prod.nome} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-zinc-400 text-xs font-bold">Sem Foto</span>
                      )}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h4 className={`font-bold ${prod.ativo ? 'text-white' : 'text-zinc-600 line-through'}`}>{prod.nome}</h4>
                        <span className="font-extrabold text-[var(--brand-primary,#ea580c)]">
                          R$ {Number(prod.preco_venda).toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 line-clamp-1 mt-1">{prod.descricao}</p>
                      <span className="inline-block mt-2 px-2 py-0.5 bg-zinc-800 text-zinc-400 text-[10px] font-bold rounded uppercase tracking-wider">
                        {categorias.find(c => c.id === prod.categoria_id)?.nome || 'Sem Categoria'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 border-l border-zinc-800 pl-4 ml-2">
                      <button onClick={() => abrirModalEditarProduto(prod)} className="p-2 bg-blue-50 hover:bg-blue-100 rounded-lg text-blue-600 transition-colors" title="Editar Produto">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                      </button>
                      <button onClick={() => handleToggleStatus(prod.id, prod.ativo)} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-zinc-400 transition-colors" title={prod.ativo ? "Ocultar" : "Mostrar"}>
                        {prod.ativo ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
                        )}
                      </button>
                      <button onClick={() => handleExcluirProduto(prod.id)} className="p-2 bg-red-50 hover:bg-red-100 rounded-lg text-red-600 transition-colors" title="Excluir">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>

                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO DA ABA: OPCIONAIS */}
      {abaAtiva === 'opcionais' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-4xl animate-in fade-in zoom-in-95 duration-200">
          <div className="mb-6">
            <h3 className="font-bold text-xl text-white">Grupos de Opcionais</h3>
            <p className="text-sm text-zinc-500 mt-1">Crie grupos (ex: Adicionais, Tamanho, Molhos) e adicione itens. Depois vincule aos produtos na aba Cardápio.</p>
          </div>

          {/* Criar novo grupo */}
          <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-4 mb-6 space-y-3">
            <p className="text-xs font-black text-zinc-600 uppercase tracking-wider">Novo Grupo</p>
            <div className="flex gap-3 flex-wrap">
              <input type="text" placeholder="Nome do grupo" value={nomeNovoGrupo} onChange={e => setNomeNovoGrupo(e.target.value)}
                className="flex-1 min-w-[200px] bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-white text-sm font-medium focus:outline-none focus:border-orange-500/50" />
              <div className="flex items-center gap-2">
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase block">Mín</label>
                  <input type="number" min={0} value={minEscolhasGrupo} onChange={e => setMinEscolhasGrupo(Number(e.target.value))}
                    className="w-16 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-2 text-white text-sm text-center focus:outline-none" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase block">Máx</label>
                  <input type="number" min={1} value={maxEscolhasGrupo} onChange={e => setMaxEscolhasGrupo(Number(e.target.value))}
                    className="w-16 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-2 text-white text-sm text-center focus:outline-none" />
                </div>
              </div>
              <button onClick={criarGrupoAdmin} disabled={!nomeNovoGrupo.trim()}
                className="bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all self-end">
                + Criar Grupo
              </button>
            </div>
          </div>

          {/* Lista de grupos */}
          <div className="space-y-3">
            {gruposDaLoja.length === 0 ? (
              <div className="text-center py-16 bg-zinc-900/50 border border-dashed border-zinc-700 rounded-xl">
                <p className="font-bold text-zinc-700">Nenhum grupo criado.</p>
                <p className="text-sm text-zinc-500 mt-1">Crie um grupo acima para começar.</p>
              </div>
            ) : gruposDaLoja.map(grupo => (
              <div key={grupo.id} className="border border-zinc-800 rounded-xl overflow-hidden">
                <div
                  className="flex items-center justify-between px-5 py-3.5 bg-zinc-900 cursor-pointer hover:bg-zinc-800 transition-colors"
                  onClick={() => setGrupoExpandido(grupoExpandido === grupo.id ? null : grupo.id)}
                >
                  <div className="flex items-center gap-3">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                      className={`text-zinc-400 transition-transform ${grupoExpandido === grupo.id ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                    <span className="font-bold text-white">{grupo.nome}</span>
                    <span className="text-[10px] bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded-full font-bold">
                      Escolha {grupo.min_escolhas}-{grupo.max_escolhas} • {grupo.itens_opcionais?.length || 0} itens
                    </span>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); deletarGrupoAdmin(grupo.id); }}
                    className="p-1.5 hover:bg-red-100 rounded-lg text-red-500 transition-colors" title="Excluir grupo">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                  </button>
                </div>

                {grupoExpandido === grupo.id && (
                  <div className="border-t border-zinc-800 p-4 space-y-2 bg-zinc-900">
                    {(grupo.itens_opcionais || []).map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between py-2 px-3 bg-zinc-800 rounded-lg">
                        <div>
                          <span className="text-sm text-zinc-300 font-medium">{item.nome}</span>
                          {item.preco_adicional > 0 && (
                            <span className="text-xs text-green-600 font-bold ml-2">+ R$ {Number(item.preco_adicional).toFixed(2)}</span>
                          )}
                        </div>
                        <button onClick={() => deletarItemAdmin(grupo.id, item.id)}
                          className="p-1 hover:bg-red-100 rounded text-red-500 transition-colors text-xs font-bold">
                          Remover
                        </button>
                      </div>
                    ))}

                    <div className="flex gap-2 pt-2 border-t border-zinc-800">
                      <input type="text" placeholder="Nome do item" value={nomeNovoItemOp} onChange={e => setNomeNovoItemOp(e.target.value)}
                        className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500/50" />
                      <input type="number" step="0.01" placeholder="Preço" value={precoNovoItemOp} onChange={e => setPrecoNovoItemOp(e.target.value)}
                        className="w-24 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none" />
                      <button onClick={() => adicionarItemAdmin(grupo.id)} disabled={!nomeNovoItemOp.trim()}
                        className="bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm font-bold transition-all">
                        + Adicionar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTEÚDO DA ABA: CLIENTES */}
      {abaAtiva === 'clientes' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-4xl animate-in fade-in zoom-in-95 duration-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className="font-bold text-xl text-white">Clientes da Loja</h3>
              <p className="text-sm text-zinc-500 mt-1">{clientesDaLoja.length} cliente{clientesDaLoja.length !== 1 ? 's' : ''} cadastrado{clientesDaLoja.length !== 1 ? 's' : ''}</p>
            </div>
            <input
              type="text"
              placeholder="Buscar por nome ou WhatsApp..."
              value={buscaCliente}
              onChange={e => setBuscaCliente(e.target.value)}
              className="w-full sm:w-64 bg-zinc-800 border border-zinc-700 text-white text-sm font-medium rounded-xl px-4 py-2.5 outline-none focus:border-orange-500/50 transition-colors"
            />
          </div>

          {carregandoClientes ? (
            <div className="text-center py-16 text-zinc-400 text-sm font-bold animate-pulse">Carregando clientes...</div>
          ) : clientesFiltrados.length === 0 ? (
            <div className="text-center py-16 bg-zinc-900/50 border border-dashed border-zinc-700 rounded-xl">
              <p className="font-bold text-zinc-700">Nenhum cliente encontrado.</p>
              <p className="text-sm text-zinc-500 mt-1">Os clientes aparecem aqui quando fazem pedidos.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {clientesFiltrados.map(cliente => (
                <div key={cliente.id} className="flex items-center justify-between p-4 bg-zinc-800 border border-zinc-700 rounded-xl hover:border-zinc-600 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-zinc-800 rounded-full flex items-center justify-center font-black text-sm text-zinc-400 uppercase">
                      {cliente.nome?.charAt(0) || '?'}
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm">{cliente.nome}</p>
                      <a
                        href={`https://wa.me/55${cliente.whatsapp?.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-green-600 hover:text-green-700 font-medium transition-colors"
                      >
                        {cliente.whatsapp}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <p className="text-[10px] text-zinc-400 font-bold uppercase">Pedidos</p>
                      <p className="font-bold text-white text-sm">{cliente.quantidade_pedidos || 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400 font-bold uppercase">Total</p>
                      <p className="font-bold text-green-600 text-sm">R$ {Number(cliente.total_gasto || 0).toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONTEÚDO DA ABA: CONFIGURAÇÕES DA LOJA */}
      {abaAtiva === 'config' && (
        <form onSubmit={handleSalvarConfiguracoes} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-3xl animate-in fade-in zoom-in-95 duration-200">
          <div className="mb-8 flex items-center justify-between border-b border-zinc-800 pb-6">
            <div>
              <h3 className="font-bold text-xl text-white">Status da Loja</h3>
              <p className="text-sm text-zinc-500 mt-1">Abra ou feche a sua vitrine de vendas instantaneamente.</p>
            </div>
            
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={lojaAberta} onChange={(e) => setLojaAberta(e.target.checked)} />
              <div className="w-14 h-7 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-green-500"></div>
              <span className={`ml-3 text-sm font-bold ${lojaAberta ? 'text-green-600' : 'text-red-600'}`}>
                {lojaAberta ? 'LOJA ABERTA' : 'LOJA FECHADA'}
              </span>
            </label>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-zinc-300 mb-2">Horário de Funcionamento (Aparece na Vitrine)</label>
              <input
                type="text"
                placeholder="Ex: Ter a Dom - 18:00 às 23:30"
                className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors"
                value={horarioFuncionamento}
                onChange={(e) => setHorarioFuncionamento(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-zinc-300 mb-2">Cidade de Atendimento</label>
              <input
                type="text"
                placeholder="Ex: São Paulo, Belo Horizonte..."
                className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors"
                value={cidadeAtendimento}
                onChange={(e) => setCidadeAtendimento(e.target.value)}
              />
              <p className="text-xs text-zinc-600 mt-2">Bloqueia pedidos de CEPs fora desta cidade no checkout.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div className="border border-zinc-700 rounded-xl p-4 bg-zinc-800">
                <label className="block text-sm font-bold text-zinc-300 mb-2">Logo da Marca (Quadrada)</label>
                {loja?.logo_url && !logoArquivo && (
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-zinc-600 mb-3">
                    <img src={loja.logo_url} alt="Logo Atual" className="w-full h-full object-cover" />
                  </div>
                )}
                <input 
                  type="file" accept="image/jpeg, image/png, image/webp"
                  className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-zinc-700 file:text-zinc-300 hover:file:bg-zinc-600 cursor-pointer" 
                  onChange={(e) => { if (e.target.files && e.target.files[0]) setLogoArquivo(e.target.files[0]) }} 
                />
              </div>

              <div className="border border-zinc-700 rounded-xl p-4 bg-zinc-800">
                <label className="block text-sm font-bold text-zinc-300 mb-2">Banner da Vitrine (Retangular)</label>
                {loja?.banner_url && !bannerArquivo && (
                  <div className="w-full h-16 rounded-lg overflow-hidden border-2 border-zinc-600 mb-3">
                    <img src={loja.banner_url} alt="Banner Atual" className="w-full h-full object-cover grayscale-[30%]" />
                  </div>
                )}
                <input 
                  type="file" accept="image/jpeg, image/png, image/webp"
                  className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-zinc-700 file:text-zinc-300 hover:file:bg-zinc-600 cursor-pointer" 
                  onChange={(e) => { if (e.target.files && e.target.files[0]) setBannerArquivo(e.target.files[0]) }} 
                />
              </div>
            </div>
          </div>

          {/* PIN DE SEGURANÇA */}
          <div className="mt-8 pt-6 border-t border-zinc-800">
            <h3 className="text-lg font-black text-white mb-4">PIN de Segurança</h3>
            <div className="border border-zinc-700 rounded-xl p-4 bg-zinc-800">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-zinc-300">PIN da Cozinha / Financeiro</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    {loja?.pin_cozinha
                      ? `Configurado (${loja.pin_cozinha.length} dígitos)`
                      : 'Não configurado'}
                  </p>
                </div>
                {loja?.pin_cozinha && (
                  <button
                    type="button"
                    onClick={handleResetarPin}
                    disabled={resetandoPin}
                    className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${resetandoPin ? 'bg-zinc-700 text-zinc-500 cursor-wait' : 'bg-red-600/20 text-red-400 hover:bg-red-600/30 border border-red-500/30'}`}
                  >
                    {resetandoPin ? 'Resetando...' : 'Resetar PIN'}
                  </button>
                )}
              </div>
              {!loja?.pin_cozinha && (
                <p className="text-xs text-amber-400/80 mt-2">O lojista ainda não configurou um PIN. Ele pode fazer isso em Configurações do painel.</p>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-zinc-800 flex justify-end">
            <button
              type="submit"
              disabled={salvandoConfig}
              className={`px-8 text-white font-extrabold py-3 rounded-xl transition-colors ${salvandoConfig ? 'bg-zinc-700 cursor-wait' : 'bg-orange-600 hover:bg-orange-500 active:scale-95'}`}
            >
              {salvandoConfig ? 'Salvando...' : 'Salvar Configurações'}
            </button>
          </div>
        </form>
      )}

      {/* CONFIGURAÇÃO DE LAYOUT — admin only */}
      {abaAtiva === 'config' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-3xl mt-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="mb-6 pb-6 border-b border-zinc-800">
            <h3 className="font-bold text-xl text-white">Formato da Loja</h3>
            <p className="text-sm text-zinc-500 mt-1">Controla como a vitrine é exibida para os clientes. Configurado pelo admin do sistema.</p>
          </div>

          {/* TIPO DE LAYOUT */}
          <div className="mb-6">
            <label className="block text-sm font-bold text-zinc-300 mb-3">Tipo de Layout</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLayoutType('cardapio')}
                className={`p-4 rounded-xl border-2 text-left transition-all ${layoutType === 'cardapio' ? 'border-orange-500 bg-orange-500/10' : 'border-zinc-700 bg-zinc-800 hover:border-zinc-600'}`}
              >
                <p className="font-bold text-white text-sm">Cardápio Digital</p>
                <p className="text-xs text-zinc-400 mt-1">Menu com categorias, carrinho e entrega. Ideal para restaurantes.</p>
              </button>
              <button
                type="button"
                onClick={() => setLayoutType('landing_page')}
                className={`p-4 rounded-xl border-2 text-left transition-all ${layoutType === 'landing_page' ? 'border-orange-500 bg-orange-500/10' : 'border-zinc-700 bg-zinc-800 hover:border-zinc-600'}`}
              >
                <p className="font-bold text-white text-sm">Landing Page + Agendamento</p>
                <p className="text-xs text-zinc-400 mt-1">Vitrine com seleção de produtos e agendamento por data/horário.</p>
              </button>
            </div>
          </div>

          {/* CONFIGURAÇÃO DE AGENDAMENTO (só para landing_page) */}
          {layoutType === 'landing_page' && (
            <div className="space-y-6 border-t border-zinc-800 pt-6">
              <div>
                <label className="block text-sm font-bold text-zinc-300 mb-3">Modo de Agendamento</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSchedulingMode('hourly')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${schedulingMode === 'hourly' ? 'border-orange-500 bg-orange-500/10' : 'border-zinc-700 bg-zinc-800 hover:border-zinc-600'}`}
                  >
                    <p className="font-bold text-white text-sm">Por Horário</p>
                    <p className="text-xs text-zinc-400 mt-1">Slots de hora em hora dentro de um intervalo.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchedulingMode('period')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${schedulingMode === 'period' ? 'border-orange-500 bg-orange-500/10' : 'border-zinc-700 bg-zinc-800 hover:border-zinc-600'}`}
                  >
                    <p className="font-bold text-white text-sm">Por Período</p>
                    <p className="text-xs text-zinc-400 mt-1">Períodos como Manhã, Tarde, Noite.</p>
                  </button>
                </div>
              </div>

              {/* Configuração: Horário */}
              {schedulingMode === 'hourly' && (
                <div className="bg-zinc-800 rounded-xl p-4 space-y-4">
                  <p className="text-sm font-bold text-zinc-300">Intervalo de Horários</p>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 mb-2">Início</label>
                      <input
                        type="time"
                        value={schedulingHoraMin}
                        onChange={e => setSchedulingHoraMin(e.target.value)}
                        className="w-full bg-zinc-700 border border-zinc-600 text-white font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 mb-2">Fim</label>
                      <input
                        type="time"
                        value={schedulingHoraMax}
                        onChange={e => setSchedulingHoraMax(e.target.value)}
                        className="w-full bg-zinc-700 border border-zinc-600 text-white font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 mb-2">Intervalo (min)</label>
                      <input
                        type="number"
                        min="15"
                        max="240"
                        value={schedulingIntervalo}
                        onChange={e => setSchedulingIntervalo(e.target.value)}
                        className="w-full bg-zinc-700 border border-zinc-600 text-white font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Configuração: Períodos */}
              {schedulingMode === 'period' && (
                <div className="bg-zinc-800 rounded-xl p-4 space-y-3">
                  <p className="text-sm font-bold text-zinc-300">Períodos Disponíveis</p>
                  {schedulingPeriodos.map((periodo, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Código (ex: manha)"
                        value={periodo.valor}
                        onChange={e => handlePeriodoChange(idx, 'valor', e.target.value)}
                        className="bg-zinc-700 border border-zinc-600 text-white text-sm font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                      <input
                        type="text"
                        placeholder="Label (ex: Manhã)"
                        value={periodo.label}
                        onChange={e => handlePeriodoChange(idx, 'label', e.target.value)}
                        className="bg-zinc-700 border border-zinc-600 text-white text-sm font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                      <input
                        type="text"
                        placeholder="Horário (ex: 08h–12h)"
                        value={periodo.horario}
                        onChange={e => handlePeriodoChange(idx, 'horario', e.target.value)}
                        className="bg-zinc-700 border border-zinc-600 text-white text-sm font-medium rounded-lg px-3 py-2 outline-none focus:border-orange-500/50"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoverPeriodo(idx)}
                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-400/10 rounded-lg transition-colors"
                        title="Remover período"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAdicionarPeriodo}
                    className="mt-2 text-sm font-bold text-orange-400 hover:text-orange-300 transition-colors"
                  >
                    + Adicionar período
                  </button>
                </div>
              )}

              {/* Máximo de pedidos por slot */}
              <div>
                <label className="block text-sm font-bold text-zinc-300 mb-2">
                  Máximo de pedidos por {schedulingMode === 'hourly' ? 'horário' : 'período'}
                </label>
                <input
                  type="number"
                  min="1"
                  value={schedulingMaxOrders}
                  onChange={e => setSchedulingMaxOrders(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors"
                />
                <p className="text-xs text-zinc-600 mt-2">Slots lotados ficam indisponíveis automaticamente no checkout.</p>
              </div>
            </div>
          )}

          {/* BOTÃO SALVAR LAYOUT */}
          <div className="mt-8 pt-6 border-t border-zinc-800 flex items-center justify-between gap-4">
            {msgLayout && (
              <p className={`text-sm font-bold ${msgLayout.startsWith('✅') ? 'text-green-400' : 'text-red-400'}`}>
                {msgLayout}
              </p>
            )}
            <button
              type="button"
              onClick={handleSalvarLayout}
              disabled={salvandoLayout}
              className={`ml-auto px-8 text-white font-extrabold py-3 rounded-xl transition-colors ${salvandoLayout ? 'bg-zinc-700 cursor-wait' : 'bg-orange-600 hover:bg-orange-500 active:scale-95'}`}
            >
              {salvandoLayout ? 'Salvando...' : 'Salvar Layout'}
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE CATEGORIA */}
      {isModalCategoriaOpen && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4"><div className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-2xl overflow-hidden flex flex-col"><div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center"><h3 className="font-black text-lg text-white">Nova Categoria</h3><button onClick={() => setIsModalCategoriaOpen(false)} className="text-zinc-400 hover:text-zinc-300 transition-colors"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div><form onSubmit={handleCriarCategoria} className="p-6 space-y-4"><div><label className="block text-sm font-bold text-zinc-300 mb-2">Nome</label><input type="text" required autoFocus placeholder="Ex: Hambúrgueres, Bebidas..." className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-all" value={nomeCategoria} onChange={(e) => setNomeCategoria(e.target.value)} /></div><button type="submit" disabled={criandoCategoria} className="w-full text-white font-extrabold py-3 rounded-xl transition-colors bg-orange-600 hover:bg-orange-500 active:scale-95">{criandoCategoria ? 'Salvando...' : 'Adicionar Categoria'}</button></form></div></div>
      )}

      {/* MODAL DE PRODUTO */}
      {isModalProdutoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 animate-in fade-in duration-200 p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-lg rounded-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900">
              <h3 className="font-black text-lg text-white">{produtoEditandoId ? 'Editar Produto' : 'Novo Produto'}</h3>
              <button onClick={() => setIsModalProdutoOpen(false)} className="text-zinc-400 hover:text-zinc-300 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
            
            <form onSubmit={handleSalvarProduto} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Nome do Produto</label>
                  <input type="text" required placeholder="Ex: X-Bacon Mon Menu" className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors" value={nomeProduto} onChange={(e) => setNomeProduto(e.target.value)} />
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Custo de Produção (R$)</label>
                  <input type="number" step="0.01" placeholder="Ex: 12.50" className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors" value={precoCusto} onChange={(e) => setPrecoCusto(e.target.value)} />
                </div>

                <div>
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Preço de Venda (R$)</label>
                  <input type="number" step="0.01" required placeholder="Ex: 35.90" className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors" value={precoProduto} onChange={(e) => setPrecoProduto(e.target.value)} />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Categoria</label>
                  <select 
                    required 
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors appearance-none"
                    value={categoriaSelecionada}
                    onChange={(e) => setCategoriaSelecionada(e.target.value)}
                  >
                    {categorias.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.nome}</option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Descrição (Ingredientes)</label>
                  <textarea rows={2} placeholder="Pão brioche, blend 160g, duplo queijo..." className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors resize-none" value={descricaoProduto} onChange={(e) => setDescricaoProduto(e.target.value)} />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Foto do Produto {produtoEditandoId && "(Deixe vazio para manter a atual)"}</label>
                  <input 
                    type="file" 
                    accept="image/jpeg, image/png, image/webp"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-[var(--brand-primary,#ea580c)] file:text-white hover:file:bg-orange-700 cursor-pointer" 
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setArquivoImagem(e.target.files[0])
                      }
                    }} 
                  />
                </div>
              </div>

              {/* Prazo de produção */}
              {loja?.store_layout_type === 'landing_page' && (
                <div>
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Prazo de Produção (dias)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Vazio = pronta entrega"
                    className="w-full bg-zinc-800 border border-zinc-700 text-white font-medium rounded-xl px-4 py-3 outline-none focus:border-orange-500/50 transition-colors"
                    value={prazoProduto}
                    onChange={(e) => setPrazoProduto(e.target.value)}
                  />
                  <p className="text-xs text-zinc-600 mt-1.5">
                    {prazoProduto && parseInt(prazoProduto) > 0
                      ? `Cliente verá: "Prazo: ${prazoProduto} dia${parseInt(prazoProduto) > 1 ? 's' : ''} útil${parseInt(prazoProduto) > 1 ? 'eis' : ''}" e só poderá agendar a partir desse prazo.`
                      : 'Deixe vazio para produtos disponíveis imediatamente.'}
                  </p>
                </div>
              )}

              {/* Opcionais vinculados */}
              {produtoEditandoId && gruposDaLoja.length > 0 && (
                <div className="border-t border-zinc-800 pt-4 mt-2">
                  <label className="block text-sm font-bold text-zinc-300 mb-2">Grupos de Opcionais Vinculados</label>
                  <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-3 max-h-40 overflow-y-auto space-y-1">
                    {gruposDaLoja.map(grupo => (
                      <label key={grupo.id} className="flex items-center justify-between p-2 hover:bg-zinc-700 rounded-lg cursor-pointer transition-colors">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={vinculosProdutoEdit.includes(grupo.id)}
                            onChange={() => toggleVinculoProduto(grupo.id)}
                            className="w-4 h-4 rounded border-zinc-600 text-orange-500 focus:ring-orange-500/30"
                          />
                          <span className="text-sm font-medium text-zinc-300">{grupo.nome}</span>
                          <span className="text-[10px] text-zinc-500">({grupo.min_escolhas}-{grupo.max_escolhas})</span>
                        </div>
                        <span className="text-[10px] text-zinc-400 font-bold">{grupo.itens_opcionais?.length || 0} itens</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-1.5">Gerencie os grupos na aba "Opcionais".</p>
                </div>
              )}

              <button
                type="submit"
                disabled={salvandoProduto}
                className={`w-full text-white font-extrabold py-4 rounded-xl transition-all mt-4 ${salvandoProduto ? 'bg-zinc-700 cursor-wait' : 'bg-zinc-900 hover:bg-zinc-800 active:scale-95 shadow-lg'}`}
              >
                {salvandoProduto ? 'Processando...' : (produtoEditandoId ? 'Atualizar Produto' : 'Cadastrar Produto')}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}