const GESTAO_HREF = '/gestao'

export default function Footer() {
  return (
    <footer className="bg-white flex flex-col">
      <div className="py-12 px-4">
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            <div className="flex flex-col gap-6 text-center md:text-left">
              <div className="flex gap-2 items-center justify-center md:justify-start">
                <img src="/assets/logo.svg" alt="Logo" className="h-8 w-auto max-w-[90px]" />
                <img src="/assets/logo-ministerio-saude.svg" alt="Ministério da Saúde" className="h-8 w-auto max-h-8" />
              </div>
              <p className="text-sm text-[#6A6A6A] leading-relaxed">
                Hospital Geral do Moxico — prestação de cuidados de saúde de qualidade à população.
              </p>
              <div className="flex justify-center md:justify-start gap-3">
                <a href="#" className="text-[#013B01] hover:text-[#025202] transition" aria-label="Facebook">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>
                <a href="#" className="text-[#013B01] hover:text-[#025202] transition" aria-label="Twitter">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
                  </svg>
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-4 text-center md:text-left">
              <h3 className="font-bold text-[#132B2C]">Links Rápidos</h3>
              <ul className="space-y-2 text-sm text-[#6A6A6A]">
                <li><a href="/" className="hover:text-[#013B01] transition">Home</a></li>
                <li><a href="#sobre" className="hover:text-[#013B01] transition">Sobre Nós</a></li>
                <li><a href="#servicos" className="hover:text-[#013B01] transition">Serviços</a></li>
                <li><a href="#contacto" className="hover:text-[#013B01] transition">Contacto</a></li>
                <li><a href="/agendar" className="hover:text-[#013B01] transition font-medium">Agendar</a></li>
                <li><a href="/consulta-online" className="hover:text-[#013B01] transition font-medium">Consulta Online</a></li>
                <li><a href={GESTAO_HREF} className="hover:text-[#013B01] transition font-medium">Login</a></li>
              </ul>
              <div className="pt-2 border-t border-gray-200">
                <p className="text-xs font-semibold text-[#132B2C] uppercase tracking-wide mb-3">Acesso Rápido</p>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                  <a href="/agendar" className="inline-flex items-center justify-center bg-[#013B01] text-white px-4 py-2.5 rounded-lg hover:bg-[#025202] transition font-medium text-sm shrink-0">
                    Agendar Consulta
                  </a>
                  <a href="/consulta-online" className="inline-flex items-center justify-center border-2 border-[#013B01] text-[#013B01] px-4 py-2.5 rounded-lg hover:bg-[#013B01]/5 transition font-medium text-sm shrink-0">
                    Consulta Online
                  </a>
                  <a href={GESTAO_HREF} className="inline-flex items-center justify-center border-2 border-gray-300 text-gray-600 px-4 py-2.5 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition font-medium text-sm shrink-0">
                    Login
                  </a>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-4 text-center md:text-left" id="contacto">
              <h3 className="font-bold text-[#132B2C]">Contacto</h3>
              <div className="flex flex-col gap-3 text-sm text-[#6A6A6A]">
                <p className="flex gap-3 items-center justify-center md:justify-start">hospitalgeral@gmail.com</p>
                <p className="flex gap-3 items-center justify-center md:justify-start">937 464 989</p>
                <p className="flex gap-3 items-center justify-center md:justify-start">Hora de visita: 16h00</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center py-4 bg-[#013B01] px-4 text-center">
        <p className="text-white text-sm">
          © {new Date().getFullYear()} Hospital Geral do Moxico. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  )
}
