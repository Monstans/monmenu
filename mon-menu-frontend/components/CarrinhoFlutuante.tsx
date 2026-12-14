// components/CarrinhoFlutuante.tsx
"use client"

import { useCartStore } from '../store/cart'
import Link from 'next/link'

export function CarrinhoFlutuante() {
  const totalItens = useCartStore((state) => state.totalItens())
  const valorTotal = useCartStore((state) => state.valorTotal())

  if (totalItens === 0) return null;

  return (
    <div className="fixed bottom-6 left-0 right-0 px-4 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
      <Link href="/carrinho" className="max-w-md mx-auto bg-[var(--brand-primary)] text-white p-4 rounded-2xl shadow-2xl flex justify-between items-center cursor-pointer active:scale-95 transition-transform">

        <div className="flex flex-col">
          <span className="font-bold text-xs bg-white/20 w-max px-2 py-0.5 rounded-md uppercase tracking-wider">
            {totalItens} {totalItens === 1 ? 'item' : 'itens'}
          </span>
          <span className="font-extrabold text-lg mt-0.5">
            R$ {valorTotal.toFixed(2).replace('.', ',')}
          </span>
        </div>

        <div className="font-bold text-sm flex items-center gap-2 uppercase tracking-wide">
          Ver pedido
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
          </svg>
        </div>

      </Link>
    </div>
  )
}
