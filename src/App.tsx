import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  CalendarPlus,
  Camera,
  ClipboardCheck,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  Trophy,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  ApprovalRequest,
  MatchRecord,
  MemberRole,
  Player,
  PlayerAvatar,
  PlayerContact,
  Team,
  Tournament,
  TournamentMember,
  UserMembership,
} from './types/tournament';
import {
  addPlayersBatch,
  assignTeamCaptain,
  createMatch,
  createTeam,
  createTournament,
  deleteMatch,
  ensureUserProfile,
  joinTournamentByCode,
  registerSelfAsTeamPlayer,
  removePlayer,
  reviewApprovalRequest,
  seedSampleTournament,
  setTeamCaptainPermission,
  submitApprovalRequest,
  updateMatchScoreAndSchedule,
  updateMemberRoleAndTeam,
  updatePlayerDualApproval,
  updateUserDetails,
  uploadRosterPlayerAvatar,
  uploadUserGalleryAvatar,
} from './services/tournamentService';
import { SignInScreen } from './components/SignInScreen';
import { OverviewSection } from './components/OverviewSection';
import { TeamsRosterSection } from './components/TeamsRosterSection';
import { ApprovalsSection } from './components/ApprovalsSection';
import { ProfileSection } from './components/ProfileSection';
import { AvatarUploadModal } from './components/AvatarUploadModal';
import { AddPlayerModal } from './components/AddPlayerModal';
import { MatchModal } from './components/MatchModal';
import { CreateTournamentModal, JoinTournamentModal } from './components/TournamentDialogs';
import { PointsTableSection } from './components/PointsTableSection';

type ActiveTab = 'overview' | 'standings' | 'teams' | 'approvals' | 'profile';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // User profile & memberships
  const [userDisplayName, setUserDisplayName] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userAvatarUrl, setUserAvatarUrl] = useState('');
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);

  // Active tournament state
  const [activeTournamentId, setActiveTournamentId] = useState<string>('');
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [members, setMembers] = useState<TournamentMember[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [contactsMap, setContactsMap] = useState<Record<string, PlayerContact>>({});
  const [avatarsMap, setAvatarsMap] = useState<Record<string, string>>({});
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<ApprovalRequest[]>([]);

  // Navigation & modals
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [showJoinTournament, setShowJoinTournament] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);

  // Action modals
  const [addPlayerModalTeamId, setAddPlayerModalTeamId] = useState<string | null>(null);
  const [avatarTarget, setAvatarTarget] = useState<
    { type: 'self' } | { type: 'player'; player: Player } | null
  >(null);
  const [matchModalState, setMatchModalState] = useState<
    { mode: 'create' } | { mode: 'edit'; match: MatchRecord } | null
  >(null);
  const [bannerError, setBannerError] = useState('');

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setUserDisplayName(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Player'
        );
        ensureUserProfile(firebaseUser).catch((err) => {
          setBannerError(
            err instanceof Error ? err.message : 'Unable to initialize your profile.'
          );
        });
      } else {
        setMemberships([]);
        setMembershipsLoaded(false);
        setActiveTournamentId('');
        setTournament(null);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? '';

  // 2. Subscribe to user profile, private contact, avatar, and tournament memberships
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubPublic = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { displayName?: string };
          if (data.displayName) setUserDisplayName(data.displayName);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'profile'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { phone?: string };
          setUserPhone(data.phone || '');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`)
    );

    const unsubAvatar = onSnapshot(
      doc(db, 'userAvatars', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { photoDataUrl?: string };
          setUserAvatarUrl(data.photoDataUrl || '');
        } else {
          setUserAvatarUrl('');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `userAvatars/${uid}`)
    );

    const membershipsQ = query(
      collection(db, 'users', uid, 'memberships'),
      where('userId', '==', uid),
      limit(25)
    );
    const unsubMemberships = onSnapshot(
      membershipsQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserMembership);
        setMemberships(list);
        setMembershipsLoaded(true);
        setActiveTournamentId((prev) => {
          if (prev && list.some((m) => m.tournamentId === prev)) return prev;
          return list[0]?.tournamentId || '';
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/memberships`)
    );

    return () => {
      unsubPublic();
      unsubPrivate();
      unsubAvatar();
      unsubMemberships();
    };
  }, [authReady, uid]);

  // 3. Subscribe to active tournament collections
  useEffect(() => {
    if (!authReady || !uid || !activeTournamentId) {
      setTournament(null);
      setMembers([]);
      setTeams([]);
      setPlayers([]);
      setAvatarsMap({});
      setMatches([]);
      setApprovalRequests([]);
      return;
    }

    const tid = activeTournamentId;

    const unsubTournament = onSnapshot(
      doc(db, 'tournaments', tid),
      (snap) => {
        if (snap.exists()) {
          setTournament({ id: snap.id, ...(snap.data() as Omit<Tournament, 'id'>) });
        } else {
          setTournament(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `tournaments/${tid}`)
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'tournaments', tid, 'members'), where('tournamentId', '==', tid), limit(100)),
      (snap) => {
        setMembers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentMember, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/members`)
    );

    const unsubTeams = onSnapshot(
      query(collection(db, 'tournaments', tid, 'teams'), where('tournamentId', '==', tid), limit(50)),
      (snap) => {
        setTeams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/teams`)
    );

    const unsubPlayers = onSnapshot(
      query(collection(db, 'tournaments', tid, 'players'), where('tournamentId', '==', tid), limit(150)),
      (snap) => {
        setPlayers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Player, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/players`)
    );

    const unsubAvatars = onSnapshot(
      query(collection(db, 'tournaments', tid, 'playerAvatars'), where('tournamentId', '==', tid), limit(150)),
      (snap) => {
        const next: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as PlayerAvatar;
          next[data.playerId] = data.photoDataUrl;
        });
        setAvatarsMap(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/playerAvatars`)
    );

    const unsubMatches = onSnapshot(
      query(collection(db, 'tournaments', tid, 'matches'), where('tournamentId', '==', tid), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchRecord, 'id'>) }))
          .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
        setMatches(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/matches`)
    );

    const unsubRequests = onSnapshot(
      query(
        collection(db, 'tournaments', tid, 'approvalRequests'),
        where('tournamentId', '==', tid),
        limit(100)
      ),
      (snap) => {
        setApprovalRequests(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovalRequest, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/approvalRequests`)
    );

    return () => {
      unsubTournament();
      unsubMembers();
      unsubTeams();
      unsubPlayers();
      unsubAvatars();
      unsubMatches();
      unsubRequests();
    };
  }, [authReady, uid, activeTournamentId]);

  const currentMember = useMemo(
    () => members.find((m) => m.userId === uid) ?? null,
    [members, uid]
  );

  const isOrganizer = Boolean(tournament && tournament.organizerId === uid);
  const currentMemberRole = currentMember?.role ?? 'player';
  const currentMemberTeamId = currentMember?.teamId ?? '';

  // 4. Role-scoped PII contacts subscription (matches Firestore rules strictly)
  useEffect(() => {
    if (!authReady || !uid || !activeTournamentId || !tournament) {
      setContactsMap({});
      return;
    }

    const tid = activeTournamentId;
    let contactsQuery;

    if (isOrganizer) {
      contactsQuery = query(
        collection(db, 'tournaments', tid, 'playerContacts'),
        where('tournamentId', '==', tid),
        limit(150)
      );
    } else if (currentMemberRole === 'captain' && currentMemberTeamId) {
      contactsQuery = query(
        collection(db, 'tournaments', tid, 'playerContacts'),
        where('tournamentId', '==', tid),
        where('teamId', '==', currentMemberTeamId),
        limit(100)
      );
    } else {
      contactsQuery = query(
        collection(db, 'tournaments', tid, 'playerContacts'),
        where('tournamentId', '==', tid),
        where('userId', '==', uid),
        limit(20)
      );
    }

    const unsub = onSnapshot(
      contactsQuery,
      (snap) => {
        const next: Record<string, PlayerContact> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as Omit<PlayerContact, 'id'>;
          next[data.playerId] = { id: d.id, ...data };
        });
        setContactsMap(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${tid}/playerContacts`)
    );

    return unsub;
  }, [authReady, uid, activeTournamentId, tournament, isOrganizer, currentMemberRole, currentMemberTeamId]);

  // Derived permission checks mirroring Firestore security rules
  const captainAuthorizedTeamIds = useMemo(
    () =>
      teams
        .filter(
          (t) =>
            t.captainUid === uid &&
            t.captainScorePermission &&
            Boolean(currentMember?.organizerApproved)
        )
        .map((t) => t.id),
    [teams, uid, currentMember]
  );

  const captainManagedTeamIds = useMemo(
    () => teams.filter((t) => t.captainUid === uid).map((t) => t.id),
    [teams, uid]
  );

  const dualApprovedPlayerTeamIds = useMemo(() => {
    if (
      currentMember?.role === 'player' &&
      currentMember.teamId &&
      currentMember.captainApproved &&
      currentMember.organizerApproved
    ) {
      return [currentMember.teamId];
    }
    return [];
  }, [currentMember]);

  const allowedMatchTeamIds: string[] | null = useMemo(() => {
    if (isOrganizer) return null; // unrestricted
    const combined = Array.from(
      new Set([...captainAuthorizedTeamIds, ...dualApprovedPlayerTeamIds])
    );
    return combined;
  }, [isOrganizer, captainAuthorizedTeamIds, dualApprovedPlayerTeamIds]);

  const canScheduleOrScoreAny =
    isOrganizer || (allowedMatchTeamIds !== null && allowedMatchTeamIds.length > 0);

  const activeActorRole: MemberRole = isOrganizer
    ? 'organizer'
    : captainAuthorizedTeamIds.length > 0
    ? 'captain'
    : 'player';

  const canModifyMatch = (match: MatchRecord): boolean => {
    if (isOrganizer) return true;
    if (match.status === 'final') return false;
    if (!allowedMatchTeamIds || allowedMatchTeamIds.length === 0) return false;
    return (
      allowedMatchTeamIds.includes(match.homeTeamId) ||
      allowedMatchTeamIds.includes(match.awayTeamId)
    );
  };

  const pendingRequestsCount = approvalRequests.filter((r) => r.status === 'pending').length;
  const myPendingRequest = approvalRequests.find(
    (r) => r.requesterUid === uid && r.status === 'pending'
  );
  const myTeam = teams.find((t) => t.id === currentMember?.teamId);

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSeedSample = async () => {
    if (!user) return;
    setSeedingSample(true);
    setBannerError('');
    try {
      const tid = await seedSampleTournament(user);
      setActiveTournamentId(tid);
      setActiveTab('overview');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to create sample tournament.');
    } finally {
      setSeedingSample(false);
    }
  };

  const handleRequestScorePermission = async (note: string) => {
    if (!tournament || !currentMember || !myTeam) return;
    const isCap = myTeam.captainUid === uid;
    const linkedPlayer = players.find((p) => p.userId === uid);
    await submitApprovalRequest({
      tournamentId: tournament.id,
      teamId: myTeam.id,
      teamName: myTeam.name,
      playerId: linkedPlayer?.id || '',
      requesterUid: uid,
      requesterName: userDisplayName || currentMember.displayName,
      requesterRole: isCap ? 'captain' : 'player',
      note,
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="space-y-3 w-full max-w-sm">
          <div className="h-5 w-32 bg-slate-200 rounded animate-pulse mx-auto" />
          <div className="h-3 w-48 bg-slate-200 rounded animate-pulse mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen onSignIn={handleGoogleSignIn} />;
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'overview', label: 'Overview & Scores', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'standings', label: 'Points Table', icon: <Trophy className="w-4 h-4" /> },
    { id: 'teams', label: 'Teams & Roster', icon: <Users className="w-4 h-4" /> },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: <ClipboardCheck className="w-4 h-4" />,
      count: pendingRequestsCount,
    },
    { id: 'profile', label: 'My Profile', icon: <UserCircle2 className="w-4 h-4" /> },
  ];

  const activeSectionLabel =
    navItems.find((n) => n.id === activeTab)?.label ?? 'Overview & Scores';

  const canAddPlayersNow =
    Boolean(tournament) &&
    teams.length > 0 &&
    (isOrganizer || captainManagedTeamIds.length > 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (260px Obsidian Slate) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-[260px] shrink-0 bg-[#0F172A] text-slate-200 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Courtline
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tournament Selector */}
        <div className="p-4 border-b border-slate-800 space-y-2.5">
          <label className="block text-[11px] font-medium text-slate-400">
            Active Tournament
          </label>
          {memberships.length > 0 ? (
            <select
              value={activeTournamentId}
              onChange={(e) => setActiveTournamentId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-900 text-white border border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500"
            >
              {memberships.map((m) => (
                <option key={m.tournamentId} value={m.tournamentId}>
                  {m.tournamentName} ({m.role})
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-400 py-1">No tournaments yet</p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCreateTournament(true);
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={() => {
                setShowJoinTournament(true);
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Join Code
            </button>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      active ? 'text-emerald-100' : 'text-amber-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAvatarTarget({ type: 'self' })}
              title="Update your profile picture from gallery"
              className="relative w-10 h-10 rounded-full border border-slate-700 bg-slate-800 overflow-hidden shrink-0 group cursor-pointer"
            >
              {userAvatarUrl ? (
                <img
                  src={userAvatarUrl}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-300">
                  {userDisplayName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="w-3.5 h-3.5 text-white" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">{userDisplayName}</p>
              <p className="text-xs text-slate-400 truncate capitalize">
                {tournament ? (isOrganizer ? 'Organizer' : currentMember?.role || 'Member') : 'Signed In'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void signOut(auth)}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar (Single Row) */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline">Courtline</span>
              {tournament && (
                <>
                  <span className="text-slate-300 hidden sm:inline">/</span>
                  <span className="font-medium text-slate-700 truncate max-w-[180px] sm:max-w-[260px]">
                    {tournament.name}
                  </span>
                </>
              )}
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900 whitespace-nowrap">
                {activeSectionLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'teams' && canAddPlayersNow ? (
              <button
                type="button"
                onClick={() =>
                  setAddPlayerModalTeamId(captainManagedTeamIds[0] || teams[0]?.id || null)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Add Player
              </button>
            ) : activeTab === 'profile' ? (
              <button
                type="button"
                onClick={() => setAvatarTarget({ type: 'self' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                Upload Photo
              </button>
            ) : tournament && canScheduleOrScoreAny && teams.length >= 2 ? (
              <button
                type="button"
                onClick={() => setMatchModalState({ mode: 'create' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" />
                Schedule Match
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowCreateTournament(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                New Tournament
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {bannerError && (
            <div className="mb-6 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between gap-4">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError('')}
                className="text-red-800 font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'profile' ? (
            <ProfileSection
              displayName={userDisplayName}
              email={user.email || ''}
              phone={userPhone}
              avatarUrl={userAvatarUrl}
              currentMember={currentMember}
              myTeam={myTeam}
              isOrganizer={isOrganizer}
              onOpenAvatarUpload={() => setAvatarTarget({ type: 'self' })}
              onSaveProfile={async ({ displayName, phone }) => {
                await updateUserDetails(uid, displayName, phone, user.email || '');
              }}
            />
          ) : !membershipsLoaded ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-24 bg-white border border-slate-200 rounded-xl p-5">
                    <div className="h-3 w-24 bg-slate-200 rounded animate-pulse" />
                    <div className="h-6 w-16 bg-slate-200 rounded animate-pulse mt-3" />
                  </div>
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl p-6" />
            </div>
          ) : !tournament ? (
            /* Empty onboarding state when user has no tournaments yet */
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 max-w-3xl mx-auto mt-4">
              <Trophy className="w-8 h-8 text-emerald-700 mb-4" />
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Start or join a tournament
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mt-2 max-w-xl">
                Create a tournament as an organizer, join an active tournament using an invite code, or load a starter tournament to explore captain permissions, dual-approved player scoring, gallery photo uploads, and contact imports.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateTournament(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Create Tournament
                </button>

                <button
                  type="button"
                  onClick={() => setShowJoinTournament(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  Join via Code
                </button>

                <button
                  type="button"
                  disabled={seedingSample}
                  onClick={() => void handleSeedSample()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200/80 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                  {seedingSample ? 'Creating Sample...' : 'Load Sample Tournament'}
                </button>
              </div>
            </div>
          ) : activeTab === 'overview' ? (
            <OverviewSection
              tournament={tournament}
              currentMember={currentMember}
              currentUserId={uid}
              teams={teams}
              matches={matches}
              pendingRequestsCount={pendingRequestsCount}
              myPendingRequest={myPendingRequest}
              isOrganizer={isOrganizer}
              canScheduleOrScoreAny={canScheduleOrScoreAny}
              canModifyMatch={canModifyMatch}
              onOpenScheduleMatch={() => setMatchModalState({ mode: 'create' })}
              onEditMatch={(match) => setMatchModalState({ mode: 'edit', match })}
              onDeleteMatch={(match) => void deleteMatch(tournament.id, match.id)}
              onRequestScorePermission={handleRequestScorePermission}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          ) : activeTab === 'standings' ? (
            <PointsTableSection
              tournament={tournament}
              teams={teams}
              matches={matches}
              canScheduleMatch={canScheduleOrScoreAny}
              onOpenScheduleMatch={() => setMatchModalState({ mode: 'create' })}
              onNavigateTeams={() => setActiveTab('teams')}
            />
          ) : activeTab === 'teams' ? (
            <TeamsRosterSection
              currentUserId={uid}
              currentMember={currentMember}
              isOrganizer={isOrganizer}
              teams={teams}
              members={members}
              players={players}
              contactsMap={contactsMap}
              avatarsMap={avatarsMap}
              onCreateTeam={async ({ name, shortCode }) => {
                await createTeam({ tournamentId: tournament.id, name, shortCode });
              }}
              onToggleCaptainPermission={async (team, granted) => {
                await setTeamCaptainPermission({ tournamentId: tournament.id, team, granted });
              }}
              onAssignCaptain={async (team, member) => {
                await assignTeamCaptain({
                  tournamentId: tournament.id,
                  teamId: team.id,
                  captainUid: member.userId,
                  captainName: member.displayName,
                  isOrganizerSelf: member.userId === tournament.organizerId,
                });
              }}
              onOpenAddPlayers={(teamId) => setAddPlayerModalTeamId(teamId)}
              onOpenPlayerAvatarUpload={(player) => setAvatarTarget({ type: 'player', player })}
              onRemovePlayer={async (player) => {
                await removePlayer(tournament.id, player.id);
              }}
              onTogglePlayerApproval={async (player, approverType, approved) => {
                await updatePlayerDualApproval({
                  tournamentId: tournament.id,
                  playerId: player.id,
                  playerUserId: player.userId,
                  approverType,
                  approved,
                });
              }}
              onJoinTeamRoster={async ({ teamId, jerseyNumber, position, phone }) => {
                await registerSelfAsTeamPlayer({
                  tournamentId: tournament.id,
                  teamId,
                  user,
                  jerseyNumber,
                  position,
                  phone,
                });
              }}
            />
          ) : (
            <ApprovalsSection
              currentUserId={uid}
              isOrganizer={isOrganizer}
              teams={teams}
              members={members}
              requests={approvalRequests}
              onReviewRequest={async (request, reviewerRole, decision) => {
                await reviewApprovalRequest({ request, reviewerRole, decision });
              }}
              onUpdateMemberRole={async (member, role, teamId) => {
                await updateMemberRoleAndTeam({
                  tournamentId: tournament.id,
                  memberUid: member.userId,
                  role,
                  teamId,
                  organizerApproved: member.organizerApproved,
                });
              }}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <CreateTournamentModal
        isOpen={showCreateTournament}
        onClose={() => setShowCreateTournament(false)}
        onCreate={async (payload) => {
          const tid = await createTournament({ user, ...payload });
          setActiveTournamentId(tid);
          setActiveTab('overview');
        }}
      />

      <JoinTournamentModal
        isOpen={showJoinTournament}
        onClose={() => setShowJoinTournament(false)}
        onJoin={async (code) => {
          const tid = await joinTournamentByCode(user, code);
          setActiveTournamentId(tid);
          setActiveTab('teams');
        }}
      />

      {tournament && (
        <AddPlayerModal
          isOpen={addPlayerModalTeamId !== null}
          teams={
            isOrganizer
              ? teams
              : teams.filter((t) => captainManagedTeamIds.includes(t.id))
          }
          defaultTeamId={addPlayerModalTeamId || undefined}
          canAssignCaptainRole={isOrganizer}
          onClose={() => setAddPlayerModalTeamId(null)}
          onSubmitPlayers={async ({ teamId, addedVia, players: newPlayers }) => {
            await addPlayersBatch({
              tournamentId: tournament.id,
              teamId,
              actorUid: uid,
              addedVia,
              players: newPlayers,
            });
          }}
        />
      )}

      {tournament && matchModalState && (
        <MatchModal
          isOpen={true}
          mode={matchModalState.mode}
          match={matchModalState.mode === 'edit' ? matchModalState.match : null}
          teams={teams}
          allowedTeamIds={allowedMatchTeamIds}
          actorRole={activeActorRole}
          actorName={userDisplayName}
          onClose={() => setMatchModalState(null)}
          onSave={async (payload) => {
            if (matchModalState.mode === 'create') {
              const homeTeam = teams.find((t) => t.id === payload.homeTeamId);
              const awayTeam = teams.find((t) => t.id === payload.awayTeamId);
              if (!homeTeam || !awayTeam) throw new Error('Selected teams not found.');
              await createMatch({
                tournamentId: tournament.id,
                homeTeam,
                awayTeam,
                homeScore: payload.homeScore,
                awayScore: payload.awayScore,
                scheduledAt: payload.scheduledAt,
                venue: payload.venue,
                status: payload.status,
                actorUid: uid,
                actorName: userDisplayName,
                actorRole: activeActorRole,
              });
            } else {
              await updateMatchScoreAndSchedule({
                tournamentId: tournament.id,
                matchId: matchModalState.match.id,
                homeScore: payload.homeScore,
                awayScore: payload.awayScore,
                scheduledAt: payload.scheduledAt,
                venue: payload.venue,
                status: payload.status,
                actorUid: uid,
                actorName: userDisplayName,
                actorRole: activeActorRole,
              });
            }
          }}
        />
      )}

      <AvatarUploadModal
        isOpen={avatarTarget !== null}
        subjectName={
          avatarTarget?.type === 'player'
            ? avatarTarget.player.displayName
            : userDisplayName
        }
        currentPhotoUrl={
          avatarTarget?.type === 'player'
            ? avatarsMap[avatarTarget.player.id]
            : userAvatarUrl
        }
        onClose={() => setAvatarTarget(null)}
        onSave={async (photoDataUrl) => {
          if (!avatarTarget) return;
          if (avatarTarget.type === 'self') {
            const linked = tournament
              ? players
                  .filter((p) => p.userId === uid)
                  .map((p) => ({
                    tournamentId: tournament.id,
                    playerId: p.id,
                    teamId: p.teamId,
                  }))
              : [];
            await uploadUserGalleryAvatar(uid, photoDataUrl, linked);
          } else if (tournament) {
            await uploadRosterPlayerAvatar({
              tournamentId: tournament.id,
              teamId: avatarTarget.player.teamId,
              playerId: avatarTarget.player.id,
              playerUserId: avatarTarget.player.userId,
              actorUid: uid,
              photoDataUrl,
            });
          }
        }}
      />
    </div>
  );
}
