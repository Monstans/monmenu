"use client"

export const runtime = 'edge'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCartStore } from '../../../store/cart'
import {
  ChevronLeft, Minus, Plus, Trash2, ShoppingBag,
  ArrowRight, Tag, Receipt
} from 'lucide-react'

export default function CarrinhoPage() {
  const params = useParams()
  const slug = params.slug as string
  const { itens, removerItem, alterarQuantidade, valorTotal, limparCarrinho } = useCartStore()
  const [corPrimaria, setCorPrimaria] = useState('#ea580c')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setCorPrimaria(localStorage.getItem('monmenu_loja_cor') || '#ea580c')
  }, [])

  const totalItens = itens.reduce((acc, item) => acc + item.quantidade, 0)
  const subtotal = valorTotal()

  if (!mounted) return null

  if (itens.length === 0) {
    return (
      <main
        className="min-h-screen flex flex-col items-center justify-center p-8 bg-zinc-50"
        style={{ '--brand': corPrimaria } as React.CSSProperties}
      >
        <div className="text-center max-w-xs animate-in fade-in zoom-in-95 duration-300">
          <div className="w-24 h-24 bg-white rounded-full border border-zinc-100 shadow-sm flex items-center justify-center mx-auto mb-5">
            <ShoppingBag className="w-10 h-10 text-zinc-300" />
          </div>
          <h2 className="text-2xl font-black text-zinc-900 tracking-tight">Pedido vazio</h2>
          <p className="text-sm text-zinc-500 mt-2 font-medium">Volte ao cardápio e adicione produtos para continuar.</p>
          <Link
            href={`/${slug}`}
            className="mt-8 inline-flex items-center gap-2 bg-zinc-900 text-white px-6 py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-zinc-900/10 active:scale-95 transition-all"
          >
            <ChevronLeft className="w-4 h-4" /> Ver cardápio
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main
      className="min-h-screen pb-36 font-sans"
      style={{ backgroundColor: '#f9fafb', '--brand': corPrimaria } as React.CSSProperties}
    >
      {/* ── HEADER ─────────────────────────────── */}
      <header className="bg-white border-b border-zinc-100 sticky top-0 z-20 shadow-sm">
        <div className="max-w-lg mx-auto flex items-center gap-3 px-4 py-4">
          <Link
            href={`/${slug}`}
            className="p-2.5 bg-zinc-50 hover:bg-zinc-100 rounded-xl border border-zinc-200 transition-colors shrink-0"
          >
            <ChevronLeft className="w-5 h-5 text-zinc-600" />
          </Link>
          <div className="flex-1">
            <h1 className="text-xl font-black text-zinc-900 tracking-tight leading-none">Meu Pedido</h1>
            <p className="text-xs text-zinc-500 font-medium mt-0.5">
              {totalItens} {totalItens === 1 ? 'item' : 'itens'} selecionados
            </p>
          </div>
          <button
            onClick={() => { if (confirm('Esvaziar a sacola? Todos os itens serão removidos.')) limparCarrinho() }}
            className="flex items-center gap-1.5 text-xs font-bold text-red-500 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors px-3 py-1.5 rounded-lg"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Esvaziar tudo
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-3">

        {/* ── ITENS ────────────────────────────── */}
        {itens.map((item) => (
          <div
            key={item.cartItemId}
            className="bg-white rounded-2xl p-4 border border-zinc-100 shadow-[0_2px_12px_rgba(0,0,0,0.04)] flex gap-3 animate-in fade-in duration-200"
          >
            {/* Foto */}
            <div className="w-[72px] h-[72px] rounded-xl bg-zinc-50 border border-zinc-100 overflow-hidden shrink-0">
              {item.imagem_url ? (
                <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Tag className="w-5 h-5 text-zinc-300" />
                </div>
              )}
            </div>

            {/* Conteúdo */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="font-bold text-zinc-900 text-sm leading-tight line-clamp-2">{item.nome}</h3>
                <button
                  onClick={() => removerItem(item.cartItemId!)}
                  title="Remover item"
                  className="p-1.5 text-red-500 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {item.observacoes && (
                <p className="text-[11px] text-zinc-400 bg-zinc-50 rounded-lg px-2 py-1 mb-2 line-clamp-1">
                  {item.observacoes}
                </p>
              )}

              <div className="flex items-center justify-between">
                {/* Controle de quantidade */}
                <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-xl p-1">
                  <button
                    onClick={() => {
                      if (item.quantidade <= 1) removerItem(item.cartItemId!)
                      else alterarQuantidade(item.cartItemId!, item.quantidade - 1)
                    }}
                    className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:bg-white rounded-lg transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-black text-zinc-900 w-5 text-center tabular-nums">
                    {item.quantidade}
                  </span>
                  <button
                    onClick={() => alterarQuantidade(item.cartItemId!, item.quantidade + 1)}
                    className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:bg-white rounded-lg transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <span className="font-black text-zinc-900 text-sm tabular-nums">
                  R$ {(item.preco_venda * item.quantidade).toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* ── RESUMO ───────────────────────────── */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-[0_2px_12px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-zinc-50">
            <Receipt className="w-4 h-4 text-zinc-400" />
            <h3 className="font-black text-zinc-900 text-sm uppercase tracking-wider">Resumo do Pedido</h3>
          </div>
          <div className="px-5 py-4 space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-500 font-medium">
                Subtotal ({totalItens} {totalItens === 1 ? 'item' : 'itens'})
              </span>
              <span className="font-bold text-zinc-900 tabular-nums">
                R$ {subtotal.toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-500 font-medium">Taxa de entrega</span>
              <span className="text-zinc-400 font-medium text-xs">Calculada no próximo passo</span>
            </div>
            <div className="pt-3 border-t border-zinc-100 flex justify-between items-center">
              <span className="font-black text-zinc-900">Total estimado</span>
              <span className="font-black text-xl text-zinc-900 tabular-nums">
                R$ {subtotal.toFixed(2).replace('.', ',')}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ── BOTÃO FINALIZAR ──────────────────── */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-xl border-t border-zinc-100 z-30">
        <div className="max-w-lg mx-auto">
          <Link
            href={`/${slug}/checkout`}
            className="w-full flex items-center justify-between text-white p-4 rounded-2xl shadow-lg active:scale-[0.98] transition-all font-black"
            style={{ backgroundColor: corPrimaria }}
          >
            <div className="flex items-center gap-3">
              <div className="bg-white/20 w-9 h-9 flex items-center justify-center rounded-xl text-sm font-black">
                {totalItens}
              </div>
              <span className="text-base tracking-tight">Finalizar Pedido</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base tabular-nums">R$ {subtotal.toFixed(2).replace('.', ',')}</span>
              <ArrowRight className="w-5 h-5 opacity-80" />
            </div>
          </Link>
        </div>
      </div>
    </main>
  )
}
