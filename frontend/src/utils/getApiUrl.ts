/**
 * Helper function to get API URL with automatic IP local detection
 * This ensures HTTP is used for local IPs even if browser redirects to HTTPS
 * 
 * Use this instead of process.env.NEXT_PUBLIC_API_URL directly
 */
import { API_URL } from '@/config/api'

export function getApiUrl(): string {
  return API_URL
}

export default getApiUrl
