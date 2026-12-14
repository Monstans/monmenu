/**
 * Auth helpers for all protected API calls.
 *
 * Usage:
 *   import { authHeaders } from '@/lib/auth'
 *   fetch(`${API}/api/v1/clientes/${lojaId}`, { headers: authHeaders() })
 *
 * The Supabase JWT is stored in localStorage (monmenu_auth_token) after login
 * and sent as an Authorization Bearer header on every protected request.
 */

export function authHeaders(): HeadersInit {
  if (typeof window === 'undefined') return {}
  const token = localStorage.getItem('monmenu_auth_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/**
 * Admin-specific fetch: attaches credentials so the httpOnly admin cookie
 * is included automatically by the browser (cross-origin with credentials).
 */
export function adminFetchOptions(overrides: RequestInit = {}): RequestInit {
  return {
    ...overrides,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(overrides.headers ?? {}),
    },
  }
}

/**
 * Admin fetch options WITH Supabase Bearer token.
 * Required for endpoints protected by require_admin (HTTPBearer).
 */
export async function adminFetchOptionsWithToken(overrides: RequestInit = {}): Promise<RequestInit> {
  let token = ''
  try {
    const { supabase } = await import('@/lib/supabase')
    const { data } = await supabase.auth.getSession()
    token = data.session?.access_token ?? ''
  } catch {}
  return {
    ...overrides,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(overrides.headers ?? {}),
    },
  }
}
