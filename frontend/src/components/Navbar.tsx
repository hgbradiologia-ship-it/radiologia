'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X, ArrowRight, Video, Calendar, LogIn, HelpCircle, Clock, User, ChevronDown, Building2, Stethoscope, Phone, LogOut, FileText, FlaskConical } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'

export default function Navbar() {
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [quickLinksOpen, setQuickLinksOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const { user, logout } = useAuth()
  const router = useRouter()

  const isGestao = pathname?.startsWith('/gestao')

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  if (isGestao) {
    return null
  }

  const navClassName = scrolled
    ? 'fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-white/95 backdrop-blur-md shadow-xl border-b border-gray-200/50'
    : 'fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-white/80 backdrop-blur-sm shadow-md'

  return (
    <nav className={navClassName} suppressHydrationWarning>
      <div className="container mx-auto px-4 lg:px-8">
        <div className="flex justify-between items-center py-4">
          {/* Logo Section - Left */}
          <Link href="/" className="flex items-center gap-3 group flex-shrink-0">
            <div className="relative w-12 h-12 flex-shrink-0">
              <div className="absolute inset-0 bg-gradient-to-br from-red-600 via-red-700 to-red-800 rounded-xl shadow-lg flex items-center justify-center">
                <span className="text-white font-black text-lg">SC</span>
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-400 rounded-full border-2 border-white shadow-md"></div>
            </div>
            <div className="flex flex-col">
              <div className="font-extrabold text-xl text-gray-900 leading-tight whitespace-nowrap group-hover:text-red-600 transition-colors">
                Saúde<span className="text-red-600">Konecta+</span>
              </div>
              <div className="text-xs text-gray-500 font-medium">Sistema de Agendamento</div>
            </div>
          </Link>
          
          {/* Action Buttons - Desktop */}
          <div className="hidden md:flex items-center gap-3">
            {/* Status Badge */}
            <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-xl">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-semibold text-green-700">24/7</span>
            </div>

            {/* Quick Links Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setQuickLinksOpen(!quickLinksOpen)
                }}
                className="flex items-center gap-2 px-4 py-2.5 text-gray-700 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all font-medium text-sm"
              >
                <span>Links Rápidos</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${quickLinksOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {quickLinksOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-200 py-2 z-50">
                  <Link
                    href="/#hospitais"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <Building2 className="w-4 h-4" />
                    <span className="text-sm font-medium">Hospitais</span>
                  </Link>
                  <Link
                    href="/#especialidades"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <Stethoscope className="w-4 h-4" />
                    <span className="text-sm font-medium">Especialidades</span>
                  </Link>
                  <Link
                    href="/reimprimir-comprovativo"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    <span className="text-sm font-medium">Reimprimir Comprovativo</span>
                  </Link>
                  <Link
                    href="/ver-resultados-exames"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <FlaskConical className="w-4 h-4" />
                    <span className="text-sm font-medium">Ver Resultados de Exames</span>
                  </Link>
                  <Link
                    href="/#como-funciona"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <Clock className="w-4 h-4" />
                    <span className="text-sm font-medium">Como Funciona</span>
                  </Link>
                  <div className="border-t border-gray-200 my-1"></div>
                  <Link
                    href="tel:937464987"
                    onClick={() => setQuickLinksOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    <span className="text-sm font-medium">Suporte</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Consulta Online Button */}
            <Link
              href="/consulta-online"
              className="bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800 text-white px-6 py-3.5 rounded-2xl font-bold text-sm shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center gap-2.5"
            >
              <Video className="w-4 h-4" />
              <span>Consulta Online</span>
            </Link>

            {/* Agendar Consulta Button */}
            <Link
              href="/agendar"
              className="bg-gradient-to-r from-green-600 via-green-700 to-green-800 text-white px-7 py-3.5 rounded-2xl font-bold text-sm shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center gap-2.5"
            >
              <Calendar className="w-4 h-4" />
              <span>Agendar Consulta</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {/* User Menu or Login */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setUserMenuOpen(!userMenuOpen)
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 border-2 border-blue-200 text-blue-700 rounded-xl hover:bg-blue-100 transition-all font-semibold text-sm"
                >
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <span className="max-w-[100px] truncate">{user.name}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {userMenuOpen && (
                  <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-200">
                      <p className="text-sm font-semibold text-gray-900">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                    </div>
                    <Link
                      href="/gestao/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      <span className="text-sm font-medium">Dashboard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout()
                        setUserMenuOpen(false)
                        window.location.href = '/'
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span className="text-sm font-medium">Sair</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/gestao/login"
                className="bg-white border-2 border-gray-300 text-gray-700 px-5 py-3.5 rounded-2xl font-bold text-sm hover:border-blue-500 hover:text-blue-600 transition-all duration-300 transform hover:scale-105 flex items-center gap-2 shadow-lg hover:shadow-xl"
              >
                <LogIn className="w-4 h-4" />
                <span>Login</span>
              </Link>
            )}
          </div>

          {/* Mobile Actions - Visible on mobile */}
          <div className="md:hidden flex items-center gap-2">
            {!user ? (
              <Link
                href="/gestao/login"
                className="p-2.5 rounded-xl bg-blue-50 border-2 border-blue-200 text-blue-600 hover:bg-blue-100 active:scale-95 transition-all"
                aria-label="Login"
              >
                <LogIn className="w-5 h-5" />
              </Link>
            ) : null}
            
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setUserMenuOpen(!userMenuOpen)
                  }}
                  className="p-2.5 rounded-xl bg-blue-50 border-2 border-blue-200 text-blue-600 hover:bg-blue-100 active:scale-95 transition-all"
                  aria-label="Menu do usuário"
                >
                  <User className="w-5 h-5" />
                </button>
                
                {userMenuOpen && (
                  <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-200">
                      <p className="text-sm font-semibold text-gray-900">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                    </div>
                    <Link
                      href="/gestao/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      <span className="text-sm font-medium">Dashboard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout()
                        setUserMenuOpen(false)
                        window.location.href = '/'
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span className="text-sm font-medium">Sair</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              className="relative z-50 p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors group"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              <div className="relative w-6 h-6">
                <Menu className={`absolute inset-0 w-6 h-6 text-gray-700 group-hover:text-green-600 transition-all duration-300 ${mobileMenuOpen ? 'opacity-0 rotate-90' : 'opacity-100 rotate-0'}`} />
                <X className={`absolute inset-0 w-6 h-6 text-gray-700 group-hover:text-green-600 transition-all duration-300 ${mobileMenuOpen ? 'opacity-100 rotate-0' : 'opacity-0 -rotate-90'}`} />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <>
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-40 md:hidden animate-in fade-in duration-300"
            onClick={() => setMobileMenuOpen(false)}
          />
          
          <div className={`fixed top-0 right-0 h-full w-full max-w-sm bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-out md:hidden ${mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'}`}>
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between p-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 flex-shrink-0">
                    <div className="absolute inset-0 bg-gradient-to-br from-red-600 via-red-700 to-red-800 rounded-xl shadow-lg flex items-center justify-center">
                      <span className="text-white font-black text-base">SC</span>
                    </div>
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-400 rounded-full border-2 border-white shadow-md"></div>
                  </div>
                  <div className="flex flex-col">
                    <div className="font-extrabold text-lg text-gray-900 leading-tight">
                      Saúde<span className="text-red-600">Konecta+</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                  aria-label="Fechar menu"
                >
                  <X className="w-6 h-6 text-gray-600" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-2">
                <Link
                  href="/consulta-online"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-blue-50 border-2 border-blue-200 text-blue-700 rounded-xl font-semibold transition-all"
                >
                  <Video className="w-5 h-5" />
                  <span>Consulta Online</span>
                </Link>
                
                <Link
                  href="/agendar"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 bg-green-50 border-2 border-green-200 text-green-700 rounded-xl font-semibold transition-all"
                >
                  <Calendar className="w-5 h-5" />
                  <span>Agendar Consulta</span>
                  <ArrowRight className="w-5 h-5 ml-auto" />
                </Link>

                <div className="border-t border-gray-200 my-3"></div>

                <Link
                  href="/#hospitais"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <Building2 className="w-5 h-5" />
                  <span className="font-medium">Hospitais</span>
                </Link>
                
                <Link
                  href="/#especialidades"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <Stethoscope className="w-5 h-5" />
                  <span className="font-medium">Especialidades</span>
                </Link>
                
                <Link
                  href="/reimprimir-comprovativo"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <FileText className="w-5 h-5" />
                  <span className="font-medium">Reimprimir Comprovativo</span>
                </Link>
                
                <Link
                  href="/ver-resultados-exames"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <FlaskConical className="w-5 h-5" />
                  <span className="font-medium">Ver Resultados de Exames</span>
                </Link>

                <div className="border-t border-gray-200 my-3"></div>

                <Link
                  href="/#como-funciona"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <HelpCircle className="w-5 h-5" />
                  <span className="font-medium">Como Funciona</span>
                </Link>
                
                <Link
                  href="tel:937464987"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  <Phone className="w-5 h-5" />
                  <span className="font-medium">Suporte</span>
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </nav>
  )
}

