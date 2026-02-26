const cards = [
  {
    titulo: 'Projetos de Pesquisa Científica',
    texto: 'Desenvolvimento de projetos de pesquisa científica em áreas clínicas e epidemiológicas para avançar o conhecimento médico e melhorar os cuidados de saúde.',
  },
  {
    titulo: 'Parcerias Académicas',
    texto: 'Colaboração com universidades e institutos técnicos para promover a formação de qualidade e o intercâmbio de conhecimentos.',
  },
  {
    titulo: 'Programas de Estágios',
    texto: 'Programas de estágios e formações práticas para estudantes de saúde, proporcionando experiência clínica e desenvolvimento profissional.',
  },
]

export default function EventosSection() {
  return (
    <section
      className="py-8 md:py-12 lg:py-14 bg-cover bg-center bg-[#C2C375]/80 px-4"
      style={{ backgroundImage: "url('/assets/centro-formacao.png')" }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 md:gap-4 justify-center items-center text-center">
          <span className="uppercase text-[#013B01] text-xs md:text-sm font-medium">Investigação e ensino</span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-[#132B2C] px-4">
            Centro de Formação e Investigação
          </h2>
          <p className="text-xs md:text-sm text-[#6A6A6A] max-w-xl px-4 leading-relaxed">
            O Hospital é também um centro de formação e investigação, comprometido com excelência científica e o
            desenvolvimento profissional
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mt-8 md:mt-12 lg:mt-15">
          {cards.map((c) => (
            <div key={c.titulo} className="bg-white p-5 md:p-6 rounded-md shadow-sm hover:shadow-md transition-shadow">
              <div className="w-14 h-14 md:w-15 md:h-15 rounded-md flex justify-center items-center text-white bg-[#2F6C6D]">
                <svg className="w-6 h-6 md:w-7 md:h-7" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M5.25 3.5H22.75" stroke="white" strokeWidth="2.33" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M7 3.5V22.167C7 22.785 7.24583 23.379 7.68342 23.817C8.121 24.254 8.71449 24.5 9.33333 24.5H18.6667C19.2855 24.5 19.879 24.254 20.3166 23.817C20.7542 23.379 21 22.785 21 22.167V3.5" stroke="white" strokeWidth="2.33" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M7 16.333H21" stroke="white" strokeWidth="2.33" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h3 className="font-bold mt-3 md:mt-4 text-base md:text-lg text-[#132B2C]">{c.titulo}</h3>
              <p className="text-xs md:text-sm mt-2 md:mt-3 text-[#4B5563] leading-relaxed">{c.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
