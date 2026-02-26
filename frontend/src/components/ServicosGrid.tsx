const servicos = [
  {
    titulo: 'Pediatria',
    texto: 'Especialidade médica dedicada ao cuidado da saúde de crianças e adolescentes, desde o nascimento até os 18 anos de idade.',
  },
  {
    titulo: 'Cirurgia Geral',
    texto: 'Especialidade médica que realiza procedimentos cirúrgicos em diversas áreas do corpo, com foco em tratamentos cirúrgicos gerais.',
  },
  {
    titulo: 'Otorrinolaringologia',
    texto: 'Especialidade médica dedicada ao cuidado da saúde de crianças e adolescentes, desde o nascimento até os 18 anos de idade.',
  },
  {
    titulo: 'Estomatologia',
    texto: 'Especialidade médica que trata doenças da boca, maxilares e estruturas relacionadas, incluindo problemas dentários e orais.',
  },
  {
    titulo: 'Medicina Interna',
    texto: 'Especialidade médica focada no diagnóstico e tratamento de doenças em adultos, com abordagem clínica abrangente.',
  },
  {
    titulo: 'Neurocirurgia',
    texto: 'Especialidade médica dedicada ao diagnóstico e tratamento cirúrgico de doenças do sistema nervoso central e periférico.',
  },
]

export default function ServicosGrid() {
  return (
    <section className="py-8 sm:py-12 lg:py-14 bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="flex flex-col gap-2">
            <span className="uppercase text-xs sm:text-sm text-[#013B01] font-semibold tracking-wide">
              Serviços e Especialidades Médicas
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#132B2C]">
              Serviços e <br /> Especialidades Médicas
            </h2>
          </div>
          <a
            href="#"
            className="bg-[#378753] text-white px-4 sm:px-5 py-2 sm:py-2.5 rounded-md hover:bg-[#2d6d42] transition-colors duration-300 text-sm sm:text-base whitespace-nowrap font-medium"
          >
            Ver Todos Os Serviços
          </a>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
          {servicos.map((s) => (
            <div
              key={s.titulo}
              className="bg-white shadow-md hover:shadow-xl transition-shadow duration-300 rounded-lg flex justify-center items-center flex-col p-5 sm:p-6 text-center"
            >
              <div className="bg-[#378753] w-14 h-14 sm:w-16 sm:h-16 rounded-md flex justify-center items-center mb-3 sm:mb-4">
                <svg className="w-8 h-8 sm:w-10 sm:h-10" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15.75 21H15.7657" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M26.25 21H26.2657" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M17.5 28C18.375 28.525 19.6 28.875 21 28.875C22.4 28.875 23.625 28.525 24.5 28" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h3 className="font-bold text-lg sm:text-xl text-[#132B2C] mb-2">{s.titulo}</h3>
              <p className="text-xs sm:text-sm text-[#6A6A6A] leading-relaxed">{s.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
