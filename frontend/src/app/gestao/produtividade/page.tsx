'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { Loader2, Users, Stethoscope, TrendingUp, Calendar, Download, Filter } from 'lucide-react'
import { useModuleTitle } from '@/contexts/ModuleTitleContext'
import ProdutividadeTab from '@/components/gestao/produtividade/ProdutividadeTab'

export default function ProdutividadePage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { setTitle } = useModuleTitle()

  useEffect(() => {
    setTitle('Produtividade')
    return () => setTitle(null)
  }, [setTitle])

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
      <div className="max-w-[95rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ProdutividadeTab />
      </div>
    </div>
  )
}

