import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileText,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
  X,
} from 'lucide-react';
import { EVENT_INFO, PROGRAMME_PDF_PATH, PROGRAMME_STEPS } from '../data/eventData';
import { ProgramStep } from '../types';
import { CurvedHeader } from './CurvedHeader';

interface ProgrammeViewProps {
  onBack: () => void;
  onNavigateReserve: () => void;
}

type ProgrammeTab = 'programme' | 'infos' | 'affiche';
type CategoryFilter = 'all' | ProgramStep['category'];

const CATEGORY_STYLE: Record<
  ProgramStep['category'],
  {
    label: string;
    tileBg: string;
    tileText: string;
    iconText: string;
    ring: string;
  }
> = {
  ouverture: {
    label: 'Ouverture',
    tileBg: 'bg-[#FFE4E6]',
    tileText: 'text-[#F25C69]',
    iconText: 'text-[#F25C69]',
    ring: 'ring-[#F25C69]/40',
  },
  competition: {
    label: 'Compétition',
    tileBg: 'bg-[#FFF0D4]',
    tileText: 'text-[#D98200]',
    iconText: 'text-[#E09200]',
    ring: 'ring-[#E09200]/40',
  },
  scene: {
    label: 'Scène',
    tileBg: 'bg-[#E1EEFF]',
    tileText: 'text-[#2B7DE9]',
    iconText: 'text-[#3B9EFF]',
    ring: 'ring-[#3B9EFF]/40',
  },
  cloture: {
    label: 'Clôture',
    tileBg: 'bg-[#EBE4FF]',
    tileText: 'text-[#6D4AFF]',
    iconText: 'text-[#7C5CFA]',
    ring: 'ring-[#7C5CFA]/40',
  },
};

function getStepSubtitle(step: ProgramStep): string {
  if (step.summary) return step.summary;
  if (step.bullets && step.bullets.length > 0) return step.bullets[0];
  if (step.themeTriptych) return step.themeTriptych.french;
  if (step.sketchDetails) return step.sketchDetails.title;
  return '';
}

function hasExtraDetails(step: ProgramStep): boolean {
  return Boolean(
    step.themeTriptych ||
      step.sketchDetails ||
      (step.bullets && step.bullets.length > 1) ||
      (step.summary && step.summary.length > 46)
  );
}

export function ProgrammeView({
  onBack,
  onNavigateReserve,
}: ProgrammeViewProps) {
  const [activeTab, setActiveTab] = useState<ProgrammeTab>('programme');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [showDocumentModal, setShowDocumentModal] = useState(false);

  const toggleStep = (num: string) => {
    setExpandedSteps((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const toggleGroupDetails = (groupId: string, steps: ProgramStep[]) => {
    const willExpand = !expandedGroups[groupId];
    setExpandedGroups((prev) => ({ ...prev, [groupId]: willExpand }));
    setExpandedSteps((prev) => {
      const next = { ...prev };
      steps.forEach((step) => {
        next[step.number] = willExpand;
      });
      return next;
    });
  };

  const filteredSteps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PROGRAMME_STEPS.filter((step) => {
      if (categoryFilter !== 'all' && step.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        step.number,
        step.title,
        step.summary ?? '',
        ...(step.bullets ?? []),
        step.themeTriptych?.french ?? '',
        step.themeTriptych?.arabic ?? '',
        step.themeTriptych?.english ?? '',
        step.sketchDetails?.title ?? '',
        step.sketchDetails?.theme ?? '',
        step.sketchDetails?.synopsis ?? '',
        step.sketchDetails?.message ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, searchQuery]);

  const groups = useMemo(() => {
    const defs = [
      {
        id: 'ouverture',
        label: 'Ouverture & Thème',
        steps: filteredSteps.filter((s) => s.category === 'ouverture'),
      },
      {
        id: 'scene',
        label: 'Scène & Compétition',
        steps: filteredSteps.filter(
          (s) => s.category === 'competition' || s.category === 'scene'
        ),
      },
      {
        id: 'cloture',
        label: 'Clôture & Prix',
        steps: filteredSteps.filter((s) => s.category === 'cloture'),
      },
    ];
    return defs.filter((g) => g.steps.length > 0);
  }, [filteredSteps]);

  const tabs: { id: ProgrammeTab; label: string }[] = [
    { id: 'programme', label: 'Séquences' },
    { id: 'infos', label: 'Infos' },
    { id: 'affiche', label: 'Affiche' },
  ];

  return (
    <div className="bg-[#F5F7FC] min-h-full">
      <CurvedHeader
        title="Programme"
        leftAction={
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour à l’accueil"
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        }
        rightAction={
          <button
            type="button"
            onClick={() => {
              if (activeTab !== 'programme') setActiveTab('programme');
              setShowSearch((prev) => !prev);
            }}
            aria-label="Rechercher dans le programme"
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {showSearch && activeTab === 'programme' ? (
              <X className="w-5 h-5" />
            ) : (
              <Search className="w-5 h-5" />
            )}
          </button>
        }
      >
        {/* 3-Tab Segmented Switcher inside the dark midnight header */}
        <div
          role="tablist"
          aria-label="Vues du programme"
          className="bg-[#252952] rounded-2xl p-1.5 grid grid-cols-3 gap-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#12152E] text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Optional Search Input toggled by top-right icon */}
        {showSearch && activeTab === 'programme' && (
          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher une séquence..."
              className="w-full min-h-[40px] pl-10 pr-9 rounded-xl bg-[#252952] text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F25C69]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="w-7 h-7 rounded-lg text-slate-300 hover:text-white flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </CurvedHeader>

      <div className="px-5 pt-1 pb-24 space-y-5">
        {/* TAB 1: Flat Clean List View of All 14 Sequences */}
        {activeTab === 'programme' && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-extrabold text-[#1A1D3D] tracking-tight">
                Toutes les séquences
              </h2>
              <button
                type="button"
                onClick={() => setShowFilters((prev) => !prev)}
                aria-label="Filtrer par catégorie"
                aria-expanded={showFilters}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  showFilters || categoryFilter !== 'all'
                    ? 'bg-[#1A1D3D] text-white'
                    : 'text-[#1A1D3D] hover:bg-[#E7EAF5]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            {showFilters && (
              <div className="flex flex-wrap gap-2 pb-1">
                {(
                  [
                    { id: 'all', label: 'Tout (14)' },
                    { id: 'ouverture', label: 'Ouverture' },
                    { id: 'competition', label: 'Compétition' },
                    { id: 'scene', label: 'Scène' },
                    { id: 'cloture', label: 'Clôture' },
                  ] as const
                ).map((item) => {
                  const active = categoryFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategoryFilter(item.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1A1D3D] text-white'
                          : 'bg-white text-[#5B6380] hover:bg-[#EBEEF7]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            {groups.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-bold text-[#1A1D3D]">
                  Aucune séquence trouvée
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                  }}
                  className="text-xs font-bold text-[#F25C69] cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {groups.map((group) => {
                  const isGroupExpanded = Boolean(expandedGroups[group.id]);
                  return (
                    <section key={group.id} className="space-y-2.5">
                      <h3 className="text-xs font-medium text-[#8E95AE]">
                        {group.label}
                      </h3>

                      <div className="space-y-2">
                        {group.steps.map((step) => {
                          const style = CATEGORY_STYLE[step.category];
                          const isExpanded = Boolean(expandedSteps[step.number]);
                          const expandable = hasExtraDetails(step);
                          const subtitle = getStepSubtitle(step);

                          return (
                            <div key={step.number} className="space-y-2">
                              <button
                                type="button"
                                onClick={() => toggleStep(step.number)}
                                aria-expanded={isExpanded}
                                className="w-full py-1.5 flex items-center gap-3.5 text-left rounded-2xl hover:bg-white/60 transition-colors cursor-pointer group"
                              >
                                {/* Rounded-square colored avatar/number tile */}
                                <span
                                  className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-mono-tabular text-sm font-extrabold transition-transform ${
                                    style.tileBg
                                  } ${style.tileText} ${
                                    isExpanded ? `ring-2 ${style.ring} scale-[0.98]` : ''
                                  }`}
                                >
                                  {step.number}
                                </span>

                                {/* Title + quiet subtitle */}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="text-[14px] font-bold text-[#1A1D3D] leading-snug truncate">
                                    {step.title}
                                  </p>
                                  {subtitle && (
                                    <p className="text-[12px] text-[#8E95AE] leading-snug truncate">
                                      {subtitle}
                                    </p>
                                  )}
                                </div>

                                {/* Small colored right-side action icon */}
                                <span
                                  className={`w-7 h-7 shrink-0 flex items-center justify-center transition-transform ${style.iconText}`}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight
                                      className={`w-4 h-4 ${
                                        expandable ? 'opacity-100' : 'opacity-50'
                                      }`}
                                    />
                                  )}
                                </span>
                              </button>

                              {/* Expanded Sequence Details */}
                              {isExpanded && (
                                <div className="ml-[62px] bg-white rounded-2xl p-3.5 space-y-2 text-xs text-[#555C77] leading-relaxed shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#1A1D3D]">
                                    {style.label} · Séquence {step.number}
                                  </p>

                                  {step.summary && <p>{step.summary}</p>}

                                  {step.bullets && (
                                    <ul className="space-y-1 list-disc pl-4">
                                      {step.bullets.map((item) => (
                                        <li key={item}>{item}</li>
                                      ))}
                                    </ul>
                                  )}

                                  {step.themeTriptych && (
                                    <div className="bg-[#F5F7FC] rounded-xl p-3 space-y-1 text-center">
                                      <p className="text-xs font-semibold text-[#1A1D3D]">
                                        {step.themeTriptych.french}
                                      </p>
                                      <p
                                        className="text-sm font-bold text-[#F25C69]"
                                        dir="rtl"
                                      >
                                        {step.themeTriptych.arabic}
                                      </p>
                                      <p className="text-xs font-semibold text-[#3B9EFF]">
                                        {step.themeTriptych.english}
                                      </p>
                                    </div>
                                  )}

                                  {step.sketchDetails && (
                                    <div className="space-y-1">
                                      <p>
                                        <span className="font-semibold text-[#1A1D3D]">
                                          {step.sketchDetails.title}
                                        </span>{' '}
                                        Thème : {step.sketchDetails.theme}
                                      </p>
                                      {step.sketchDetails.synopsis && (
                                        <p>{step.sketchDetails.synopsis}</p>
                                      )}
                                      <p className="text-[#1A1D3D] font-medium">
                                        {step.sketchDetails.message}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Subtle coral action link matching "See more >" */}
                      <button
                        type="button"
                        onClick={() => toggleGroupDetails(group.id, group.steps)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#F25C69] hover:text-[#DF4756] cursor-pointer pt-0.5"
                      >
                        <span>
                          {isGroupExpanded ? 'Réduire les détails' : 'Voir les détails'}
                        </span>
                        <ChevronRight
                          className={`w-3.5 h-3.5 transition-transform ${
                            isGroupExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </button>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: Event Practical Infos in the exact same flat list-row style */}
        {activeTab === 'infos' && (
          <div className="space-y-6">
            <h2 className="text-[18px] font-extrabold text-[#1A1D3D] tracking-tight">
              Informations pratiques
            </h2>

            <section className="space-y-2.5">
              <h3 className="text-xs font-medium text-[#8E95AE]">
                Date, horaire & lieu
              </h3>

              <div className="space-y-2">
                <div className="py-1.5 flex items-center gap-3.5">
                  <span className="w-12 h-12 rounded-2xl shrink-0 bg-[#FFE4E6] text-[#F25C69] flex items-center justify-center">
                    <CalendarDays className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-[#1A1D3D]">
                      {EVENT_INFO.date}
                    </p>
                    <p className="text-[12px] text-[#8E95AE]">
                      {EVENT_INFO.edition} · Soft Skills
                    </p>
                  </div>
                </div>

                <div className="py-1.5 flex items-center gap-3.5">
                  <span className="w-12 h-12 rounded-2xl shrink-0 bg-[#FFF0D4] text-[#D98200] flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold font-mono-tabular text-[#1A1D3D]">
                      {EVENT_INFO.time}
                    </p>
                    <p className="text-[12px] text-[#8E95AE]">
                      Accueil des participants dès 08h00
                    </p>
                  </div>
                </div>

                <div className="py-1.5 flex items-center gap-3.5">
                  <span className="w-12 h-12 rounded-2xl shrink-0 bg-[#E1EEFF] text-[#2B7DE9] flex items-center justify-center">
                    <MapPin className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-[#1A1D3D]">
                      {EVENT_INFO.room}
                    </p>
                    <p className="text-[12px] text-[#8E95AE]">
                      {EVENT_INFO.venue}, {EVENT_INFO.city}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-2.5">
              <h3 className="text-xs font-medium text-[#8E95AE]">
                Thème de l’édition
              </h3>

              <div className="bg-white rounded-2xl px-5 py-5 space-y-2 text-center shadow-[0_8px_22px_rgba(26,29,61,0.06)]">
                <p className="text-[14px] font-bold text-[#1A1D3D] leading-snug">
                  {EVENT_INFO.themeFrench}
                </p>
                <p
                  className="text-[16px] font-bold text-[#F25C69] leading-snug"
                  dir="rtl"
                >
                  {EVENT_INFO.themeArabic}
                </p>
                <p className="text-[14px] font-bold text-[#3B9EFF] leading-snug">
                  {EVENT_INFO.themeEnglish}
                </p>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: Official Programme Poster */}
        {activeTab === 'affiche' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-extrabold text-[#1A1D3D] tracking-tight">
                Affiche officielle
              </h2>
              <button
                type="button"
                onClick={() => setShowDocumentModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F25C69] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Plein écran</span>
              </button>
            </div>

            <div className="bg-white rounded-3xl p-2.5 shadow-[0_12px_30px_rgba(26,29,61,0.08)]">
              <img
                src={PROGRAMME_PDF_PATH}
                alt="Programme officiel Soft Skills – La prise de parole en public, 3e Édition"
                className="w-full h-auto rounded-2xl cursor-pointer"
                onClick={() => setShowDocumentModal(true)}
              />
            </div>

            <a
              href={PROGRAMME_PDF_PATH}
              download="programme-rise-club-3eme-edition.png"
              className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#1A1D3D] hover:bg-[#232752] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(26,29,61,0.16)] transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Télécharger le programme officiel</span>
            </a>
          </div>
        )}
      </div>

      {/* Floating Coral Rounded-Square Action Button (matching reference bottom-right FAB) */}
      <div className="fixed bottom-[132px] left-1/2 -translate-x-1/2 w-full max-w-[460px] px-5 flex justify-end pointer-events-none z-30">
        <button
          type="button"
          onClick={onNavigateReserve}
          aria-label="Réserver ma place"
          className="w-14 h-14 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] active:scale-95 text-white flex items-center justify-center shadow-[0_12px_28px_rgba(242,92,105,0.42)] transition-all pointer-events-auto cursor-pointer"
        >
          <Ticket className="w-6 h-6" />
        </button>
      </div>

      {/* Official Programme Document Viewer Modal */}
      {showDocumentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Programme officiel"
          className="fixed inset-0 z-50 bg-[#1A1D3D]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl w-full max-w-[440px] max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#1A1D3D] text-white">
              <p className="text-sm font-bold truncate">
                Programme officiel · 3e Édition
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={PROGRAMME_PDF_PATH}
                  download="programme-rise-club-3eme-edition.png"
                  aria-label="Télécharger le programme"
                  className="min-h-[34px] px-3 rounded-xl bg-[#F25C69] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowDocumentModal(false)}
                  aria-label="Fermer le document"
                  className="w-8 h-8 rounded-xl bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-3 bg-[#F5F7FC]">
              <img
                src={PROGRAMME_PDF_PATH}
                alt="Programme officiel Soft Skills – La prise de parole en public, 3e Édition"
                className="w-full h-auto rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
