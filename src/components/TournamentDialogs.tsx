import React, { useState } from 'react';
import { X } from 'lucide-react';
import { SCHEMA_LIMITS } from '../types/tournament';

interface CreateTournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    sport: string;
    season: string;
    venue: string;
  }) => Promise<void>;
}

export const CreateTournamentModal: React.FC<CreateTournamentModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [sport, setSport] = useState('Basketball');
  const [season, setSeason] = useState('Winter 2026');
  const [venue, setVenue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Tournament name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreate({
        name: name.trim().slice(0, SCHEMA_LIMITS.TOURNAMENT_NAME_MAX),
        sport: sport.trim().slice(0, SCHEMA_LIMITS.SPORT_MAX) || 'Basketball',
        season: season.trim().slice(0, SCHEMA_LIMITS.SEASON_MAX) || '2026',
        venue: venue.trim().slice(0, SCHEMA_LIMITS.VENUE_MAX) || 'Main Arena',
      });
      setName('');
      setVenue('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create tournament.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-tournament-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="create-tournament-title" className="text-base font-semibold text-slate-900">
              Create Tournament
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              You will be assigned as Tournament Organizer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tournament Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={SCHEMA_LIMITS.TOURNAMENT_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. City Championship 2026"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sport *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={SCHEMA_LIMITS.SPORT_MAX}
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                  placeholder="Basketball / Football / Cricket"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Season *</label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.SEASON_MAX}
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  placeholder="Winter 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Primary Venue</label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.VENUE_MAX}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="City Sports Complex"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create Tournament'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface JoinTournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (joinCode: string) => Promise<void>;
}

export const JoinTournamentModal: React.FC<JoinTournamentModalProps> = ({
  isOpen,
  onClose,
  onJoin,
}) => {
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Enter the tournament join code.');
      return;
    }
    setJoining(true);
    setError('');
    try {
      await onJoin(code.trim().toUpperCase());
      setCode('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join tournament.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-tournament-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="join-tournament-title" className="text-base font-semibold text-slate-900">
              Join Tournament via Code
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ask your Tournament Organizer for the invite code (e.g. CTL-8X4K2P).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tournament Join Code
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.JOIN_CODE_MAX}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CTL-XXXXXX"
                className="w-full px-3 py-2.5 text-sm font-mono uppercase tracking-wider border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={joining}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {joining ? 'Joining...' : 'Join Tournament'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
