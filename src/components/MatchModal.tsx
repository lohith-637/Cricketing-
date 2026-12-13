import React, { useEffect, useState } from 'react';
import { Calendar, ShieldCheck, X } from 'lucide-react';
import { MatchRecord, MatchStatus, MemberRole, SCHEMA_LIMITS, Team } from '../types/tournament';

interface MatchModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  teams: Team[];
  allowedTeamIds?: string[] | null; // null means all teams (organizer)
  match?: MatchRecord | null;
  actorRole: MemberRole;
  actorName: string;
  onClose: () => void;
  onSave: (payload: {
    homeTeamId: string;
    awayTeamId: string;
    homeScore: number;
    awayScore: number;
    scheduledAt: string;
    venue: string;
    status: MatchStatus;
  }) => Promise<void>;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  isOpen,
  mode,
  teams,
  allowedTeamIds,
  match,
  actorRole,
  actorName,
  onClose,
  onSave,
}) => {
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [homeScore, setHomeScore] = useState<number>(0);
  const [awayScore, setAwayScore] = useState<number>(0);
  const [scheduledAt, setScheduledAt] = useState('');
  const [venue, setVenue] = useState('');
  const [status, setStatus] = useState<MatchStatus>('scheduled');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (mode === 'edit' && match) {
      setHomeTeamId(match.homeTeamId);
      setAwayTeamId(match.awayTeamId);
      setHomeScore(match.homeScore);
      setAwayScore(match.awayScore);
      setScheduledAt(match.scheduledAt);
      setVenue(match.venue);
      setStatus(match.status);
    } else {
      const defaultHome =
        allowedTeamIds && allowedTeamIds.length > 0 ? allowedTeamIds[0] : teams[0]?.id || '';
      const defaultAway = teams.find((t) => t.id !== defaultHome)?.id || '';
      setHomeTeamId(defaultHome);
      setAwayTeamId(defaultAway);
      setHomeScore(0);
      setAwayScore(0);
      setScheduledAt(new Date().toISOString().slice(0, 16));
      setVenue('Main Court 1');
      setStatus('scheduled');
    }
  }, [isOpen, mode, match, teams, allowedTeamIds]);

  if (!isOpen) return null;

  const roleLabel =
    actorRole === 'organizer'
      ? 'Tournament Organizer'
      : actorRole === 'captain'
      ? 'Organizer-Approved Captain'
      : 'Captain & Organizer Approved Player';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!homeTeamId || !awayTeamId) {
      setError('Select both Home and Away teams.');
      return;
    }
    if (homeTeamId === awayTeamId) {
      setError('Home and Away teams must be different.');
      return;
    }
    if (
      allowedTeamIds &&
      !allowedTeamIds.includes(homeTeamId) &&
      !allowedTeamIds.includes(awayTeamId)
    ) {
      setError('You can only schedule or update matches involving your own team.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        homeTeamId,
        awayTeamId,
        homeScore,
        awayScore,
        scheduledAt: scheduledAt.trim() || new Date().toISOString().slice(0, 16),
        venue: venue.trim().slice(0, SCHEMA_LIMITS.MATCH_VENUE_MAX) || 'Main Court',
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save match update.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="match-modal-title" className="text-base font-semibold text-slate-900">
              {mode === 'create' ? 'Schedule Match & Enter Score' : 'Update Match Score & Schedule'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Authorized as {roleLabel} · {actorName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5">
            {mode === 'create' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Home Team</label>
                  <select
                    value={homeTeamId}
                    onChange={(e) => setHomeTeamId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Away Team</label>
                  <select
                    value={awayTeamId}
                    onChange={(e) => setAwayTeamId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm font-semibold text-slate-900">
                <span>{match?.homeTeamName}</span>
                <span className="text-xs font-normal text-slate-400">vs</span>
                <span>{match?.awayTeamName}</span>
              </div>
            )}

            {/* Score inputs */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {teams.find((t) => t.id === homeTeamId)?.name || 'Home'} Score
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHomeScore((s) => Math.max(0, s - 1))}
                    className="w-9 h-10 border border-slate-200 bg-white rounded-lg text-slate-700 hover:bg-slate-100 font-mono text-base"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={homeScore}
                    onChange={(e) => setHomeScore(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-10 text-center font-mono tabular-nums text-lg font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setHomeScore((s) => Math.min(9999, s + 1))}
                    className="w-9 h-10 border border-slate-200 bg-white rounded-lg text-slate-700 hover:bg-slate-100 font-mono text-base"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {teams.find((t) => t.id === awayTeamId)?.name || 'Away'} Score
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAwayScore((s) => Math.max(0, s - 1))}
                    className="w-9 h-10 border border-slate-200 bg-white rounded-lg text-slate-700 hover:bg-slate-100 font-mono text-base"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={awayScore}
                    onChange={(e) => setAwayScore(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-10 text-center font-mono tabular-nums text-lg font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setAwayScore((s) => Math.min(9999, s + 1))}
                    className="w-9 h-10 border border-slate-200 bg-white rounded-lg text-slate-700 hover:bg-slate-100 font-mono text-base"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Scheduled Date & Time
                  </span>
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Court / Venue
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MATCH_VENUE_MAX}
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="City Arena Court 1"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Match State</label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['scheduled', 'live', 'final'] as MatchStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                      status === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              {status === 'final' && actorRole !== 'organizer' && (
                <p className="text-xs text-amber-700 mt-1.5">
                  Once marked Final, only the Tournament Organizer can reopen or alter the score.
                </p>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : mode === 'create' ? 'Save Match' : 'Update Match'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
