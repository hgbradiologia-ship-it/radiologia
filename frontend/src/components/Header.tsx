'use client'

import { useState, useCallback } from 'react'
const navItems = [
  { href: '/', label: 'Home', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { href: '#sobre', label: 'Sobre Nós', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { href: '#servicos', label: 'Serviços', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
  { href: '#eventos', label: 'Eventos', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { href: '#galeria', label: 'Galeria', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { href: '#contacto', label: 'Contacto', icon: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
]

export default function Header() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const openSidebar = useCallback(() => {
    setSidebarOpen(true)
    if (typeof document !== 'undefined') document.body.style.overflow = 'hidden'
  }, [])

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false)
    if (typeof document !== 'undefined') document.body.style.overflow = ''
  }, [])

  return (
    <header className="flex flex-col">
      {/* Top bar */}
      <div className="bg-[#013B01] text-white py-8 lg:py-0 md:py-0">
        <div className="flex mx-auto max-w-6xl justify-between items-center text-sm h-10 px-4">
          <div className="lg:flex md:flex gap-4 items-center hidden" aria-hidden />
          <div className="flex flex-col items-center justify-center mx-auto gap-2 md:flex-row md:mx-0">
            <span className="md:border-r md:border-white px-2 flex gap-2 items-center">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M14.6562 4C14.6562 3.625 14.526 3.30729 14.2656 3.04688C14.0052 2.78646 13.6979 2.65625 13.3438 2.65625H2.65625C2.30208 2.65625 1.99479 2.78646 1.73438 3.04688C1.47396 3.30729 1.34375 3.625 1.34375 4V12C1.34375 12.375 1.47396 12.6927 1.73438 12.9531C1.99479 13.2135 2.30208 13.3438 2.65625 13.3438H13.3438C13.6979 13.3438 14.0052 13.2135 14.2656 12.9531C14.526 12.6927 14.6562 12.375 14.6562 12V4ZM13.3438 4L8 7.34375L2.65625 4H13.3438ZM13.3438 12H2.65625V5.34375L8 8.65625L13.3438 5.34375V12Z" fill="#F6F6F6" />
              </svg>
              hospitalgeral@gmail.com
            </span>
            <span className="md:border-r md:border-white px-2 flex gap-2 items-center">937 464 989</span>
            <span className="flex gap-2 items-center">Hora de visita: 16h00</span>
          </div>
        </div>
      </div>

      <div className="bg-white py-3 relative">
        <div className="mx-auto max-w-6xl flex justify-between items-center px-4 md:px-0">
          <div className="flex gap-2 md:gap-4 items-center">
            <a href="/" className="flex items-center md:-mx-5">
              <img src="/assets/logo.svg" alt="Logo" className="h-6 md:h-12 w-auto" />
            </a>
            <a href="/" className="flex items-center">
              <img src="/assets/logo-ministerio-saude.svg" alt="Logo Ministério da Saúde" className="h-6 md:h-12 w-auto" />
            </a>
          </div>

          <nav className="hidden lg:block text-sm">
            <ul className="flex gap-8">
              {navItems.map(({ href, label }) => (
                <li key={label}>
                  <a href={href} className="text-[#132B2C] hover:text-[#013B01] font-medium transition">{label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <button
            type="button"
            onClick={sidebarOpen ? closeSidebar : openSidebar}
            className="lg:hidden text-[#013B01] focus:outline-none z-50 relative"
            aria-label="Menu"
          >
            {!sidebarOpen ? (
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            ) : (
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Overlay */}
      <div
        role="presentation"
        onClick={closeSidebar}
        className={`fixed inset-0 bg-black/90 z-40 transition-opacity duration-300 ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Sidebar */}
      <div
        className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex flex-col h-full">
          <div className="bg-[#013B01] text-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Menu</h2>
              <button type="button" onClick={closeSidebar} className="text-white hover:text-gray-200 transition" aria-label="Fechar menu">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto">
            <ul className="py-4">
              {navItems.map(({ href, label, icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={closeSidebar}
                    className="flex items-center px-6 py-4 text-[#132B2C] hover:bg-gray-100 hover:text-[#013B01] transition border-b border-gray-100"
                  >
                    <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
                    </svg>
                    <span className="font-medium">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="p-6 border-t border-gray-200 flex flex-col gap-2">
            <a href="/gestao" className="block w-full bg-[#013B01] text-white text-center px-6 py-3 rounded hover:bg-[#025202] transition font-medium">
              Login
            </a>
            <a href="/gestao" className="block w-full border-2 border-[#013B01] text-[#013B01] text-center px-6 py-3 rounded hover:bg-[#013B01]/5 transition font-medium">
              Agendar Consulta
            </a>
            <a href="/gestao" className="block w-full border-2 border-[#013B01] text-[#013B01] text-center px-6 py-3 rounded hover:bg-[#013B01]/5 transition font-medium">
              Consulta Online
            </a>
          </div>
        </div>
      </div>
    </header>
  )
}
