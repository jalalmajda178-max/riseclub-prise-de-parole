export type ReservationStatus = 'pending' | 'accepted' | 'declined';

export type AppTab = 'event' | 'programme' | 'reserve' | 'organizer';

export interface Reservation {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  affiliation: string;
  message: string;
  status: ReservationStatus;
  emailSent: boolean;
  emailSentAt?: unknown;
  adminNote?: string;
  checkedIn?: boolean;
  checkedInAt?: unknown;
  checkedInBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TicketRecord {
  id: string;
  fullName: string;
  affiliation: string;
  status: ReservationStatus;
  checkedIn: boolean;
  checkedInAt?: unknown;
  checkedInBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScannerInvite {
  token: string;
  email: string;
  label: string;
  active: boolean;
  scanCount: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProgramStep {
  number: string;
  title: string;
  category: 'ouverture' | 'competition' | 'scene' | 'cloture';
  summary?: string;
  bullets?: string[];
  themeTriptych?: {
    french: string;
    arabic: string;
    english: string;
  };
  sketchDetails?: {
    title: string;
    theme: string;
    synopsis?: string;
    message: string;
  };
}
