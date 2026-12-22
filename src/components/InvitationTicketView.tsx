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
import { CurvedHeader } from './CurvedHeader';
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
    <div className="min-h-dvh bg-[#E1E5F2] flex justify-center sm:py-4">
      <div className="w-full max-w-[460px] min-h-dvh sm:min-h-[calc(100dvh-2rem)] sm:rounded-[34px] sm:overflow-hidden bg-[#F5F7FC] text-[#1A1D3D] flex flex-col shadow-[0_24px_64px_rgba(26,29,61,0.16)]">
        <CurvedHeader
          title="Invitation officielle"
          subtitle="Rise Club · 3e Édition"
          leftAction={
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Accueil"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          }
        />

        <div className="px-5 pb-8 flex-1">
          {state.kind === 'loading' && (
            <div className="bg-white rounded-3xl p-8 text-center space-y-2 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <p className="text-sm font-bold text-[#1A1D3D]">
                Chargement de votre invitation...
              </p>
              <p className="text-xs text-[#6B728E]">
                Vérification du statut auprès du club.
              </p>
            </div>
          )}

          {state.kind === 'not_found' && (
            <div className="bg-white rounded-3xl p-6 text-center space-y-4 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <AlertCircle className="w-10 h-10 text-[#F25C69] mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                  Invitation introuvable
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Ce lien ne correspond à aucune demande active. Vérifiez l’email
                  reçu ou effectuez une nouvelle demande de réservation.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[46px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
              >
                Retour à l’accueil
              </button>
            </div>
          )}

          {state.kind === 'error' && (
            <div className="bg-white rounded-3xl p-6 text-center space-y-4 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <AlertCircle className="w-10 h-10 text-[#F25C69] mx-auto" />
              <p className="text-xs text-[#6B728E] leading-relaxed">
                {state.message}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[46px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
              >
                Retour à l’accueil
              </button>
            </div>
          )}

          {state.kind === 'loaded' && state.ticket.status === 'pending' && (
            <div className="bg-white rounded-3xl p-6 text-center space-y-5 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <div className="w-14 h-14 rounded-2xl bg-[#FFF3DF] flex items-center justify-center mx-auto">
                <Clock className="w-7 h-7 text-[#FFB020]" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                  Demande en cours de traitement
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Votre demande a bien été reçue et sera traitée dans les plus
                  brefs délais. Dès qu’elle sera acceptée par l’équipe Rise Club,
                  votre invitation avec QR code sera disponible ici et envoyée par
                  email.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FC] p-4 text-left space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B728E]">Nom</span>
                  <span className="font-bold text-[#1A1D3D] truncate">
                    {state.ticket.fullName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B728E]">Filière</span>
                  <span className="font-bold text-[#1A1D3D]">
                    {state.ticket.affiliation}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B728E]">Référence</span>
                  <span className="font-mono-tabular text-[#1A1D3D] truncate">
                    {ticketId}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-[#E4E8F3]">
                  <span className="text-[#6B728E]">Statut</span>
                  <span className="font-bold text-[#E09200]">En attente</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[44px] rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] cursor-pointer"
              >
                Retour à l’accueil
              </button>
            </div>
          )}

          {state.kind === 'loaded' && state.ticket.status === 'declined' && (
            <div className="bg-white rounded-3xl p-6 text-center space-y-5 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mx-auto">
                <XCircle className="w-7 h-7 text-[#F25C69]" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                  Demande non retenue
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Nous sommes désolés, cette demande n’a pas pu être acceptée pour
                  cette édition.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[46px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
              >
                Retour à l’accueil
              </button>
            </div>
          )}

          {state.kind === 'loaded' && state.ticket.status === 'accepted' && (
            <div className="space-y-4">
              <article className="rounded-3xl overflow-hidden bg-white shadow-[0_12px_34px_rgba(26,29,61,0.1)]">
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
                  <div className="text-center space-y-1">
                    <p className="text-[11px] font-bold text-emerald-600 flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Invitation confirmée</span>
                    </p>
                    <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                      {EVENT_INFO.title}
                    </h2>
                    <p className="text-xs text-[#6B728E] leading-relaxed">
                      {EVENT_INFO.clubName} · {EVENT_INFO.edition} ·{' '}
                      {EVENT_INFO.room}, {EVENT_INFO.venue}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-xs pt-3 border-t border-[#E7EAF3]">
                    <div className="space-y-0.5 min-w-0">
                      <span className="block text-[11px] text-[#6B728E]">
                        Nom
                      </span>
                      <span className="block text-sm font-bold text-[#1A1D3D] truncate">
                        {state.ticket.fullName}
                      </span>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <span className="block text-[11px] text-[#6B728E]">
                        Filière
                      </span>
                      <span className="block text-sm font-bold text-[#1A1D3D] truncate">
                        {state.ticket.affiliation}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="block text-[11px] text-[#6B728E]">
                        Date
                      </span>
                      <span className="block text-sm font-bold text-[#1A1D3D]">
                        31 Déc 2026
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="block text-[11px] text-[#6B728E]">
                        Horaire
                      </span>
                      <span className="block text-sm font-bold font-mono-tabular text-[#1A1D3D]">
                        {EVENT_INFO.time}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-dashed border-[#D6DCEB] flex flex-col items-center gap-2.5 text-center">
                    <div className="bg-[#F5F7FC] p-3.5 rounded-2xl">
                      <QRCodeSVG
                        value={ticketId}
                        size={172}
                        level="M"
                        bgColor="#F5F7FC"
                        fgColor="#1A1D3D"
                      />
                    </div>
                    <div className="space-y-1">
                      {state.ticket.checkedIn ? (
                        <p className="text-xs font-bold text-emerald-600">
                          Entrée déjà validée
                          {formatCheckInTime(state.ticket.checkedInAt)
                            ? ` à ${formatCheckInTime(state.ticket.checkedInAt)}`
                            : ''}
                        </p>
                      ) : (
                        <p className="text-xs font-bold text-[#F25C69]">
                          Présentez ce QR code à l’entrée
                        </p>
                      )}
                      <p className="text-[11px] font-mono-tabular text-[#6B728E]">
                        {ticketId}
                      </p>
                    </div>
                  </div>
                </div>
              </article>

              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[44px] rounded-2xl bg-white border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Retour à l’accueil
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
