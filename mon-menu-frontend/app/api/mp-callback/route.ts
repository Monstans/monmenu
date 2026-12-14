export const runtime = 'edge';

import { NextRequest, NextResponse } from 'next/server';

const API = process.env.NEXT_PUBLIC_API_URL || 'https://api.monmenu.com.br';

/**
 * GET /api/mp-callback?code=AUTH_CODE
 *
 * Mercado Pago redireciona o lojista para cá após autorizar o OAuth.
 * 1. Lê o `code` da query string.
 * 2. Lê o cookie `monmenu_auth` (token do lojista — SameSite=Lax funciona pois é navegação top-level).
 * 3. Envia o code para o backend POST /api/v1/pagamento/mp-connect.
 * 4. Redireciona para /painel/configuracoes?mp=sucesso ou ?mp=erro.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  // Em Edge runtime (Cloudflare), url.origin pode retornar host interno.
  // Usar a variável de ambiente ou o header Host como fallback.
  const base = process.env.NEXT_PUBLIC_SITE_URL
    || `https://${request.headers.get('host') || 'monmenu.com.br'}`;
  const code = url.searchParams.get('code');

  if (!code) {
    return NextResponse.redirect(`${base}/painel/configuracoes?mp=erro&motivo=sem_code`);
  }

  // Ler token do lojista do cookie (set no login com SameSite=Lax)
  const authToken = request.cookies.get('monmenu_auth')?.value;

  if (!authToken) {
    return NextResponse.redirect(`${base}/painel/configuracoes?mp=erro&motivo=nao_autenticado`);
  }

  try {
    const res = await fetch(`${API}/api/v1/pagamento/mp-connect`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ code }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error('[mp-callback] Backend error:', res.status, detail);
      return NextResponse.redirect(`${base}/painel/configuracoes?mp=erro&motivo=backend`);
    }

    return NextResponse.redirect(`${base}/painel/configuracoes?mp=sucesso`);
  } catch (err) {
    console.error('[mp-callback] Fetch error:', err);
    return NextResponse.redirect(`${base}/painel/configuracoes?mp=erro&motivo=rede`);
  }
}
