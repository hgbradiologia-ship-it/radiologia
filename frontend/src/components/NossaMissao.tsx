export default function NossaMissao() {
  return (
    <section className="mt-8 sm:mt-12 lg:mt-14 mb-8 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        <div className="order-2 lg:order-1">
          <img src="/assets/nossa-missao-imagem.png" className="w-full h-auto object-cover rounded-lg" alt="Nossa Missão" />
        </div>
        <div className="flex flex-col gap-2 justify-start order-1 lg:order-2">
          <span className="uppercase text-[#013B01] text-xs sm:text-sm font-medium">A nossa Misão</span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#013B01]">A nossa Missão</h2>
          <div className="flex flex-col gap-3 sm:gap-4">
            <p className="text-sm sm:text-base text-[#6A6A6A] leading-6 sm:leading-7">
              Prestar cuidados de saúde humanizados, eficientes e de qualidade à população do Moxico e das províncias
              vizinhas, contribuindo para a melhoria contínua dos indicadores de saúde pública.
            </p>
            <a
              href="#"
              className="px-6 py-2.5 sm:py-3 bg-[#378753] text-sm sm:text-base text-white rounded-md self-start mt-2 sm:mt-4 hover:bg-[#2d6d42] transition-colors inline-block text-center"
            >
              Saiba Mais
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
