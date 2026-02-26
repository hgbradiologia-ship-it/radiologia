'use client'

import { useState, useEffect } from 'react'
import { Calendar, Download, Filter, TrendingUp, Users, Stethoscope, BarChart3, FileText } from 'lucide-react'
import ProdutividadeMedicos from './ProdutividadeMedicos'
import ProdutividadeEnfermeiros from './ProdutividadeEnfermeiros'
import DashboardProdutividade from './DashboardProdutividade'

type TabType = 'dashboard' | 'medicos' | 'enfermeiros'

export default function ProdutividadeTab() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard')
  const [dataInicio, setDataInicio] = useState<string>('')
  const [dataFim, setDataFim] = useState<string>('')
  const [meses, setMeses] = useState<number>(1)

  useEffect(() => {
    // Definir período padrão: último mês até 3 meses no futuro (para incluir consultas agendadas)
    const fim = new Date()
    fim.setMonth(fim.getMonth() + 3) // Incluir até 3 meses no futuro
    const inicio = new Date()
    inicio.setMonth(inicio.getMonth() - meses)
    
    setDataFim(fim.toISOString().split('T')[0])
    setDataInicio(inicio.toISOString().split('T')[0])
  }, [meses])

  const tabs = [
    { id: 'dashboard' as TabType, label: 'Dashboard', icon: BarChart3 },
    { id: 'medicos' as TabType, label: 'Médicos', icon: Stethoscope },
    { id: 'enfermeiros' as TabType, label: 'Enfermeiros', icon: Users },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Produtividade</h1>
            <p className="text-gray-600 mt-1">Análise de produtividade de médicos e enfermeiros</p>
          </div>
          
          {/* Filtros de Período */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={meses}
                onChange={(e) => setMeses(Number(e.target.value))}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
              >
                <option value={1}>Último mês</option>
                <option value={3}>Últimos 3 meses</option>
                <option value={6}>Últimos 6 meses</option>
                <option value={12}>Último ano</option>
              </select>
            </div>
            
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-500" />
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
              <span className="text-gray-500">até</span>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors
                    ${activeTab === tab.id
                      ? 'border-green-600 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'dashboard' && (
            <DashboardProdutividade dataInicio={dataInicio} dataFim={dataFim} />
          )}
          {activeTab === 'medicos' && (
            <ProdutividadeMedicos dataInicio={dataInicio} dataFim={dataFim} />
          )}
          {activeTab === 'enfermeiros' && (
            <ProdutividadeEnfermeiros dataInicio={dataInicio} dataFim={dataFim} />
          )}
        </div>
      </div>
    </div>
  )
}

