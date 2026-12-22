import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CalendarDays, LayoutGrid, ShieldCheck, Ticket } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventOverview } from './components/EventOverview';
import { InvitationTicketView } from './components/InvitationTicketView';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { ProgrammeView } from './components/ProgrammeView';
import { ReservationForm } from './components/ReservationForm';
import { SharedScannerView } from './components/SharedScannerView';
import { ADMIN_EMAILS } from './data/eventData';
import { initAuth } from './firebase';
import { AppTab } from './types';

function isAdminRouteRequested(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return window.location.hash === '#admin' || params.has('admin');
}

function getScanTokenFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('scan');
  return raw ? raw.trim() : null;
}

function getTicketIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('ticket');
  return raw ? raw.trim() : null;
}

function AppContent() {
  const [scanToken] = useState<string | null>(() => getScanTokenFromUrl());
  const [ticketId, setTicketId] = useState<string | null>(() =>
    getTicketIdFromUrl()
  );
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    isAdminRouteRequested() ? 'organizer' : 'event'
  );
  const [openFormOnReserve, setOpenFormOnReserve] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (scanToken || ticketId) return;
    const unsubscribe = initAuth((nextUser, nextToken) => {
      setUser(nextUser);
      setAccessToken(nextToken);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [scanToken, ticketId]);

  useEffect(() => {
    if (scanToken || ticketId) return;
    const onHashChange = () => {
      if (isAdminRouteRequested()) {
        setActiveTab('organizer');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [scanToken, ticketId]);

  // Dedicated scan-only mode for shared volunteer links (/?scan=<token>)
  if (scanToken) {
    return <SharedScannerView token={scanToken} />;
  }

  // Dedicated invitation view for accepted participants (/?ticket=<id>)
  if (ticketId) {
    return (
      <InvitationTicketView
        ticketId={ticketId}
        onBackHome={() => {
          window.history.replaceState(null, '', window.location.pathname);
          setTicketId(null);
          setActiveTab('event');
        }}
      />
    );
  }

  const isSignedInAdmin =
    Boolean(user?.email) &&
    ADMIN_EMAILS.some(
      (allowed) => allowed.toLowerCase() === user?.email?.toLowerCase()
    );

  const navigateTo = (tab: AppTab, expandForm = false) => {
    setOpenFormOnReserve(expandForm);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: {
    id: AppTab;
    label: string;
    icon: typeof LayoutGrid;
    tileBg: string;
  }[] = [
    { id: 'event', label: 'Accueil', icon: LayoutGrid, tileBg: 'bg-[#F25C69]' },
    { id: 'programme', label: 'Programme', icon: CalendarDays, tileBg: 'bg-[#3B9EFF]' },
    { id: 'reserve', label: 'Billet', icon: Ticket, tileBg: 'bg-[#FFB020]' },
    ...(isSignedInAdmin
      ? [
          {
            id: 'organizer' as AppTab,
            label: 'Admin',
            icon: ShieldCheck,
            tileBg: 'bg-[#7C5CFA]',
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-dvh bg-[#E1E5F2] flex justify-center sm:py-4">
      {/* Native Mobile-App Frame */}
      <div className="w-full max-w-[460px] min-h-dvh sm:min-h-[calc(100dvh-2rem)] sm:rounded-[34px] sm:overflow-hidden bg-[#F5F7FC] text-[#1A1D3D] flex flex-col relative shadow-[0_24px_64px_rgba(26,29,61,0.16)]">
        <main className="flex-1 flex flex-col pb-32">
          {activeTab === 'event' && (
            <EventOverview
              onOpenProgramme={() => navigateTo('programme')}
              onNavigateReserve={() => navigateTo('reserve', true)}
              onSecretAdminTrigger={() => navigateTo('organizer')}
            />
          )}

          {activeTab === 'programme' && (
            <ProgrammeView
              onBack={() => navigateTo('event')}
              onNavigateReserve={() => navigateTo('reserve', true)}
            />
          )}

          {activeTab === 'reserve' && (
            <ReservationForm
              key={openFormOnReserve ? 'reserve-open' : 'reserve-card'}
              initialShowForm={openFormOnReserve}
              onBackToEvent={() => navigateTo('event')}
            />
          )}

          {activeTab === 'organizer' && (
            <OrganizerDashboard
              authReady={authReady}
              user={user}
              accessToken={accessToken}
              onTokenRefresh={(nextToken) => setAccessToken(nextToken)}
              onUserRefresh={(nextUser) => setUser(nextUser)}
              onBack={() => {
                if (window.location.hash === '#admin') {
                  window.history.replaceState(null, '', window.location.pathname);
                }
                navigateTo('event');
              }}
            />
          )}
        </main>

        {/* Curved Midnight Bottom Dock with Colorful Rounded-Square Icon Tiles */}
        <nav
          aria-label="Navigation principale"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-40 pointer-events-none"
        >
          {/* Smooth S-curve top edge transitioning #F5F7FC -> #1A1D3D */}
          <svg
            aria-hidden="true"
            viewBox="0 0 460 28"
            preserveAspectRatio="none"
            className="block w-full h-7 pointer-events-none -mb-px"
          >
            <path
              d="M0 28 L0 16 Q16 0 44 0 L416 0 Q444 0 460 16 L460 28 Z"
              fill="#1A1D3D"
            />
          </svg>

          <div className="bg-[#1A1D3D] px-6 pt-1 pb-safe pointer-events-auto">
            <div className="flex items-center justify-around gap-3">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className="flex flex-col items-center justify-center gap-1.5 min-w-[60px] py-1 cursor-pointer group focus-visible:outline-none"
                  >
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white transition-all duration-150 ${
                        item.tileBg
                      } ${
                        active
                          ? 'ring-2 ring-white/90 shadow-lg shadow-black/35'
                          : 'opacity-80 group-hover:opacity-100'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span
                      className={`text-[11px] font-semibold leading-tight transition-colors ${
                        active ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
