import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { EVENT_INFO, PROGRAMME_PDF_PATH, PROGRAMME_STEPS } from '../data/eventData';

export type ProgrammeFilterCategory =
  | 'all'
  | 'ouverture'
  | 'competition'
  | 'scene'
  | 'cloture';

interface ProgrammeViewProps {
  onBack: () => void;
  onNavigateReserve: () => void;
}

export function ProgrammeView({
  onBack,
  onNavigateReserve,
}: ProgrammeViewProps) {
  const [filter, setFilter] = useState<ProgrammeFilterCategory>('all');
  const [expandedStep, setExpandedStep] = useState<string>('06');

  const filteredSteps =
    filter === 'all'
      ? PROGRAMME_STEPS
      : PROGRAMME_STEPS.filter((step) => step.category === filter);

  const toggleExpand = (stepNumber: string) => {
    setExpandedStep((prev) => (prev === stepNumber ? '' : stepNumber));
  };

  const filterButtons: { id: ProgrammeFilterCategory; label: string }[] = [
    { id: 'all', label: 'Tout (13)' },
    { id: 'ouverture', label: 'Ouverture' },
    { id: 'competition', label: 'Compétition' },
    { id: 'scene', label: 'Scène' },
    { id: 'cloture', label: 'Clôture' },
  ];

  return (
    <div className="px-5 pt-4 pb-6 space-y-5">
      {/* Minimal Header: Back + Title + PDF */}
      <header className="flex items-center justify-between gap-3 min-h-[44px]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour à l’accueil"
          className="w-10 h-10 rounded-full bg-black/30 border border-white/10 text-white flex items-center justify-center hover:text-[#FFB800] shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-2xl font-bold text-white leading-tight truncate">
            Programme de la journée
          </h1>
          <p className="text-[11px] text-slate-300 font-mono-tabular">
            {EVENT_INFO.date} · {EVENT_INFO.time}
          </p>
        </div>

        <a
          href={PROGRAMME_PDF_PATH}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ouvrir la plaquette PDF"
          className="w-10 h-10 rounded-full bg-black/30 border border-white/10 text-[#FFB800] flex items-center justify-center shrink-0"
        >
          <FileText className="w-4 h-4" />
        </a>
      </header>

      {/* Interactive Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filtrer les étapes du programme"
        className="flex items-center gap-1.5 p-1 bg-black/35 rounded-xl overflow-x-auto no-scrollbar"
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
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#FFB800] text-[#050842]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {/* Programme Steps Only */}
      <div className="space-y-2.5">
        {filteredSteps.map((step) => {
          const hasDetails = Boolean(
            step.summary ||
              step.bullets ||
              step.themeTriptych ||
              step.sketchDetails
          );
          const isExpanded = expandedStep === step.number;

          return (
            <div
              key={step.number}
              className="bg-black/30 border border-white/10 rounded-xl p-3.5"
            >
              <button
                type="button"
                onClick={() => hasDetails && toggleExpand(step.number)}
                className="w-full min-h-[36px] flex items-start justify-between gap-3 text-left cursor-pointer"
                aria-expanded={hasDetails ? isExpanded : undefined}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="font-mono-tabular text-xs font-bold text-[#FFB800] pt-0.5 shrink-0">
                    {step.number}.
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="text-sm font-semibold text-white leading-snug">
                      {step.title}
                    </h2>
                    {!isExpanded && step.sketchDetails && (
                      <p className="text-[11px] text-slate-300">
                        {step.sketchDetails.title}
                      </p>
                    )}
                  </div>
                </div>

                {hasDetails && (
                  <span className="text-slate-400 shrink-0 pt-0.5">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                )}
              </button>

              {hasDetails && isExpanded && (
                <div className="mt-2.5 pl-6 space-y-2 text-xs text-slate-200">
                  {step.summary && (
                    <p className="leading-relaxed">{step.summary}</p>
                  )}

                  {step.bullets && (
                    <ul className="space-y-1 list-disc pl-4">
                      {step.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}

                  {step.themeTriptych && (
                    <div className="bg-[#06070C] border border-white/10 rounded-lg p-3 space-y-1">
                      <p className="italic text-white">
                        « {step.themeTriptych.french} »
                      </p>
                      <p className="text-sm font-bold text-[#FFD000]" dir="rtl">
                        {step.themeTriptych.arabic}
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {step.themeTriptych.english}
                      </p>
                    </div>
                  )}

                  {step.sketchDetails && (
                    <div className="bg-[#06070C] border border-white/10 rounded-lg p-3 space-y-1.5">
                      <p className="font-semibold text-[#FFB800]">
                        {step.sketchDetails.title}
                      </p>
                      <p className="text-slate-300">
                        Thème : {step.sketchDetails.theme}
                      </p>
                      <p className="leading-relaxed text-slate-200">
                        {step.sketchDetails.synopsis}
                      </p>
                      <p className="font-semibold text-white pt-1 border-t border-white/10">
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

      {/* Bottom Reserve Bar */}
      <div className="bg-[#06070C] border border-white/12 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">
            {EVENT_INFO.title} · {EVENT_INFO.edition}
          </p>
          <p className="text-[11px] text-slate-300 truncate">
            {EVENT_INFO.venue} · {EVENT_INFO.time}
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateReserve}
          className="min-h-[44px] px-6 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold hover:bg-[#FFD000] active:scale-[0.97] transition-all shrink-0 cursor-pointer"
        >
          Réserver
        </button>
      </div>
    </div>
  );
}
