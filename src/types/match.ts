export type BallType = 'normal' | 'wide' | 'no-ball' | 'bye' | 'leg-bye';
export type DismissalType = 'bowled' | 'caught' | 'lbw' | 'stumped' | 'run-out' | 'hit-wicket';

export interface Player { id: string; name: string; }
export interface MatchSettings { totalOvers: number; wideCountsAsRun: boolean; noBallCountsAsRun: boolean; teamASize: number; teamBSize: number; teamAColor: string; teamBColor: string; }

export interface BatsmanStats extends Player {
  runs: number; balls: number; fours: number; sixes: number; isOut: boolean; 
  dismissalType?: DismissalType;
  fielderName?: string;
  bowlerName?: string;
}

export interface BowlerStats extends Player {
  overs: number; balls: number; maidens: number; runs: number; wickets: number; wides?: number; noBalls?: number;
}

export interface BallEvent {
  id: string;
  ballNumber: number;
  overNumber: number;
  runs: number;
  extraRuns: number;
  ballType: BallType;
  isWicket: boolean;
  dismissalType?: DismissalType;
  fielderName?: string;
  batsmanId: string;
  outBatsmanId?: string;
  newBatsman?: BatsmanStats;
  bowlerId: string;
  isLegal: boolean;
  timestamp: number;
}

export interface Innings {
  battingTeamId: string; bowlingTeamId: string; totalRuns: number; wickets: number;
  overs: number; balls: number; extras: { wides: number; noBalls: number; byes: number; legByes: number };
  batsmen: BatsmanStats[]; bowlers: BowlerStats[];
  currentBatsmen: { striker: BatsmanStats | null; nonStriker: BatsmanStats | null };
  currentBowler: BowlerStats | null;
  ballEvents: BallEvent[]; currentOverEvents: BallEvent[]; runsPerOver: number[];
}

export interface MatchResult { type: 'win-runs' | 'win-wickets' | 'tie'; winnerTeamId?: string; margin?: number; description: string; }

export interface Match {
  id: string; createdAt: number; status: 'LIVE' | 'COMPLETED'; phase: 'toss' | 'player-selection' | 'innings1' | 'innings-break' | 'innings2' | 'completed';
  teamA: Player; teamB: Player; tossWinnerId?: string; tossDecision?: 'bat' | 'bowl';
  settings: MatchSettings; currentInnings: 1 | 2;
  firstInnings: Innings | null; secondInnings: Innings | null; result?: MatchResult;
  /** Named roster for each team. Optional — can be empty or partial. */
  teamARoster: string[];
  teamBRoster: string[];
}

// Utility functions used in ScoringScreen
export const generateId = () => Math.random().toString(36).substring(2, 9);
export const createInnings = (battingId: string, bowlingId: string): Innings => ({
  battingTeamId: battingId, bowlingTeamId: bowlingId, totalRuns: 0, wickets: 0, overs: 0, balls: 0,
  extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 }, batsmen: [], bowlers: [],
  currentBatsmen: { striker: null, nonStriker: null }, currentBowler: null,
  ballEvents: [], currentOverEvents: [], runsPerOver: []
});
export const createBatsmanStats = (name: string): BatsmanStats => ({ id: generateId(), name, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false });
export const createBowlerStats = (name: string): BowlerStats => ({ id: generateId(), name, overs: 0, balls: 0, maidens: 0, runs: 0, wickets: 0 });
export const formatOvers = (overs: number, balls: number) => `${overs}.${balls}`;
export const calculateRunRate = (runs: number, overs: number, balls: number) => {
  const totalOvers = overs + balls / 6;
  return totalOvers === 0 ? 0 : runs / totalOvers;
};
export const calculateRequiredRunRate = (target: number, runs: number, ballsRemaining: number) => {
  if (ballsRemaining <= 0) return 0;
  return ((target - runs) / ballsRemaining) * 6;
};
export const calculateStrikeRate = (runs: number, balls: number) => (balls === 0 ? 0 : (runs / balls) * 100);
export const calculateEconomy = (runs: number, overs: number, balls: number) => {
  const totalOvers = overs + balls / 6;
  return totalOvers === 0 ? 0 : runs / totalOvers;
};

export const formatDismissal = (stats: BatsmanStats) => {
  if (!stats.isOut || !stats.dismissalType) return 'not out';
  
  const { dismissalType: type, fielderName: f, bowlerName: b } = stats;
  
  switch (type) {
    case 'bowled': return `b ${b || ''}`;
    case 'caught': 
      if (f === 'c & b') return 'c & b ' + (b || '');
      return `c ${f || 'fielder'} b ${b || 'bowler'}`;
    case 'lbw': return `lbw b ${b || ''}`;
    case 'stumped': return `st. ${f || 'wk'} b ${b || ''}`;
    case 'run-out': return `run out (${f || ''})`;
    case 'hit-wicket': return `hit wicket b ${b || ''}`;
    default: return (type as string).replace('-', ' ');
  }
};