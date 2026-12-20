import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { EVENT_INFO } from '../data/eventData';
import { db } from '../firebase';
import {
  formatCheckInTime,
  TICKET_ID_PATTERN,
} from '../services/scannerService';
import { ReservationStatus } from '../types';
import { StageVisual } from './StageVisual';

interface InvitationTicketViewProps {
  ticketId: string;
  onBackHome: () => void;
}

interface TicketViewData {
  fullName: string;
  affiliation: string;
  status: ReservationStatus;
  checkedIn: boolean;
  checkedInAt?: unknown;
}

export function InvitationTicketView({
  ticketId,
  onBackHome,
}: InvitationTicketViewProps) {
  const [bannerError, setBannerError] = useState(false);
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'not_found' }
    | { kind: 'error'; message: string }
    | { kind: 'loaded'; ticket: TicketViewData }
  >({ kind: 'loading' });

  useEffect(() => {
    if (!TICKET_ID_PATTERN.test(ticketId)) {
      setState({ kind: 'not_found' });
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, 'tickets', ticketId),
      (snap) => {
        if (!snap.exists()) {
          setState({ kind: 'not_found' });
          return;
        }
        const data = snap.data();
        const status: ReservationStatus =
          data.status === 'accepted' || data.status === 'declined'
            ? data.status
            : 'pending';
        setState({
          kind: 'loaded',
          ticket: {
            fullName: String(data.fullName || 'Participant'),
            affiliation: String(data.affiliation || ''),
            status,
            checkedIn: Boolean(data.checkedIn),
            checkedInAt: data.checkedInAt,
          },
        });
      },
      () => {
        setState({
          kind: 'error',
          message:
            'Impossible de charger cette invitation pour le moment. Vérifiez votre connexion puis réessayez.',
        });
      }
    );

    return unsubscribe;
  }, [ticketId]);

  return (
    <div className="min-h-dvh bg-[#03052E] flex justify-center">
      <div className="w-full max-w-[460px] min-h-dvh bg-gradient-to-b from-[#070B59] via-[#06094A] to-[#040633] text-white flex flex-col px-5 pt-4 pb-8 shadow-2xl border-x border-white/10">
        <header className="relative flex items-center justify-center min-h-[44px] mb-5">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Accueil"
            className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-white">Invitation officielle</h1>
        </header>

        {state.kind === 'loading' && (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-white">
              Chargement de votre invitation...
            </p>
            <p className="text-xs text-slate-400">
              Vérification du statut auprès du club.
            </p>
          </div>
        )}

        {state.kind === 'not_found' && (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-[#FFB800] mx-auto" />
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-white">
                Invitation introuvable
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ce lien ne correspond à aucune demande active. Vérifiez l’email
                reçu ou effectuez une nouvelle demande de réservation.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full min-h-[44px] rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}

        {state.kind === 'error' && (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-rose-300 mx-auto" />
            <p className="text-xs text-slate-200 leading-relaxed">
              {state.message}
            </p>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full min-h-[44px] rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}

        {state.kind === 'loaded' && state.ticket.status === 'pending' && (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-[#FFB800]/15 border border-[#FFB800]/40 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7 text-[#FFB800]" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-white">
                Demande en cours de traitement
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Votre demande a bien été reçue et sera traitée dans les plus
                brefs délais. Dès qu’elle sera acceptée par l’équipe Rise Club,
                votre invitation avec QR code sera disponible ici et envoyée par
                email.
              </p>
            </div>
            <div className="rounded-2xl bg-[#0A0E3F]/60 border border-white/10 p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Nom</span>
                <span className="font-semibold text-white truncate">
                  {state.ticket.fullName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Filière</span>
                <span className="font-semibold text-white">
                  {state.ticket.affiliation}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Référence</span>
                <span className="font-mono-tabular text-slate-200 truncate">
                  {ticketId}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-1 border-t border-white/10">
                <span className="text-slate-400">Statut</span>
                <span className="font-bold text-[#FFB800]">En attente</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full min-h-[44px] rounded-full border border-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}

        {state.kind === 'loaded' && state.ticket.status === 'declined' && (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-400/40 flex items-center justify-center mx-auto">
              <XCircle className="w-7 h-7 text-rose-300" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-white">
                Demande non retenue
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Nous sommes désolés, cette demande n’a pas pu être acceptée pour
                cette édition.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full min-h-[44px] rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}

        {state.kind === 'loaded' && state.ticket.status === 'accepted' && (
          <div className="space-y-5">
            <article className="rounded-3xl overflow-hidden bg-[#060609] shadow-2xl border border-white/10">
              <div className="relative w-full aspect-[816/500] bg-[#0033FF] flex items-center justify-center overflow-hidden">
                {bannerError ? (
                  <StageVisual variant="main" className="w-full h-full" />
                ) : (
                  <img
                    src="/assets/aistudio/image_11c9e023.png"
                    alt="Prise de Parole — 3ème Éditions"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                )}
                <img
                  src="/rise-club-logo.png"
                  alt="Rise Club"
                  referrerPolicy="no-referrer"
                  className="absolute top-3.5 left-3.5 h-9 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
                />
              </div>

              <div className="px-6 pb-6 pt-5 space-y-5">
                <div className="text-center space-y-1.5">
                  <p className="text-[11px] font-bold text-emerald-300 flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Invitation confirmée</span>
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {EVENT_INFO.title}
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {EVENT_INFO.clubName} · {EVENT_INFO.edition} ·{' '}
                    {EVENT_INFO.room}, {EVENT_INFO.venue}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-xs pt-1">
                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-[11px] text-slate-400">Nom</span>
                    <span className="block text-sm font-semibold text-white truncate">
                      {state.ticket.fullName}
                    </span>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-[11px] text-slate-400">
                      Filière
                    </span>
                    <span className="block text-sm font-semibold text-white truncate">
                      {state.ticket.affiliation}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-[11px] text-slate-400">
                      Date
                    </span>
                    <span className="block text-sm font-semibold text-white">
                      31 Déc 2026
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-[11px] text-slate-400">
                      Horaire
                    </span>
                    <span className="block text-sm font-semibold font-mono-tabular text-white">
                      {EVENT_INFO.time}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 flex flex-col items-center gap-2.5 text-center">
                  <div className="bg-white p-3 rounded-2xl shadow-lg">
                    <QRCodeSVG
                      value={ticketId}
                      size={172}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#050842"
                    />
                  </div>
                  <div className="space-y-1">
                    {state.ticket.checkedIn ? (
                      <p className="text-xs font-bold text-emerald-300">
                        Entrée déjà validée
                        {formatCheckInTime(state.ticket.checkedInAt)
                          ? ` à ${formatCheckInTime(state.ticket.checkedInAt)}`
                          : ''}
                      </p>
                    ) : (
                      <p className="text-xs font-bold text-[#FFB800]">
                        Présentez ce QR code à l’entrée
                      </p>
                    )}
                    <p className="text-[11px] font-mono-tabular text-slate-400">
                      {ticketId}
                    </p>
                  </div>
                </div>
              </div>
            </article>

            <button
              type="button"
              onClick={onBackHome}
              className="w-full min-h-[44px] rounded-full border border-white/20 text-xs font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
