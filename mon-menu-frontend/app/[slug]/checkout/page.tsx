"use client"

export const runtime = 'edge'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { useCartStore } from '../../../store/cart'
import {
  ChevronLeft, MapPin, Store, CreditCard, Banknote,
  QrCode, CheckCircle2, ShieldCheck,
  User, Phone, Info, ShoppingBag, ChevronDown, Copy, Check, Loader2,
  Clock, AlertTriangle
} from 'lucide-react'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'

interface BairroEntrega { nome: string; taxa: number }

interface EnderecoSalvo {
  cep: string; rua: string; numero: string; bairro: string; complemento: string; cidade: string
}

const _storageKey = (phone: string) => `monmenu_end_${phone.replace(/\D/g, '')}`

function carregarEnderecosSalvos(phone: string): EnderecoSalvo[] {
  try { return JSON.parse(localStorage.getItem(_storageKey(phone)) || '[]') } catch { return [] }
}

function salvarEnderecoLocal(phone: string, end: EnderecoSalvo) {
  try {
    const lista = carregarEnderecosSalvos(phone)
    const sem = lista.filter(e => !(e.cep === end.cep && e.rua === end.rua && e.numero === end.numero))
    localStorage.setItem(_storageKey(phone), JSON.stringify([end, ...sem].slice(0, 3)))
  } catch {}
}

function mapMpStatusDetail(detail: string): string {
  const map: Record<string, string> = {
    cc_rejected_bad_filled_card_number: 'Número do cartão inválido.',
    cc_rejected_bad_filled_date: 'Data de validade inválida.',
    cc_rejected_bad_filled_other: 'Dados do cartão inválidos.',
    cc_rejected_bad_filled_security_code: 'Código de segurança inválido.',
    cc_rejected_blacklist: 'Cartão não autorizado.',
    cc_rejected_call_for_authorize: 'Ligue para a operadora do cartão para autorizar.',
    cc_rejected_card_disabled: 'Cartão desabilitado. Ligue para a operadora.',
    cc_rejected_duplicated_payment: 'Pagamento duplicado. Já existe uma transação com esse valor.',
    cc_rejected_high_risk: 'Pagamento recusado por segurança.',
    cc_rejected_insufficient_amount: 'Saldo insuficiente.',
    cc_rejected_max_attempts: 'Limite de tentativas excedido. Tente outro cartão.',
    cc_rejected_other_reason: 'Pagamento recusado. Tente outro cartão.',
  }
  return map[detail] || 'Pagamento recusado. Tente outro cartão ou outro método de pagamento.'
}

export default function Checkout() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const { itens, valorTotal, limparCarrinho } = useCartStore()

  const [loja, setLoja] = useState<any>(null)
  const [carregandoLoja, setCarregandoLoja] = useState(true)

  const [etapa, setEtapa] = useState<1 | 2>(1)
  const [enviando, setEnviando] = useState(false)
  const [pedidoFinalizado, setPedidoFinalizado] = useState(false)
  const [codigoPedido, setCodigoPedido] = useState('')
  const [pedidoIdFinalizado, setPedidoIdFinalizado] = useState<string | null>(null)

  // Etapa 1 — dados do cliente
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')

  // Etapa 2 — entrega
  const [tipoEntrega, setTipoEntrega] = useState<'entrega' | 'retirada'>('entrega')
  const [cep, setCep] = useState('')
  const [cepCidade, setCepCidade] = useState('')
  const [cepErro, setCepErro] = useState<string | null>(null)
  const [cepCarregando, setCepCarregando] = useState(false)
  const [rua, setRua] = useState('')
  const [numero, setNumero] = useState('')
  const [bairroSelecionado, setBairroSelecionado] = useState<BairroEntrega | null>(null)
  const [bairroLivre, setBairroLivre] = useState('') // fallback quando FIXA
  const [complemento, setComplemento] = useState('')
  const [enderecosSalvos, setEnderecosSalvos] = useState<EnderecoSalvo[]>([])

  // Etapa 2 — pagamento
  const [momentoPagamento, setMomentoPagamento] = useState<'online' | 'entrega'>('entrega')
  const [metodoPagamento, setMetodoPagamento] = useState('Cartão de Crédito')
  const [precisaTroco, setPrecisaTroco] = useState<'nao' | 'sim' | null>(null)
  const [trocoPara, setTrocoPara] = useState('')

  // Online payment states
  const [pixData, setPixData] = useState<{ qr_code: string; qr_code_base64: string; payment_id: number; expiracao: string } | null>(null)
  const [pedidoIdOnline, setPedidoIdOnline] = useState<string | null>(null)
  const [copiouPix, setCopiouPix] = useState(false)
  const [aguardandoPix, setAguardandoPix] = useState(false)
  const [pixTimer, setPixTimer] = useState(360) // 6 minutos em segundos
  const [pixExpirado, setPixExpirado] = useState(false)
  const [pixAprovado, setPixAprovado] = useState(false)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Agendamento — para lojas landing_page
  const [dataAgendamento, setDataAgendamento] = useState('')
  const [slotSelecionado, setSlotSelecionado] = useState('')
  const [slots, setSlots] = useState<{ valor: string; label: string; horario: string; vagas_restantes: number; disponivel: boolean }[]>([])
  const [carregandoSlots, setCarregandoSlots] = useState(false)

  // Forma de pagamento — vitrine_digital (retirada)
  const [metodoVD, setMetodoVD] = useState('Pix')

  // Card (Checkout Bricks) states
  const [showCardForm, setShowCardForm] = useState(false)
  const [cardApproved, setCardApproved] = useState(false)
  const [brickReady, setBrickReady] = useState(false)
  const brickControllerRef = useRef<any>(null)
  const totalPedidoRef = useRef<number>(0)

  // Configurações de entrega da loja
  const tipoTaxa: string = loja?.tipo_taxa_entrega || 'FIXA'
  const taxaFixa: number = Number(loja?.taxa_entrega_fixa || 0)
  const bairros: BairroEntrega[] = loja?.bairros_entrega || []

  const taxaEntrega = useMemo(() => {
    if (tipoEntrega === 'retirada') return 0
    if (tipoTaxa === 'BAIRROS') return bairroSelecionado?.taxa ?? 0
    return taxaFixa
  }, [tipoEntrega, tipoTaxa, bairroSelecionado, taxaFixa])

  const totalFinal = useMemo(() => valorTotal() + taxaEntrega, [valorTotal, taxaEntrega])

  // Tipo de loja
  const isLandingPage = loja?.store_layout_type === 'landing_page'
  const isVitrineDigital = loja?.store_layout_type === 'vitrine_digital'
  const prazoMax = Math.max(0, ...itens.map((i: any) => i.prazo_producao_dias ?? 0))
  const dataMinAgendamento = (() => {
    const d = new Date()
    d.setDate(d.getDate() + prazoMax)
    return d.toISOString().split('T')[0]
  })()

  useEffect(() => {
    if (!isLandingPage || !dataAgendamento || !loja?.id) return
    setSlots([])
    setSlotSelecionado('')
    setCarregandoSlots(true)
    fetch(`${API}/api/v1/agendamentos/slots/${loja.id}?data=${dataAgendamento}`)
      .then(r => (r.ok ? r.json() : []))
      .then(d => setSlots(Array.isArray(d) ? d : []))
      .catch(() => setSlots([]))
      .finally(() => setCarregandoSlots(false))
  }, [dataAgendamento, loja?.id, isLandingPage]) // eslint-disable-line react-hooks/exhaustive-deps

  // Validações
  const handleTelefoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '').slice(0, 11)
    let fmt = val
    if (val.length > 2) fmt = `(${val.slice(0, 2)}) ${val.slice(2)}`
    if (val.length > 7) fmt = `(${val.slice(0, 2)}) ${val.slice(2, 7)}-${val.slice(7)}`
    setTelefone(fmt)
  }

  const isNomeValido = () => nome.trim().split(/\s+/).filter(p => p.length >= 2).length >= 2
  const isTelefoneValido = () => telefone.replace(/\D/g, '').length === 11
  const isBairroValido = () => {
    if (tipoEntrega === 'retirada') return true
    if (tipoTaxa === 'BAIRROS') return !!bairroSelecionado
    return !!bairroLivre.trim()
  }

  const avancarParaPagamento = () => {
    if (!isNomeValido() || !isTelefoneValido()) return
    setEnderecosSalvos(carregarEnderecosSalvos(telefone))
    setEtapa(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const aplicarEnderecoSalvo = (end: EnderecoSalvo) => {
    setCep(end.cep)
    setRua(end.rua)
    setNumero(end.numero)
    setComplemento(end.complemento)
    setCepCidade(end.cidade)
    setCepErro(null)
    // Tenta auto-selecionar bairro no dropdown BAIRROS
    if (tipoTaxa === 'BAIRROS') {
      const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
      const match = bairros.find(b => norm(b.nome) === norm(end.bairro))
      if (match) setBairroSelecionado(match)
    } else {
      setBairroLivre(end.bairro)
    }
  }

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nums = e.target.value.replace(/\D/g, '').slice(0, 8)
    const fmt = nums.length > 5 ? `${nums.slice(0, 5)}-${nums.slice(5)}` : nums
    setCep(fmt)
    setCepErro(null)
    setCepCidade('')
    if (nums.length === 8) buscarCep(nums)
  }

  const buscarCep = async (cepNumeros: string) => {
    setCepCarregando(true)
    setCepErro(null)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cepNumeros}/json/`)
      if (!res.ok) { setCepErro('CEP não encontrado.'); return }
      const data = await res.json()
      if (data.erro) { setCepErro('CEP não encontrado.'); return }

      const normalizar = (s: string) =>
        s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

      const cidadeAtendimentoRaw = loja?.cidade_atendimento
      let cidadesPermitidas: string[] = []
      if (cidadeAtendimentoRaw) {
        try {
          const parsed = JSON.parse(cidadeAtendimentoRaw)
          cidadesPermitidas = Array.isArray(parsed) ? parsed : [cidadeAtendimentoRaw]
        } catch {
          cidadesPermitidas = [cidadeAtendimentoRaw]
        }
      }
      if (cidadesPermitidas.length > 0 && !cidadesPermitidas.some(c => normalizar(data.localidade) === normalizar(c))) {
        setCepErro(`Nossa loja não atende em ${data.localidade}. Atendemos em: ${cidadesPermitidas.join(', ')}. 😕`)
        setCepCidade('')
      } else {
        setCepCidade(data.localidade)
        if (!rua && data.logradouro) setRua(data.logradouro)
        // Auto-preenche bairro a partir do CEP
        if (data.bairro) {
          const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
          if (tipoTaxa === 'BAIRROS') {
            const match = bairros.find(b => norm(b.nome) === norm(data.bairro))
            if (match) setBairroSelecionado(match)
          } else if (!bairroLivre) {
            setBairroLivre(data.bairro)
          }
        }
      }
    } catch {
      setCepErro('Erro ao verificar CEP. Tente novamente.')
    } finally {
      setCepCarregando(false)
    }
  }

  // Busca loja
  useEffect(() => {
    async function buscarLoja() {
      try {
        if (itens.length === 0 && !pedidoFinalizado && !pedidoIdOnline && !showCardForm) { router.push(`/${slug}`); return }
        const res = await fetch(`${API}/api/v1/lojas/slug/${slug}`)
        if (res.ok) {
          const data = await res.json()
          setLoja(data)
          // Se pagamento online desativado, força modo entrega
          if (data.pagamento_online_ativo === false) {
            setMomentoPagamento('entrega')
          }
          // Pré-seleciona o primeiro bairro se modo BAIRROS
          if (data.tipo_taxa_entrega === 'BAIRROS' && data.bairros_entrega?.length > 0) {
            setBairroSelecionado(data.bairros_entrega[0])
          }
        }
      } catch { /* silent */ } finally { setCarregandoLoja(false) }
    }
    buscarLoja()
  }, [slug, itens.length, pedidoFinalizado, router])

  useEffect(() => {
    const metodosOnline = ['PIX', 'Cartão de Crédito', 'Cartão de Débito']
    const metodosEntrega = ['Cartão de Crédito', 'Cartão de Débito', 'Dinheiro']
    if (momentoPagamento === 'online' && !metodosOnline.includes(metodoPagamento)) setMetodoPagamento('PIX')
    if (momentoPagamento === 'entrega' && !metodosEntrega.includes(metodoPagamento)) setMetodoPagamento('Cartão de Crédito')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [momentoPagamento])

  // ── Pix: cleanup de intervals ao desmontar ──────────────────────────────────
  const pararPollingETimer = useCallback(() => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
  }, [])

  useEffect(() => { return () => pararPollingETimer() }, [pararPollingETimer])

  // ── Pix: auto-polling de 3s + timer regressivo ─────────────────────────────
  useEffect(() => {
    if (!pixData || !pedidoIdOnline || pixAprovado || pixExpirado) return

    // Timer regressivo (1s)
    timerRef.current = setInterval(() => {
      setPixTimer(prev => {
        if (prev <= 1) {
          pararPollingETimer()
          setPixExpirado(true)
          // Cancela o pedido no backend — cliente deve refazer o pedido
          if (pedidoIdOnline) {
            fetch(`${API}/api/v1/pedidos/${pedidoIdOnline}/cancelar-pix-falho`, { method: 'DELETE' }).catch(() => {})
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    // Polling de status (3s)
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API}/api/v1/pagamento/status/${pedidoIdOnline}`)
        if (!res.ok) return
        const s = await res.json()
        if (s.status_pagamento === 'aprovado') {
          pararPollingETimer()
          setPixAprovado(true)
        }
      } catch { /* silencioso — retry no próximo tick */ }
    }, 3000)

    return () => pararPollingETimer()
  }, [pixData, pedidoIdOnline, pixAprovado, pixExpirado, pararPollingETimer])

  // ── Pix: redirect automático 3s após aprovação ─────────────────────────────
  useEffect(() => {
    if (!pixAprovado || !pedidoIdOnline) return
    const timeout = setTimeout(() => {
      router.push(`/acompanhar/${pedidoIdOnline}`)
    }, 3000)
    return () => clearTimeout(timeout)
  }, [pixAprovado, pedidoIdOnline, router])

  // ── Pix: verificação inicial (já pago?) ────────────────────────────────────
  useEffect(() => {
    if (!pedidoIdOnline || !pixData) return
    (async () => {
      try {
        const res = await fetch(`${API}/api/v1/pagamento/status/${pedidoIdOnline}`)
        if (!res.ok) return
        const s = await res.json()
        if (s.status_pagamento === 'aprovado') {
          pararPollingETimer()
          setPixAprovado(true)
        }
      } catch { /* silent */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoIdOnline])

  // ── Card Bricks: inicializar o Brick quando showCardForm ativo ─────────────
  useEffect(() => {
    if (!showCardForm || cardApproved || !pedidoIdOnline) return
    const mpPublicKey = loja?.mp_public_key
    if (!mpPublicKey) return

    let cancelled = false

    const initBrick = async () => {
      try {
        const { loadMercadoPago } = await import('@mercadopago/sdk-js')
        await loadMercadoPago()
        if (cancelled) return

        const mp = new (window as any).MercadoPago(mpPublicKey, { locale: 'pt-BR' })
        const bricksBuilder = mp.bricks()

        const brand = loja?.cor_primaria || '#ea580c'

        brickControllerRef.current = await bricksBuilder.create(
          'cardPayment',
          'cardPaymentBrick_container',
          {
            initialization: {
              amount: totalPedidoRef.current,
              payer: { email: '' },
            },
            customization: {
              paymentMethods: {
                maxInstallments: 1,
                minInstallments: 1,
              },
              visual: {
                style: {
                  theme: 'default',
                  customVariables: {
                    textPrimaryColor: '#18181b',
                    textSecondaryColor: '#71717a',
                    inputBackgroundColor: '#f4f4f5',
                    inputBorderColor: '#e4e4e7',
                    inputFocusedBorderColor: brand,
                    formBackgroundColor: '#ffffff',
                    secondaryColor: '#f4f4f5',
                    baseColor: brand,
                    borderRadiusFull: '999px',
                    borderRadiusLarge: '16px',
                    borderRadiusMedium: '12px',
                    borderRadiusSmall: '8px',
                  },
                },
                hideFormTitle: true,
              },
            },
            callbacks: {
              onReady: () => { if (!cancelled) setBrickReady(true) },
              onSubmit: async (cardFormData: any) => {
                const res = await fetch(
                  `${API}/api/v1/pagamento/criar-pagamento-cartao/${pedidoIdOnline}`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      token: cardFormData.token,
                      payment_method_id: cardFormData.payment_method_id,
                      issuer_id: cardFormData.issuer_id,
                      payer_email: cardFormData.payer?.email || '',
                      installments: cardFormData.installments || 1,
                    }),
                  },
                )

                if (!res.ok) {
                  const errBody = await res.json().catch(() => ({}))
                  throw new Error(errBody?.detail || 'Erro ao processar pagamento.')
                }

                const result = await res.json()

                if (result.status === 'approved') {
                  setCardApproved(true)
                  return // resolve — brick shows success
                }
                if (result.status === 'in_process' || result.status === 'pending') {
                  router.push(`/acompanhar/${pedidoIdOnline}?pagamento=pendente`)
                  return
                }
                // rejected — throw para brick mostrar erro e permitir retry
                throw new Error(mapMpStatusDetail(result.status_detail))
              },
              onError: (error: any) => {
                console.error('[Bricks] error:', error)
              },
            },
          },
        )
      } catch (err) {
        console.error('[Bricks] init failed:', err)
      }
    }

    initBrick()

    return () => {
      cancelled = true
      if (brickControllerRef.current?.unmount) {
        brickControllerRef.current.unmount()
      }
    }
  }, [showCardForm, cardApproved, pedidoIdOnline, loja?.mp_public_key, loja?.cor_primaria]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Card Bricks: redirect 3s após aprovação ───────────────────────────────
  useEffect(() => {
    if (!cardApproved || !pedidoIdOnline) return
    const timeout = setTimeout(() => {
      router.push(`/acompanhar/${pedidoIdOnline}?pagamento=sucesso`)
    }, 3000)
    return () => clearTimeout(timeout)
  }, [cardApproved, pedidoIdOnline, router])

  // ── Card: cancelar e voltar ao cardápio ────────────────────────────────────
  const handleCancelarCartao = async () => {
    if (pedidoIdOnline) {
      await fetch(`${API}/api/v1/pedidos/${pedidoIdOnline}/cancelar-pix-falho`, { method: 'DELETE' }).catch(() => {})
    }
    router.push(`/${slug}`)
  }

  // Finalizar pedido
  const handleFinalizarPedido = async (e: React.FormEvent) => {
    e.preventDefault()
    if (tipoEntrega === 'entrega' && cep.replace(/\D/g, '').length < 8) {
      toast.error("Informe seu CEP completo para a entrega."); return
    }
    if (tipoEntrega === 'entrega' && cepErro) {
      toast.error(cepErro); return
    }
    if (tipoEntrega === 'entrega' && (!rua || !numero || !isBairroValido())) {
      toast.error("Preencha Rua, Número e Bairro para a entrega."); return
    }
    if (isLandingPage && !dataAgendamento) {
      toast.error("Selecione a data de agendamento."); return
    }
    if (isLandingPage && !slotSelecionado) {
      toast.error("Selecione o horário de agendamento."); return
    }
    if (metodoPagamento === 'Dinheiro' && precisaTroco === 'sim' && !trocoPara) {
      toast.error("Informe para quanto é o troco."); return
    }
    if (enviando || !loja) return
    setEnviando(true)

    const bairroFinal = tipoTaxa === 'BAIRROS' ? bairroSelecionado?.nome : bairroLivre
    const enderecoFinal = tipoEntrega === 'entrega' ? { cep, rua, numero, bairro: bairroFinal, complemento, cidade: cepCidade } : null

    // Salva endereço no localStorage para reuso futuro
    if (tipoEntrega === 'entrega' && rua && numero) {
      salvarEnderecoLocal(telefone, {
        cep, rua, numero, bairro: bairroFinal || '', complemento, cidade: cepCidade,
      })
    }
    let pagamentoFinal = momentoPagamento === 'online'
      ? `Online via ${metodoPagamento}`
      : `Na Entrega via ${metodoPagamento}`

    if (metodoPagamento === 'Dinheiro' && precisaTroco === 'sim') {
      pagamentoFinal += ` (Troco para R$ ${(parseFloat(trocoPara.replace(',', '.')) || 0).toFixed(2)})`
    } else if (metodoPagamento === 'Dinheiro' && precisaTroco === 'nao') {
      pagamentoFinal += ` (Sem troco)`
    }

    const opcionaisTotal = itens.reduce((sum, item) => sum + (item.preco_extra || 0) * item.quantidade, 0)

    const payload = {
      loja_id: loja.id,
      nome_cliente: nome,
      telefone_cliente: telefone.replace(/\D/g, ''),
      itens: itens.map(item => ({
        produto_id: item.id,
        nome: item.nome,
        preco: item.preco_venda,
        quantidade: item.quantidade,
        observacoes: item.observacoes || ""
      })),
      valor_total: valorTotal(),
      opcionais_total: opcionaisTotal,
      custo_total: 0,
      tipo_entrega: tipoEntrega === 'entrega' ? 'DELIVERY' : 'RETIRADA',
      endereco_entrega: enderecoFinal,
      metodo_pagamento: pagamentoFinal,
      taxa_entrega: taxaEntrega,
      bairro_entrega: bairroFinal || null,
      ...(isLandingPage ? { agendamento_data: dataAgendamento, agendamento_slot: slotSelecionado } : {}),
    }

    try {
      const res = await fetch(`${API}/api/v1/checkout/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        const msg = errBody?.detail || errBody?.message || `Erro HTTP ${res.status}`
        throw new Error(msg)
      }
      const dados = await res.json()

      setCodigoPedido(dados.codigo_curto || "001")
      if (dados.pedido_id) setPedidoIdFinalizado(dados.pedido_id)

      if (momentoPagamento === 'online' && dados.pedido_id) {
        if (metodoPagamento === 'PIX') {
          // Create Pix payment and show QR code
          const resPix = await fetch(`${API}/api/v1/pagamento/criar-pix/${dados.pedido_id}`, { method: 'POST' })
          if (resPix.ok) {
            const pixInfo = await resPix.json()
            setPixData(pixInfo)
            setPedidoIdOnline(dados.pedido_id)
            setPixTimer(360)
            setPixExpirado(false)
            setPixAprovado(false)
            limparCarrinho?.()
          } else {
            // Pix falhou — cancela o pedido para não chegar ao lojista
            await fetch(`${API}/api/v1/pedidos/${dados.pedido_id}/cancelar-pix-falho`, { method: 'DELETE' }).catch(() => {})
            setEnviando(false)
            toast.error("Não foi possível gerar o QR Code Pix. O pedido foi cancelado. Tente novamente ou escolha pagar na entrega.")
          }
        } else if (loja?.mp_public_key) {
          // Checkout Bricks (Cartão in-page) — formulário do MP renderiza aqui
          totalPedidoRef.current = totalFinal
          setPedidoIdOnline(dados.pedido_id)
          setShowCardForm(true)
          setBrickReady(false)
          setCardApproved(false)
          limparCarrinho?.()
          setEnviando(false)
        } else {
          // Fallback: Checkout Pro (redirect) — caso mp_public_key não exista
          const resPro = await fetch(`${API}/api/v1/pagamento/criar-checkout-pro/${dados.pedido_id}`, { method: 'POST' })
          if (resPro.ok) {
            const proData = await resPro.json()
            limparCarrinho?.()
            window.location.href = proData.checkout_url
          } else {
            await fetch(`${API}/api/v1/pedidos/${dados.pedido_id}/cancelar-pix-falho`, { method: 'DELETE' }).catch(() => {})
            setEnviando(false)
            toast.error("Não foi possível abrir o checkout de pagamento. O pedido foi cancelado. Tente novamente.")
          }
        }
      } else if (isVitrineDigital) {
        // Vitrine Digital: mostra sucesso e abre WhatsApp com o pedido formatado
        setPedidoFinalizado(true)
        limparCarrinho?.()

        const waNum = (loja?.whatsapp_dono || '').replace(/\D/g, '')
        if (waNum) {
          const linhasItens = itens.map(item => {
            const variant = item.cor_tamanho ? ` - ${item.cor_tamanho}` : ''
            return `${item.quantidade}x ${item.nome}${variant}`
          }).join('\n')
          const msg = [
            `Olá! Novo pedido de ${nome} (${telefone}).`,
            ``,
            `Itens:\n${linhasItens}`,
            ``,
            `Total: R$ ${totalFinal.toFixed(2).replace('.', ',')}`,
            `Pagamento: ${metodoPagamento}`,
            `Modalidade: Retirada na Loja`,
          ].join('\n')
          setTimeout(() => {
            window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank')
          }, 600)
        }
      } else {
        // Pagamento na entrega — fluxo normal
        setPedidoFinalizado(true)
        limparCarrinho?.()
      }
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao finalizar pedido. Tente novamente.')
      setEnviando(false)
    }
  }

  if (carregandoLoja) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50">
      <div className="w-10 h-10 border-4 border-zinc-200 border-t-orange-500 rounded-full animate-spin mb-4"></div>
      <p className="font-bold text-zinc-400 uppercase tracking-widest text-xs">Preparando Checkout...</p>
    </div>
  )

  if (!loja && !pedidoFinalizado) return null

  const brandColor = loja?.cor_primaria || '#ea580c'

  // ============================================================
  // TELA DE SUCESSO (pedido sem Pix / pagamento na entrega)
  // ============================================================
  if (pedidoFinalizado) {
    if (isVitrineDigital) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-500" style={{ background: brandColor }}>
          <div className="relative z-10 flex flex-col items-center max-w-sm w-full">
            <div className="w-24 h-24 bg-white rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl text-5xl">
              🛍️
            </div>
            <h1 className="text-3xl font-black mb-2 text-white">Pedido Enviado!</h1>
            <p className="text-white/80 font-medium mb-2 text-base">Seu pedido #{codigoPedido} foi registrado.</p>
            <p className="text-white/70 text-sm mb-8">O WhatsApp da loja foi aberto para confirmar a retirada.</p>
            <div className="bg-white text-zinc-900 px-8 py-5 rounded-[2rem] shadow-2xl mb-6 w-full text-left space-y-2">
              <p className="text-xs font-extrabold text-zinc-400 uppercase tracking-widest">Resumo</p>
              <p className="font-black text-2xl" style={{ color: brandColor }}>#{codigoPedido}</p>
              <p className="text-sm text-zinc-500 font-medium">Pagamento: {metodoPagamento}</p>
              <p className="text-sm text-zinc-500 font-medium">Modalidade: Retirada na Loja</p>
            </div>
            <div className="flex flex-col gap-3 w-full">
              {loja?.whatsapp_dono && (
                <a
                  href={`https://wa.me/${loja.whatsapp_dono.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white px-8 py-4 rounded-2xl font-black text-base transition-colors flex items-center justify-center gap-2 shadow-lg"
                  style={{ color: brandColor }}
                >
                  Abrir WhatsApp novamente
                </a>
              )}
              <Link href={`/${slug}`} className="bg-white/20 border border-white/30 hover:bg-white/30 text-white px-8 py-4 rounded-2xl font-black text-base transition-colors flex items-center justify-center gap-2">
                <Store className="w-5 h-5" /> Continuar comprando
              </Link>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-500 text-white p-6 text-center animate-in zoom-in duration-500 relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
        <div className="relative z-10 flex flex-col items-center">
          <div className="w-24 h-24 bg-white text-emerald-500 rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <h1 className="text-4xl font-black mb-2">Pedido Recebido!</h1>
          <p className="text-emerald-50 font-medium mb-8 text-lg">A cozinha ja esta preparando tudo.</p>
          <div className="bg-white text-zinc-900 px-8 py-6 rounded-[2rem] shadow-2xl mb-6 w-full max-w-sm">
            <p className="text-xs font-extrabold text-zinc-400 uppercase tracking-widest mb-1">N do Pedido</p>
            <p className="text-5xl font-black text-emerald-500">#{codigoPedido}</p>
          </div>
          <div className="flex flex-col gap-3 w-full max-w-sm">
            {pedidoIdFinalizado && (
              <Link
                href={`/acompanhar/${pedidoIdFinalizado}`}
                className="bg-white text-emerald-600 px-8 py-4 rounded-2xl font-black text-base transition-colors flex items-center justify-center gap-2 shadow-lg"
              >
                <CheckCircle2 className="w-5 h-5" /> Acompanhar meu pedido
              </Link>
            )}
            <Link href={`/${slug}`} className="bg-emerald-600 border border-emerald-400 hover:bg-emerald-400 text-white px-8 py-4 rounded-2xl font-black text-base transition-colors flex items-center justify-center gap-2">
              <Store className="w-5 h-5" /> Voltar ao cardapio
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ============================================================
  // TELA PIX — dark mode, timer, auto-polling
  // ============================================================
  if (pixData) {
    const minutos = Math.floor(pixTimer / 60)
    const segundos = pixTimer % 60
    const timerFormatado = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`
    const timerPct = (pixTimer / 360) * 100
    const timerCritico = pixTimer <= 60

    const copiarPix = async () => {
      try {
        await navigator.clipboard.writeText(pixData.qr_code)
        setCopiouPix(true)
        toast.success('Codigo Pix copiado!')
        setTimeout(() => setCopiouPix(false), 3000)
      } catch {
        toast.error('Erro ao copiar. Tente manualmente.')
      }
    }

    // ── Tela de sucesso Pix (aprovado) ───────────────────────────────────────
    if (pixAprovado) {
      return (
        <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 font-sans">
          <div className="w-full max-w-sm text-center space-y-6 animate-in zoom-in-75 fade-in duration-500">
            <div className="relative mx-auto w-28 h-28">
              <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ backgroundColor: brandColor }} />
              <div className="relative w-28 h-28 rounded-full flex items-center justify-center shadow-2xl" style={{ backgroundColor: brandColor }}>
                <CheckCircle2 className="w-14 h-14 text-white" />
              </div>
            </div>

            <div>
              <h1 className="text-2xl font-black text-zinc-900 mb-2">Pagamento Confirmado!</h1>
              <p className="text-zinc-500 font-medium text-sm">Seu pedido ja esta na cozinha.</p>
            </div>

            <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-5">
              <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-1">Pedido</p>
              <p className="text-4xl font-black" style={{ color: brandColor }}>#{codigoPedido}</p>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-zinc-400 font-medium">Redirecionando em 3 segundos...</p>
              <Link
                href={`/acompanhar/${pedidoIdOnline}`}
                className="block w-full text-white font-black py-4 rounded-2xl transition-all active:scale-95 text-sm shadow-lg"
                style={{ backgroundColor: brandColor }}
              >
                Acompanhar meu pedido
              </Link>
              <Link
                href={`/${slug}`}
                className="block w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold py-3.5 rounded-2xl transition-all text-sm"
              >
                Voltar ao cardapio
              </Link>
            </div>
          </div>
        </div>
      )
    }

    // ── Tela Pix principal (QR + timer + copiar) ─────────────────────────────
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-start p-4 pt-8 font-sans safe-area-inset">
        <div className="w-full max-w-sm space-y-4 pb-10">

          {/* Header */}
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-2 bg-white border border-zinc-200 shadow-sm px-4 py-1.5 rounded-full mb-3">
              <span className="relative flex h-2 w-2">
                {!pixExpirado && <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ backgroundColor: brandColor }} />}
                <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: pixExpirado ? '#ef4444' : brandColor }} />
              </span>
              <span className="text-xs font-bold text-zinc-500">
                {pixExpirado ? 'Pix expirado' : 'Aguardando pagamento'}
              </span>
            </div>
            <h1 className="text-xl font-black text-zinc-900">Pague com Pix</h1>
            <p className="text-zinc-500 text-sm font-medium">Pedido #{codigoPedido}</p>
          </div>

          {/* Timer */}
          <div className={`bg-white border shadow-sm rounded-2xl p-4 ${timerCritico ? 'border-red-200' : 'border-zinc-100'}`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className={`w-4 h-4 ${timerCritico ? 'text-red-400' : 'text-zinc-400'}`} />
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Expira em</span>
              </div>
              <span className={`text-2xl font-black tabular-nums ${
                pixExpirado ? 'text-red-500' : timerCritico ? 'text-red-400' : 'text-zinc-900'
              }`}>
                {timerFormatado}
              </span>
            </div>
            <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-linear ${
                  pixExpirado || timerCritico ? 'bg-red-400' : ''
                }`}
                style={!pixExpirado && !timerCritico ? { width: `${timerPct}%`, backgroundColor: brandColor } : { width: `${timerPct}%` }}
              />
            </div>
          </div>

          {/* Conteudo principal — QR ou Expirado */}
          {pixExpirado ? (
            <div className="bg-white border border-red-100 shadow-sm rounded-2xl p-6 text-center space-y-5">
              <div className="mx-auto w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-red-400" />
              </div>
              <div>
                <h2 className="text-lg font-black text-zinc-900 mb-1">Pagamento expirado</h2>
                <p className="text-sm text-zinc-500 font-medium">O tempo de pagamento acabou e o pedido foi cancelado. Faça um novo pedido para tentar novamente.</p>
              </div>
              <Link
                href={`/${slug}`}
                className="w-full flex items-center justify-center gap-2 text-white font-black py-4 rounded-2xl transition-all active:scale-95 text-sm shadow-lg"
                style={{ backgroundColor: brandColor }}
              >
                Voltar ao cardápio
              </Link>
            </div>
          ) : (
            <>
              {/* QR Code */}
              <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-5 space-y-4">
                {pixData.qr_code_base64 && (
                  <div className="flex justify-center">
                    <div className="rounded-2xl p-3 border border-zinc-100">
                      <img
                        src={`data:image/png;base64,${pixData.qr_code_base64}`}
                        alt="QR Code Pix"
                        className="w-44 h-44 sm:w-52 sm:h-52"
                      />
                    </div>
                  </div>
                )}
                <p className="text-center text-xs text-zinc-500 font-medium">
                  Abra o app do seu banco e escaneie o QR Code acima
                </p>
              </div>

              {/* Separador */}
              <div className="flex items-center gap-3 px-2">
                <div className="flex-1 h-px bg-zinc-200" />
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">ou copie o codigo</span>
                <div className="flex-1 h-px bg-zinc-200" />
              </div>

              {/* Copia e Cola */}
              <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-4 space-y-3">
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 max-h-20 overflow-y-auto">
                  <p className="font-mono text-[11px] text-zinc-500 break-all leading-relaxed select-all">
                    {pixData.qr_code}
                  </p>
                </div>
                <button
                  onClick={copiarPix}
                  className={`w-full flex items-center justify-center gap-2.5 py-4 rounded-2xl font-black text-sm transition-all active:scale-95 ${
                    copiouPix ? 'text-white shadow-lg' : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                  }`}
                  style={copiouPix ? { backgroundColor: brandColor } : {}}
                >
                  {copiouPix ? (
                    <><Check className="w-5 h-5" /> Codigo copiado!</>
                  ) : (
                    <><Copy className="w-5 h-5" /> Copiar codigo Pix</>
                  )}
                </button>
              </div>
            </>
          )}

          {/* Info bar */}
          {!pixExpirado && (
            <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-4 flex items-start gap-3">
              <div className="relative shrink-0 mt-0.5">
                <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ backgroundColor: brandColor }} />
                <span className="relative block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: brandColor }} />
              </div>
              <p className="text-xs text-zinc-500 font-medium leading-relaxed">
                Assim que o pagamento for confirmado, seu pedido vai direto para a cozinha automaticamente.
              </p>
            </div>
          )}

          {/* Valor */}
          <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-4 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Total</span>
            <span className="text-xl font-black text-zinc-900">
              R$ {totalFinal.toFixed(2).replace('.', ',')}
            </span>
          </div>

        </div>
      </div>
    )
  }

  // ============================================================
  // TELA CARTÃO — Checkout Bricks (aprovado)
  // ============================================================
  if (showCardForm && cardApproved) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-full max-w-sm text-center space-y-6 animate-in zoom-in-75 fade-in duration-500">
          <div className="relative mx-auto w-28 h-28">
            <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ backgroundColor: brandColor }} />
            <div className="relative w-28 h-28 rounded-full flex items-center justify-center shadow-2xl" style={{ backgroundColor: brandColor }}>
              <CheckCircle2 className="w-14 h-14 text-white" />
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-black text-zinc-900 mb-2">Pagamento Confirmado!</h1>
            <p className="text-zinc-500 font-medium text-sm">Seu pedido ja esta na cozinha.</p>
          </div>
          <div className="bg-white border border-zinc-100 shadow-sm rounded-2xl p-5">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-1">Pedido</p>
            <p className="text-4xl font-black" style={{ color: brandColor }}>#{codigoPedido}</p>
          </div>
          <div className="space-y-3">
            <p className="text-xs text-zinc-400 font-medium">Redirecionando em 3 segundos...</p>
            <Link
              href={`/acompanhar/${pedidoIdOnline}`}
              className="block w-full text-white font-black py-4 rounded-2xl transition-all active:scale-95 text-sm shadow-lg"
              style={{ backgroundColor: brandColor }}
            >
              Acompanhar meu pedido
            </Link>
            <Link
              href={`/${slug}`}
              className="block w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold py-3.5 rounded-2xl transition-all text-sm"
            >
              Voltar ao cardapio
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ============================================================
  // TELA CARTÃO — formulário do Checkout Bricks
  // ============================================================
  if (showCardForm) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-start p-4 pt-8 font-sans safe-area-inset">
        <div className="w-full max-w-sm space-y-5 pb-10">

          {/* Header */}
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-2 bg-white border border-zinc-200 shadow-sm px-4 py-1.5 rounded-full mb-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ backgroundColor: brandColor }} />
                <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: brandColor }} />
              </span>
              <span className="text-xs font-bold text-zinc-500">Pagamento com Cartao</span>
            </div>
            <h1 className="text-xl font-black text-zinc-900">Dados do Cartao</h1>
            <p className="text-zinc-500 text-sm font-medium">
              Pedido #{codigoPedido} · R$ {totalPedidoRef.current.toFixed(2).replace('.', ',')}
            </p>
          </div>

          {/* Container do Brick — sempre visivel para o SDK bindar corretamente */}
          <div className="relative">
            <div id="cardPaymentBrick_container" />
            {/* Loading overlay cobre o brick enquanto nao esta pronto */}
            {!brickReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-zinc-50 z-10 min-h-48 rounded-2xl">
                <div className="w-10 h-10 border-4 border-zinc-200 rounded-full animate-spin" style={{ borderTopColor: brandColor }} />
                <p className="text-xs text-zinc-400 font-medium">Carregando formulario seguro...</p>
              </div>
            )}
          </div>

          {/* Selo de segurança */}
          <div className="flex items-center gap-2 justify-center">
            <ShieldCheck className="w-4 h-4 text-zinc-400" />
            <span className="text-xs text-zinc-400 font-medium">Pagamento seguro via Mercado Pago</span>
          </div>

          {/* Cancelar */}
          <button
            onClick={handleCancelarCartao}
            className="w-full text-center text-zinc-400 hover:text-zinc-600 text-sm font-bold py-3 transition-colors"
          >
            Cancelar e voltar ao cardapio
          </button>
        </div>
      </div>
    )
  }

  // ============================================================
  // CHECKOUT VITRINE DIGITAL — simplificado (sem endereço, sem agendamento)
  // ============================================================
  if (isVitrineDigital) {
    const handleFinalizarVD = async (e: React.FormEvent) => {
      e.preventDefault()
      if (!isNomeValido()) { toast.error('Informe nome e sobrenome.'); return }
      if (!isTelefoneValido()) { toast.error('Informe o celular completo.'); return }
      if (enviando || !loja) return
      setEnviando(true)

      const payload = {
        loja_id: loja.id,
        nome_cliente: nome,
        telefone_cliente: telefone.replace(/\D/g, ''),
        itens: itens.map(item => ({
          produto_id: item.id,
          nome: item.nome,
          preco: item.preco_venda,
          quantidade: item.quantidade,
          observacoes: item.observacoes || '',
          cor_tamanho: item.cor_tamanho || '',
        })),
        valor_total: valorTotal(),
        opcionais_total: 0,
        custo_total: 0,
        tipo_entrega: 'RETIRADA',
        endereco_entrega: null,
        metodo_pagamento: metodoVD,
        taxa_entrega: 0,
      }

      try {
        const res = await fetch(`${API}/api/v1/checkout/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.detail || `Erro HTTP ${res.status}`)
        }
        const dados = await res.json()
        setCodigoPedido(dados.codigo_curto || '001')
        if (dados.pedido_id) setPedidoIdFinalizado(dados.pedido_id)

        const totalCapturado = valorTotal()
        const itensCapturados = [...itens]
        setPedidoFinalizado(true)
        limparCarrinho?.()

        const waNum = (loja?.whatsapp_dono || '').replace(/\D/g, '')
        if (waNum) {
          const linhasItens = itensCapturados.map(item => {
            const variant = item.cor_tamanho ? ` (${item.cor_tamanho})` : ''
            return `${item.quantidade}x ${item.nome}${variant}`
          }).join('\n')
          const msg = [
            `Olá! Novo pedido de ${nome} (${telefone}).`,
            ``,
            `Itens:\n${linhasItens}`,
            ``,
            `Total: R$ ${totalCapturado.toFixed(2).replace('.', ',')}`,
            `Pagamento: ${metodoVD}`,
            `Modalidade: Retirada na Loja`,
          ].join('\n')
          setTimeout(() => {
            window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank')
          }, 600)
        }
      } catch (err: any) {
        toast.error(err?.message || 'Erro ao finalizar pedido. Tente novamente.')
        setEnviando(false)
      }
    }

    const metodos = ['Pix', 'Cartão de Crédito', 'Cartão de Débito', 'Dinheiro na Retirada']

    return (
      <main className="min-h-screen bg-zinc-50 font-sans pb-20">
        <header className="bg-white py-4 px-4 sticky top-0 z-30 shadow-sm flex items-center gap-4">
          <Link href={`/${slug}`} className="w-10 h-10 bg-zinc-100 rounded-2xl flex items-center justify-center text-zinc-600 hover:bg-zinc-200 transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </Link>
          <div className="flex-1 text-center pr-10">
            <h1 className="font-black text-zinc-900 text-lg">Finalizar Pedido</h1>
          </div>
        </header>

        <div className="max-w-xl mx-auto px-5 mt-6">
          <form onSubmit={handleFinalizarVD} className="space-y-5">

            {/* Resumo */}
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100">
              <h2 className="font-black text-zinc-900 mb-4 flex items-center gap-2 text-lg">
                <ShoppingBag className="w-5 h-5" style={{ color: brandColor }} /> Sua Sacola
              </h2>
              <div className="space-y-3">
                {itens.map((item, i) => (
                  <div key={i} className="flex gap-3 items-center pb-3 border-b border-zinc-50 last:border-0 last:pb-0">
                    <div className="w-14 h-14 bg-zinc-100 rounded-2xl overflow-hidden shrink-0">
                      {item.imagem_url
                        ? <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-xl">👗</div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-zinc-900 text-sm leading-tight truncate">{item.nome}</p>
                      {item.cor_tamanho && (
                        <p className="text-xs text-zinc-500 font-medium">{item.cor_tamanho}</p>
                      )}
                      <p className="text-xs text-zinc-400">{item.quantidade}x · R$ {(item.preco_venda * item.quantidade).toFixed(2).replace('.', ',')}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-dashed border-zinc-200 flex justify-between items-center">
                <span className="text-sm font-bold text-zinc-600">Total</span>
                <span className="text-2xl font-black" style={{ color: brandColor }}>R$ {valorTotal().toFixed(2).replace('.', ',')}</span>
              </div>
            </section>

            {/* Dados pessoais */}
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100 space-y-4">
              <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg">
                <User className="w-5 h-5 text-zinc-400" /> Seus Dados
              </h2>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="text" required placeholder="Nome e Sobrenome"
                  value={nome} onChange={e => setNome(e.target.value)}
                  className="w-full pl-11 pr-4 py-4 bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl outline-none focus:ring-2 focus:border-transparent placeholder:font-medium placeholder:text-zinc-400"
                  style={{ '--tw-ring-color': `${brandColor}50` } as React.CSSProperties}
                />
              </div>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="tel" required placeholder="(00) 00000-0000"
                  value={telefone} onChange={handleTelefoneChange}
                  className="w-full pl-11 pr-4 py-4 bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl outline-none focus:ring-2 focus:border-transparent placeholder:font-medium placeholder:text-zinc-400"
                  style={{ '--tw-ring-color': `${brandColor}50` } as React.CSSProperties}
                />
              </div>
            </section>

            {/* Forma de pagamento */}
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100 space-y-3">
              <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg mb-1">
                <CreditCard className="w-5 h-5 text-zinc-400" /> Forma de Pagamento
              </h2>
              <p className="text-xs text-zinc-500 font-medium -mt-1">Pagamento na hora da retirada.</p>
              <div className="grid grid-cols-2 gap-2">
                {metodos.map(m => (
                  <button
                    key={m} type="button"
                    onClick={() => setMetodoVD(m)}
                    className="py-3 px-3 rounded-2xl border-2 text-sm font-bold transition-all text-left"
                    style={metodoVD === m
                      ? { borderColor: brandColor, background: `${brandColor}12`, color: brandColor }
                      : { borderColor: '#e4e4e7', background: '#fafafa', color: '#71717a' }}
                  >
                    {m === 'Pix' ? '⚡ Pix' : m === 'Cartão de Crédito' ? '💳 Crédito' : m === 'Cartão de Débito' ? '💳 Débito' : '💵 Dinheiro'}
                  </button>
                ))}
              </div>
            </section>

            {/* Info retirada */}
            <section className="bg-white p-4 rounded-[2rem] shadow-sm border border-zinc-100 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-xl" style={{ background: `${brandColor}15` }}>
                🏪
              </div>
              <div>
                <p className="font-bold text-zinc-900 text-sm">Retirada na Loja</p>
                <p className="text-xs text-zinc-500">{loja.endereco_completo || 'Combine o local pelo WhatsApp'}</p>
              </div>
            </section>

            {/* Submit */}
            <button
              type="submit"
              disabled={enviando}
              className="w-full py-5 rounded-2xl text-white font-black text-base transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-2 shadow-lg"
              style={{ background: brandColor }}
            >
              {enviando
                ? <><Loader2 className="w-5 h-5 animate-spin" /> Enviando...</>
                : <>Confirmar Pedido &amp; Abrir WhatsApp <svg viewBox="0 0 24 24" fill="white" className="w-5 h-5"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></>
              }
            </button>
          </form>
        </div>
      </main>
    )
  }

  // ============================================================
  // CHECKOUT PRINCIPAL
  // ============================================================
  return (
    <main
      className="min-h-screen bg-zinc-50 font-sans pb-32"
      style={{ '--brand-primary': brandColor } as React.CSSProperties}
    >
      {/* HEADER */}
      <header className="bg-white py-4 px-4 sticky top-0 z-30 shadow-sm flex items-center gap-4">
        {etapa === 1 ? (
          <Link href={`/${slug}`} className="w-10 h-10 bg-zinc-100 rounded-2xl flex items-center justify-center text-zinc-600 hover:bg-zinc-200 transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </Link>
        ) : (
          <button onClick={() => setEtapa(1)} className="w-10 h-10 bg-zinc-100 rounded-2xl flex items-center justify-center text-zinc-600 hover:bg-zinc-200 transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <div className="flex-1 text-center pr-10">
          <h1 className="font-black text-zinc-900 text-lg">Checkout</h1>
          <div className="flex items-center justify-center gap-1 mt-0.5">
            <div className="h-1.5 w-8 rounded-full" style={{ backgroundColor: brandColor }} />
            <div className={`h-1.5 w-8 rounded-full ${etapa >= 2 ? '' : 'bg-zinc-200'}`} style={etapa >= 2 ? { backgroundColor: brandColor } : {}} />
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-5 mt-6">

        {/* ===== ETAPA 1: RESUMO + DADOS ===== */}
        {etapa === 1 && (
          <div className="space-y-6 animate-in slide-in-from-left-8 fade-in duration-300">
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100">
              <h2 className="font-black text-zinc-900 mb-5 flex items-center gap-2 text-lg">
                <ShoppingBag className="w-5 h-5" style={{ color: brandColor }} /> Resumo da Sacola
              </h2>
              <div className="space-y-5">
                {itens.map((item, i) => (
                  <div key={i} className="flex gap-4 items-start border-b border-zinc-50 pb-4 last:border-0 last:pb-0">
                    <div className="w-16 h-16 bg-zinc-100 rounded-[1.2rem] overflow-hidden shrink-0">
                      {item.imagem_url
                        ? <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-zinc-300 text-2xl">🍔</div>}
                    </div>
                    <div className="flex-1 pt-1">
                      <h4 className="font-bold text-zinc-900 leading-tight mb-1">
                        <span className="mr-1.5" style={{ color: brandColor }}>{item.quantidade}x</span>
                        {item.nome.split(' (')[0]}
                      </h4>
                      {item.observacoes && (
                        <p className="text-xs font-medium text-zinc-500 leading-relaxed mb-1.5 bg-zinc-50 p-2 rounded-lg">{item.observacoes}</p>
                      )}
                      <p className="font-black text-zinc-900 text-sm">R$ {(item.preco_venda * item.quantidade).toFixed(2).replace('.', ',')}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-dashed border-zinc-200 flex justify-between items-center -mx-6 -mb-6 p-6 rounded-b-[2rem]" style={{ backgroundColor: `${brandColor}10` }}>
                <span className="text-zinc-600 font-bold uppercase tracking-wider text-xs">Total Parcial</span>
                <span className="text-2xl font-black" style={{ color: brandColor }}>R$ {valorTotal().toFixed(2).replace('.', ',')}</span>
              </div>
            </section>

            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100 space-y-4">
              <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg mb-2">
                <User className="w-5 h-5 text-zinc-400" /> Seus Dados
              </h2>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User className={`h-5 w-5 ${nome.length > 0 && isNomeValido() ? '' : 'text-zinc-400'}`} style={nome.length > 0 && isNomeValido() ? { color: brandColor } : {}} />
                </div>
                <input type="text" required placeholder="Nome e Sobrenome"
                  className={`w-full pl-11 pr-4 py-4 bg-zinc-50 border text-zinc-900 font-bold rounded-2xl outline-none transition-all placeholder:font-medium placeholder:text-zinc-400 ${nome.length > 0 && !isNomeValido() ? 'border-red-400' : 'border-zinc-200'}`}
                  value={nome} onChange={e => setNome(e.target.value)} />
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Phone className={`h-5 w-5 ${telefone.length > 0 && isTelefoneValido() ? '' : 'text-zinc-400'}`} style={telefone.length > 0 && isTelefoneValido() ? { color: brandColor } : {}} />
                </div>
                <input type="tel" required placeholder="WhatsApp (DDD)"
                  className={`w-full pl-11 pr-4 py-4 bg-zinc-50 border text-zinc-900 font-bold rounded-2xl outline-none transition-all placeholder:font-medium placeholder:text-zinc-400 ${telefone.length > 0 && !isTelefoneValido() ? 'border-red-400' : 'border-zinc-200'}`}
                  value={telefone} onChange={handleTelefoneChange} />
              </div>
            </section>
          </div>
        )}

        {/* ===== ETAPA 2: ENTREGA + PAGAMENTO ===== */}
        {etapa === 2 && (
          <form onSubmit={handleFinalizarPedido} className="space-y-6 animate-in slide-in-from-right-8 fade-in duration-300">

            {/* TIPO DE RECEBIMENTO */}
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100">
              <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg mb-5">
                <MapPin className="w-5 h-5" style={{ color: brandColor }} /> Como quer receber?
              </h2>
              <div className="grid grid-cols-2 gap-3 mb-6">
                <button type="button" onClick={() => setTipoEntrega('entrega')}
                  className={`py-4 rounded-2xl font-black text-sm border-2 transition-all flex flex-col items-center gap-2 ${tipoEntrega === 'entrega' ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white text-zinc-400 hover:border-zinc-200'}`}
                  style={tipoEntrega === 'entrega' ? { borderColor: brandColor, color: brandColor } : {}}>
                  <span className="text-2xl">🛵</span> Receber em casa
                </button>
                <button type="button" onClick={() => setTipoEntrega('retirada')}
                  className={`py-4 rounded-2xl font-black text-sm border-2 transition-all flex flex-col items-center gap-2 ${tipoEntrega === 'retirada' ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white text-zinc-400 hover:border-zinc-200'}`}
                  style={tipoEntrega === 'retirada' ? { borderColor: brandColor, color: brandColor } : {}}>
                  <span className="text-2xl">🎒</span> Retirar na Loja
                </button>
              </div>

              {tipoEntrega === 'entrega' ? (
                <div className="space-y-3 animate-in fade-in">

                  {/* ENDEREÇOS SALVOS */}
                  {enderecosSalvos.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-black text-zinc-500 uppercase tracking-widest">Endereços recentes</p>
                      {enderecosSalvos.map((end, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => aplicarEnderecoSalvo(end)}
                          className="w-full text-left flex items-start gap-3 p-3.5 bg-zinc-50 border border-zinc-200 hover:border-zinc-400 rounded-2xl transition-all group"
                        >
                          <MapPin className="w-4 h-4 text-zinc-400 group-hover:text-zinc-600 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-zinc-800 truncate">{end.rua}, {end.numero}</p>
                            <p className="text-xs text-zinc-500">{end.bairro}{end.cidade ? ` — ${end.cidade}` : ''}</p>
                          </div>
                          <span className="ml-auto text-xs font-bold text-zinc-400 group-hover:text-zinc-600 shrink-0 self-center">usar</span>
                        </button>
                      ))}
                      <div className="flex items-center gap-2 my-1">
                        <div className="flex-1 h-px bg-zinc-100" />
                        <span className="text-xs font-bold text-zinc-400">ou novo endereço</span>
                        <div className="flex-1 h-px bg-zinc-100" />
                      </div>
                    </div>
                  )}

                  {/* CEP */}
                  <div>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="CEP (ex: 01310-100)"
                        required
                        value={cep}
                        onChange={handleCepChange}
                        className={`w-full bg-zinc-50 border text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none placeholder:font-medium transition-all ${cepErro ? 'border-red-400' : cepCidade ? 'border-emerald-400' : 'border-zinc-200'}`}
                      />
                      {cepCarregando && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                          <div className="w-4 h-4 border-2 border-zinc-300 border-t-zinc-600 rounded-full animate-spin" />
                        </div>
                      )}
                    </div>
                    {cepErro && (
                      <p className="text-xs font-bold text-red-500 mt-1.5 px-1">{cepErro}</p>
                    )}
                    {cepCidade && !cepErro && (
                      <p className="text-xs font-bold text-emerald-600 mt-1.5 px-1">✓ {cepCidade} — atendemos na sua cidade!</p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <input type="text" required placeholder="Rua / Avenida"
                      className="col-span-2 w-full bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none placeholder:font-medium"
                      value={rua} onChange={e => setRua(e.target.value)} />
                    <input type="text" required placeholder="Nº"
                      className="w-full bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none text-center placeholder:font-medium"
                      value={numero} onChange={e => setNumero(e.target.value)} />
                  </div>

                  {/* BAIRRO — dropdown (BAIRROS) ou campo livre (FIXA) */}
                  {tipoTaxa === 'BAIRROS' && bairros.length > 0 ? (
                    <div className="relative">
                      <select
                        required
                        className="w-full appearance-none bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none cursor-pointer"
                        value={bairroSelecionado?.nome || ''}
                        onChange={e => {
                          const b = bairros.find(x => x.nome === e.target.value)
                          setBairroSelecionado(b || null)
                        }}
                      >
                        <option value="" disabled>Selecione seu bairro</option>
                        {bairros.map(b => (
                          <option key={b.nome} value={b.nome}>
                            {b.nome} {b.taxa > 0 ? `— R$ ${b.taxa.toFixed(2).replace('.', ',')}` : '— Grátis'}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400 pointer-events-none" />
                    </div>
                  ) : (
                    <input type="text" required placeholder="Bairro"
                      className="w-full bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none placeholder:font-medium"
                      value={bairroLivre} onChange={e => setBairroLivre(e.target.value)} />
                  )}

                  <input type="text" placeholder="Complemento / Ponto de Ref."
                    className="w-full bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none placeholder:font-medium"
                    value={complemento} onChange={e => setComplemento(e.target.value)} />

                  {/* TAXA DE ENTREGA */}
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl px-5 py-4 flex items-center justify-between">
                    <span className="text-sm font-bold text-zinc-600 flex items-center gap-2">
                      🛵 Taxa de entrega
                    </span>
                    <span className="font-black text-zinc-900">
                      {taxaEntrega > 0 ? `R$ ${taxaEntrega.toFixed(2).replace('.', ',')}` : 'Grátis'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-5 flex items-start gap-4 animate-in fade-in">
                  <Store className="w-6 h-6 text-zinc-400 shrink-0" />
                  <div>
                    <p className="font-black text-zinc-900 mb-1">Endereço de Retirada</p>
                    <p className="text-zinc-500 text-sm font-medium">{loja.endereco_completo || "O endereço será enviado no seu WhatsApp após a confirmação."}</p>
                  </div>
                </div>
              )}
            </section>

            {/* AGENDAMENTO — apenas lojas landing_page */}
            {isLandingPage && (
              <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100 space-y-4">
                <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg">
                  <Clock className="w-5 h-5" style={{ color: brandColor }} /> Data e Horário
                </h2>

                {prazoMax > 0 && (
                  <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-700 text-xs font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    Um ou mais itens no pedido têm prazo de produção de {prazoMax} dia{prazoMax > 1 ? 's' : ''}. A data mínima foi ajustada automaticamente.
                  </div>
                )}

                <div>
                  <label className="block text-xs font-black text-zinc-500 uppercase tracking-widest mb-2">
                    {tipoEntrega === 'entrega' ? 'Data de Entrega' : 'Data de Retirada'}
                  </label>
                  <input
                    type="date"
                    required
                    min={dataMinAgendamento}
                    value={dataAgendamento}
                    onChange={e => setDataAgendamento(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 text-zinc-900 font-bold rounded-2xl px-4 py-4 outline-none focus:ring-2 focus:border-transparent transition-all"
                    style={{ '--tw-ring-color': `${brandColor}50` } as React.CSSProperties}
                  />
                </div>

                {dataAgendamento && (
                  <div>
                    <label className="block text-xs font-black text-zinc-500 uppercase tracking-widest mb-2">
                      {tipoEntrega === 'entrega' ? 'Horário de Entrega' : 'Horário de Retirada'}
                    </label>
                    {carregandoSlots ? (
                      <div className="flex items-center gap-2 py-3 text-sm text-zinc-400 font-medium">
                        <Loader2 className="w-4 h-4 animate-spin" /> Verificando disponibilidade…
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="text-sm text-red-500 font-medium py-2">Nenhum horário disponível para esta data.</p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {slots.map(slot => (
                          <button
                            key={slot.valor}
                            type="button"
                            disabled={!slot.disponivel}
                            onClick={() => setSlotSelecionado(slot.valor)}
                            className="py-2.5 px-2 rounded-2xl border-2 text-xs font-black transition-all disabled:opacity-40 disabled:cursor-not-allowed text-center"
                            style={
                              slotSelecionado === slot.valor
                                ? { background: brandColor, color: '#fff', borderColor: brandColor }
                                : slot.disponivel
                                ? { background: '#fafafa', color: '#3f3f46', borderColor: '#e4e4e7' }
                                : { background: '#f4f4f5', color: '#a1a1aa', borderColor: '#e4e4e7' }
                            }
                          >
                            {slot.label}
                            {!slot.disponivel && <div className="text-[9px] font-semibold mt-0.5 opacity-60">Lotado</div>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* PAGAMENTO */}
            <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-zinc-100">
              <h2 className="font-black text-zinc-900 flex items-center gap-2 text-lg mb-5">
                <CreditCard className="w-5 h-5" style={{ color: brandColor }} /> Como quer pagar?
              </h2>
              {loja?.pagamento_online_ativo !== false && (
                <div className="grid grid-cols-2 gap-2 bg-zinc-100 p-1.5 rounded-2xl mb-5">
                  <button type="button" onClick={() => setMomentoPagamento('entrega')}
                    className={`py-3 rounded-xl font-black text-sm transition-all ${momentoPagamento === 'entrega' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-400 hover:text-zinc-600'}`}>
                    Na Entrega
                  </button>
                  <button type="button" onClick={() => setMomentoPagamento('online')}
                    className={`py-3 rounded-xl font-black text-sm transition-all ${momentoPagamento === 'online' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-400 hover:text-zinc-600'}`}>
                    Pelo Celular
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {momentoPagamento === 'entrega' ? (
                  <>
                    {[
                      { label: 'Crédito', sub: 'Levamos a máq.', icon: <CreditCard className="w-6 h-6" />, value: 'Cartão de Crédito' },
                      { label: 'Débito', sub: 'Levamos a máq.', icon: <CreditCard className="w-6 h-6" />, value: 'Cartão de Débito' },
                    ].map(opt => (
                      <button key={opt.value} type="button" onClick={() => setMetodoPagamento(opt.value)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between h-28 ${metodoPagamento === opt.value ? 'bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white hover:border-zinc-200'}`}
                        style={metodoPagamento === opt.value ? { borderColor: brandColor } : {}}>
                        <span style={metodoPagamento === opt.value ? { color: brandColor } : { color: '#a1a1aa' }}>{opt.icon}</span>
                        <div>
                          <span className="block font-black text-zinc-900 text-sm">{opt.label}</span>
                          <span className="text-[10px] text-zinc-500 font-bold uppercase">{opt.sub}</span>
                        </div>
                      </button>
                    ))}
                    <button type="button" onClick={() => { setMetodoPagamento('Dinheiro'); setPrecisaTroco(null) }}
                      className={`col-span-2 p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${metodoPagamento === 'Dinheiro' ? 'bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white hover:border-zinc-200'}`}
                      style={metodoPagamento === 'Dinheiro' ? { borderColor: brandColor } : {}}>
                      <Banknote className={`w-8 h-8`} style={metodoPagamento === 'Dinheiro' ? { color: brandColor } : { color: '#a1a1aa' }} />
                      <div>
                        <span className="block font-black text-zinc-900">Dinheiro Vivo</span>
                        <span className="text-[11px] text-zinc-500 font-bold uppercase">Pagamento em mãos</span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => setMetodoPagamento('PIX')}
                      className={`col-span-2 p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${metodoPagamento === 'PIX' ? 'bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white hover:border-zinc-200'}`}
                      style={metodoPagamento === 'PIX' ? { borderColor: brandColor } : {}}>
                      <div className="p-2 bg-emerald-100 rounded-xl"><QrCode className="w-6 h-6 text-emerald-600" /></div>
                      <div>
                        <span className="block font-black text-zinc-900">PIX (Copia e Cola)</span>
                        <span className="text-[11px] text-emerald-600 font-bold uppercase">Aprovação Imediata</span>
                      </div>
                    </button>
                    <button type="button" onClick={() => setMetodoPagamento('Cartão de Crédito')}
                      className={`col-span-2 p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${metodoPagamento === 'Cartão de Crédito' ? 'bg-[var(--brand-primary)]/5' : 'border-zinc-100 bg-white hover:border-zinc-200'}`}
                      style={metodoPagamento === 'Cartão de Crédito' ? { borderColor: brandColor } : {}}>
                      <div className="p-2 bg-blue-100 rounded-xl"><CreditCard className="w-6 h-6 text-blue-600" /></div>
                      <div>
                        <span className="block font-black text-zinc-900">Cartão de Crédito</span>
                        <span className="text-[11px] text-blue-600 font-bold uppercase">Pague online</span>
                      </div>
                    </button>
                  </>
                )}
              </div>

              {/* TROCO */}
              {metodoPagamento === 'Dinheiro' && momentoPagamento === 'entrega' && (
                <div className="mt-4 p-5 bg-orange-50/50 border border-orange-100 rounded-2xl animate-in fade-in">
                  <p className="text-sm font-black text-orange-900 mb-3 uppercase">Vai precisar de troco?</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => setPrecisaTroco('nao')}
                      className={`py-3 rounded-xl font-bold text-sm border transition-all ${precisaTroco === 'nao' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-900 border-orange-200 hover:bg-orange-100'}`}>
                      Não preciso
                    </button>
                    <button type="button" onClick={() => setPrecisaTroco('sim')}
                      className={`py-3 rounded-xl font-bold text-sm border transition-all ${precisaTroco === 'sim' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-orange-900 border-orange-200 hover:bg-orange-100'}`}>
                      Sim, preciso
                    </button>
                  </div>
                  {precisaTroco === 'sim' && (
                    <div className="mt-4 pt-4 border-t border-orange-200/50 animate-in slide-in-from-top-2">
                      <label className="block text-xs font-black text-orange-900 uppercase mb-2">Troco para quanto?</label>
                      <div className="relative">
                        <span className="absolute left-4 top-4 font-black text-orange-600">R$</span>
                        <input type="text" inputMode="decimal" placeholder="Ex: 100,00"
                          className="w-full pl-11 pr-4 py-4 rounded-xl border border-orange-300 bg-white outline-none focus:border-orange-500 font-black text-zinc-900 text-lg"
                          value={trocoPara} onChange={e => setTrocoPara(e.target.value)} />
                      </div>
                      {trocoPara && parseFloat(trocoPara.replace(',', '.')) > totalFinal && (
                        <div className="mt-3 bg-white p-3 rounded-xl border border-orange-100 flex gap-2 items-center">
                          <Info className="w-5 h-5 text-orange-500" />
                          <p className="text-xs font-bold text-orange-900">
                            Troco: <span className="text-green-600 font-black">R$ {(parseFloat(trocoPara.replace(',', '.')) - totalFinal).toFixed(2).replace('.', ',')}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          </form>
        )}
      </div>

      {/* RODAPÉ STICKY */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-100 p-4 md:p-6 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-40">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
          <div className="hidden md:block">
            <p className="text-xs font-bold text-zinc-400 uppercase">Total a pagar</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-black" style={{ color: brandColor }}>
                R$ {totalFinal.toFixed(2).replace('.', ',')}
              </p>
              {taxaEntrega > 0 && tipoEntrega === 'entrega' && (
                <span className="text-xs text-zinc-400 font-medium">(incl. R$ {taxaEntrega.toFixed(2)} entrega)</span>
              )}
            </div>
          </div>

          {etapa === 1 ? (
            <button onClick={avancarParaPagamento}
              disabled={!isNomeValido() || !isTelefoneValido()}
              className="flex-1 text-white font-black text-lg py-4 rounded-2xl shadow-lg transition-all hover:brightness-110 active:scale-95 disabled:bg-zinc-200 disabled:text-zinc-400 disabled:shadow-none disabled:cursor-not-allowed"
              style={{ backgroundColor: (!isNomeValido() || !isTelefoneValido()) ? undefined : brandColor }}>
              Continuar
            </button>
          ) : (
            <button onClick={handleFinalizarPedido}
              disabled={enviando}
              className={`flex-1 text-white font-black text-lg py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 ${enviando ? 'bg-zinc-300 text-zinc-500 cursor-wait' : 'bg-green-500 hover:bg-green-400 active:scale-95'}`}>
              {enviando ? 'Processando...' : <><ShieldCheck className="w-5 h-5" /> Confirmar Pedido</>}
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
