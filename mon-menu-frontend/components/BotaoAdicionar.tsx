// components/BotaoAdicionar.tsx
"use client" // <-- Roda no celular!

import { useCartStore } from '../store/cart'

export function BotaoAdicionar({ produto }: { produto: any }) {
  // Puxa a ação de adicionar do nosso cérebro Zustand
  const adicionarItem = useCartStore((state) => state.adicionarItem)

  return (
    <button 
      onClick={() => adicionarItem(produto)}
      className="bg-[var(--brand-primary)] text-white font-bold text-sm px-6 py-1.5 rounded-full shadow-md active:scale-95 transition-all w-full"
    >
      Adicionar
    </button>
  )
}