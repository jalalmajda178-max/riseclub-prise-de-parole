import {
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  MapPin,
  Mic,
  Sparkles,
} from 'lucide-react';
import { EVENT_INFO, PROGRAMME_PDF_PATH, PROGRAMME_STEPS } from '../data/eventData';

interface EventOverviewProps {
  onNavigateProgramme: () => void;
  onNavigateReserve: () => void;
}

export function EventOverview({
  onNavigateProgramme,
  onNavigateReserve,
}: EventOverviewProps) {
  const sketchStep = PROGRAMME_STEPS.find((s) => s.sketchDetails);

  return (
    <div className="space-y-6">
      {/* Main Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0F1B33] text-white p-6 sm:p-8 lg:p-10">
        <svg
          aria-hidden="true"
          className="absolute right-0 top-0 h-full w-64 opacity-[0.08] pointer-events-none"
          viewBox="0 0 240 320"
          fill="none"
        >
          <circle cx="180" cy="120" r="110" stroke="#D4AF37" strokeWidth="1" />
          <circle cx="180" cy="120" r="76" stroke="#D4AF37" strokeWidth="1" />
          <path
            d="M180 10 L205 95 L290 120 L205 145 L180 230 L155 145 L70 120 L155 95 Z"
            stroke="#D4AF37"
            strokeWidth="1"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#E7C873]">
                {EVENT_INFO.clubName} · {EVENT_INFO.edition} · Soft Skills
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl font-bold leading-[1.08] text-white"
                style={{ textWrap: 'balance' }}
              >
                {EVENT_INFO.title}
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                Une matinée dédiée à l’éloquence, à la confiance en soi et à la
                communication authentique au {EVENT_INFO.venue}.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigateReserve}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C59B38] text-[#0F1B33] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#D4AD4C] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Réserver ma place</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onNavigateProgramme}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-white/25 text-white font-medium text-sm flex items-center justify-center gap-2 hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Voir le programme complet</span>
              </button>
            </div>
          </div>

          {/* Theme Card inside Hero */}
          <div className="lg:col-span-5 bg-white/5 border border-[#E7C873]/30 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#E7C873]">
                Thème officiel de la 3ème édition
              </p>
              <h2 className="font-display text-2xl font-bold text-white leading-snug">
                « {EVENT_INFO.themeFrench} »
              </h2>
            </div>

            <p className="text-xl font-bold text-[#E7C873]" dir="rtl">
              {EVENT_INFO.themeArabic}
            </p>

            <p className="text-xs text-slate-300 border-t border-white/10 pt-3">
              {EVENT_INFO.themeEnglish}
            </p>
          </div>
        </div>
      </section>

      {/* Practical Key Facts Grid (3-Column Row without capacity count) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <Calendar className="w-4 h-4 text-[#B68A2D] shrink-0" />
            <span>Date</span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-[#0F1B33]">
            {EVENT_INFO.date}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <Clock className="w-4 h-4 text-[#B68A2D] shrink-0" />
            <span>Horaire</span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-[#0F1B33] font-mono-tabular">
            {EVENT_INFO.time}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <MapPin className="w-4 h-4 text-[#B68A2D] shrink-0" />
            <span>Lieu</span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-[#0F1B33]">
            {EVENT_INFO.venue} · {EVENT_INFO.city}
          </p>
        </div>
      </section>

      {/* Two-Column Editorial Highlights */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
        {/* Competition & Formats */}
        <article className="bg-white border border-[#E5E2D9] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <Mic className="w-4 h-4 text-[#B68A2D] shrink-0" />
              <span>Compétition & Prises de parole</span>
            </div>
            <h3 className="font-display text-2xl font-bold text-[#0F1B33]">
              Prestations oratoires & Séquence inspirante
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              De la cérémonie d’ouverture aux délibérations du jury, découvrez deux
              parties de compétition oratoire ponctuées de témoignages autour de
              l’éloquence et d’échanges interactifs avec le public.
            </p>
          </div>

          <div className="border-t border-[#ECE9E0] pt-4 flex items-center justify-between gap-4">
            <span className="text-xs text-[#64748B] font-mono-tabular">
              13 séquences · 08h00 à 12h00
            </span>
            <button
              type="button"
              onClick={onNavigateProgramme}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#0F1B33] hover:text-[#B68A2D] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Consulter l’agenda</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </article>

        {/* Theatrical Interlude Spotlight */}
        {sketchStep?.sketchDetails && (
          <article className="bg-white border border-[#E5E2D9] rounded-2xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
                <Sparkles className="w-4 h-4 text-[#B68A2D] shrink-0" />
                <span>Séquence 06 · Intermède théâtral</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#0F1B33]">
                {sketchStep.sketchDetails.title}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {sketchStep.sketchDetails.synopsis}
              </p>
            </div>

            <div className="border-t border-[#ECE9E0] pt-4 space-y-1">
              <p className="text-xs font-semibold text-[#0F1B33]">
                Message clé :
              </p>
              <p className="text-sm italic text-[#475569]">
                « {sketchStep.sketchDetails.message} »
              </p>
            </div>
          </article>
        )}
      </section>

      {/* Official PDF Document Bar */}
      <section className="bg-white border border-[#E5E2D9] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[#0F1B33]">
            Plaquette officielle du programme (PDF)
          </h3>
          <p className="text-xs text-[#64748B]">
            Document officiel · Centre BTS Al Kendi · Casablanca · Jeudi 31 Décembre 2026
          </p>
        </div>

        <a
          href={PROGRAMME_PDF_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F7F6F2] border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] hover:bg-[#EFECE4] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4 text-[#B68A2D] shrink-0" />
          <span>Ouvrir le PDF officiel</span>
        </a>
      </section>
    </div>
  );
}
