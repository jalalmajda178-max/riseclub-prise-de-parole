# Security Specification — Rise Club Event Reservations

## 1. Data Invariants
1. **PII Isolation**: `/reservations/{reservationId}` contains attendee PII (`email`, `phone`, `fullName`). Public users and non-admin signed-in users MUST NOT read (`get` or `list`), update, or delete any reservation document. Only verified organizer admins (`isAdmin()`) may access reservation records.
2. **State Integrity on Creation**: Publicly submitted reservations MUST start with `status == 'pending'` and `emailSent == false`. Clients cannot self-approve or inject `adminNote` or `emailSentAt` on creation.
3. **Strict Key & Size Enforcement**: Every document write is strictly bounded by `hasAll` + `hasOnly` (no shadow fields) and explicit string `.size()` limits to prevent storage exhaustion.
4. **Immutable Audit Fields**: `createdAt` is pinned to `request.time` on creation and immutable on update. `updatedAt` is pinned to `request.time` on both create and update.
5. **Email Verification Gate**: Admin privilege via email (`rayanelmoatadide@yahoo.com`) strictly requires `request.auth.token.email_verified == true`.
6. **Public Metadata Isolation**: `/event_meta/public` contains only aggregate counts (`maxSeats`, `acceptedCount`, `reservationsOpen`, `updatedAt`) with zero PII, readable via `get` only.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approval Injection**: Create reservation with `status: "accepted"`. -> Expected: `PERMISSION_DENIED`.
2. **Ghost/Shadow Field Injection**: Create reservation with extra field `isVip: true`. -> Expected: `PERMISSION_DENIED`.
3. **Spoofed Timestamp on Create**: Create reservation with client `createdAt` not equal to `request.time`. -> Expected: `PERMISSION_DENIED`.
4. **Oversized Message Payload**: Create reservation with `message` length > 600 chars. -> Expected: `PERMISSION_DENIED`.
5. **Malformed ID Poisoning**: Create reservation at `/reservations/bad id with spaces!`. -> Expected: `PERMISSION_DENIED`.
6. **Unauthenticated PII Read**: Unauthenticated `get` or `list` on `/reservations`. -> Expected: `PERMISSION_DENIED`.
7. **Non-Admin Signed-In PII Scraping**: Authenticated non-admin user runs `list` on `/reservations`. -> Expected: `PERMISSION_DENIED`.
8. **Unverified Admin Email Spoof**: User with `email == 'rayanelmoatadide@yahoo.com'` and `email_verified == false` attempts `list` on `/reservations`. -> Expected: `PERMISSION_DENIED`.
9. **Unauthorized Reservation Update**: Non-admin user tries to update `status` to `"accepted"`. -> Expected: `PERMISSION_DENIED`.
10. **Immutable `createdAt` Tampering**: Admin attempts to modify `createdAt` during update. -> Expected: `PERMISSION_DENIED`.
11. **Admin Privilege Escalation**: Signed-in non-admin tries to write `/admins/{uid}`. -> Expected: `PERMISSION_DENIED`.
12. **Public Event Meta Tampering**: Non-admin tries to update `/event_meta/public` (`reservationsOpen: false`). -> Expected: `PERMISSION_DENIED`.
