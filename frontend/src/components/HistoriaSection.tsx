const stats = [
  { valor: '123+', label: 'Especialistas' },
  { valor: '50+', label: 'Anos de experiência' },
  { valor: '100K+', label: 'Pacientes atendidos' },
  { valor: '24/7', label: 'Atendimento' },
]

export default function HistoriaSection() {
  return (
    <section className="py-14 bg-gray-50">
      <div className="relative h-auto min-h-[400px] sm:min-h-[450px] lg:min-h-[500px] mb-32 sm:mb-40 lg:mb-48 overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/assets/hospital.png')" }} />
        <div className="absolute inset-0 bg-gradient-to-b from-[#2F6C6D]/60 via-[#2F6C6D]/70 to-[#2F6C6D]/80" />
        <div className="relative z-10 h-full flex items-center justify-center flex-col text-center py-12 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2">
            <span className="uppercase text-[#C2C375] text-sm sm:text-base tracking-wider">História e evolução</span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white">O Hospital Geral do Moxico</h2>
          </div>
          <div className="max-w-2xl mt-6">
            <p className="mb-8 text-sm sm:text-base text-white/90 leading-relaxed">
              O Hospital Geral do Moxico, abreviadamente designado por «HGMx», é um estabelecimento público de saúde da
              rede hospitalar de referência nacional, integrado no Serviço Nacional de Saúde para a prestação
              diferenciada, especializada e qualificada de assistência médica e de cuidados de enfermagem à população,
              com fins de promoção da saúde e prevenção de doença.
            </p>
            <a
              href="#"
              className="inline-block bg-[#C2C375] hover:bg-[#b0b265] transition-colors px-6 py-3 rounded-md text-[#013B01] font-medium"
            >
              Saiba Mais
            </a>
          </div>
        </div>
      </div>
      <div className="max-w-6xl bg-white mx-auto -mt-24 sm:-mt-28 lg:-mt-65 rounded-lg shadow-xl relative z-20 px-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 p-6 sm:p-8 lg:p-10">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-2 text-center lg:border-l border-dashed border-gray-300 lg:pl-4 first:border-l-0 first:pl-0">
              <h3 className="text-3xl sm:text-4xl font-bold text-[#378753]">{s.valor}</h3>
              <p className="text-sm text-[#6A6A6A]">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
