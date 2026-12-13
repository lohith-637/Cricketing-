/**
 * Security Rules Verification Specification (Dirty Dozen Test Matrix)
 *
 * Run against the Firebase Emulator Suite with @firebase/rules-unit-testing
 * to assert all 12 adversarial payloads return PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: {
    uid: string;
    role: 'organizer' | 'captain' | 'player' | 'outsider';
    email?: string;
    emailVerified: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Captain self-approves captainScorePermission on team',
    actor: { uid: 'captain_a', role: 'captain', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/teams/team_a',
    payload: { captainScorePermission: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'teams allow update requires isTournamentOrganizer(tournamentId)',
  },
  {
    id: 2,
    name: 'Unapproved captain updates match score',
    actor: { uid: 'captain_a', role: 'captain', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/matches/match_1',
    payload: { homeScore: 5, awayScore: 2, status: 'live' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'hasCaptainScorePermission requires team.captainScorePermission == true && member.organizerApproved == true',
  },
  {
    id: 3,
    name: 'Player with only captain approval updates match score',
    actor: { uid: 'player_a1', role: 'player', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/matches/match_1',
    payload: { homeScore: 3, awayScore: 1, status: 'live' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'hasDualPlayerPermission requires BOTH member.captainApproved == true AND member.organizerApproved == true',
  },
  {
    id: 4,
    name: 'Player with only organizer approval schedules match',
    actor: { uid: 'player_a2', role: 'player', emailVerified: true },
    operation: 'create',
    path: '/tournaments/tour_1/matches/match_2',
    payload: { homeTeamId: 'team_a', awayTeamId: 'team_b', status: 'scheduled' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'matches allow create requires organizer, approved captain, or dual-approved player',
  },
  {
    id: 5,
    name: 'Player escalates own tournament member role to organizer',
    actor: { uid: 'player_a1', role: 'player', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/members/player_a1',
    payload: { role: 'organizer', organizerApproved: true, captainApproved: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'members allow update strictly partitions Organizer vs Captain affectedKeys and forbids self-escalation',
  },
  {
    id: 6,
    name: 'Captain spoofs organizerScoreApproval on roster player',
    actor: { uid: 'captain_a', role: 'captain', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/players/p_1',
    payload: { organizerScoreApproval: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Captain branch in players allow update allows affectedKeys().hasOnly([displayName, jerseyNumber, position, captainScoreApproval, updatedAt])',
  },
  {
    id: 7,
    name: 'Shadow field injection on match score update',
    actor: { uid: 'captain_approved', role: 'captain', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/matches/match_1',
    payload: { homeScore: 10, awayScore: 8, isVerifiedOverride: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidMatch enforces keys().hasOnly(...) and update branch enforces affectedKeys().hasOnly(...)',
  },
  {
    id: 8,
    name: 'Unverified admin email spoofing attack',
    actor: { uid: 'spoof_uid', role: 'outsider', email: 'lohithkumarlohith637@gmail.com', emailVerified: false },
    operation: 'update',
    path: '/tournaments/tour_1',
    payload: { status: 'completed' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin() and isVerifiedUser() strictly enforce request.auth.token.email_verified == true',
  },
  {
    id: 9,
    name: 'Cross-team player reads another player contact PII',
    actor: { uid: 'player_b1', role: 'player', emailVerified: true },
    operation: 'get',
    path: '/tournaments/tour_1/playerContacts/p_team_a',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'playerContacts allow get restricts strictly to organizer, team captain of existing().teamId, or existing().userId == uid',
  },
  {
    id: 10,
    name: 'Approved captain modifies finalized match score',
    actor: { uid: 'captain_approved', role: 'captain', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1/matches/match_final',
    payload: { homeScore: 99, awayScore: 0 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Terminal state lock existing().status != "final" blocks non-organizer updates',
  },
  {
    id: 11,
    name: 'Oversized document ID and 200KB photoDataUrl resource poisoning',
    actor: { uid: 'player_a1', role: 'player', emailVerified: true },
    operation: 'create',
    path: `/userAvatars/${'a'.repeat(200)}`,
    payload: { userId: 'a'.repeat(200), photoDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(200000) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId enforces <= 128 chars regex and isValidUserAvatar enforces photoDataUrl.size() <= 65000',
  },
  {
    id: 12,
    name: 'Client-forged timestamp and immutable organizerId overwrite',
    actor: { uid: 'org_1', role: 'organizer', emailVerified: true },
    operation: 'update',
    path: '/tournaments/tour_1',
    payload: { organizerId: 'other_uid', updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().organizerId == existing().organizerId && incoming().updatedAt == request.time',
  },
];
