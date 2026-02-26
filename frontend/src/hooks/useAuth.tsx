'use client'

import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react'
import axios from 'axios'
import { API_URL } from '@/config/api'

interface User {
  id: number
  name: string
  email: string
  role: string
}

interface AuthContextType {
  user: User | null
  token: string | null
  loading: boolean
  requiresHospitalSelection: boolean
  hospitais: any[] | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  selectHospital: (hospitalId: number) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [requiresHospitalSelection, setRequiresHospitalSelection] = useState(false)
  const [hospitais, setHospitais] = useState<any[] | null>(null)

  useEffect(() => {
    // Limpar dados inválidos primeiro
    try {
      const storedToken = localStorage.getItem('token')
      const storedUser = localStorage.getItem('user')

      // Verificar se os valores são válidos
      if (!storedToken || !storedUser) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setLoading(false)
        return
      }

      // Verificar se são strings inválidas
      if (
        storedToken === 'undefined' ||
        storedToken === 'null' ||
        storedUser === 'undefined' ||
        storedUser === 'null' ||
        storedToken.trim() === '' ||
        storedUser.trim() === ''
      ) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setLoading(false)
        return
      }

      // Tentar fazer parse
      try {
        const parsedUser = JSON.parse(storedUser)
        // Verificar se o objeto parseado é válido
        if (parsedUser && typeof parsedUser === 'object' && parsedUser.id) {
          setToken(storedToken)
          setUser(parsedUser)
        } else {
          throw new Error('User object invalid')
        }
      } catch (parseError) {
        console.error('Erro ao fazer parse do usuário do localStorage:', parseError)
        // Limpar dados inválidos
        localStorage.removeItem('token')
        localStorage.removeItem('user')
      }
    } catch (error) {
      console.error('Erro ao acessar localStorage:', error)
      // Limpar tudo em caso de erro
      try {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
      } catch (e) {
        // Ignorar erros ao limpar
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const login = async (email: string, password: string) => {
    try {
      const response = await axios.post(
        `${API_URL}/login`,
        { email, password },
        {
          headers: {
            'Content-Type': 'application/json',
          },
          withCredentials: true,
        }
      )

      const { token: newToken, user: newUser, requires_hospital_selection, hospitais: hospitaisList } = response.data
      
      // Sempre salvar o token (necessário para selectHospital)
      setToken(newToken)
      localStorage.setItem('token', newToken)
      
      // Se requer seleção de hospital, não salvar user ainda (aguardar seleção)
      if (requires_hospital_selection && hospitaisList && hospitaisList.length > 0) {
        // Atualizar estados para mostrar o campo de seleção
        setRequiresHospitalSelection(true)
        setHospitais(hospitaisList)
        // NÃO definir user ainda - aguardar seleção
        return
      }
      
      // Se não requer seleção, salvar normalmente
      setRequiresHospitalSelection(false)
      setHospitais(null)
      setUser(newUser)
      localStorage.setItem('user', JSON.stringify(newUser))
    } catch (error: any) {
      const errData = error.response?.data
      const errorMessage =
        (errData?.errors && Object.values(errData.errors).flat()[0]) ||
        errData?.message ||
        'Erro ao fazer login'
      throw new Error(typeof errorMessage === 'string' ? errorMessage : 'Erro ao fazer login')
    }
  }

  const selectHospital = async (hospitalId: number) => {
    try {
      // Usar token do estado ou do localStorage
      const currentToken = token || localStorage.getItem('token')
      if (!currentToken) {
        throw new Error('Token não disponível')
      }
      
      const response = await axios.post(
        `${API_URL}/select-hospital`,
        { hospital_id: hospitalId },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentToken}`,
          },
        }
      )

      const { token: newToken, user: newUser } = response.data
      setToken(newToken)
      setUser(newUser)
      setRequiresHospitalSelection(false)
      setHospitais(null)
      
      localStorage.setItem('token', newToken)
      localStorage.setItem('user', JSON.stringify(newUser))
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 'Erro ao selecionar hospital'
      throw new Error(errorMessage)
    }
  }

  const logout = async () => {
    if (token) {
      try {
        await axios.post(
          `${API_URL}/logout`,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )
      } catch (error) {
        console.error('Erro ao fazer logout:', error)
      }
    }

    setToken(null)
    setUser(null)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    
    // Não redirecionar - a modal será aberta automaticamente pelo layout
    // Apenas recarregar a página atual para limpar o estado
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }


  // Criar objeto do contexto diretamente (sem useMemo) para garantir que o React detecte mudanças
  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      loading, 
      requiresHospitalSelection,
      hospitais,
      login, 
      logout,
      selectHospital
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

