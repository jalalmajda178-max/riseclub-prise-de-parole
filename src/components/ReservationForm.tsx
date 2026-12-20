import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Mail,
  Send,
  XCircle,
} from 'lucide-react';
import {
  EVENT_INFO,
  FILIERE_OPTIONS,
  ORGANIZER_EMAIL,
  VALIDATION_LIMITS,
} from '../data/eventData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { generateReservationId } from '../services/scannerService';
import { ReservationStatus } from '../types';
import { StageVisual } from './StageVisual';

const TICKET_STORAGE_KEY = 'rise_club_last_ticket_v1';

interface ReservationFormProps {
  onBackToEvent: () => void;
  initialShowForm?: boolean;
}

interface SubmittedReceipt {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  affiliation: string;
  message: string;
}

export function ReservationForm({
  onBackToEvent,
  initialShowForm = false,
}: ReservationFormProps) {
  const [showForm, setShowForm] = useState(initialShowForm);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(() => {
    try {
      const saved = localStorage.getItem(TICKET_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SubmittedReceipt) : null;
    } catch {
      return null;
    }
  });
  const [ticketStatus, setTicketStatus] = useState<
    'loading' | 'not_found' | ReservationStatus
  >('pending');
  const [ticketCheckedIn, setTicketCheckedIn] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setTicketStatus('pending');
      setTicketCheckedIn(false);
      return;
    }

    setTicketStatus('loading');
    const unsubscribe = onSnapshot(
      doc(db, 'tickets', receipt.id),
      (snap) => {
        if (!snap.exists()) {
          setTicketStatus('not_found');
          setTicketCheckedIn(false);
          return;
        }
        const data = snap.data();
        const nextStatus: ReservationStatus =
          data.status === 'accepted' || data.status === 'declined'
            ? data.status
            : 'pending';
        setTicketStatus(nextStatus);
        setTicketCheckedIn(Boolean(data.checkedIn));
      },
      () => {
        setTicketStatus('pending');
      }
    );

    return unsubscribe;
  }, [receipt]);

  const validateFields = (): string | null => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedAff = affiliation.trim();
    const trimmedMsg = message.trim();

    if (
      trimmedName.length < VALIDATION_LIMITS.fullNameMin ||
      trimmedName.length > VALIDATION_LIMITS.fullNameMax
    ) {
      return `Le nom complet doit contenir entre ${VALIDATION_LIMITS.fullNameMin} et ${VALIDATION_LIMITS.fullNameMax} caractères.`;
    }
    if (
      trimmedEmail.length < VALIDATION_LIMITS.emailMin ||
      trimmedEmail.length > VALIDATION_LIMITS.emailMax ||
      !VALIDATION_LIMITS.emailPattern.test(trimmedEmail)
    ) {
      return 'Veuillez saisir une adresse email valide.';
    }
    if (
      trimmedPhone.length < VALIDATION_LIMITS.phoneMin ||
      trimmedPhone.length > VALIDATION_LIMITS.phoneMax
    ) {
      return `Le numéro de téléphone doit contenir entre ${VALIDATION_LIMITS.phoneMin} et ${VALIDATION_LIMITS.phoneMax} caractères.`;
    }
    if (!FILIERE_OPTIONS.includes(trimmedAff as (typeof FILIERE_OPTIONS)[number])) {
      return 'Veuillez choisir votre filière dans la liste.';
    }
    if (trimmedMsg.length > VALIDATION_LIMITS.messageMax) {
      return `Votre message ne doit pas dépasser ${VALIDATION_LIMITS.messageMax} caractères.`;
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateFields();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const trimmedName = fullName.trim().slice(0, VALIDATION_LIMITS.fullNameMax);
    const trimmedEmail = email.trim().slice(0, VALIDATION_LIMITS.emailMax);
    const trimmedPhone = phone.trim().slice(0, VALIDATION_LIMITS.phoneMax);
    const trimmedAff = affiliation.trim().slice(0, VALIDATION_LIMITS.affiliationMax);
    const trimmedMsg = message.trim().slice(0, VALIDATION_LIMITS.messageMax);

    const reservationId = generateReservationId();
    const path = `reservations/${reservationId}`;

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'reservations', reservationId), {
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        affiliation: trimmedAff,
        message: trimmedMsg,
        status: 'pending',
        emailSent: false,
        checkedIn: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Non-PII check-in ticket mirror (zero email/phone) for QR door scanners
      batch.set(doc(db, 'tickets', reservationId), {
        fullName: trimmedName,
        affiliation: trimmedAff,
        status: 'pending',
        checkedIn: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const nextReceipt: SubmittedReceipt = {
        id: reservationId,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        affiliation: trimmedAff,
        message: trimmedMsg,
      };

      try {
        localStorage.setItem(TICKET_STORAGE_KEY, JSON.stringify(nextReceipt));
      } catch {
        // Ignore storage write issues
      }

      setTicketStatus('pending');
      setTicketCheckedIn(false);
      setReceipt(nextReceipt);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      setFormError(
        'Impossible d’enregistrer votre réservation pour le moment. Veuillez réessayer.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const buildMailtoOrganizerHref = (data: SubmittedReceipt): string => {
    const subject = encodeURIComponent(
      `Nouvelle réservation Rise Club (3ème Édition) — ${data.fullName}`
    );
    const body = encodeURIComponent(
      [
        `Bonjour,`,
        ``,
        `Je souhaite réserver une place pour assister à l'événement "${EVENT_INFO.title} — ${EVENT_INFO.edition}" (${EVENT_INFO.date}, ${EVENT_INFO.room}, ${EVENT_INFO.venue}).`,
        ``,
        `Référence : ${data.id}`,
        `Nom complet : ${data.fullName}`,
        `Email : ${data.email}`,
        `Téléphone : ${data.phone}`,
        `Filière : ${data.affiliation}`,
        `Message : ${data.message || 'Aucun message supplémentaire.'}`,
      ].join('\n')
    );
    return `mailto:${ORGANIZER_EMAIL}?subject=${subject}&body=${body}`;
  };

  const resetForNewRequest = () => {
    try {
      localStorage.removeItem(TICKET_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setReceipt(null);
    setTicketStatus('pending');
    setTicketCheckedIn(false);
    setFullName('');
    setEmail('');
    setPhone('');
    setAffiliation('');
    setMessage('');
    setShowForm(true);
  };

  // Post-submit Screen: Show confirmation WITHOUT QR code until admin accepts
  if (receipt) {
    if (ticketStatus === 'accepted') {
      return (
        <div className="px-5 pt-4 pb-6 space-y-5">
          <header className="relative flex items-center justify-center min-h-[44px]">
            <button
              type="button"
              onClick={onBackToEvent}
              aria-label="Retour"
              className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold text-white">Invitation</h1>
          </header>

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
                  <span>Demande acceptée</span>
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
                    {receipt.fullName}
                  </span>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <span className="block text-[11px] text-slate-400">
                    Filière
                  </span>
                  <span className="block text-sm font-semibold text-white truncate">
                    {receipt.affiliation}
                  </span>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <span className="block text-[11px] text-slate-400">
                    Référence
                  </span>
                  <span className="block text-sm font-semibold font-mono-tabular text-white truncate">
                    {receipt.id.slice(0, 14)}
                  </span>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <span className="block text-[11px] text-slate-400">
                    Téléphone
                  </span>
                  <span className="block text-sm font-semibold font-mono-tabular text-white truncate">
                    {receipt.phone}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <span className="block text-[11px] text-slate-400">Date</span>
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
                    value={receipt.id}
                    size={156}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#050842"
                  />
                </div>
                <div className="space-y-0.5">
                  {ticketCheckedIn ? (
                    <p className="text-[11px] font-bold text-emerald-300">
                      Entrée déjà validée
                    </p>
                  ) : (
                    <p className="text-[11px] font-bold text-[#FFB800]">
                      Présentez ce QR code à l’entrée
                    </p>
                  )}
                  <p className="text-[11px] font-mono-tabular text-slate-400">
                    {receipt.id}
                  </p>
                </div>
              </div>
            </div>
          </article>

          <button
            type="button"
            onClick={resetForNewRequest}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-black/35 border border-white/15 text-xs font-semibold text-white hover:bg-black/55 transition-colors cursor-pointer"
          >
            Faire une nouvelle demande
          </button>
        </div>
      );
    }

    if (ticketStatus === 'declined') {
      return (
        <div className="px-5 pt-4 pb-6 space-y-5">
          <header className="relative flex items-center justify-center min-h-[44px]">
            <button
              type="button"
              onClick={onBackToEvent}
              aria-label="Retour"
              className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold text-white">Statut de la demande</h1>
          </header>

          <article className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-400/40 flex items-center justify-center mx-auto">
              <XCircle className="w-7 h-7 text-rose-300" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-white">
                Demande non retenue
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Votre demande pour <strong>{receipt.fullName}</strong> n’a pas
                pu être retenue pour cette édition.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForNewRequest}
              className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold cursor-pointer"
            >
              Faire une nouvelle demande
            </button>
          </article>
        </div>
      );
    }

    if (ticketStatus === 'not_found') {
      return (
        <div className="px-5 pt-4 pb-6 space-y-5">
          <header className="relative flex items-center justify-center min-h-[44px]">
            <button
              type="button"
              onClick={onBackToEvent}
              aria-label="Retour"
              className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold text-white">Billet</h1>
          </header>

          <article className="bg-[#06070C] border border-white/12 rounded-3xl p-6 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-[#FFB800] mx-auto" />
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-white">
                Demande introuvable
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Votre ancienne demande n’est plus enregistrée. Vous pouvez
                envoyer une nouvelle demande ci-dessous.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForNewRequest}
              className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold cursor-pointer"
            >
              Faire une nouvelle demande
            </button>
          </article>
        </div>
      );
    }

    return (
      <div className="px-5 pt-4 pb-6 space-y-5">
        <header className="relative flex items-center justify-center min-h-[44px]">
          <button
            type="button"
            onClick={onBackToEvent}
            aria-label="Retour"
            className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold text-white">Demande reçue</h1>
        </header>

        <article className="rounded-3xl bg-[#06070C] shadow-2xl border border-white/12 p-6 space-y-5 text-center">
          <div className="flex flex-col items-center gap-3">
            <img
              src="/rise-club-logo.png"
              alt="Rise Club"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain"
            />
            <div className="w-14 h-14 rounded-full bg-[#FFB800]/15 border border-[#FFB800]/45 flex items-center justify-center">
              <Clock className="w-7 h-7 text-[#FFB800]" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-white">
              Votre demande a bien été reçue
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Votre demande sera traitée dans les plus brefs délais par l’équipe{' '}
              <strong>{EVENT_INFO.clubName}</strong>. Une fois acceptée, vous
              recevrez votre invitation officielle par email à{' '}
              <strong className="text-[#FFB800]">{receipt.email}</strong> (elle
              s’affichera aussi ici automatiquement).
            </p>
          </div>

          <div className="rounded-2xl bg-[#0A0E3F]/60 border border-white/10 p-4 text-left space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Nom</span>
              <span className="font-semibold text-white truncate">
                {receipt.fullName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Filière</span>
              <span className="font-semibold text-white">
                {receipt.affiliation}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Téléphone</span>
              <span className="font-mono-tabular text-white truncate">
                {receipt.phone}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Référence</span>
              <span className="font-mono-tabular text-slate-200 truncate">
                {receipt.id}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span className="text-slate-400">Statut</span>
              <span className="font-bold text-[#FFB800]">
                {ticketStatus === 'loading'
                  ? 'Vérification...'
                  : 'En attente de validation'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Pensez à vérifier vos courriers indésirables (spam) pour retrouver
            votre email d’invitation dès validation.
          </p>
        </article>

        <div className="space-y-2.5">
          <a
            href={buildMailtoOrganizerHref(receipt)}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#FFD000] transition-colors"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>Envoyer aussi mon message par email</span>
          </a>

          <button
            type="button"
            onClick={resetForNewRequest}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-black/35 border border-white/15 text-xs font-semibold text-white hover:bg-black/55 transition-colors cursor-pointer"
          >
            Faire une nouvelle demande
          </button>
        </div>
      </div>
    );
  }

  // Billet Reservation Screen: show only the clickable event card first, then sweep in the form on click
  return (
    <div className="px-5 pt-4 pb-6 space-y-5">
      <header className="relative flex items-center justify-center min-h-[44px]">
        <button
          type="button"
          onClick={showForm && !initialShowForm ? () => setShowForm(false) : onBackToEvent}
          aria-label="Retour"
          className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-sm font-bold text-white">
          {showForm ? 'Réserver ma place' : 'Billet'}
        </h1>
      </header>

      <button
        type="button"
        onClick={() => setShowForm(true)}
        aria-expanded={showForm}
        className="w-full text-left bg-black/30 hover:bg-black/45 active:scale-[0.985] transition-all border border-white/12 rounded-2xl p-4 space-y-2.5 cursor-pointer group"
      >
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#FFB800]">
            {EVENT_INFO.clubName} · {EVENT_INFO.edition}
          </p>
          <p className="font-display text-xl font-bold text-white">
            {EVENT_INFO.title}
          </p>
          <p className="text-xs text-slate-300">
            {EVENT_INFO.date} · {EVENT_INFO.time} · {EVENT_INFO.room},{' '}
            {EVENT_INFO.venue}
          </p>
        </div>

        {!showForm && (
          <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-bold text-[#FFB800]">
            <span>Cliquer pour réserver</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        )}
      </button>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="animate-sweep-in bg-[#06070C] border border-white/12 rounded-3xl p-5 space-y-4"
          noValidate
        >
        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-red-950/80 border border-red-400/50 px-4 py-3 text-xs text-red-100"
          >
            {formError}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="fullName"
            className="block text-xs font-semibold text-slate-200"
          >
            Nom complet *
          </label>
          <input
            id="fullName"
            type="text"
            required
            maxLength={VALIDATION_LIMITS.fullNameMax}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex. Salma El Amrani"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="phone"
            className="block text-xs font-semibold text-slate-200"
          >
            Téléphone *
          </label>
          <input
            id="phone"
            type="tel"
            required
            maxLength={VALIDATION_LIMITS.phoneMax}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ex. 06 12 34 56 78"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-semibold text-slate-200"
          >
            Adresse email *
          </label>
          <input
            id="email"
            type="email"
            required
            maxLength={VALIDATION_LIMITS.emailMax}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nom@exemple.com"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="affiliation"
            className="block text-xs font-semibold text-slate-200"
          >
            Filière *
          </label>
          <div className="relative">
            <select
              id="affiliation"
              required
              value={affiliation}
              onChange={(e) => setAffiliation(e.target.value)}
              className={`w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-[#FFB800] cursor-pointer ${
                affiliation ? 'text-white' : 'text-slate-400'
              }`}
            >
              <option value="" disabled className="bg-[#0A0E3F] text-slate-400">
                Choisir votre filière...
              </option>
              {FILIERE_OPTIONS.map((option) => (
                <option
                  key={option}
                  value={option}
                  className="bg-[#0A0E3F] text-white"
                >
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="message"
              className="block text-xs font-semibold text-slate-200"
            >
              Message pour l’organisateur
            </label>
            <span className="text-[11px] text-slate-400 font-mono-tabular">
              {message.length}/{VALIDATION_LIMITS.messageMax}
            </span>
          </div>
          <textarea
            id="message"
            rows={3}
            maxLength={VALIDATION_LIMITS.messageMax}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Un mot ou une question (optionnel)..."
            className="w-full px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#FFB800] text-[#050842] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#FFD000] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
        >
          <Send className="w-4 h-4 shrink-0" />
          <span>{submitting ? 'Envoi en cours...' : 'Confirmer ma réservation'}</span>
        </button>
      </form>
      )}
    </div>
  );
}
