const benefits = [
  'Laboratório de Análises Clínicas',
  'Imagiologia',
  'Farmácia Hospitalar',
  'Consultas Externas',
]

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M13.5 2L6 9.5L2.5 6L0 8.5L6 14.5L16 4.5L13.5 2Z" fill="#C2C375" />
  </svg>
)

export default function ServicosBanner() {
  return (
    <section
      className="flex bg-center bg-cover min-h-[400px] relative"
      style={{ backgroundImage: "url('/assets/background-servico.png')" }}
    >
      <div className="w-1/4 bg-white hidden lg:block" />
      <div className="flex-1 gap-8 flex items-center relative">
        <div className="absolute inset-0 gradient-green" />
        <div className="relative z-10 flex gap-8 items-center w-full flex-col lg:flex-row py-12 px-4 lg:px-0">
          <img
            src="/assets/nossa-missao-imagem.png"
            className="rounded-3xl w-full max-w-md object-cover h-64 lg:h-110 lg:-mx-40 hidden lg:block"
            alt="Serviços de apoio"
          />
          <div className="flex flex-col lg:mx-40 lg:w-1/2">
            <span className="uppercase text-white font-semibold">Serviços de apoio</span>
            <h2 className="text-white text-2xl font-bold mt-2">
              Serviços de Apoio ao <br /> Atendimento
            </h2>
            <p className="text-sm text-[#F6F6F6] mt-2">
              Enim scelerisque ut in vestibulum elit ridiculus laoreet torquent. Sodales euismod porta finibus phasellus
              justo inceptos nisi erat.
            </p>
            <div className="flex flex-col gap-4 text-white mt-4">
              <h3 className="text-xl text-white font-semibold">Benefits of our membership program:</h3>
              <ul className="flex flex-col gap-2 border-b border-[#A6A6A6] pb-6">
                {benefits.map((b) => (
                  <li key={b} className="flex gap-2 items-center">
                    <CheckIcon />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <a
              href="#"
              className="bg-[#C2C375] text-[#013B01] font-semibold px-6 sm:px-8 py-2.5 sm:py-3 rounded-md hover:bg-[#d4d688] transition-colors duration-300 text-sm sm:text-base self-start inline-flex items-center justify-center mt-2"
            >
              Ver Todos Os Serviços de Apoio
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
