import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import {
  EVENT_INFO,
  ORGANIZER_EMAIL,
  VALIDATION_LIMITS,
} from '../data/eventData';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface ReservationFormProps {
  onBackToEvent: () => void;
}

interface SubmittedReceipt {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  affiliation: string;
  message: string;
}

export function ReservationForm({ onBackToEvent }: ReservationFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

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

      setReceipt({
        id: reservationId,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        affiliation: trimmedAff,
        message: trimmedMsg,
      });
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
        `Je souhaite réserver une place pour assister à l'événement "${EVENT_INFO.title} — ${EVENT_INFO.edition}" (${EVENT_INFO.date}, ${EVENT_INFO.venue}).`,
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

  if (receipt) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-[#E5E2D9] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Demande de réservation enregistrée</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-[#0F1B33]">
            Merci, {receipt.fullName}
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Votre demande pour assister à l’événement a bien été transmise à
            l’équipe Rise Club. Vous recevrez un email de confirmation à l’adresse{' '}
            <strong className="text-[#0F1B33]">{receipt.email}</strong> dès que
            votre place sera validée.
          </p>
        </div>

        <div className="bg-[#F7F6F2] border border-[#E5E2D9] rounded-2xl p-4 space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Référence</span>
            <span className="font-mono-tabular font-semibold text-[#0F1B33]">
              {receipt.id}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Statut</span>
            <span className="font-semibold text-[#B68A2D]">
              En attente de validation
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Établissement</span>
            <span className="font-medium text-[#0F1B33] text-right">
              {receipt.affiliation}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <a
            href={buildMailtoOrganizerHref(receipt)}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F1B33] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#192A4D] transition-colors"
          >
            <Mail className="w-4 h-4 text-[#E7C873] shrink-0" />
            <span>Envoyer aussi mon message par email</span>
          </a>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setFullName('');
                setEmail('');
                setPhone('');
                setAffiliation('');
                setMessage('');
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] hover:bg-[#F7F6F2] transition-colors cursor-pointer"
            >
              Nouvelle réservation
            </button>
            <button
              type="button"
              onClick={onBackToEvent}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] hover:bg-[#F7F6F2] transition-colors cursor-pointer"
            >
              Retour à l’événement
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Info Column on Desktop / Top Summary on Mobile */}
      <aside className="lg:col-span-5 bg-[#0F1B33] text-white rounded-3xl p-6 space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#E7C873]">
            {EVENT_INFO.clubName} · {EVENT_INFO.edition}
          </p>
          <h1 className="font-display text-3xl font-bold leading-tight">
            Réserver votre place
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Inscrivez-vous pour assister à la 3ème édition et recevoir votre
            confirmation par email après validation par l’organisateur.
          </p>
        </div>

        <div className="border-t border-white/10 pt-4 space-y-2 text-sm text-slate-200">
          <p>
            <strong className="text-white">Date :</strong> {EVENT_INFO.date}
          </p>
          <p>
            <strong className="text-white">Horaire :</strong>{' '}
            <span className="font-mono-tabular">{EVENT_INFO.time}</span>
          </p>
          <p>
            <strong className="text-white">Lieu :</strong> {EVENT_INFO.venue} ·{' '}
            {EVENT_INFO.city}
          </p>
        </div>
      </aside>

      {/* Form Column */}
      <section className="lg:col-span-7 bg-white border border-[#E5E2D9] rounded-3xl p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="fullName"
                className="block text-sm font-semibold text-[#0F1B33]"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] text-sm text-[#0F1B33] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="phone"
                className="block text-sm font-semibold text-[#0F1B33]"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] text-sm text-[#0F1B33] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-[#0F1B33]"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] text-sm text-[#0F1B33] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="affiliation"
                className="block text-sm font-semibold text-[#0F1B33]"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] text-sm text-[#0F1B33] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="message"
                className="block text-sm font-semibold text-[#0F1B33]"
              >
                Message pour l’organisateur
              </label>
              <span className="text-xs text-[#64748B] font-mono-tabular">
                {message.length}/{VALIDATION_LIMITS.messageMax}
              </span>
            </div>
            <textarea
              id="message"
              rows={4}
              maxLength={VALIDATION_LIMITS.messageMax}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Un mot ou une question pour l’équipe organisatrice (optionnel)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F6] text-sm text-[#0F1B33] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#C59B38] text-[#0F1B33] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#D4AD4C] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>
              {submitting ? 'Envoi en cours...' : 'Envoyer ma réservation'}
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
