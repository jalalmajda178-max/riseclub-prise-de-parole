import { useState } from 'react';
import { ArrowLeft, Download, FileText, X } from 'lucide-react';
import { EVENT_INFO, PROGRAMME_PDF_PATH, PROGRAMME_STEPS } from '../data/eventData';

interface ProgrammeViewProps {
  onBack: () => void;
  onNavigateReserve: () => void;
}

export function ProgrammeView({
  onBack,
  onNavigateReserve,
}: ProgrammeViewProps) {
  const [showDocumentModal, setShowDocumentModal] = useState(false);

  return (
    <div className="px-5 pt-4 pb-6 space-y-5">
      {/* Header: Back + Title + Official Document Viewer */}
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
          <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#FFB800]">
            SOFT SKILLS · 3e Édition
          </p>
          <h1 className="font-display text-xl font-bold text-white leading-tight truncate">
            {EVENT_INFO.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowDocumentModal(true)}
          aria-label="Voir le document officiel du programme"
          className="w-10 h-10 rounded-full bg-black/30 border border-white/10 text-[#FFB800] flex items-center justify-center hover:bg-black/50 shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
        </button>
      </header>

      {/* Event Date / Room / Time Header — full text with zero truncation */}
      <div className="bg-[#06070C] border border-[#FFB800]/30 rounded-2xl px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold font-mono-tabular text-[#FFB800]">
            {EVENT_INFO.date}
          </span>
          <span className="font-bold font-mono-tabular text-[#FFB800]">
            {EVENT_INFO.time}
          </span>
        </div>
        <div className="pt-2 border-t border-white/10 text-center">
          <p className="text-xs font-semibold text-white">
            {EVENT_INFO.room} · {EVENT_INFO.venue}, {EVENT_INFO.city}
          </p>
        </div>
      </div>

      {/* Vertical Event Schedule Timeline — All 14 sequences visible */}
      <section
        aria-label="Programme officiel — 14 séquences"
        className="relative pt-1 pb-2"
      >
        {/* Vertical Timeline Spine */}
        <div
          aria-hidden="true"
          className="absolute left-[20px] top-3 bottom-3 w-3.5 rounded-full bg-[#1C2C8C] border border-white/15 shadow-inner"
        />

        <div className="space-y-5">
          {PROGRAMME_STEPS.map((step) => {
            const badgeMeta =
              step.category === 'competition'
                ? { label: 'Compétition', cls: 'bg-[#FF9E2C] text-[#050842]' }
                : step.category === 'scene'
                ? { label: 'Scène', cls: 'bg-[#38BDF8] text-[#050842]' }
                : step.category === 'cloture'
                ? { label: 'Clôture', cls: 'bg-emerald-400 text-[#050842]' }
                : { label: 'Ouverture', cls: 'bg-[#FFB800] text-[#050842]' };

            return (
              <div
                key={step.number}
                className="relative flex items-start gap-4"
              >
                {/* Left Marker Pill overlapping the vertical spine */}
                <div className="relative z-10 w-[54px] shrink-0 mt-3.5">
                  <span className="inline-flex w-full items-center justify-center rounded-full bg-[#FFB800] text-[#050842] font-mono-tabular text-xs font-extrabold h-8 shadow-lg shadow-black/35">
                    {step.number}
                  </span>
                </div>

                {/* Elevated Speech-Bubble Card */}
                <article className="relative flex-1 min-w-0 bg-[#0B1466] border border-white/15 rounded-2xl px-4 pt-5 pb-4 shadow-xl shadow-black/30">
                  {/* Left Pointer Caret connecting card to spine pill */}
                  <span
                    aria-hidden="true"
                    className="absolute -left-[7px] top-[22px] w-3.5 h-3.5 bg-[#0B1466] border-l border-b border-white/15 rotate-45"
                  />

                  {/* Top-Right Overlapping Category Tag */}
                  <span
                    className={`absolute -top-2.5 right-3.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow-md ${badgeMeta.cls}`}
                  >
                    {badgeMeta.label}
                  </span>

                  <div className="space-y-1.5">
                    <h2 className="text-[15px] font-bold text-white leading-snug">
                      {step.title}
                    </h2>

                    {step.summary && (
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {step.summary}
                      </p>
                    )}

                    {step.bullets && (
                      <ul className="space-y-1 list-disc pl-4 text-xs text-slate-200 leading-relaxed">
                        {step.bullets.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}

                    {step.themeTriptych && (
                      <div className="bg-[#06070C]/80 border border-[#FFB800]/30 rounded-xl p-3 space-y-1 text-center mt-1">
                        <p className="text-xs font-semibold text-[#FFB800]">
                          {step.themeTriptych.french}
                        </p>
                        <p
                          className="text-sm font-bold text-[#FFD000]"
                          dir="rtl"
                        >
                          {step.themeTriptych.arabic}
                        </p>
                        <p className="text-xs font-semibold text-[#FFB800]">
                          {step.themeTriptych.english}
                        </p>
                      </div>
                    )}

                    {step.sketchDetails && (
                      <div className="text-xs text-slate-200 leading-relaxed space-y-1">
                        <p>
                          <span className="font-semibold text-white">
                            {step.sketchDetails.title}
                          </span>{' '}
                          Thème : {step.sketchDetails.theme}
                        </p>
                        {step.sketchDetails.synopsis && (
                          <p>{step.sketchDetails.synopsis}</p>
                        )}
                        <p className="text-white font-medium">
                          {step.sketchDetails.message}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Reserve Bar */}
      <div className="bg-[#06070C] border border-white/12 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">
            {EVENT_INFO.room} · {EVENT_INFO.venue}
          </p>
          <p className="text-[11px] text-slate-300 truncate">
            {EVENT_INFO.city} · 31 Décembre 2026 · 8 h – 12 h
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

      {/* Official Programme Document Viewer Modal */}
      {showDocumentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Programme officiel"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#070B59] border border-white/20 rounded-2xl w-full max-w-[440px] max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
              <p className="text-sm font-bold text-white truncate">
                Programme officiel · 3e Édition
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={PROGRAMME_PDF_PATH}
                  download="programme-rise-club-3eme-edition.png"
                  aria-label="Télécharger le programme"
                  className="min-h-[34px] px-3 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowDocumentModal(false)}
                  aria-label="Fermer le document"
                  className="w-8 h-8 rounded-full border border-white/15 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-3 bg-[#03052E]">
              <img
                src={PROGRAMME_PDF_PATH}
                alt="Programme officiel Soft Skills – La prise de parole en public, 3e Édition"
                className="w-full h-auto rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
