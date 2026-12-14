export const runtime = 'edge'

import type { Metadata, Viewport } from 'next'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// 1. A MÁGICA DA BARRA DO CELULAR (Server-side) 🔥
export async function generateViewport({ 
  params 
}: { 
  params: Promise<{ slug: string }> 
}): Promise<Viewport> {
  try {
    const { slug } = await params
    const res = await fetch(`${API}/api/v1/lojas/slug/${slug}`, {
      next: { revalidate: 3600 },
    })
    if (res.ok) {
      const loja = await res.json()
      if (loja.cor_primaria) {
        return {
          themeColor: loja.cor_primaria,
        }
      }
    }
  } catch {}
  return { themeColor: '#ea580c' } // Fallback Mon Menu
}

// 2. A MÁGICA DO SEO (Que você já tinha feito perfeito)
export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  try {
    const { slug } = await params
    const res = await fetch(`${API}/api/v1/lojas/slug/${slug}`, {
      next: { revalidate: 3600 },
    })
    if (!res.ok) return {}
    const loja = await res.json()

    const isLandingPage = loja.store_layout_type === 'landing_page'
    const title = isLandingPage
      ? `${loja.nome} — Faça seu Pedido`
      : `${loja.nome} — Cardápio Digital`
    const description = isLandingPage
      ? `Conheça os produtos e faça seu pedido em ${loja.nome}. Agendamento fácil e rápido!`
      : `Faça seu pedido agora no ${loja.nome}. Cardápio completo com entrega rápida!`

    return {
      title,
      description,
      openGraph: {
        title: loja.nome,
        description,
        type: 'website',
        locale: 'pt_BR',
        images: loja.banner_url
          ? [{ url: loja.banner_url, width: 1200, height: 630, alt: loja.nome }]
          : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: loja.nome,
        description,
        images: loja.banner_url ? [loja.banner_url] : [],
      },
    }
  } catch {
    return {}
  }
}

// 3. A MÁGICA DO FUNDO DA TELA (Server-side) 🔥
export default async function SlugLayout({ 
  children,
  params
}: { 
  children: React.ReactNode,
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  let corDaLoja = '#f5f5f5' // Fundo neutro caso dê erro

  try {
    // Como estamos fazendo o mesmo fetch 3 vezes neste arquivo, o Next.js 
    // é inteligente e faz "deduplicação". Ele só bate no seu Python 1 vez!
    const res = await fetch(`${API}/api/v1/lojas/slug/${slug}`, {
      next: { revalidate: 3600 },
    })
    if (res.ok) {
      const loja = await res.json()
      if (loja.cor_primaria) {
        corDaLoja = loja.cor_primaria
      }
    }
  } catch {}

  return (
    <>
      {/* Injetamos um estilo global que força o <body> a ter a cor da loja
        antes mesmo do React carregar no celular do cliente.
      */}
      <style dangerouslySetInnerHTML={{ __html: `
        body { background-color: ${corDaLoja} !important; }
      `}} />
      {children}
    </>
  )
}