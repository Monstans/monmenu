// app/admin/layout.tsx
'use client'

export const runtime = 'edge'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Store, DollarSign, Users } from 'lucide-react'

const NAV = [
  { href: '/admin',            label: 'Dashboard',       icon: LayoutDashboard },
  { href: '/admin/clientes',   label: 'Clientes',        icon: Users },
  { href: '/admin/lojas',      label: 'Gestão de Lojas', icon: Store },
  { href: '/admin/financeiro', label: 'Faturamento',     icon: DollarSign },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-zinc-950 flex font-sans text-zinc-100">

      {/* SIDEBAR */}
      <aside className="w-60 bg-zinc-950 border-r border-zinc-800 flex flex-col hidden md:flex shrink-0">

        {/* Logo */}
        <div className="h-14 flex items-center px-5 border-b border-zinc-800 gap-2.5">
          <div className="w-7 h-7 bg-orange-600 rounded-lg flex items-center justify-center shrink-0">
            <span className="text-white font-black text-sm">M</span>
          </div>
          <span className="font-black text-base text-white tracking-tight">
            Mon<span className="text-orange-500">Menu</span>
            <span className="ml-1.5 text-[10px] font-bold text-zinc-600 tracking-widest uppercase align-middle">HQ</span>
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          <p className="px-3 mb-3 text-[10px] font-bold text-zinc-700 uppercase tracking-widest">Menu</p>
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
                  active
                    ? 'bg-zinc-800 text-white border border-zinc-700'
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/40'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-zinc-800">
          <div className="flex items-center gap-3 px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-800">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
              <span className="text-orange-400 font-black text-[10px]">CEO</span>
            </div>
            <div>
              <p className="text-sm font-bold text-white">Super Admin</p>
              <p className="text-xs text-zinc-600">Fundador</p>
            </div>
          </div>
        </div>
      </aside>

      {/* CONTEÚDO */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <header className="h-14 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between px-6 z-10 shrink-0">
          <p className="text-sm font-medium text-zinc-500">Centro de Controle</p>
          <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded-full border border-emerald-500/20">
            Sistema operacional
          </span>
        </header>
        <div className="flex-1 overflow-y-auto p-6 bg-zinc-950">
          {children}
        </div>
      </main>

    </div>
  )
}
