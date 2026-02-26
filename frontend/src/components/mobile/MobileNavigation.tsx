'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Home, Calendar, FileText, Download, Menu, X } from 'lucide-react'
import { useState } from 'react'

export default function MobileNavigation() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  // Não mostrar em páginas de gestão
  if (pathname?.startsWith('/gestao')) {
    return null
  }

  const navItems = [
    { href: '/', label: 'Início', icon: Home },
    { href: '/agendar', label: 'Agendar', icon: Calendar },
    { href: '/ver-resultados-exames', label: 'Resultados', icon: FileText },
    { href: '/reimprimir-comprovativo', label: 'Comprovativo', icon: Download },
  ]

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/'
    }
    return pathname?.startsWith(href)
  }

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 md:hidden">
        <div className="flex justify-around items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
                  active
                    ? 'text-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className={`w-5 h-5 mb-1 ${active ? 'text-blue-600' : ''}`} />
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Hamburger Menu (para mais opções) */}
      <div className="fixed top-4 right-4 z-50 md:hidden">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-2 bg-white rounded-full shadow-lg"
          aria-label="Menu"
        >
          {menuOpen ? (
            <X className="w-6 h-6 text-gray-700" />
          ) : (
            <Menu className="w-6 h-6 text-gray-700" />
          )}
        </button>

        {menuOpen && (
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-gray-200 py-2">
            <Link
              href="/sobre"
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              onClick={() => setMenuOpen(false)}
            >
              Sobre
            </Link>
            <Link
              href="/servicos"
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              onClick={() => setMenuOpen(false)}
            >
              Serviços
            </Link>
            <Link
              href="/galeria"
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              onClick={() => setMenuOpen(false)}
            >
              Galeria
            </Link>
            <Link
              href="/contato"
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              onClick={() => setMenuOpen(false)}
            >
              Contato
            </Link>
            <Link
              href="/consulta-online"
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
              onClick={() => setMenuOpen(false)}
            >
              Consulta Online
            </Link>
          </div>
        )}
      </div>
    </>
  )
}

