import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Space, Radius, shared, titleCase } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { createBatsmanStats, createBowlerStats } from '../types/match';
import { Ease } from '../utils/animations';

/** Name-suggestion field with animated border focus + animated dropdown */
const RosterInput: React.FC<{
  label: string;
  labelColor?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  roster: string[];
  excludeNames?: string[];
  C: any;
}> = ({ label, labelColor, value, onChange, placeholder, roster, excludeNames = [], C }) => {
  const [focus, setFocus] = useState(false);
  const sugAnim = useRef(new Animated.Value(0)).current;
  const borderAnim = useRef(new Animated.Value(0)).current;

  const suggestions = roster.filter(
    n => n && n.toLowerCase().includes(value.toLowerCase()) && !excludeNames.includes(n) && n !== value,
  );

  useEffect(() => {
    Animated.timing(sugAnim, {
      toValue: focus && suggestions.length > 0 ? 1 : 0,
      duration: 220,
      easing: Ease.decelerate,
      useNativeDriver: true,
    }).start();
  }, [focus, suggestions.length]);

  useEffect(() => {
    Animated.timing(borderAnim, {
      toValue: focus ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [focus]);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [C.border, labelColor || C.primary],
  });

  return (
    <View style={{ marginBottom: Space.md }}>
      <Text style={[styles.label, { color: labelColor || C.primary }]}>{label}</Text>
      <Animated.View style={[styles.inputWrapper, { borderColor }]}>
        <TextInput
          style={[styles.input, { backgroundColor: C.surface, color: C.textPrimary }]}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          autoCapitalize="words"
        />
      </Animated.View>
      {focus && suggestions.length > 0 && (
        <Animated.View style={[
          styles.sugBox,
          { backgroundColor: C.surfaceElevated, borderColor: C.border },
          {
            opacity: sugAnim,
            transform: [{ translateY: sugAnim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
          },
        ]}>
          {suggestions.map(s => (
            <TouchableOpacity
              key={s}
              style={[styles.sugRow, { borderBottomColor: C.border }]}
              onPress={() => { onChange(s); setFocus(false); }}>
              <Text style={[styles.sugText, { color: C.textPrimary }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      )}
    </View>
  );
};

const PlayerSelectionScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { match, dispatch } = useMatch();
  const { C } = useTheme();
  const [striker, setStriker] = useState('');
  const [nonStriker, setNonStriker] = useState('');
  const [bowler, setBowler] = useState('');

  // Staggered entrance animations
  const anims = useRef(Array.from({ length: 5 }, () => ({
    fade: new Animated.Value(0),
    slide: new Animated.Value(24),
  }))).current;

  useEffect(() => {
    Animated.stagger(70, anims.map(({ fade, slide }) =>
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 380, easing: Ease.decelerate, useNativeDriver: true }),
        Animated.timing(slide, { toValue: 0, duration: 380, easing: Ease.decelerate, useNativeDriver: true }),
      ])
    )).start();
  }, []);

  const a = (i: number) => ({
    opacity: anims[i].fade,
    transform: [{ translateY: anims[i].slide }],
  });

  if (!match) return null;

  const isSecondInnings = match.currentInnings === 2 || match.phase === 'innings-break';

  let battingTeam;
  if (isSecondInnings) {
    battingTeam = match.firstInnings?.bowlingTeamId === match.teamA.id ? match.teamA : match.teamB;
  } else if (match.firstInnings) {
    battingTeam = match.firstInnings.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  } else {
    const tossWinnerBats = match.tossDecision === 'bat';
    const tossWinnerId = match.tossWinnerId;
    battingTeam = tossWinnerBats
      ? (tossWinnerId === match.teamA.id ? match.teamA : match.teamB)
      : (tossWinnerId === match.teamA.id ? match.teamB : match.teamA);
  }
  const bowlingTeam = battingTeam.id === match.teamA.id ? match.teamB : match.teamA;

  const battingRoster = (battingTeam.id === match.teamA.id ? match.teamARoster : match.teamBRoster) ?? [];
  const bowlingRoster = (bowlingTeam.id === match.teamA.id ? match.teamARoster : match.teamBRoster) ?? [];

  const battingTeamColor = battingTeam.id === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;
  const bowlingTeamColor = bowlingTeam.id === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;

  const handleStartInnings = () => {
    if (!striker.trim() || !nonStriker.trim() || !bowler.trim()) {
      alert('Please fill all player names to start.'); return;
    }
    if (striker.trim().toLowerCase() === nonStriker.trim().toLowerCase()) {
      alert('Striker and non-striker must be different players.'); return;
    }
    const payload = {
      striker: createBatsmanStats(titleCase(striker.trim())),
      nonStriker: createBatsmanStats(titleCase(nonStriker.trim())),
      bowler: createBowlerStats(titleCase(bowler.trim())),
    };
    if (isSecondInnings) dispatch({ type: 'START_SECOND_INNINGS', payload });
    else dispatch({ type: 'START_INNINGS', payload });
    navigation.navigate('Scoring');
  };

  const hasBattingRoster = battingRoster.length > 0;
  const hasBowlingRoster = bowlingRoster.length > 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[shared.screen, { backgroundColor: C.bg }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

        <Animated.View style={[styles.headerBox, a(0)]}>
          <Text style={[shared.textH2, { color: C.textPrimary }]}>{isSecondInnings ? '2nd Innings' : '1st Innings'}</Text>
          <Text style={[shared.textMuted, { color: C.textMuted }]}>
            Select openers for <Text style={{ color: battingTeamColor, fontWeight: '700' }}>{battingTeam.name}</Text>{' '}
            and bowler for <Text style={{ color: bowlingTeamColor, fontWeight: '700' }}>{bowlingTeam.name}</Text>
          </Text>
          {(hasBattingRoster || hasBowlingRoster) && (
            <View style={[styles.hint, { backgroundColor: C.primaryMuted, borderColor: C.primary }]}>
              <Text style={{ color: C.primary, fontSize: 12 }}>
                💡 Tap the field and select from your roster, or type a name freely.
              </Text>
            </View>
          )}
        </Animated.View>

        {/* Batting team section */}
        <Animated.View style={a(1)}>
          <View style={[styles.sectionHeader, { backgroundColor: battingTeamColor + '22' }]}>
            <Text style={[styles.sectionTitle, { color: battingTeamColor }]}>🏏 {battingTeam.name} — Batting</Text>
          </View>
        </Animated.View>

        <Animated.View style={a(2)}>
          <RosterInput
            label="STRIKER"
            labelColor={battingTeamColor}
            value={striker}
            onChange={setStriker}
            placeholder="Name of opening batsman"
            roster={battingRoster}
            excludeNames={[nonStriker.trim()].filter(Boolean)}
            C={C}
          />
          <RosterInput
            label="NON-STRIKER"
            labelColor={battingTeamColor}
            value={nonStriker}
            onChange={setNonStriker}
            placeholder="Name of partner"
            roster={battingRoster}
            excludeNames={[striker.trim()].filter(Boolean)}
            C={C}
          />
        </Animated.View>

        {/* Bowling team section */}
        <Animated.View style={a(3)}>
          <View style={[styles.sectionHeader, { backgroundColor: bowlingTeamColor + '22', marginTop: Space.lg }]}>
            <Text style={[styles.sectionTitle, { color: bowlingTeamColor }]}>⚡ {bowlingTeam.name} — Bowling</Text>
          </View>
          <RosterInput
            label="OPENING BOWLER"
            labelColor={bowlingTeamColor}
            value={bowler}
            onChange={setBowler}
            placeholder="Name of first bowler"
            roster={bowlingRoster}
            C={C}
          />
        </Animated.View>

        <Animated.View style={a(4)}>
          <TouchableOpacity
            style={[styles.startBtn, { backgroundColor: C.primary }]}
            onPress={handleStartInnings}
            activeOpacity={0.8}>
            <Text style={[styles.startBtnText, { color: C.bg }]}>Start Match 🏏</Text>
          </TouchableOpacity>
        </Animated.View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { padding: Space.md, paddingBottom: Space.xxl },
  headerBox: { marginBottom: Space.lg, paddingVertical: Space.sm },
  sectionHeader: { borderRadius: Radius.md, paddingHorizontal: Space.md, paddingVertical: 10, marginBottom: Space.md },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '800', marginBottom: Space.xs, letterSpacing: 1 },
  inputWrapper: { borderWidth: 1.5, borderRadius: Radius.md, overflow: 'hidden' },
  input: { padding: Space.md, fontSize: 16 },
  sugBox: { borderWidth: 1, borderRadius: Radius.md, marginTop: 2, overflow: 'hidden' },
  sugRow: { paddingHorizontal: Space.md, paddingVertical: 12, borderBottomWidth: 1 },
  sugText: { fontSize: 15 },
  hint: { marginTop: Space.sm, borderRadius: Radius.md, paddingHorizontal: Space.md, paddingVertical: Space.sm, borderWidth: 1 },
  startBtn: { borderRadius: Radius.lg, paddingVertical: 18, alignItems: 'center', marginTop: Space.xxl },
  startBtnText: { fontSize: 18, fontWeight: '700' },
});

export default PlayerSelectionScreen;