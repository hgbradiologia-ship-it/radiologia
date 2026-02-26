'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Calendar, LogOut, Stethoscope, User, Building2, Target, ClipboardCheck, Activity, AlertTriangle, Users, FlaskConical, ScanLine } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { LucideIcon } from 'lucide-react'

type MenuItem = 
  | { href: string; icon: LucideIcon; label: string }
  | { type: 'divider' }

interface MedicoSidebarProps {
  onNavigate?: () => void
}

export default function MedicoSidebar({ onNavigate }: MedicoSidebarProps) {
  const pathname = usePathname()
  const { logout, user } = useAuth()
  const router = useRouter()
  
  // Obter hospital do usuário (pode ser direto ou através do médico)
  const userHospital = user?.hospital || user?.medico?.hospital

  const handleLogout = async () => {
    await logout()
    router.push('/')
  }

  const menuItems: MenuItem[] = [
    { href: '/gestao/medico/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/gestao/pacientes', icon: Users, label: 'Pacientes' },
    { href: '/gestao/medico/consultas', icon: Calendar, label: 'Minhas Consultas' },
    { href: '/gestao/triagem', icon: ClipboardCheck, label: 'Triagem' },
    { href: '/gestao/atendimento', icon: Activity, label: 'Atendimento' },
    { href: '/gestao/banco-urgencia', icon: AlertTriangle, label: 'Banco de Urgência' },
    { href: '/gestao/campanhas', icon: Target, label: 'Campanhas' },
    { href: '/gestao/laboratorio', icon: FlaskConical, label: 'Laboratório' },
    { href: '/gestao/raio-x', icon: ScanLine, label: 'Raio-X' },
  ]

  return (
    <aside className="fixed left-0 top-0 lg:top-16 h-full lg:h-[calc(100vh-4rem)] w-64 bg-white border-r border-gray-200 flex flex-col">
      <nav 
        className="p-3 overflow-y-auto sidebar-scroll" 
        style={{ maxHeight: 'calc(100vh - 180px)' }}
      >
        <ul className="space-y-1">
          {menuItems.map((item) => {
            if ('type' in item && item.type === 'divider') {
              return <li key={`divider-${Math.random()}`} className="my-2"><hr className="border-gray-300" /></li>
            }
            if (!('href' in item)) return null
            const menuItem = item as { href: string; icon: LucideIcon; label: string }
            const Icon = menuItem.icon
            const isActive = pathname === menuItem.href || pathname?.startsWith(menuItem.href + '/')
            return (
              <li key={menuItem.href}>
                <Link
                  href={menuItem.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-green-50 text-green-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-green-600' : 'text-gray-500'}`} />
                  {menuItem.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className="absolute bottom-0 w-full p-3 border-t border-gray-200 bg-white">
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

