import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, ShieldCheck, X, XCircle } from 'lucide-react';
import {
  ApprovalRequest,
  ApprovalStatus,
  Team,
  TournamentMember,
} from '../types/tournament';

interface ApprovalsSectionProps {
  currentUserId: string;
  isOrganizer: boolean;
  teams: Team[];
  members: TournamentMember[];
  requests: ApprovalRequest[];
  onReviewRequest: (
    request: ApprovalRequest,
    reviewerRole: 'organizer' | 'captain',
    decision: 'approve' | 'reject'
  ) => Promise<void>;
  onUpdateMemberRole: (
    member: TournamentMember,
    role: 'captain' | 'player',
    teamId: string
  ) => Promise<void>;
}

export const ApprovalsSection: React.FC<ApprovalsSectionProps> = ({
  currentUserId,
  isOrganizer,
  teams,
  members,
  requests,
  onReviewRequest,
  onUpdateMemberRole,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | ApprovalStatus>('pending');
  const [busyId, setBusyId] = useState<string>('');
  const [error, setError] = useState('');

  const captainTeamIds = new Set(
    teams.filter((t) => t.captainUid === currentUserId).map((t) => t.id)
  );

  const visibleRequests = requests.filter((req) =>
    filterStatus === 'all' ? true : req.status === filterStatus
  );

  const handleDecision = async (
    request: ApprovalRequest,
    reviewerRole: 'organizer' | 'captain',
    decision: 'approve' | 'reject'
  ) => {
    setBusyId(`${request.id}_${reviewerRole}`);
    setError('');
    try {
      await onReviewRequest(request, reviewerRole, decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process decision.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          {error}
        </p>
      )}

      {/* Approval Policy Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <p className="text-xs font-semibold text-slate-900">01. Tournament Organizer</p>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Direct authority to schedule matches, update or finalize scores, authorize team captains, and co-sign player requests.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-900">02. Team Captain</p>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Can update team match scores only after receiving explicit permission from the tournament organizer.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-900">03. Team Player</p>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Can enter and schedule scores only after receiving BOTH team captain approval and tournament organizer approval.
          </p>
        </div>
      </div>

      {/* Permission Request Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Score & Schedule Approval Queue</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every approval writes directly to verified Firestore role permissions.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {visibleRequests.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">No {filterStatus === 'all' ? '' : filterStatus} requests</p>
            <p className="text-xs text-slate-500 mt-1">
              When team captains request organizer scoring permission or players request dual approval, they appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visibleRequests.map((req) => {
              const isPlayerReq = req.requestType === 'player_score_schedule';
              const canCaptainReview =
                req.status === 'pending' &&
                isPlayerReq &&
                captainTeamIds.has(req.teamId) &&
                !req.captainApproved;
              const canOrganizerReview =
                req.status === 'pending' && isOrganizer && !req.organizerApproved;

              return (
                <div
                  key={req.id}
                  className="px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{req.requesterName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{req.requesterRole}</span>
                      <span aria-hidden="true">·</span>
                      <span>{req.teamName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          req.status === 'approved'
                            ? 'text-emerald-700 font-semibold'
                            : req.status === 'rejected'
                            ? 'text-red-700 font-semibold'
                            : 'text-amber-700 font-semibold'
                        }
                      >
                        {req.status === 'approved'
                          ? 'Approved'
                          : req.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending Review'}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-slate-900">
                      {isPlayerReq
                        ? 'Player request to enter scores and schedule team matches'
                        : 'Captain request for organizer permission to update match scores'}
                    </p>

                    {req.note && (
                      <p className="text-xs text-slate-600 leading-relaxed">{req.note}</p>
                    )}

                    {/* Transparent sign-off tracker */}
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                      {isPlayerReq && (
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            req.captainApproved ? 'text-emerald-700 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {req.captainApproved ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          Captain Sign-Off: {req.captainApproved ? 'Approved' : 'Waiting'}
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          req.organizerApproved ? 'text-emerald-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {req.organizerApproved ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : req.status === 'rejected' ? (
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                        )}
                        Organizer Sign-Off: {req.organizerApproved ? 'Approved' : 'Waiting'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canCaptainReview && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `${req.id}_captain`}
                          onClick={() => void handleDecision(req, 'captain', 'approve')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Captain Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `${req.id}_captain`}
                          onClick={() => void handleDecision(req, 'captain', 'reject')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    )}

                    {canOrganizerReview && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `${req.id}_organizer`}
                          onClick={() => void handleDecision(req, 'organizer', 'approve')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Organizer Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `${req.id}_organizer`}
                          onClick={() => void handleDecision(req, 'organizer', 'reject')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Organizer Member Directory */}
      {isOrganizer && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Signed-In Tournament Members</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Assign signed-in members to teams or promote them to Team Captain.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Team</th>
                  <th className="py-3 px-6 text-right">Approvals</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((member) => {
                  const isOrgMember = member.role === 'organizer';
                  return (
                    <tr key={member.userId}>
                      <td className="py-3 px-6 font-medium text-slate-900">
                        {member.displayName}
                        {member.userId === currentUserId ? ' (You)' : ''}
                      </td>
                      <td className="py-3 px-4">
                        {isOrgMember ? (
                          <span className="text-xs font-semibold text-emerald-700">Organizer</span>
                        ) : (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              void onUpdateMemberRole(
                                member,
                                e.target.value as 'captain' | 'player',
                                member.teamId
                              )
                            }
                            className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                          >
                            <option value="player">Player</option>
                            <option value="captain">Captain</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isOrgMember ? (
                          <span className="text-xs text-slate-500">All Teams</span>
                        ) : (
                          <select
                            value={member.teamId}
                            onChange={(e) =>
                              void onUpdateMemberRole(
                                member,
                                member.role === 'captain' ? 'captain' : 'player',
                                e.target.value
                              )
                            }
                            className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                          >
                            <option value="">Unassigned</option>
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right text-xs text-slate-600">
                        {isOrgMember
                          ? 'Full Authority'
                          : `Captain: ${member.captainApproved ? 'Yes' : 'No'} · Organizer: ${
                              member.organizerApproved ? 'Yes' : 'No'
                            }`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
