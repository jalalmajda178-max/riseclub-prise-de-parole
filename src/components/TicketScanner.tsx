import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ImagePlus,
  QrCode,
  RefreshCw,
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

interface CameraDevice {
  id: string;
  label: string;
}

export function TicketScanner({
  onValidateTicket,
  headerMetric,
}: TicketScannerProps) {
  const reactId = useId();
  const readerElementId = `qr-reader-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);
  const lastScannedRef = useRef<{ value: string; at: number }>({
    value: '',
    at: 0,
  });

  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [activeCameraIndex, setActiveCameraIndex] = useState(0);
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

  const ensureVideoAttributes = useCallback(() => {
    const container = document.getElementById(readerElementId);
    const video = container?.querySelector('video');
    if (video) {
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.muted = true;
      void video.play().catch(() => {
        // Autoplay already handled by html5-qrcode in most browsers
      });
    }
  }, [readerElementId]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setIsScanning(false);
    setIsStarting(false);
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

  const startWithSource = useCallback(
    async (
      source: string | MediaTrackConstraints
    ): Promise<boolean> => {
      const instance = new Html5Qrcode(readerElementId, { verbose: false });
      scannerRef.current = instance;
      await instance.start(
        source,
        {
          fps: 10,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(160, Math.min(240, Math.floor(minEdge * 0.72)));
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          void handleDecodedValue(decodedText);
        },
        () => {
          // Ignore normal per-frame decode misses
        }
      );
      ensureVideoAttributes();
      return true;
    },
    [ensureVideoAttributes, handleDecodedValue, readerElementId]
  );

  const startCamera = useCallback(
    async (forcedCameraId?: string) => {
      setCameraError(null);
      await stopCamera();
      setIsStarting(true);

      // Give React one frame so the viewfinder container has non-zero dimensions
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

      try {
        if (forcedCameraId) {
          await startWithSource(forcedCameraId);
          setIsScanning(true);
          setIsStarting(false);
          return;
        }

        // First enumerate devices to pick back camera on mobile or default webcam on desktop
        let available: CameraDevice[] = [];
        try {
          available = await Html5Qrcode.getCameras();
          if (available.length > 0) {
            setCameras(available);
          }
        } catch {
          available = [];
        }

        const backIndex = available.findIndex((cam) =>
          /back|rear|environment|arrière|arriere/i.test(cam.label)
        );
        const preferredIndex = backIndex >= 0 ? backIndex : 0;

        if (available.length > 0) {
          setActiveCameraIndex(preferredIndex);
          try {
            await startWithSource(available[preferredIndex].id);
            setIsScanning(true);
            setIsStarting(false);
            return;
          } catch {
            // Fall through to generic facingMode constraint
          }
        }

        try {
          await startWithSource({ facingMode: 'environment' });
          setIsScanning(true);
        } catch {
          await stopCamera();
          setIsStarting(true);
          await startWithSource({ facingMode: 'user' });
          setIsScanning(true);
        }
      } catch (error) {
        await stopCamera();
        const msg = error instanceof Error ? error.message : String(error);
        if (
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('notallowed')
        ) {
          setCameraError(
            'Accès caméra bloqué. Autorisez la caméra dans les paramètres du navigateur (icône cadenas dans la barre d’adresse) puis réessayez.'
          );
        } else if (
          msg.toLowerCase().includes('notfound') ||
          msg.toLowerCase().includes('device')
        ) {
          setCameraError(
            'Aucune caméra détectée sur cet appareil. Utilisez « Photo QR » ou la saisie manuelle.'
          );
        } else {
          setCameraError(
            'Impossible d’afficher le flux caméra. Fermez les autres apps utilisant la caméra, ou utilisez « Photo QR » / la saisie manuelle.'
          );
        }
      } finally {
        setIsStarting(false);
      }
    },
    [startWithSource, stopCamera]
  );

  const handleSwitchCamera = async () => {
    if (cameras.length < 2) return;
    const nextIndex = (activeCameraIndex + 1) % cameras.length;
    setActiveCameraIndex(nextIndex);
    await startCamera(cameras[nextIndex].id);
  };

  const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setProcessing(true);
    try {
      await stopCamera();
      const tempScanner = new Html5Qrcode(readerElementId, { verbose: false });
      const decodedText = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await handleDecodedValue(decodedText);
    } catch {
      setCameraError(
        'Aucun QR code lisible trouvé dans cette image. Essayez une photo plus nette ou plus proche.'
      );
    } finally {
      setProcessing(false);
    }
  };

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
      <div className="bg-white rounded-3xl p-4 space-y-3.5 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-4 h-4 text-[#F25C69] shrink-0" />
            <h2 className="text-sm font-bold text-[#1A1D3D] truncate">
              Scanner une invitation
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isScanning && cameras.length > 1 && (
              <button
                type="button"
                onClick={() => void handleSwitchCamera()}
                aria-label="Changer de caméra"
                className="w-9 h-9 rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] text-[#1A1D3D] hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              disabled={isStarting}
              onClick={
                isScanning ? () => void stopCamera() : () => void startCamera()
              }
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${
                isScanning
                  ? 'bg-[#1A1D3D] hover:bg-[#2A2F5E] text-white'
                  : 'bg-[#F25C69] hover:bg-[#E34B59] text-white shadow-[0_6px_14px_rgba(242,92,105,0.28)]'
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
                  <span>{isStarting ? 'Ouverture...' : 'Activer caméra'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Always mounted with real non-zero dimensions so html5-qrcode never renders a 0px video */}
        <div className="relative rounded-2xl overflow-hidden bg-[#1A1D3D] min-h-[260px]">
          <div
            id={readerElementId}
            className="w-full min-h-[260px] [&_video]:w-full [&_video]:min-h-[260px] [&_video]:h-auto [&_video]:object-cover [&_video]:block"
          />

          {!isScanning && (
            <div className="absolute inset-0 bg-[#1A1D3D] p-6 flex flex-col items-center justify-center text-center gap-2">
              <QrCode className="w-12 h-12 text-[#F25C69]" />
              <p className="text-xs font-bold text-white">
                {isStarting ? 'Activation de la caméra...' : 'Caméra en veille'}
              </p>
              <p className="text-[11px] text-slate-300 max-w-[240px]">
                Appuyez sur « Activer caméra » puis visez le QR code du billet du
                participant.
              </p>
            </div>
          )}

          {processing && (
            <div className="absolute inset-0 bg-[#1A1D3D]/75 backdrop-blur-[2px] flex items-center justify-center text-xs font-bold text-white">
              Vérification du billet...
            </div>
          )}
        </div>

        {cameraError && (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 leading-relaxed"
          >
            {cameraError}
          </div>
        )}

        {/* Photo / Gallery QR Scan Fallback */}
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileScan(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] hover:bg-slate-100 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 text-[#F25C69]" />
            <span>Scanner depuis une photo QR</span>
          </button>
        </div>

        {/* Manual Reference Fallback */}
        <form onSubmit={(e) => void handleManualSubmit(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B728E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="Référence billet (ex. res_...)"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-xs text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={processing || !manualId.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-[#1A1D3D] text-white text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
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
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : lastOutcome.kind === 'already_checked_in'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastOutcome.kind === 'valid' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : lastOutcome.kind === 'already_checked_in' ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-[#F25C69] shrink-0 mt-0.5" />
            )}

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-extrabold leading-snug">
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
                <p className="text-sm font-bold text-[#1A1D3D]">
                  {lastOutcome.fullName}
                  {lastOutcome.affiliation ? (
                    <span className="text-xs font-medium text-[#6B728E]">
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
        <div className="bg-white rounded-2xl p-4 space-y-2 shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B728E]">
            Scans récents ({history.length})
          </p>
          <ul className="divide-y divide-[#E7EAF3] max-h-56 overflow-y-auto">
            {history.map((entry, idx) => (
              <li
                key={`${entry.ticketId}-${entry.scannedAtLabel}-${idx}`}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#1A1D3D] truncate">
                    {entry.fullName || entry.ticketId}
                  </p>
                  <p className="text-[11px] text-[#6B728E] truncate">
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
                      ? 'text-emerald-600'
                      : entry.kind === 'already_checked_in'
                      ? 'text-amber-600'
                      : 'text-[#F25C69]'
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
