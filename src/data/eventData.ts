import { ProgramStep } from '../types';

export const ORGANIZER_EMAIL = 'rayanelmoattadide@yahoo.com';
export const ADMIN_EMAILS = [
  'rayanelmoattadide@yahoo.com',
  'jalalmajda178@gmail.com',
] as const;
export const PROGRAMME_PDF_PATH = '/assets/aistudio/PROGRAMME_2026-2027_m_471b3dcb.pdf';

// Validation constants synchronized verbatim with firebase-blueprint.json
export const VALIDATION_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMin: 5,
  emailMax: 150,
  emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phoneMin: 6,
  phoneMax: 30,
  affiliationMin: 2,
  affiliationMax: 120,
  messageMax: 600,
  adminNoteMax: 400,
} as const;

export const EVENT_INFO = {
  clubName: 'Rise Club',
  title: 'Prise de Parole en Public',
  subtitle: 'La prise de parole en public · Soft Skills',
  edition: '3ème Édition',
  date: 'Jeudi 31 Décembre 2026',
  time: '08h00 – 12h00',
  venue: 'Centre BTS Al Kendi',
  city: 'Casablanca',
  themeFrench: 'La communication à l’épreuve du vrai',
  themeArabic: 'التواصل ماشي غير هضرة',
  themeEnglish: 'Credibility is the Foundation of Trust',
} as const;

export const PROGRAMME_STEPS: ProgramStep[] = [
  {
    number: '01',
    title: 'Accueil',
    category: 'ouverture',
    summary: 'Accueil des participants, des invités et des candidats au Centre BTS Al Kendi.',
  },
  {
    number: '02',
    title: 'Cérémonie d’ouverture',
    category: 'ouverture',
    bullets: [
      'Allocution de bienvenue.',
      'Présentation de l’événement et de ses objectifs.',
    ],
  },
  {
    number: '03',
    title: 'Présentation du thème et de ses enjeux',
    category: 'ouverture',
    themeTriptych: {
      french: 'La communication à l’épreuve du vrai',
      arabic: 'التواصل ماشي غير هضرة',
      english: 'Credibility is the Foundation of Trust',
    },
  },
  {
    number: '04',
    title: 'Séquence inspirante',
    category: 'ouverture',
    bullets: [
      'Témoignages et retours d’expérience autour de la communication, de l’éloquence et de la confiance en soi.',
    ],
  },
  {
    number: '05',
    title: 'Première partie de la compétition',
    category: 'competition',
    bullets: ['Présentation des prestations des candidats.'],
  },
  {
    number: '06',
    title: 'Intermède théâtral',
    category: 'scene',
    sketchDetails: {
      title: 'Sketch : « L’influenceur aux mille visages »',
      theme: 'Les apparences et la crédibilité sur les réseaux sociaux.',
      synopsis:
        'Un étudiant joue le rôle d’un influenceur qui affiche une vie luxueuse sur les réseaux sociaux : voyages, restaurants, vêtements de marque… Dans la réalité, il emprunte les affaires de ses amis, simule ses voyages et n’a même pas de quoi payer son café ! Ses amis finissent par dévoiler ses contradictions devant ses abonnés.',
      message: 'L’image que l’on construit ne reflète pas toujours la réalité.',
    },
  },
  {
    number: '07',
    title: 'Deuxième partie de la compétition',
    category: 'competition',
    bullets: ['Poursuite des prestations oratoires.'],
  },
  {
    number: '08',
    title: 'Intermède musical',
    category: 'scene',
    summary: 'Pause artistique et musicale avant les échanges avec la salle.',
  },
  {
    number: '09',
    title: 'Séquence interactive',
    category: 'scene',
    bullets: ['Échange avec le public.'],
  },
  {
    number: '10',
    title: 'Délibération du jury',
    category: 'cloture',
    summary: 'Évaluation des prestations oratoires par les membres du jury.',
  },
  {
    number: '11',
    title: 'Remise des prix et des certificats de participation',
    category: 'cloture',
    summary: 'Distinction des lauréats et remise des attestations aux participants.',
  },
  {
    number: '12',
    title: 'Allocution de clôture et remerciements',
    category: 'cloture',
    summary: 'Mot de fin du Rise Club et remerciements aux encadrants, jury et partenaires.',
  },
  {
    number: '13',
    title: 'Photo souvenir et moment de convivialité',
    category: 'cloture',
    summary: 'Clôture conviviale et photo collective de la 3ème édition.',
  },
];
