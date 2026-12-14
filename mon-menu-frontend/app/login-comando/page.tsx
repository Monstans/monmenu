"use client"

export const runtime = 'edge'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function LoginComando() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setCarregando(true)
    setErro('')

    try {
      // 1. O fetch agora chama o nosso próprio domínio para anular o CORS.
      // O Next.js intercepta o "/api-backend" e repassa pro Render.
      const res = await fetch(`/api/v1/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
        credentials: 'include',
      })

      if (!res.ok) {
        setErro('Credenciais inválidas ou acesso negado.')
        setCarregando(false)
        return
      }

      const dados = await res.json()

      // TRAVA DE SEGURANÇA
      if (!dados.token || !dados.refresh_token) {
        console.error("Tokens ausentes na resposta:", dados)
        setErro('O servidor não retornou os tokens de segurança completos.')
        setCarregando(false)
        return
      }

      // 2. SINCRONIZAÇÃO COM O SUPABASE SDK
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: dados.token,
        refresh_token: dados.refresh_token, 
      })

      if (sessionError) {
        console.error('Erro de sessão Supabase:', sessionError.message)
        setErro(`Falha ao sincronizar: ${sessionError.message}`)
        setCarregando(false)
        return
      }

      // 3. COOKIE PARA O MIDDLEWARE (EDGE)
      document.cookie = `monmenu_admin=${dados.token}; path=/; max-age=86400; SameSite=Lax`

      // 4. BACKUP LOCALSTORAGE
      localStorage.setItem('monmenu_auth_token', dados.token)

      // 5. REDIRECIONAMENTO BRUTO
      window.location.href = '/admin'

    } catch (err) {
      console.error('Erro no processo de login:', err)
      setErro('Erro de conexão com o Quartel General. Tente novamente.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col justify-center items-center p-4 selection:bg-orange-500 selection:text-white">
      <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-8 duration-500">
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-orange-500/20 mb-6">
            <span className="text-white font-black text-4xl">M</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            Mon Menu <span className="text-orange-500">HQ</span>
          </h1>
          <p className="text-zinc-500 text-sm mt-2 font-medium tracking-widest uppercase">
            Acesso Restrito
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl">
          <form onSubmit={handleLogin} className="space-y-6">
            {erro && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-400 text-sm font-bold px-4 py-3 rounded-xl text-center">
                {erro}
              </div>
            )}
            
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                E-mail de Comando
              </label>
              <input
                type="email"
                required
                placeholder="Acesso Admin"
                className="w-full bg-zinc-950 border border-zinc-800 text-white rounded-xl px-4 py-3 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                Senha de Acesso
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                className="w-full bg-zinc-950 border border-zinc-800 text-white rounded-xl px-4 py-3 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={carregando}
              className={`w-full font-extrabold py-4 rounded-xl transition-all active:scale-95 mt-4 
                ${carregando 
                  ? 'bg-zinc-600 text-zinc-400 cursor-wait' 
                  : 'bg-white hover:bg-zinc-200 text-zinc-900 shadow-lg shadow-white/5'
                }`}
            >
              {carregando ? 'Verificando...' : 'Autenticar'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}