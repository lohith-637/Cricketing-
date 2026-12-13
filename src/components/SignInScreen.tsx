import React, { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
}

const ARENA_HERO_SRC = '/src/assets/images/tournament_hero_arena_1797183262698.jpg';

export const SignInScreen: React.FC<SignInScreenProps> = ({ onSignIn }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    setError('');
    try {
      await onSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar Contract: 3 zones, 1-line brand, concise nav, 1 primary action */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Courtline
          </span>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#permissions" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Permissions
            </a>
            <a href="#rosters" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Rosters
            </a>
            <a href="#scoring" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Live Scoring
            </a>
          </nav>

          <button
            type="button"
            disabled={loading}
            onClick={handleClick}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-7xl mx-auto w-full px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left column */}
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium text-emerald-700 mb-3">
                  Tournament Operations · Verified Match Scoring
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight max-w-xl">
                  Permission-gated scoring and rosters for every court.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed mt-5 max-w-lg">
                  Organizers control official scores and authorize team captains. With both captain and organizer sign-off, team players can schedule matches and enter live scores, upload profile photos from their gallery, and join rosters built from device contacts.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleClick}
                    className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <span>{loading ? 'Connecting Google Account...' : 'Continue with Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {error && (
                  <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 max-w-md">
                    {error}
                  </p>
                )}
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div id="permissions">
                  <p className="text-xs font-semibold text-slate-900">01. Organizer Gate</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Captains require explicit organizer approval before updating match scores.
                  </p>
                </div>
                <div id="scoring">
                  <p className="text-xs font-semibold text-slate-900">02. Dual Sign-Off</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Players schedule and enter scores only with both captain and organizer approval.
                  </p>
                </div>
                <div id="rosters">
                  <p className="text-xs font-semibold text-slate-900">03. Fast Rosters</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Add players from device contacts or manually, with gallery profile photos.
                  </p>
                </div>
              </div>
            </div>

            {/* Right column editorial arena showcase */}
            <div className="lg:col-span-7 flex">
              <div className="relative w-full min-h-[320px] lg:min-h-[480px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                {!imgFailed ? (
                  <img
                    src={ARENA_HERO_SRC}
                    alt="Championship indoor basketball arena ready for tournament play"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950 flex items-center justify-center p-8">
                    <ShieldCheck className="w-16 h-16 text-emerald-400/70" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex flex-col justify-end p-6 sm:p-8">
                  <p className="text-xs text-slate-300 font-medium">
                    Role-enforced database rules · Real-time sync
                  </p>
                  <p className="font-display text-lg sm:text-xl font-semibold text-white mt-1 max-w-lg">
                    Every score change records the verified organizer, captain, or dual-approved player behind it.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
