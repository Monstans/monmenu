import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Necessário para @cloudflare/next-on-pages
  async rewrites() {
    return [
      {
        // Intercepta ABSOLUTAMENTE TUDO que começar com /api/
        source: '/api/:path*',
        // Repassa exatamente igual para a sua API no Render
        destination: 'https://api.monmenu.com.br/api/:path*',
      },
    ];
  },
};

export default nextConfig;