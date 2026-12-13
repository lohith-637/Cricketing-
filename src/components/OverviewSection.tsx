import React, { useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Pencil,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  ApprovalRequest,
  MatchRecord,
  MatchStatus,
  Team,
  Tournament,
  TournamentMember,
} from '../types/tournament';

interface OverviewSectionProps {
  tournament: Tournament;
  currentMember: TournamentMember | null;
  currentUserId: string;
  teams: Team[];
  matches: MatchRecord[];
  pendingRequestsCount: number;
  myPendingRequest?: ApprovalRequest;
  isOrganizer: boolean;
  canScheduleOrScoreAny: boolean;
  canModifyMatch: (match: MatchRecord) => boolean;
  onOpenScheduleMatch: () => void;
  onEditMatch: (match: MatchRecord) => void;
  onDeleteMatch: (match: MatchRecord) => void;
  onRequestScorePermission: (note: string) => Promise<void>;
  onNavigateTab: (tab: 'teams' | 'approvals' | 'profile') => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  tournament,
  currentMember,
  teams,
  matches,
  pendingRequestsCount,
  myPendingRequest,
  isOrganizer,
  canScheduleOrScoreAny,
  canModifyMatch,
  onOpenScheduleMatch,
  onEditMatch,
  onDeleteMatch,
  onRequestScorePermission,
  onNavigateTab,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [requestNote, setRequestNote] = useState('');
  const [showRequestBox, setShowRequestBox] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestError, setRequestError] = useState('');

  const myTeam = teams.find((t) => t.id === currentMember?.teamId);
  const isMyTeamCaptain = Boolean(myTeam && myTeam.captainUid === currentMember?.userId);
  const captainHasPermission = Boolean(
    isMyTeamCaptain && myTeam?.captainScorePermission && currentMember?.organizerApproved
  );
  const playerHasDualApproval = Boolean(
    currentMember?.role === 'player' &&
      currentMember?.captainApproved &&
      currentMember?.organizerApproved
  );

  const liveCount = matches.filter((m) => m.status === 'live').length;
  const scheduledCount = matches.filter((m) => m.status === 'scheduled').length;
  const finalCount = matches.filter((m) => m.status === 'final').length;

  const filteredMatches = matches.filter((m) =>
    statusFilter === 'all' ? true : m.status === statusFilter
  );

  const handleSendPermissionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingRequest(true);
    setRequestError('');
    try {
      await onRequestScorePermission(
        requestNote.trim() ||
          (isMyTeamCaptain
            ? 'Requesting organizer permission to update match scores for my team.'
            : 'Requesting captain and organizer approval to enter and schedule team match scores.')
      );
      setRequestNote('');
      setShowRequestBox(false);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSendingRequest(false);
    }
  };

  const formatSchedule = (raw: string) => {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-8">
      {/* KPI summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Registered Teams</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
            {teams.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {teams.filter((t) => t.captainScorePermission).length} captains authorized
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Live Matches</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1.5">
            {liveCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scheduledCount} scheduled · {finalCount} final
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Approvals</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 mt-1.5">
            {pendingRequestsCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('approvals')}
            className="text-xs font-medium text-slate-700 hover:text-emerald-700 underline underline-offset-2 mt-1"
          >
            Review approval queue
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Join Code</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1.5 tracking-tight">
            {tournament.joinCode}
          </p>
          <p className="text-xs text-slate-500 mt-1">Share with captains & players</p>
        </div>
      </div>

      {/* Your Scoring & Scheduling Access Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              {canScheduleOrScoreAny ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>
                {isOrganizer
                  ? 'Tournament Organizer — Full Score & Schedule Authority'
                  : isMyTeamCaptain
                  ? captainHasPermission
                    ? `Team Captain (${myTeam?.name}) — Score Updates Authorized by Organizer`
                    : `Team Captain (${myTeam?.name}) — Organizer Permission Required`
                  : playerHasDualApproval
                  ? `Team Player (${myTeam?.name}) — Approved by Captain & Organizer to Enter & Schedule Scores`
                  : myTeam
                  ? `Team Player (${myTeam.name}) — Dual Approval Required for Scoring & Scheduling`
                  : 'Tournament Member — Join a Team Roster to Request Scoring Access'}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              {isOrganizer
                ? 'You can update any match score, schedule fixtures, authorize team captains, and provide organizer sign-off for player scoring requests.'
                : isMyTeamCaptain && !captainHasPermission
                ? 'Captains need explicit permission from the tournament organizer before updating match scores. Submit a permission request below.'
                : !isOrganizer && !isMyTeamCaptain && myTeam && !playerHasDualApproval
                ? `Current sign-offs: Captain (${currentMember?.captainApproved ? 'Approved' : 'Pending'}) · Organizer (${currentMember?.organizerApproved ? 'Approved' : 'Pending'}). Both are required to enter and schedule scores.`
                : !myTeam && !isOrganizer
                ? 'Open Teams & Roster to attach yourself to a team, upload your gallery profile picture, and request scoring access.'
                : 'You are authorized to schedule matches and enter live scores for your team.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canScheduleOrScoreAny ? (
              <button
                type="button"
                onClick={onOpenScheduleMatch}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" />
                Schedule Match
              </button>
            ) : !myTeam ? (
              <button
                type="button"
                onClick={() => onNavigateTab('teams')}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Join a Team Roster
              </button>
            ) : myPendingRequest ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg whitespace-nowrap">
                <Clock className="w-3.5 h-3.5" />
                Approval Pending
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowRequestBox((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" />
                {isMyTeamCaptain ? 'Request Organizer Permission' : 'Request Scoring & Schedule Approval'}
              </button>
            )}
          </div>
        </div>

        {showRequestBox && !canScheduleOrScoreAny && !myPendingRequest && myTeam && (
          <form
            onSubmit={handleSendPermissionRequest}
            className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              maxLength={240}
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder={
                isMyTeamCaptain
                  ? 'Optional note for the Tournament Organizer...'
                  : 'Optional note for your Team Captain and Tournament Organizer...'
              }
              className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={sendingRequest}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingRequest ? 'Submitting...' : 'Submit Request'}
            </button>
          </form>
        )}

        {requestError && (
          <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {requestError}
          </p>
        )}
      </div>

      {/* Matches Schedule & Live Scoreboard */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Matches & Live Scores</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tournament.venue} · {tournament.sport} · {tournament.season}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(['all', 'live', 'scheduled', 'final'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredMatches.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">No matches in this view yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {teams.length < 2
                ? 'Add at least two teams in the Teams & Roster tab before scheduling your first match.'
                : canScheduleOrScoreAny
                ? 'Schedule a fixture to begin recording official scores.'
                : 'Matches scheduled by the organizer, authorized captains, or dual-approved players will appear here.'}
            </p>
            {teams.length >= 2 && canScheduleOrScoreAny && (
              <button
                type="button"
                onClick={onOpenScheduleMatch}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
              >
                <CalendarPlus className="w-4 h-4" />
                Schedule First Match
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredMatches.map((match) => {
              const editable = canModifyMatch(match);
              const isFinalLocked = match.status === 'final' && !isOrganizer;
              const statusColor =
                match.status === 'live'
                  ? 'text-emerald-700 font-semibold'
                  : match.status === 'final'
                  ? 'text-slate-700 font-semibold'
                  : 'text-amber-700 font-medium';

              return (
                <div
                  key={match.id}
                  className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className={`capitalize ${statusColor}`}>{match.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatSchedule(match.scheduledAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{match.venue}</span>
                    </div>

                    <div className="mt-2 flex items-center gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {match.homeTeamName}
                        </p>
                      </div>
                      <div className="font-mono tabular-nums text-xl font-bold text-slate-900 px-3 py-1 bg-slate-100 rounded-lg shrink-0">
                        {match.homeScore} — {match.awayScore}
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {match.awayTeamName}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 mt-2">
                      Last updated by {match.lastUpdatedByName} ({match.lastUpdatedByRole})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 justify-end">
                    {editable ? (
                      <button
                        type="button"
                        onClick={() => onEditMatch(match)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Update Score
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-500 whitespace-nowrap">
                        <Lock className="w-3.5 h-3.5" />
                        {isFinalLocked ? 'Finalized (Organizer Only)' : 'Approval Required'}
                      </span>
                    )}

                    {isOrganizer && (
                      <button
                        type="button"
                        onClick={() => onDeleteMatch(match)}
                        aria-label={`Delete match ${match.homeTeamName} vs ${match.awayTeamName}`}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
