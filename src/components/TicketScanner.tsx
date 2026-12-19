import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Search,
  XCircle,
} from 'lucide-react';
import {
  extractTicketIdFromScan,
  ScanOutcome,
} from '../services/scannerService';

interface TicketScannerProps {
  onValidateTicket: (ticketId: string) => Promise<ScanOutcome>;
  headerMetric?: React.ReactNode;
}

export function TicketScanner({
  onValidateTicket,
  headerMetric,
}: TicketScannerProps) {
  const reactId = useId();
  const readerElementId = `qr-reader-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const busyRef = useRef(false);
  const lastScannedRef = useRef<{ value: string; at: number }>({
    value: '',
    at: 0,
  });

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [manualId, setManualId] = useState('');
  const [lastOutcome, setLastOutcome] = useState<ScanOutcome | null>(null);
  const [history, setHistory] = useState<ScanOutcome[]>([]);

  const handleDecodedValue = useCallback(
    async (rawText: string) => {
      const ticketId = extractTicketIdFromScan(rawText);
      const now = Date.now();

      if (
        !ticketId ||
        busyRef.current ||
        (lastScannedRef.current.value === ticketId &&
          now - lastScannedRef.current.at < 3500)
      ) {
        if (!ticketId && !busyRef.current) {
          setLastOutcome({
            kind: 'not_found',
            ticketId: rawText.slice(0, 40),
            message: 'Format de QR code non reconnu.',
            scannedAtLabel: new Date().toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          });
        }
        return;
      }

      busyRef.current = true;
      lastScannedRef.current = { value: ticketId, at: now };
      setProcessing(true);

      try {
        const outcome = await onValidateTicket(ticketId);
        setLastOutcome(outcome);
        setHistory((prev) => [outcome, ...prev].slice(0, 20));
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(outcome.kind === 'valid' ? 100 : [80, 60, 80]);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        const failOutcome: ScanOutcome = {
          kind: 'error',
          ticketId,
          message: msg.includes('Missing or insufficient permissions')
            ? 'Accès refusé ou lien de scan révoqué.'
            : `Erreur de vérification : ${msg}`,
          scannedAtLabel: new Date().toLocaleTimeString('fr-FR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        setLastOutcome(failOutcome);
        setHistory((prev) => [failOutcome, ...prev].slice(0, 20));
      } finally {
        setProcessing(false);
        window.setTimeout(() => {
          busyRef.current = false;
        }, 1200);
      }
    },
    [onValidateTicket]
  );

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setIsScanning(false);
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors when camera already stopped
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    await stopCamera();

    try {
      const instance = new Html5Qrcode(readerElementId);
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 230, height: 230 },
          aspectRatio: 1,
        },
        (decodedText) => {
          void handleDecodedValue(decodedText);
        },
        () => {
          // Ignore normal per-frame decode misses
        }
      );
      setIsScanning(true);
    } catch (error) {
      scannerRef.current = null;
      setIsScanning(false);
      const msg = error instanceof Error ? error.message : String(error);
      if (
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('notallowed')
      ) {
        setCameraError(
          'Autorisez l’accès à la caméra dans votre navigateur pour scanner les QR codes.'
        );
      } else {
        setCameraError(
          'Caméra indisponible sur cet appareil. Utilisez la recherche manuelle ci-dessous.'
        );
      }
    }
  }, [handleDecodedValue, readerElementId, stopCamera]);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualId.trim();
    if (!cleaned) return;
    await handleDecodedValue(cleaned);
    setManualId('');
  };

  return (
    <div className="space-y-4">
      {headerMetric}

      {/* Camera Viewfinder Card */}
      <div className="bg-[#06070C] border border-white/12 rounded-3xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-4 h-4 text-[#FFB800] shrink-0" />
            <h2 className="text-sm font-bold text-white truncate">
              Scanner une invitation
            </h2>
          </div>

          <button
            type="button"
            onClick={isScanning ? () => void stopCamera() : () => void startCamera()}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isScanning
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-[#FFB800] hover:bg-[#FFD000] text-[#050842]'
            }`}
          >
            {isScanning ? (
              <>
                <CameraOff className="w-3.5 h-3.5" />
                <span>Arrêter</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                <span>Activer caméra</span>
              </>
            )}
          </button>
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-[#03052E] border border-white/10 min-h-[260px] flex items-center justify-center">
          <div
            id={readerElementId}
            className={`w-full ${isScanning ? 'block' : 'hidden'}`}
          />
          {!isScanning && (
            <div className="p-6 text-center space-y-2">
              <QrCode className="w-12 h-12 text-[#FFB800]/70 mx-auto" />
              <p className="text-xs font-semibold text-white">
                Caméra en veille
              </p>
              <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto">
                Appuyez sur « Activer caméra » puis visez le QR code du billet du
                participant.
              </p>
            </div>
          )}

          {processing && (
            <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center text-xs font-bold text-[#FFB800]">
              Vérification du billet...
            </div>
          )}
        </div>

        {cameraError && (
          <div
            role="alert"
            className="rounded-xl bg-amber-950/70 border border-amber-400/40 p-3 text-xs text-amber-100"
          >
            {cameraError}
          </div>
        )}

        {/* Manual Reference Fallback */}
        <form onSubmit={(e) => void handleManualSubmit(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="Référence billet (ex. res_...)"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
            />
          </div>
          <button
            type="submit"
            disabled={processing || !manualId.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-white text-[#050842] text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
          >
            Vérifier
          </button>
        </form>
      </div>

      {/* Latest Scan Outcome Banner */}
      {lastOutcome && (
        <div
          role="status"
          className={`rounded-2xl p-4 border space-y-1.5 ${
            lastOutcome.kind === 'valid'
              ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-50'
              : lastOutcome.kind === 'already_checked_in'
              ? 'bg-amber-950/85 border-amber-400/60 text-amber-50'
              : 'bg-rose-950/85 border-rose-400/60 text-rose-50'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastOutcome.kind === 'valid' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            ) : lastOutcome.kind === 'already_checked_in' ? (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            )}

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-bold leading-snug">
                {lastOutcome.kind === 'valid'
                  ? 'ENTRÉE VALIDÉE'
                  : lastOutcome.kind === 'already_checked_in'
                  ? 'BILLET DÉJÀ SCANNÉ'
                  : lastOutcome.kind === 'not_accepted'
                  ? 'BILLET NON ACCEPTÉ'
                  : lastOutcome.kind === 'not_found'
                  ? 'BILLET INTROUVABLE'
                  : 'ERREUR'}
              </p>

              {lastOutcome.fullName && (
                <p className="text-sm font-semibold text-white">
                  {lastOutcome.fullName}
                  {lastOutcome.affiliation ? (
                    <span className="text-xs font-normal text-white/80">
                      {' '}
                      · {lastOutcome.affiliation}
                    </span>
                  ) : null}
                </p>
              )}

              <p className="text-xs opacity-90">{lastOutcome.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Recent Scans Feed */}
      {history.length > 0 && (
        <div className="bg-black/30 border border-white/10 rounded-2xl p-3.5 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Scans récents ({history.length})
          </p>
          <ul className="divide-y divide-white/10 max-h-56 overflow-y-auto">
            {history.map((entry, idx) => (
              <li
                key={`${entry.ticketId}-${entry.scannedAtLabel}-${idx}`}
                className="py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {entry.fullName || entry.ticketId}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {entry.kind === 'valid'
                      ? `Validé${entry.affiliation ? ` · ${entry.affiliation}` : ''}`
                      : entry.kind === 'already_checked_in'
                      ? 'Déjà scanné'
                      : entry.kind === 'not_accepted'
                      ? 'Non accepté'
                      : 'Introuvable'}
                  </p>
                </div>
                <span
                  className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                    entry.kind === 'valid'
                      ? 'text-emerald-300'
                      : entry.kind === 'already_checked_in'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                  }`}
                >
                  {entry.scannedAtLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
