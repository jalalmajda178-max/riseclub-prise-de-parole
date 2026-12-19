import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { AlertCircle, QrCode } from 'lucide-react';
import { db } from '../firebase';
import {
  processTicketScanWithInvite,
  SCANNER_TOKEN_PATTERN,
} from '../services/scannerService';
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
    <div className="min-h-dvh bg-[#03052E] flex justify-center">
      <div className="w-full max-w-[460px] min-h-dvh bg-gradient-to-b from-[#070B59] via-[#06094A] to-[#040633] text-white flex flex-col shadow-2xl border-x border-white/10 px-5 py-6 space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[#FFB800]">
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Mode Scanner
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white leading-tight truncate">
              Rise Club · Entrée
            </h1>
          </div>

          <img
            src="/rise-club-logo.png"
            alt="Rise Club"
            referrerPolicy="no-referrer"
            className="h-10 w-auto object-contain shrink-0"
          />
        </header>

        {status === 'loading' ? (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center text-xs text-slate-300">
            Vérification du lien de scan...
          </div>
        ) : status === 'invalid' || !invite ? (
          <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 space-y-3">
            <div className="flex items-start gap-3 text-rose-300">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white">
                  Lien de scan invalide ou révoqué
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Ce lien n’est plus autorisé à valider les invitations.
                  Demandez un nouveau lien à l’administrateur du Rise Club.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <TicketScanner
            headerMetric={
              <div className="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Opérateur
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {invite.label || invite.email}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Mes scans
                  </p>
                  <p className="text-lg font-bold font-mono-tabular text-[#FFB800] leading-none">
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
  );
}
