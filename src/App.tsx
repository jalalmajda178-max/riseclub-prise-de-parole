import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Compass, ListOrdered, ShieldCheck, Ticket } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventOverview } from './components/EventOverview';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { ProgrammeView } from './components/ProgrammeView';
import { ReservationForm } from './components/ReservationForm';
import { WelcomeScreen } from './components/WelcomeScreen';
import { EVENT_INFO } from './data/eventData';
import { initAuth } from './firebase';
import { AppTab } from './types';

const WELCOME_STORAGE_KEY = 'rise_club_welcomed_v3';

function AppContent() {
  const [hasWelcomed, setHasWelcomed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WELCOME_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<AppTab>('event');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth((nextUser, nextToken) => {
      setUser(nextUser);
      setAccessToken(nextToken);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const completeWelcome = (targetTab: AppTab) => {
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage failures in private browsing
    }
    setHasWelcomed(true);
    setActiveTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!hasWelcomed) {
    return (
      <WelcomeScreen
        onEnter={() => completeWelcome('event')}
        onDirectReserve={() => completeWelcome('reserve')}
      />
    );
  }

  const navItems: { id: AppTab; label: string; mobileLabel: string }[] = [
    { id: 'event', label: 'Événement', mobileLabel: 'Événement' },
    { id: 'programme', label: 'Programme', mobileLabel: 'Programme' },
    { id: 'reserve', label: 'Réserver', mobileLabel: 'Réserver' },
    { id: 'organizer', label: 'Organisateur', mobileLabel: 'Admin' },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-[#F7F6F2] text-[#0F1B33]">
      {/* Sticky Header: 3-Zone Top Bar Contract on Desktop, Compact 44px Bar on Mobile */}
      <header className="sticky top-0 z-30 bg-[#F7F6F2]/90 backdrop-blur-md border-b border-[#E5E2D9]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-11 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('event')}
            className="font-display text-xl md:text-2xl font-bold tracking-tight text-[#0F1B33] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {EVENT_INFO.clubName}
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#0F1B33] font-semibold border-[#C59B38]'
                      : 'border-transparent hover:text-[#0F1B33]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('reserve')}
              className="min-h-[36px] md:min-h-[40px] px-3.5 md:px-4 py-1.5 rounded-lg bg-[#0F1B33] text-white text-xs font-semibold hover:bg-[#192A4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Réserver une place
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'event' && (
          <EventOverview
            onNavigateProgramme={() => navigateTo('programme')}
            onNavigateReserve={() => navigateTo('reserve')}
          />
        )}

        {activeTab === 'programme' && (
          <ProgrammeView onNavigateReserve={() => navigateTo('reserve')} />
        )}

        {activeTab === 'reserve' && (
          <ReservationForm onBackToEvent={() => navigateTo('event')} />
        )}

        {activeTab === 'organizer' && (
          <OrganizerDashboard
            authReady={authReady}
            user={user}
            accessToken={accessToken}
            onTokenRefresh={(nextToken) => setAccessToken(nextToken)}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E2D9] bg-[#F7F6F2] mb-[60px] md:mb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 md:py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            {EVENT_INFO.clubName} · {EVENT_INFO.venue} · {EVENT_INFO.date}
          </span>
          <button
            type="button"
            onClick={() => setHasWelcomed(false)}
            className="min-h-[36px] px-2 hover:text-[#0F1B33] transition-colors cursor-pointer"
          >
            Revoir l’écran de bienvenue
          </button>
        </div>
      </footer>

      {/* Fixed Bottom Thumb Navigation on Mobile (< md) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E2D9] pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-[60px]">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const Icon =
              item.id === 'event'
                ? Compass
                : item.id === 'programme'
                ? ListOrdered
                : item.id === 'reserve'
                ? Ticket
                : ShieldCheck;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#0F1B33] font-semibold' : 'text-[#64748B]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-[#B68A2D]' : 'text-[#64748B]'
                  }`}
                />
                <span className="text-[11px] leading-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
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
