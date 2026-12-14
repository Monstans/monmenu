import Link from 'next/link'
import { Home, UtensilsCrossed } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950 font-sans p-6 text-center">
      <UtensilsCrossed className="w-16 h-16 text-purple-500/40 mb-6" />
      <p className="text-8xl font-black text-purple-500 leading-none mb-3">404</p>
      <h1 className="text-2xl font-black text-white mb-2">Página não encontrada</h1>
      <p className="text-zinc-400 text-sm mb-8 max-w-xs">
        O link que você acessou não existe ou foi removido.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white font-bold px-6 py-3 rounded-2xl transition-colors"
      >
        <Home className="w-4 h-4" /> Voltar ao início
      </Link>
    </div>
  )
}
