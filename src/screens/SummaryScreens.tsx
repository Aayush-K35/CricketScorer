import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Animated } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Space, Radius, shared } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { formatOvers, calculateStrikeRate, calculateEconomy, Innings, formatDismissal } from '../types/match';
import WormChart from '../components/WormChart';
import { shareScorecardPDF, previewScorecardPDF } from '../utils/ScorecardPDF';
import { Ease } from '../utils/animations';

// ─── InningsBreakScreen ───────────────────────────────────────────────────────

export const InningsBreakScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { match } = useMatch();
  const { C } = useTheme();

  // Entrance animations
  const emojiScale = useRef(new Animated.Value(0)).current;
  const emojiRotate = useRef(new Animated.Value(0)).current;
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerSlide = useRef(new Animated.Value(20)).current;
  const scoreFade = useRef(new Animated.Value(0)).current;
  const scoreSlide = useRef(new Animated.Value(20)).current;
  const targetFade = useRef(new Animated.Value(0)).current;
  const targetScale = useRef(new Animated.Value(0.85)).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaSlide = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.sequence([
      // emoji bounces in
      Animated.spring(emojiScale, { toValue: 1, friction: 5, tension: 180, useNativeDriver: true }),
      // then the rest staggers
      Animated.stagger(80, [
        Animated.parallel([
          Animated.timing(headerFade, { toValue: 1, duration: 350, easing: Ease.decelerate, useNativeDriver: true }),
          Animated.timing(headerSlide, { toValue: 0, duration: 350, easing: Ease.decelerate, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(scoreFade, { toValue: 1, duration: 350, easing: Ease.decelerate, useNativeDriver: true }),
          Animated.timing(scoreSlide, { toValue: 0, duration: 350, easing: Ease.decelerate, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(targetFade, { toValue: 1, duration: 380, easing: Ease.decelerate, useNativeDriver: true }),
          Animated.spring(targetScale, { toValue: 1, friction: 7, tension: 140, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(ctaFade, { toValue: 1, duration: 320, easing: Ease.decelerate, useNativeDriver: true }),
          Animated.timing(ctaSlide, { toValue: 0, duration: 320, easing: Ease.decelerate, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
  }, []);

  if (!match?.firstInnings) return null;
  const first = match.firstInnings;
  const battingTeam = first.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const bowlingTeam = first.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const teamColor = first.battingTeamId === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;
  const target = first.totalRuns + 1;

  return (
    <View style={[shared.screen, { backgroundColor: C.bg, padding: Space.lg }]}>
      <ScrollView contentContainerStyle={shared.center}>
        <Animated.Text style={{ fontSize: 52, marginBottom: Space.md, transform: [{ scale: emojiScale }] }}>☕</Animated.Text>

        <Animated.View style={{ opacity: headerFade, transform: [{ translateY: headerSlide }], alignItems: 'center' }}>
          <Text style={[shared.textH2, { color: C.textPrimary, textAlign: 'center' }]}>Innings Break</Text>
          <Text style={[shared.textMuted, { color: C.textMuted, textAlign: 'center', marginBottom: Space.xl }]}>
            Time for a chai break
          </Text>
        </Animated.View>

        <Animated.View style={[
          shared.card,
          { width: '100%', alignItems: 'center', marginBottom: Space.md, backgroundColor: C.surface, borderColor: C.border },
          { opacity: scoreFade, transform: [{ translateY: scoreSlide }] },
        ]}>
          <Text style={[styles.teamLabel, { color: teamColor }]}>1st Innings · {battingTeam.name}</Text>
          <Text style={[styles.bigScore, { color: C.textPrimary }]}>{first.totalRuns}/{first.wickets}</Text>
          <Text style={[shared.textMuted, { color: C.textMuted }]}>({formatOvers(first.overs, first.balls)} overs)</Text>
          <View style={{ marginTop: Space.md, width: '100%' }}>
            {first.batsmen.length > 0 && (() => {
              const top = [...first.batsmen].sort((a, b) => b.runs - a.runs)[0];
              return <Text style={[shared.textBody, { color: C.textSecondary }]}>🏏 {top.name}: {top.runs} ({top.balls}b)</Text>;
            })()}
            {first.bowlers.length > 0 && (() => {
              const top = [...first.bowlers].sort((a, b) => b.wickets - a.wickets)[0];
              return <Text style={[shared.textBody, { color: C.textSecondary, marginTop: 4 }]}>⚡ {top.name}: {top.wickets}/{top.runs}</Text>;
            })()}
          </View>
        </Animated.View>

        <Animated.View style={[
          styles.targetBox,
          { backgroundColor: C.primaryMuted, borderColor: C.primary },
          { opacity: targetFade, transform: [{ scale: targetScale }] },
        ]}>
          <Text style={[styles.targetLabel, { color: C.primary }]}>🎯 Target</Text>
          <Text style={[styles.targetNum, { color: C.primary }]}>{target}</Text>
          <Text style={[shared.textMuted, { color: C.textMuted, textAlign: 'center', marginTop: 4 }]}>
            {bowlingTeam.name} needs {target} runs{'\n'}from {match.settings.totalOvers * 6} balls
          </Text>
        </Animated.View>

        <Animated.View style={{ width: '100%', opacity: ctaFade, transform: [{ translateY: ctaSlide }] }}>
          <TouchableOpacity style={[styles.cta, { backgroundColor: C.primary }]} onPress={() => navigation.navigate('PlayerSelection')} activeOpacity={0.85}>
            <Text style={[styles.ctaTxt, { color: C.bg }]}>Start 2nd Innings →</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

// ─── MatchSummaryScreen ───────────────────────────────────────────────────────

// ─── Innings Table ────────────────────────────────────────────────────────────

const InningsTable: React.FC<{ innings: Innings; teamName: string; teamColor: string }> = ({ innings, teamName, teamColor }) => {
  const { C } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;
  const chevronRotate = useRef(new Animated.Value(0)).current;
  const extras = innings.extras.wides + innings.extras.noBalls + innings.extras.byes + innings.extras.legByes;

  const toggle = () => {
    const toValue = expanded ? 0 : 1;
    setExpanded(!expanded);
    Animated.parallel([
      Animated.timing(expandAnim, { toValue, duration: 280, easing: Ease.decelerate, useNativeDriver: false }),
      Animated.timing(chevronRotate, { toValue, duration: 280, easing: Ease.standard, useNativeDriver: true }),
    ]).start();
  };

  const chevronDeg = chevronRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <View style={[shared.card, { marginBottom: Space.md, backgroundColor: C.surface, borderColor: C.border }]}>
      <TouchableOpacity style={shared.between} onPress={toggle} activeOpacity={0.8}>
        <View>
          <Text style={[shared.textH3, { color: C.textPrimary }]}>{teamName}</Text>
          <Text style={[shared.textMuted, { color: C.textMuted, marginTop: 2 }]}>
            {innings.totalRuns}/{innings.wickets} ({formatOvers(innings.overs, innings.balls)} ov)
          </Text>
        </View>
        <Animated.Text style={{ color: C.primary, fontSize: 18, transform: [{ rotate: chevronDeg }] }}>▼</Animated.Text>
      </TouchableOpacity>

      {expanded && (
        <View style={{ marginTop: Space.md }}>
          <Text style={[styles.scLabel, { color: teamColor }]}>Batting</Text>
          <View style={[styles.scHeader, { backgroundColor: C.surfaceElevated, borderBottomColor: C.border }]}>
            <Text style={[styles.scCell, { flex: 2, color: C.textMuted }]}>Batsman</Text>
            {['R', 'B', '4s', '6s', 'SR'].map((h) => <Text key={h} style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>{h}</Text>)}
          </View>
          {innings.batsmen.map((b, idx) => (
            <Animated.View key={b.id} style={[styles.scRow, { borderBottomColor: C.divider }]}>
              <View style={{ flex: 2 }}>
                <Text style={[styles.scCell, { color: C.textSecondary }, !b.isOut && { color: C.textPrimary, fontWeight: '600' }]}>
                  {b.name}{!b.isOut ? ' *' : ''}
                </Text>
                {b.isOut && <Text style={[styles.scCell, { fontSize: 10, color: C.textMuted }]}>{formatDismissal(b)}</Text>}
              </View>
              <Text style={[styles.scCell, styles.scNum, { fontWeight: '700', color: C.textPrimary }]}>{b.runs}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>{b.balls}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.scoreFour }]}>{b.fours}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.scoreSix }]}>{b.sixes}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>
                {calculateStrikeRate(b.runs, b.balls).toFixed(0)}
              </Text>
            </Animated.View>
          ))}
          <Text style={[styles.scCell, { color: C.textMuted, marginTop: Space.xs }]}>
            Extras: {extras} (wd {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb {innings.extras.legByes})
          </Text>

          <Text style={[styles.scLabel, { marginTop: Space.md, color: teamColor }]}>Bowling</Text>
          <View style={[styles.scHeader, { backgroundColor: C.surfaceElevated, borderBottomColor: C.border }]}>
            <Text style={[styles.scCell, { flex: 2, color: C.textMuted }]}>Bowler</Text>
            {['O', 'M', 'R', 'W', 'Eco'].map((h) => <Text key={h} style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>{h}</Text>)}
          </View>
          {innings.bowlers.map((bw) => (
            <View key={bw.id} style={[styles.scRow, { borderBottomColor: C.divider }]}>
              <Text style={[styles.scCell, { flex: 2, color: C.textPrimary }]}>{bw.name}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textSecondary }]}>{formatOvers(bw.overs, bw.balls)}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>{bw.maidens}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textSecondary }]}>{bw.runs}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.scoreWicket, fontWeight: '700' }]}>{bw.wickets}</Text>
              <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>
                {calculateEconomy(bw.runs, bw.overs, bw.balls).toFixed(1)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

export const MatchSummaryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { match, dispatch } = useMatch();
  const { C } = useTheme();

  // Entrance animations
  const trophyScale = useRef(new Animated.Value(0)).current;
  const trophyRotate = useRef(new Animated.Value(-0.1)).current;
  const resultFade = useRef(new Animated.Value(0)).current;
  const resultSlide = useRef(new Animated.Value(18)).current;
  const contentFade = useRef(new Animated.Value(0)).current;
  const contentSlide = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.sequence([
      // Trophy bounces in with a slight wobble
      Animated.parallel([
        Animated.spring(trophyScale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(trophyRotate, { toValue: 0.08, duration: 180, useNativeDriver: true }),
          Animated.timing(trophyRotate, { toValue: -0.05, duration: 150, useNativeDriver: true }),
          Animated.timing(trophyRotate, { toValue: 0, duration: 120, useNativeDriver: true }),
        ]),
      ]),
      // Then result text fades in
      Animated.parallel([
        Animated.timing(resultFade, { toValue: 1, duration: 400, easing: Ease.decelerate, useNativeDriver: true }),
        Animated.timing(resultSlide, { toValue: 0, duration: 400, easing: Ease.decelerate, useNativeDriver: true }),
      ]),
      // Then the rest of the content
      Animated.parallel([
        Animated.timing(contentFade, { toValue: 1, duration: 380, easing: Ease.decelerate, useNativeDriver: true }),
        Animated.timing(contentSlide, { toValue: 0, duration: 380, easing: Ease.decelerate, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  if (!match?.result) return null;

  const first = match.firstInnings!;
  const second = match.secondInnings;
  const team1 = first.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const team2 = second?.battingTeamId === match.teamA.id ? match.teamA : match.teamB;

  const t1Color = team1.id === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;
  const t2Color = team2?.id === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;

  const handleNewMatch = () => {
    dispatch({ type: 'RESET_MATCH' });
    navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
  };

  const pdfOpts = { team1Color: t1Color, team2Color: t2Color };

  const handlePreviewPDF = async () => {
    try {
      await previewScorecardPDF(match, pdfOpts);
    } catch (e) {
      Alert.alert('Preview Failed', 'Could not generate the scorecard PDF. Please try again.');
    }
  };

  const handleSharePDF = async () => {
    try {
      await shareScorecardPDF(match, pdfOpts);
    } catch (e) {
      Alert.alert('Share Failed', 'Could not generate the scorecard PDF. Please try again.');
    }
  };

  const trophyRotateDeg = trophyRotate.interpolate({ inputRange: [-0.1, 0.1], outputRange: ['-10deg', '10deg'] });

  return (
    <ScrollView style={[shared.screen, { backgroundColor: C.bg }]} contentContainerStyle={{ padding: Space.md, paddingBottom: 60 }}>
      {/* Trophy + Result */}
      <View style={[shared.center, { paddingVertical: Space.xl }]}>
        <Animated.Text style={{
          fontSize: 72,
          transform: [{ scale: trophyScale }, { rotate: trophyRotateDeg }],
        }}>🏆</Animated.Text>
        <Animated.Text style={[shared.textH1, {
          textAlign: 'center', color: C.primary, marginTop: Space.sm,
          opacity: resultFade,
          transform: [{ translateY: resultSlide }],
        }]}>
          {match.result.description}
        </Animated.Text>
      </View>

      {/* Rest of content fades in together */}
      <Animated.View style={{ opacity: contentFade, transform: [{ translateY: contentSlide }] }}>
        {/* Worm chart */}
        <WormChart match={match} team1Color={t1Color} team2Color={t2Color} />

        {/* PDF buttons */}
        <View style={[shared.row, { gap: Space.sm, marginBottom: Space.md }]}>
          <TouchableOpacity
            style={[styles.pdfBtn, { flex: 1, backgroundColor: C.surfaceElevated, borderColor: C.border, borderWidth: 1 }]}
            onPress={handlePreviewPDF}
            activeOpacity={0.8}
          >
            <Text style={[styles.pdfBtnText, { color: C.textPrimary }]}>👁 Preview PDF</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pdfBtn, { flex: 1, backgroundColor: C.primary }]}
            onPress={handleSharePDF}
            activeOpacity={0.8}
          >
            <Text style={[styles.pdfBtnText, { color: C.bg }]}>📤 Share PDF</Text>
          </TouchableOpacity>
        </View>

        {/* Scorecard tables */}
        <InningsTable innings={first} teamName={team1.name} teamColor={t1Color} />
        {second && team2 && <InningsTable innings={second} teamName={team2.name} teamColor={t2Color} />}

        {/* New match button */}
        <TouchableOpacity style={[styles.cta, { backgroundColor: C.primary }]} onPress={handleNewMatch} activeOpacity={0.85}>
          <Text style={[styles.ctaTxt, { color: C.bg }]}>🏠 New Match</Text>
        </TouchableOpacity>
      </Animated.View>
    </ScrollView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  teamLabel: { fontSize: 13, marginBottom: Space.xs },
  bigScore: { fontSize: 52, fontWeight: '800' },
  targetBox: { width: '100%', borderRadius: Radius.lg, padding: Space.lg, alignItems: 'center', borderWidth: 1, marginBottom: Space.xl },
  targetLabel: { fontSize: 14, fontWeight: '600', marginBottom: Space.xs },
  targetNum: { fontSize: 56, fontWeight: '800' },
  cta: { borderRadius: Radius.lg, paddingVertical: 18, alignItems: 'center' },
  ctaTxt: { fontSize: 18, fontWeight: '700' },
  pdfBtn: {
    borderRadius: Radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: Space.md,
  },
  pdfBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  scLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Space.xs },
  scHeader: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderRadius: 4 },
  scRow: { flexDirection: 'row', paddingVertical: 7, borderBottomWidth: 1 },
  scCell: { fontSize: 12 },
  scNum: { width: 34, textAlign: 'center', fontFamily: 'Courier New' },
});