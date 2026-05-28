import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Switch, KeyboardAvoidingView, Platform, Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Space, Radius, shared, PRESET_COLORS, titleCase } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { slideUpFadeIn, Ease } from '../utils/animations';

// Build an array of `n` empty strings
const emptyNames = (n: number): string[] => Array.from({ length: n }, () => '');

const SetupScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { dispatch } = useMatch();
  const { C } = useTheme();

  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [teamAColor, setTeamAColor] = useState(PRESET_COLORS[0]);
  const [teamBColor, setTeamBColor] = useState(PRESET_COLORS[1]);
  const [overs, setOvers] = useState('5');
  const [wideRun, setWideRun] = useState(true);
  const [nbRun, setNbRun] = useState(true);

  // Per-team player counts
  const [teamASize, setTeamASizeRaw] = useState('6');
  const [teamBSize, setTeamBSizeRaw] = useState('6');

  // Player name arrays, updated whenever size changes
  const [teamANames, setTeamANames] = useState<string[]>(emptyNames(6));
  const [teamBNames, setTeamBNames] = useState<string[]>(emptyNames(6));

  // Accordion open state
  const [showANames, setShowANames] = useState(false);
  const [showBNames, setShowBNames] = useState(false);

  // ── Entrance animations ──────────────────────────────────────────────────
  const anims = useRef(Array.from({ length: 6 }, () => ({
    fade: new Animated.Value(0),
    slide: new Animated.Value(28),
  }))).current;

  useEffect(() => {
    Animated.stagger(
      80,
      anims.map(({ fade, slide }) =>
        Animated.parallel([
          Animated.timing(fade, { toValue: 1, duration: 420, easing: Ease.decelerate, useNativeDriver: true }),
          Animated.timing(slide, { toValue: 0, duration: 420, easing: Ease.decelerate, useNativeDriver: true }),
        ])
      )
    ).start();
  }, []);

  const animStyle = (i: number) => ({
    opacity: anims[i].fade,
    transform: [{ translateY: anims[i].slide }],
  });

  // --- helpers ---
  const parsedASize = Math.max(1, Math.min(15, parseInt(teamASize, 10) || 1));
  const parsedBSize = Math.max(1, Math.min(15, parseInt(teamBSize, 10) || 1));

  const adjustSize = (
    raw: string,
    setter: (v: string) => void,
    namesSetter: React.Dispatch<React.SetStateAction<string[]>>,
    currentNames: string[],
  ) => {
    setter(raw);
    const n = Math.max(1, Math.min(15, parseInt(raw, 10) || 1));
    namesSetter(prev => {
      if (prev.length === n) return prev;
      if (n < prev.length) return prev.slice(0, n);
      return [...prev, ...emptyNames(n - prev.length)];
    });
  };

  const updateName = (
    names: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    idx: number,
    val: string,
  ) => {
    const next = [...names];
    next[idx] = val;
    setter(next);
  };

  const handleStartMatch = () => {
    if (!teamA.trim() || !teamB.trim()) { alert('Please enter both team names'); return; }
    if (teamAColor === teamBColor) { alert('Both teams must have different theme colors'); return; }
    const totalOvers = parseInt(overs, 10);
    if (isNaN(totalOvers) || totalOvers <= 0) { alert('Please enter a valid number of overs'); return; }

    const cleanA = teamANames.map(n => titleCase(n.trim())).filter(Boolean);
    const cleanB = teamBNames.map(n => titleCase(n.trim())).filter(Boolean);

    dispatch({
      type: 'CREATE_MATCH',
      payload: {
        teamAName: titleCase(teamA.trim()),
        teamBName: titleCase(teamB.trim()),
        settings: {
          totalOvers,
          wideCountsAsRun: wideRun,
          noBallCountsAsRun: nbRun,
          teamASize: parsedASize,
          teamBSize: parsedBSize,
          teamAColor,
          teamBColor,
        },
        teamARoster: cleanA,
        teamBRoster: cleanB,
      },
    });
    navigation.navigate('Toss');
  };

  const PlayerList = ({
    teamName,
    color,
    size,
    sizeStr,
    names,
    show,
    onToggle,
    onSizeChange,
    onNameChange,
    namesSetter,
  }: {
    teamName: string;
    color: string;
    size: number;
    sizeStr: string;
    names: string[];
    show: boolean;
    onToggle: () => void;
    onSizeChange: (v: string) => void;
    onNameChange: (i: number, v: string) => void;
    namesSetter: React.Dispatch<React.SetStateAction<string[]>>;
  }) => (
    <View style={[styles.teamBlock, { backgroundColor: C.surface, borderColor: C.border }]}>
      {/* Header row */}
      <View style={shared.between}>
        <Text style={[styles.teamLabel, { color }]}>{teamName.toUpperCase()}</Text>
        <View style={[shared.row, { gap: Space.sm }]}>
          <Text style={[styles.sizeLabel, { color: C.textMuted }]}>Players:</Text>
          <TouchableOpacity
            style={[styles.sizeBtn, { borderColor: C.border }]}
            onPress={() => onSizeChange(String(Math.max(1, size - 1)))}>
            <Text style={{ color: C.textPrimary, fontWeight: '700', fontSize: 18 }}>−</Text>
          </TouchableOpacity>
          <Text style={[styles.sizeNum, { color: C.textPrimary }]}>{size}</Text>
          <TouchableOpacity
            style={[styles.sizeBtn, { borderColor: C.border }]}
            onPress={() => onSizeChange(String(Math.min(15, size + 1)))}>
            <Text style={{ color: C.textPrimary, fontWeight: '700', fontSize: 18 }}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Toggle to enter names */}
      <TouchableOpacity
        style={[styles.toggleBtn, { borderColor: color + '60' }]}
        onPress={onToggle}>
        <Text style={{ color, fontWeight: '600', fontSize: 13 }}>
          {show ? '▲ Hide player names' : `▼ Enter player names (optional)`}
        </Text>
        {names.filter(Boolean).length > 0 && !show && (
          <Text style={{ color: C.textMuted, fontSize: 11 }}>
            {names.filter(Boolean).length}/{size} added
          </Text>
        )}
      </TouchableOpacity>

      {show && (
        <View style={{ marginTop: Space.sm }}>
          {Array.from({ length: size }, (_, i) => (
            <View key={i} style={[shared.row, { marginBottom: Space.xs, gap: Space.sm }]}>
              <View style={[styles.numBadge, { backgroundColor: color + '22' }]}>
                <Text style={{ color, fontWeight: '700', fontSize: 11 }}>{i + 1}</Text>
              </View>
              <TextInput
                style={[styles.nameInput, { flex: 1, backgroundColor: C.surfaceElevated, borderColor: C.border, color: C.textPrimary }]}
                placeholder={`Player ${i + 1}`}
                placeholderTextColor={C.textMuted}
                value={names[i] || ''}
                onChangeText={v => onNameChange(i, v)}
                autoCapitalize="words"
                returnKeyType={i < size - 1 ? 'next' : 'done'}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const ColorPicker = ({ selected, onSelect, disabledColor }: { selected: string; onSelect: (c: string) => void; disabledColor: string }) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm, marginTop: Space.sm }}>
      {PRESET_COLORS.map(c => (
        <TouchableOpacity
          key={c}
          onPress={() => onSelect(c)}
          disabled={c === disabledColor}
          style={{
            width: 32, height: 32, borderRadius: 16, backgroundColor: c,
            borderWidth: selected === c ? 3 : 0, borderColor: C.textPrimary,
            opacity: c === disabledColor ? 0.3 : 1
          }}
        />
      ))}
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[shared.screen, { backgroundColor: C.bg }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Animated.View style={animStyle(0)}>
          <Text style={[shared.textH2, { marginBottom: Space.xl, color: C.textPrimary }]}>Match Setup</Text>
        </Animated.View>

        {/* Team names */}
        <Animated.View style={[styles.section, animStyle(1)]}>
          <Text style={[styles.label, { color: C.primary }]}>TEAM A</Text>
          <TextInput
            style={[styles.input, { backgroundColor: C.surface, borderColor: C.border, color: C.textPrimary }]}
            placeholder="Enter Team A name" placeholderTextColor={C.textMuted}
            value={teamA} onChangeText={setTeamA} autoCapitalize="words" />
          <Text style={[styles.label, { color: C.textMuted, marginTop: Space.md }]}>TEAM THEME COLOR</Text>
          <ColorPicker selected={teamAColor} onSelect={setTeamAColor} disabledColor={teamBColor} />
        </Animated.View>
        <Animated.View style={[styles.section, animStyle(2)]}>
          <Text style={[styles.label, { color: C.primary }]}>TEAM B</Text>
          <TextInput
            style={[styles.input, { backgroundColor: C.surface, borderColor: C.border, color: C.textPrimary }]}
            placeholder="Enter Team B name" placeholderTextColor={C.textMuted}
            value={teamB} onChangeText={setTeamB} autoCapitalize="words" />
          <Text style={[styles.label, { color: C.textMuted, marginTop: Space.md }]}>TEAM THEME COLOR</Text>
          <ColorPicker selected={teamBColor} onSelect={setTeamBColor} disabledColor={teamAColor} />
        </Animated.View>

        {/* Match settings */}
        <Animated.View style={animStyle(3)}>
          <View style={[shared.card, { marginTop: Space.sm, backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={[shared.between, { marginBottom: Space.md }]}>
              <Text style={[shared.textBody, { color: C.textSecondary }]}>Total Overs</Text>
              <TextInput
                style={[styles.numInput, { backgroundColor: C.surfaceElevated, borderColor: C.border, color: C.textPrimary }]}
                keyboardType="numeric" value={overs} onChangeText={setOvers} maxLength={2} />
            </View>
            <View style={[shared.between, { marginBottom: Space.md }]}>
              <Text style={[shared.textBody, { color: C.textSecondary }]}>Wide = 1 Run + Extra Ball</Text>
              <Switch value={wideRun} onValueChange={setWideRun} trackColor={{ false: C.border, true: C.primary }} />
            </View>
            <View style={shared.between}>
              <Text style={[shared.textBody, { color: C.textSecondary }]}>No Ball = 1 Run + Extra Ball</Text>
              <Switch value={nbRun} onValueChange={setNbRun} trackColor={{ false: C.border, true: C.primary }} />
            </View>
          </View>
        </Animated.View>

        {/* Team A roster */}
        <Animated.View style={[{ marginTop: Space.lg }, animStyle(4)]}>
          <Text style={[styles.rosterHeading, { color: C.textMuted }]}>TEAM ROSTERS (Optional)</Text>
          <PlayerList
            teamName={teamA || 'Team A'}
            color={C.primary}
            size={parsedASize}
            sizeStr={teamASize}
            names={teamANames}
            show={showANames}
            onToggle={() => setShowANames(p => !p)}
            onSizeChange={v => adjustSize(v, setTeamASizeRaw, setTeamANames, teamANames)}
            onNameChange={(i, v) => updateName(teamANames, setTeamANames, i, v)}
            namesSetter={setTeamANames}
          />
          <View style={{ height: Space.sm }} />
          <PlayerList
            teamName={teamB || 'Team B'}
            color={C.scoreWicket}
            size={parsedBSize}
            sizeStr={teamBSize}
            names={teamBNames}
            show={showBNames}
            onToggle={() => setShowBNames(p => !p)}
            onSizeChange={v => adjustSize(v, setTeamBSizeRaw, setTeamBNames, teamBNames)}
            onNameChange={(i, v) => updateName(teamBNames, setTeamBNames, i, v)}
            namesSetter={setTeamBNames}
          />
        </Animated.View>

        <Animated.View style={animStyle(5)}>
          <TouchableOpacity
            style={[styles.startBtn, { backgroundColor: C.primary }]}
            onPress={handleStartMatch}
            activeOpacity={0.8}>
            <Text style={[styles.startBtnText, { color: C.bg }]}>Next: Coin Toss →</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { padding: Space.md, paddingBottom: Space.xxl },
  section: { marginBottom: Space.lg },
  label: { fontSize: 12, fontWeight: '700', marginBottom: Space.xs, letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Space.md, fontSize: 16 },
  numInput: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Space.md, paddingVertical: Space.xs, fontSize: 16, fontWeight: '700', textAlign: 'center', width: 60 },
  startBtn: { borderRadius: Radius.lg, paddingVertical: 18, alignItems: 'center', marginTop: Space.xl },
  startBtnText: { fontSize: 18, fontWeight: '700' },
  rosterHeading: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: Space.sm },
  teamBlock: { borderRadius: Radius.lg, borderWidth: 1, padding: Space.md },
  teamLabel: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  sizeLabel: { fontSize: 13, alignSelf: 'center' },
  sizeBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sizeNum: { fontSize: 18, fontWeight: '800', minWidth: 28, textAlign: 'center' },
  toggleBtn: { marginTop: Space.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Space.xs, borderTopWidth: 1 },
  nameInput: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Space.md, paddingVertical: 10, fontSize: 14 },
  numBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});

export default SetupScreen;