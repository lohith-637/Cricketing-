import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, ImagePlus, Shield } from 'lucide-react';
import { SCHEMA_LIMITS, Team, TournamentMember } from '../types/tournament';

interface ProfileSectionProps {
  displayName: string;
  email: string;
  phone: string;
  avatarUrl: string;
  currentMember: TournamentMember | null;
  myTeam?: Team;
  isOrganizer: boolean;
  onOpenAvatarUpload: () => void;
  onSaveProfile: (payload: { displayName: string; phone: string }) => Promise<void>;
}

const ORGANIZER_FALLBACK_IMG = '/src/assets/images/avatar_organizer_portrait_1797183261593.jpg';

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  displayName,
  email,
  phone,
  avatarUrl,
  currentMember,
  myTeam,
  isOrganizer,
  onOpenAvatarUpload,
  onSaveProfile,
}) => {
  const [nameInput, setNameInput] = useState(displayName);
  const [phoneInput, setPhoneInput] = useState(phone);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNameInput(displayName);
    setPhoneInput(phone);
  }, [displayName, phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setError('Display name is required.');
      return;
    }
    setSaving(true);
    setError('');
    setSavedNotice(false);
    try {
      await onSaveProfile({
        displayName: nameInput.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        phone: phoneInput.trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Gallery Profile Picture Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <button
            type="button"
            onClick={onOpenAvatarUpload}
            className="relative w-24 h-24 rounded-full border border-slate-200 bg-slate-100 overflow-hidden shrink-0 group cursor-pointer"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : isOrganizer ? (
              <img
                src={ORGANIZER_FALLBACK_IMG}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="w-full h-full flex items-center justify-center text-xl font-semibold text-slate-600">
                {displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Camera className="w-5 h-5 text-white" />
            </span>
          </button>

          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold text-slate-900">Player Profile Picture</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-lg">
              Upload or update your profile photo directly from your device gallery. Your photo is cropped to a square and automatically synced to your team roster card.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={onOpenAvatarUpload}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4" />
                {avatarUrl ? 'Update Picture from Gallery' : 'Upload Picture from Gallery'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Details Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Account & Contact Details</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Email and phone are stored in your isolated private profile document.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              maxLength={SCHEMA_LIMITS.PHONE_MAX}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+1 555 010 9900"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Verified Google Email
            </label>
            <input
              type="email"
              value={email}
              disabled
              className="w-full px-3 py-2 text-sm bg-slate-50 text-slate-500 border border-slate-200 rounded-lg cursor-not-allowed"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {savedNotice && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Profile details saved.
          </p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Current Tournament Permissions Summary */}
      {currentMember && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-semibold text-slate-900">Active Tournament Permissions</h2>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
            <div className="border-t border-slate-100 pt-3">
              <dt className="text-slate-500">Assigned Role</dt>
              <dd className="text-sm font-semibold text-slate-900 capitalize mt-0.5">
                {isOrganizer ? 'Tournament Organizer' : currentMember.role}
              </dd>
            </div>
            <div className="border-t border-slate-100 pt-3">
              <dt className="text-slate-500">Team</dt>
              <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                {myTeam ? myTeam.name : isOrganizer ? 'All Tournament Teams' : 'Unassigned'}
              </dd>
            </div>
            <div className="border-t border-slate-100 pt-3">
              <dt className="text-slate-500">Score & Schedule Access</dt>
              <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                {isOrganizer
                  ? 'Full Authority'
                  : currentMember.role === 'captain'
                  ? myTeam?.captainScorePermission
                    ? 'Approved by Organizer'
                    : 'Awaiting Organizer Permission'
                  : currentMember.captainApproved && currentMember.organizerApproved
                  ? 'Dual Approved'
                  : `Captain: ${currentMember.captainApproved ? 'Yes' : 'No'} · Org: ${
                      currentMember.organizerApproved ? 'Yes' : 'No'
                    }`}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
};
