import React, { createContext, useContext, useReducer, useCallback, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Match,
  Innings,
  BallEvent,
  BatsmanStats,
  BowlerStats,
  DismissalType,
  MatchResult,
  MatchSettings,
  generateId,
  createInnings,
} from '../types/match';

const STORAGE_KEY_ACTIVE = '@cricket_active_match';
const STORAGE_KEY_HISTORY = '@cricket_history';
const MAX_HISTORY = 30;

// ─── State ────────────────────────────────────────────────────────────────────

interface MatchState {
  match: Match | null;
  /** Deep-copy of innings BEFORE each ball is applied. Pop to undo. */
  inningsSnapshots: Innings[];
}

// ─── Action Types ─────────────────────────────────────────────────────────────

export type Action =
  | { type: 'CREATE_MATCH'; payload: { teamAName: string; teamBName: string; settings: MatchSettings; teamARoster?: string[]; teamBRoster?: string[] } }
  | { type: 'SET_TOSS'; payload: { winnerId: string; decision: 'bat' | 'bowl' } }
  | { type: 'START_INNINGS'; payload: { striker: BatsmanStats; nonStriker: BatsmanStats; bowler: BowlerStats } }
  | { type: 'RECORD_BALL'; payload: BallEvent }
  | { type: 'UNDO_BALL' }
  | { type: 'CHANGE_BOWLER'; payload: BowlerStats }
  | { type: 'SWAP_BATSMEN' }
  | { type: 'END_INNINGS' }
  | { type: 'START_SECOND_INNINGS'; payload: { striker: BatsmanStats; nonStriker: BatsmanStats; bowler: BowlerStats } }
  | { type: 'END_MATCH'; payload: MatchResult }
  | { type: 'UPDATE_SETTINGS'; payload: Partial<MatchSettings> }
  | { type: 'UPDATE_TOSS'; payload: { winnerId: string; decision: 'bat' | 'bowl' } }
  | { type: 'START_SUPER_OVER'; payload: { striker: BatsmanStats; nonStriker: BatsmanStats; bowler: BowlerStats } }
  | { type: 'UPDATE_PLAYER_NAME'; payload: { playerId: string; newName: string; playerType: 'batsman' | 'bowler' } }
  | { type: 'RESUME_MATCH'; payload: Match }
  | { type: 'RESET_MATCH' }
  | { type: 'DECLARE_ALL_OUT' }
  | { type: 'UPDATE_ROSTER'; payload: { team: 'A' | 'B'; roster: string[] } }
  | { type: '_HYDRATE'; payload: MatchState };

// ─── Pure ball application ────────────────────────────────────────────────────

const applyBallToInnings = (innings: Innings, event: BallEvent): Innings => {
  const updated = { ...innings };

  // runs
  updated.totalRuns = innings.totalRuns + event.runs + event.extraRuns;

  // extras breakdown
  const ex = { ...innings.extras };
  if (event.ballType === 'wide') ex.wides += event.extraRuns;
  else if (event.ballType === 'no-ball') ex.noBalls += 1;
  else if (event.ballType === 'bye') ex.byes += event.extraRuns;
  else if (event.ballType === 'leg-bye') ex.legByes += event.extraRuns;
  updated.extras = ex;

  // ball / over counter
  let newOvers = innings.overs;
  let newBalls = innings.balls;
  let overJustCompleted = false;
  let isMaiden = false;

  if (event.isLegal) {
    newBalls += 1;
    if (newBalls === 6) {
      newOvers += 1;
      newBalls = 0;
      overJustCompleted = true;

      const overEvents = [...innings.currentOverEvents, event];
      const overRuns = overEvents.reduce((s, e) => s + e.runs + e.extraRuns, 0);
      const perOver = [...innings.runsPerOver];
      perOver[innings.overs] = overRuns;
      updated.runsPerOver = perOver;

      // maiden: no batting runs, no wide/no-ball penalty
      const battingRuns = overEvents.reduce(
        (s, e) => (e.ballType === 'normal' || e.ballType === 'bye' || e.ballType === 'leg-bye' ? s + e.runs : s),
        0
      );
      const penalties = overEvents.reduce(
        (s, e) => (e.ballType === 'wide' || e.ballType === 'no-ball' ? s + e.extraRuns : s),
        0
      );
      isMaiden = battingRuns === 0 && penalties === 0;
      updated.currentOverEvents = [];
    } else {
      updated.currentOverEvents = [...innings.currentOverEvents, event];
    }
  } else {
    updated.currentOverEvents = [...innings.currentOverEvents, event];
  }
  updated.overs = newOvers;
  updated.balls = newBalls;

  // Wicket handling
  if (event.isWicket && event.outBatsmanId && event.newBatsman) {
    updated.wickets = innings.wickets + 1;
    const { outBatsmanId, newBatsman, dismissalType, fielderName } = event;
    const bowlerName = innings.currentBowler?.name;

    // Update the out batsman (mark out, add ball faced, add any runs scored on that delivery)
    const linemen = innings.batsmen.map((b) => {
      if (b.id === outBatsmanId) {
        return {
          ...b, isOut: true, dismissalType, fielderName, bowlerName,
          balls: event.isLegal ? b.balls + 1 : b.balls,
          runs: b.id === event.batsmanId ? b.runs + event.runs : b.runs,
          fours: b.id === event.batsmanId && event.runs === 4 ? b.fours + 1 : b.fours,
          sixes: b.id === event.batsmanId && event.runs === 6 ? b.sixes + 1 : b.sixes,
        };
      }
      // For run-out: the striker (who faced the ball) may be different from outBatsmanId
      if (b.id === event.batsmanId && b.id !== outBatsmanId) {
        return {
          ...b,
          balls: event.isLegal ? b.balls + 1 : b.balls,
          runs: b.runs + event.runs,
          fours: event.runs === 4 ? b.fours + 1 : b.fours,
          sixes: event.runs === 6 ? b.sixes + 1 : b.sixes,
        };
      }
      return b;
    });
    linemen.push(newBatsman);
    updated.batsmen = linemen;

    const outWasStriker = innings.currentBatsmen.striker?.id === outBatsmanId;
    updated.currentBatsmen = outWasStriker
      ? { striker: newBatsman, nonStriker: innings.currentBatsmen.nonStriker }
      : { striker: innings.currentBatsmen.striker, nonStriker: newBatsman };
  } else {
    // Regular batsmen updates (runs)
    const batsmen = innings.batsmen.map((b) => {
      if (b.id !== event.batsmanId) return b;
      return {
        ...b,
        runs: b.runs + event.runs,
        balls: event.isLegal ? b.balls + 1 : b.balls,
        fours: event.runs === 4 && event.ballType !== 'wide' ? b.fours + 1 : b.fours,
        sixes: event.runs === 6 ? b.sixes + 1 : b.sixes,
      };
    });
    updated.batsmen = batsmen;
    updated.currentBatsmen = {
      striker: batsmen.find((b) => b.id === innings.currentBatsmen.striker?.id) ?? null,
      nonStriker: batsmen.find((b) => b.id === innings.currentBatsmen.nonStriker?.id) ?? null,
    };
  }

  // bowler stats — always update balls/overs/runs/wickets in one place
  if (innings.currentBowler) {
    const bowlers = (event.isWicket ? innings.bowlers : (updated.bowlers || innings.bowlers)).map((bw) => {
      if (bw.id !== innings.currentBowler!.id) return bw;
      const nb = { ...bw, runs: bw.runs + event.runs + event.extraRuns };
      if (event.isWicket && event.dismissalType !== 'run-out') nb.wickets = bw.wickets + 1;
      if (event.ballType === 'wide') nb.wides = (bw.wides || 0) + 1;
      if (event.ballType === 'no-ball') nb.noBalls = (bw.noBalls || 0) + 1;
      if (event.isLegal) {
        nb.balls += 1;
        if (nb.balls === 6) {
          nb.overs += 1;
          nb.balls = 0;
          if (isMaiden) nb.maidens += 1;
        }
      }
      return nb;
    });
    updated.bowlers = bowlers;
  }
  updated.currentBowler = updated.bowlers.find((b) => b.id === innings.currentBowler!.id) ?? null;

  // ball log
  updated.ballEvents = [...innings.ballEvents, event];

  // strike rotation: odd batting runs → swap
  // (Runs are only possibly > 0 for run-outs if it's a wicket, or for normal balls)
  if (event.isLegal && !event.isWicket && event.runs % 2 !== 0) {
    updated.currentBatsmen = {
      striker: updated.currentBatsmen.nonStriker,
      nonStriker: updated.currentBatsmen.striker,
    };
  }
  // end of over → non-striker faces next
  if (overJustCompleted) {
    updated.currentBatsmen = {
      striker: updated.currentBatsmen.nonStriker,
      nonStriker: updated.currentBatsmen.striker,
    };
  }

  return updated;
};

// ─── Reducer ─────────────────────────────────────────────────────────────────

const initialState: MatchState = { match: null, inningsSnapshots: [] };

const updateRoster = (match: Match, teamId: string, playerNames: string[]): Match => {
  if (teamId === match.teamA.id) {
    const currentRoster = match.teamARoster ?? [];
    const newNames = playerNames.filter(n => !currentRoster.includes(n));
    if (newNames.length > 0) return { ...match, teamARoster: [...currentRoster, ...newNames] };
  } else if (teamId === match.teamB.id) {
    const currentRoster = match.teamBRoster ?? [];
    const newNames = playerNames.filter(n => !currentRoster.includes(n));
    if (newNames.length > 0) return { ...match, teamBRoster: [...currentRoster, ...newNames] };
  }
  return match;
};

const reducer = (state: MatchState, action: Action): MatchState => {
  switch (action.type) {

    case '_HYDRATE': return action.payload;

    case 'RESUME_MATCH': return { match: action.payload, inningsSnapshots: [] };

    case 'CREATE_MATCH': {
      const teamA = { id: generateId(), name: action.payload.teamAName };
      const teamB = { id: generateId(), name: action.payload.teamBName };
      return {
        match: {
          id: generateId(), createdAt: Date.now(), status: 'LIVE', phase: 'toss',
          teamA, teamB, settings: action.payload.settings,
          currentInnings: 1, firstInnings: null, secondInnings: null,
          teamARoster: action.payload.teamARoster ?? [],
          teamBRoster: action.payload.teamBRoster ?? [],
        },
        inningsSnapshots: [],
      };
    }

    case 'SET_TOSS': {
      if (!state.match) return state;
      return { ...state, match: { ...state.match, tossWinnerId: action.payload.winnerId, tossDecision: action.payload.decision, phase: 'player-selection' } };
    }

    case 'START_INNINGS': {
      if (!state.match) return state;
      let match = state.match;
      const battingTeamId = match.tossDecision === 'bat'
        ? match.tossWinnerId!
        : match.tossWinnerId === match.teamA.id ? match.teamB.id : match.teamA.id;
      const bowlingTeamId = battingTeamId === match.teamA.id ? match.teamB.id : match.teamA.id;
      match = updateRoster(match, battingTeamId, [action.payload.striker.name, action.payload.nonStriker.name]);
      match = updateRoster(match, bowlingTeamId, [action.payload.bowler.name]);
      const innings = createInnings(battingTeamId, bowlingTeamId);
      innings.batsmen = [action.payload.striker, action.payload.nonStriker];
      innings.currentBatsmen = { striker: action.payload.striker, nonStriker: action.payload.nonStriker };
      innings.bowlers = [action.payload.bowler];
      innings.currentBowler = action.payload.bowler;
      return { match: { ...match, phase: 'innings1', firstInnings: innings }, inningsSnapshots: [] };
    }

    case 'RECORD_BALL': {
      if (!state.match) return state;
      let match = state.match;
      const cur = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
      if (!cur) return state;
      if (action.payload.isWicket && action.payload.newBatsman) {
        match = updateRoster(match, cur.battingTeamId, [action.payload.newBatsman.name]);
      }
      const snapshot: Innings = JSON.parse(JSON.stringify(cur));
      const updated = applyBallToInnings(cur, action.payload);
      return {
        match: { ...match, ...(match.currentInnings === 1 ? { firstInnings: updated } : { secondInnings: updated }) },
        inningsSnapshots: [...state.inningsSnapshots, snapshot],
      };
    }

    case 'UNDO_BALL': {
      if (!state.match || state.inningsSnapshots.length === 0) return state;
      const snaps = [...state.inningsSnapshots];
      const prev = snaps.pop()!;
      const newPhase = state.match.currentInnings === 1 ? 'innings1' : 'innings2';
      return {
        match: { 
          ...state.match, 
          phase: newPhase, 
          status: 'LIVE', 
          result: undefined, 
          ...(state.match.currentInnings === 1 ? { firstInnings: prev } : { secondInnings: prev }) 
        },
        inningsSnapshots: snaps,
      };
    }

    case 'SWAP_BATSMEN': {
      if (!state.match) return state;
      const { match } = state;
      const inn = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
      if (!inn) return state;
      const u = { ...inn, currentBatsmen: { striker: inn.currentBatsmen.nonStriker, nonStriker: inn.currentBatsmen.striker } };
      return { ...state, match: { ...match, ...(match.currentInnings === 1 ? { firstInnings: u } : { secondInnings: u }) } };
    }

    case 'CHANGE_BOWLER': {
      if (!state.match) return state;
      let match = state.match;
      const inn = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
      if (!inn) return state;
      match = updateRoster(match, inn.bowlingTeamId, [action.payload.name]);
      const nb = action.payload;
      const bowlers = inn.bowlers.find((b) => b.id === nb.id) ? inn.bowlers : [...inn.bowlers, nb];
      const u = { ...inn, bowlers, currentBowler: nb };
      return { ...state, match: { ...match, ...(match.currentInnings === 1 ? { firstInnings: u } : { secondInnings: u }) } };
    }

    case 'END_INNINGS':
      if (!state.match) return state;
      return { ...state, match: { ...state.match, phase: 'innings-break' } };

    case 'START_SECOND_INNINGS': {
      if (!state.match?.firstInnings) return state;
      let match = state.match;
      const battingTeamId = match.firstInnings!.bowlingTeamId;
      const bowlingTeamId = match.firstInnings!.battingTeamId;
      match = updateRoster(match, battingTeamId, [action.payload.striker.name, action.payload.nonStriker.name]);
      match = updateRoster(match, bowlingTeamId, [action.payload.bowler.name]);
      const innings = createInnings(battingTeamId, bowlingTeamId);
      innings.batsmen = [action.payload.striker, action.payload.nonStriker];
      innings.currentBatsmen = { striker: action.payload.striker, nonStriker: action.payload.nonStriker };
      innings.bowlers = [action.payload.bowler];
      innings.currentBowler = action.payload.bowler;
      return { match: { ...match, phase: 'innings2', currentInnings: 2, secondInnings: innings }, inningsSnapshots: [] };
    }

    case 'END_MATCH':
      if (!state.match) return state;
      return { ...state, match: { ...state.match, phase: 'completed', status: 'COMPLETED', result: action.payload } };

    case 'UPDATE_TOSS': {
      if (!state.match) return state;
      // Only allow if no ball has been played
      const fi = state.match.firstInnings;
      if (fi && fi.ballEvents.length > 0) return state;
      return { ...state, match: { ...state.match, tossWinnerId: action.payload.winnerId, tossDecision: action.payload.decision } };
    }

    case 'UPDATE_SETTINGS':
      if (!state.match) return state;
      return { ...state, match: { ...state.match, settings: { ...state.match.settings, ...action.payload } } };

    case 'START_SUPER_OVER': {
      if (!state.match) return state;
      let match = state.match;
      // Super over: same bowling teams as 2nd innings (team1 bats, team2 bowls), 1 over
      const soSettings = { ...match.settings, totalOvers: 1 };
      const battingTeamId = match.secondInnings?.battingTeamId ?? match.firstInnings!.bowlingTeamId;
      const bowlingTeamId = battingTeamId === match.teamA.id ? match.teamB.id : match.teamA.id;
      match = updateRoster(match, battingTeamId, [action.payload.striker.name, action.payload.nonStriker.name]);
      match = updateRoster(match, bowlingTeamId, [action.payload.bowler.name]);
      const innings = createInnings(battingTeamId, bowlingTeamId);
      innings.batsmen = [action.payload.striker, action.payload.nonStriker];
      innings.currentBatsmen = { striker: action.payload.striker, nonStriker: action.payload.nonStriker };
      innings.bowlers = [action.payload.bowler];
      innings.currentBowler = action.payload.bowler;
      return {
        match: { ...match, phase: 'innings2', currentInnings: 2, secondInnings: innings, settings: soSettings, result: undefined },
        inningsSnapshots: [],
      };
    }

    case 'UPDATE_PLAYER_NAME': {
      if (!state.match) return state;
      let match = state.match;
      const { playerId, newName, playerType } = action.payload;
      const inn = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
      if (!inn) return state;
      const teamId = playerType === 'batsman' ? inn.battingTeamId : inn.bowlingTeamId;
      match = updateRoster(match, teamId, [newName]);
      let u = { ...inn };
      if (playerType === 'batsman') {
        u.batsmen = inn.batsmen.map((b) => b.id === playerId ? { ...b, name: newName } : b);
        if (inn.currentBatsmen.striker?.id === playerId) u.currentBatsmen = { ...u.currentBatsmen, striker: { ...inn.currentBatsmen.striker!, name: newName } };
        if (inn.currentBatsmen.nonStriker?.id === playerId) u.currentBatsmen = { ...u.currentBatsmen, nonStriker: { ...inn.currentBatsmen.nonStriker!, name: newName } };
      } else {
        u.bowlers = inn.bowlers.map((b) => b.id === playerId ? { ...b, name: newName } : b);
        if (inn.currentBowler?.id === playerId) u.currentBowler = { ...inn.currentBowler, name: newName };
      }
      return { ...state, match: { ...match, ...(match.currentInnings === 1 ? { firstInnings: u } : { secondInnings: u }) } };
    }

    case 'RESET_MATCH': return initialState;

    case 'DECLARE_ALL_OUT': {
      if (!state.match) return state;
      const { match } = state;
      const cur = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
      if (!cur) return state;
      const snapshot: Innings = JSON.parse(JSON.stringify(cur));
      const updated = { ...cur, wickets: 10 };
      return {
        match: { ...match, ...(match.currentInnings === 1 ? { firstInnings: updated } : { secondInnings: updated }) },
        inningsSnapshots: [...state.inningsSnapshots, snapshot],
      };
    }

    case 'UPDATE_ROSTER': {
      if (!state.match) return state;
      const { team, roster } = action.payload;
      return {
        ...state,
        match: {
          ...state.match,
          teamARoster: team === 'A' ? roster : (state.match.teamARoster ?? []),
          teamBRoster: team === 'B' ? roster : (state.match.teamBRoster ?? []),
        },
      };
    }

    default: return state;
  }
};

// ─── Context ──────────────────────────────────────────────────────────────────

export interface MatchContextValue {
  match: Match | null;
  dispatch: React.Dispatch<Action>;
  canUndo: boolean;
  checkInningsComplete: () => { isComplete: boolean; reason?: string };
  checkMatchComplete: () => MatchResult | null;
  getHistory: () => Match[];
  deleteFromHistory: (id: string) => Promise<void>;
  saveCurrentMatchToHistory: () => Promise<void>;
  /** True if toss/overs can still be changed (no ball bowled yet) */
  canEditToss: boolean;
}

const MatchContext = createContext<MatchContextValue | null>(null);

export const MatchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const historyRef = useRef<Match[]>([]);

  // hydrate from AsyncStorage on mount
  useEffect(() => {
    (async () => {
      try {
        const [activeRaw, histRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_ACTIVE),
          AsyncStorage.getItem(STORAGE_KEY_HISTORY),
        ]);
        if (histRaw) historyRef.current = JSON.parse(histRaw);
        if (activeRaw) dispatch({ type: '_HYDRATE', payload: JSON.parse(activeRaw) });
      } catch (e) { console.warn('Hydration failed', e); }
    })();
  }, []);

  // persist on every state change
  useEffect(() => {
    if (!state.match) { AsyncStorage.removeItem(STORAGE_KEY_ACTIVE); return; }
    AsyncStorage.setItem(STORAGE_KEY_ACTIVE, JSON.stringify(state)).catch(() => {});
    // Also upsert into history so incomplete matches are always resumable
    const filtered = historyRef.current.filter((m) => m.id !== state.match!.id);
    const next = [state.match, ...filtered].slice(0, MAX_HISTORY);
    historyRef.current = next;
    AsyncStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next)).catch(() => {});
  }, [state]);

  const saveCurrentMatchToHistory = useCallback(async () => {
    if (!state.match) return;
    const filtered = historyRef.current.filter((m) => m.id !== state.match!.id);
    const next = [state.match, ...filtered].slice(0, MAX_HISTORY);
    historyRef.current = next;
    await AsyncStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
  }, [state.match]);

  const getHistory = useCallback(() => historyRef.current, []);

  const deleteFromHistory = useCallback(async (id: string) => {
    const next = historyRef.current.filter((m) => m.id !== id);
    historyRef.current = next;
    await AsyncStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
  }, []);

  const checkInningsComplete = useCallback(() => {
    const { match } = state;
    if (!match) return { isComplete: false };
    // If the phase already indicates the innings/match ended, don't re-trigger
    if (match.phase === 'innings-break' || match.phase === 'completed') return { isComplete: false };
    const inn = match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
    if (!inn) return { isComplete: false };
    if (inn.wickets >= 10) return { isComplete: true, reason: 'all-out' };
    if (inn.overs >= match.settings.totalOvers && inn.balls === 0) return { isComplete: true, reason: 'overs' };
    if (match.currentInnings === 2 && match.firstInnings && inn.totalRuns > match.firstInnings.totalRuns)
      return { isComplete: true, reason: 'target' };
    return { isComplete: false };
  }, [state]);

  const checkMatchComplete = useCallback((): MatchResult | null => {
    const { match } = state;
    if (!match?.firstInnings || !match.secondInnings) return null;
    const f = match.firstInnings, s = match.secondInnings;
    const t1 = f.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
    const t2 = s.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
    if (s.totalRuns > f.totalRuns) {
      const w = 10 - s.wickets;
      return { type: 'win-wickets', winnerTeamId: t2.id, margin: w, description: `${t2.name} won by ${w} wicket${w !== 1 ? 's' : ''}` };
    } else if (f.totalRuns > s.totalRuns) {
      const r = f.totalRuns - s.totalRuns;
      return { type: 'win-runs', winnerTeamId: t1.id, margin: r, description: `${t1.name} won by ${r} run${r !== 1 ? 's' : ''}` };
    }
    return { type: 'tie', description: 'Match tied!' };
  }, [state]);

  return (
    <MatchContext.Provider value={{
      match: state.match, dispatch, canUndo: state.inningsSnapshots.length > 0,
      checkInningsComplete, checkMatchComplete,
      getHistory, deleteFromHistory, saveCurrentMatchToHistory,
      canEditToss: !state.match?.firstInnings || state.match.firstInnings.ballEvents.length === 0,
    }}>
      {children}
    </MatchContext.Provider>
  );
};

export const useMatch = () => {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be inside MatchProvider');
  return ctx;
};