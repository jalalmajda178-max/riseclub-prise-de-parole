import { ArrowRight, Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import { EVENT_INFO } from '../data/eventData';
import { StageVisual } from './StageVisual';

interface WelcomeScreenProps {
  onEnter: () => void;
  onDirectReserve: () => void;
}

export function WelcomeScreen({ onEnter, onDirectReserve }: WelcomeScreenProps) {
  return (
    <div className="min-h-dvh bg-[#03052E] flex justify-center">
      <div className="w-full max-w-[460px] min-h-dvh bg-[#070B59] text-white flex flex-col justify-between relative overflow-hidden shadow-2xl border-x border-white/10">
        {/* Top Stage Visual fading into Royal Blue */}
        <div className="relative h-56 shrink-0">
          <StageVisual variant="main" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B59] via-[#070B59]/45 to-transparent" />
          <div className="absolute top-5 left-5 right-5 flex items-center justify-between">
            <img
              src="/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png"
              alt="Logo Rise Club"
              referrerPolicy="no-referrer"
              className="h-10 w-auto rounded-xl object-contain bg-[#050A72]/90 p-1 border border-white/15"
            />
            <span className="text-[11px] font-semibold text-[#FFD000]">
              {EVENT_INFO.edition}
            </span>
          </div>
        </div>

        {/* Main Welcome Content */}
        <main className="px-6 pb-4 -mt-6 relative z-10 flex-1 flex flex-col justify-center space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider text-[#FFD000]">
              {EVENT_INFO.clubName} · {EVENT_INFO.venue}
            </p>
            <h1
              className="font-display text-4xl font-bold leading-[1.06] text-white"
              style={{ textWrap: 'balance' }}
            >
              Bienvenue à Rise Club — Event Prise de Parole 3ème Édition
            </h1>
          </div>

          <div className="bg-[#06070C]/80 border border-white/12 rounded-2xl p-4 space-y-1.5">
            <p className="font-display text-base italic text-white">
              « {EVENT_INFO.themeFrench} »
            </p>
            <p className="text-base font-bold text-[#FFD000]" dir="rtl">
              {EVENT_INFO.themeArabic}
            </p>
            <p className="text-[11px] text-slate-300">
              {EVENT_INFO.themeEnglish}
            </p>
          </div>

          <div className="space-y-2 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-[#FFD000] shrink-0" />
              <span>{EVENT_INFO.date}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#FFD000] shrink-0" />
              <span className="font-mono-tabular">{EVENT_INFO.time}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#FFD000] shrink-0" />
              <span>
                {EVENT_INFO.venue} · {EVENT_INFO.city}
              </span>
            </div>
          </div>
        </main>

        {/* Bottom Actions */}
        <footer className="px-6 pb-7 pt-2 space-y-2.5 relative z-10">
          <button
            type="button"
            onClick={onEnter}
            className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#FFD000] text-[#050842] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#FFE042] active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Découvrir l’événement</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onDirectReserve}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-full bg-[#06070C] border border-white/15 text-white font-semibold text-xs flex items-center justify-center gap-2 hover:bg-black active:scale-[0.98] transition-all cursor-pointer"
          >
            <Ticket className="w-4 h-4 text-[#FFD000] shrink-0" />
            <span>Réserver ma place</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
