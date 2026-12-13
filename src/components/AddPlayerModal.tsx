import React, { useEffect, useRef, useState } from 'react';
import {
  BookUser,
  Check,
  FileUp,
  ImagePlus,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AddedViaSource,
  ImportedContact,
  PlayerRole,
  SCHEMA_LIMITS,
  Team,
} from '../types/tournament';
import {
  isNativeContactPickerSupported,
  parseContactsFile,
  pickFromNativeDeviceContacts,
} from '../utils/contactParser';
import { processGalleryImage } from '../utils/imageProcessor';

interface AddPlayerModalProps {
  isOpen: boolean;
  teams: Team[];
  defaultTeamId?: string;
  canAssignCaptainRole: boolean;
  onClose: () => void;
  onSubmitPlayers: (payload: {
    teamId: string;
    addedVia: AddedViaSource;
    players: Array<{
      displayName: string;
      jerseyNumber: string;
      position: string;
      role: PlayerRole;
      email: string;
      phone: string;
      photoDataUrl?: string;
    }>;
  }) => Promise<void>;
}

export const AddPlayerModal: React.FC<AddPlayerModalProps> = ({
  isOpen,
  teams,
  defaultTeamId,
  canAssignCaptainRole,
  onClose,
  onSubmitPlayers,
}) => {
  const [mode, setMode] = useState<'manual' | 'contacts'>('manual');
  const [teamId, setTeamId] = useState<string>(defaultTeamId || teams[0]?.id || '');

  // Manual entry state
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [position, setPosition] = useState('');
  const [role, setRole] = useState<PlayerRole>('player');
  const [manualPhotoUrl, setManualPhotoUrl] = useState<string>('');
  const manualPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Contacts import state
  const [contacts, setContacts] = useState<ImportedContact[]>([]);
  const [contactFilter, setContactFilter] = useState('');
  const contactFileRef = useRef<HTMLInputElement | null>(null);
  const nativeSupported = isNativeContactPickerSupported();

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTeamId(defaultTeamId || teams[0]?.id || '');
      setDisplayName('');
      setPhone('');
      setEmail('');
      setJerseyNumber('');
      setPosition('');
      setRole('player');
      setManualPhotoUrl('');
      setContacts([]);
      setContactFilter('');
      setStatusMessage('');
      setError('');
    }
  }, [isOpen, defaultTeamId, teams]);

  if (!isOpen) return null;

  const handleManualPhotoPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const processed = await processGalleryImage(file, { size: 192, zoom: 1 });
      setManualPhotoUrl(processed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process selected photo.');
    }
  };

  const handlePickNativeContacts = async () => {
    setError('');
    setStatusMessage('');
    try {
      const picked = await pickFromNativeDeviceContacts();
      if (picked.length === 0) {
        setStatusMessage('No contacts were selected.');
        return;
      }
      setContacts((prev) => [...picked, ...prev]);
      setStatusMessage(`Loaded ${picked.length} contact${picked.length === 1 ? '' : 's'} from your device.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the device contact list.');
    }
  };

  const handleImportContactFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setStatusMessage('');
    try {
      const parsed = await parseContactsFile(file);
      if (parsed.length === 0) {
        setError('No valid contacts were found in that file. Export contacts as .vcf (vCard) or .csv.');
        return;
      }
      setContacts((prev) => [...parsed, ...prev]);
      setStatusMessage(`Imported ${parsed.length} contact${parsed.length === 1 ? '' : 's'} from ${file.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read contact file.');
    } finally {
      event.target.value = '';
    }
  };

  const toggleContactSelected = (id: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c))
    );
  };

  const updateContactField = (id: string, field: 'jerseyNumber' | 'position', value: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const visibleContacts = contacts.filter((c) => {
    if (!contactFilter.trim()) return true;
    const q = contactFilter.toLowerCase();
    return (
      c.displayName.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  const selectedContactsCount = contacts.filter((c) => c.selected).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!teamId) {
      setError('Select a team before adding players.');
      return;
    }

    if (mode === 'manual') {
      if (!displayName.trim()) {
        setError('Player full name is required.');
        return;
      }
      setSubmitting(true);
      try {
        await onSubmitPlayers({
          teamId,
          addedVia: 'manual',
          players: [
            {
              displayName: displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
              phone: phone.trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
              email: email.trim().slice(0, SCHEMA_LIMITS.EMAIL_MAX),
              jerseyNumber: jerseyNumber.trim().slice(0, SCHEMA_LIMITS.JERSEY_MAX),
              position: position.trim().slice(0, SCHEMA_LIMITS.POSITION_MAX),
              role: canAssignCaptainRole ? role : 'player',
              photoDataUrl: manualPhotoUrl || undefined,
            },
          ],
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to add player.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const chosen = contacts.filter((c) => c.selected);
    if (chosen.length === 0) {
      setError('Import and select at least one contact to add.');
      return;
    }
    if (chosen.length > 25) {
      setError('Please add up to 25 contacts at a time.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPlayers({
        teamId,
        addedVia: 'contacts',
        players: chosen.map((c) => ({
          displayName: c.displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
          phone: c.phone.trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
          email: c.email.trim().slice(0, SCHEMA_LIMITS.EMAIL_MAX),
          jerseyNumber: c.jerseyNumber.trim().slice(0, SCHEMA_LIMITS.JERSEY_MAX),
          position: c.position.trim().slice(0, SCHEMA_LIMITS.POSITION_MAX),
          role: 'player',
          photoDataUrl: c.photoDataUrl,
        })),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import selected contacts.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-player-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="add-player-title" className="text-base font-semibold text-slate-900">
              Add Players to Roster
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter details manually or import directly from your device contact list.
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Target team + mode switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Target Team
                </label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.shortCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('manual');
                    setError('');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'manual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Manual Entry
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('contacts');
                    setError('');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'contacts'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookUser className="w-3.5 h-3.5" />
                  Device Contacts
                </button>
              </div>
            </div>

            {mode === 'manual' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
                  <div className="w-16 h-16 rounded-full border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                    {manualPhotoUrl ? (
                      <img
                        src={manualPhotoUrl}
                        alt="Player gallery preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">Profile Picture (Optional)</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Upload from gallery now, or let the player upload later from their profile.
                    </p>
                    <input
                      ref={manualPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleManualPhotoPick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => manualPhotoInputRef.current?.click()}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-700" />
                      {manualPhotoUrl ? 'Change Gallery Photo' : 'Choose from Gallery'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex Rivera"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      maxLength={SCHEMA_LIMITS.PHONE_MAX}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 014 2901"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      maxLength={SCHEMA_LIMITS.EMAIL_MAX}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jersey Number
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.JERSEY_MAX}
                      value={jerseyNumber}
                      onChange={(e) => setJerseyNumber(e.target.value)}
                      placeholder="14"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Position
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.POSITION_MAX}
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      placeholder="Guard / Midfielder / Striker"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>

                  {canAssignCaptainRole && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Roster Role
                      </label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as PlayerRole)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      >
                        <option value="player">Team Player</option>
                        <option value="captain">Team Captain</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handlePickNativeContacts}
                    disabled={!nativeSupported}
                    className={`flex items-start gap-3 p-4 text-left border rounded-lg transition-colors ${
                      nativeSupported
                        ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 cursor-pointer'
                        : 'border-slate-200 bg-slate-50 opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <Smartphone className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        Open Device Contact List
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {nativeSupported
                          ? 'Select multiple players directly from your phone contacts.'
                          : 'Available on supported mobile browsers. Use vCard / CSV import on desktop.'}
                      </p>
                    </div>
                  </button>

                  <input
                    ref={contactFileRef}
                    type="file"
                    accept=".vcf,.vcard,.csv,text/vcard,text/csv"
                    onChange={handleImportContactFile}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => contactFileRef.current?.click()}
                    className="flex items-start gap-3 p-4 text-left border border-slate-200 bg-white rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
                  >
                    <FileUp className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        Import Contacts File (.vcf / .csv)
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        Works on iOS, Android, macOS, Windows, and Google Contacts exports.
                      </p>
                    </div>
                  </button>
                </div>

                {statusMessage && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {statusMessage}
                  </p>
                )}

                {contacts.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={contactFilter}
                        onChange={(e) => setContactFilter(e.target.value)}
                        placeholder="Filter imported contacts..."
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                      />
                      <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                        {selectedContactsCount} of {contacts.length} selected
                      </span>
                    </div>

                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {visibleContacts.map((contact) => (
                        <div
                          key={contact.id}
                          className="p-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70"
                        >
                          <button
                            type="button"
                            onClick={() => toggleContactSelected(contact.id)}
                            className="flex items-center gap-3 text-left flex-1 min-w-0"
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                contact.selected
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {contact.selected && <Check className="w-3 h-3" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {contact.displayName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {[contact.phone, contact.email].filter(Boolean).join(' · ') || 'No phone or email'}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                            <input
                              type="text"
                              value={contact.jerseyNumber}
                              maxLength={SCHEMA_LIMITS.JERSEY_MAX}
                              onChange={(e) =>
                                updateContactField(contact.id, 'jerseyNumber', e.target.value)
                              }
                              placeholder="#"
                              aria-label={`Jersey number for ${contact.displayName}`}
                              className="w-14 px-2 py-1 text-xs font-mono border border-slate-200 rounded bg-white focus:outline-none focus:border-emerald-600"
                            />
                            <input
                              type="text"
                              value={contact.position}
                              maxLength={SCHEMA_LIMITS.POSITION_MAX}
                              onChange={(e) =>
                                updateContactField(contact.id, 'position', e.target.value)
                              }
                              placeholder="Position"
                              aria-label={`Position for ${contact.displayName}`}
                              className="w-28 px-2 py-1 text-xs border border-slate-200 rounded bg-white focus:outline-none focus:border-emerald-600"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg p-6 text-center bg-slate-50/50">
                    <p className="text-sm font-medium text-slate-800">No contacts loaded yet</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      Pick contacts from your phone book or upload a .vcf / .csv contacts file to review and add players to the roster. Contact details are stored securely and isolated to organizers and team captains.
                    </p>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (mode === 'contacts' && selectedContactsCount === 0)}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {submitting
                ? 'Adding...'
                : mode === 'manual'
                ? 'Add Player'
                : `Import ${selectedContactsCount} Player${selectedContactsCount === 1 ? '' : 's'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
