import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'
import ClientLayout from './ClientLayout'

const inter = Inter({ subsets: ['latin'], display: 'optional' })

export const metadata: Metadata = {
  title: 'Visualizador de Imagens Radiológicos',
  description: 'Visualizador de Imagens Radiológicos',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="alternate icon" href="/favicon.ico" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#2563eb" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Visualizador de Imagens Radiológicos" />
        <link rel="apple-touch-icon" href="/icon-192x192.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <noscript>
          <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
            <p>O site precisa de JavaScript para funcionar. Ativa-o nas definições do browser e recarrega a página.</p>
            <p><a href="/">Recarregar</a></p>
          </div>
        </noscript>
        <Providers>
          <ClientLayout suppressHydrationWarning>{children}</ClientLayout>
        </Providers>
      </body>
    </html>
  )
}

