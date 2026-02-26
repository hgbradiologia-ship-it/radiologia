'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { ToastContainer } from '@/components/ui/Toast'
import ErrorBoundary from '@/components/ErrorBoundary'

const DynamicPWAInstallPrompt = dynamic(() => import('@/components/mobile/PWAInstallPrompt'), {
  ssr: false,
  loading: () => null,
})

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [isMounted, setIsMounted] = useState(false)
  useEffect(() => {
    setIsMounted(true)
  }, [])

  const isGestaoPage = pathname?.startsWith('/gestao') ?? false

  // Prevenir FOUC (Flash of Unstyled Content)
  // Adicionar a classe 'loaded' imediatamente após a montagem do componente
  useEffect(() => {
    if (typeof document !== 'undefined') {
      // Usar requestAnimationFrame para garantir que seja executado após o primeiro paint
      requestAnimationFrame(() => {
        document.documentElement.classList.add('loaded')
      })
    }
  }, [])

  // Registrar Service Worker para PWA (omitir se falhar por certificado SSL)
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          console.log('Service Worker registrado com sucesso:', registration.scope)
        })
        .catch((error) => {
          if (error?.name === 'SecurityError' || (error?.message && String(error.message).includes('SSL certificate'))) {
            // Certificado SSL inválido ou misto: não registar SW; não poluir a consola
            return
          }
          console.warn('Service Worker não registado:', error?.message || error)
        })
    }
  }, [])

  // Suppress Jitsi audio sink errors (harmless browser security restriction)
  useEffect(() => {
    const originalError = console.error
    const originalWarn = console.warn

    // Filter out Jitsi audio sink errors and Daily.co postMessage errors
    const errorHandler = (...args: any[]) => {
      const errorMessage = args.join(' ')
      // Suppress "A user gesture is required" errors from Jitsi's audio sink selection
      if (
        errorMessage.includes('NotAllowedError') &&
        errorMessage.includes('user gesture is required') &&
        (errorMessage.includes('AbstractAudio') || errorMessage.includes('setting sink'))
      ) {
        // Silently ignore these errors - they're harmless browser security restrictions
        return
      }
      // Suppress Daily.co postMessage errors (can occur during frame creation but frame may still work)
      if (
        errorMessage.includes('postMessage') &&
        errorMessage.includes('null is not an object')
      ) {
        return
      }
      // Suppress WebRTC "not supported or suppressed" (HTTP/local; modal já mostra mensagem amigável)
      if (
        errorMessage.includes('WebRTC not supported') ||
        errorMessage.includes('not supported or suppressed') ||
        (errorMessage.includes('Erro ao criar frame') && (errorMessage.includes('WebRTC') || errorMessage.includes('suppressed')))
      ) {
        return
      }
      originalError.apply(console, args)
    }

    const warnHandler = (...args: any[]) => {
      const warnMessage = args.join(' ')
      // Suppress related warnings
      if (
        warnMessage.includes('Error setting sink') ||
        (warnMessage.includes('NotAllowedError') && warnMessage.includes('user gesture')) ||
        (warnMessage.includes('Feature Policy') && warnMessage.includes('autoplay'))
      ) {
        return
      }
      originalWarn.apply(console, args)
    }

    // Override console methods
    console.error = errorHandler
    console.warn = warnHandler

    // Also catch unhandled promise rejections
    const unhandledRejectionHandler = (event: PromiseRejectionEvent) => {
      const error = event.reason
      if (
        error?.name === 'NotAllowedError' &&
        (error?.message?.includes('user gesture is required') ||
          error?.stack?.includes('AbstractAudio') ||
          error?.stack?.includes('setSinkId'))
      ) {
        event.preventDefault()
        return
      }
      // Suppress Daily.co postMessage errors in unhandled rejections
      if (
        error?.message?.includes('postMessage') &&
        error?.message?.includes('null is not an object')
      ) {
        event.preventDefault()
        return
      }
    }

    window.addEventListener('unhandledrejection', unhandledRejectionHandler)

    return () => {
      // Restore original console methods
      console.error = originalError
      console.warn = originalWarn
      window.removeEventListener('unhandledrejection', unhandledRejectionHandler)
    }
  }, [])

  return (
    <ErrorBoundary>
      <div suppressHydrationWarning>
        <main suppressHydrationWarning className="pb-16 md:pb-0">{children}</main>
        {isMounted && isGestaoPage && <DynamicPWAInstallPrompt />}
        <ToastContainer />
      </div>
    </ErrorBoundary>
  )
}

