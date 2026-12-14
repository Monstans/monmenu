'use client';

export const runtime = 'edge'

import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function LojaLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [carregando, setCarregando] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);

    try {
      const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${API}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha: password }),
        credentials: 'include',   // allows backend to set httpOnly cookie
      });

      if (!res.ok) {
        const erro = await res.json().catch(() => ({ detail: 'Credenciais inválidas.' }));
        throw new Error(erro.detail || 'Credenciais inválidas.');
      }

      const dados = await res.json();

      // Store loja_id for UI use; token stored in localStorage for Authorization header fallback
      localStorage.setItem('monmenu_loja_id', dados.loja_id);
      localStorage.setItem('monmenu_auth_token', dados.token);

      // Mirror cookie for Next.js middleware (SameSite=Lax for same-domain dev)
      document.cookie = `monmenu_auth=${dados.token}; path=/; max-age=86400; SameSite=Lax`;

      router.push('/painel');
    } catch (error: any) {
      alert(error.message || 'Erro ao conectar. Verifique se o servidor está rodando.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-black text-white tracking-tighter mb-2">
            Mon<span className="text-purple-500">Menu</span>
          </h1>
          <p className="text-zinc-400 text-sm font-medium">
            Acesse o centro de comando da sua operação.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-2">E-mail</label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Mail className="h-5 w-5 text-zinc-500 group-focus-within:text-purple-400 transition-colors" />
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={carregando}
                className="block w-full pl-11 pr-4 py-3.5 border border-zinc-800 rounded-xl bg-zinc-950/50 text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-300 disabled:opacity-50"
                placeholder="voce@suahamburgueria.com.br"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-semibold text-zinc-300">Senha</label>
            </div>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-zinc-500 group-focus-within:text-purple-400 transition-colors" />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={carregando}
                className="block w-full pl-11 pr-4 py-3.5 border border-zinc-800 rounded-xl bg-zinc-950/50 text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-300 disabled:opacity-50"
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="w-full flex items-center justify-center py-3.5 px-4 rounded-xl text-sm font-bold text-white bg-purple-600 hover:bg-purple-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-zinc-950 focus:ring-purple-500 transition-colors group mt-4 disabled:opacity-70"
          >
            {carregando ? (
              <>
                <Loader2 className="mr-2 w-5 h-5 animate-spin" />
                Autenticando...
              </>
            ) : (
              <>
                Acessar Painel
                <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-zinc-800 text-center">
          <p className="text-xs text-zinc-500 font-medium">Sistema restrito e protegido.</p>
        </div>
      </div>
    </div>
  );
}
