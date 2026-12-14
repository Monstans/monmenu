import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Lightweight check for Supabase tokens (Admin e Lojista).
 * Apenas decodifica e verifica a validade (Edge friendly).
 * A validação criptográfica pesada acontece no Backend (FastAPI).
 */
function isTokenExpiredOrInvalid(token: string): boolean {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return true
    
    // Corrige o padding do base64url
    const payloadB64 = parts[1]
    const padding = (4 - (payloadB64.length % 4)) % 4
    const padded = payloadB64 + '='.repeat(padding)
    const base64 = padded.replace(/-/g, '+').replace(/_/g, '/')
    
    // Decodifica o payload e checa a expiração
    const payload = JSON.parse(atob(base64))
    const currentTimestamp = Math.floor(Date.now() / 1000)
    
    return !payload.exp || payload.exp < currentTimestamp
  } catch {
    return true
  }
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname

  // ── Admin barrier (/admin) ──────────────────────────────────────────────────
  if (path.startsWith('/admin')) {
    const cookie = request.cookies.get('monmenu_admin')
    
    // Agora usamos a checagem leve para o Admin também!
    if (!cookie?.value || isTokenExpiredOrInvalid(cookie.value)) {
      return NextResponse.redirect(new URL('/login-comando', request.url))
    }
  }

  // ── Lojista barrier (/painel) ───────────────────────────────────────────────
  if (path.startsWith('/painel')) {
    const crachaLojista = request.cookies.get('monmenu_auth')
    
    if (!crachaLojista?.value || isTokenExpiredOrInvalid(crachaLojista.value)) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}