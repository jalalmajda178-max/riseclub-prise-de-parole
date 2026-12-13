interface PartnerItem {
  id: string;
  name: string;
  imageSrc: string;
  darkBadge?: boolean;
}

const PARTNERS: PartnerItem[] = [
  {
    id: 'menps',
    name: 'Ministère de l’Éducation Nationale, du Préscolaire et des Sports',
    imageSrc: '/menps-logo.svg',
  },
  {
    id: 'aref-casablanca-settat',
    name: 'Académie Régionale d’Éducation et de Formation Casablanca-Settat',
    imageSrc: '/images%20(1).jpg',
  },
  {
    id: 'dp-hay-hassani',
    name: 'Direction Provinciale de Hay Hassani',
    imageSrc: '/download.jpg',
  },
  {
    id: 'bts-al-kendi',
    name: 'Centre de Préparation BTS Al Kendi',
    imageSrc: '/images.jpg',
  },
  {
    id: 'rise-club',
    name: 'Rise Club',
    imageSrc: '/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png',
    darkBadge: true,
  },
];

export function PartnersSection() {
  return (
    <section aria-labelledby="partners-heading" className="pt-1 space-y-5">
      {/* Editorial Two-Tone Headline + Short Accent Bar matching reference */}
      <div className="text-center px-2">
        <p className="text-[11px] font-semibold text-slate-300 mb-1">
          Nos partenaires
        </p>
        <h2
          id="partners-heading"
          className="text-[15px] font-extrabold tracking-tight leading-snug text-white text-balance"
        >
          DES PARTENAIRES EXIGEANTS,{' '}
          <span className="italic text-[#FFB800]">UNE VISION COMMUNE.</span>
        </h2>
        <div
          aria-hidden="true"
          className="w-12 h-[3px] bg-[#FFB800] mx-auto mt-2.5 rounded-full"
        />
      </div>

      {/* Seamless Auto-Scrolling Horizontal Row of White Partner Logo Cards */}
      <div className="-mx-5 overflow-hidden partners-marquee-container py-2">
        <div className="partners-marquee-track">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1 ? true : undefined}
              className="flex items-center gap-3.5 pr-3.5 shrink-0"
            >
              {PARTNERS.map((partner) => (
                <div
                  key={`${dupIndex}-${partner.id}`}
                  className="w-[104px] h-[104px] shrink-0 bg-white rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.28)] p-2 flex items-center justify-center"
                >
                  {partner.darkBadge ? (
                    <div className="w-full h-full rounded-xl bg-[#050A72] p-1.5 flex items-center justify-center">
                      <img
                        src={partner.imageSrc}
                        alt={dupIndex === 0 ? partner.name : ''}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <img
                      src={partner.imageSrc}
                      alt={dupIndex === 0 ? partner.name : ''}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
