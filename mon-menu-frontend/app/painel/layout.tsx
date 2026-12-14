'use client';

export const runtime = 'edge'

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ChefHat,
  UtensilsCrossed,
  Wallet,
  Users,
  Settings,
  LogOut,
  ExternalLink,
  Loader2,
  Package,
  CalendarDays,
  Store,
  Flower2,
  ShoppingBag,
  MonitorSmartphone,
} from 'lucide-react';

import { API } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // KDS kiosk: full-screen, no sidebar/header/nav
  if (pathname === '/painel/cozinha') {
    return <div className="min-h-screen bg-zinc-950">{children}</div>;
  }

  const [lojaId, setLojaId] = useState<string | null>(null);
  const [dadosLoja, setDadosLoja] = useState<any>(null);

  useEffect(() => {
    const idLogado = localStorage.getItem('monmenu_loja_id');
    if (!idLogado) { router.push('/login'); return; }
    setLojaId(idLogado);
  }, [router]);

  useEffect(() => {
    if (!lojaId) return;
    fetch(`${API}/api/v1/lojas/${lojaId}`, {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then(r => r.ok ? r.json() : null)
      .then(dados => { if (dados) setDadosLoja(dados); })
      .catch(console.error);
  }, [lojaId]);

  const handleLogout = () => {
    localStorage.removeItem('monmenu_loja_id');
    localStorage.removeItem('monmenu_auth_token');
    document.cookie = 'monmenu_auth=; path=/; max-age=0';
    router.push('/login');
  };

  const isLandingPage = dadosLoja?.store_layout_type === 'landing_page';
  const isVitrineDigital = dadosLoja?.store_layout_type === 'vitrine_digital';

  const NAV_ITEMS = isVitrineDigital
    ? [
        { href: '/painel',                 label: 'Visão Geral',    icon: LayoutDashboard },
        { href: '/painel/pdv',             label: 'Ponto de Venda', icon: MonitorSmartphone },
        { href: '/painel/pedidos',         label: 'Pedidos',        icon: ShoppingBag },
        { href: '/painel/cardapio',        label: 'Catálogo',       icon: UtensilsCrossed },
        { href: '/painel/financeiro',      label: 'Financeiro',     icon: Wallet },
        { href: '/painel/estoque',         label: 'Estoque',        icon: Package },
        { href: '/painel/clientes',        label: 'Clientes',       icon: Users },
        { href: '/painel/configuracoes',   label: 'Configurações',  icon: Settings },
      ]
    : isLandingPage
    ? [
        { href: '/painel',                 label: 'Visão Geral',    icon: LayoutDashboard },
        { href: '/painel/pdv',             label: 'Ponto de Venda', icon: MonitorSmartphone },
        { href: '/painel/agendamentos',    label: 'Agendamentos',   icon: CalendarDays },
        { href: '/painel/cardapio',        label: 'Catálogo',       icon: Flower2 },
        { href: '/painel/financeiro',      label: 'Financeiro',     icon: Wallet },
        { href: '/painel/estoque',         label: 'Estoque',        icon: Package },
        { href: '/painel/clientes',        label: 'Clientes',       icon: Users },
        { href: '/painel/configuracoes',   label: 'Configurações',  icon: Settings },
      ]
    : [
        { href: '/painel',                 label: 'Visão Geral',       icon: LayoutDashboard },
        { href: '/painel/pdv',             label: 'Ponto de Venda',    icon: MonitorSmartphone },
        { href: '/painel/pedidos',         label: 'Cozinha & Pedidos', icon: ChefHat },
        { href: '/painel/cardapio',        label: 'Cardápio',          icon: UtensilsCrossed },
        { href: '/painel/financeiro',      label: 'Financeiro',        icon: Wallet },
        { href: '/painel/estoque',         label: 'Estoque',           icon: Package },
        { href: '/painel/clientes',        label: 'Clientes',          icon: Users },
        { href: '/painel/configuracoes',   label: 'Configurações',     icon: Settings },
      ];

  const navClass = (href: string) => {
    const isActive = pathname === href;
    return isActive
      ? 'flex items-center gap-3 px-3 py-2.5 bg-purple-500/10 text-purple-400 rounded-xl font-semibold transition-colors border border-purple-500/20 text-sm'
      : 'flex items-center gap-3 px-3 py-2.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl font-medium transition-colors text-sm';
  };

  const inicialLoja = dadosLoja?.nome ? dadosLoja.nome.charAt(0).toUpperCase() : 'M';

  const verLojaHref = dadosLoja?.slug ? `/${dadosLoja.slug}` : '#';
  const verLojaLabel = (isLandingPage || isVitrineDigital) ? 'Ver Loja' : 'Ver Cardápio';

  return (
    <div className="min-h-screen bg-zinc-950 flex font-sans text-zinc-100 overflow-hidden">

      {/* SIDEBAR */}
      <aside className="w-60 bg-zinc-900 border-r border-zinc-800 flex flex-col justify-between hidden md:flex z-20 shrink-0">
        <div>
          {/* Logo */}
          <div className="h-16 flex items-center px-6 border-b border-zinc-800">
            <span className="text-lg font-black text-white tracking-tighter">
              Mon<span className="text-purple-500">Menu</span>
            </span>
          </div>

          {/* Nav */}
          <nav className="p-3 space-y-0.5 mt-2">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={navClass(href)}>
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Logout */}
        <div className="p-3 border-t border-zinc-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/5 rounded-xl font-medium text-sm transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">

        {/* Header */}
        <header className="h-16 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between px-6 z-10 shrink-0 hidden md:flex">
          {dadosLoja ? (
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black text-white shrink-0"
                style={{ backgroundColor: dadosLoja.cor_primaria || '#9333ea' }}
              >
                {inicialLoja}
              </div>
              <div>
                <p className="text-sm font-bold text-white leading-tight">{dadosLoja.nome}</p>
                <p className={`text-xs font-medium ${dadosLoja.loja_aberta ? 'text-emerald-400' : 'text-red-400'}`}>
                  {dadosLoja.loja_aberta ? 'Aberta · recebendo pedidos' : 'Fechada'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-purple-500 animate-spin" />
              <span className="text-sm text-zinc-500 font-medium">Carregando...</span>
            </div>
          )}

          <Link
            href={verLojaHref}
            target="_blank"
            className="flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 rounded-lg transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {verLojaLabel}
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-0">
          {children}
        </main>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-zinc-900 border-t border-zinc-800 flex items-center justify-around px-2 py-2">
        {NAV_ITEMS
          .filter(n => !['/painel/clientes', '/painel/estoque'].includes(n.href))
          .map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 px-2 py-1.5 rounded-xl transition-colors ${active ? 'text-purple-400' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[9px] font-bold">{label.split(' ')[0]}</span>
              </Link>
            );
          })}
      </nav>
    </div>
  );
}
