/**
 * Utilitários para verificar suporte a WebRTC e redirecionar se necessário
 */

/**
 * Verifica se o hostname é um IP local
 */
export function isLocalIp(hostname: string): boolean {
  if (!hostname) return false
  
  // localhost e 127.0.0.1
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    return false // localhost funciona bem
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
  
  return false
}

/**
 * Verifica se o navegador suporta WebRTC adequadamente
 */
export function checkWebRTCSupport(): boolean {
  if (typeof window === 'undefined') return false
  
  // Verificar se WebRTC está disponível
  const hasRTCPeerConnection = !!(window.RTCPeerConnection || 
    (window as any).webkitRTCPeerConnection || 
    (window as any).mozRTCPeerConnection)
  
  // Verificar se getUserMedia está disponível
  const hasGetUserMedia = !!(navigator.mediaDevices?.getUserMedia || 
    (navigator as any).getUserMedia || 
    (navigator as any).webkitGetUserMedia || 
    (navigator as any).mozGetUserMedia)
  
  // Verificar contexto seguro
  const isSecureContext = window.isSecureContext || 
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  
  return hasRTCPeerConnection && hasGetUserMedia && isSecureContext
}

/**
 * Redireciona para localhost se estiver em IP local
 * Retorna true se redirecionou, false caso contrário
 */
export function redirectToLocalhostIfNeeded(): boolean {
  if (typeof window === 'undefined') return false
  
  const hostname = window.location.hostname
  
  // Se já é localhost, não precisa redirecionar
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return false
  }
  
  // Se é IP local, redirecionar para localhost
  if (isLocalIp(hostname)) {
    const port = window.location.port || '3000'
    const localhostUrl = `http://localhost:${port}${window.location.pathname}${window.location.search}${window.location.hash}`
    
    console.log('🔄 Redirecionando de IP local para localhost:', {
      from: window.location.href,
      to: localhostUrl
    })
    
    // Redirecionar
    window.location.href = localhostUrl
    return true
  }
  
  return false
}

/**
 * Verifica se deve redirecionar para localhost antes de usar WebRTC
 * Retorna true se redirecionou, false caso contrário
 */
export function checkAndRedirectForWebRTC(): boolean {
  if (typeof window === 'undefined') return false
  
  const hostname = window.location.hostname
  
  // Se já é localhost, não precisa redirecionar
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return false
  }
  
  // Se é IP local E não está em HTTPS, redirecionar para localhost
  // (WebRTC funciona melhor em localhost mesmo em HTTP)
  if (isLocalIp(hostname) && window.location.protocol === 'http:') {
    // Verificar se o navegador pode ter problemas com WebRTC em IP local
    // Alguns navegadores (Safari, Firefox) são mais restritivos
    const userAgent = navigator.userAgent.toLowerCase()
    const isSafari = userAgent.includes('safari') && !userAgent.includes('chrome')
    const isFirefox = userAgent.includes('firefox')
    
    // Safari e Firefox têm mais problemas com WebRTC em IP local
    if (isSafari || isFirefox) {
      return redirectToLocalhostIfNeeded()
    }
    
    // Para outros navegadores, verificar se WebRTC está disponível
    // Se não estiver, redirecionar
    if (!checkWebRTCSupport()) {
      return redirectToLocalhostIfNeeded()
    }
  }
  
  return false
}

