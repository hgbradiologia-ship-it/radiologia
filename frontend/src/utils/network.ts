/**
 * Utilitários para verificação de rede e IPs locais
 */

/**
 * Verifica se o hostname é um IP local ou localhost
 * Permite: localhost, 127.0.0.1, IPs privados (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
 */
export function isLocalNetwork(hostname: string): boolean {
  if (!hostname) return false
  
  // localhost e 127.0.0.1
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    return true
  }
  
  // IPs privados: 192.168.x.x
  if (hostname.startsWith('192.168.')) {
    return true
  }
  
  // IPs privados: 10.x.x.x
  if (hostname.startsWith('10.')) {
    return true
  }
  
  // IPs privados: 172.16.x.x - 172.31.x.x
  if (hostname.startsWith('172.')) {
    const parts = hostname.split('.')
    if (parts.length >= 2) {
      const secondOctet = parseInt(parts[1], 10)
      if (secondOctet >= 16 && secondOctet <= 31) {
        return true
      }
    }
  }
  
  // Verificar se é um formato de IP válido (pode ser IP local)
  const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
  if (ipRegex.test(hostname)) {
    // Se for um IP válido, considerar como local (desenvolvimento)
    return true
  }
  
  return false
}

/**
 * Verifica se o contexto é seguro para WebRTC
 * WebRTC funciona em HTTPS ou em IPs locais/localhost
 */
export function isSecureContextForWebRTC(): boolean {
  if (typeof window === 'undefined') return false
  
  // HTTPS sempre é seguro
  if (window.location.protocol === 'https:') {
    return true
  }
  
  // Verificar se é localhost ou IP local
  return isLocalNetwork(window.location.hostname)
}

/**
 * Obtém a URL base da API baseada no ambiente
 * @deprecated Use API_URL from '@/config/api' instead
 * Esta função mantém compatibilidade com código legado
 */
export function getApiUrl(): string {
  // Importar função centralizada dinamicamente para evitar dependência circular
  if (typeof window !== 'undefined') {
    try {
      // Usar função centralizada que já detecta IPs locais corretamente
      const { getApiUrl: getApiUrlFromConfig } = require('@/config/api')
      return getApiUrlFromConfig()
    } catch (e) {
      const hostname = window.location.hostname
      if (isLocalNetwork(hostname)) {
        return `http://${hostname}${window.location.port ? ':' + window.location.port : ''}/api`
      }
      return window.location.origin + '/api'
    }
  }
  return process.env.NEXT_PUBLIC_API_URL || ''
}

