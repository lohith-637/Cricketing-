import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Plus,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  Player,
  PlayerContact,
  SCHEMA_LIMITS,
  Team,
  TournamentMember,
} from '../types/tournament';

interface TeamsRosterSectionProps {
  currentUserId: string;
  currentMember: TournamentMember | null;
  isOrganizer: boolean;
  teams: Team[];
  members: TournamentMember[];
  players: Player[];
  contactsMap: Record<string, PlayerContact>;
  avatarsMap: Record<string, string>;
  onCreateTeam: (payload: { name: string; shortCode: string }) => Promise<void>;
  onToggleCaptainPermission: (team: Team, granted: boolean) => Promise<void>;
  onAssignCaptain: (team: Team, member: TournamentMember) => Promise<void>;
  onOpenAddPlayers: (teamId: string) => void;
  onOpenPlayerAvatarUpload: (player: Player) => void;
  onRemovePlayer: (player: Player) => Promise<void>;
  onTogglePlayerApproval: (
    player: Player,
    approverType: 'captain' | 'organizer',
    approved: boolean
  ) => Promise<void>;
  onJoinTeamRoster: (payload: {
    teamId: string;
    jerseyNumber: string;
    position: string;
    phone: string;
  }) => Promise<void>;
}

const CAPTAIN_FALLBACK_IMG = '/src/assets/images/avatar_captain_portrait_1797183261188.jpg';

export const TeamsRosterSection: React.FC<TeamsRosterSectionProps> = ({
  currentUserId,
  currentMember,
  isOrganizer,
  teams,
  members,
  players,
  contactsMap,
  avatarsMap,
  onCreateTeam,
  onToggleCaptainPermission,
  onAssignCaptain,
  onOpenAddPlayers,
  onOpenPlayerAvatarUpload,
  onRemovePlayer,
  onTogglePlayerApproval,
  onJoinTeamRoster,
}) => {
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // New team form (organizer)
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);

  // Self-join team roster form (for members not yet on a roster)
  const [joiningTeamId, setJoiningTeamId] = useState<string>('');
  const [joinJersey, setJoinJersey] = useState('');
  const [joinPosition, setJoinPosition] = useState('');
  const [joinPhone, setJoinPhone] = useState('');
  const [joining, setJoining] = useState(false);

  const [actionError, setActionError] = useState('');

  const myPlayerRecord = players.find((p) => p.userId === currentUserId);
  const captainTeamIds = new Set(
    teams.filter((t) => t.captainUid === currentUserId).map((t) => t.id)
  );
  const canAddPlayersToAnyTeam = isOrganizer || captainTeamIds.size > 0;

  const handleCreateTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setCreatingTeam(true);
    setActionError('');
    try {
      await onCreateTeam({
        name: teamName.trim().slice(0, SCHEMA_LIMITS.TEAM_NAME_MAX),
        shortCode: (shortCode.trim() || teamName.trim().slice(0, 3))
          .toUpperCase()
          .slice(0, SCHEMA_LIMITS.TEAM_SHORT_CODE_MAX),
      });
      setTeamName('');
      setShortCode('');
      setShowCreateTeam(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create team.');
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleSelfJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningTeamId) return;
    setJoining(true);
    setActionError('');
    try {
      await onJoinTeamRoster({
        teamId: joiningTeamId,
        jerseyNumber: joinJersey.trim().slice(0, SCHEMA_LIMITS.JERSEY_MAX),
        position: joinPosition.trim().slice(0, SCHEMA_LIMITS.POSITION_MAX),
        phone: joinPhone.trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
      });
      setJoiningTeamId('');
      setJoinJersey('');
      setJoinPosition('');
      setJoinPhone('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to join team roster.');
    } finally {
      setJoining(false);
    }
  };

  const filteredPlayers = players.filter((player) => {
    if (selectedTeamFilter !== 'all' && player.teamId !== selectedTeamFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const contact = contactsMap[player.id];
    const team = teams.find((t) => t.id === player.teamId);
    return (
      player.displayName.toLowerCase().includes(q) ||
      player.position.toLowerCase().includes(q) ||
      player.jerseyNumber.toLowerCase().includes(q) ||
      (team?.name.toLowerCase().includes(q) ?? false) ||
      (contact?.email.toLowerCase().includes(q) ?? false) ||
      (contact?.phone.toLowerCase().includes(q) ?? false)
    );
  });

  const getInitials = (name: string) =>
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'P';

  return (
    <div className="space-y-8">
      {actionError && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          {actionError}
        </p>
      )}

      {/* Teams directory */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Teams & Captain Permissions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Organizers assign captains and control whether each captain is permitted to update match scores.
            </p>
          </div>
          {isOrganizer && (
            <button
              type="button"
              onClick={() => setShowCreateTeam((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Team
            </button>
          )}
        </div>

        {showCreateTeam && isOrganizer && (
          <form
            onSubmit={handleCreateTeamSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
          >
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">Team Name *</label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.TEAM_NAME_MAX}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Eastside Falcons"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Short Code</label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.TEAM_SHORT_CODE_MAX}
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                placeholder="ESF"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div className="sm:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={creatingTeam}
                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {creatingTeam ? 'Saving...' : 'Create Team'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateTeam(false)}
                className="px-3 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {teams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-slate-800">No teams registered yet</p>
            <p className="text-xs text-slate-500 mt-1">
              {isOrganizer
                ? 'Create at least two teams to add players and start scheduling matches.'
                : 'Wait for the tournament organizer to register teams.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((team) => {
              const teamPlayers = players.filter((p) => p.teamId === team.id);
              const isThisCaptain = team.captainUid === currentUserId;
              const canManageRoster = isOrganizer || isThisCaptain;

              return (
                <div
                  key={team.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                          <span>{team.shortCode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {teamPlayers.length} player{teamPlayers.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-0.5 truncate">
                          {team.name}
                        </h3>
                      </div>

                      {canManageRoster && (
                        <button
                          type="button"
                          onClick={() => onOpenAddPlayers(team.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Player
                        </button>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Team Captain</span>
                        {isOrganizer ? (
                          <select
                            value={team.captainUid}
                            aria-label={`Assign captain for ${team.name}`}
                            onChange={(e) => {
                              const picked = members.find((m) => m.userId === e.target.value);
                              if (picked) {
                                void onAssignCaptain(team, picked);
                              }
                            }}
                            className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-emerald-600 max-w-[190px]"
                          >
                            <option value="">Unassigned</option>
                            {members.map((m) => (
                              <option key={m.userId} value={m.userId}>
                                {m.displayName} ({m.role})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-medium text-slate-900">
                            {team.captainName || 'Unassigned'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Captain Score Permission</span>
                        <span
                          className={`font-medium ${
                            team.captainScorePermission ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {team.captainScorePermission
                            ? 'Authorized by Organizer'
                            : 'Organizer Approval Required'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    {isOrganizer ? (
                      <button
                        type="button"
                        disabled={!team.captainUid}
                        onClick={() =>
                          void onToggleCaptainPermission(team, !team.captainScorePermission)
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                          team.captainScorePermission
                            ? 'text-red-700 border-red-200 bg-white hover:bg-red-50'
                            : 'text-emerald-800 border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {team.captainScorePermission ? (
                          <>
                            <ShieldOff className="w-3.5 h-3.5" />
                            Revoke Captain Scoring
                          </>
                        ) : (
                          <>
                            <Shield className="w-3.5 h-3.5" />
                            Grant Captain Scoring
                          </>
                        )}
                      </button>
                    ) : !myPlayerRecord && currentMember?.role === 'player' ? (
                      <button
                        type="button"
                        onClick={() => setJoiningTeamId(team.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        Join This Team Roster
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {isThisCaptain ? 'You captain this team' : 'View roster below'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTeamFilter(selectedTeamFilter === team.id ? 'all' : team.id)
                      }
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                    >
                      {selectedTeamFilter === team.id ? 'Show All Teams' : 'Filter Roster'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Inline self-join form for signed-in players not yet on a roster */}
        {joiningTeamId && !myPlayerRecord && (
          <form
            onSubmit={handleSelfJoinSubmit}
            className="bg-white border border-emerald-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Register on {teams.find((t) => t.id === joiningTeamId)?.name} Roster
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Once registered, you can upload your gallery photo and request captain + organizer scoring approval.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.JERSEY_MAX}
                value={joinJersey}
                onChange={(e) => setJoinJersey(e.target.value)}
                placeholder="Jersey # (e.g. 7)"
                className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.POSITION_MAX}
                value={joinPosition}
                onChange={(e) => setJoinPosition(e.target.value)}
                placeholder="Position (e.g. Guard)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
              <input
                type="tel"
                maxLength={SCHEMA_LIMITS.PHONE_MAX}
                value={joinPhone}
                onChange={(e) => setJoinPhone(e.target.value)}
                placeholder="Phone (private to captain/org)"
                className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={joining}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                {joining ? 'Joining...' : 'Confirm Roster Registration'}
              </button>
              <button
                type="button"
                onClick={() => setJoiningTeamId('')}
                className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Player Roster Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Player Directory & Roster</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Players can upload profile pictures directly from their gallery. Organizers and captains can add players manually or from device contacts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search players..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-48 focus:outline-none focus:border-emerald-600"
              />
            </div>

            {canAddPlayersToAnyTeam && teams.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onOpenAddPlayers(
                    selectedTeamFilter !== 'all'
                      ? selectedTeamFilter
                      : Array.from(captainTeamIds)[0] || teams[0].id
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Player (Contacts / Manual)
              </button>
            )}
          </div>
        </div>

        {filteredPlayers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">No players match your filter</p>
            <p className="text-xs text-slate-500 mt-1">
              {canAddPlayersToAnyTeam && teams.length > 0
                ? 'Add players manually or import them from your device contact list.'
                : 'Players added by the organizer or team captain will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Player</th>
                  <th className="py-3 px-4">Team & Role</th>
                  <th className="py-3 px-4">Contact (Restricted)</th>
                  <th className="py-3 px-4">Dual Score & Schedule Approval</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPlayers.map((player) => {
                  const team = teams.find((t) => t.id === player.teamId);
                  const contact = contactsMap[player.id];
                  const avatarUrl = avatarsMap[player.id];
                  const isTeamCap = captainTeamIds.has(player.teamId);
                  const isSelf = player.userId === currentUserId;
                  const canEditAvatar = isSelf || isOrganizer || isTeamCap;
                  const dualApproved =
                    player.captainScoreApproval && player.organizerScoreApproval;

                  return (
                    <tr key={player.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={!canEditAvatar}
                            onClick={() => canEditAvatar && onOpenPlayerAvatarUpload(player)}
                            title={
                              canEditAvatar
                                ? 'Upload or change profile picture from gallery'
                                : 'Only the player, captain, or organizer can update this photo'
                            }
                            className={`relative w-10 h-10 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 group ${
                              canEditAvatar ? 'cursor-pointer hover:border-emerald-500' : 'cursor-default'
                            }`}
                          >
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={player.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : player.role === 'captain' ? (
                              <img
                                src={CAPTAIN_FALLBACK_IMG}
                                alt={player.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover opacity-85"
                              />
                            ) : (
                              <span className="text-xs font-semibold text-slate-600">
                                {getInitials(player.displayName)}
                              </span>
                            )}

                            {canEditAvatar && (
                              <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Camera className="w-3.5 h-3.5 text-white" />
                              </span>
                            )}
                          </button>

                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {player.displayName}
                              {isSelf ? ' (You)' : ''}
                            </p>
                            <p className="text-xs text-slate-500">
                              {[
                                player.jerseyNumber ? `#${player.jerseyNumber}` : null,
                                player.position || null,
                                player.addedVia === 'contacts' ? 'Via Contacts' : 'Manual Entry',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="text-sm font-medium text-slate-900">
                          {team?.name || 'Unknown Team'}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">{player.role}</p>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {contact && (contact.phone || contact.email) ? (
                          <div className="space-y-0.5">
                            {contact.phone && (
                              <p className="font-mono tabular-nums text-slate-700">{contact.phone}</p>
                            )}
                            {contact.email && (
                              <p className="text-slate-500 truncate max-w-[180px]">{contact.email}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Private / Not provided</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {player.role === 'captain' ? (
                          <span className="text-xs text-slate-600">
                            Controlled via Team Captain permission
                          </span>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-xs">
                              <span
                                className={
                                  dualApproved
                                    ? 'text-emerald-700 font-semibold inline-flex items-center gap-1'
                                    : 'text-slate-600'
                                }
                              >
                                {dualApproved && <CheckCircle2 className="w-3.5 h-3.5" />}
                                {dualApproved
                                  ? 'Dual Approved (Can Score & Schedule)'
                                  : `Captain: ${player.captainScoreApproval ? 'Yes' : 'No'} · Organizer: ${
                                      player.organizerScoreApproval ? 'Yes' : 'No'
                                    }`}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isTeamCap && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onTogglePlayerApproval(
                                      player,
                                      'captain',
                                      !player.captainScoreApproval
                                    )
                                  }
                                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                                    player.captainScoreApproval
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {player.captainScoreApproval ? 'Captain Approved' : 'Captain Approve'}
                                </button>
                              )}

                              {isOrganizer && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onTogglePlayerApproval(
                                      player,
                                      'organizer',
                                      !player.organizerScoreApproval
                                    )
                                  }
                                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                                    player.organizerScoreApproval
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {player.organizerScoreApproval
                                    ? 'Organizer Approved'
                                    : 'Organizer Approve'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canEditAvatar && (
                            <button
                              type="button"
                              onClick={() => onOpenPlayerAvatarUpload(player)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              Photo
                            </button>
                          )}
                          {(isOrganizer || isTeamCap) && (
                            <button
                              type="button"
                              onClick={() => void onRemovePlayer(player)}
                              aria-label={`Remove ${player.displayName}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
