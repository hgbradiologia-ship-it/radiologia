'use client'

import { useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import FinanceiroTab from '@/components/gestao/financeiro/FinanceiroTab'
import { Loader2 } from 'lucide-react'

export default function FinanceiroPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    } else if (!authLoading && user && user.role !== 'contabilista') {
      router.push('/gestao/dashboard')
    }
  }, [user, authLoading, router])

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (!user || user.role !== 'contabilista') {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-[95rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <FinanceiroTab />
      </div>
    </div>
  )
}
