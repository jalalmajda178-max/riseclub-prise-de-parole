import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Reservation, ReservationStatus, TicketRecord } from '../types';

export const SCANNER_TOKEN_PATTERN = /^scn_[0-9a-f]{32}$/;
export const TICKET_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function generateScannerToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `scn_${hex}`;
}

export function generateReservationId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `res_${Date.now().toString(36)}_${hex}`;
}

export function buildScannerUrl(token: string): string {
  if (typeof window === 'undefined') return `/?scan=${token}`;
  return `${window.location.origin}/?scan=${encodeURIComponent(token)}`;
}

export function buildTicketUrl(ticketId: string): string {
  if (typeof window === 'undefined') return `/?ticket=${ticketId}`;
  return `${window.location.origin}/?ticket=${encodeURIComponent(ticketId)}`;
}

export function extractTicketIdFromScan(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  // Accept direct ticket IDs (e.g., res_...)
  if (TICKET_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  // Also tolerate a URL carrying ?ticket=...
  try {
    const parsed = new URL(trimmed);
    const paramId = parsed.searchParams.get('ticket');
    if (paramId && TICKET_ID_PATTERN.test(paramId)) {
      return paramId;
    }
  } catch {
    // Not a URL
  }

  return null;
}

export function formatCheckInTime(timestamp: unknown): string {
  if (!timestamp) return '';
  try {
    if (
      typeof timestamp === 'object' &&
      timestamp !== null &&
      'toDate' in timestamp &&
      typeof (timestamp as { toDate: () => Date }).toDate === 'function'
    ) {
      const date = (timestamp as { toDate: () => Date }).toDate();
      return date.toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (timestamp instanceof Date) {
      return timestamp.toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    // Ignore formatting issues
  }
  return '';
}

export type ScanOutcomeKind =
  | 'valid'
  | 'already_checked_in'
  | 'not_accepted'
  | 'not_found'
  | 'error';

export interface ScanOutcome {
  kind: ScanOutcomeKind;
  ticketId: string;
  fullName?: string;
  affiliation?: string;
  status?: ReservationStatus;
  checkedInAt?: string;
  checkedInBy?: string;
  message: string;
  scannedAtLabel: string;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function parseTicketDoc(id: string, data: Record<string, unknown>): TicketRecord {
  return {
    id,
    fullName: String(data.fullName || ''),
    affiliation: String(data.affiliation || ''),
    status:
      data.status === 'accepted' || data.status === 'declined'
        ? data.status
        : 'pending',
    checkedIn: Boolean(data.checkedIn),
    checkedInAt: data.checkedInAt,
    checkedInBy: data.checkedInBy ? String(data.checkedInBy) : undefined,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export async function processTicketScanAsAdmin(
  ticketId: string,
  adminEmail: string
): Promise<ScanOutcome> {
  const scannedAtLabel = nowTimeLabel();
  const ticketRef = doc(db, 'tickets', ticketId);
  const resRef = doc(db, 'reservations', ticketId);

  const [ticketSnap, resSnap] = await Promise.all([
    getDoc(ticketRef),
    getDoc(resRef),
  ]);

  if (!ticketSnap.exists() && !resSnap.exists()) {
    return {
      kind: 'not_found',
      ticketId,
      message: 'Aucun billet ne correspond à ce QR code.',
      scannedAtLabel,
    };
  }

  const resData = resSnap.exists()
    ? (resSnap.data() as Record<string, unknown>)
    : null;
  const ticketData = ticketSnap.exists()
    ? parseTicketDoc(ticketSnap.id, ticketSnap.data() as Record<string, unknown>)
    : null;

  const fullName = String(resData?.fullName || ticketData?.fullName || 'Participant');
  const affiliation = String(resData?.affiliation || ticketData?.affiliation || '');
  const status: ReservationStatus =
    resData?.status === 'accepted' || resData?.status === 'declined'
      ? resData.status
      : resData?.status === 'pending'
      ? 'pending'
      : ticketData?.status || 'pending';
  const alreadyCheckedIn = Boolean(resData?.checkedIn || ticketData?.checkedIn);
  const previousTime = formatCheckInTime(
    ticketData?.checkedInAt || resData?.checkedInAt
  );
  const previousBy = String(ticketData?.checkedInBy || resData?.checkedInBy || '');

  if (status !== 'accepted') {
    return {
      kind: 'not_accepted',
      ticketId,
      fullName,
      affiliation,
      status,
      message:
        status === 'declined'
          ? 'Réservation refusée — accès non autorisé.'
          : 'Réservation encore en attente de validation.',
      scannedAtLabel,
    };
  }

  if (alreadyCheckedIn) {
    return {
      kind: 'already_checked_in',
      ticketId,
      fullName,
      affiliation,
      status,
      checkedInAt: previousTime,
      checkedInBy: previousBy,
      message: previousTime
        ? `Billet déjà scanné à ${previousTime}${previousBy ? ` par ${previousBy}` : ''}.`
        : 'Ce billet a déjà été utilisé pour entrer.',
      scannedAtLabel,
    };
  }

  const batch = writeBatch(db);
  if (ticketSnap.exists()) {
    batch.update(ticketRef, {
      status: 'accepted',
      checkedIn: true,
      checkedInAt: serverTimestamp(),
      checkedInBy: adminEmail,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(ticketRef, {
      fullName,
      affiliation,
      status: 'accepted',
      checkedIn: true,
      checkedInAt: serverTimestamp(),
      checkedInBy: adminEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (resSnap.exists()) {
    batch.update(resRef, {
      checkedIn: true,
      checkedInAt: serverTimestamp(),
      checkedInBy: adminEmail,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();

  return {
    kind: 'valid',
    ticketId,
    fullName,
    affiliation,
    status: 'accepted',
    checkedInBy: adminEmail,
    checkedInAt: nowTimeLabel(),
    message: 'Entrée validée avec succès.',
    scannedAtLabel,
  };
}

export async function processTicketScanWithInvite(
  ticketId: string,
  token: string,
  scannerLabel: string
): Promise<ScanOutcome> {
  const scannedAtLabel = nowTimeLabel();
  if (!SCANNER_TOKEN_PATTERN.test(token)) {
    return {
      kind: 'error',
      ticketId,
      message: 'Lien de scan invalide.',
      scannedAtLabel,
    };
  }

  const inviteRef = doc(db, 'scanner_invites', token);
  const ticketRef = doc(db, 'tickets', ticketId);

  const [inviteSnap, ticketSnap] = await Promise.all([
    getDoc(inviteRef),
    getDoc(ticketRef),
  ]);

  if (!inviteSnap.exists() || !inviteSnap.data()?.active) {
    return {
      kind: 'error',
      ticketId,
      message: 'Votre lien de scan a été révoqué par l’administrateur.',
      scannedAtLabel,
    };
  }

  if (!ticketSnap.exists()) {
    return {
      kind: 'not_found',
      ticketId,
      message: 'Billet introuvable ou non encore synchronisé.',
      scannedAtLabel,
    };
  }

  const ticket = parseTicketDoc(
    ticketSnap.id,
    ticketSnap.data() as Record<string, unknown>
  );

  if (ticket.status !== 'accepted') {
    return {
      kind: 'not_accepted',
      ticketId,
      fullName: ticket.fullName,
      affiliation: ticket.affiliation,
      status: ticket.status,
      message:
        ticket.status === 'declined'
          ? 'Réservation refusée — accès non autorisé.'
          : 'Réservation encore en attente de validation.',
      scannedAtLabel,
    };
  }

  if (ticket.checkedIn) {
    const previousTime = formatCheckInTime(ticket.checkedInAt);
    return {
      kind: 'already_checked_in',
      ticketId,
      fullName: ticket.fullName,
      affiliation: ticket.affiliation,
      status: ticket.status,
      checkedInAt: previousTime,
      checkedInBy: ticket.checkedInBy,
      message: previousTime
        ? `Billet déjà scanné à ${previousTime}${ticket.checkedInBy ? ` par ${ticket.checkedInBy}` : ''}.`
        : 'Ce billet a déjà été utilisé pour entrer.',
      scannedAtLabel,
    };
  }

  const cleanLabel = scannerLabel.trim().slice(0, 120) || 'Scanner invité';
  const batch = writeBatch(db);
  batch.update(ticketRef, {
    checkedIn: true,
    checkedInAt: serverTimestamp(),
    checkedInBy: cleanLabel,
    lastScannerToken: token,
    updatedAt: serverTimestamp(),
  });
  batch.update(inviteRef, {
    scanCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    kind: 'valid',
    ticketId,
    fullName: ticket.fullName,
    affiliation: ticket.affiliation,
    status: 'accepted',
    checkedInBy: cleanLabel,
    checkedInAt: nowTimeLabel(),
    message: 'Entrée validée avec succès.',
    scannedAtLabel,
  };
}

/**
 * Ensures older reservations created before /tickets existed have a non-PII mirror doc
 * so shared volunteer scanners can validate them cleanly.
 */
export async function syncReservationsToTickets(
  reservations: Reservation[]
): Promise<number> {
  let synced = 0;
  for (const res of reservations) {
    const ticketRef = doc(db, 'tickets', res.id);
    const snap = await getDoc(ticketRef);
    if (!snap.exists()) {
      await setDoc(ticketRef, {
        fullName: res.fullName,
        affiliation: res.affiliation,
        status: res.status,
        checkedIn: Boolean(res.checkedIn),
        ...(res.checkedInAt ? { checkedInAt: res.checkedInAt } : {}),
        ...(res.checkedInBy ? { checkedInBy: res.checkedInBy } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      synced += 1;
    } else {
      const data = snap.data();
      if (
        data.status !== res.status ||
        (Boolean(res.checkedIn) && !data.checkedIn)
      ) {
        await setDoc(
          ticketRef,
          {
            fullName: res.fullName,
            affiliation: res.affiliation,
            status: res.status,
            checkedIn: Boolean(data.checkedIn || res.checkedIn),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        synced += 1;
      }
    }
  }
  return synced;
}
