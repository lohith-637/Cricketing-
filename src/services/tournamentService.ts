import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AddedViaSource,
  ApprovalRequest,
  MatchStatus,
  MemberRole,
  PlayerRole,
  SCHEMA_LIMITS,
  Team,
} from '../types/tournament';

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const raw = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, SCHEMA_LIMITS.ID_MAX);
}

function makeJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `CTL-${part}`;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/profile`;

  try {
    const publicRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users', user.uid, 'private', 'profile');
    const [publicSnap, privateSnap] = await Promise.all([
      getDoc(publicRef),
      getDoc(privateRef),
    ]);

    if (!publicSnap.exists() || !privateSnap.exists()) {
      const displayName = clip(
        user.displayName || user.email?.split('@')[0] || 'Tournament Member',
        SCHEMA_LIMITS.DISPLAY_NAME_MAX
      );
      const batch = writeBatch(db);
      const now = serverTimestamp();

      if (!publicSnap.exists()) {
        batch.set(publicRef, {
          userId: user.uid,
          displayName,
          hasAvatar: false,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (!privateSnap.exists()) {
        batch.set(privateRef, {
          userId: user.uid,
          email: clip(user.email || '', SCHEMA_LIMITS.EMAIL_MAX),
          phone: '',
          createdAt: now,
          updatedAt: now,
        });
      }

      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function updateUserDetails(
  uid: string,
  displayName: string,
  phone: string,
  email: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const publicRef = doc(db, 'users', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'profile');
    const [publicSnap, privateSnap] = await Promise.all([
      getDoc(publicRef),
      getDoc(privateRef),
    ]);

    const batch = writeBatch(db);
    const now = serverTimestamp();
    const cleanName = clip(displayName || 'Player', SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    const cleanEmail = clip(email, SCHEMA_LIMITS.EMAIL_MAX);
    const cleanPhone = clip(phone, SCHEMA_LIMITS.PHONE_MAX);

    if (publicSnap.exists()) {
      batch.update(publicRef, {
        displayName: cleanName,
        updatedAt: now,
      });
    } else {
      batch.set(publicRef, {
        userId: uid,
        displayName: cleanName,
        hasAvatar: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (privateSnap.exists()) {
      batch.update(privateRef, {
        email: cleanEmail,
        phone: cleanPhone,
        updatedAt: now,
      });
    } else {
      batch.set(privateRef, {
        userId: uid,
        email: cleanEmail,
        phone: cleanPhone,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadUserGalleryAvatar(
  uid: string,
  photoDataUrl: string,
  linkedPlayerRefs?: Array<{ tournamentId: string; playerId: string; teamId: string }>
): Promise<void> {
  const path = `userAvatars/${uid}`;
  if (photoDataUrl.length > SCHEMA_LIMITS.PHOTO_DATA_URL_MAX) {
    throw new Error('Processed photo exceeds maximum allowed size.');
  }

  try {
    const now = serverTimestamp();
    const avatarRef = doc(db, 'userAvatars', uid);
    const existingAvatar = await getDoc(avatarRef);

    const batch = writeBatch(db);
    if (existingAvatar.exists()) {
      batch.update(avatarRef, {
        photoDataUrl,
        updatedAt: now,
      });
    } else {
      batch.set(avatarRef, {
        userId: uid,
        photoDataUrl,
        updatedAt: now,
      });
    }

    batch.update(doc(db, 'users', uid), {
      hasAvatar: true,
      updatedAt: now,
    });

    if (linkedPlayerRefs && linkedPlayerRefs.length > 0) {
      for (const link of linkedPlayerRefs) {
        const pAvatarRef = doc(db, 'tournaments', link.tournamentId, 'playerAvatars', link.playerId);
        const pSnap = await getDoc(pAvatarRef);
        if (pSnap.exists()) {
          batch.update(pAvatarRef, {
            photoDataUrl,
            updatedByUid: uid,
            updatedAt: now,
          });
        } else {
          batch.set(pAvatarRef, {
            tournamentId: link.tournamentId,
            teamId: link.teamId,
            playerId: link.playerId,
            userId: uid,
            photoDataUrl,
            updatedByUid: uid,
            updatedAt: now,
          });
        }
        batch.update(doc(db, 'tournaments', link.tournamentId, 'players', link.playerId), {
          hasAvatar: true,
          updatedAt: now,
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadRosterPlayerAvatar(params: {
  tournamentId: string;
  teamId: string;
  playerId: string;
  playerUserId: string;
  actorUid: string;
  photoDataUrl: string;
}): Promise<void> {
  const { tournamentId, teamId, playerId, playerUserId, actorUid, photoDataUrl } = params;
  const path = `tournaments/${tournamentId}/playerAvatars/${playerId}`;
  if (photoDataUrl.length > SCHEMA_LIMITS.PHOTO_DATA_URL_MAX) {
    throw new Error('Processed photo exceeds maximum allowed size.');
  }

  try {
    const now = serverTimestamp();
    const avatarRef = doc(db, 'tournaments', tournamentId, 'playerAvatars', playerId);
    const existing = await getDoc(avatarRef);
    const batch = writeBatch(db);

    if (existing.exists()) {
      batch.update(avatarRef, {
        photoDataUrl,
        updatedByUid: actorUid,
        updatedAt: now,
      });
    } else {
      batch.set(avatarRef, {
        tournamentId,
        teamId,
        playerId,
        userId: playerUserId,
        photoDataUrl,
        updatedByUid: actorUid,
        updatedAt: now,
      });
    }

    batch.update(doc(db, 'tournaments', tournamentId, 'players', playerId), {
      hasAvatar: true,
      updatedAt: now,
    });

    // If the player is updating their own linked card, also sync their global userAvatar
    if (playerUserId && playerUserId === actorUid) {
      const uAvatarRef = doc(db, 'userAvatars', actorUid);
      const uSnap = await getDoc(uAvatarRef);
      if (uSnap.exists()) {
        batch.update(uAvatarRef, { photoDataUrl, updatedAt: now });
      } else {
        batch.set(uAvatarRef, { userId: actorUid, photoDataUrl, updatedAt: now });
      }
      batch.update(doc(db, 'users', actorUid), { hasAvatar: true, updatedAt: now });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createTournament(params: {
  user: User;
  name: string;
  sport: string;
  season: string;
  venue: string;
}): Promise<string> {
  const tournamentId = makeDocId('trn');
  const joinCode = makeJoinCode();
  const path = `tournaments/${tournamentId}`;

  const cleanName = clip(params.name, SCHEMA_LIMITS.TOURNAMENT_NAME_MAX);
  const cleanSport = clip(params.sport, SCHEMA_LIMITS.SPORT_MAX);
  const cleanSeason = clip(params.season || '2026', SCHEMA_LIMITS.SEASON_MAX);
  const cleanVenue = clip(params.venue || 'Main Arena', SCHEMA_LIMITS.VENUE_MAX);
  const organizerName = clip(
    params.user.displayName || params.user.email?.split('@')[0] || 'Organizer',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX
  );

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'tournaments', tournamentId), {
      name: cleanName,
      sport: cleanSport,
      season: cleanSeason,
      venue: cleanVenue,
      joinCode,
      organizerId: params.user.uid,
      organizerName,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'joinCodes', joinCode), {
      code: joinCode,
      tournamentId,
      tournamentName: cleanName,
      sport: cleanSport,
      organizerId: params.user.uid,
      createdAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'members', params.user.uid), {
      userId: params.user.uid,
      tournamentId,
      displayName: organizerName,
      role: 'organizer',
      teamId: '',
      captainApproved: true,
      organizerApproved: true,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'users', params.user.uid, 'memberships', tournamentId), {
      userId: params.user.uid,
      tournamentId,
      tournamentName: cleanName,
      sport: cleanSport,
      role: 'organizer',
      teamId: '',
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
    return tournamentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Seeds a compact starter tournament (<= 10 docs total) ONLY upon explicit user button click.
 */
export async function seedSampleTournament(user: User): Promise<string> {
  const tournamentId = makeDocId('trn');
  const joinCode = makeJoinCode();
  const teamAId = makeDocId('team');
  const teamBId = makeDocId('team');
  const match1Id = makeDocId('match');
  const player1Id = makeDocId('plr');
  const player2Id = makeDocId('plr');
  const organizerName = clip(
    user.displayName || user.email?.split('@')[0] || 'Tournament Organizer',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX
  );

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'tournaments', tournamentId), {
      name: 'Metro Invitational Cup',
      sport: 'Basketball',
      season: 'Winter 2026',
      venue: 'City Arena Court 1',
      joinCode,
      organizerId: user.uid,
      organizerName,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'joinCodes', joinCode), {
      code: joinCode,
      tournamentId,
      tournamentName: 'Metro Invitational Cup',
      sport: 'Basketball',
      organizerId: user.uid,
      createdAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'members', user.uid), {
      userId: user.uid,
      tournamentId,
      displayName: organizerName,
      role: 'organizer',
      teamId: teamAId,
      captainApproved: true,
      organizerApproved: true,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'users', user.uid, 'memberships', tournamentId), {
      userId: user.uid,
      tournamentId,
      tournamentName: 'Metro Invitational Cup',
      sport: 'Basketball',
      role: 'organizer',
      teamId: teamAId,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'teams', teamAId), {
      tournamentId,
      name: 'Northside Hawks',
      shortCode: 'NSH',
      captainUid: user.uid,
      captainName: organizerName,
      captainScorePermission: false,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'teams', teamBId), {
      tournamentId,
      name: 'Harbor Rovers',
      shortCode: 'HBR',
      captainUid: '',
      captainName: 'Unassigned',
      captainScorePermission: false,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'players', player1Id), {
      tournamentId,
      teamId: teamAId,
      displayName: organizerName,
      jerseyNumber: '10',
      position: 'Point Guard',
      role: 'captain',
      userId: user.uid,
      hasAvatar: false,
      captainScoreApproval: true,
      organizerScoreApproval: true,
      addedVia: 'manual',
      addedByUid: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'players', player2Id), {
      tournamentId,
      teamId: teamBId,
      displayName: 'Jordan Ellis',
      jerseyNumber: '23',
      position: 'Forward',
      role: 'player',
      userId: '',
      hasAvatar: false,
      captainScoreApproval: false,
      organizerScoreApproval: false,
      addedVia: 'manual',
      addedByUid: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', tournamentId, 'matches', match1Id), {
      tournamentId,
      homeTeamId: teamAId,
      homeTeamName: 'Northside Hawks',
      awayTeamId: teamBId,
      awayTeamName: 'Harbor Rovers',
      homeScore: 44,
      awayScore: 39,
      scheduledAt: '2026-12-14T18:30',
      venue: 'City Arena Court 1',
      status: 'live',
      lastUpdatedByUid: user.uid,
      lastUpdatedByName: organizerName,
      lastUpdatedByRole: 'organizer',
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
    return tournamentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${tournamentId}`);
  }
}

export async function joinTournamentByCode(user: User, rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase();
  if (!SCHEMA_LIMITS.JOIN_CODE_PATTERN.test(code) || code.length < SCHEMA_LIMITS.JOIN_CODE_MIN) {
    throw new Error('Enter a valid join code (letters, numbers, and hyphens).');
  }

  const codePath = `joinCodes/${code}`;
  try {
    const codeSnap = await getDoc(doc(db, 'joinCodes', code));
    if (!codeSnap.exists()) {
      throw new Error('No tournament matches that join code.');
    }

    const codeData = codeSnap.data() as {
      tournamentId: string;
      tournamentName: string;
      sport: string;
    };

    const existingMember = await getDoc(
      doc(db, 'tournaments', codeData.tournamentId, 'members', user.uid)
    );
    if (existingMember.exists()) {
      return codeData.tournamentId;
    }

    const displayName = clip(
      user.displayName || user.email?.split('@')[0] || 'Team Player',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    );

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'tournaments', codeData.tournamentId, 'members', user.uid), {
      userId: user.uid,
      tournamentId: codeData.tournamentId,
      displayName,
      role: 'player',
      teamId: '',
      captainApproved: false,
      organizerApproved: false,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'users', user.uid, 'memberships', codeData.tournamentId), {
      userId: user.uid,
      tournamentId: codeData.tournamentId,
      tournamentName: clip(codeData.tournamentName, SCHEMA_LIMITS.TOURNAMENT_NAME_MAX),
      sport: clip(codeData.sport, SCHEMA_LIMITS.SPORT_MAX),
      role: 'player',
      teamId: '',
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
    return codeData.tournamentId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('No tournament matches')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, codePath);
  }
}

export async function createTeam(params: {
  tournamentId: string;
  name: string;
  shortCode: string;
  captainUid?: string;
  captainName?: string;
}): Promise<string> {
  const teamId = makeDocId('team');
  const path = `tournaments/${params.tournamentId}/teams/${teamId}`;

  try {
    const now = serverTimestamp();
    await setDoc(doc(db, 'tournaments', params.tournamentId, 'teams', teamId), {
      tournamentId: params.tournamentId,
      name: clip(params.name, SCHEMA_LIMITS.TEAM_NAME_MAX),
      shortCode: clip(params.shortCode.toUpperCase() || params.name.slice(0, 3).toUpperCase(), SCHEMA_LIMITS.TEAM_SHORT_CODE_MAX),
      captainUid: params.captainUid ? clip(params.captainUid, SCHEMA_LIMITS.ID_MAX) : '',
      captainName: clip(params.captainName || 'Unassigned', SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      captainScorePermission: false,
      createdAt: now,
      updatedAt: now,
    });
    return teamId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setTeamCaptainPermission(params: {
  tournamentId: string;
  team: Team;
  granted: boolean;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/teams/${params.team.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'tournaments', params.tournamentId, 'teams', params.team.id), {
      captainScorePermission: params.granted,
      updatedAt: now,
    });
    if (params.team.captainUid) {
      batch.update(doc(db, 'tournaments', params.tournamentId, 'members', params.team.captainUid), {
        organizerApproved: params.granted,
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignTeamCaptain(params: {
  tournamentId: string;
  teamId: string;
  captainUid: string;
  captainName: string;
  isOrganizerSelf?: boolean;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/teams/${params.teamId}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'tournaments', params.tournamentId, 'teams', params.teamId), {
      captainUid: params.captainUid,
      captainName: clip(params.captainName || 'Unassigned', SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      captainScorePermission: false,
      updatedAt: now,
    });
    if (params.captainUid && !params.isOrganizerSelf) {
      batch.update(doc(db, 'tournaments', params.tournamentId, 'members', params.captainUid), {
        role: 'captain',
        teamId: params.teamId,
        organizerApproved: false,
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addPlayersBatch(params: {
  tournamentId: string;
  teamId: string;
  actorUid: string;
  addedVia: AddedViaSource;
  players: Array<{
    displayName: string;
    jerseyNumber: string;
    position: string;
    role: PlayerRole;
    email: string;
    phone: string;
    userId?: string;
    photoDataUrl?: string;
  }>;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/players`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const entry of params.players) {
      const playerId = makeDocId('plr');
      const hasPhoto = Boolean(
        entry.photoDataUrl &&
          entry.photoDataUrl.length >= 20 &&
          entry.photoDataUrl.length <= SCHEMA_LIMITS.PHOTO_DATA_URL_MAX
      );
      const linkedUid = entry.userId ? clip(entry.userId, SCHEMA_LIMITS.ID_MAX) : '';

      batch.set(doc(db, 'tournaments', params.tournamentId, 'players', playerId), {
        tournamentId: params.tournamentId,
        teamId: params.teamId,
        displayName: clip(entry.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        jerseyNumber: clip(entry.jerseyNumber, SCHEMA_LIMITS.JERSEY_MAX),
        position: clip(entry.position, SCHEMA_LIMITS.POSITION_MAX),
        role: entry.role,
        userId: linkedUid,
        hasAvatar: hasPhoto,
        captainScoreApproval: false,
        organizerScoreApproval: false,
        addedVia: params.addedVia,
        addedByUid: params.actorUid,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'tournaments', params.tournamentId, 'playerContacts', playerId), {
        tournamentId: params.tournamentId,
        teamId: params.teamId,
        playerId,
        userId: linkedUid,
        email: clip(entry.email, SCHEMA_LIMITS.EMAIL_MAX),
        phone: clip(entry.phone, SCHEMA_LIMITS.PHONE_MAX),
        createdAt: now,
        updatedAt: now,
      });

      if (hasPhoto && entry.photoDataUrl) {
        batch.set(doc(db, 'tournaments', params.tournamentId, 'playerAvatars', playerId), {
          tournamentId: params.tournamentId,
          teamId: params.teamId,
          playerId,
          userId: linkedUid,
          photoDataUrl: entry.photoDataUrl,
          updatedByUid: params.actorUid,
          updatedAt: now,
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removePlayer(tournamentId: string, playerId: string): Promise<void> {
  const path = `tournaments/${tournamentId}/players/${playerId}`;
  try {
    const contactRef = doc(db, 'tournaments', tournamentId, 'playerContacts', playerId);
    const contactSnap = await getDoc(contactRef);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'tournaments', tournamentId, 'players', playerId));
    if (contactSnap.exists()) {
      batch.delete(contactRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function registerSelfAsTeamPlayer(params: {
  tournamentId: string;
  teamId: string;
  user: User;
  jerseyNumber: string;
  position: string;
  phone: string;
}): Promise<void> {
  const playerId = makeDocId('plr');
  const path = `tournaments/${params.tournamentId}/players/${playerId}`;
  const displayName = clip(
    params.user.displayName || params.user.email?.split('@')[0] || 'Player',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX
  );

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'tournaments', params.tournamentId, 'members', params.user.uid), {
      displayName,
      teamId: params.teamId,
      captainApproved: false,
      organizerApproved: false,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', params.tournamentId, 'players', playerId), {
      tournamentId: params.tournamentId,
      teamId: params.teamId,
      displayName,
      jerseyNumber: clip(params.jerseyNumber, SCHEMA_LIMITS.JERSEY_MAX),
      position: clip(params.position, SCHEMA_LIMITS.POSITION_MAX),
      role: 'player',
      userId: params.user.uid,
      hasAvatar: false,
      captainScoreApproval: false,
      organizerScoreApproval: false,
      addedVia: 'manual',
      addedByUid: params.user.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tournaments', params.tournamentId, 'playerContacts', playerId), {
      tournamentId: params.tournamentId,
      teamId: params.teamId,
      playerId,
      userId: params.user.uid,
      email: clip(params.user.email || '', SCHEMA_LIMITS.EMAIL_MAX),
      phone: clip(params.phone, SCHEMA_LIMITS.PHONE_MAX),
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlayerDualApproval(params: {
  tournamentId: string;
  playerId: string;
  playerUserId: string;
  approverType: 'captain' | 'organizer';
  approved: boolean;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/players/${params.playerId}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    if (params.approverType === 'organizer') {
      batch.update(doc(db, 'tournaments', params.tournamentId, 'players', params.playerId), {
        organizerScoreApproval: params.approved,
        updatedAt: now,
      });
      if (params.playerUserId) {
        batch.update(doc(db, 'tournaments', params.tournamentId, 'members', params.playerUserId), {
          organizerApproved: params.approved,
          updatedAt: now,
        });
      }
    } else {
      batch.update(doc(db, 'tournaments', params.tournamentId, 'players', params.playerId), {
        captainScoreApproval: params.approved,
        updatedAt: now,
      });
      if (params.playerUserId) {
        batch.update(doc(db, 'tournaments', params.tournamentId, 'members', params.playerUserId), {
          captainApproved: params.approved,
          updatedAt: now,
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRoleAndTeam(params: {
  tournamentId: string;
  memberUid: string;
  role: MemberRole;
  teamId: string;
  organizerApproved: boolean;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/members/${params.memberUid}`;
  try {
    await updateDoc(doc(db, 'tournaments', params.tournamentId, 'members', params.memberUid), {
      role: params.role,
      teamId: params.teamId,
      organizerApproved: params.organizerApproved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMatch(params: {
  tournamentId: string;
  homeTeam: Team;
  awayTeam: Team;
  scheduledAt: string;
  venue: string;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  actorUid: string;
  actorName: string;
  actorRole: MemberRole;
}): Promise<string> {
  const matchId = makeDocId('match');
  const path = `tournaments/${params.tournamentId}/matches/${matchId}`;

  try {
    const now = serverTimestamp();
    await setDoc(doc(db, 'tournaments', params.tournamentId, 'matches', matchId), {
      tournamentId: params.tournamentId,
      homeTeamId: params.homeTeam.id,
      homeTeamName: clip(params.homeTeam.name, SCHEMA_LIMITS.TEAM_NAME_MAX),
      awayTeamId: params.awayTeam.id,
      awayTeamName: clip(params.awayTeam.name, SCHEMA_LIMITS.TEAM_NAME_MAX),
      homeScore: Math.max(0, Math.min(9999, Math.floor(params.homeScore))),
      awayScore: Math.max(0, Math.min(9999, Math.floor(params.awayScore))),
      scheduledAt: clip(params.scheduledAt, 40),
      venue: clip(params.venue || 'Main Court', SCHEMA_LIMITS.MATCH_VENUE_MAX),
      status: params.status,
      lastUpdatedByUid: params.actorUid,
      lastUpdatedByName: clip(params.actorName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      lastUpdatedByRole: params.actorRole,
      createdAt: now,
      updatedAt: now,
    });
    return matchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMatchScoreAndSchedule(params: {
  tournamentId: string;
  matchId: string;
  homeScore: number;
  awayScore: number;
  scheduledAt: string;
  venue: string;
  status: MatchStatus;
  actorUid: string;
  actorName: string;
  actorRole: MemberRole;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/matches/${params.matchId}`;
  try {
    await updateDoc(doc(db, 'tournaments', params.tournamentId, 'matches', params.matchId), {
      homeScore: Math.max(0, Math.min(9999, Math.floor(params.homeScore))),
      awayScore: Math.max(0, Math.min(9999, Math.floor(params.awayScore))),
      scheduledAt: clip(params.scheduledAt, 40),
      venue: clip(params.venue || 'Main Court', SCHEMA_LIMITS.MATCH_VENUE_MAX),
      status: params.status,
      lastUpdatedByUid: params.actorUid,
      lastUpdatedByName: clip(params.actorName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      lastUpdatedByRole: params.actorRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMatch(tournamentId: string, matchId: string): Promise<void> {
  const path = `tournaments/${tournamentId}/matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'tournaments', tournamentId, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitApprovalRequest(params: {
  tournamentId: string;
  teamId: string;
  teamName: string;
  playerId: string;
  requesterUid: string;
  requesterName: string;
  requesterRole: PlayerRole;
  note: string;
}): Promise<string> {
  const requestId = makeDocId('req');
  const path = `tournaments/${params.tournamentId}/approvalRequests/${requestId}`;
  const isCaptain = params.requesterRole === 'captain';

  try {
    const now = serverTimestamp();
    await setDoc(doc(db, 'tournaments', params.tournamentId, 'approvalRequests', requestId), {
      tournamentId: params.tournamentId,
      teamId: params.teamId,
      teamName: clip(params.teamName, SCHEMA_LIMITS.TEAM_NAME_MAX),
      playerId: params.playerId ? clip(params.playerId, SCHEMA_LIMITS.ID_MAX) : '',
      requesterUid: params.requesterUid,
      requesterName: clip(params.requesterName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      requesterRole: params.requesterRole,
      requestType: isCaptain ? 'captain_score_update' : 'player_score_schedule',
      note: clip(params.note, SCHEMA_LIMITS.NOTE_MAX),
      captainApproved: isCaptain,
      organizerApproved: false,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewApprovalRequest(params: {
  request: ApprovalRequest;
  reviewerRole: 'organizer' | 'captain';
  decision: 'approve' | 'reject';
}): Promise<void> {
  const { request, reviewerRole, decision } = params;
  const path = `tournaments/${request.tournamentId}/approvalRequests/${request.id}`;

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    const reqRef = doc(db, 'tournaments', request.tournamentId, 'approvalRequests', request.id);
    const memberRef = doc(db, 'tournaments', request.tournamentId, 'members', request.requesterUid);

    if (reviewerRole === 'organizer') {
      const organizerApproved = decision === 'approve';
      const nextStatus =
        decision === 'reject'
          ? 'rejected'
          : request.captainApproved
          ? 'approved'
          : 'pending';

      batch.update(reqRef, {
        organizerApproved,
        status: nextStatus,
        updatedAt: now,
      });

      if (decision === 'approve') {
        batch.update(memberRef, {
          organizerApproved: true,
          updatedAt: now,
        });
        if (request.requestType === 'captain_score_update') {
          batch.update(doc(db, 'tournaments', request.tournamentId, 'teams', request.teamId), {
            captainScorePermission: true,
            updatedAt: now,
          });
        } else if (request.playerId) {
          batch.update(doc(db, 'tournaments', request.tournamentId, 'players', request.playerId), {
            organizerScoreApproval: true,
            updatedAt: now,
          });
        }
      }
    } else {
      // Captain sign-off on player request
      const captainApproved = decision === 'approve';
      const nextStatus =
        decision === 'reject'
          ? 'rejected'
          : request.organizerApproved
          ? 'approved'
          : 'pending';

      batch.update(reqRef, {
        captainApproved,
        status: nextStatus,
        updatedAt: now,
      });

      if (decision === 'approve') {
        batch.update(memberRef, {
          captainApproved: true,
          updatedAt: now,
        });
        if (request.playerId) {
          batch.update(doc(db, 'tournaments', request.tournamentId, 'players', request.playerId), {
            captainScoreApproval: true,
            updatedAt: now,
          });
        }
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
