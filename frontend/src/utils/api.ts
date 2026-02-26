// Importar função centralizada de detecção de API URL
import { getApiUrl } from '@/config/api'

// Obter URL da API em runtime (evita URL vazia no hydration)
function getBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return getApiUrl()
  }
  return process.env.NEXT_PUBLIC_API_URL || ''
}

function extractErrorMessage(error: { message?: string; errors?: Record<string, string[]> }): string {
  if (error?.message) return error.message
  if (error?.errors && typeof error.errors === 'object') {
    const first = Object.values(error.errors).flat()[0]
    if (first) return String(first)
  }
  return ''
}

export const api = {
  get: async (endpoint: string, token?: string) => {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    })

    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`)
    }

    return response.json()
  },

  post: async (endpoint: string, data: any, token?: string) => {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.message || `API Error: ${response.statusText}`)
    }

    return response.json()
  },

  patch: async (endpoint: string, data: any, token?: string) => {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    if (token) {
      ;(headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
    }
    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(data),
    })
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      const msg = extractErrorMessage(error)
      throw new Error(msg || `API Error: ${response.statusText}`)
    }
    return response.json()
  },

  put: async (endpoint: string, data: any, token?: string) => {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      let errorData
      try {
        errorData = await response.json()
      } catch (e) {
        errorData = { message: response.statusText }
      }
      
      // Criar erro com mais detalhes para facilitar debug
      const error = new Error(errorData.message || `API Error: ${response.statusText}`)
      ;(error as any).response = {
        status: response.status,
        statusText: response.statusText,
        data: errorData
      }
      throw error
    }

    return response.json()
  },

  delete: async (endpoint: string, token?: string) => {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'DELETE',
      headers,
    })

    if (!response.ok) {
      // Tentar obter a mensagem de erro detalhada do backend
      try {
        const error = await response.json().catch(() => ({ message: response.statusText }))
        throw new Error(error.message || `API Error: ${response.statusText}`)
      } catch (error: any) {
        // Se já é um Error com mensagem, re-lançar
        if (error instanceof Error) {
          throw error
        }
        // Caso contrário, criar novo erro
        throw new Error(error?.message || `API Error: ${response.statusText}`)
      }
    }

    return response.status === 204 ? null : response.json()
  },

  postFormData: async (endpoint: string, formData: FormData, token?: string) => {
    const headers: HeadersInit = {}
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'POST',
      headers,
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.message || `API Error: ${response.statusText}`)
    }

    return response.json()
  },

  putFormData: async (endpoint: string, formData: FormData, token?: string) => {
    const headers: HeadersInit = {}
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${getBaseUrl()}${endpoint}`, {
      method: 'POST',
      headers: {
        ...headers,
        'X-HTTP-Method-Override': 'PUT',
      },
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.message || `API Error: ${response.statusText}`)
    }

    return response.json()
  },
}

