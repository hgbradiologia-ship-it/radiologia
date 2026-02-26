const ArrowIcon = () => (
  <svg width="10" height="15" viewBox="0 0 10 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-2.5 h-4 sm:w-3 sm:h-5">
    <path d="M1.77193 14.7339C1.37193 15.1006 0.722222 15.1006 0.319883 14.7339L0.323976 14.7298C0.127485 14.5596 0 14.3222 0 14.0544V0.954963C0 0.69122 0.121637 0.455547 0.31228 0.287126C0.316374 0.283032 0.318129 0.27777 0.319883 0.273677C0.720468 -0.0912352 1.37193 -0.0912352 1.77193 0.273677L8.89474 6.82338C8.90585 6.83274 8.92047 6.83683 8.93216 6.84619C9.33216 7.2111 9.33216 7.80409 8.93216 8.169L1.77193 14.7339Z" fill="#013B01" />
  </svg>
)

const items = [
  { title: 'Humanização', text: 'Massa maecenas mauris nam pharetra risus natoque etiam laoreet.' },
  { title: 'Humanização', text: 'Massa maecenas mauris nam pharetra risus natoque etiam laoreet.' },
  { title: 'Humanização', text: 'Massa maecenas mauris nam pharetra risus natoque etiam laoreet.' },
  { title: 'Humanização', text: 'Massa maecenas mauris nam pharetra risus natoque etiam laoreet.' },
]

export default function FeaturesGrid() {
  return (
    <section className="bg-[#F6F6F6] my-8 py-4 sm:py-6 md:py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {items.map((item, i) => (
            <div
              key={i}
              className={`flex items-center gap-3 sm:gap-4 sm:border-l border-t sm:border-t-0 border-dashed border-[#D0D0D0] pt-4 sm:pt-0 ${i >= 2 ? 'lg:pl-2' : 'sm:pl-4 lg:pl-2'}`}
            >
              <div className="flex flex-col gap-1 flex-1">
                <h3 className="font-bold text-[#013B01] text-sm sm:text-base">{item.title}</h3>
                <p className="text-[11px] sm:text-xs text-[#6A6A6A] leading-tight">{item.text}</p>
              </div>
              <span className="shrink-0"><ArrowIcon /></span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
