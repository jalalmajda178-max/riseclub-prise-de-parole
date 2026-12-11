import React, { useEffect, useMemo, useState } from 'react';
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
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ADMIN_EMAILS, ORGANIZER_EMAIL } from '../data/eventData';
import {
  db,
  emailPasswordSignIn,
  getAccessToken,
  googleSignIn,
  handleFirestoreError,
  logout,
  OperationType,
  reloadCurrentUser,
  sendAdminVerificationEmail,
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
  onUserRefresh: (user: User | null) => void;
  onBack: () => void;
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
  onUserRefresh,
  onBack,
}: OrganizerDashboardProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [singleEmailModal, setSingleEmailModal] =
    useState<SingleEmailModalState | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reservation | null>(null);
  const [isSendingEmails, setIsSendingEmails] = useState(false);

  const isOrganizer =
    Boolean(user?.email) &&
    ADMIN_EMAILS.some(
      (allowed) => allowed.toLowerCase() === user?.email?.toLowerCase()
    );
  const isVerifiedOrganizer = isOrganizer && Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !user || !isVerifiedOrganizer) {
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
  }, [authReady, user, isVerifiedOrganizer]);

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

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setAuthError('Veuillez saisir votre email et votre mot de passe.');
      return;
    }

    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const signedInUser = await emailPasswordSignIn(trimmedEmail, loginPassword);
      onUserRefresh(signedInUser);
      setLoginPassword('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('auth/operation-not-allowed')) {
        setAuthError(
          'Activez le fournisseur « Email/Mot de passe » dans Firebase Authentication pour cet email.'
        );
      } else if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        setAuthError('Email ou mot de passe incorrect.');
      } else if (msg.includes('auth/too-many-requests')) {
        setAuthError('Trop de tentatives. Veuillez réessayer dans un moment.');
      } else {
        setAuthError(`Connexion impossible : ${msg}`);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      onTokenRefresh(result.accessToken);
      onUserRefresh(result.user);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setAuthError(`Connexion annulée ou impossible : ${msg}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSendVerification = async () => {
    setIsCheckingVerification(true);
    setVerificationNotice(null);
    try {
      await sendAdminVerificationEmail();
      setVerificationNotice(
        `Lien de vérification envoyé à ${user?.email}. Ouvrez le lien puis cliquez sur « J’ai vérifié mon email ».`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setVerificationNotice(`Envoi impossible : ${msg}`);
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleRefreshVerification = async () => {
    setIsCheckingVerification(true);
    setVerificationNotice(null);
    try {
      const updated = await reloadCurrentUser();
      onUserRefresh(updated);
      if (updated && !updated.emailVerified) {
        setVerificationNotice(
          'Email non encore vérifié. Cliquez sur le lien reçu dans votre boîte mail.'
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setVerificationNotice(`Actualisation impossible : ${msg}`);
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onTokenRefresh(null);
    onUserRefresh(null);
    onBack();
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
        text: 'Autorisation Gmail requise : cliquez sur "Autoriser Gmail" pour obtenir un jeton d’envoi actif.',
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

  return (
    <div className="px-5 pt-4 pb-6 space-y-5">
      <header className="relative flex items-center justify-center min-h-[44px]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour"
          className="absolute left-0 w-10 h-10 flex items-center justify-center text-white hover:text-[#FFB800] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-sm font-bold text-white">Espace Organisateur</h1>
      </header>

      {!authReady ? (
        <div className="bg-black/30 border border-white/12 rounded-2xl p-6 text-center text-xs text-slate-300">
          Vérification de la session...
        </div>
      ) : !user ? (
        <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#FFB800]">
              Rise Club · Admin
            </p>
            <h2 className="font-display text-2xl font-bold text-white">
              Connexion organisateur
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Connectez-vous pour gérer les réservations et envoyer les
              confirmations aux participants acceptés.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl bg-red-950/80 border border-red-400/50 p-3 text-xs text-red-100"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailPasswordLogin} className="space-y-3.5" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="adminEmail"
                className="block text-xs font-semibold text-slate-200"
              >
                Email administrateur
              </label>
              <input
                id="adminEmail"
                type="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={ORGANIZER_EMAIL}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adminPassword"
                className="block text-xs font-semibold text-slate-200"
              >
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id="adminPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-white/15 bg-[#0A0E3F]/60 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#FFB800] hover:bg-[#FFD000] active:scale-[0.98] transition-all text-[#050842] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{isLoggingIn ? 'Connexion...' : 'Se connecter'}</span>
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <div className="h-px flex-1 bg-white/10" />
            <span>ou</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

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
      ) : !isOrganizer ? (
        <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 space-y-4">
          <div className="flex items-start gap-3 text-[#FFB800]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">
                Accès organisateur refusé
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Le compte <strong>{user.email}</strong> n’est pas autorisé à
                consulter les réservations.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      ) : !isVerifiedOrganizer ? (
        <div className="bg-[#06070C] border border-white/12 rounded-3xl p-6 space-y-4">
          <div className="flex items-start gap-3 text-[#FFB800]">
            <Mail className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">
                Vérification de l’email requise
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Pour protéger les données des participants, confirmez l’adresse{' '}
                <strong>{user.email}</strong> avant d’accéder aux réservations.
              </p>
            </div>
          </div>

          {verificationNotice && (
            <div className="rounded-xl bg-[#0A0E3F]/80 border border-white/15 p-3 text-xs text-slate-200">
              {verificationNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isCheckingVerification}
              onClick={handleSendVerification}
              className="w-full min-h-[44px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Envoyer l’email de vérification</span>
            </button>

            <button
              type="button"
              disabled={isCheckingVerification}
              onClick={handleRefreshVerification}
              className="w-full min-h-[44px] px-4 py-2 rounded-full border border-white/20 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>J’ai vérifié mon email</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[40px] px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Déconnexion
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Action Toolbar */}
          <div className="bg-[#06070C] border border-white/12 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300 truncate">
                {user.email}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={reservations.length === 0}
                  aria-label="Exporter CSV"
                  className="min-h-[36px] px-3 rounded-lg bg-white text-[#050842] text-xs font-bold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Déconnexion"
                  className="min-h-[36px] px-2.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!accessToken && (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                className="w-full min-h-[42px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>Autoriser l’envoi Gmail</span>
              </button>
            )}

            {stats.acceptedUnsent.length > 0 && (
              <button
                type="button"
                onClick={() => setBatchModalOpen(true)}
                className="w-full min-h-[42px] px-4 py-2 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  Envoyer aux acceptés ({stats.acceptedUnsent.length})
                </span>
              </button>
            )}
          </div>

          {feedbackBanner && (
            <div
              role="status"
              className={`rounded-xl p-3 border flex items-center justify-between gap-2 text-xs ${
                feedbackBanner.type === 'success'
                  ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-100'
                  : 'bg-red-950/80 border-red-400/50 text-red-100'
              }`}
            >
              <span>{feedbackBanner.text}</span>
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Compact 4-Metric Row */}
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold font-mono-tabular text-white">
                {stats.total}
              </p>
              <span className="text-[10px] text-slate-300">Total</span>
            </div>
            <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold font-mono-tabular text-[#FFB800]">
                {stats.pending}
              </p>
              <span className="text-[10px] text-slate-300">Attente</span>
            </div>
            <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold font-mono-tabular text-emerald-300">
                {stats.accepted}
              </p>
              <span className="text-[10px] text-slate-300">Acceptées</span>
            </div>
            <div className="bg-black/30 border border-white/10 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold font-mono-tabular text-slate-400">
                {stats.declined}
              </p>
              <span className="text-[10px] text-slate-300">Refusées</span>
            </div>
          </div>

          {/* Search & Status Tabs */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Rechercher un nom ou email..."
                className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-white/12 bg-black/30 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-black/35 rounded-xl overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `Toutes (${stats.total})` },
                  { id: 'pending', label: `Attente (${stats.pending})` },
                  { id: 'accepted', label: `Acceptées (${stats.accepted})` },
                  { id: 'declined', label: `Refusées (${stats.declined})` },
                ] as { id: StatusFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#FFB800] text-[#050842]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reservations Cards */}
          {loadingList ? (
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 text-center text-xs text-slate-300">
              Chargement des réservations...
            </div>
          ) : filteredReservations.length === 0 ? (
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 text-center space-y-1">
              <p className="text-sm font-semibold text-white">
                Aucune réservation
              </p>
              <p className="text-xs text-slate-300">
                Les demandes soumises apparaîtront ici en temps réel.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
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
                    ? 'text-emerald-300'
                    : item.status === 'declined'
                    ? 'text-rose-300'
                    : 'text-[#FFB800]';

                return (
                  <article
                    key={item.id}
                    className="bg-[#06070C] border border-white/12 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-white truncate">
                          {item.fullName}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {item.affiliation}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${statusColor}`}
                      >
                        {statusText}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-[#FFB800] shrink-0" />
                        <a
                          href={`mailto:${item.email}`}
                          className="truncate hover:underline text-white"
                        >
                          {item.email}
                        </a>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-[#FFB800] shrink-0" />
                        <a
                          href={`tel:${item.phone}`}
                          className="font-mono-tabular hover:underline text-white"
                        >
                          {item.phone}
                        </a>
                      </div>
                    </div>

                    {item.message && (
                      <div className="bg-[#0A0E3F]/60 border border-white/10 rounded-xl p-2.5 text-xs text-slate-200 leading-relaxed">
                        {item.message}
                      </div>
                    )}

                    {item.emailSent && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Email envoyé via Gmail</span>
                      </div>
                    )}

                    <div className="border-t border-white/10 pt-3 flex flex-wrap items-center gap-1.5">
                      {item.status !== 'accepted' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(item, 'accepted')}
                          className="min-h-[40px] px-3 py-1.5 rounded-full bg-emerald-400 text-[#050842] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accepter</span>
                        </button>
                      )}

                      {item.status !== 'declined' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(item, 'declined')}
                          className="min-h-[40px] px-3 py-1.5 rounded-full border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Refuser</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openSingleEmailConfirmation(item)}
                        className="min-h-[40px] px-3 py-1.5 rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>{item.emailSent ? 'Renvoyer' : 'Email'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Supprimer ${item.fullName}`}
                        className="min-h-[40px] min-w-[40px] ml-auto rounded-full border border-white/15 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal: Single Gmail Send */}
      {singleEmailModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[#070B59] border border-white/20 text-white w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-white/30 rounded-full mx-auto sm:hidden" />
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold">
                Confirmer l’envoi via Gmail
              </h2>
              <p className="text-xs text-slate-300">
                À :{' '}
                <strong className="text-[#FFB800]">
                  {singleEmailModal.reservation.fullName} (
                  {singleEmailModal.reservation.email})
                </strong>
              </p>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={singleEmailModal.subject}
                onChange={(e) =>
                  setSingleEmailModal({
                    ...singleEmailModal,
                    subject: e.target.value,
                  })
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-white/20 bg-[#06070C] text-xs text-white"
              />
              <textarea
                rows={7}
                value={singleEmailModal.body}
                onChange={(e) =>
                  setSingleEmailModal({
                    ...singleEmailModal,
                    body: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-white/20 bg-[#06070C] text-xs text-white leading-relaxed"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={isSendingEmails}
                  onClick={() => setSingleEmailModal(null)}
                  className="flex-1 min-h-[44px] rounded-full border border-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={isSendingEmails}
                  onClick={confirmAndSendSingleEmail}
                  className="flex-1 min-h-[44px] rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingEmails ? 'Envoi...' : 'Via Gmail'}</span>
                </button>
              </div>

              <a
                href={`mailto:${singleEmailModal.reservation.email}?subject=${encodeURIComponent(
                  singleEmailModal.subject
                )}&body=${encodeURIComponent(singleEmailModal.body)}`}
                onClick={async () => {
                  try {
                    await updateDoc(
                      doc(db, 'reservations', singleEmailModal.reservation.id),
                      {
                        status: 'accepted',
                        emailSent: true,
                        emailSentAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                      }
                    );
                    setSingleEmailModal(null);
                  } catch {
                    // mailto still opens cleanly
                  }
                }}
                className="w-full min-h-[42px] rounded-full bg-white text-[#050842] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-100"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Ouvrir dans mon app Mail (Yahoo / Outlook)</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Batch Gmail Send */}
      {batchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[#070B59] border border-white/20 text-white w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[85dvh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-white/30 rounded-full mx-auto sm:hidden" />
            <h2 className="font-display text-2xl font-bold">
              Envoyer {stats.acceptedUnsent.length} email(s) ?
            </h2>
            <p className="text-xs text-slate-200">
              Un email de confirmation sera envoyé via votre Gmail aux
              participants acceptés suivants :
            </p>
            <ul className="bg-[#06070C] border border-white/12 rounded-xl divide-y divide-white/10 max-h-48 overflow-y-auto">
              {stats.acceptedUnsent.map((target) => (
                <li
                  key={target.id}
                  className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-semibold truncate">
                    {target.fullName}
                  </span>
                  <span className="text-slate-400 truncate">
                    {target.email}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setBatchModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-full border border-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={confirmAndSendBatchEmails}
                className="flex-1 min-h-[44px] rounded-full bg-[#FFB800] text-[#050842] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {isSendingEmails
                    ? 'Envoi...'
                    : `Confirmer (${stats.acceptedUnsent.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Delete */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[#070B59] border border-white/20 text-white w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
            <div className="w-10 h-1.5 bg-white/30 rounded-full mx-auto sm:hidden" />
            <h2 className="font-display text-2xl font-bold">
              Supprimer cette demande ?
            </h2>
            <p className="text-xs text-slate-200">
              La réservation de <strong>{deleteTarget.fullName}</strong> (
              {deleteTarget.email}) sera supprimée.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-full border border-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDeleteReservation}
                className="flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
