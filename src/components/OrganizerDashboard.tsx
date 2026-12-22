import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Share2,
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
  buildGmailComposeUrl,
  sendEmailViaGmail,
} from '../services/gmailService';
import {
  formatCheckInTime,
  processTicketScanAsAdmin,
} from '../services/scannerService';
import { Reservation, ReservationStatus } from '../types';
import { CurvedHeader } from './CurvedHeader';
import { ScannerShareManager } from './ScannerShareManager';
import { TicketScanner } from './TicketScanner';

interface OrganizerDashboardProps {
  authReady: boolean;
  user: User | null;
  accessToken: string | null;
  onTokenRefresh: (token: string | null) => void;
  onUserRefresh: (user: User | null) => void;
  onBack: () => void;
}

type StatusFilter = 'all' | ReservationStatus;
type AdminSection = 'reservations' | 'scanner' | 'share';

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
  const [ticketCheckIns, setTicketCheckIns] = useState<
    Record<string, { checkedIn: boolean; checkedInAt?: unknown; checkedInBy?: string }>
  >({});
  const [adminSection, setAdminSection] = useState<AdminSection>('reservations');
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
            checkedIn: Boolean(data.checkedIn),
            checkedInAt: data.checkedInAt,
            checkedInBy: data.checkedInBy ? String(data.checkedInBy) : undefined,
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

    const ticketsQuery = query(collection(db, 'tickets'), limit(200));
    const unsubscribeTickets = onSnapshot(
      ticketsQuery,
      (snapshot) => {
        const nextMap: Record<
          string,
          { checkedIn: boolean; checkedInAt?: unknown; checkedInBy?: string }
        > = {};
        snapshot.docs.forEach((d) => {
          const data = d.data();
          if (data.checkedIn) {
            nextMap[d.id] = {
              checkedIn: true,
              checkedInAt: data.checkedInAt,
              checkedInBy: data.checkedInBy ? String(data.checkedInBy) : undefined,
            };
          }
        });
        setTicketCheckIns(nextMap);
      },
      () => {
        // Non-blocking fallback: reservation docs remain visible
      }
    );

    return () => {
      unsubscribe();
      unsubscribeTickets();
    };
  }, [authReady, user, isVerifiedOrganizer]);

  const mergedReservations = useMemo(() => {
    return reservations.map((r) => {
      const liveCheckIn = ticketCheckIns[r.id];
      if (liveCheckIn?.checkedIn) {
        return {
          ...r,
          checkedIn: true,
          checkedInAt: liveCheckIn.checkedInAt || r.checkedInAt,
          checkedInBy: liveCheckIn.checkedInBy || r.checkedInBy,
        };
      }
      return r;
    });
  }, [reservations, ticketCheckIns]);

  const stats = useMemo(() => {
    const total = mergedReservations.length;
    const pending = mergedReservations.filter((r) => r.status === 'pending').length;
    const accepted = mergedReservations.filter((r) => r.status === 'accepted').length;
    const declined = mergedReservations.filter((r) => r.status === 'declined').length;
    const checkedIn = mergedReservations.filter(
      (r) => r.status === 'accepted' && r.checkedIn
    ).length;
    const acceptedUnsent = mergedReservations.filter(
      (r) => r.status === 'accepted' && !r.emailSent
    );
    return { total, pending, accepted, declined, checkedIn, acceptedUnsent };
  }, [mergedReservations]);

  const filteredReservations = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return mergedReservations.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!term) return true;
      return (
        item.fullName.toLowerCase().includes(term) ||
        item.email.toLowerCase().includes(term) ||
        item.affiliation.toLowerCase().includes(term)
      );
    });
  }, [mergedReservations, statusFilter, searchTerm]);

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
          'Activez la méthode « E-mail/Mot de passe » dans Firebase Authentication puis créez le compte administrateur.'
        );
      } else if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        setAuthError('Email ou mot de passe incorrect.');
      } else if (msg.includes('auth/invalid-email')) {
        setAuthError('Adresse email invalide.');
      } else if (msg.includes('auth/too-many-requests')) {
        setAuthError('Trop de tentatives. Veuillez réessayer dans quelques minutes.');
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
      const batch = writeBatch(db);
      batch.update(doc(db, 'reservations', reservation.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'tickets', reservation.id),
        {
          fullName: reservation.fullName,
          affiliation: reservation.affiliation,
          status: nextStatus,
          checkedIn: Boolean(reservation.checkedIn),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();

      setFeedbackBanner({
        type: 'success',
        text:
          nextStatus === 'accepted'
            ? `${reservation.fullName} a été accepté(e). Vous pouvez maintenant lui envoyer son invitation par email.`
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

  const markReservationAcceptedAndSent = async (reservation: Reservation) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'reservations', reservation.id), {
        status: 'accepted',
        emailSent: true,
        emailSentAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'tickets', reservation.id),
        {
          fullName: reservation.fullName,
          affiliation: reservation.affiliation,
          status: 'accepted',
          checkedIn: Boolean(reservation.checkedIn),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      setFeedbackBanner({
        type: 'success',
        text: `Invitation acceptée et marquée comme envoyée pour ${reservation.fullName}.`,
      });
      setSingleEmailModal(null);
    } catch {
      // External mail link still opens cleanly
    }
  };

  const confirmAndSendSingleEmail = async () => {
    if (!singleEmailModal) return;
    const token = accessToken || getAccessToken();
    if (!token) {
      setFeedbackBanner({
        type: 'error',
        text: 'Autorisation Gmail requise pour l’envoi automatique : cliquez sur « Autoriser l’envoi Gmail » ou utilisez « Ouvrir dans Gmail (web) » depuis le bouton Email du participant.',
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
      await setDoc(
        doc(db, 'tickets', singleEmailModal.reservation.id),
        {
          fullName: singleEmailModal.reservation.fullName,
          affiliation: singleEmailModal.reservation.affiliation,
          status: 'accepted',
          checkedIn: Boolean(singleEmailModal.reservation.checkedIn),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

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
        text: 'Autorisation Gmail requise : cliquez sur « Autoriser l’envoi Gmail » ou envoyez chaque invitation via « Email → Ouvrir dans Gmail (web) ».',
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
      const batch = writeBatch(db);
      batch.delete(doc(db, 'reservations', deleteTarget.id));
      batch.delete(doc(db, 'tickets', deleteTarget.id));
      await batch.commit();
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
      'Filière',
      'Statut',
      'Entré(e)',
      'Email envoyé',
      'Message',
    ];
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = mergedReservations.map((r) =>
      [
        r.fullName,
        r.email,
        r.phone,
        r.affiliation,
        r.status,
        r.checkedIn ? 'Oui' : 'Non',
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
    <div className="bg-[#F5F7FC] min-h-full">
      <CurvedHeader
        title="Espace Organisateur"
        subtitle="Rise Club · Admin"
        leftAction={
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        }
        rightAction={
          isVerifiedOrganizer ? (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Déconnexion"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : undefined
        }
      >
        {isVerifiedOrganizer && (
          <div
            role="tablist"
            aria-label="Sections organisateur"
            className="grid grid-cols-3 gap-1 p-1 bg-[#252952] rounded-2xl"
          >
            {(
              [
                { id: 'reservations', label: 'Demandes', icon: ClipboardList },
                { id: 'scanner', label: 'Scanner', icon: QrCode },
                { id: 'share', label: 'Partager', icon: Share2 },
              ] as { id: AdminSection; label: string; icon: typeof QrCode }[]
            ).map((tab) => {
              const active = adminSection === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAdminSection(tab.id)}
                  className={`min-h-[40px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#12152E] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F25C69]' : ''}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </CurvedHeader>

      <div className="px-5 pb-6 space-y-4">
        {!authReady ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#6B728E] shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
            Vérification de la session...
          </div>
        ) : !user ? (
          <div className="bg-white rounded-3xl p-6 space-y-5 shadow-[0_12px_32px_rgba(26,29,61,0.08)]">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#F25C69]">
                Rise Club · Admin
              </p>
              <h2 className="text-2xl font-extrabold text-[#1A1D3D]">
                Connexion organisateur
              </h2>
              <p className="text-xs text-[#6B728E] leading-relaxed">
                Connectez-vous pour gérer les réservations et envoyer les
                confirmations aux participants acceptés.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleEmailPasswordLogin} className="space-y-3.5" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="adminEmail"
                  className="block text-xs font-bold text-[#1A1D3D]"
                >
                  Compte (email administrateur)
                </label>
                <input
                  id="adminEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder={ORGANIZER_EMAIL}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="adminPassword"
                  className="block text-xs font-bold text-[#1A1D3D]"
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
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? 'Masquer le mot de passe'
                        : 'Afficher le mot de passe'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#6B728E] hover:text-[#1A1D3D] cursor-pointer"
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
                className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-[0_10px_22px_rgba(242,92,105,0.3)]"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>{isLoggingIn ? 'Connexion...' : 'Se connecter'}</span>
              </button>
            </form>
          </div>
        ) : !isOrganizer ? (
          <div className="bg-white rounded-3xl p-6 space-y-4 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
            <div className="flex items-start gap-3 text-[#F25C69]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#1A1D3D]">
                  Accès organisateur refusé
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Le compte <strong className="text-[#1A1D3D]">{user.email}</strong> n’est pas autorisé à
                  consulter les réservations.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-[#1A1D3D] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Déconnexion</span>
            </button>
          </div>
        ) : !isVerifiedOrganizer ? (
          <div className="bg-white rounded-3xl p-6 space-y-4 shadow-[0_10px_28px_rgba(26,29,61,0.08)]">
            <div className="flex items-start gap-3 text-[#FFB020]">
              <Mail className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#1A1D3D]">
                  Vérification de l’email requise
                </h2>
                <p className="text-xs text-[#6B728E] leading-relaxed">
                  Pour protéger les données des participants, confirmez l’adresse{' '}
                  <strong className="text-[#1A1D3D]">{user.email}</strong> avant d’accéder aux réservations.
                </p>
              </div>
            </div>

            {verificationNotice && (
              <div className="rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] p-3 text-xs text-[#1A1D3D]">
                {verificationNotice}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isCheckingVerification}
                onClick={handleSendVerification}
                className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-[#F25C69] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Envoyer l’email de vérification</span>
              </button>

              <button
                type="button"
                disabled={isCheckingVerification}
                onClick={handleRefreshVerification}
                className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-[#1A1D3D] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>J’ai vérifié mon email</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[40px] px-4 py-2 text-xs text-[#6B728E] hover:text-[#1A1D3D] cursor-pointer"
              >
                Déconnexion
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {adminSection === 'scanner' ? (
              <TicketScanner
                headerMetric={
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white rounded-2xl p-3 text-center shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                      <p className="text-xl font-extrabold font-mono-tabular text-emerald-600">
                        {stats.checkedIn}
                      </p>
                      <span className="text-[11px] font-medium text-[#6B728E]">Entrés</span>
                    </div>
                    <div className="bg-white rounded-2xl p-3 text-center shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                      <p className="text-xl font-extrabold font-mono-tabular text-[#1A1D3D]">
                        {stats.accepted}
                      </p>
                      <span className="text-[11px] font-medium text-[#6B728E]">Acceptés</span>
                    </div>
                  </div>
                }
                onValidateTicket={(ticketId) =>
                  processTicketScanAsAdmin(ticketId, user.email || ORGANIZER_EMAIL)
                }
              />
            ) : adminSection === 'share' ? (
              <ScannerShareManager
                adminEmail={user.email || ORGANIZER_EMAIL}
                accessToken={accessToken}
                reservations={mergedReservations}
              />
            ) : (
              <>
                {/* Action Toolbar */}
                <div className="bg-white rounded-2xl p-4 space-y-3 shadow-[0_6px_20px_rgba(26,29,61,0.06)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#6B728E] truncate">
                      {user.email}
                    </span>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={reservations.length === 0}
                      aria-label="Exporter CSV"
                      className="min-h-[36px] px-3 rounded-xl bg-[#1A1D3D] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>

                  {!accessToken && (
                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={isLoggingIn}
                      className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-[#1A1D3D] text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-100 cursor-pointer"
                    >
                      <Mail className="w-4 h-4 text-[#F25C69]" />
                      <span>Autoriser l’envoi Gmail</span>
                    </button>
                  )}

                  {stats.acceptedUnsent.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBatchModalOpen(true)}
                      className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_16px_rgba(242,92,105,0.28)]"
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
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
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
                  <div className="bg-white rounded-2xl p-2.5 text-center shadow-[0_4px_14px_rgba(26,29,61,0.05)]">
                    <p className="text-lg font-extrabold font-mono-tabular text-[#1A1D3D]">
                      {stats.total}
                    </p>
                    <span className="text-[10px] font-medium text-[#6B728E]">Total</span>
                  </div>
                  <div className="bg-white rounded-2xl p-2.5 text-center shadow-[0_4px_14px_rgba(26,29,61,0.05)]">
                    <p className="text-lg font-extrabold font-mono-tabular text-[#E09200]">
                      {stats.pending}
                    </p>
                    <span className="text-[10px] font-medium text-[#6B728E]">Attente</span>
                  </div>
                  <div className="bg-white rounded-2xl p-2.5 text-center shadow-[0_4px_14px_rgba(26,29,61,0.05)]">
                    <p className="text-lg font-extrabold font-mono-tabular text-emerald-600">
                      {stats.accepted}
                    </p>
                    <span className="text-[10px] font-medium text-[#6B728E]">Acceptées</span>
                  </div>
                  <div className="bg-white rounded-2xl p-2.5 text-center shadow-[0_4px_14px_rgba(26,29,61,0.05)]">
                    <p className="text-lg font-extrabold font-mono-tabular text-[#F25C69]">
                      {stats.declined}
                    </p>
                    <span className="text-[10px] font-medium text-[#6B728E]">Refusées</span>
                  </div>
                </div>

                {/* Search & Status Tabs */}
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#6B728E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Rechercher un nom ou email..."
                      className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-2xl bg-white border border-[#E2E6F2] text-xs text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69]"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white rounded-2xl shadow-[0_4px_14px_rgba(26,29,61,0.04)] overflow-x-auto no-scrollbar">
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
                        className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === tab.id
                            ? 'bg-[#1A1D3D] text-white'
                            : 'text-[#6B728E] hover:text-[#1A1D3D]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reservations Cards */}
                {loadingList ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#6B728E] shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                    Chargement des réservations...
                  </div>
                ) : filteredReservations.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center space-y-1 shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
                    <p className="text-sm font-bold text-[#1A1D3D]">
                      Aucune réservation
                    </p>
                    <p className="text-xs text-[#6B728E]">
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
                          ? 'text-emerald-600'
                          : item.status === 'declined'
                          ? 'text-[#F25C69]'
                          : 'text-[#E09200]';

                      return (
                        <article
                          key={item.id}
                          className="bg-white rounded-2xl p-4 space-y-3 shadow-[0_6px_20px_rgba(26,29,61,0.06)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-[#1A1D3D] truncate">
                                {item.fullName}
                              </h3>
                              <p className="text-[11px] font-medium text-[#6B728E]">
                                {item.affiliation}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${statusColor}`}
                            >
                              {statusText}
                            </span>
                          </div>

                          <div className="space-y-1 text-xs text-[#555C77]">
                            <div className="flex items-center gap-2 min-w-0">
                              <Mail className="w-3.5 h-3.5 text-[#3B9EFF] shrink-0" />
                              <a
                                href={`mailto:${item.email}`}
                                className="truncate hover:underline text-[#1A1D3D]"
                              >
                                {item.email}
                              </a>
                            </div>
                            <div className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-[#F25C69] shrink-0" />
                              <a
                                href={`tel:${item.phone}`}
                                className="font-mono-tabular hover:underline text-[#1A1D3D]"
                              >
                                {item.phone}
                              </a>
                            </div>
                          </div>

                          {item.message && (
                            <div className="bg-[#F5F7FC] rounded-xl p-2.5 text-xs text-[#555C77] leading-relaxed">
                              {item.message}
                            </div>
                          )}

                          {item.checkedIn && (
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                              <QrCode className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Entré(e)
                                {formatCheckInTime(item.checkedInAt)
                                  ? ` à ${formatCheckInTime(item.checkedInAt)}`
                                  : ''}
                                {item.checkedInBy ? ` · ${item.checkedInBy}` : ''}
                              </span>
                            </div>
                          )}

                          {item.emailSent && (
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Email envoyé</span>
                            </div>
                          )}

                          <div className="border-t border-[#E7EAF3] pt-3 flex flex-wrap items-center gap-1.5">
                            {item.status !== 'accepted' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateStatus(item, 'accepted')}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-emerald-600"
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
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] text-[#1A1D3D] text-xs font-semibold flex items-center gap-1 cursor-pointer hover:bg-slate-100"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Refuser</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openSingleEmailConfirmation(item)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F25C69] text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-[#E34B59]"
                            >
                              <Send className="w-3 h-3" />
                              <span>{item.emailSent ? 'Renvoyer' : 'Email'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Supprimer ${item.fullName}`}
                              className="min-h-[38px] min-w-[38px] ml-auto rounded-xl bg-rose-50 text-[#F25C69] flex items-center justify-center cursor-pointer hover:bg-rose-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Modal: Single Gmail Send */}
      {singleEmailModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1A1D3D]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white text-[#1A1D3D] w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#1A1D3D]">
                Envoyer l’invitation
              </h2>
              <p className="text-xs text-[#6B728E]">
                À :{' '}
                <strong className="text-[#F25C69]">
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
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-xs text-[#1A1D3D]"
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
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-xs text-[#1A1D3D] leading-relaxed"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={isSendingEmails}
                  onClick={() => setSingleEmailModal(null)}
                  className="flex-1 min-h-[44px] rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={isSendingEmails}
                  onClick={confirmAndSendSingleEmail}
                  className="flex-1 min-h-[44px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingEmails ? 'Envoi...' : 'Via Gmail'}</span>
                </button>
              </div>

              <a
                href={buildGmailComposeUrl({
                  to: singleEmailModal.reservation.email,
                  subject: singleEmailModal.subject,
                  body: singleEmailModal.body,
                })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  markReservationAcceptedAndSent(singleEmailModal.reservation)
                }
                className="w-full min-h-[42px] rounded-2xl bg-[#1A1D3D] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#262A53]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ouvrir dans Gmail (web)</span>
              </a>

              <a
                href={`mailto:${singleEmailModal.reservation.email}?subject=${encodeURIComponent(
                  singleEmailModal.subject
                )}&body=${encodeURIComponent(singleEmailModal.body)}`}
                onClick={() =>
                  markReservationAcceptedAndSent(singleEmailModal.reservation)
                }
                className="w-full min-h-[40px] rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-[#1A1D3D] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Ouvrir dans mon app Mail</span>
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
          className="fixed inset-0 z-50 bg-[#1A1D3D]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white text-[#1A1D3D] w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[85dvh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <h2 className="text-xl font-extrabold text-[#1A1D3D]">
              Envoyer {stats.acceptedUnsent.length} email(s) ?
            </h2>
            <p className="text-xs text-[#6B728E]">
              Un email de confirmation sera envoyé via votre Gmail aux
              participants acceptés suivants :
            </p>
            <ul className="bg-[#F5F7FC] rounded-2xl divide-y divide-[#E7EAF3] max-h-48 overflow-y-auto">
              {stats.acceptedUnsent.map((target) => (
                <li
                  key={target.id}
                  className="px-3 py-2.5 text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-[#1A1D3D] truncate">
                    {target.fullName}
                  </span>
                  <span className="text-[#6B728E] truncate">
                    {target.email}
                  </span>
                </li>
              ))}
            </ul>

            {!accessToken && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 leading-relaxed">
                L’envoi groupé automatique nécessite d’autoriser Gmail. Sans
                autorisation OAuth, utilisez le bouton <strong>Email</strong>{' '}
                sur chaque participant puis <strong>Ouvrir dans Gmail (web)</strong>.
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={() => setBatchModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isSendingEmails}
                onClick={confirmAndSendBatchEmails}
                className="flex-1 min-h-[44px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
          className="fixed inset-0 z-50 bg-[#1A1D3D]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white text-[#1A1D3D] w-full max-w-[460px] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <h2 className="text-xl font-extrabold text-[#1A1D3D]">
              Supprimer cette demande ?
            </h2>
            <p className="text-xs text-[#6B728E]">
              La réservation de <strong className="text-[#1A1D3D]">{deleteTarget.fullName}</strong> (
              {deleteTarget.email}) sera supprimée.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-2xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDeleteReservation}
                className="flex-1 min-h-[44px] rounded-2xl bg-[#F25C69] text-white text-xs font-bold cursor-pointer"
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
