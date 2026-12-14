// components/SidebarLojista.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ChefHat, UtensilsCrossed, Wallet, Settings, LogOut, Bell } from 'lucide-react';

// Recebemos os dados reais da loja via props!
export default function SidebarLojista({ 
  nomeLoja, 
  slugLoja, 
  children 
}: { 
  nomeLoja: string, 
  slugLoja: string,
  children: React.ReactNode 
}) {
  const pathname = usePathname();

  const navLinkClass = (path: string) => {
    return pathname === path
      ? "flex items-center px-4 py-3 bg-purple-500/10 text-purple-400 rounded-xl font-bold transition-all border border-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.15)]"
      : "flex items-center px-4 py-3 text-zinc-400 hover:text-white hover:bg-zinc-800/50 rounded-xl font-medium transition-all group";
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex font-sans text-zinc-100 overflow-hidden">
      {/* ... [O CÓDIGO DO MENU LATERAL (ASIDE) FICA IGUAL AQUI] ... */}
      
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-800/80 flex items-center justify-between px-8 z-10 hidden md:flex">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center font-bold text-white mr-3 shadow-[0_0_10px_rgba(168,85,247,0.5)]">
              {nomeLoja.charAt(0)} {/* Puxa a primeira letra real da loja */}
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">{nomeLoja}</p>
              <p className="text-xs text-zinc-500 font-medium">Loja Aberta • Recebendo pedidos</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <button className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-full transition-colors relative">
              <Bell className="w-5 h-5" />
            </button>
            {/* O LINK DINÂMICO E REAL AQUI! */}
            <Link 
              href={`/${slugLoja}`} 
              target="_blank"
              className="text-sm font-bold text-white bg-zinc-800 hover:bg-zinc-700 px-4 py-2 rounded-lg border border-zinc-700 transition-colors"
            >
              Ver Cardápio Ao Vivo
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden relative">
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-900/10 blur-[150px] rounded-full pointer-events-none"></div>
          <div className="relative z-10 h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}