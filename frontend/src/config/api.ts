/**
 * Função para obter a URL da API com detecção automática de IP local.
 * Usa o mesmo protocolo da página (HTTP ou HTTPS) para evitar mixed content.
 */
function getApiUrlInternal(): string {
  if (typeof window !== 'undefined') {
    const currentHost = window.location.hostname
    const protocol = window.location.protocol // "https:" ou "http:"
    const isLocalIp = currentHost === 'localhost' ||
                     currentHost === '127.0.0.1' ||
                     currentHost.startsWith('192.168.') ||
                     currentHost.startsWith('10.') ||
                     (currentHost.startsWith('172.') && /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(currentHost)) ||
                     /^172\.20\./.test(currentHost)

    if (isLocalIp) {
      const port = window.location.port
      // Porta 3000: frontend direto; API via nginx na 80 (ou 443 com HTTPS)
      if (port === '3000') {
        const apiPort = protocol === 'https:' ? 443 : 80
        const suffix = apiPort === 443 ? '' : ':' + String(apiPort)
        return `${protocol}//${currentHost}${suffix}/api`
      }
      const portSuffix = port ? ':' + port : ''
      return `${protocol}//${currentHost}${portSuffix}/api`
    }

    const globalApiUrl = (window as any).__API_URL__
    if (globalApiUrl) return globalApiUrl
    if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL
    return window.location.origin + '/api'
  }
  return process.env.NEXT_PUBLIC_API_URL || ''
}

// Exportar como constante para compatibilidade, mas recalcular em runtime quando possível
export const API_URL = getApiUrlInternal()

// Exportar função para uso em runtime (garante detecção atualizada)
export function getApiUrl(): string {
  return getApiUrlInternal()
}

/**
 * URL base do backend (sem /api) para recursos estáticos como /storage.
 * Use para logos e ficheiros. Em local, se NEXT_PUBLIC_API_URL ou NEXT_PUBLIC_BACKEND_URL
 * estiverem definidos, usa-se essa origem (ex: backend :8000, frontend :3000).
 */
export function getBackendBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_BACKEND_URL
  if (explicit) return explicit.replace(/\/$/, '')
  const apiUrl = process.env.NEXT_PUBLIC_API_URL
  if (apiUrl) return apiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')
  return getApiUrlInternal().replace(/\/api\/?$/, '')
}

