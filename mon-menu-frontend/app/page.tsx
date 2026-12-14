export const runtime = 'edge'

import Link from 'next/link'
import {
  Zap, MessageCircle, ArrowRight, CheckCircle2,
  Package, Monitor, HeartHandshake, Globe, ShoppingBag, BarChart3,
} from 'lucide-react'

const WA_NUMBER = process.env.NEXT_PUBLIC_MONMENU_WHATSAPP || '551152869973'
const WA_SPECIALIST = `https://wa.me/${WA_NUMBER}?text=Oi!%20Quero%20falar%20com%20um%20especialista%20do%20MonMenu.`

const WA_PRESENCA   = `https://wa.me/${WA_NUMBER}?text=Oi!%20Tenho%20interesse%20no%20Plano%20Presença%20Digital%20(R%24%20250).`
const WA_VITRINE    = `https://wa.me/${WA_NUMBER}?text=Oi!%20Tenho%20interesse%20no%20Plano%20Vitrine%20(R%24%2065%2Fmês).`
const WA_ESCALA     = `https://wa.me/${WA_NUMBER}?text=Oi!%20Tenho%20interesse%20no%20Plano%20Escala%20(R%24%20600%2Fano).`
const WA_ELITE      = `https://wa.me/${WA_NUMBER}?text=Oi!%20Tenho%20interesse%20no%20Plano%20Elite%20(R%24%201.300).`

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-purple-500 selection:text-white overflow-x-hidden">

      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-800/60 h-16 flex items-center px-6 md:px-12 justify-between">
        <span className="text-xl font-black tracking-tighter">
          Mon<span className="text-purple-500">Menu</span>
        </span>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-sm font-semibold text-zinc-400 hover:text-white transition-colors">
            Entrar
          </Link>
          <a
            href={WA_SPECIALIST}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl transition-colors"
          >
            Falar com Especialista
          </a>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative pt-36 pb-20 px-6 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-purple-700/15 blur-[140px] rounded-full pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

          {/* Copy */}
          <div>
            <div className="inline-flex items-center gap-2 bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold px-4 py-2 rounded-full mb-8 uppercase tracking-widest">
              <Zap className="w-3.5 h-3.5" /> Gestão e Vendas para Negócios Locais
            </div>

            <h1 className="text-5xl md:text-6xl font-black tracking-tighter leading-[0.92] mb-6">
              Seu negócio organizado,<br />
              <span className="text-purple-400">suas vendas no WhatsApp.</span>
            </h1>

            <p className="text-lg text-zinc-400 font-medium max-w-xl mb-10 leading-relaxed">
              Catálogo digital, controle de estoque, frente de caixa e pedidos direto no seu WhatsApp —
              tudo numa plataforma feita para quem vende de verdade. Sem comissão, sem app, sem complicação.
            </p>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              <a
                href={WA_SPECIALIST}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-black text-lg px-8 py-4 rounded-2xl transition-colors active:scale-95"
              >
                <MessageCircle className="w-5 h-5" />
                Falar com Especialista
              </a>
              <a
                href="#precos"
                className="flex items-center justify-center gap-2 text-zinc-400 hover:text-white border border-zinc-800 hover:border-zinc-600 font-bold text-base px-8 py-4 rounded-2xl transition-all"
              >
                Ver Planos
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <p className="text-xs text-zinc-600 font-medium mt-5">
              Sem fidelidade abusiva. Cancele quando quiser.
            </p>
          </div>

          {/* CSS Mockup */}
          <div className="relative flex justify-center lg:justify-end pt-6">
            <div className="relative w-full max-w-md">
              {/* Laptop */}
              <div className="bg-zinc-800 border border-zinc-700 rounded-xl pt-3 px-3 shadow-2xl">
                <div className="flex items-center gap-1.5 mb-2 px-1">
                  <div className="w-2 h-2 rounded-full bg-red-500/70" />
                  <div className="w-2 h-2 rounded-full bg-amber-500/70" />
                  <div className="w-2 h-2 rounded-full bg-emerald-500/70" />
                  <div className="ml-2 flex-1 h-4 bg-zinc-700 rounded-md" />
                </div>
                <div className="bg-zinc-900 rounded-t-lg p-4 aspect-video overflow-hidden">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-[10px] font-black text-white">Painel Mon<span className="text-purple-400">Menu</span></span>
                    <div className="ml-auto flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[8px] text-emerald-400 font-bold">ao vivo</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 h-[calc(100%-28px)]">
                    {[
                      { col: 'Novo', color: 'bg-blue-500/10 border-blue-500/20', dot: 'bg-blue-400', n: 2 },
                      { col: 'Produção', color: 'bg-amber-500/10 border-amber-500/20', dot: 'bg-amber-400', n: 3 },
                      { col: 'Pronto', color: 'bg-emerald-500/10 border-emerald-500/20', dot: 'bg-emerald-400', n: 1 },
                    ].map(({ col, color, dot, n }) => (
                      <div key={col} className={`${color} border rounded-lg p-2 overflow-hidden`}>
                        <div className="flex items-center gap-1 mb-1.5">
                          <div className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                          <span className="text-[8px] font-bold text-zinc-300">{col}</span>
                        </div>
                        {Array.from({ length: n }).map((_, i) => (
                          <div key={i} className="bg-zinc-800/80 rounded p-1.5 mb-1.5">
                            <div className="h-1.5 bg-zinc-600 rounded mb-1 w-full" />
                            <div className="h-1 bg-zinc-700 rounded w-2/3" />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Phone overlay */}
              <div className="absolute -bottom-6 -right-4 w-28 bg-zinc-800 border border-zinc-600 rounded-3xl p-1.5 shadow-2xl shadow-black/60">
                <div className="flex justify-center mb-1">
                  <div className="w-8 h-1 bg-zinc-700 rounded-full" />
                </div>
                <div className="bg-zinc-900 rounded-2xl overflow-hidden">
                  <div className="bg-purple-700 px-2 py-2">
                    <div className="text-[7px] font-black text-white">👗 Moda Estilo</div>
                    <div className="h-1 bg-purple-400/30 rounded w-3/4 mt-1" />
                  </div>
                  {['Blusa Floral', 'Calça Slim', 'Vestido'].map((item) => (
                    <div key={item} className="flex items-center gap-1 px-2 py-1.5 border-b border-zinc-800">
                      <div className="w-5 h-5 bg-rose-500/20 rounded flex items-center justify-center text-[8px]">👗</div>
                      <div className="flex-1">
                        <div className="text-[7px] font-bold text-zinc-200">{item}</div>
                        <div className="text-[6px] text-zinc-500">R$ 89,00</div>
                      </div>
                    </div>
                  ))}
                  <div className="p-1.5">
                    <div className="bg-emerald-600 rounded-lg py-1 text-center text-[7px] font-black text-white">
                      Pedir via WhatsApp
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* BENEFÍCIOS */}
      <section className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black tracking-tighter mb-3">
              Tudo que seu negócio precisa <span className="text-purple-400">num só lugar.</span>
            </h2>
            <p className="text-zinc-400 font-medium max-w-xl mx-auto">
              Do catálogo digital ao caixa presencial — sem comissão, sem intermediário.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                icon: <Globe className="w-6 h-6 text-purple-400" />,
                titulo: 'Catálogo Digital com Link Próprio',
                texto: 'Crie sua vitrine online em minutos. Produtos organizados por categoria, fotos, preços e estoque em tempo real — acessível pelo celular de qualquer cliente, sem precisar baixar app.',
              },
              {
                icon: <ShoppingBag className="w-6 h-6 text-emerald-400" />,
                titulo: 'Pedidos Direto no WhatsApp',
                texto: 'O cliente escolhe na vitrine e o pedido chega automaticamente no seu WhatsApp. Sem comissão por venda, sem depender de plataforma de terceiros.',
              },
              {
                icon: <Monitor className="w-6 h-6 text-blue-400" />,
                titulo: 'Frente de Caixa (PDV)',
                texto: 'Registre vendas presenciais com poucos cliques. Selecione os produtos, aplique desconto, escolha a forma de pagamento e registre o nome do cliente — tudo integrado ao estoque.',
              },
              {
                icon: <BarChart3 className="w-6 h-6 text-amber-400" />,
                titulo: 'Gestão Completa do Negócio',
                texto: 'Painel financeiro, controle de estoque, histórico de pedidos e cadastro de clientes. Tenha visão total do seu negócio sem precisar de planilha.',
              },
            ].map((item, i) => (
              <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 hover:border-zinc-700 transition-all flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="shrink-0 mt-0.5">{item.icon}</div>
                  <div>
                    <h3 className="font-black text-white text-lg mb-2">{item.titulo}</h3>
                    <p className="text-sm text-zinc-400 font-medium leading-relaxed">{item.texto}</p>
                  </div>
                </div>
                <a
                  href={WA_SPECIALIST}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-xs font-black text-purple-400 hover:text-purple-300 border border-purple-500/30 hover:border-purple-500/60 px-4 py-2 rounded-xl transition-all"
                >
                  Falar com Especialista →
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section className="py-20 px-6 bg-zinc-900/30">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-black tracking-tighter mb-4">
            Do zero ao <span className="text-purple-400">primeiro pedido</span> em 3 passos
          </h2>
          <p className="text-zinc-400 font-medium mb-14">Sem complicação. Nossa equipe configura tudo por você.</p>

          <div className="space-y-6 text-left">
            {[
              { n: '01', titulo: 'Você escolhe o plano e fala com a gente', desc: 'Entre em contato pelo WhatsApp, nos conte sobre seu negócio e identidade visual. Em poucas horas seu catálogo já está no ar.' },
              { n: '02', titulo: 'Nós configuramos tudo para você', desc: 'Nossa equipe cadastra categorias, produtos, fotos e preços. Se for landing page com agendamento, configuramos os horários disponíveis.' },
              { n: '03', titulo: 'Compartilhe o link e venda', desc: 'Coloque na bio do Instagram, mande no grupo do WhatsApp. Os pedidos chegam no seu celular e você gerencia tudo pelo painel.' },
            ].map((passo) => (
              <div key={passo.n} className="flex items-start gap-6 bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                <span className="text-4xl font-black text-zinc-700 tabular-nums leading-none">{passo.n}</span>
                <div>
                  <h3 className="font-black text-white text-lg mb-1">{passo.titulo}</h3>
                  <p className="text-sm text-zinc-400 font-medium leading-relaxed">{passo.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* QUEM É PARA */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black tracking-tighter mb-3">
              Para qualquer negócio que <span className="text-purple-400">vende pelo WhatsApp.</span>
            </h2>
            <p className="text-zinc-400 font-medium max-w-xl mx-auto">
              Se você já vende pelo celular, o MonMenu organiza tudo isso num sistema profissional.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { emoji: '🍔', label: 'Restaurantes e Lanchonetes' },
              { emoji: '🌸', label: 'Floriculturas e Jardins' },
              { emoji: '🧁', label: 'Confeitarias e Docerias' },
              { emoji: '👗', label: 'Moda e Acessórios' },
              { emoji: '💇', label: 'Salões e Estéticas' },
              { emoji: '🛠️', label: 'Prestadores de Serviço' },
              { emoji: '🐾', label: 'Pet Shops e Banho & Tosa' },
              { emoji: '📦', label: 'Qualquer outro negócio' },
            ].map((seg) => (
              <div key={seg.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col items-center text-center gap-3 hover:border-zinc-700 transition-all">
                <span className="text-3xl">{seg.emoji}</span>
                <p className="text-xs font-bold text-zinc-300 leading-snug">{seg.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="precos" className="py-20 px-6 bg-zinc-900/30">
        <div className="max-w-5xl mx-auto">

          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-black tracking-tighter mb-3">
              Escolha seu <span className="text-purple-400">plano</span>
            </h2>
            <p className="text-zinc-400 font-medium">Fale com a gente pelo WhatsApp e ativamos sua loja ainda hoje.</p>
          </div>

          {/* 3 cards principais */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">

            {/* Card 1 — Presença Digital */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-7 flex flex-col gap-5">
              <div>
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Para profissionais e lojas</p>
                <h3 className="text-2xl font-black text-white">Presença Digital</h3>
              </div>

              <div>
                <p className="text-xs text-zinc-500 font-medium mb-1">Pagamento único</p>
                <div className="flex items-end gap-1.5 mt-0.5">
                  <span className="text-4xl font-black text-white">R$ 400</span>
                </div>
              </div>

              <div className="bg-zinc-800/60 rounded-xl p-3 text-xs text-zinc-400 font-medium leading-snug">
                Cartão de visitas digital com link próprio. Pedidos encaminhados diretamente ao seu WhatsApp.
              </div>

              <div className="flex flex-col gap-2 text-sm">
                {[
                  'Landing page com link próprio',
                  'Catálogo de produtos ou serviços',
                  'Agendamento por data e horário',
                  'Pedidos via WhatsApp',
                  'Suporte humanizado',
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-zinc-400">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    {f}
                  </div>
                ))}
                {[
                  'Painel de gestão',
                  'Controle de estoque',
                  'Frente de caixa (PDV)',
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-zinc-600">
                    <div className="w-4 h-4 shrink-0 flex items-center justify-center">
                      <div className="w-3 h-px bg-zinc-700 rounded" />
                    </div>
                    {f}
                  </div>
                ))}
              </div>

              <a
                href={WA_PRESENCA}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white font-black py-3 rounded-xl transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Quero minha Presença Digital
              </a>
            </div>

            {/* Card 2 — Vitrine */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-7 flex flex-col gap-5">
              <div>
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Para organizar o negócio</p>
                <h3 className="text-2xl font-black text-white">Vitrine</h3>
              </div>

              <div>
                <div className="flex items-end gap-1.5 mt-0.5">
                  <span className="text-4xl font-black text-white">R$ 65</span>
                  <span className="text-zinc-400 font-bold mb-1">/mês</span>
                </div>
              </div>

              <div className="bg-zinc-800/60 rounded-xl p-3 text-xs text-zinc-400 font-medium leading-snug">
                Acesso completo ao sistema de gestão. Ideal para quem quer começar a se organizar e vender pelo WhatsApp.
              </div>

              <div className="flex flex-col gap-2 text-sm">
                {[
                  'Catálogo digital com link próprio',
                  'Pedidos via WhatsApp',
                  'Controle de estoque',
                  'Frente de caixa (PDV)',
                  'Painel financeiro',
                  'Cadastro de clientes',
                  'Suporte humanizado',
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-zinc-400">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    {f}
                  </div>
                ))}
              </div>

              <a
                href={WA_VITRINE}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-white font-black py-3 rounded-xl transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Quero o Plano Vitrine
              </a>
            </div>

            {/* Card 3 — Escala (DESTAQUE) */}
            <div className="relative bg-zinc-900 border-2 border-purple-500 rounded-2xl p-7 flex flex-col gap-5 shadow-2xl shadow-purple-900/40">

              <div className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-purple-600 text-white text-xs font-black px-5 py-1.5 rounded-full shadow-lg shadow-purple-900/50">
                ⭐ Mais Vantajoso
              </div>

              <div className="mt-3">
                <p className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-1">Para economizar no longo prazo</p>
                <h3 className="text-2xl font-black text-white">Escala</h3>
              </div>

              <div>
                <p className="text-sm text-zinc-500 font-medium">Pagamento anual</p>
                <div className="flex items-end gap-1.5 mt-0.5">
                  <span className="text-5xl font-black text-white">R$ 600</span>
                  <span className="text-zinc-400 font-bold mb-1">/ano</span>
                </div>
                <p className="text-sm text-emerald-400 font-bold mt-1.5">Equivalente a R$ 50/mês — economia de 23%</p>
              </div>

              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3 text-xs font-medium leading-snug text-zinc-300">
                Todas as funções do Vitrine, com a possibilidade de integrar vendas online ao seu catálogo.
              </div>

              <div className="flex flex-col gap-2 text-sm">
                {[
                  'Tudo do Plano Vitrine',
                  'Integração de vendas online',
                  'Checkout com pagamento integrado',
                  'Relatórios avançados',
                  'Prioridade no suporte',
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                    {f}
                  </div>
                ))}
              </div>

              <a
                href={WA_ESCALA}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-black py-4 rounded-xl transition-colors shadow-lg shadow-purple-900/40 text-lg"
              >
                <MessageCircle className="w-5 h-5" />
                Quero o Plano Escala →
              </a>
            </div>

          </div>

          {/* Card Elite — full width horizontal */}
          <div className="relative mt-6">
            <div className="absolute -inset-1 bg-gradient-to-r from-amber-500/30 via-yellow-300/20 to-amber-500/30 rounded-3xl blur-xl pointer-events-none" />
            <div className="absolute -inset-px bg-gradient-to-r from-amber-400/40 via-yellow-200/10 to-amber-400/40 rounded-2xl pointer-events-none" />

            <div className="relative bg-zinc-900 border border-amber-400/40 rounded-2xl p-7 shadow-2xl shadow-amber-500/10 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-yellow-400/5 pointer-events-none" />

              <div className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-black px-5 py-1.5 rounded-full shadow-lg shadow-amber-500/40">
                ♾️ Autoridade Total — Domínio Próprio Incluído
              </div>

              <div className="relative flex flex-col md:flex-row gap-8 mt-3">

                {/* Left — preço */}
                <div className="flex flex-col gap-4 md:w-72 shrink-0">
                  <div>
                    <p className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-1">Para quem quer o máximo</p>
                    <h3 className="text-3xl font-black text-white">Elite</h3>
                  </div>

                  <div>
                    <div className="flex items-end gap-1.5">
                      <span className="text-6xl font-black text-white leading-none">R$ 1.300</span>
                    </div>
                    <p className="text-sm text-amber-400 font-bold mt-2">Pagamento único — acesso vitalício</p>
                  </div>

                  <div className="bg-amber-500/10 border border-amber-400/20 rounded-xl p-3 text-sm font-medium leading-snug space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400">Domínio + hospedagem</span>
                      <span className="text-zinc-300 font-black">R$ 150/ano</span>
                    </div>
                    <p className="text-xs text-zinc-500 pt-1 border-t border-amber-400/10">
                      Sua loja em www.sualoja.com.br — autoridade de verdade.
                    </p>
                  </div>

                  <a
                    href={WA_ELITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-zinc-950 font-black py-4 rounded-xl transition-all shadow-lg shadow-amber-500/30 text-lg"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Quero o Plano Elite →
                  </a>
                </div>

                {/* Divider */}
                <div className="hidden md:block w-px bg-zinc-800 shrink-0" />
                <div className="block md:hidden h-px bg-zinc-800 w-full" />

                {/* Right — benefícios */}
                <div className="flex-1 flex flex-col gap-3">
                  <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-1">Tudo incluso, para sempre:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'Todos os benefícios do Plano Escala',
                      'Acesso vitalício à plataforma',
                      'Domínio próprio (www.sualoja.com.br)',
                      'Todas as atualizações futuras',
                      'Checkout com pagamento integrado',
                      'Controle completo de estoque',
                      'PDV para vendas presenciais',
                      'Suporte prioritário direto com os devs',
                    ].map((f) => (
                      <div key={f} className="flex items-center gap-2 text-zinc-300 text-sm">
                        <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                        {f}
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto pt-4 border-t border-zinc-800">
                    <div className="flex items-start gap-3 bg-amber-500/5 border border-amber-400/15 rounded-xl p-4">
                      <span className="text-2xl shrink-0">♾️</span>
                      <p className="text-sm text-zinc-300 font-medium leading-relaxed">
                        <span className="text-white font-black">Pague uma vez, use para sempre.</span>{' '}
                        Apenas a taxa anual de domínio e hospedagem (R$ 150/ano) para manter sua loja no ar com endereço próprio.
                      </p>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>

        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 px-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl font-black tracking-tighter text-center mb-10">
            Dúvidas <span className="text-purple-400">frequentes</span>
          </h2>

          <div className="space-y-4">
            {[
              {
                q: 'Qual a diferença entre os planos?',
                a: 'Presença Digital é um cartão de visitas online com agendamento — sem painel de gestão. Vitrine e Escala são a plataforma completa com estoque, PDV, financeiro e pedidos via WhatsApp. O Escala inclui também checkout com pagamento integrado. O Elite é o acesso vitalício com domínio próprio.',
              },
              {
                q: 'Os pedidos chegam de que forma?',
                a: 'No Plano Presença Digital e Vitrine, os pedidos são encaminhados automaticamente para o seu WhatsApp com todos os detalhes (produtos, quantidades, endereço). No Plano Escala e Elite, você também pode integrar pagamento online diretamente na sua vitrine.',
              },
              {
                q: 'O que é o PDV (Frente de Caixa)?',
                a: 'É uma tela do painel para registrar vendas feitas presencialmente — sem precisar abrir a vitrine. Você seleciona os produtos, aplica desconto, registra a forma de pagamento e o pedido já entra no sistema integrado ao estoque.',
              },
              {
                q: 'Posso usar meu próprio link personalizado?',
                a: 'Sim! Todos os planos recebem um link no formato monmenu.com.br/seu-negocio. Nos planos Escala e Elite você também pode adicionar um domínio próprio (www.sualoja.com.br).',
              },
              {
                q: 'Como funciona o suporte?',
                a: 'Atendimento humanizado e direto com a equipe que desenvolve a plataforma — sem robô, sem fila. Nos planos Escala e Elite o suporte é prioritário.',
              },
              {
                q: 'E se eu quiser cancelar?',
                a: 'Sem fidelidade abusiva. Cancele quando quiser, sem multas. Acreditamos que você vai ficar pelos resultados.',
              },
            ].map((item, i) => (
              <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                <h3 className="font-black text-white text-base mb-2">{item.q}</h3>
                <p className="text-sm text-zinc-400 font-medium leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section id="contato" className="py-28 px-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-purple-900/10 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-700/20 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative z-10 max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter mb-4">
            Pronto para <span className="text-purple-400">decolar?</span>
          </h2>
          <p className="text-zinc-400 font-medium mb-10 text-lg">
            Fale com nosso especialista e ativamos sua loja ainda hoje.
          </p>

          <div className="flex flex-col gap-3 max-w-sm mx-auto mb-10">
            {[
              'Catálogo digital com link próprio',
              'Pedidos no WhatsApp sem comissão',
              'Frente de caixa (PDV) integrada',
              'Gestão financeira e de estoque',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-left">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="text-sm font-semibold text-zinc-300">{item}</span>
              </div>
            ))}
          </div>

          <a
            href={WA_SPECIALIST}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-lg px-10 py-5 rounded-2xl transition-colors active:scale-95"
          >
            <MessageCircle className="w-6 h-6" />
            Falar com Especialista agora
          </a>

          <p className="text-xs text-zinc-600 mt-5 font-medium">
            Resposta em até 1 hora nos dias úteis.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-800/60 py-10 px-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="text-xl font-black tracking-tighter">
            Mon<span className="text-purple-500">Menu</span>
          </span>
          <p className="text-xs text-zinc-500 font-medium text-center">
            Plataforma de gestão e vendas para negócios locais.
          </p>
          <p className="text-xs text-zinc-600 font-medium">
            © 2026 MonMenu. Todos os direitos reservados.
          </p>
        </div>
      </footer>

    </main>
  )
}
