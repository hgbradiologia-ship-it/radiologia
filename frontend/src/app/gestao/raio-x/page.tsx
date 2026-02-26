'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter, useSearchParams } from 'next/navigation'
import RaioXTab from '@/components/gestao/raio-x/RaioXTab'
import { Loader2 } from 'lucide-react'

export default function RaioXPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  useSearchParams() // manter compatibilidade com rotas existentes, sem tabs

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/gestao/login')
    }
  }, [user, authLoading, router])

  if (authLoading) {
    return (
      <div className="flex justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-8">
        <RaioXTab />
      </div>
    </div>
  )
}
