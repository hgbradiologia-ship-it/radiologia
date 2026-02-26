'use client'

import { AuthProvider } from '@/hooks/useAuth'
import LocalStorageCleanup from '@/components/LocalStorageCleanup'
import { ModuleTitleProvider } from '@/contexts/ModuleTitleContext'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalStorageCleanup />
      <AuthProvider>
        <ModuleTitleProvider>
          {children}
        </ModuleTitleProvider>
      </AuthProvider>
    </>
  )
}

