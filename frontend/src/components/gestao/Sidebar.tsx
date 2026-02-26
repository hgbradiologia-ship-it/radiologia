'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ScanLine, LogOut, Users, ListChecks } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

interface SidebarProps {
  onNavigate?: () => void
}

export default function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname()
  const { logout, user } = useAuth()
  const isAdmin = user?.role === 'admin' || user?.role === 'admin_master'

  const handleLogout = async () => {
    await logout()
  }

  return (
    <aside className="fixed left-0 top-0 lg:top-16 h-full lg:h-[calc(100vh-4rem)] w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-5 border-b border-gray-200">
        <Link href="/gestao/raio-x" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
            <ScanLine className="w-5 h-5 text-white" />
          </div>
          <span className="font-semibold text-gray-900">Visualizador</span>
        </Link>
      </div>
      <nav className="p-3 overflow-y-auto flex-1">
        <ul className="space-y-1">
          <li>
            <Link
              href="/gestao/raio-x"
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === '/gestao/raio-x' || pathname?.startsWith('/gestao/raio-x/')
                  ? 'bg-green-50 text-green-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              <ScanLine className="w-4 h-4" />
              Raio-X
            </Link>
          </li>
          <li>
            <Link
              href="/gestao/mwl"
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === '/gestao/mwl'
                  ? 'bg-green-50 text-green-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              Worklist (MWL)
            </Link>
          </li>
          {isAdmin && (
            <li>
              <Link
                href="/gestao/usuarios"
                onClick={onNavigate}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  pathname === '/gestao/usuarios'
                    ? 'bg-green-50 text-green-700 font-medium'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Users className="w-4 h-4" />
                Usuários
              </Link>
            </li>
          )}
        </ul>
      </nav>
      <div className="p-3 border-t border-gray-200 bg-white">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-gray-700 hover:bg-gray-50 w-full transition-colors text-sm"
        >
          <LogOut className="w-4 h-4" />
          Sair
        </button>
      </div>
    </aside>
  )
}
