export default function VisaoCTA() {
  return (
    <section
      className="relative h-75 sm:h-95 lg:h-125 flex items-center bg-cover bg-center mx-4 sm:mx-6 lg:mx-8 rounded-md overflow-hidden"
      style={{ backgroundImage: "url('/assets/visao.png')" }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#2F6C6D_22%,#013B01_70%)] opacity-80" />
      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto text-center text-white">
          <span className="uppercase text-[#C2C375] text-xs sm:text-sm tracking-wide">Visão</span>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold my-4 sm:my-6">A nossa visão</h2>
          <p className="mt-4 text-sm sm:text-base lg:text-lg leading-relaxed px-4 sm:px-0">
            Ser uma instituição hospitalar de referência regional e nacional, reconhecida pela excelência clínica,
            inovação científica e compromisso com o bem-estar humano.
          </p>
          <div className="mx-auto flex items-center justify-center mt-6 sm:mt-8">
            <a
              href="#"
              className="bg-[#C2C375] text-[#013B01] font-semibold px-6 sm:px-8 py-2.5 sm:py-3 rounded-md hover:bg-[#d4d688] transition-colors duration-300 text-sm sm:text-base inline-flex items-center justify-center"
            >
              Saiba Mais
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
