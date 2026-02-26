const noticias = [
  { img: '/assets/noticia-3.png', tag: 'Palestra 2', titulo: 'Exploring the Pros and Cons of Online Pharmacy Services Today' },
  { img: '/assets/noticia-2.png', tag: 'Evento', titulo: 'Notícia sobre saúde e eventos do hospital' },
  { img: '/assets/noticia-1.png', tag: 'Palestra', titulo: 'Atualidades em medicina e formação contínua' },
]

export default function NoticiasSection() {
  return (
    <section className="py-8 md:py-12 lg:py-14 bg-white px-4">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 md:gap-4 justify-center items-center text-center">
          <span className="uppercase text-[#013B01] text-xs md:text-sm">Nossas atividades</span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-[#132B2C]">Notícias e Eventos</h2>
          <p className="text-xs md:text-sm text-[#6A6A6A] max-w-xl px-4">
            Notícias recentes sobre Saúde e o nosso hospital
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mt-8 md:mt-12 lg:mt-15">
          {noticias.map((n, i) => (
            <div key={i} className="flex flex-col gap-2 border-b-4 border-[#2F6C6D] rounded-bl-md rounded-br-md">
              <div className="h-55 bg-cover rounded-md p-2 min-h-[200px]" style={{ backgroundImage: `url('${n.img}')` }}>
                <span className="px-4 py-2 text-sm rounded-md bg-[#C2C375] text-[#132B2C] font-semibold inline-block">
                  {n.tag}
                </span>
              </div>
              <div className="pt-2 pl-2 pr-2">
                <h3 className="text-[#181D23] font-bold text-base">{n.titulo}</h3>
                <div className="mt-4">
                  <a href="#" className="text-[#2F6C6D] font-medium text-sm hover:underline">
                    Ler mais →
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mx-auto flex justify-center items-center mt-15">
          <a
            href="#"
            className="bg-[#378753] text-white px-6 py-3 rounded-md hover:bg-[#2d6d42] transition-colors font-medium"
          >
            Ver Todas as Notícias
          </a>
        </div>
      </div>
    </section>
  )
}
