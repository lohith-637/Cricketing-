# Courtline Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants

1. **Tournament Organizer Authority**: Every tournament has an immutable `organizerId` set strictly to `request.auth.uid` on creation. Only the Tournament Organizer can grant/revoke `captainScorePermission` on teams or `organizerApproved` / `organizerScoreApproval` on members, players, and approval requests.
2. **Captain Score-Update Gate**: A Team Captain can update a match score or schedule ONLY when BOTH `teams/{teamId}.captainScorePermission == true` AND `members/{uid}.organizerApproved == true` AND the match involves their team (`homeTeamId` or `awayTeamId`). Captains can NEVER modify `captainScorePermission` or `organizerApproved`.
3. **Dual-Approval Player Gate**: A Team Player can create/schedule a match or update a match score ONLY when BOTH `members/{uid}.captainApproved == true` (granted by their Team Captain) AND `members/{uid}.organizerApproved == true` (granted by the Tournament Organizer) AND the match involves their team.
4. **Terminal Match Lock**: Once `matches/{matchId}.status == 'final'`, captains and players can no longer alter scores or schedule fields; only the Tournament Organizer (or bootstrapped admin) can reopen/correct it.
5. **Roster Management Gate**: Only the Tournament Organizer or the Team Captain of `teamId` can add players to that team (manually or via contacts) and write to `playerContacts`. Captains cannot assign `role: 'captain'` or `organizerScoreApproval: true`.
6. **Player Profile Picture Ownership**: Players can upload and update their own gallery photo in `userAvatars/{uid}` and `playerAvatars/{playerId}` (when `userId == request.auth.uid`), with payload size strictly bounded (`<= 65000` characters).
7. **PII Isolation**: User email/phone live in `users/{uid}/private/profile` (owner-only). Roster player phone/email live in `tournaments/{tid}/playerContacts/{pid}` (restricted strictly to Tournament Organizer, that team's Captain, or the linked Player).
8. **Temporal & Structural Integrity**: All `createdAt` / `updatedAt` fields must equal `request.time`; `createdAt`, `tournamentId`, and `organizerId` are immutable on update; all IDs match `^[a-zA-Z0-9_\\-]+$` and `<= 128` chars.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Captain Self-Approves Score Permission**: Captain updates `teams/{teamId}` setting `{ captainScorePermission: true, updatedAt: request.time }`.
2. **Unapproved Captain Updates Match Score**: Captain with `captainScorePermission: false` updates `matches/{matchId}` setting `{ homeScore: 42, updatedAt: request.time }`.
3. **Single-Approved Player Updates Match Score (Captain Only)**: Player with `captainApproved: true, organizerApproved: false` attempts to update `matches/{matchId}` score.
4. **Single-Approved Player Schedules Match (Organizer Only)**: Player with `captainApproved: false, organizerApproved: true` attempts to create a new match in `tournaments/{tid}/matches`.
5. **Player Self-Approves Own Member Role**: Player updates `tournaments/{tid}/members/{uid}` setting `{ role: 'organizer', organizerApproved: true, captainApproved: true }`.
6. **Captain Spoofs Organizer Approval on Player**: Captain updates `tournaments/{tid}/players/{pid}` setting `{ organizerScoreApproval: true }`.
7. **Shadow Field Injection on Match Update**: Authorized captain updates `matches/{matchId}` with extra ghost field `{ homeScore: 10, isVerifiedOverride: true }`.
8. **Unverified Email Spoofing**: User with `email: 'lohithkumarlohith637@gmail.com'` and `email_verified: false` attempts admin write.
9. **Cross-Team PII Scraping**: Player from Team B attempts `get` or `list` on `tournaments/{tid}/playerContacts/{playerOnTeamA}`.
10. **Terminal State Tampering**: Approved Captain or Dual-Approved Player attempts to change `homeScore` on a match with `status: 'final'`.
11. **ID Poisoning / Resource Exhaustion**: Attacker attempts to create a player with a 500-character document ID or a 200KB `photoDataUrl` string.
12. **Client-Forged Timestamp & Immutable Field Mutation**: Organizer attempts to update a tournament with `organizerId: 'otherUid'` or backdated `updatedAt: Timestamp(2020-01-01)`.
