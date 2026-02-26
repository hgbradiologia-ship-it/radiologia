/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // Export estático: gera pasta out/ para o Docker/Nginx servir (página nova)
  output: 'export',
  swcMinify: false,
  typescript: {
    ignoreBuildErrors: true, // Temporário - permitir build mesmo com erros de tipo
  },
  images: {
    unoptimized: true,
  },
  // Encaminhar /storage para o backend (Laravel) para logos e ficheiros
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || ''
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || apiUrl.replace(/\/api\/?$/, '') || 'http://localhost:8000'
    const base = backendUrl.replace(/\/$/, '')
    return [
      { source: '/storage/:path*', destination: `${base}/storage/:path*` },
    ]
  },
  // PWA Configuration
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json',
          },
        ],
      },
      {
        // Headers para todas as rotas - permitir WebRTC, câmera e microfone
        source: '/:path*',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'camera=*, microphone=*, geolocation=*',
          },
          // Remover X-Powered-By (será feito pelo Nginx, mas adicionamos aqui também)
          {
            key: 'X-Powered-By',
            value: '',
          },
        ],
      },
    ]
  },
  env: {
    // Não usar domínio antigo. Em browser usa-se sempre a origem actual (getApiUrl).
    // Para SSR/Docker definir NEXT_PUBLIC_API_URL no build (ex: http://172.20.10.8/api).
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || '',
  },
  webpack: (config, { isServer }) => {
    // Configuração para módulos ESM como @daily-co/daily-js
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      }
    }
    
    // Configuração para xlsx - externo no servidor, permitir no cliente
    if (isServer) {
      config.externals = config.externals || []
      if (Array.isArray(config.externals)) {
        config.externals.push('xlsx')
      } else {
        config.externals = [config.externals, 'xlsx']
      }
    }
    
    // Ignorar xlsx no lado do servidor durante análise estática
    if (isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'xlsx': false,
      }
    }
    
    // Configuração para módulos ESM
    config.experiments = {
      ...config.experiments,
      topLevelAwait: true,
    }
    
    return config
  },
}

module.exports = nextConfig

