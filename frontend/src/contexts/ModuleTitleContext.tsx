'use client'

import { createContext, useContext, useState, ReactNode } from 'react'

interface ModuleTitleContextType {
  title: string | null
  setTitle: (title: string | null) => void
}

// Criar um valor padrão para evitar erros quando o provider não estiver disponível
const defaultValue: ModuleTitleContextType = {
  title: null,
  setTitle: () => {
    if (typeof window !== 'undefined') {
      console.warn('ModuleTitleProvider não está disponível. setTitle foi chamado mas não terá efeito.')
    }
  }
}

const ModuleTitleContext = createContext<ModuleTitleContextType>(defaultValue)

export function ModuleTitleProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<string | null>(null)

  return (
    <ModuleTitleContext.Provider value={{ title, setTitle }}>
      {children}
    </ModuleTitleContext.Provider>
  )
}

export function useModuleTitle() {
  const context = useContext(ModuleTitleContext)
  // O contexto sempre terá um valor (defaultValue se o provider não estiver disponível)
  return context
}

