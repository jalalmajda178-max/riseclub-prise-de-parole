import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { LayoutGrid, ShieldCheck, Ticket } from 'lucide-react';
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
  }[] = [
    { id: 'event', label: 'Accueil', icon: LayoutGrid },
    { id: 'reserve', label: 'Billet', icon: Ticket },
    ...(isSignedInAdmin
      ? [{ id: 'organizer' as AppTab, label: 'Admin', icon: ShieldCheck }]
      : []),
  ];

  return (
    <div className="min-h-dvh bg-[#03052E] flex justify-center">
      {/* Native Mobile-App Frame */}
      <div className="w-full max-w-[460px] min-h-dvh bg-gradient-to-b from-[#070B59] via-[#06094A] to-[#040633] text-white flex flex-col relative shadow-2xl border-x border-white/10">
        <main className="flex-1 pb-24">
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

        {/* Pure Black Rounded Bottom Dock (Admin stays hidden from regular visitors) */}
        <nav
          aria-label="Navigation principale"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-40 bg-[#060609] border-t border-white/10 rounded-t-3xl pb-safe"
        >
          <div
            className={`grid items-center h-16 px-2 ${
              navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active ? 'text-[#FFB800]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold leading-none">
                    {item.label}
                  </span>
                </button>
              );
            })}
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
