function Logo3alemT3alem() {
  return (
    <svg
      viewBox="0 0 140 84"
      className="w-full h-full"
      role="img"
      aria-label="3alem t3alem"
    >
      <title>3alem t3alem</title>
      {/* Moroccan 8-point geometric star */}
      <g transform="translate(70,45)" fill="none" stroke="#475569" strokeWidth="1.4">
        <rect x="-13" y="-13" width="26" height="26" />
        <rect x="-13" y="-13" width="26" height="26" transform="rotate(45)" />
        <circle cx="0" cy="0" r="5" strokeOpacity="0.45" />
      </g>
      {/* Graduation cap on top of star */}
      <g transform="translate(68,24) rotate(-8)">
        <polygon points="0,-7 14,-2 0,3 -14,-2" fill="#334155" />
        <path d="M-8,1 L-8,6 C-4,8 4,8 8,6 L8,1" fill="#475569" />
        <line x1="12" y1="-2" x2="12" y2="7" stroke="#334155" strokeWidth="1.3" />
      </g>
      {/* Wordmark */}
      <text
        x="36"
        y="48"
        textAnchor="end"
        fontFamily="Georgia, serif"
        fontSize="12"
        fontWeight="600"
        fill="#334155"
      >
        3alem
      </text>
      <text
        x="104"
        y="48"
        textAnchor="start"
        fontFamily="Georgia, serif"
        fontSize="12"
        fontWeight="600"
        fill="#334155"
      >
        t3alem
      </text>
    </svg>
  );
}

function LogoAlKendi() {
  return (
    <svg
      viewBox="0 0 140 84"
      className="w-full h-full"
      role="img"
      aria-label="Al Kendi — Centre de Préparation BTS"
    >
      <title>Al Kendi — Centre de Préparation BTS</title>
      {/* AL dark badge */}
      <rect x="14" y="25" width="24" height="23" rx="2" fill="#4B5563" />
      <text
        x="26"
        y="42"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="13"
        fontWeight="800"
        fill="#FFFFFF"
      >
        AL
      </text>
      {/* Kendi bold wordmark */}
      <text
        x="41"
        y="48"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="26"
        fontWeight="800"
        letterSpacing="-0.5"
        fill="#1F2937"
      >
        Kendi
      </text>
      {/* Graduation cap over the i */}
      <g transform="translate(111,18) rotate(12)">
        <polygon points="0,-5 11,-1 0,3 -11,-1" fill="none" stroke="#1F2937" strokeWidth="1.6" />
        <line x1="9" y1="-1" x2="9" y2="6" stroke="#1F2937" strokeWidth="1.4" />
      </g>
      {/* Subtitle */}
      <text
        x="70"
        y="61"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="6.4"
        fontWeight="800"
        letterSpacing="0.4"
        fill="#111827"
      >
        CENTRE DE PRÉPARATION BTS
      </text>
    </svg>
  );
}

function LogoStylizedX() {
  return (
    <svg
      viewBox="0 0 100 84"
      className="w-full h-full"
      role="img"
      aria-label="Partenaire X"
    >
      <title>Partenaire X</title>
      <path
        d="M27 65 L54 38 L76 18 L63 18 L46 34 L34 18 L22 18 L40 41 L18 65 Z"
        fill="#0B0F19"
      />
      <path
        d="M52 44 L67 65 L79 65 L59 38 Z"
        fill="#0B0F19"
      />
    </svg>
  );
}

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
              <div className="w-[104px] h-[104px] shrink-0 bg-white rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.28)] p-2 flex items-center justify-center">
                <Logo3alemT3alem />
              </div>

              <div className="w-[104px] h-[104px] shrink-0 bg-white rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.28)] p-2 flex items-center justify-center">
                <LogoAlKendi />
              </div>

              <div className="w-[104px] h-[104px] shrink-0 bg-white rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.28)] p-3 flex items-center justify-center">
                <LogoStylizedX />
              </div>

              <div className="w-[104px] h-[104px] shrink-0 bg-white rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.28)] p-2.5 flex items-center justify-center">
                <div className="w-full h-full rounded-xl bg-[#050A72] p-1.5 flex items-center justify-center">
                  <img
                    src="/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png"
                    alt={dupIndex === 0 ? 'Rise Club' : ''}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
