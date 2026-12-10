import { ArrowRight, Calendar, Clock, MapPin, Mic } from 'lucide-react';
import { EVENT_INFO } from '../data/eventData';

interface WelcomeScreenProps {
  onEnter: () => void;
  onDirectReserve: () => void;
}

export function WelcomeScreen({ onEnter, onDirectReserve }: WelcomeScreenProps) {
  return (
    <div className="min-h-dvh bg-[#0F1B33] text-[#F8F7F4] flex flex-col justify-between relative overflow-hidden">
      {/* Geometric architectural backdrop SVG inspired by the official programme */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="rise-star-grid"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M48 0 L60 36 L96 48 L60 60 L48 96 L36 60 L0 48 L36 36 Z"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="1"
            />
            <circle cx="48" cy="48" r="14" fill="none" stroke="#D4AF37" strokeWidth="0.75" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#rise-star-grid)" />
      </svg>

      <div className="relative z-10 w-full max-w-2xl mx-auto px-6 pt-10 pb-8 flex-1 flex flex-col justify-between">
        {/* Top club signature */}
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <span className="font-display text-xl font-bold tracking-wide text-[#E7C873]">
            {EVENT_INFO.clubName}
          </span>
          <span className="text-xs font-medium tracking-wide text-slate-300">
            {EVENT_INFO.venue} · {EVENT_INFO.city}
          </span>
        </header>

        {/* Main Welcome Message */}
        <main className="my-auto py-8 space-y-6">
          <p className="text-xs font-medium tracking-widest uppercase text-[#E7C873]">
            {EVENT_INFO.subtitle} · {EVENT_INFO.edition}
          </p>

          <h1
            className="font-display text-4xl sm:text-5xl font-bold leading-[1.08] text-white"
            style={{ textWrap: 'balance' }}
          >
            Bienvenue à Rise Club — Event Prise de Parole 3ème Édition
          </h1>

          <div className="border-t border-b border-[#E7C873]/30 py-4 space-y-1.5">
            <p className="text-base sm:text-lg italic font-display text-[#F8F7F4]">
              « {EVENT_INFO.themeFrench} »
            </p>
            <p className="text-base font-semibold text-[#E7C873]" dir="rtl">
              {EVENT_INFO.themeArabic}
            </p>
            <p className="text-xs text-slate-300 tracking-wide">
              {EVENT_INFO.themeEnglish}
            </p>
          </div>

          <div className="space-y-2.5 text-sm text-slate-200">
            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-[#E7C873] shrink-0" />
              <span>{EVENT_INFO.date}</span>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-[#E7C873] shrink-0" />
              <span className="font-mono-tabular">{EVENT_INFO.time}</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[#E7C873] shrink-0" />
              <span>
                {EVENT_INFO.venue} · {EVENT_INFO.city}
              </span>
            </div>
          </div>
        </main>

        {/* Primary Thumb-Zone CTAs */}
        <footer className="space-y-3 pt-4">
          <button
            type="button"
            onClick={onEnter}
            className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#C59B38] text-[#0F1B33] font-semibold text-base flex items-center justify-center gap-2.5 hover:bg-[#D4AD4C] active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Découvrir l’événement et le programme</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onDirectReserve}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl border border-white/25 text-white font-medium text-sm flex items-center justify-center gap-2 hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Mic className="w-4 h-4 text-[#E7C873] shrink-0" />
            <span>Réserver ma place maintenant</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
