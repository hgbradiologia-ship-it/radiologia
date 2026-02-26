'use client'

import { useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import TriagemLaboratorioTab from '@/components/gestao/triagem-laboratorio/TriagemLaboratorioTab'
import { Loader2 } from 'lucide-react'

export default function TriagemLaboratorioPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    }
  }, [user, authLoading, router])

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-8">
        <TriagemLaboratorioTab />
      </div>
    </div>
  )
}

