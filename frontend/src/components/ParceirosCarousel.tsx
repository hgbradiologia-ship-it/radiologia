const parceiros = [
  { src: '/assets/parceiros/clinica.svg', alt: 'Clínica' },
  { src: '/assets/parceiros/hospital-geral-especializado-neves-bendinha.svg', alt: 'Hospital Geral Especializado Neves Bendinha' },
  { src: '/assets/parceiros/hospital-materno.svg', alt: 'Hospital Materno' },
  { src: '/assets/parceiros/hospital-materno-infantil.svg', alt: 'Hospital Materno Infantil' },
  { src: '/assets/parceiros/lunda-mdical-center.svg', alt: 'Lunda Medical Center' },
]

export default function ParceirosCarousel() {
  return (
    <div className="mx-auto max-w-6xl mt-8 sm:mt-12 lg:mt-16">
      <div className="relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-gray-50 to-transparent z-10" />
        <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-gray-50 to-transparent z-10" />
        <div className="flex animate-scroll">
          <div className="flex gap-8 px-4">
            {parceiros.map((p) => (
              <a
                key={p.alt}
                href="#"
                className="partner-link shrink-0 w-48 flex items-center justify-center p-6 bg-white rounded-lg hover:shadow-lg transition-shadow"
              >
                <img src={p.src} alt={p.alt} className="partner-img w-full h-auto max-h-20 object-contain" />
              </a>
            ))}
          </div>
          <div className="flex gap-8 px-4">
            {parceiros.map((p) => (
              <a
                key={`dup-${p.alt}`}
                href="#"
                className="partner-link shrink-0 w-48 flex items-center justify-center p-6 bg-white rounded-lg hover:shadow-lg transition-shadow"
              >
                <img src={p.src} alt={p.alt} className="partner-img w-full h-auto max-h-20 object-contain" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
