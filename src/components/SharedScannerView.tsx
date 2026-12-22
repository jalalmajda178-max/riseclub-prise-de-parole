import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { AlertCircle } from 'lucide-react';
import { db } from '../firebase';
import {
  processTicketScanWithInvite,
  SCANNER_TOKEN_PATTERN,
} from '../services/scannerService';
import { CurvedHeader } from './CurvedHeader';
import { TicketScanner } from './TicketScanner';

interface SharedScannerViewProps {
  token: string;
}

interface InviteState {
  email: string;
  label: string;
  active: boolean;
  scanCount: number;
}

export function SharedScannerView({ token }: SharedScannerViewProps) {
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid'>(
    SCANNER_TOKEN_PATTERN.test(token) ? 'loading' : 'invalid'
  );
  const [invite, setInvite] = useState<InviteState | null>(null);

  useEffect(() => {
    if (!SCANNER_TOKEN_PATTERN.test(token)) {
      setStatus('invalid');
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, 'scanner_invites', token),
      (snap) => {
        if (!snap.exists()) {
          setInvite(null);
          setStatus('invalid');
          return;
        }
        const data = snap.data();
        const nextInvite: InviteState = {
          email: String(data.email || ''),
          label: String(data.label || ''),
          active: Boolean(data.active),
          scanCount: Number(data.scanCount || 0),
        };
        setInvite(nextInvite);
        setStatus(nextInvite.active ? 'valid' : 'invalid');
      },
      () => {
        setInvite(null);
        setStatus('invalid');
      }
    );

    return unsubscribe;
  }, [token]);

  return (
    <div className="min-h-dvh bg-[#E1E5F2] flex justify-center sm:py-4">
      <div className="w-full max-w-[460px] min-h-dvh sm:min-h-[calc(100dvh-2rem)] sm:rounded-[34px] sm:overflow-hidden bg-[#F5F7FC] text-[#1A1D3D] flex flex-col shadow-[0_24px_64px_rgba(26,29,61,0.16)]">
        <CurvedHeader
          title="Rise Club · Entrée"
          subtitle="Mode Scanner"
          rightAction={
            <img
              src="/rise-club-logo.png"
              alt="Rise Club"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain shrink-0"
            />
          }
        />

        <div className="px-5 pb-8 flex-1">
          {status === 'loading' ? (
            <div className="bg-white rounded-3xl p-6 text-center text-xs text-[#6B728E] shadow-[0_8px_24px_rgba(26,29,61,0.06)]">
              Vérification du lien de scan...
            </div>
          ) : status === 'invalid' || !invite ? (
            <div className="bg-white rounded-3xl p-6 space-y-3 shadow-[0_8px_24px_rgba(26,29,61,0.06)]">
              <div className="flex items-start gap-3 text-[#F25C69]">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#1A1D3D]">
                    Lien de scan invalide ou révoqué
                  </h2>
                  <p className="text-xs text-[#6B728E] leading-relaxed">
                    Ce lien n’est plus autorisé à valider les invitations.
                    Demandez un nouveau lien à l’administrateur du Rise Club.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <TicketScanner
              headerMetric={
                <div className="bg-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B728E]">
                      Opérateur
                    </p>
                    <p className="text-xs font-bold text-[#1A1D3D] truncate">
                      {invite.label || invite.email}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B728E]">
                      Mes scans
                    </p>
                    <p className="text-lg font-extrabold font-mono-tabular text-[#F25C69] leading-none">
                      {invite.scanCount}
                    </p>
                  </div>
                </div>
              }
              onValidateTicket={(ticketId) =>
                processTicketScanWithInvite(
                  ticketId,
                  token,
                  invite.label || invite.email
                )
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
