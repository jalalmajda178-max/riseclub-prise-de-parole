import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  Link2,
  Mail,
  Send,
  ShieldOff,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { VALIDATION_LIMITS } from '../data/eventData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  buildScannerInviteEmailTemplate,
  sendEmailViaGmail,
} from '../services/gmailService';
import {
  buildScannerUrl,
  generateScannerToken,
  syncReservationsToTickets,
} from '../services/scannerService';
import { Reservation, ScannerInvite } from '../types';

interface ScannerShareManagerProps {
  adminEmail: string;
  accessToken: string | null;
  reservations: Reservation[];
}

export function ScannerShareManager({
  adminEmail,
  accessToken,
  reservations,
}: ScannerShareManagerProps) {
  const [invites, setInvites] = useState<ScannerInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [sendingToken, setSendingToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'scanner_invites'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ScannerInvite[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            token: d.id,
            email: String(data.email || ''),
            label: String(data.label || ''),
            active: Boolean(data.active),
            scanCount: Number(data.scanCount || 0),
            createdBy: String(data.createdBy || ''),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setInvites(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'scanner_invites');
      }
    );

    return unsubscribe;
  }, []);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const trimmedEmail = email.trim();
    const trimmedLabel = label.trim().slice(0, 80);

    if (
      trimmedEmail.length < VALIDATION_LIMITS.emailMin ||
      trimmedEmail.length > VALIDATION_LIMITS.emailMax ||
      !VALIDATION_LIMITS.emailPattern.test(trimmedEmail)
    ) {
      setNotice({
        type: 'error',
        text: 'Veuillez saisir une adresse email valide.',
      });
      return;
    }

    setCreating(true);
    try {
      // Ensure existing reservations are mirrored as non-PII tickets for door scanners
      if (reservations.length > 0) {
        await syncReservationsToTickets(reservations);
      }

      const token = generateScannerToken();
      await setDoc(doc(db, 'scanner_invites', token), {
        email: trimmedEmail,
        label: trimmedLabel,
        token,
        active: true,
        scanCount: 0,
        createdBy: adminEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const scanUrl = buildScannerUrl(token);

      if (accessToken) {
        const tpl = buildScannerInviteEmailTemplate({
          email: trimmedEmail,
          label: trimmedLabel,
          scanUrl,
        });
        try {
          await sendEmailViaGmail({
            accessToken,
            to: trimmedEmail,
            subject: tpl.subject,
            body: tpl.body,
          });
          setNotice({
            type: 'success',
            text: `Lien de scan créé et envoyé par Gmail à ${trimmedEmail}.`,
          });
        } catch {
          setNotice({
            type: 'success',
            text: 'Lien de scan créé ! Utilisez « Envoyer email » ou « Copier le lien » ci-dessous.',
          });
        }
      } else {
        setNotice({
          type: 'success',
          text: 'Lien de scan créé ! Envoyez-le par email ou copiez-le ci-dessous.',
        });
      }

      setEmail('');
      setLabel('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setNotice({
        type: 'error',
        text: `Création impossible : ${msg}`,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (token: string) => {
    const url = buildScannerUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 2200);
    } catch {
      setNotice({
        type: 'error',
        text: `Copiez manuellement ce lien : ${url}`,
      });
    }
  };

  const handleSendViaGmail = async (invite: ScannerInvite) => {
    if (!accessToken) return;
    setSendingToken(invite.token);
    setNotice(null);
    try {
      const tpl = buildScannerInviteEmailTemplate({
        email: invite.email,
        label: invite.label,
        scanUrl: buildScannerUrl(invite.token),
      });
      await sendEmailViaGmail({
        accessToken,
        to: invite.email,
        subject: tpl.subject,
        body: tpl.body,
      });
      setNotice({
        type: 'success',
        text: `Invitation renvoyée par Gmail à ${invite.email}.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setNotice({ type: 'error', text: msg });
    } finally {
      setSendingToken(null);
    }
  };

  const handleToggleActive = async (invite: ScannerInvite) => {
    try {
      await updateDoc(doc(db, 'scanner_invites', invite.token), {
        active: !invite.active,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `scanner_invites/${invite.token}`
      );
    }
  };

  const handleDelete = async (invite: ScannerInvite) => {
    try {
      await deleteDoc(doc(db, 'scanner_invites', invite.token));
      setNotice({
        type: 'success',
        text: `Accès de ${invite.email} supprimé.`,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `scanner_invites/${invite.token}`
      );
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const count = await syncReservationsToTickets(reservations);
      setNotice({
        type: 'success',
        text:
          count > 0
            ? `${count} billet(s) synchronisé(s) pour les scanners invités.`
            : 'Tous les billets sont déjà prêts pour le scan.',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setNotice({ type: 'error', text: `Synchronisation impossible : ${msg}` });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Create Shared Scanner Invite Form */}
      <form
        onSubmit={(e) => void handleCreateInvite(e)}
        className="bg-white rounded-3xl p-5 space-y-3.5 shadow-[0_10px_28px_rgba(26,29,61,0.08)]"
        noValidate
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#F25C69]" />
            <h2 className="text-sm font-bold text-[#1A1D3D]">
              Partager le scan sur un autre appareil
            </h2>
          </div>
          <p className="text-xs text-[#6B728E] leading-relaxed">
            Entrez l’email d’un membre de l’équipe pour générer un lien unique.
            Cette personne pourra <strong className="text-[#1A1D3D]">uniquement scanner les billets</strong>{' '}
            (sans voir la liste ni les emails des participants).
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="scannerInviteEmail"
            className="block text-xs font-bold text-[#1A1D3D]"
          >
            Email du membre *
          </label>
          <input
            id="scannerInviteEmail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="membre@exemple.com"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="scannerInviteLabel"
            className="block text-xs font-bold text-[#1A1D3D]"
          >
            Nom ou poste (optionnel)
          </label>
          <input
            id="scannerInviteLabel"
            type="text"
            maxLength={80}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ex. Sarah — Entrée principale"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E6F2] bg-[#F5F7FC] text-sm text-[#1A1D3D] placeholder:text-[#8E95AE] focus:outline-none focus:ring-2 focus:ring-[#F25C69] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={creating}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#F25C69] hover:bg-[#E34B59] active:scale-[0.98] transition-all text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-[0_8px_18px_rgba(242,92,105,0.28)]"
        >
          <Link2 className="w-4 h-4 shrink-0" />
          <span>
            {creating
              ? 'Création du lien...'
              : 'Créer le lien de scan & inviter'}
          </span>
        </button>

        {reservations.length > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleManualSync()}
            className="w-full min-h-[38px] text-[11px] text-[#6B728E] hover:text-[#1A1D3D] underline underline-offset-2 cursor-pointer disabled:opacity-50"
          >
            {syncing
              ? 'Synchronisation des billets...'
              : 'Synchroniser les anciens billets pour les scanners'}
          </button>
        )}
      </form>

      {notice && (
        <div
          role="status"
          className={`rounded-xl p-3 border text-xs ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Active Shared Scanners List */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B728E]">
          Appareils autorisés ({invites.length})
        </p>

        {loading ? (
          <div className="bg-white rounded-2xl p-5 text-center text-xs text-[#6B728E] shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
            Chargement des invitations...
          </div>
        ) : invites.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 text-center text-xs text-[#6B728E] shadow-[0_6px_18px_rgba(26,29,61,0.06)]">
            Aucun lien de scan partagé pour le moment.
          </div>
        ) : (
          <div className="space-y-2.5">
            {invites.map((invite) => {
              const scanUrl = buildScannerUrl(invite.token);
              const tpl = buildScannerInviteEmailTemplate({
                email: invite.email,
                label: invite.label,
                scanUrl,
              });
              const mailtoHref = `mailto:${encodeURIComponent(
                invite.email
              )}?subject=${encodeURIComponent(
                tpl.subject
              )}&body=${encodeURIComponent(tpl.body)}`;

              return (
                <article
                  key={invite.token}
                  className="bg-white rounded-2xl p-4 space-y-3 shadow-[0_6px_20px_rgba(26,29,61,0.06)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1A1D3D] truncate">
                        {invite.label || invite.email}
                      </p>
                      {invite.label && (
                        <p className="text-[11px] text-[#6B728E] truncate">
                          {invite.email}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        invite.active ? 'text-emerald-600' : 'text-[#F25C69]'
                      }`}
                    >
                      {invite.active ? 'Actif' : 'Révoqué'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#6B728E]">
                    <span>
                      Billets scannés :{' '}
                      <strong className="font-mono-tabular text-[#1A1D3D]">
                        {invite.scanCount}
                      </strong>
                    </span>
                    <span className="font-mono-tabular text-[#8E95AE]">
                      {invite.token.slice(0, 12)}…
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-[#E7EAF3] flex flex-wrap items-center gap-1.5">
                    <a
                      href={mailtoHref}
                      className="min-h-[38px] px-3 rounded-xl bg-[#F25C69] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#E34B59]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Envoyer email</span>
                    </a>

                    {accessToken && (
                      <button
                        type="button"
                        disabled={sendingToken === invite.token}
                        onClick={() => void handleSendViaGmail(invite)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#1A1D3D] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-3 h-3" />
                        <span>Gmail</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopy(invite.token)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] text-xs font-semibold text-[#1A1D3D] flex items-center gap-1.5 cursor-pointer hover:bg-slate-100"
                    >
                      {copiedToken === invite.token ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copier</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleActive(invite)}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#F5F7FC] border border-[#E2E6F2] text-[11px] font-semibold text-[#1A1D3D] flex items-center gap-1 cursor-pointer hover:bg-slate-100"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>{invite.active ? 'Révoquer' : 'Réactiver'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(invite)}
                      aria-label={`Supprimer l’accès de ${invite.email}`}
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
      </div>
    </div>
  );
}
