import { ProgramStep } from '../types';

export const ORGANIZER_EMAIL = 'riseclubalkendi@gmail.com';
export const ADMIN_EMAILS = ['riseclubalkendi@gmail.com'] as const;
export const PROGRAMME_PDF_PATH =
  '/assets/aistudio/Red_and_Beige_Elegant_Dinner_Party_Invitation_6e29c304.png';

export const FILIERE_OPTIONS = [
  '1DAI1',
  '1DAI2',
  '1DIA',
  '1CG1',
  '1CG2',
  '2DAI1',
  '2DAI2',
  '2DIA',
  '2CG1',
  '2CG2',
] as const;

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
  subtitle: 'SOFT SKILLS · La prise de parole en public',
  edition: '3ème Édition',
  date: '31 Décembre 2026',
  time: '08h00 – 12h00',
  venue: 'Centre BTS Al Kendi',
  room: 'Salle de Conférence',
  city: 'Casablanca',
  themeFrench: 'La communication à l’épreuve du vrai',
  themeArabic: 'التواصل ماشي غير هضرة',
  themeEnglish: 'Credibility Is the Foundation of Trust',
} as const;

export const PROGRAMME_STEPS: ProgramStep[] = [
  {
    number: '01',
    title: 'Accueil des participants',
    category: 'ouverture',
    summary: 'Accueil du public, des candidats et des membres du jury.',
  },
  {
    number: '02',
    title: 'Ouverture officielle',
    category: 'ouverture',
    bullets: [
      'Récitation de versets du Saint Coran.',
      'Hymne national.',
    ],
  },
  {
    number: '03',
    title: 'Cérémonie d’ouverture',
    category: 'ouverture',
    bullets: [
      'Allocution de bienvenue.',
      'Présentation de l’événement et de ses objectifs.',
    ],
  },
  {
    number: '04',
    title: 'Présentation du thème et de ses enjeux',
    category: 'ouverture',
    themeTriptych: {
      french: 'La communication à l’épreuve du vrai',
      arabic: 'التواصل ماشي غير هضرة',
      english: 'Credibility Is the Foundation of Trust',
    },
  },
  {
    number: '05',
    title: 'Séquence inspirante',
    category: 'ouverture',
    summary:
      'Témoignages et retours d’expérience sur la communication, l’éloquence et la confiance en soi.',
  },
  {
    number: '06',
    title: 'Compétition – première partie',
    category: 'competition',
    summary: 'Prestations des candidats.',
  },
  {
    number: '07',
    title: 'Intermède théâtral',
    category: 'scene',
    sketchDetails: {
      title: 'Sketch : « L’influenceur aux mille visages ».',
      theme: 'les apparences et la crédibilité sur les réseaux sociaux.',
      message:
        'Au-delà du rire, un message : l’image que l’on construit ne reflète pas toujours la réalité.',
    },
  },
  {
    number: '08',
    title: 'Compétition – deuxième partie',
    category: 'competition',
    summary: 'Suite des prestations des candidats.',
  },
  {
    number: '09',
    title: 'Intermède musical',
    category: 'scene',
    summary: 'Chansons interprétées par l’étudiante Hiba FADLI.',
  },
  {
    number: '10',
    title: 'Séquence interactive',
    category: 'scene',
    summary: 'Échange avec le public.',
  },
  {
    number: '11',
    title: 'Délibération du jury',
    category: 'cloture',
    summary: 'Pause musicale suivie de l’annonce des résultats.',
  },
  {
    number: '12',
    title: 'Remise des prix et des certificats',
    category: 'cloture',
    summary:
      'Remise des prix aux lauréats et des certificats de participation à l’ensemble des candidats.',
  },
  {
    number: '13',
    title: 'Allocution de clôture',
    category: 'cloture',
    summary: 'Mot de clôture et remerciements.',
  },
  {
    number: '14',
    title: 'Photo souvenir et moment de convivialité',
    category: 'cloture',
    summary: 'Photo de groupe, puis temps de partage et de rencontre.',
  },
];
