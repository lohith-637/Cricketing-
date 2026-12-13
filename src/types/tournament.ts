import type { Timestamp } from 'firebase/firestore';

export type MemberRole = 'organizer' | 'captain' | 'player';
export type PlayerRole = 'captain' | 'player';
export type MatchStatus = 'scheduled' | 'live' | 'final';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ApprovalRequestType = 'captain_score_update' | 'player_score_schedule';
export type AddedViaSource = 'manual' | 'contacts';

export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  JOIN_CODE_MIN: 4,
  JOIN_CODE_MAX: 24,
  JOIN_CODE_PATTERN: /^[A-Z0-9-]+$/,
  DISPLAY_NAME_MAX: 80,
  TOURNAMENT_NAME_MAX: 100,
  SPORT_MAX: 48,
  SEASON_MAX: 48,
  VENUE_MAX: 120,
  MATCH_VENUE_MAX: 100,
  TEAM_NAME_MAX: 80,
  TEAM_SHORT_CODE_MAX: 6,
  JERSEY_MAX: 8,
  POSITION_MAX: 40,
  EMAIL_MAX: 160,
  PHONE_MAX: 32,
  NOTE_MAX: 240,
  PHOTO_DATA_URL_MAX: 65000,
} as const;

export interface UserPublic {
  userId: string;
  displayName: string;
  hasAvatar: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivateProfile {
  userId: string;
  email: string;
  phone: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserMembership {
  userId: string;
  tournamentId: string;
  tournamentName: string;
  sport: string;
  role: MemberRole;
  teamId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Tournament {
  id: string;
  name: string;
  sport: string;
  season: string;
  venue: string;
  joinCode: string;
  organizerId: string;
  organizerName: string;
  status: 'active' | 'completed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TournamentMember {
  id: string;
  userId: string;
  tournamentId: string;
  displayName: string;
  role: MemberRole;
  teamId: string;
  captainApproved: boolean;
  organizerApproved: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Team {
  id: string;
  tournamentId: string;
  name: string;
  shortCode: string;
  captainUid: string;
  captainName: string;
  captainScorePermission: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Player {
  id: string;
  tournamentId: string;
  teamId: string;
  displayName: string;
  jerseyNumber: string;
  position: string;
  role: PlayerRole;
  userId: string;
  hasAvatar: boolean;
  captainScoreApproval: boolean;
  organizerScoreApproval: boolean;
  addedVia: AddedViaSource;
  addedByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PlayerContact {
  id: string;
  tournamentId: string;
  teamId: string;
  playerId: string;
  userId: string;
  email: string;
  phone: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PlayerAvatar {
  id: string;
  tournamentId: string;
  teamId: string;
  playerId: string;
  userId: string;
  photoDataUrl: string;
  updatedByUid: string;
  updatedAt: Timestamp;
}

export interface MatchRecord {
  id: string;
  tournamentId: string;
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  homeScore: number;
  awayScore: number;
  scheduledAt: string;
  venue: string;
  status: MatchStatus;
  lastUpdatedByUid: string;
  lastUpdatedByName: string;
  lastUpdatedByRole: MemberRole;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ApprovalRequest {
  id: string;
  tournamentId: string;
  teamId: string;
  teamName: string;
  playerId: string;
  requesterUid: string;
  requesterName: string;
  requesterRole: PlayerRole;
  requestType: ApprovalRequestType;
  note: string;
  captainApproved: boolean;
  organizerApproved: boolean;
  status: ApprovalStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ImportedContact {
  id: string;
  displayName: string;
  phone: string;
  email: string;
  selected: boolean;
  jerseyNumber: string;
  position: string;
  photoDataUrl?: string;
}
