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
import { CurvedHeader } from './CurvedHeader';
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

  const backButton = (onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      aria-label="Retour"
      className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );

  // Post-submit Screen: Show confirmation WITHOUT QR code until admin accepts
  if (receipt) {
    if (ticketStatus === 'accepted') {
      return (
        <div className="bg-[#F5F7FC] min-h-full">
          <CurvedHeader
            title="Invitation"
            subtitle="Demande acceptée"
            leftAction={backButton(onBackToEvent)}
          />

          <div className="px-5 pb-6 space-y-4">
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

                <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-xs pt-1 border-t border-[#E7EAF3]">
                  <div className="space-y-0.5 min-w-0 pt-3">
                    <span className="block text-[11px] text-[#6B728E]">Nom</span>
                    <span className="block text-sm font-bold text-[#1A1D3D] truncate">
                      {receipt.fullName}
                    </span>
                  </div>
                  <div className="space-y-0.5 min-w-0 pt-3">
                    <span className="block text-[11px] text-[#6B728E]">
                      Filière
                    </span>
                    <span className="block text-sm font-bold text-[#1A1D3D] truncate">
                      {receipt.affiliation}
                    </span>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-[11px] text-[#6B728E]">
                      Référence
                    </span>
                    <span className="block text-sm font-semibold font-mono-tabular text-[#1A1D3D] truncate">
                      {receipt.id.slice(0, 14)}
                    </span>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <span className="block text-[11px] text-[#6B728E]">
                      Téléphone
                    </span>
                    <span className="block text-sm font-semibold font-mono-tabular text-[#1A1D3D] truncate">
                      {receipt.phone}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-[11px] text-[#6B728E]">Date</span>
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
                      value={receipt.id}
                      size={156}
                      level="M"
                      bgColor="#F5F7FC"
                      fgColor="#1A1D3D"
                    />
                  </div>
                  <div className="space-y-0.5">
                    {ticketCheckedIn ? (
                      <p className="text-[11px] font-bold text-emerald-600">
                        Entrée déjà validée
                      </p>
                    ) : (
                      <p className="text-[11px] font-bold text-[#F25C69]">
                        Présentez ce QR code à l’entrée
                      </p>
                    )}
                    <p className="text-[11px] font-mono-tabular text-[#6B728E]">
                      {receipt.id}
                    </p>
                  </div>
                </div>
              </div>
            </article>

            <button
              type="button"
              onClick={resetForNewRequest}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-white border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Faire une nouvelle demande
            </button>
          </div>
        </div>
      );
    }

    if (ticketStatus === 'declined') {
      return (
        <div className="bg-[#F5F7FC] min-h-full">
          <CurvedHeader
            title="Statut de la demande"
            subtitle="Rise Club"
            leftAction={backButton(onBackToEvent)}
          />

          <div className="px-5 pb-6">
            <article className="bg-white rounded-3xl p-6 text-center space-y-5 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mx-auto">
                <XCircle className="w-7 h-7 text-[#F25C69]" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                  Demande non retenue
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Votre demande pour <strong className="text-[#1A1D3D]">{receipt.fullName}</strong> n’a pas
                  pu être retenue pour cette édition.
                </p>
              </div>
              <button
                type="button"
                onClick={resetForNewRequest}
                className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] text-white text-xs font-bold cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
              >
                Faire une nouvelle demande
              </button>
            </article>
          </div>
        </div>
      );
    }

    if (ticketStatus === 'not_found') {
      return (
        <div className="bg-[#F5F7FC] min-h-full">
          <CurvedHeader
            title="Billet"
            subtitle="Rise Club"
            leftAction={backButton(onBackToEvent)}
          />

          <div className="px-5 pb-6">
            <article className="bg-white rounded-3xl p-6 text-center space-y-4 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
              <AlertCircle className="w-10 h-10 text-[#F25C69] mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                  Demande introuvable
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Votre ancienne demande n’est plus enregistrée. Vous pouvez
                  envoyer une nouvelle demande ci-dessous.
                </p>
              </div>
              <button
                type="button"
                onClick={resetForNewRequest}
                className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] text-white text-xs font-bold cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
              >
                Faire une nouvelle demande
              </button>
            </article>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-[#F5F7FC] min-h-full">
        <CurvedHeader
          title="Demande reçue"
          subtitle="En cours de traitement"
          leftAction={backButton(onBackToEvent)}
        />

        <div className="px-5 pb-6 space-y-4">
          <article className="rounded-3xl bg-white shadow-[0_12px_32px_rgba(26,29,61,0.08)] p-6 space-y-5 text-center">
            <div className="flex flex-col items-center gap-3">
              <img
                src="/rise-club-logo-dark.png"
                alt="Rise Club"
                referrerPolicy="no-referrer"
                className="h-10 w-auto object-contain"
              />
              <div className="w-14 h-14 rounded-2xl bg-[#FFF3DF] flex items-center justify-center">
                <Clock className="w-7 h-7 text-[#FFB020]" />
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                Votre demande a bien été reçue
              </h2>
              <p className="text-xs text-[#6B728E] leading-relaxed">
                Votre demande sera traitée dans les plus brefs délais par l’équipe{' '}
                <strong className="text-[#1A1D3D]">{EVENT_INFO.clubName}</strong>. Une fois acceptée, vous
                recevrez votre invitation officielle par email à{' '}
                <strong className="text-[#F25C69]">{receipt.email}</strong> (elle
                s’affichera aussi ici automatiquement).
              </p>
            </div>

            <div className="rounded-2xl bg-[#F5F7FC] p-4 text-left space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6B728E]">Nom</span>
                <span className="font-bold text-[#1A1D3D] truncate">
                  {receipt.fullName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6B728E]">Filière</span>
                <span className="font-bold text-[#1A1D3D]">
                  {receipt.affiliation}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6B728E]">Téléphone</span>
                <span className="font-mono-tabular text-[#1A1D3D] truncate">
                  {receipt.phone}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6B728E]">Référence</span>
                <span className="font-mono-tabular text-[#1A1D3D] truncate">
                  {receipt.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E8F3]">
                <span className="text-[#6B728E]">Statut</span>
                <span className="font-bold text-[#E09200]">
                  {ticketStatus === 'loading'
                    ? 'Vérification...'
                    : 'En attente de validation'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#6B728E] leading-relaxed">
              Pensez à vérifier vos courriers indésirables (spam) pour retrouver
              votre email d’invitation dès validation.
            </p>
          </article>

          <div className="space-y-2.5">
            <a
              href={buildMailtoOrganizerHref(receipt)}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#F25C69] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#E34B59] transition-colors shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>Envoyer aussi mon message par email</span>
            </a>

            <button
              type="button"
              onClick={resetForNewRequest}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-white border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Faire une nouvelle demande
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Default Billet screen: split white-to-midnight S-curve layout matching reference design
  if (!showForm) {
    return (
      <div className="flex-1 flex flex-col bg-white -mb-32">
        {/* Upper Crisp White Canvas with Centered Visual */}
        <section className="relative flex-1 bg-white px-6 pt-8 pb-4 flex flex-col items-center justify-center gap-5 min-h-[340px]">
          <img
            src="/rise-club-logo-dark.png"
            alt="Rise Club"
            referrerPolicy="no-referrer"
            className="h-11 w-auto object-contain"
          />

          <div className="relative flex items-center justify-center w-[280px] h-[270px]">
            {/* Pale lavender circular halo */}
            <div
              aria-hidden="true"
              className="absolute w-[230px] h-[230px] rounded-full bg-[#EEF2FC]"
            />

            {/* Soft ground shadow */}
            <div
              aria-hidden="true"
              className="absolute bottom-2 w-[210px] h-3 rounded-full bg-[#E6EBF9]"
            />

            {/* Centered transparent illustration */}
            <img
              src="/assets/aistudio/image_9ee4e326.png"
              alt="Réservez votre place Rise Club"
              referrerPolicy="no-referrer"
              className="relative z-10 w-[262px] h-[262px] object-contain"
            />
          </div>
        </section>

        {/* Smooth diagonal S-curve wave transitioning #FFFFFF -> #1A1D3D */}
        <svg
          aria-hidden="true"
          viewBox="0 0 460 110"
          preserveAspectRatio="none"
          className="block w-full h-[88px] -mb-px shrink-0 bg-white"
        >
          <path
            d="M0 95 C45 38 115 35 190 48 C275 63 365 72 460 2 L460 110 L0 110 Z"
            fill="#1A1D3D"
          />
        </svg>

        {/* Lower Deep Midnight Panel */}
        <section className="bg-[#1A1D3D] px-7 pt-5 pb-36 text-center flex flex-col items-center gap-4">
          <h1 className="text-[28px] font-extrabold text-white leading-[1.18] tracking-tight">
            Réservez votre
            <br />
            place maintenant
          </h1>

          <p className="text-[13px] text-[#9EA6C2] leading-relaxed max-w-[290px]">
            {EVENT_INFO.date} ·{' '}
            <span className="font-mono-tabular">{EVENT_INFO.time}</span>
            <br />
            {EVENT_INFO.room}, {EVENT_INFO.venue}
          </p>

          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-2 min-w-[228px] min-h-[54px] px-8 py-3.5 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] active:scale-[0.98] transition-all text-white font-bold text-[15px] inline-flex items-center justify-center gap-2.5 shadow-[0_12px_28px_rgba(242,92,105,0.38)] cursor-pointer group"
          >
            <span>Réserver</span>
            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-1" />
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-[#F5F7FC] min-h-full">
      <CurvedHeader
        title="Réserver ma place"
        subtitle="Soft Skills · 3ème Édition"
        leftAction={backButton(
          !initialShowForm ? () => setShowForm(false) : onBackToEvent
        )}
      />

      <div className="px-5 pb-6 space-y-4">
        <div className="w-full text-left bg-[#1A1D3D] rounded-2xl p-4 space-y-1 shadow-[0_10px_26px_rgba(26,29,61,0.14)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F25C69]">
            {EVENT_INFO.clubName} · {EVENT_INFO.edition}
          </p>
          <p className="text-lg font-extrabold text-white">
            {EVENT_INFO.title}
          </p>
          <p className="text-xs text-slate-300">
            {EVENT_INFO.date} · {EVENT_INFO.time} · {EVENT_INFO.room},{' '}
            {EVENT_INFO.venue}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="animate-sweep-in bg-white rounded-3xl p-5 space-y-4 shadow-[0_10px_30px_rgba(26,29,61,0.08)]"
          noValidate
        >
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 font-medium"
              >
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="fullName"
                className="block text-xs font-bold text-[#1A1D3D]"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="phone"
                className="block text-xs font-bold text-[#1A1D3D]"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-bold text-[#1A1D3D]"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="affiliation"
                className="block text-xs font-bold text-[#1A1D3D]"
              >
                Filière *
              </label>
              <div className="relative">
                <select
                  id="affiliation"
                  required
                  value={affiliation}
                  onChange={(e) => setAffiliation(e.target.value)}
                  className={`w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white cursor-pointer ${
                    affiliation ? 'text-[#1A1D3D]' : 'text-[#8E95AE]'
                  }`}
                >
                  <option value="" disabled className="text-slate-400">
                    Choisir votre filière...
                  </option>
                  {FILIERE_OPTIONS.map((option) => (
                    <option
                      key={option}
                      value={option}
                      className="text-[#1A1D3D]"
                    >
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6B728E] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="message"
                  className="block text-xs font-bold text-[#1A1D3D]"
                >
                  Message pour l’organisateur
                </label>
                <span className="text-[11px] text-[#6B728E] font-mono-tabular">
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
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-[#F25C69] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#E34B59] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer shadow-[0_10px_22px_rgba(242,92,105,0.3)]"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>
                {submitting ? 'Envoi en cours...' : 'Confirmer ma réservation'}
              </span>
            </button>
        </form>
      </div>
    </div>
  );
}
