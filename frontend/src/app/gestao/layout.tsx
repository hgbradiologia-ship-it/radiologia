'use client'

import { ReactNode, useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import Sidebar from '@/components/gestao/Sidebar'
import { LogOut, Menu, X, ScanLine, Stethoscope, Settings } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useModuleTitle } from '@/contexts/ModuleTitleContext'

export default function GestaoLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { user, logout, loading } = useAuth()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isLoginPage = pathname === '/gestao/login'
  
  // Obter título do módulo do contexto (sempre chamar o hook, mesmo que não seja usado)
  const { title: moduleTitle } = useModuleTitle()
  
  // Não redirecionar automaticamente da página de login
  // A página de login gerencia seu próprio fluxo, incluindo seleção de hospital

  // Redirecionar para portal (/) se não houver usuário autenticado
  useEffect(() => {
    if (!loading && !user && !isLoginPage) {
      router.push('/')
    }
  }, [user, loading, isLoginPage, router])

  // Se ainda está carregando, mostrar loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  // Se está na página de login, mostrar apenas o conteúdo (sem sidebar/header)
  if (isLoginPage) {
    return <>{children}</>
  }

  // Se não há usuário e não está na página de login, redirecionar
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  // Sistema simplificado: apenas Sidebar (módulo Raio-X)
  const SidebarComponent = Sidebar

  // Função para obter o nome do cargo
  const getRoleLabel = (role: string) => {
    const roles: { [key: string]: string } = {
      admin: 'Administrador',
      gestor: 'Gestor',
      medico: 'Médico',
      atendente: 'Atendente',
      contabilista: 'Contabilista',
    }
    return roles[role] || role
  }

  // Obter hospital do usuário (pode ser direto ou através do médico)
  const userHospital = user?.hospital || user?.medico?.hospital
  const isMedico = user?.role === 'medico' || !!user?.medico
  const isGestor = user?.role === 'gestor'

  const handleLogout = async () => {
    await logout()
    // O logout já redireciona para /gestao/login
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header com informações do usuário - Ocupa toda largura */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6 text-gray-700" />
            ) : (
              <Menu className="w-6 h-6 text-gray-700" />
            )}
          </button>

          {/* Título do Módulo */}
          {moduleTitle && (
            <div className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border border-gray-200">
              <span className="text-lg font-bold text-gray-900">{moduleTitle}</span>
            </div>
          )}

          {/* Descrição do Painel - Para médicos e gestores no desktop (apenas se não houver título de módulo) */}
          {!moduleTitle && isMedico && (
            <div className="hidden lg:flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-green-50 to-green-100 rounded-lg border border-green-200">
              <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center shadow-sm">
                <Stethoscope className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold text-gray-900">Painel Médico</span>
                <span className="text-xs font-medium text-green-700">Gestão de Consultas</span>
              </div>
            </div>
          )}
          {!moduleTitle && isGestor && (
            <div className="hidden lg:flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border border-blue-200">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm">
                <Settings className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold text-gray-900">Painel Gestor</span>
                <span className="text-xs font-medium text-blue-700">Gestão Hospitalar</span>
              </div>
            </div>
          )}

          {/* Espaço vazio no desktop para empurrar o menu do usuário para a direita */}
          <div className="hidden lg:block flex-1"></div>

          {/* User Info - Movido para a direita no desktop */}
          {user && (
            <div className="flex items-center gap-2 lg:gap-3 flex-1 lg:flex-initial justify-end lg:justify-end">
              <div className="flex items-center gap-2 lg:gap-2.5 px-2 lg:px-3 py-1.5 bg-gray-50 rounded-lg border border-gray-200">
                <div className="w-7 h-7 lg:w-8 lg:h-8 bg-gradient-to-br from-green-500 to-green-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                  <span className="text-white font-semibold text-xs">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-col min-w-0 hidden sm:block">
                  <div className="text-xs lg:text-sm font-semibold text-gray-900 truncate max-w-[120px] lg:max-w-[150px]" title={user.name}>
                    {user.name}
                  </div>
                  <div className="flex items-center gap-1 text-xs flex-wrap">
                    <span className="text-gray-600">
                      {getRoleLabel(user.role)}
                    </span>
                    {userHospital && (
                      <>
                        <span className="text-gray-300">-</span>
                        <span className="text-green-600 font-semibold whitespace-nowrap truncate max-w-[80px] lg:max-w-none" title={userHospital.nome}>
                          {userHospital.nome}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                title="Sair"
              >
                <LogOut className="w-4 h-4 lg:w-5 lg:h-5" />
              </button>
            </div>
          )}
        </div>
      </header>
      
      <div className="flex">
        {/* Sidebar - Desktop fixa sempre visível, Mobile como drawer */}
        <div className={`fixed lg:fixed inset-y-0 left-0 z-30 transform transition-transform duration-300 ease-in-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}>
          <div className="h-full w-64 bg-white border-r border-gray-200">
            <SidebarComponent onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>

        {/* Mobile Overlay - Apenas mobile */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-20 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Main Content - z-10 garante que fica acima do overlay do menu mobile quando fechado */}
        <div className="flex-1 lg:ml-64 pt-16 w-full min-w-0 flex flex-col min-h-screen relative z-10">
          <div className="flex-1">{children}</div>
          <footer className="py-3 px-4 text-center text-gray-500 text-xs border-t border-gray-200 bg-white">
            © Clamatec — Seu Parceiro para inovações · Contacto: +244 921 203 370
          </footer>
        </div>
      </div>
      
    </div>
  )
}

