/**
 * WormChart.tsx
 *
 * A worm chart comparing cumulative runs over each ball for both innings.
 * Wickets are shown as dashed vertical lines + dots on the worm.
 *
 * Dependencies (add to your project if not present):
 *   npx expo install react-native-svg
 *
 * Usage (e.g. inside MatchSummaryScreen or a dedicated AnalysisScreen):
 *
 *   import WormChart from '../components/WormChart';
 *
 *   <WormChart
 *     match={match}
 *     team1Color="#22c55e"   // defaults to theme primary
 *     team2Color="#ef4444"   // defaults to theme scoreWicket
 *   />
 */

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, {
  Path,
  Circle,
  Line,
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Text as SvgText,
  G,
} from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { Match, Innings, BallEvent, formatOvers } from '../types/match';
import { Space, Radius } from '../utils/theme';

// ─── Types ────────────────────────────────────────────────────────────────────

interface WormChartProps {
  match: Match;
  /** Hex colour for the first innings team. Defaults to theme primary. */
  team1Color?: string;
  /** Hex colour for the second innings team. Defaults to theme scoreWicket. */
  team2Color?: string;
  /** Chart width. Defaults to screen width minus 2×Space.md padding. */
  width?: number;
  /** Chart height. Defaults to 240. */
  height?: number;
}

// One data-point on the worm
interface WormPoint {
  ball: number;      // cumulative legal ball index (0 = start)
  runs: number;      // cumulative runs at this point
  isWicket: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build the worm data array from an innings' ball events. */
function buildWorm(innings: Innings): WormPoint[] {
  const points: WormPoint[] = [{ ball: 0, runs: 0, isWicket: false }];
  let cumRuns = 0;
  let legalBalls = 0;

  for (const ev of innings.ballEvents) {
    cumRuns += ev.runs + ev.extraRuns;
    if (ev.isLegal) legalBalls += 1;
    points.push({ ball: legalBalls, runs: cumRuns, isWicket: ev.isWicket });
  }
  return points;
}

/** Convert a worm point to SVG coordinates. */
function toXY(
  ball: number,
  runs: number,
  maxBalls: number,
  maxRuns: number,
  chartW: number,
  chartH: number,
  padL: number,
  padT: number,
): [number, number] {
  const x = padL + (ball / maxBalls) * chartW;
  const y = padT + chartH - (runs / maxRuns) * chartH;
  return [x, y];
}

/** Build an SVG path string from worm points (smooth step-ish line). */
function buildPath(
  points: WormPoint[],
  maxBalls: number,
  maxRuns: number,
  chartW: number,
  chartH: number,
  padL: number,
  padT: number,
): string {
  if (points.length === 0) return '';
  const [sx, sy] = toXY(points[0].ball, points[0].runs, maxBalls, maxRuns, chartW, chartH, padL, padT);
  let d = `M ${sx} ${sy}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = toXY(points[i].ball, points[i].runs, maxBalls, maxRuns, chartW, chartH, padL, padT);
    // Direct angled line for a smoother continuous "worm" feel
    d += ` L ${x} ${y}`;
  }
  return d;
}

// ─── Component ────────────────────────────────────────────────────────────────

const WormChart: React.FC<WormChartProps> = ({
  match,
  team1Color,
  team2Color,
  width: propWidth,
  height: chartHeight = 240,
}) => {
  const { C } = useTheme();

  const t1Color = team1Color ?? C.primary;
  const t2Color = team2Color ?? C.scoreWicket;

  const screenWidth = Dimensions.get('window').width;
  const svgWidth = propWidth ?? screenWidth - Space.md * 2;

  // Chart drawing area (inset from svg for axes + labels)
  const PAD_LEFT = 36;
  const PAD_TOP = 12;
  const PAD_RIGHT = 12;
  const PAD_BOTTOM = 28;
  const drawW = svgWidth - PAD_LEFT - PAD_RIGHT;
  const drawH = chartHeight - PAD_TOP - PAD_BOTTOM;

  const first = match.firstInnings;
  const second = match.secondInnings;

  const { worm1, worm2, maxBalls, maxRuns } = useMemo(() => {
    const w1 = first ? buildWorm(first) : [];
    const w2 = second ? buildWorm(second) : [];

    const totalBalls = match.settings.totalOvers * 6;
    const maxB = Math.max(totalBalls, w1[w1.length - 1]?.ball ?? 0, w2[w2.length - 1]?.ball ?? 0);

    const maxR = Math.max(
      20,
      w1[w1.length - 1]?.runs ?? 0,
      w2[w2.length - 1]?.runs ?? 0,
    );
    // Round up to nearest 10 for clean grid lines
    const niceMaxR = Math.ceil(maxR / 10) * 10;
    return { worm1: w1, worm2: w2, maxBalls: maxB, maxRuns: niceMaxR };
  }, [first, second, match.settings.totalOvers]);

  // Team names
  const firstBattingTeam = first
    ? (first.battingTeamId === match.teamA.id ? match.teamA : match.teamB)
    : null;
  const secondBattingTeam = second
    ? (second.battingTeamId === match.teamA.id ? match.teamA : match.teamB)
    : null;

  // Grid lines: every ~20 runs
  const runStep = maxRuns <= 60 ? 10 : maxRuns <= 120 ? 20 : maxRuns <= 200 ? 25 : 50;
  const gridRunLines = [];
  for (let r = 0; r <= maxRuns; r += runStep) {
    const y = PAD_TOP + drawH - (r / maxRuns) * drawH;
    gridRunLines.push({ r, y });
  }

  // Grid lines: every over
  const overStep = match.settings.totalOvers <= 10 ? 1 : match.settings.totalOvers <= 20 ? 2 : 5;
  const gridOverLines = [];
  for (let o = 0; o <= match.settings.totalOvers; o += overStep) {
    const x = PAD_LEFT + (o * 6 / maxBalls) * drawW;
    gridOverLines.push({ o, x });
  }

  // Build SVG path strings
  const path1 = buildPath(worm1, maxBalls, maxRuns, drawW, drawH, PAD_LEFT, PAD_TOP);
  const path2 = buildPath(worm2, maxBalls, maxRuns, drawW, drawH, PAD_LEFT, PAD_TOP);

  // Wicket points for team 1
  const wickets1 = worm1.filter((p) => p.isWicket);
  const wickets2 = worm2.filter((p) => p.isWicket);

  const totalSvgHeight = chartHeight + 44; // extra for legend

  return (
    <View style={[styles.container, { backgroundColor: C.surface, borderColor: C.border }]}>
      <Text style={[styles.title, { color: C.textPrimary }]}>📈 Worm Chart</Text>

      <Svg width={svgWidth} height={totalSvgHeight}>
        <Defs>
          {/* Gradient fill under worm 1 */}
          <LinearGradient id="grad1" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t1Color} stopOpacity="0.25" />
            <Stop offset="1" stopColor={t1Color} stopOpacity="0.02" />
          </LinearGradient>
          {/* Gradient fill under worm 2 */}
          <LinearGradient id="grad2" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t2Color} stopOpacity="0.20" />
            <Stop offset="1" stopColor={t2Color} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {/* ── Background ── */}
        <Rect
          x={PAD_LEFT}
          y={PAD_TOP}
          width={drawW}
          height={drawH}
          fill={C.bg}
          opacity={0.4}
          rx={4}
        />

        {/* ── Horizontal grid (runs) ── */}
        {gridRunLines.map(({ r, y }) => (
          <G key={`gr-${r}`}>
            <Line
              x1={PAD_LEFT}
              y1={y}
              x2={PAD_LEFT + drawW}
              y2={y}
              stroke={C.border}
              strokeWidth={r === 0 ? 1.5 : 0.5}
              strokeDasharray={r === 0 ? undefined : '3 3'}
            />
            <SvgText
              x={PAD_LEFT - 4}
              y={y + 3}
              fontSize={9}
              fill={C.textMuted}
              textAnchor="end"
              fontFamily="monospace"
            >
              {r}
            </SvgText>
          </G>
        ))}

        {/* ── Vertical grid (overs) ── */}
        {gridOverLines.map(({ o, x }) => (
          <G key={`go-${o}`}>
            <Line
              x1={x}
              y1={PAD_TOP}
              x2={x}
              y2={PAD_TOP + drawH}
              stroke={C.border}
              strokeWidth={o === 0 ? 1.5 : 0.5}
              strokeDasharray={o === 0 ? undefined : '3 3'}
            />
            <SvgText
              x={x}
              y={PAD_TOP + drawH + 12}
              fontSize={9}
              fill={C.textMuted}
              textAnchor="middle"
              fontFamily="monospace"
            >
              {o}
            </SvgText>
          </G>
        ))}

        {/* ── Axis labels ── */}
        <SvgText
          x={PAD_LEFT + drawW / 2}
          y={PAD_TOP + drawH + 24}
          fontSize={9}
          fill={C.textMuted}
          textAnchor="middle"
        >
          Overs
        </SvgText>

        {/* ── Worm 1 fill ── */}
        {worm1.length > 1 && (
          <Path
            d={
              path1 +
              ` L ${PAD_LEFT + (worm1[worm1.length - 1].ball / maxBalls) * drawW} ${PAD_TOP + drawH}` +
              ` L ${PAD_LEFT} ${PAD_TOP + drawH} Z`
            }
            fill="url(#grad1)"
          />
        )}

        {/* ── Worm 2 fill ── */}
        {worm2.length > 1 && (
          <Path
            d={
              path2 +
              ` L ${PAD_LEFT + (worm2[worm2.length - 1].ball / maxBalls) * drawW} ${PAD_TOP + drawH}` +
              ` L ${PAD_LEFT} ${PAD_TOP + drawH} Z`
            }
            fill="url(#grad2)"
          />
        )}

        {/* ── Worm 1 line ── */}
        {worm1.length > 1 && (
          <Path
            d={path1}
            fill="none"
            stroke={t1Color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* ── Worm 2 line ── */}
        {worm2.length > 1 && (
          <Path
            d={path2}
            fill="none"
            stroke={t2Color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* ── Wicket markers — Team 1 ── */}
        {wickets1.map((p, i) => {
          const [x, y] = toXY(p.ball, p.runs, maxBalls, maxRuns, drawW, drawH, PAD_LEFT, PAD_TOP);
          return (
            <G key={`w1-${i}`}>
              {/* Dashed vertical drop to baseline */}
              <Line
                x1={x}
                y1={y}
                x2={x}
                y2={PAD_TOP + drawH}
                stroke={t1Color}
                strokeWidth={1}
                strokeDasharray="2 2"
                opacity={0.5}
              />
              {/* Outer ring */}
              <Circle cx={x} cy={y} r={6} fill={C.bg} stroke={t1Color} strokeWidth={2} />
              {/* Inner filled dot */}
              <Circle cx={x} cy={y} r={3} fill={t1Color} />
            </G>
          );
        })}

        {/* ── Wicket markers — Team 2 ── */}
        {wickets2.map((p, i) => {
          const [x, y] = toXY(p.ball, p.runs, maxBalls, maxRuns, drawW, drawH, PAD_LEFT, PAD_TOP);
          return (
            <G key={`w2-${i}`}>
              <Line
                x1={x}
                y1={y}
                x2={x}
                y2={PAD_TOP + drawH}
                stroke={t2Color}
                strokeWidth={1}
                strokeDasharray="2 2"
                opacity={0.5}
              />
              <Circle cx={x} cy={y} r={6} fill={C.bg} stroke={t2Color} strokeWidth={2} />
              <Circle cx={x} cy={y} r={3} fill={t2Color} />
            </G>
          );
        })}

        {/* ── Legend ── */}
        {/* Team 1 */}
        <G>
          <Rect x={PAD_LEFT} y={chartHeight + 8} width={24} height={3} rx={1.5} fill={t1Color} />
          <Circle cx={PAD_LEFT + 12} cy={chartHeight + 9.5} r={4} fill={C.bg} stroke={t1Color} strokeWidth={1.5} />
          <Circle cx={PAD_LEFT + 12} cy={chartHeight + 9.5} r={2} fill={t1Color} />
          <SvgText
            x={PAD_LEFT + 30}
            y={chartHeight + 14}
            fontSize={11}
            fill={C.textSecondary}
            fontWeight="600"
          >
            {firstBattingTeam?.name ?? '1st Innings'}{' '}
            {first ? `${first.totalRuns}/${first.wickets}` : ''}
          </SvgText>
        </G>

        {/* Team 2 */}
        {second && (
          <G>
            <Line
              x1={svgWidth / 2}
              y1={chartHeight + 8}
              x2={svgWidth / 2 + 24}
              y2={chartHeight + 11}
              stroke={t2Color}
              strokeWidth={3.5}
            />
            <Circle cx={svgWidth / 2 + 12} cy={chartHeight + 9.5} r={4} fill={C.bg} stroke={t2Color} strokeWidth={1.5} />
            <Circle cx={svgWidth / 2 + 12} cy={chartHeight + 9.5} r={2} fill={t2Color} />
            <SvgText
              x={svgWidth / 2 + 30}
              y={chartHeight + 14}
              fontSize={11}
              fill={C.textSecondary}
              fontWeight="600"
            >
              {secondBattingTeam?.name ?? '2nd Innings'}{' '}
              {`${second.totalRuns}/${second.wickets}`}
            </SvgText>
          </G>
        )}

        {/* Wicket legend */}
        <G>
          <Circle cx={PAD_LEFT + 8} cy={chartHeight + 30} r={4} fill={C.bg} stroke={C.textMuted} strokeWidth={1.5} />
          <Circle cx={PAD_LEFT + 8} cy={chartHeight + 30} r={2} fill={C.textMuted} />
          <SvgText x={PAD_LEFT + 18} y={chartHeight + 34} fontSize={10} fill={C.textMuted}>
            Wicket
          </SvgText>
        </G>
      </Svg>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    marginBottom: Space.md,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: Space.sm,
  },
});

export default WormChart;