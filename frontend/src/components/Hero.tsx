export default function Hero() {
  return (
    <section
      className="relative bg-[url('/assets/fundo.webp')] bg-cover bg-center bg-no-repeat mx-4 sm:mx-6 lg:mx-8 h-[420px] sm:h-[520px] lg:h-[580px] rounded-md overflow-hidden"
      style={{ backgroundImage: "url('/assets/fundo.webp')" }}
    >
      <div className="absolute inset-0 bg-[#013B0199]" />
      <div className="relative mx-auto max-w-6xl flex flex-col justify-center h-full gap-4 px-4 sm:px-6 lg:px-0">
        <h1 className="text-3xl sm:text-4xl lg:text-5xl max-w-full sm:max-w-md lg:max-w-sm font-black text-white leading-tight">
          Bem-Vindo Ao Hospital Geral do Moxico
        </h1>
        <p className="text-sm sm:text-base max-w-full sm:max-w-lg md:max-w-md text-white">
          Alta tecnologia e programas de ensino e pesquisa para reduzir o índice de morbi-mortalidade no país.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-2">
          <a href="/consulta-online" className="px-4 py-2 text-[#132B2C] bg-[#C2C375] rounded-md text-sm text-center hover:bg-[#b3b366] transition">
            Consultas Online
          </a>
          <a href="/agendar" className="px-4 py-2 text-white border-white border-2 rounded-md text-sm text-center hover:bg-white/10 transition">
            Agendar Consulta
          </a>
        </div>
      </div>
    </section>
  )
}
