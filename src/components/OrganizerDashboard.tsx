import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  LogOut,
  Mail,
  Phone,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ORGANIZER_EMAIL } from '../data/eventData';
import {
  db,
  getAccessToken,
  googleSignIn,
  handleFirestoreError,
  logout,
  OperationType,
} from '../firebase';
import {
  buildAcceptanceEmailTemplate,
  sendEmailViaGmail,
} from '../services/gmailService';
import { Reservation, ReservationStatus } from '../types';

interface OrganizerDashboardProps {
  authReady: boolean;
  user: User | null;
  accessToken: string | null;
  onTokenRefresh: (token: string | null) => void;
}

type StatusFilter = 'all' | ReservationStatus;

interface SingleEmailModalState {
  reservation: Reservation;
  subject: string;
  body: string;
}

export function OrganizerDashboard({
  authReady,
  user,
  accessToken,
  onTokenRefresh,
}: OrganizerDashboardProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Explicit Confirmation Modals (required before sending emails or deleting)
  const [singleEmailModal, setSingleEmailModal] =
    useState<SingleEmailModalState | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reservation | null>(null);
  const [isSendingEmails, setIsSendingEmails] = useState(false);

  const isOrganizer =
    Boolean(user?.email) &&
    user?.email?.toLowerCase() === ORGANIZER_EMAIL.toLowerCase();

  useEffect(() => {
    if (!authReady || !user || !isOrganizer) {
      setReservations([]);
      return;
    }

    setLoadingList(true);
    const q = query(
      collection(db, 'reservations'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Reservation[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fullName: String(data.fullName || ''),
            email: String(data.email || ''),
            phone: String(data.phone || ''),
            affiliation: String(data.affiliation || ''),
            message: String(data.message || ''),
            status:
              data.status === 'accepted' || data.status === 'declined'
                ? data.status
                : 'pending',
            emailSent: Boolean(data.emailSent),
            emailSentAt: data.emailSentAt,
            adminNote: data.adminNote ? String(data.adminNote) : undefined,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setReservations(items);
        setLoadingList(false);
      },
      (error) => {
        setLoadingList(false);
        handleFirestoreError(error, OperationType.LIST, 'reservations');
      }
    );

    return unsubscribe;
  }, [authReady, user, isOrganizer]);

  const stats = useMemo(() => {
    const total = reservations.length;
    const pending = reservations.filter((r) => r.status === 'pending').length;
    const accepted = reservations.filter((r) => r.status === 'accepted').length;
    const declined = reservations.filter((r) => r.status === 'declined').length;
    const acceptedUnsent = reservations.filter(
      (r) => r.status === 'accepted' && !r.emailSent
    );
    return { total, pending, accepted, declined, acceptedUnsent };
  }, [reservations]);

  const filteredReservations = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return reservations.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!term) return true;
      return (
        item.fullName.toLowerCase().includes(term) ||
        item.email.toLowerCase().includes(term) ||
        item.affiliation.toLowerCase().includes(term)
      );
    });
  }, [reservations, statusFilter, searchTerm]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      onTokenRefresh(result.accessToken);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setAuthError(`Connexion annulée ou impossible : ${msg}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onTokenRefresh(null);
  };

  const handleUpdateStatus = async (
    reservation: Reservation,
    nextStatus: ReservationStatus
  ) => {
    setActionBusyId(reservation.id);
    setFeedbackBanner(null);
    const path = `reservations/${reservation.id}`;
    try {
      await updateDoc(doc(db, 'reservations', reservation.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      setFeedbackBanner({
        type: 'success',
        text:
          nextStatus === 'accepted'
            ? `${reservation.fullName} a été accepté(e).`
            : `${reservation.fullName} a été refusé(e).`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setActionBusyId(null);
    }
  };

  const openSingleEmailConfirmation = (reservation: Reservation) => {
    const template = buildAcceptanceEmailTemplate(reservation);
    setSingleEmailModal({
      reservation,
      subject: template.subject,
      body: template.body,
    });
  };

  const confirmAndSendSingleEmail = async () => {
    if (!singleEmailModal) return;
    const token = accessToken || getAccessToken();
    if (!token) {
      setFeedbackBanner({
        type: 'error',
        text: 'Autorisation Gmail requise : cliquez sur "Autoriser l’envoi Gmail" pour obtenir un jeton d’envoi actif.',
      });
      setSingleEmailModal(null);
      return;
    }

    setIsSendingEmails(true);
    setFeedbackBanner(null);
    try {
      await sendEmailViaGmail({
        accessToken: token,
        to: singleEmailModal.reservation.email,
        subject: singleEmailModal.subject,
        body: singleEmailModal.body,
      });

      await updateDoc(doc(db, 'reservations', singleEmailModal.reservation.id), {
        status: 'accepted',
        emailSent: true,
        emailSentAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setFeedbackBanner({
        type: 'success',
        text: `Email envoyé avec succès via Gmail à ${singleEmailModal.reservation.email}.`,
      });
      setSingleEmailModal(null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `reservations/${singleEmailModal.reservation.id}`
        );
      }
      setFeedbackBanner({
        type: 'error',
        text: msg,
      });
    } finally {
      setIsSendingEmails(false);
    }
  };

  const confirmAndSendBatchEmails = async () => {
    const targets = stats.acceptedUnsent;
    if (targets.length === 0) {
      setBatchModalOpen(false);
      return;
    }

    const token = accessToken || getAccessToken();
    if (!token) {
      setFeedbackBanner({
        type: 'error',
        text: 'Autorisation Gmail requise : reconnectez Gmail avant l’envoi groupé.',
      });
      setBatchModalOpen(false);
      return;
    }

    setIsSendingEmails(true);
    setFeedbackBanner(null);
    let sentCount = 0;
    try {
      for (const item of targets) {
        const template = buildAcceptanceEmailTemplate(item);
        await sendEmailViaGmail({
          accessToken: token,
          to: item.email,
          subject: template.subject,
          body: template.body,
        });
        await updateDoc(doc(db, 'reservations', item.id), {
          emailSent: true,
          emailSentAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        sentCount += 1;
      }

      setFeedbackBanner({
        type: 'success',
        text: `${sentCount} email(s) d’acceptation envoyé(s) via Gmail.`,
      });
      setBatchModalOpen(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setFeedbackBanner({
        type: 'error',
        text: `Envoi interrompu après ${sentCount} message(s) : ${msg}`,
      });
    } finally {
      setIsSendingEmails(false);
    }
  };

  const confirmDeleteReservation = async () => {
    if (!deleteTarget) return;
    const path = `reservations/${deleteTarget.id}`;
    setActionBusyId(deleteTarget.id);
    try {
      await deleteDoc(doc(db, 'reservations', deleteTarget.id));
      setFeedbackBanner({
        type: 'success',
        text: `Réservation de ${deleteTarget.fullName} supprimée.`,
      });
      setDeleteTarget(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Nom complet',
      'Email',
      'Téléphone',
      'Filière / Établissement',
      'Statut',
      'Email envoyé',
      'Message',
    ];
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = reservations.map((r) =>
      [
        r.fullName,
        r.email,
        r.phone,
        r.affiliation,
        r.status,
        r.emailSent ? 'Oui' : 'Non',
        r.message,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reservations_rise_club_3eme_edition.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="bg-white border border-[#E5E2D9] rounded-3xl p-8 text-center text-sm text-[#64748B]">
        Vérification de la session organisateur...
      </div>
    );
  }

  // Not signed in -> Official Google Sign-In UI
  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#E5E2D9] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#64748B]">
            Espace réservé à l’équipe Rise Club
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F1B33]">
            Boîte des réservations & Envoi Gmail
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Connectez-vous avec votre compte Google ({ORGANIZER_EMAIL}) pour
            consulter toutes les demandes reçues, sélectionner les personnes
            acceptées et leur envoyer un email de confirmation via Gmail.
          </p>
        </div>

        {authError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoggingIn}
          className="gsi-material-button w-full"
        >
          <div className="gsi-material-button-content-wrapper">
            <div className="gsi-material-button-icon">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                style={{ display: 'block' }}
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span>
              {isLoggingIn ? 'Connexion en cours...' : 'Sign in with Google'}
            </span>
          </div>
        </button>
      </div>
    );
  }

  // Signed in with wrong Google account
  if (!isOrganizer) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#E5E2D9] rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3 text-amber-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#0F1B33]">
              Accès organisateur requis
            </h2>
            <p className="text-sm text-[#475569]">
              Vous êtes connecté avec <strong>{user.email}</strong>. Seul le compte
              organisateur ({ORGANIZER_EMAIL}) est autorisé à consulter les
              réservations et envoyer des emails.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F1B33] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#192A4D] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Changer de compte Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="bg-white border border-[#E5E2D9] rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B]">
            Organisateur connecté · {user.email}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0F1B33]">
            Gestion des réservations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!accessToken && (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C59B38] text-[#0F1B33] text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-[#D4AD4C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>Autoriser l’envoi Gmail</span>
            </button>
          )}

          {stats.acceptedUnsent.length > 0 && (
            <button
              type="button"
              onClick={() => setBatchModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F1B33] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-[#192A4D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4 text-[#E7C873] shrink-0" />
              <span>
                Envoyer aux acceptés ({stats.acceptedUnsent.length})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={reservations.length === 0}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFDBD0] text-xs sm:text-sm font-medium text-[#0F1B33] hover:bg-[#F7F6F2] transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFDBD0] text-xs sm:text-sm font-medium text-[#475569] hover:text-[#0F1B33] hover:bg-[#F7F6F2] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Déconnexion</span>
          </button>
        </div>
      </header>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          role="status"
          className={`rounded-2xl p-4 border flex items-center justify-between gap-3 text-sm ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
            aria-label="Fermer le message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[#64748B]">Total reçues</span>
          <p className="text-2xl font-bold font-mono-tabular text-[#0F1B33]">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[#64748B]">En attente</span>
          <p className="text-2xl font-bold font-mono-tabular text-[#B68A2D]">
            {stats.pending}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[#64748B]">Acceptées</span>
          <p className="text-2xl font-bold font-mono-tabular text-emerald-700">
            {stats.accepted}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[#64748B]">Refusées</span>
          <p className="text-2xl font-bold font-mono-tabular text-[#64748B]">
            {stats.declined}
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-[#ECE9E0] rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: `Toutes (${stats.total})` },
              { id: 'pending', label: `En attente (${stats.pending})` },
              { id: 'accepted', label: `Acceptées (${stats.accepted})` },
              { id: 'declined', label: `Refusées (${stats.declined})` },
            ] as { id: StatusFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#0F1B33] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F1B33]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher un nom ou email..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#DFDBD0] bg-white text-sm text-[#0F1B33] focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
          />
        </div>
      </div>

      {/* Reservations List */}
      {loadingList ? (
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-8 text-center text-sm text-[#64748B]">
          Chargement des réservations...
        </div>
      ) : filteredReservations.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] rounded-2xl p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[#0F1B33]">
            Aucune réservation trouvée
          </p>
          <p className="text-sm text-[#64748B]">
            Les nouvelles demandes soumises depuis la page Réserver apparaîtront ici
            en temps réel.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredReservations.map((item) => {
            const busy = actionBusyId === item.id;
            const statusText =
              item.status === 'accepted'
                ? 'Acceptée'
                : item.status === 'declined'
                ? 'Refusée'
                : 'En attente';
            const statusColor =
              item.status === 'accepted'
                ? 'text-emerald-700'
                : item.status === 'declined'
                ? 'text-red-700'
                : 'text-[#B68A2D]';

            return (
              <article
                key={item.id}
                className="bg-white border border-[#E5E2D9] rounded-2xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#0F1B33] truncate">
                        {item.fullName}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        {item.affiliation}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusColor}`}
                    >
                      {statusText}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-sm text-[#334155]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="w-4 h-4 text-[#64748B] shrink-0" />
                      <a
                        href={`mailto:${item.email}`}
                        className="truncate hover:underline text-[#0F1B33]"
                      >
                        {item.email}
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#64748B] shrink-0" />
                      <a
                        href={`tel:${item.phone}`}
                        className="font-mono-tabular hover:underline text-[#0F1B33]"
                      >
                        {item.phone}
                      </a>
                    </div>
                  </div>

                  {item.message && (
                    <div className="bg-[#F7F6F2] border border-[#ECE9E0] rounded-xl p-3 text-sm text-[#334155] leading-relaxed">
                      {item.message}
                    </div>
                  )}

                  {item.emailSent && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Email d’acceptation envoyé via Gmail</span>
                    </div>
                  )}
                </div>

                {/* Organizer Action Row */}
                <div className="border-t border-[#ECE9E0] pt-3.5 flex flex-wrap items-center gap-2">
                  {item.status !== 'accepted' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdateStatus(item, 'accepted')}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>Accepter</span>
                    </button>
                  )}

                  {item.status !== 'declined' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdateStatus(item, 'declined')}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFDBD0] text-[#475569] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#F7F6F2] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <X className="w-4 h-4" />
                      <span>Refuser</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openSingleEmailConfirmation(item)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F1B33] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#192A4D] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5 text-[#E7C873]" />
                    <span>
                      {item.emailSent ? 'Renvoyer email' : 'Envoyer email'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Supprimer la réservation de ${item.fullName}`}
                    className="min-h-[44px] min-w-[44px] ml-auto px-2.5 py-2 rounded-xl border border-[#DFDBD0] text-red-700 hover:bg-red-50 transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Explicit Confirmation Modal: Single Gmail Send */}
      {singleEmailModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="single-email-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <div className="space-y-1">
              <h2
                id="single-email-title"
                className="font-display text-2xl font-bold text-[#0F1B33]"
              >
                Confirmer l’envoi via Gmail
              </h2>
              <p className="text-xs text-[#64748B]">
                Destinataire :{' '}
                <strong className="text-[#0F1B33]">
                  {singleEmailModal.reservation.fullName} (
                  {singleEmailModal.reservation.email})
                </strong>
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#475569]">
                  Objet de l’email
                </label>
                <input
                  type="text"
                  value={singleEmailModal.subject}
                  onChange={(e) =>
                    setSingleEmailModal({
                      ...singleEmailModal,
                      subject: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DFDBD0] text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#475569]">
                  Message
                </label>
                <textarea
                  rows={8}
                  value={singleEmailModal.body}
                  onChange={(e) =>
                    setSingleEmailModal({
                      ...singleEmailModal,
                      body: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#DFDBD0] text-sm leading-relaxed"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setSingleEmailModal(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={confirmAndSendSingleEmail}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F1B33] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#192A4D] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#E7C873]" />
                <span>
                  {isSendingEmails
                    ? 'Envoi en cours...'
                    : 'Confirmer et envoyer l’email'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal: Batch Gmail Send */}
      {batchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-email-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[85dvh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <h2
              id="batch-email-title"
              className="font-display text-2xl font-bold text-[#0F1B33]"
            >
              Envoyer {stats.acceptedUnsent.length} email(s) d’acceptation ?
            </h2>
            <p className="text-sm text-[#475569]">
              Un email officiel d’invitation Rise Club sera envoyé depuis votre
              compte Gmail aux {stats.acceptedUnsent.length} personne(s) acceptée(s)
              suivante(s) :
            </p>

            <ul className="bg-[#F7F6F2] border border-[#E5E2D9] rounded-xl divide-y divide-[#ECE9E0] max-h-52 overflow-y-auto">
              {stats.acceptedUnsent.map((target) => (
                <li
                  key={target.id}
                  className="px-3.5 py-2.5 text-sm flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-[#0F1B33] truncate">
                    {target.fullName}
                  </span>
                  <span className="text-xs text-[#64748B] truncate">
                    {target.email}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setBatchModalOpen(false)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={confirmAndSendBatchEmails}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F1B33] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#192A4D] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#E7C873]" />
                <span>
                  {isSendingEmails
                    ? 'Envoi en cours...'
                    : `Confirmer l’envoi (${stats.acceptedUnsent.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal: Delete Reservation */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-res-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
            <h2
              id="delete-res-title"
              className="font-display text-2xl font-bold text-[#0F1B33]"
            >
              Supprimer cette réservation ?
            </h2>
            <p className="text-sm text-[#475569]">
              La demande de <strong>{deleteTarget.fullName}</strong> (
              {deleteTarget.email}) sera définitivement supprimée.
            </p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DFDBD0] text-sm font-semibold text-[#0F1B33] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDeleteReservation}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Confirmer la suppression
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
