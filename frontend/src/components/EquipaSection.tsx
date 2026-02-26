const membros = [
  { nome: 'Vivienne Lewis', cargo: 'Founder' },
  { nome: 'Vivienne Lewis', cargo: 'Founder' },
  { nome: 'Vivienne Lewis', cargo: 'Founder' },
]

export default function EquipaSection() {
  return (
    <section className="py-8 md:py-12 lg:py-14 bg-white px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-4">
          <div className="flex flex-col gap-4 lg:col-span-1 text-center lg:text-left">
            <div className="flex flex-col gap-2">
              <span className="uppercase text-[#013B01] font-semibold tracking-wide text-xs md:text-sm">
                Nossa Equipa
              </span>
              <h2 className="text-xl md:text-2xl font-bold text-[#132B2C] leading-tight">
                Conheça quem é quem, no nosso hospital
              </h2>
            </div>
            <p className="text-xs md:text-sm text-[#6A6A6A] leading-6">
              Conheça a estrutura organizacional e os profissionais que lideram o Hospital Geral do Moxico
            </p>
            <span className="border-b-2 border-[#C2C375] w-15 mt-4 md:mt-6 lg:mt-8 mx-auto lg:mx-0" />
          </div>
          {membros.map((m, i) => (
            <div
              key={i}
              className="flex flex-col bg-cover bg-center justify-end px-4 rounded-md h-80 md:h-90 lg:h-90 shadow-md hover:shadow-lg transition-shadow"
              style={{ backgroundImage: "url('/assets/viviene-lewis.png')" }}
            >
              <div className="bg-white rounded-md py-2.5 md:py-3 border-b-4 flex flex-col justify-center -bottom-4 items-center border-[#013B01] -mt-16 md:-mt-20 relative shadow-sm">
                <h4 className="text-[#013B01] font-bold text-sm md:text-base">{m.nome}</h4>
                <span className="text-[10px] md:text-[11px] text-[#6A6A6A]">{m.cargo}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
