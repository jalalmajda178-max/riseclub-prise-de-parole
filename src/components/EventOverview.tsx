import { useRef, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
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
    <div className="bg-[#F5F7FC]">
      {/* Top White Section (inspired by Welcome screen in reference design) */}
      <div className="bg-white rounded-b-[40px] px-5 pt-6 pb-8 shadow-[0_10px_28px_rgba(26,29,61,0.05)] relative z-10 space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h1
              onClick={handleTitleTap}
              className="text-[22px] font-extrabold text-[#1A1D3D] leading-none tracking-tight select-none"
            >
              {EVENT_INFO.clubName}
            </h1>
            <div className="flex items-center gap-1 text-[11px] text-[#6B728E]">
              <MapPin className="w-3 h-3 text-[#F25C69] shrink-0" />
              <span className="truncate">
                {EVENT_INFO.room} · {EVENT_INFO.venue}
              </span>
            </div>
          </div>

          <img
            src="/rise-club-logo-dark.png"
            alt="Rise Club"
            referrerPolicy="no-referrer"
            className="h-10 w-auto object-contain shrink-0"
          />
        </header>

        {/* Centered Unobstructed Event Banner */}
        <button
          type="button"
          onClick={onOpenProgramme}
          aria-label="Ouvrir le programme de Prise de Parole 3ème Édition"
          className="w-full rounded-3xl overflow-hidden shadow-[0_14px_34px_rgba(26,29,61,0.14)] cursor-pointer block group bg-[#0033FF] transition-transform active:scale-[0.985]"
        >
          <div className="relative w-full aspect-[816/500] flex items-center justify-center overflow-hidden">
            {posterError ? (
              <StageVisual variant="main" className="w-full h-full" />
            ) : (
              <img
                src="/assets/aistudio/image_11c9e023.png"
                alt="Prise de Parole — 3ème Éditions"
                referrerPolicy="no-referrer"
                onError={() => setPosterError(true)}
                className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
              />
            )}
            <img
              src="/rise-club-logo.png"
              alt="Rise Club"
              referrerPolicy="no-referrer"
              className="absolute top-3.5 left-3.5 h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
            />
          </div>
        </button>
      </div>

      {/* Sweeping Midnight Action Panel (matching Phone #1 bottom card) */}
      <div className="bg-[#1A1D3D] -mt-10 pt-16 pb-8 px-6 rounded-b-[38px] text-center space-y-4 shadow-[0_16px_38px_rgba(26,29,61,0.16)]">
        <div className="space-y-2">
          <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#F25C69]">
            Soft Skills · {EVENT_INFO.edition}
          </p>
          <h2 className="text-2xl font-extrabold text-white leading-tight text-balance">
            {EVENT_INFO.title}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed max-w-[300px] mx-auto">
            {EVENT_INFO.date} ·{' '}
            <span className="font-mono-tabular">{EVENT_INFO.time}</span> ·{' '}
            {EVENT_INFO.city}
          </p>
        </div>

        <div className="flex flex-col items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onNavigateReserve}
            className="w-full max-w-[260px] min-h-[50px] px-7 py-3 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(242,92,105,0.35)] cursor-pointer"
          >
            <span>Réserver ma place</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenProgramme}
            className="text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Découvrir le programme (14 séquences)
          </button>
        </div>
      </div>

      {/* Partners Showcase on Soft Cloud Background */}
      <div className="px-5 pt-7 pb-6">
        <PartnersSection />
      </div>
    </div>
  );
}
