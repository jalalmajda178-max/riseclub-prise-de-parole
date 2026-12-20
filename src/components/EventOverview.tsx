import { useRef, useState } from 'react';
import { ArrowRight, MapPin, Ticket } from 'lucide-react';
import { EVENT_INFO } from '../data/eventData';
import { PartnersSection } from './PartnersSection';
import { StageVisual } from './StageVisual';

interface EventOverviewProps {
  onOpenProgramme: () => void;
  onNavigateReserve: () => void;
  onSecretAdminTrigger: () => void;
}

export function EventOverview({
  onOpenProgramme,
  onNavigateReserve,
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
              {EVENT_INFO.room} · {EVENT_INFO.venue}, {EVENT_INFO.city}
            </span>
          </div>
        </div>

        <img
          src="/rise-club-logo.png"
          alt="Rise Club"
          referrerPolicy="no-referrer"
          className="h-11 w-auto object-contain shrink-0"
        />
      </header>

      {/* Large Single Event Competition Poster Card */}
      <section className="space-y-3.5">
        <button
          type="button"
          onClick={onOpenProgramme}
          aria-label="Ouvrir le programme de Prise de Parole 3ème Édition"
          className="w-full rounded-3xl overflow-hidden border border-white/15 shadow-2xl text-left group cursor-pointer block bg-[#060609]"
        >
          {/* Centered Banner Image — zero overlay hiding the title */}
          <div className="relative w-full aspect-[816/500] bg-[#0033FF] flex items-center justify-center overflow-hidden">
            {posterError ? (
              <StageVisual variant="main" className="w-full h-full" />
            ) : (
              <img
                src="/assets/aistudio/image_11c9e023.png"
                alt="Prise de Parole — 3ème Éditions"
                referrerPolicy="no-referrer"
                onError={() => setPosterError(true)}
                className="w-full h-full object-cover object-center"
              />
            )}

            {/* Full Rise Club logo inside top-left corner without border/frame */}
            <div className="absolute top-3.5 left-3.5 z-10">
              <img
                src="/rise-club-logo.png"
                alt="Rise Club"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
              />
            </div>
          </div>

          {/* Crisp event details strip below the banner */}
          <div className="px-5 py-4 bg-[#060609] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#FFB800]">
                Soft Skills · {EVENT_INFO.edition}
              </p>
              <h2 className="text-lg font-bold text-white leading-tight">
                {EVENT_INFO.title}
              </h2>
              <p className="text-xs text-slate-300 font-medium">
                {EVENT_INFO.date} ·{' '}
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
