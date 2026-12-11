# Rise Club — Prise de Parole en Public (3ème Édition)

Application web mobile-first dédiée à la 3ème édition de l’événement **Prise de Parole en Public** organisé par le **Rise Club** au **Centre BTS Al Kendi · Casablanca** (Jeudi 31 Décembre 2026, 08h00 – 12h00).

## Fonctionnalités

- **Écran de bienvenue** : Présentation d’accueil lors de la première visite avec accès direct à l’événement et à la réservation.
- **Informations de l’événement** : Thème officiel (*« La communication à l’épreuve du vrai » / التواصل ماشي غير هضرة / Credibility is the Foundation of Trust*), date, horaire, lieu et temps forts.
- **Programme de la journée** : Déroulement complet en 13 séquences filtrables par catégorie, détails des interventions et accès à la plaquette PDF officielle.
- **Réservation de place** : Formulaire conçu pour téléphone permettant aux participants de s’inscrire pour assister à l’événement et d’envoyer un message à l’équipe organisatrice.
- **Espace Organisateur (Admin)** :
  - Connexion sécurisée via Google réservée à l’organisateur.
  - Réception en temps réel des demandes de réservation (avec recherche, filtres par statut et export CSV).
  - Acceptation ou refus des demandes.
  - Envoi direct des emails de confirmation aux personnes acceptées via Gmail (envoi individuel ou groupé avec fenêtre de confirmation).

## Technologies utilisées

- React 19, TypeScript & Vite
- Tailwind CSS
- Firebase Firestore & Firebase Authentication
- Gmail API (OAuth côté client)

## Installation et lancement en local

```bash
npm install
npm run dev
```

L’application démarre sur le port `3000`.

### Compilation et vérification

```bash
npm run lint
npm run build
```

## Configuration Firebase

- Les règles de sécurité Firestore sont définies dans `firestore.rules`.
- Le schéma de données est documenté dans `firebase-blueprint.json`.
- La configuration du projet Firebase est chargée depuis `firebase-applet-config.json`.
