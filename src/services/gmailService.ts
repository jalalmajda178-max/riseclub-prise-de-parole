import { EVENT_INFO } from '../data/eventData';
import { Reservation } from '../types';

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeSubject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export function buildAcceptanceEmailTemplate(reservation: Reservation): {
  subject: string;
  body: string;
} {
  const subject = `Confirmation d'inscription — ${EVENT_INFO.clubName} (${EVENT_INFO.edition})`;

  const body = [
    `Bonjour ${reservation.fullName},`,
    '',
    `Nous avons le plaisir de vous informer que votre réservation pour assister à l'événement "${EVENT_INFO.title} — ${EVENT_INFO.edition}" organisé par le ${EVENT_INFO.clubName} a été ACCEPTÉE.`,
    '',
    'Détails de votre invitation :',
    `- Date : ${EVENT_INFO.date}`,
    `- Horaire : ${EVENT_INFO.time}`,
    `- Lieu : ${EVENT_INFO.room}, ${EVENT_INFO.venue}, ${EVENT_INFO.city}`,
    `- Thème : "${EVENT_INFO.themeFrench}"`,
    '',
    'Merci de vous présenter 15 minutes avant le début de l’accueil (à partir de 07h45).',
    '',
    'À très bientôt,',
    `L'équipe ${EVENT_INFO.clubName} · ${EVENT_INFO.venue}`,
  ].join('\n');

  return { subject, body };
}

export async function sendEmailViaGmail(params: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
}): Promise<void> {
  const { accessToken, to, subject, body } = params;

  const mimeLines = [
    `To: ${to}`,
    `Subject: ${encodeMimeSubject(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
  ];

  const rawMessage = encodeBase64Url(mimeLines.join('\r\n'));

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawMessage }),
    }
  );

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}));
    const message =
      errorPayload?.error?.message ||
      `Erreur Gmail (${response.status}). Veuillez vous reconnecter avec Gmail.`;
    throw new Error(message);
  }
}
