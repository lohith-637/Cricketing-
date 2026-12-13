import React, { useMemo, useState } from 'react';
import { CalendarPlus, Trophy, Users } from 'lucide-react';
import { MatchRecord, Team, Tournament } from '../types/tournament';

interface PointsTableSectionProps {
  tournament: Tournament;
  teams: Team[];
  matches: MatchRecord[];
  canScheduleMatch: boolean;
  onOpenScheduleMatch: () => void;
  onNavigateTeams: () => void;
}

type ScoringPreset = '2-1-0' | '3-1-0';
type MatchScope = 'final' | 'live_and_final';

interface TeamStandingRow {
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  points: number;
  recentForm: Array<'W' | 'D' | 'L'>;
}

export const PointsTableSection: React.FC<PointsTableSectionProps> = ({
  tournament,
  teams,
  matches,
  canScheduleMatch,
  onOpenScheduleMatch,
  onNavigateTeams,
}) => {
  const defaultPreset: ScoringPreset =
    tournament.sport.toLowerCase().includes('foot') ||
    tournament.sport.toLowerCase().includes('soccer')
      ? '3-1-0'
      : '2-1-0';

  const [scoringPreset, setScoringPreset] = useState<ScoringPreset>(defaultPreset);
  const [matchScope, setMatchScope] = useState<MatchScope>('live_and_final');

  const winPoints = scoringPreset === '3-1-0' ? 3 : 2;
  const drawPoints = 1;

  const countedMatches = useMemo(
    () =>
      matches.filter((m) =>
        matchScope === 'final' ? m.status === 'final' : m.status === 'final' || m.status === 'live'
      ),
    [matches, matchScope]
  );

  const standings = useMemo<TeamStandingRow[]>(() => {
    const map = new Map<string, TeamStandingRow>();

    for (const team of teams) {
      map.set(team.id, {
        team,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        diff: 0,
        points: 0,
        recentForm: [],
      });
    }

    const chronological = [...countedMatches].sort((a, b) =>
      a.scheduledAt.localeCompare(b.scheduledAt)
    );

    for (const match of chronological) {
      const home = map.get(match.homeTeamId);
      const away = map.get(match.awayTeamId);
      if (!home || !away) continue;

      home.played += 1;
      away.played += 1;
      home.pointsFor += match.homeScore;
      home.pointsAgainst += match.awayScore;
      away.pointsFor += match.awayScore;
      away.pointsAgainst += match.homeScore;

      if (match.homeScore > match.awayScore) {
        home.won += 1;
        home.points += winPoints;
        home.recentForm.push('W');

        away.lost += 1;
        away.recentForm.push('L');
      } else if (match.awayScore > match.homeScore) {
        away.won += 1;
        away.points += winPoints;
        away.recentForm.push('W');

        home.lost += 1;
        home.recentForm.push('L');
      } else {
        home.drawn += 1;
        home.points += drawPoints;
        home.recentForm.push('D');

        away.drawn += 1;
        away.points += drawPoints;
        away.recentForm.push('D');
      }
    }

    return Array.from(map.values())
      .map((row) => ({
        ...row,
        diff: row.pointsFor - row.pointsAgainst,
        recentForm: row.recentForm.slice(-5),
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
        if (b.won !== a.won) return b.won - a.won;
        return a.team.name.localeCompare(b.team.name);
      });
  }, [teams, countedMatches, winPoints, drawPoints]);

  const leader = standings.find((row) => row.played > 0) ?? standings[0];
  const finalMatchesCount = matches.filter((m) => m.status === 'final').length;
  const liveMatchesCount = matches.filter((m) => m.status === 'live').length;

  return (
    <div className="space-y-6">
      {/* Top summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Current Leader</p>
          <p className="text-lg font-semibold text-slate-900 mt-1 truncate">
            {leader && leader.played > 0 ? leader.team.name : 'No matches counted yet'}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
            {leader && leader.played > 0
              ? `${leader.points} pts · ${leader.won}W-${leader.drawn}D-${leader.lost}L`
              : `${teams.length} teams registered`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Matches Counted</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {countedMatches.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {finalMatchesCount} final · {liveMatchesCount} live
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Points System</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-emerald-700 mt-1">
            Win {winPoints} · Draw {drawPoints} · Loss 0
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Tie-breaker: Points, Diff (+/-), Scored
          </p>
        </div>
      </div>

      {/* Main Points Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tournament.name} — Points Table
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tournament.sport} · {tournament.season} · Automatically updated from verified match scores
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Scope Toggle */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMatchScope('live_and_final')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  matchScope === 'live_and_final'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live + Final
              </button>
              <button
                type="button"
                onClick={() => setMatchScope('final')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  matchScope === 'final'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Final Only
              </button>
            </div>

            {/* Scoring Rule Toggle */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setScoringPreset('2-1-0')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                  scoringPreset === '2-1-0'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2-1-0
              </button>
              <button
                type="button"
                onClick={() => setScoringPreset('3-1-0')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                  scoringPreset === '3-1-0'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3-1-0
              </button>
            </div>
          </div>
        </div>

        {teams.length === 0 ? (
          <div className="p-10 text-center">
            <Trophy className="w-7 h-7 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800">No teams in this tournament yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Add teams and record match scores to generate live standings and rankings.
            </p>
            <button
              type="button"
              onClick={onNavigateTeams}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              Go to Teams & Roster
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-6 pr-3 w-12">#</th>
                    <th className="py-3 px-4">Team</th>
                    <th className="py-3 px-3 text-right" title="Matches Played">
                      P
                    </th>
                    <th className="py-3 px-3 text-right" title="Wins">
                      W
                    </th>
                    <th className="py-3 px-3 text-right" title="Draws">
                      D
                    </th>
                    <th className="py-3 px-3 text-right" title="Losses">
                      L
                    </th>
                    <th className="py-3 px-3 text-right" title="Points / Goals Scored">
                      PF
                    </th>
                    <th className="py-3 px-3 text-right" title="Points / Goals Against">
                      PA
                    </th>
                    <th className="py-3 px-3 text-right" title="Point Differential">
                      +/-
                    </th>
                    <th className="py-3 px-4 text-right">Form</th>
                    <th className="py-3 pl-3 pr-6 text-right font-semibold text-slate-700">
                      PTS
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {standings.map((row, idx) => {
                    const rank = idx + 1;
                    const isFirst = rank === 1 && row.played > 0;
                    return (
                      <tr
                        key={row.team.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-xs font-semibold">
                          <span className={isFirst ? 'text-emerald-700' : 'text-slate-500'}>
                            {rank}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {row.team.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{row.team.shortCode}</span>
                              {row.team.captainName && row.team.captainName !== 'Unassigned' && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>Capt. {row.team.captainName}</span>
                                </>
                              )}
                            </p>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.played}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                          {row.won}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {row.drawn}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-red-700">
                          {row.lost}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.pointsFor}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-500">
                          {row.pointsAgainst}
                        </td>
                        <td
                          className={`py-3.5 px-3 text-right font-mono tabular-nums font-medium ${
                            row.diff > 0
                              ? 'text-emerald-700'
                              : row.diff < 0
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {row.diff > 0 ? `+${row.diff}` : row.diff}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono text-xs">
                          {row.recentForm.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <span className="inline-flex items-center justify-end gap-1.5">
                              {row.recentForm.map((res, rIdx) => (
                                <span
                                  key={rIdx}
                                  className={
                                    res === 'W'
                                      ? 'text-emerald-700 font-semibold'
                                      : res === 'L'
                                      ? 'text-red-700 font-semibold'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {res}
                                </span>
                              ))}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums text-base font-bold text-slate-900">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {countedMatches.length === 0 && (
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  {matchScope === 'final' && liveMatchesCount > 0
                    ? `There ${liveMatchesCount === 1 ? 'is 1 live match' : `are ${liveMatchesCount} live matches`} in progress. Switch to "Live + Final" or mark a match Final to update standings.`
                    : 'No live or finalized matches recorded yet. Standings update automatically once scores are entered.'}
                </p>
                {canScheduleMatch && teams.length >= 2 && (
                  <button
                    type="button"
                    onClick={onOpenScheduleMatch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap self-start sm:self-auto"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Schedule Match
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
