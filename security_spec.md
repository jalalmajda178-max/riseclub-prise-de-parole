# Security Specification — Rise Club Event Reservations & Multi-Device QR Scanner

## 1. Data Invariants
1. **PII Isolation**: `/reservations/{reservationId}` contains attendee PII (`email`, `phone`, `fullName`). Public users, shared scanner devices, and non-admin signed-in users MUST NOT read (`get` or `list`), update, or delete any reservation document. Only verified organizer admins (`isAdmin()`) may access reservation records.
2. **Split Non-PII Ticket Collection**: `/tickets/{ticketId}` stores ONLY check-in essentials (`fullName`, `affiliation`, `status`, `checkedIn`, `checkedInAt`, `checkedInBy`, `createdAt`, `updatedAt`) with ZERO email or phone numbers. `allow list` is restricted exclusively to `isAdmin()`.
3. **State Integrity on Creation**: Publicly submitted reservations MUST start with `status == 'pending'`, `emailSent == false`, and `checkedIn == false` (if provided). Matching `/tickets/{ticketId}` creation MUST start with `status == 'pending'`, `checkedIn == false`, and atomically pair with `existsAfter(/reservations/{ticketId})`.
4. **Revocable Scan-Only Capability Tokens**: `/scanner_invites/{token}` uses cryptographically random 128-bit hex IDs (`^scn_[0-9a-f]{32}$`). Only verified admins can `list`, `create`, or `delete` invites, or toggle `active`. Active invite holders can ONLY check in an `accepted` ticket that has `checkedIn == false`, never modify `status`, `fullName`, or `affiliation`, and never overwrite an existing check-in.
5. **Strict Key & Size Enforcement**: Every document write is strictly bounded by `hasAll` + `hasOnly` (no shadow fields) and explicit string `.size()` limits.
6. **Immutable Audit Fields**: `createdAt` is pinned to `request.time` on creation and immutable on update. `updatedAt` is pinned to `request.time` on create and update. `checkedInAt` is pinned to `request.time`.
7. **Email Verification Gate**: Admin privilege via email (`riseclubalkendi@gmail.com`) strictly requires `request.auth.token.email_verified == true`.

## 2. Adversarial Payloads
1. **Self-Approval Injection**: Create reservation with `status: "accepted"`. -> Expected: `PERMISSION_DENIED`.
2. **Ghost/Shadow Field Injection**: Create reservation or ticket with extra field `isVip: true`. -> Expected: `PERMISSION_DENIED`.
3. **Spoofed Timestamp**: Create/update with client timestamp not equal to `request.time`. -> Expected: `PERMISSION_DENIED`.
4. **Unauthenticated PII Read**: Unauthenticated or scanner-only `list`/`get` on `/reservations`. -> Expected: `PERMISSION_DENIED`.
5. **Ticket Enumeration Scraping**: Non-admin executes `list` on `/tickets`. -> Expected: `PERMISSION_DENIED`.
6. **Scanner Invite Enumeration**: Non-admin executes `list` on `/scanner_invites`. -> Expected: `PERMISSION_DENIED`.
7. **Unverified Admin Email Spoof**: User with `email == 'riseclubalkendi@gmail.com'` and `email_verified == false` attempts `list` on `/reservations`. -> Expected: `PERMISSION_DENIED`.
8. **Revoked Scanner Token Check-In**: Volunteer tries to check in a ticket using a token with `active == false`. -> Expected: `PERMISSION_DENIED`.
9. **Check-In of Pending/Declined Ticket**: Scanner tries to check in a ticket with `status != 'accepted'`. -> Expected: `PERMISSION_DENIED`.
10. **Double Check-In Overwrite**: Scanner tries to overwrite a ticket where `checkedIn == true`. -> Expected: `PERMISSION_DENIED`.
11. **Scanner Status Escalation**: Scanner tries to change `ticket.status` from `'pending'` to `'accepted'`. -> Expected: `PERMISSION_DENIED`.
12. **Arbitrary Invite Count Tampering**: Volunteer tries to set `scanCount` to `999` instead of `existing().scanCount + 1`. -> Expected: `PERMISSION_DENIED`.
