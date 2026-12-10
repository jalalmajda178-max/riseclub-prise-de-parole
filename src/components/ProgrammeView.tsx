import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { EVENT_INFO, PROGRAMME_PDF_PATH, PROGRAMME_STEPS } from '../data/eventData';

interface ProgrammeViewProps {
  onNavigateReserve: () => void;
}

type FilterCategory = 'all' | 'ouverture' | 'competition' | 'scene' | 'cloture';

export function ProgrammeView({ onNavigateReserve }: ProgrammeViewProps) {
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [expandedStep, setExpandedStep] = useState<string>('06');

  const filteredSteps =
    filter === 'all'
      ? PROGRAMME_STEPS
      : PROGRAMME_STEPS.filter((step) => step.category === filter);

  const toggleExpand = (stepNumber: string) => {
    setExpandedStep((prev) => (prev === stepNumber ? '' : stepNumber));
  };

  const filterButtons: { id: FilterCategory; label: string }[] = [
    { id: 'all', label: 'Tout (13)' },
    { id: 'ouverture', label: 'Ouverture' },
    { id: 'competition', label: 'Compétition' },
    { id: 'scene', label: 'Scène & Public' },
    { id: 'cloture', label: 'Clôture' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#64748B]">
            {EVENT_INFO.date} · {EVENT_INFO.time} · {EVENT_INFO.venue}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F1B33]">
            Programme de la Journée
          </h1>
        </div>

        <a
          href={PROGRAMME_PDF_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#E5E2D9] text-sm font-semibold text-[#0F1B33] hover:bg-[#EFECE4] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4 text-[#B68A2D] shrink-0" />
          <span>Télécharger le PDF</span>
        </a>
      </header>

      {/* Interactive Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filtrer les étapes du programme"
        className="flex items-center gap-1.5 p-1.5 bg-[#ECE9E0] rounded-xl overflow-x-auto"
      >
        {filterButtons.map((btn) => {
          const active = filter === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(btn.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#0F1B33] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F1B33]'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {/* Programme List */}
      <div className="bg-white border border-[#E5E2D9] rounded-2xl divide-y divide-[#ECE9E0]">
        {filteredSteps.map((step) => {
          const hasDetails = Boolean(
            step.summary || step.bullets || step.themeTriptych || step.sketchDetails
          );
          const isExpanded = expandedStep === step.number;

          return (
            <div key={step.number} className="p-4 sm:p-5">
              <button
                type="button"
                onClick={() => hasDetails && toggleExpand(step.number)}
                className="w-full min-h-[44px] flex items-start justify-between gap-4 text-left cursor-pointer"
                aria-expanded={hasDetails ? isExpanded : undefined}
              >
                <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                  <span className="font-mono-tabular text-sm font-semibold text-[#B68A2D] pt-0.5 shrink-0">
                    {step.number}.
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold text-[#0F1B33] leading-snug">
                      {step.title}
                    </h2>
                    {!isExpanded && step.sketchDetails && (
                      <p className="text-xs text-[#64748B]">
                        {step.sketchDetails.title}
                      </p>
                    )}
                    {!isExpanded && step.themeTriptych && (
                      <p className="text-xs text-[#64748B]">
                        « {step.themeTriptych.french} »
                      </p>
                    )}
                  </div>
                </div>

                {hasDetails && (
                  <span className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#64748B] shrink-0">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                )}
              </button>

              {hasDetails && isExpanded && (
                <div className="mt-3 pl-8 sm:pl-9 space-y-3 text-sm text-[#475569]">
                  {step.summary && <p className="leading-relaxed">{step.summary}</p>}

                  {step.bullets && (
                    <ul className="space-y-1.5 list-disc pl-4">
                      {step.bullets.map((item) => (
                        <li key={item} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}

                  {step.themeTriptych && (
                    <div className="bg-[#0F1B33] text-white rounded-xl p-4 space-y-2">
                      <p className="font-display text-lg italic">
                        « {step.themeTriptych.french} »
                      </p>
                      <p className="text-lg font-semibold text-[#E7C873]" dir="rtl">
                        {step.themeTriptych.arabic}
                      </p>
                      <p className="text-xs text-slate-300">
                        {step.themeTriptych.english}
                      </p>
                    </div>
                  )}

                  {step.sketchDetails && (
                    <div className="bg-[#F7F6F2] border border-[#E5E2D9] rounded-xl p-4 space-y-2.5">
                      <p className="font-semibold text-[#0F1B33]">
                        {step.sketchDetails.title}
                      </p>
                      <p className="text-xs font-medium text-[#64748B]">
                        Thème : {step.sketchDetails.theme}
                      </p>
                      <p className="leading-relaxed text-[#334155]">
                        {step.sketchDetails.synopsis}
                      </p>
                      <p className="text-xs font-semibold text-[#0F1B33] pt-1 border-t border-[#E5E2D9]">
                        Message : « {step.sketchDetails.message} »
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Action CTA */}
      <div className="bg-[#0F1B33] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-2xl font-bold">
            Prêt(e) à assister à l’événement ?
          </h3>
          <p className="text-xs sm:text-sm text-slate-300">
            Réservez votre place en moins d’une minute. Votre demande est examinée par
            l’équipe organisatrice.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateReserve}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#C59B38] text-[#0F1B33] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#D4AD4C] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Réserver ma place</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
