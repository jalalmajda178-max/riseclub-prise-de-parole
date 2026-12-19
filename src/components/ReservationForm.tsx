import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowLeft, ArrowRight, Mail, Send } from 'lucide-react';
import {
  EVENT_INFO,
  ORGANIZER_EMAIL,
  VALIDATION_LIMITS,
} from '../data/eventData';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
    if (
      trimmedAff.length < VALIDATION_LIMITS.affiliationMin ||
      trimmedAff.length > VALIDATION_LIMITS.affiliationMax
    ) {
      return `La filière ou l’établissement doit contenir entre ${VALIDATION_LIMITS.affiliationMin} et ${VALIDATION_LIMITS.affiliationMax} caractères.`;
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

    const randomSuffix = Math.random().toString(36).slice(2, 8);
    const reservationId = `res_${Date.now()}_${randomSuffix}`;
    const path = `reservations/${reservationId}`;

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'reservations', reservationId), {
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        affiliation: trimmedAff,
        message: trimmedMsg,
        status: 'pending',
        emailSent: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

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
        `Filière / Établissement : ${data.affiliation}`,
        `Message : ${data.message || 'Aucun message supplémentaire.'}`,
      ].join('\n')
    );
    return `mailto:${ORGANIZER_EMAIL}?subject=${subject}&body=${body}`;
  };

  // Screen 1: Ticket View
  if (receipt) {
    return (
      <div className="px-5 pt-4 pb-6 space-y-5">
        {/* Top Bar matching Screen 1 */}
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

        {/* Single Combined Ticket Card matching Screen 1 */}
        <article className="rounded-3xl overflow-hidden bg-[#060609] shadow-2xl border border-white/10">
          {/* Top Stage Artwork */}
          <div className="relative h-44">
            <StageVisual variant="main" className="w-full h-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060609] via-transparent to-black/20" />
            <img
              src="/assets/aistudio/Screenshot_2026-12-08_093804_754a17f2.png"
              alt="Rise Club"
              referrerPolicy="no-referrer"
              className="absolute top-3.5 right-3.5 h-8 w-auto rounded-lg object-contain bg-[#050A72]/90 p-1"
            />
          </div>

          {/* Pure Black Ticket Details */}
          <div className="px-6 pb-6 pt-2 space-y-5">
            <div className="text-center space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-white">
                {EVENT_INFO.title}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {EVENT_INFO.clubName} · {EVENT_INFO.edition} · {EVENT_INFO.room},{' '}
                {EVENT_INFO.venue}
              </p>
            </div>

            {/* 2-Column Metadata Grid */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-xs pt-1">
              <div className="space-y-0.5 min-w-0">
                <span className="block text-[11px] text-slate-400">Nom</span>
                <span className="block text-sm font-semibold text-white truncate">
                  {receipt.fullName}
                </span>
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="block text-[11px] text-slate-400">
                  Établissement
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

            {/* White Barcode matching Screen 1 */}
            <div className="pt-3 border-t border-white/10 space-y-1.5 text-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 260 44"
                className="w-full h-11 text-white mx-auto"
              >
                {[
                  4, 10, 14, 21, 25, 32, 36, 42, 49, 55, 62, 68, 72, 79, 86, 92,
                  98, 106, 112, 118, 125, 130, 138, 145, 150, 158, 164, 170, 178,
                  184, 190, 198, 204, 210, 218, 224, 231, 238, 244, 252,
                ].map((x, idx) => (
                  <rect
                    key={x}
                    x={x}
                    y="2"
                    width={idx % 3 === 0 ? 4 : idx % 2 === 0 ? 2 : 1.5}
                    height="40"
                    fill="currentColor"
                  />
                ))}
              </svg>
              <p className="text-[11px] font-mono-tabular text-slate-400">
                En attente de validation · {receipt.email}
              </p>
            </div>
          </div>
        </article>

        {/* Actions below Ticket */}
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
            onClick={() => {
              try {
                localStorage.removeItem(TICKET_STORAGE_KEY);
              } catch {
                // Ignore
              }
              setReceipt(null);
              setFullName('');
              setEmail('');
              setPhone('');
              setAffiliation('');
              setMessage('');
            }}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-black/35 border border-white/15 text-xs font-semibold text-white hover:bg-black/55 transition-colors cursor-pointer"
          >
            Faire une nouvelle réservation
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
            Filière / Établissement *
          </label>
          <input
            id="affiliation"
            type="text"
            required
            maxLength={VALIDATION_LIMITS.affiliationMax}
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            placeholder="Ex. BTS Al Kendi · DSI 2"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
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
