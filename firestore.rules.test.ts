/**
 * Security Rules Specification Verification Matrix for Rise Club Event Reservations.
 * Maps each Dirty Dozen payload from security_spec.md to the enforcing Firestore rule gate.
 */
export const dirtyDozenMatrix = [
  { id: 1, name: 'Self-Approval Injection', path: '/reservations/res_001', gate: "data.status == 'pending'" },
  { id: 2, name: 'Ghost Field Injection', path: '/reservations/res_002', gate: 'hasOnly([...])' },
  { id: 3, name: 'Spoofed Timestamp', path: '/reservations/res_003', gate: 'data.createdAt == request.time' },
  { id: 4, name: 'Oversized Message', path: '/reservations/res_004', gate: 'data.message.size() <= 600' },
  { id: 5, name: 'ID Poisoning', path: '/reservations/bad id!', gate: 'isValidId(reservationId)' },
  { id: 6, name: 'Unauthenticated PII Read', path: '/reservations', gate: 'isAdmin()' },
  { id: 7, name: 'Non-Admin PII Scraping', path: '/reservations', gate: 'isAdmin()' },
  { id: 8, name: 'Unverified Email Spoof', path: '/reservations', gate: 'request.auth.token.email_verified == true' },
  { id: 9, name: 'Unauthorized Status Update', path: '/reservations/res_001', gate: 'isAdmin()' },
  { id: 10, name: 'Immutable createdAt Tamper', path: '/reservations/res_001', gate: 'incoming().createdAt == existing().createdAt' },
  { id: 11, name: 'Admin Privilege Escalation', path: '/admins/attacker', gate: 'allow write: if false' },
  { id: 12, name: 'Public Meta Tampering', path: '/event_meta/public', gate: 'isAdmin()' },
] as const;
