import { useRef, useState } from 'react';
import { ArrowRight, MapPin, Ticket } from 'lucide-react';
import { EVENT_INFO } from '../data/eventData';
import { PartnersSection } from './PartnersSection';
import { StageVisual } from './StageVisual';

interface EventOverviewProps {
  onOpenProgramme: () => void;
  onNavigateReserve: () => void;
  onReplayWelcome: () => void;
  onSecretAdminTrigger: () => void;
}

export function EventOverview({
  onOpenProgramme,
  onNavigateReserve,
  onReplayWelcome,
  onSecretAdminTrigger,
}: EventOverviewProps) {
  const [posterError, setPosterError] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleTitleTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onSecretAdminTrigger();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2500);
  };

  return (
    <div className="px-5 pt-6 pb-4 space-y-5">
      {/* Top Header: Title + Location + Circular Rise Club Logo */}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1
            onClick={handleTitleTap}
            className="font-display text-[30px] font-bold text-white leading-none tracking-tight select-none"
          >
            {EVENT_INFO.clubName}
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-[#FFB800] shrink-0" />
            <span className="truncate">
              {EVENT_INFO.venue}, {EVENT_INFO.city}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onReplayWelcome}
          title="Revoir l’écran de bienvenue"
          className="w-11 h-11 rounded-full overflow-hidden border-2 border-white/25 bg-[#050A72] shrink-0 cursor-pointer"
        >
          <img
            src="/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png"
            alt="Rise Club"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </button>
      </header>

      {/* Large Single Event Competition Poster Card */}
      <section className="space-y-3.5">
        <button
          type="button"
          onClick={onOpenProgramme}
          aria-label="Ouvrir le programme de Prise de Parole 3ème Édition"
          className="w-full h-[310px] rounded-3xl overflow-hidden relative border border-white/15 shadow-2xl text-left group cursor-pointer block bg-[#050A72]"
        >
          {posterError ? (
            <StageVisual variant="main" className="w-full h-full" />
          ) : (
            <img
              src="/prise%20de%20parole.png"
              alt="Prise de Parole en Public — 3ème Édition"
              referrerPolicy="no-referrer"
              onError={() => setPosterError(true)}
              className="w-full h-full object-cover object-[center_35%]"
            />
          )}

          {/* Subtle top-left club badge inside poster */}
          <div className="absolute top-4 left-4 z-10">
            <img
              src="/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png"
              alt="Rise Club"
              referrerPolicy="no-referrer"
              className="h-9 w-auto rounded-xl object-contain bg-[#050A72]/90 p-1 border border-white/15"
            />
          </div>

          {/* Bottom gradient scrim + bold white title & subtitle matching poster layout */}
          <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />

          <div className="absolute bottom-0 left-0 right-0 p-5 z-10 flex items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h2 className="text-xl font-bold text-white leading-tight">
                {EVENT_INFO.title}
              </h2>
              <p className="text-xs text-slate-200 font-medium">
                {EVENT_INFO.edition} · {EVENT_INFO.date} ·{' '}
                <span className="font-mono-tabular">{EVENT_INFO.time}</span>
              </p>
            </div>

            <span className="w-10 h-10 rounded-full bg-white text-[#050842] flex items-center justify-center shrink-0 group-hover:bg-[#FFB800] transition-colors">
              <ArrowRight className="w-5 h-5" />
            </span>
          </div>
        </button>

        {/* Primary Reservation Button */}
        <button
          type="button"
          onClick={onNavigateReserve}
          className="w-full min-h-[50px] px-6 py-3 rounded-full bg-[#FFB800] hover:bg-[#FFD000] active:scale-[0.98] transition-all text-[#050842] font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/25 cursor-pointer"
        >
          <Ticket className="w-4 h-4 shrink-0" />
          <span>Réserver ma place</span>
        </button>
      </section>

      {/* Partners Showcase */}
      <PartnersSection />
    </div>
  );
}
