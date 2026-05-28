import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  BackHandler,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ease as AnimEase } from "../utils/animations";
import WormChart from "../components/WormChart";
import { useMatch } from "../context/MatchContext";
import { useTheme } from "../context/ThemeContext";
import {
  BallEvent,
  BallType,
  BatsmanStats,
  BowlerStats,
  DismissalType,
  Innings,
  calculateEconomy,
  calculateRequiredRunRate,
  calculateRunRate,
  calculateStrikeRate,
  createBatsmanStats,
  createBowlerStats,
  formatDismissal,
  formatOvers,
  generateId,
} from "../types/match";
import { Radius, Space, shared, titleCase } from "../utils/theme";

// Haptics — graceful fallback if expo-haptics not installed
let Haptics: any = null;
try {
  Haptics = require("expo-haptics");
} catch {}
const triggerHaptic = (
  type: "light" | "medium" | "heavy",
  enabled: boolean,
) => {
  if (!enabled || !Haptics) return;
  try {
    if (type === "heavy")
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (type === "medium")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
};

// ─── ScoreHeader ──────────────────────────────────────────────────────────────

const ScoreHeader: React.FC = () => {
  const { match } = useMatch();
  const { C } = useTheme();

  // Pop animation on score change
  const scoreScale = useRef(new Animated.Value(1)).current;
  const prevRuns = useRef<number | null>(null);

  if (!match) return null;
  const inn =
    match.currentInnings === 1 ? match.firstInnings : match.secondInnings;
  if (!inn) return null;
  const team = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
  const crr = calculateRunRate(inn.totalRuns, inn.overs, inn.balls);
  const isSecond = match.currentInnings === 2;
  const target =
    isSecond && match.firstInnings ? match.firstInnings.totalRuns + 1 : 0;
  const totalBalls = match.settings.totalOvers * 6;
  const bowled = inn.overs * 6 + inn.balls;
  const remaining = totalBalls - bowled;
  const runsNeeded = target - inn.totalRuns;
  const rrr = isSecond
    ? calculateRequiredRunRate(target, inn.totalRuns, remaining)
    : 0;
  const teamColor =
    inn.battingTeamId === match.teamA.id
      ? match.settings.teamAColor
      : match.settings.teamBColor;

  // Trigger pop when runs change
  useEffect(() => {
    if (prevRuns.current !== null && prevRuns.current !== inn.totalRuns) {
      Animated.sequence([
        Animated.timing(scoreScale, { toValue: 1.22, duration: 100, easing: AnimEase.springOut, useNativeDriver: true }),
        Animated.timing(scoreScale, { toValue: 1, duration: 200, easing: AnimEase.standard, useNativeDriver: true }),
      ]).start();
    }
    prevRuns.current = inn.totalRuns;
  }, [inn.totalRuns]);

  return (
    <View style={[styles.header, { backgroundColor: teamColor }]}>
      <View style={shared.between}>
        <View>
          <Text style={[styles.headerTeam]}>{team.name}</Text>
          <Animated.View style={[shared.row, { transform: [{ scale: scoreScale }] }]}>
            <Text style={styles.headerScore}>{inn.totalRuns}</Text>
            <Text style={styles.headerScoreDim}>/{inn.wickets}</Text>
          </Animated.View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.headerMuted}>Overs</Text>
          <Text style={styles.headerOvers}>
            {formatOvers(inn.overs, inn.balls)}
          </Text>
          <Text style={styles.headerMuted}>of {match.settings.totalOvers}</Text>
        </View>
      </View>
      <View style={[shared.row, { marginTop: Space.sm, gap: Space.lg }]}>
        <Text style={styles.headerStat}>
          CRR <Text style={styles.headerStatVal}>{crr.toFixed(2)}</Text>
        </Text>
        {isSecond && (
          <Text style={styles.headerStat}>
            RRR <Text style={styles.headerStatVal}>{rrr.toFixed(2)}</Text>
          </Text>
        )}
      </View>
      {isSecond && runsNeeded > 0 && (
        <View style={styles.targetBar}>
          <Text style={styles.targetText}>
            Need <Text style={{ fontWeight: "800" }}>{runsNeeded}</Text> from{" "}
            <Text style={{ fontWeight: "800" }}>{remaining}</Text> balls
          </Text>
        </View>
      )}
    </View>
  );
};

// ─── BallBadge ────────────────────────────────────────────────────────────────

const BallBadge: React.FC<{ event: BallEvent; isNew?: boolean }> = ({ event, isNew = false }) => {
  const { C } = useTheme();
  const scaleAnim = useRef(new Animated.Value(isNew ? 0.5 : 1)).current;
  const fadeAnim = useRef(new Animated.Value(isNew ? 0 : 1)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 200, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 180, easing: AnimEase.decelerate, useNativeDriver: true }),
      ]).start();
    }
  }, []);

  let bg = C.scoreDot,
    tc = C.textMuted,
    label = "•";
  if (event.isWicket) {
    bg = C.scoreWicket;
    tc = "#fff";
    label = "W";
  } else if (event.ballType === "wide") {
    bg = C.scoreExtra;
    tc = "#000";
    label = event.extraRuns > 1 ? `${event.extraRuns}wd` : "wd";
  } else if (event.ballType === "no-ball") {
    bg = C.scoreExtra;
    tc = "#000";
    label = event.runs > 0 ? `${event.runs}nb` : "nb";
  } else if (event.ballType === "bye") {
    bg = C.scoreExtra;
    tc = "#000";
    label = `${event.extraRuns}b`;
  } else if (event.ballType === "leg-bye") {
    bg = C.scoreExtra;
    tc = "#000";
    label = `${event.extraRuns}lb`;
  } else if (event.runs === 6) {
    bg = C.scoreSix;
    tc = "#fff";
    label = "6";
  } else if (event.runs === 4) {
    bg = C.scoreFour;
    tc = C.bg;
    label = "4";
  } else if (event.runs > 0) {
    bg = C.primaryMuted;
    tc = C.primary;
    label = String(event.runs);
  }
  return (
    <Animated.View style={[styles.badge, { backgroundColor: bg, transform: [{ scale: scaleAnim }], opacity: fadeAnim }]}>
      <Text style={[styles.badgeText, { color: tc }]}>{label}</Text>
    </Animated.View>
  );
};

// ─── RosterSuggestInput ───────────────────────────────────────────────────────

const RosterSuggestInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  roster: string[];
  exclude?: string[];
  style?: any;
  C: any;
}> = ({ value, onChange, placeholder, roster, exclude = [], style, C }) => {
  const [focus, setFocus] = useState(false);
  const suggestions = roster.filter(
    (n) =>
      n &&
      n.toLowerCase().includes(value.toLowerCase()) &&
      !exclude.includes(n) &&
      n !== value,
  );
  return (
    <View>
      <TextInput
        style={[
          styles.mInput,
          {
            backgroundColor: C.surface,
            borderColor: C.border,
            color: C.textPrimary,
          },
          style,
        ]}
        placeholder={placeholder}
        placeholderTextColor={C.textMuted}
        value={value}
        onChangeText={onChange}
        autoCapitalize="words"
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 150)}
      />
      {focus && suggestions.length > 0 && (
        <View
          style={{
            backgroundColor: C.surfaceElevated,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: Radius.md,
            marginTop: 2,
            maxHeight: 140,
          }}
        >
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {suggestions.map((s) => (
              <TouchableOpacity
                key={s}
                style={{
                  paddingHorizontal: Space.md,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: C.border,
                }}
                onPress={() => {
                  onChange(s);
                  setFocus(false);
                }}
              >
                <Text style={{ color: C.textPrimary, fontSize: 14 }}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

// ─── ExtrasModal ──────────────────────────────────────────────────────────────

interface ExtrasModalProps {
  visible: boolean;
  type: BallType;
  wideCountsAsRun: boolean;
  noBallCountsAsRun: boolean;
  onSubmit: (runs: number, extraRuns: number) => void;
  onCancel: () => void;
}
const ExtrasModal: React.FC<ExtrasModalProps> = ({
  visible,
  type,
  wideCountsAsRun,
  noBallCountsAsRun,
  onSubmit,
  onCancel,
}) => {
  const { C } = useTheme();
  const [addRuns, setAddRuns] = useState(0);
  const title =
    type === "wide"
      ? "Wide Ball"
      : type === "no-ball"
        ? "No Ball"
        : type === "bye"
          ? "Byes"
          : "Leg Byes";
  const penalty =
    (type === "wide" && wideCountsAsRun) ||
    (type === "no-ball" && noBallCountsAsRun)
      ? 1
      : 0;
  const total = penalty + addRuns;
  const handleConfirm = () => {
    const extraRuns = total;
    const battingRuns = type === "no-ball" ? addRuns : 0;
    onSubmit(battingRuns, extraRuns);
    setAddRuns(0);
  };
  const handleCancel = () => {
    setAddRuns(0);
    onCancel();
  };
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalBox, { backgroundColor: C.surfaceElevated }]}>
          <View style={[shared.row, { marginBottom: Space.md }]}>
            <View style={[styles.dot, { backgroundColor: C.scoreExtra }]} />
            <Text
              style={[
                shared.textH3,
                { marginLeft: Space.sm, color: C.textPrimary },
              ]}
            >
              {title}
            </Text>
          </View>
          <Text style={[styles.modalLabel, { color: C.textMuted }]}>
            Additional runs scored
          </Text>
          <View style={[shared.row, { gap: Space.sm, flexWrap: "wrap" }]}>
            {[0, 1, 2, 3, 4, 5, 6].map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.runChip,
                  { backgroundColor: C.surface, borderColor: C.border },
                  addRuns === r && {
                    backgroundColor: C.primary,
                    borderColor: C.primary,
                  },
                ]}
                onPress={() => setAddRuns(r)}
              >
                <Text
                  style={[
                    styles.runChipText,
                    { color: C.textSecondary },
                    addRuns === r && { color: "#fff" },
                  ]}
                >
                  {r}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={[styles.totalBox, { backgroundColor: C.surface }]}>
            <Text style={[shared.textBody, { color: C.textSecondary }]}>
              {penalty > 0 ? `${penalty} penalty + ${addRuns} extra = ` : ""}
              <Text style={{ fontWeight: "700", color: C.textPrimary }}>
                {total} run{total !== 1 ? "s" : ""} total
              </Text>
            </Text>
          </View>
          <View style={[shared.row, { gap: Space.sm, marginTop: Space.md }]}>
            <TouchableOpacity
              style={[
                styles.mBtn,
                {
                  backgroundColor: C.surfaceElevated,
                  borderWidth: 1,
                  borderColor: C.border,
                },
              ]}
              onPress={handleCancel}
            >
              <Text style={{ color: C.textSecondary }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.mBtn, { backgroundColor: C.primary }]}
              onPress={handleConfirm}
            >
              <Text style={{ color: C.bg, fontWeight: "700" }}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ─── BowlerSelectModal ────────────────────────────────────────────────────────

const BowlerSelectModal: React.FC<{
  visible: boolean;
  bowlers: BowlerStats[];
  currentId: string;
  mandatory?: boolean;
  roster?: string[];
  onConfirm: (b: BowlerStats) => void;
  onCancel: () => void;
}> = ({
  visible,
  bowlers,
  currentId,
  mandatory = false,
  roster = [],
  onConfirm,
  onCancel,
}) => {
  const { C } = useTheme();
  const [sel, setSel] = useState("");
  const [name, setName] = useState("");
  const available = bowlers.filter((b) => b.id !== currentId);
  const usedNames = bowlers.map((b) => b.name);
  const confirm = () => {
    if (sel) {
      const b = bowlers.find((b) => b.id === sel);
      if (b) {
        onConfirm(b);
        setSel("");
        setName("");
      }
    } else if (name.trim()) {
      onConfirm(createBowlerStats(titleCase(name.trim())));
      setName("");
    }
  };
  const handleCancel = () => {
    if (mandatory) {
      Alert.alert(
        "Bowler Required",
        "You must select a bowler before continuing.",
      );
      return;
    }
    setSel("");
    setName("");
    onCancel();
  };
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalBox, { backgroundColor: C.surfaceElevated }]}>
          <Text
            style={[
              shared.textH3,
              { marginBottom: Space.md, color: C.textPrimary },
            ]}
          >
            {mandatory ? "Select Bowler for New Over" : "Select Next Bowler"}
          </Text>
          {mandatory && (
            <Text
              style={[
                shared.textMuted,
                { marginBottom: Space.md, color: C.textMuted },
              ]}
            >
              A new over is starting. Please select who will bowl.
            </Text>
          )}
          {available.map((b) => (
            <TouchableOpacity
              key={b.id}
              style={[
                styles.optBtn,
                { borderColor: C.border },
                sel === b.id && {
                  borderColor: C.primary,
                  backgroundColor: C.primaryMuted,
                },
              ]}
              onPress={() => {
                setSel(b.id);
                setName("");
              }}
            >
              <Text style={[styles.optText, { color: C.textPrimary }]}>
                {b.name}
              </Text>
              <Text style={[shared.textMuted, { color: C.textMuted }]}>
                {formatOvers(b.overs, b.balls)} · {b.runs}/{b.wickets}W
              </Text>
            </TouchableOpacity>
          ))}
          <RosterSuggestInput
            C={C}
            value={name}
            onChange={(t) => {
              setName(t);
              setSel("");
            }}
            placeholder={
              available.length ? "Or type new bowler…" : "New bowler name"
            }
            roster={roster}
            exclude={usedNames}
          />
          <View style={[shared.row, { gap: Space.sm, marginTop: Space.md }]}>
            {!mandatory && (
              <TouchableOpacity
                style={[
                  styles.mBtn,
                  {
                    backgroundColor: C.surfaceElevated,
                    borderWidth: 1,
                    borderColor: C.border,
                  },
                ]}
                onPress={handleCancel}
              >
                <Text style={{ color: C.textSecondary }}>Cancel</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.mBtn, { backgroundColor: C.primary }]}
              onPress={confirm}
              disabled={!sel && !name.trim()}
            >
              <Text style={{ color: C.bg, fontWeight: "700" }}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ─── WicketModal ──────────────────────────────────────────────────────────────

const DISMISSALS: { value: DismissalType; label: string }[] = [
  { value: "bowled", label: "Bowled" },
  { value: "caught", label: "Caught" },
  { value: "lbw", label: "LBW" },
  { value: "stumped", label: "Stumped" },
  { value: "hit-wicket", label: "Hit Wkt" },
  { value: "run-out", label: "Run Out" },
];

const WicketModal: React.FC<{
  visible: boolean;
  striker: BatsmanStats | null;
  nonStriker: BatsmanStats | null;
  currentBowler: BowlerStats | null;
  battingRoster?: string[];
  onConfirm: (
    type: DismissalType,
    outId: string,
    newName: string,
    runsCompleted: number,
    fielderName?: string,
  ) => void;
  onCancel: () => void;
}> = ({
  visible,
  striker,
  nonStriker,
  currentBowler,
  battingRoster = [],
  onConfirm,
  onCancel,
}) => {
  const { C } = useTheme();
  const [type, setType] = useState<DismissalType>("bowled");
  const [outId, setOutId] = useState(striker?.id || "");
  const [newName, setNewName] = useState("");
  const [fielderName, setFielderName] = useState("");
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    setOutId(striker?.id || "");
  }, [striker]);
  const confirm = () => {
    if (!newName.trim()) {
      Alert.alert("Enter new batsman name");
      return;
    }
    if (
      (type === "caught" || type === "run-out" || type === "stumped") &&
      !fielderName.trim()
    ) {
      Alert.alert("Enter fielder name");
      return;
    }
    let finalFielder = fielderName.trim();
    if (
      type === "caught" &&
      finalFielder.toLowerCase() === currentBowler?.name.toLowerCase()
    )
      finalFielder = "c & b";
    onConfirm(
      type,
      outId || striker?.id || "",
      titleCase(newName.trim()),
      runs,
      finalFielder,
    );
    setType("bowled");
    setOutId(striker?.id || "");
    setNewName("");
    setRuns(0);
    setFielderName("");
  };
  const cancel = () => {
    setType("bowled");
    setOutId(striker?.id || "");
    setNewName("");
    setRuns(0);
    setFielderName("");
    onCancel();
  };
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <ScrollView
          contentContainerStyle={[
            styles.modalBox,
            { backgroundColor: C.surfaceElevated },
          ]}
        >
          <View style={[shared.row, { marginBottom: Space.md }]}>
            <View style={[styles.dot, { backgroundColor: C.scoreWicket }]} />
            <Text
              style={[
                shared.textH3,
                { marginLeft: Space.sm, color: C.textPrimary },
              ]}
            >
              Wicket
            </Text>
          </View>
          <Text style={[styles.modalLabel, { color: C.textMuted }]}>
            How out?
          </Text>
          <View style={styles.chipGrid}>
            {DISMISSALS.map((d) => (
              <TouchableOpacity
                key={d.value}
                style={[
                  styles.typeChip,
                  { backgroundColor: C.surface, borderColor: C.border },
                  type === d.value && {
                    backgroundColor: C.scoreWicket,
                    borderColor: C.scoreWicket,
                  },
                ]}
                onPress={() => {
                  setType(d.value);
                  if (d.value !== "run-out") setOutId(striker?.id || "");
                }}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    { color: C.textSecondary },
                    type === d.value && { color: "#fff" },
                  ]}
                >
                  {d.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {(type === "caught" || type === "run-out" || type === "stumped") && (
            <>
              <Text
                style={[
                  styles.modalLabel,
                  { marginTop: Space.md, color: C.textMuted },
                ]}
              >
                {type === "caught"
                  ? "Who caught it?"
                  : type === "run-out"
                    ? "Who ran them out?"
                    : "Stumped by?"}
              </Text>
              <TextInput
                style={[
                  styles.mInput,
                  {
                    backgroundColor: C.surface,
                    borderColor: C.border,
                    color: C.textPrimary,
                  },
                ]}
                placeholder="Fielder name"
                placeholderTextColor={C.textMuted}
                value={fielderName}
                onChangeText={setFielderName}
              />
              {type === "caught" && currentBowler && (
                <TouchableOpacity
                  style={[
                    styles.optBtn,
                    { borderColor: C.border, marginTop: Space.xs },
                  ]}
                  onPress={() => setFielderName(currentBowler.name)}
                >
                  <Text style={[styles.optText, { color: C.textPrimary }]}>
                    Caught by Bowler ({currentBowler.name})
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}
          {type === "run-out" && (
            <>
              <Text
                style={[
                  styles.modalLabel,
                  { marginTop: Space.md, color: C.textMuted },
                ]}
              >
                Who got out?
              </Text>
              {[striker, nonStriker].filter(Boolean).map((b) => (
                <TouchableOpacity
                  key={b!.id}
                  style={[
                    styles.optBtn,
                    { borderColor: C.border },
                    outId === b!.id && { borderColor: C.scoreWicket },
                  ]}
                  onPress={() => setOutId(b!.id)}
                >
                  <Text style={[styles.optText, { color: C.textPrimary }]}>
                    {b!.name}
                  </Text>
                </TouchableOpacity>
              ))}
              <Text
                style={[
                  styles.modalLabel,
                  { marginTop: Space.md, color: C.textMuted },
                ]}
              >
                Runs completed before wicket
              </Text>
              <View style={[shared.row, { gap: Space.sm }]}>
                {[0, 1, 2, 3].map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.runChip,
                      { backgroundColor: C.surface, borderColor: C.border },
                      runs === r && {
                        backgroundColor: C.primary,
                        borderColor: C.primary,
                      },
                    ]}
                    onPress={() => setRuns(r)}
                  >
                    <Text
                      style={[
                        styles.runChipText,
                        { color: C.textSecondary },
                        runs === r && { color: "#fff" },
                      ]}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
          <Text
            style={[
              styles.modalLabel,
              { marginTop: Space.md, color: C.textMuted },
            ]}
          >
            New Batsman Name
          </Text>
          <RosterSuggestInput
            C={C}
            value={newName}
            onChange={setNewName}
            placeholder="Enter name"
            roster={battingRoster}
            exclude={[striker?.name || "", nonStriker?.name || ""].filter(
              Boolean,
            )}
          />
          <View style={[shared.row, { gap: Space.sm, marginTop: Space.md }]}>
            <TouchableOpacity
              style={[
                styles.mBtn,
                {
                  backgroundColor: C.surfaceElevated,
                  borderWidth: 1,
                  borderColor: C.border,
                },
              ]}
              onPress={cancel}
            >
              <Text style={{ color: C.textSecondary }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.mBtn, { backgroundColor: C.scoreWicket }]}
              onPress={confirm}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>
                Confirm Wicket
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

// ─── ScorecardModal ───────────────────────────────────────────────────────────

const ScorecardModal: React.FC<{ visible: boolean; onClose: () => void }> = ({
  visible,
  onClose,
}) => {
  const { match } = useMatch();
  const { C } = useTheme();
  const [tab, setTab] = useState<1 | 2 | 3>(1);
  if (!match) return null;

  // Bug 2 fix: show whichever innings have data, including completed ones
  const team1 =
    match.firstInnings?.battingTeamId === match.teamA.id
      ? match.teamA
      : match.teamB;
  const team2 =
    match.firstInnings?.battingTeamId === match.teamA.id
      ? match.teamB
      : match.teamA;

  const team1Color =
    match.firstInnings?.battingTeamId === match.teamA.id
      ? match.settings.teamAColor
      : match.settings.teamBColor;
  const team2Color =
    match.firstInnings?.battingTeamId === match.teamA.id
      ? match.settings.teamBColor
      : match.settings.teamAColor;

  const renderInnings = (
    inn: Innings | null,
    teamName: string,
    teamColor: string,
  ) => {
    if (!inn)
      return (
        <Text
          style={[shared.textMuted, { margin: Space.md, color: C.textMuted }]}
        >
          Not started yet
        </Text>
      );
    const extras =
      inn.extras.wides +
      inn.extras.noBalls +
      inn.extras.byes +
      inn.extras.legByes;
    return (
      <ScrollView
        style={{ flexShrink: 1, marginTop: Space.sm }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Space.xl }}
      >
        <Text style={[styles.scTeamLabel, { color: teamColor }]}>
          {teamName} — Batting
        </Text>
        <View
          style={[
            shared.row,
            styles.scRow,
            { backgroundColor: C.surfaceElevated, borderBottomColor: C.border },
          ]}
        >
          <Text style={[styles.scCell, { flex: 2, color: C.textMuted }]}>
            Batsman
          </Text>
          {["R", "B", "4s", "6s", "SR"].map((h) => (
            <Text
              key={h}
              style={[styles.scCell, styles.scNum, { color: C.textMuted }]}
            >
              {h}
            </Text>
          ))}
        </View>
        {inn.batsmen.map((b) => (
          <View
            key={b.id}
            style={[shared.row, styles.scRow, { borderBottomColor: C.border }]}
          >
            <View style={{ flex: 1, paddingRight: 4 }}>
              <Text
                style={[
                  styles.scCell,
                  { color: C.textSecondary },
                  !b.isOut && { color: C.textPrimary, fontWeight: "600" },
                ]}
                numberOfLines={1}
              >
                {b.name}
                {!b.isOut && inn.currentBatsmen.striker?.id === b.id
                  ? " *"
                  : ""}
              </Text>
              {b.isOut && (
                <Text
                  style={[styles.scCell, { fontSize: 10, color: C.textMuted }]}
                  numberOfLines={1}
                >
                  {formatDismissal(b)}
                </Text>
              )}
            </View>
            <Text
              style={[
                styles.scCell,
                styles.scNum,
                { fontWeight: "700", color: C.textPrimary },
              ]}
            >
              {b.runs}
            </Text>
            <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>
              {b.balls}
            </Text>
            <Text style={[styles.scCell, styles.scNum, { color: C.scoreFour }]}>
              {b.fours}
            </Text>
            <Text style={[styles.scCell, styles.scNum, { color: C.scoreSix }]}>
              {b.sixes}
            </Text>
            <Text style={[styles.scCell, styles.scNum, { color: C.textMuted }]}>
              {calculateStrikeRate(b.runs, b.balls).toFixed(0)}
            </Text>
          </View>
        ))}
        <Text
          style={[styles.scCell, { color: C.textMuted, marginTop: Space.xs }]}
        >
          Extras: {extras} (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b{" "}
          {inn.extras.byes}, lb {inn.extras.legByes})
        </Text>
        <Text
          style={[
            styles.scCell,
            { fontWeight: "700", color: C.textPrimary, marginBottom: Space.md },
          ]}
        >
          Total: {inn.totalRuns}/{inn.wickets} (
          {formatOvers(inn.overs, inn.balls)} ov)
        </Text>
        <Text style={[styles.scTeamLabel, { color: teamColor }]}>Bowling</Text>
        <View
          style={[
            shared.row,
            styles.scRow,
            { backgroundColor: C.surfaceElevated, borderBottomColor: C.border },
          ]}
        >
          <Text style={[styles.scCell, { flex: 2, color: C.textMuted }]}>
            Bowler
          </Text>
          {["O", "M", "R", "W", "Eco"].map((h) => (
            <Text
              key={h}
              style={[styles.scCell, styles.scNum, { color: C.textMuted }]}
            >
              {h}
            </Text>
          ))}
        </View>
        {inn.bowlers.map((bw) => {
          const isCurrent = inn.currentBowler?.id === bw.id;
          const txtColor = isCurrent ? C.textPrimary : C.textMuted;
          const statColor = isCurrent ? C.textSecondary : C.textMuted;
          return (
            <View
              key={bw.id}
              style={[
                shared.row,
                styles.scRow,
                { borderBottomColor: C.border },
              ]}
            >
              <Text
                style={[
                  styles.scCell,
                  { flex: 1, paddingRight: 4, color: txtColor },
                  isCurrent && { fontWeight: "600" },
                ]}
                numberOfLines={1}
              >
                {bw.name}
                {isCurrent ? " *" : ""}
              </Text>
              <Text style={[styles.scCell, styles.scNum, { color: statColor }]}>
                {formatOvers(bw.overs, bw.balls)}
              </Text>
              <Text
                style={[styles.scCell, styles.scNum, { color: C.textMuted }]}
              >
                {bw.maidens}
              </Text>
              <Text style={[styles.scCell, styles.scNum, { color: statColor }]}>
                {bw.runs}
              </Text>
              <Text
                style={[
                  styles.scCell,
                  styles.scNum,
                  {
                    color: isCurrent ? C.scoreWicket : C.textMuted,
                    fontWeight: isCurrent ? "700" : "400",
                  },
                ]}
              >
                {bw.wickets}
              </Text>
              <Text
                style={[styles.scCell, styles.scNum, { color: C.textMuted }]}
              >
                {calculateEconomy(bw.runs, bw.overs, bw.balls).toFixed(1)}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={[styles.overlay, { justifyContent: "flex-end" }]}>
        <View
          style={[
            styles.modalBox,
            {
              backgroundColor: C.surfaceElevated,
              maxHeight: "90%",
              paddingBottom: 0,
            },
          ]}
        >
          <View style={[shared.between, { marginBottom: Space.md }]}>
            <Text style={[shared.textH3, { color: C.textPrimary }]}>
              Live Scorecard
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: C.primary, fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
          <View style={[shared.row, { marginBottom: Space.md, gap: Space.sm }]}>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: C.surface, borderColor: C.border },
                tab === 1 && {
                  backgroundColor: team1Color + "20",
                  borderColor: team1Color,
                },
              ]}
              onPress={() => setTab(1)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: C.textMuted },
                  tab === 1 && { color: team1Color },
                ]}
              >
                {team1.name}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: C.surface, borderColor: C.border },
                tab === 2 && {
                  backgroundColor: team2Color + "20",
                  borderColor: team2Color,
                },
              ]}
              onPress={() => match.secondInnings && setTab(2)}
              disabled={!match.secondInnings}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: C.textMuted },
                  tab === 2 && { color: team2Color },
                  !match.secondInnings && { opacity: 0.4 },
                ]}
              >
                {team2.name}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                { backgroundColor: C.surface, borderColor: C.border },
                tab === 3 && {
                  backgroundColor: C.primaryMuted,
                  borderColor: C.primary,
                },
              ]}
              onPress={() => setTab(3)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: C.textMuted },
                  tab === 3 && { color: C.primary },
                ]}
              >
                Worm
              </Text>
            </TouchableOpacity>
          </View>
          {tab === 1 &&
            renderInnings(match.firstInnings, team1.name, team1Color)}
          {tab === 2 &&
            renderInnings(match.secondInnings, team2.name, team2Color)}
          {tab === 3 && (
            <ScrollView
              style={{ flexShrink: 1, marginTop: Space.sm }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: Space.xl }}
            >
              <WormChart
                match={match}
                team1Color={team1Color}
                team2Color={team2Color}
              />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

// ─── MatchEditModal ───────────────────────────────────────────────────────────

const MatchEditModal: React.FC<{ visible: boolean; onClose: () => void }> = ({
  visible,
  onClose,
}) => {
  const { match, dispatch, canEditToss } = useMatch();
  const { C } = useTheme();

  const [activeTab, setActiveTab] = useState<"match" | "players" | "roster">(
    "match",
  );
  const [overs, setOvers] = useState("");
  const [tossWinnerId, setTossWinnerId] = useState("");
  const [tossDecision, setTossDecision] = useState<"bat" | "bowl">("bat");

  // Player rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingType, setEditingType] = useState<"batsman" | "bowler">(
    "batsman",
  );

  // Roster editing state — local copy
  const [rosterA, setRosterA] = useState<string[]>([]);
  const [rosterB, setRosterB] = useState<string[]>([]);
  const [newPlayerA, setNewPlayerA] = useState("");
  const [newPlayerB, setNewPlayerB] = useState("");

  useEffect(() => {
    if (visible && match) {
      setOvers(String(match.settings.totalOvers));
      setTossWinnerId(match.tossWinnerId || "");
      setTossDecision(match.tossDecision || "bat");
      setRosterA([...(match.teamARoster ?? [])]);
      setRosterB([...(match.teamBRoster ?? [])]);
      setNewPlayerA("");
      setNewPlayerB("");
    }
  }, [visible, match]);

  if (!match) return null;
  const inn =
    match.currentInnings === 1 ? match.firstInnings : match.secondInnings;

  const startEdit = (id: string, name: string, type: "batsman" | "bowler") => {
    setEditingId(id);
    setEditingName(name);
    setEditingType(type);
  };
  const confirmEdit = () => {
    if (!editingName.trim() || !editingId) return;
    dispatch({
      type: "UPDATE_PLAYER_NAME",
      payload: {
        playerId: editingId,
        newName: titleCase(editingName.trim()),
        playerType: editingType,
      },
    });
    setEditingId(null);
    setEditingName("");
  };

  const handleSaveMatch = () => {
    const o = parseInt(overs, 10);
    if (!isNaN(o) && o > 0)
      dispatch({ type: "UPDATE_SETTINGS", payload: { totalOvers: o } });
    if (canEditToss && tossWinnerId)
      dispatch({
        type: "UPDATE_TOSS",
        payload: { winnerId: tossWinnerId, decision: tossDecision },
      });
    onClose();
  };

  const handleSaveRoster = () => {
    dispatch({
      type: "UPDATE_ROSTER",
      payload: { team: "A", roster: rosterA.filter(Boolean) },
    });
    dispatch({
      type: "UPDATE_ROSTER",
      payload: { team: "B", roster: rosterB.filter(Boolean) },
    });
    onClose();
  };

  const addPlayer = (team: "A" | "B") => {
    if (team === "A") {
      const n = titleCase(newPlayerA.trim());
      if (!n || rosterA.includes(n)) return;
      setRosterA((prev) => [...prev, n]);
      setNewPlayerA("");
    } else {
      const n = titleCase(newPlayerB.trim());
      if (!n || rosterB.includes(n)) return;
      setRosterB((prev) => [...prev, n]);
      setNewPlayerB("");
    }
  };

  const removePlayer = (team: "A" | "B", idx: number) => {
    if (team === "A") setRosterA((prev) => prev.filter((_, i) => i !== idx));
    else setRosterB((prev) => prev.filter((_, i) => i !== idx));
  };

  const Label = ({ t }: { t: string }) => (
    <Text
      style={[styles.modalLabel, { color: C.textMuted, marginTop: Space.md }]}
    >
      {t}
    </Text>
  );

  const TABS: Array<{ key: "match" | "players" | "roster"; label: string }> = [
    { key: "match", label: "Match" },
    { key: "players", label: "Players" },
    { key: "roster", label: "Roster" },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <ScrollView
          contentContainerStyle={[
            styles.modalBox,
            { backgroundColor: C.surfaceElevated },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[shared.between, { marginBottom: Space.md }]}>
            <Text style={[shared.textH3, { color: C.textPrimary }]}>
              👥 Team Management
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: C.textMuted, fontSize: 22 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <View style={[shared.row, { gap: Space.xs, marginBottom: Space.md }]}>
            {TABS.map((t) => (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.tab,
                  { borderColor: C.border, backgroundColor: C.surface },
                  activeTab === t.key && {
                    borderColor: C.primary,
                    backgroundColor: C.primaryMuted,
                  },
                ]}
                onPress={() => setActiveTab(t.key)}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: C.textMuted },
                    activeTab === t.key && { color: C.primary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Tab: Match Settings */}
          {activeTab === "match" && (
            <>
              <Label t="TOTAL OVERS" />
              <TextInput
                style={[
                  styles.mInput,
                  {
                    backgroundColor: C.surface,
                    borderColor: C.border,
                    color: C.textPrimary,
                  },
                ]}
                keyboardType="numeric"
                value={overs}
                onChangeText={setOvers}
                maxLength={2}
                placeholder="Number of overs"
                placeholderTextColor={C.textMuted}
              />
              {canEditToss && (
                <>
                  <Label t="TOSS WINNER" />
                  <View style={shared.row}>
                    {[match.teamA, match.teamB].map((team) => (
                      <TouchableOpacity
                        key={team.id}
                        style={[
                          styles.optBtn,
                          {
                            flex: 1,
                            marginRight:
                              team.id === match.teamA.id ? Space.sm : 0,
                            borderColor: C.border,
                          },
                          tossWinnerId === team.id && {
                            borderColor: C.primary,
                            backgroundColor: C.primaryMuted,
                          },
                        ]}
                        onPress={() => setTossWinnerId(team.id)}
                      >
                        <Text
                          style={[styles.optText, { color: C.textPrimary }]}
                        >
                          {team.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Label t="TOSS DECISION" />
                  <View style={shared.row}>
                    {(["bat", "bowl"] as const).map((d) => (
                      <TouchableOpacity
                        key={d}
                        style={[
                          styles.optBtn,
                          {
                            flex: 1,
                            marginRight: d === "bat" ? Space.sm : 0,
                            borderColor: C.border,
                          },
                          tossDecision === d && {
                            borderColor: C.primary,
                            backgroundColor: C.primaryMuted,
                          },
                        ]}
                        onPress={() => setTossDecision(d)}
                      >
                        <Text
                          style={[styles.optText, { color: C.textPrimary }]}
                        >
                          {d.toUpperCase()} FIRST
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              <TouchableOpacity
                style={[
                  styles.mBtn,
                  { backgroundColor: C.primary, marginTop: Space.lg },
                ]}
                onPress={handleSaveMatch}
              >
                <Text style={{ color: C.bg, fontWeight: "700", fontSize: 16 }}>
                  Save Match Settings
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* Tab: Active player renames */}
          {activeTab === "players" && (
            <>
              {inn ? (
                <>
                  <Label t="BATSMEN IN CURRENT INNINGS" />
                  {inn.batsmen.map((b) =>
                    editingId === b.id ? (
                      <View
                        key={b.id}
                        style={[
                          shared.row,
                          { gap: Space.sm, marginBottom: Space.xs },
                        ]}
                      >
                        <TextInput
                          style={[
                            styles.mInput,
                            {
                              flex: 1,
                              backgroundColor: C.surface,
                              borderColor: C.border,
                              color: C.textPrimary,
                            },
                          ]}
                          value={editingName}
                          onChangeText={setEditingName}
                          autoFocus
                          autoCapitalize="words"
                        />
                        <TouchableOpacity
                          style={[
                            styles.mBtn,
                            {
                              backgroundColor: C.primary,
                              flex: 0,
                              paddingHorizontal: Space.md,
                            },
                          ]}
                          onPress={confirmEdit}
                        >
                          <Text style={{ color: C.bg, fontWeight: "700" }}>
                            ✓
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        key={b.id}
                        style={[styles.optBtn, { borderColor: C.border }]}
                        onPress={() => startEdit(b.id, b.name, "batsman")}
                      >
                        <Text
                          style={[styles.optText, { color: C.textPrimary }]}
                        >
                          {b.name}
                          {b.isOut ? " (out)" : ""}
                        </Text>
                        <Text style={{ color: C.primary, fontSize: 13 }}>
                          ✏️ Edit
                        </Text>
                      </TouchableOpacity>
                    ),
                  )}
                  <Label t="BOWLERS IN CURRENT INNINGS" />
                  {inn.bowlers.map((bw) =>
                    editingId === bw.id ? (
                      <View
                        key={bw.id}
                        style={[
                          shared.row,
                          { gap: Space.sm, marginBottom: Space.xs },
                        ]}
                      >
                        <TextInput
                          style={[
                            styles.mInput,
                            {
                              flex: 1,
                              backgroundColor: C.surface,
                              borderColor: C.border,
                              color: C.textPrimary,
                            },
                          ]}
                          value={editingName}
                          onChangeText={setEditingName}
                          autoFocus
                          autoCapitalize="words"
                        />
                        <TouchableOpacity
                          style={[
                            styles.mBtn,
                            {
                              backgroundColor: C.primary,
                              flex: 0,
                              paddingHorizontal: Space.md,
                            },
                          ]}
                          onPress={confirmEdit}
                        >
                          <Text style={{ color: C.bg, fontWeight: "700" }}>
                            ✓
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        key={bw.id}
                        style={[styles.optBtn, { borderColor: C.border }]}
                        onPress={() => startEdit(bw.id, bw.name, "bowler")}
                      >
                        <Text
                          style={[styles.optText, { color: C.textPrimary }]}
                        >
                          {bw.name}
                        </Text>
                        <Text style={{ color: C.primary, fontSize: 13 }}>
                          ✏️ Edit
                        </Text>
                      </TouchableOpacity>
                    ),
                  )}
                </>
              ) : (
                <Text
                  style={{
                    color: C.textMuted,
                    textAlign: "center",
                    marginTop: Space.lg,
                  }}
                >
                  Innings not started yet.
                </Text>
              )}
            </>
          )}

          {/* Tab: Roster management */}
          {activeTab === "roster" && (
            <>
              {[
                {
                  team: "A" as const,
                  label: match.teamA.name,
                  color: match.settings.teamAColor,
                  roster: rosterA,
                  newVal: newPlayerA,
                  setNew: setNewPlayerA,
                },
                {
                  team: "B" as const,
                  label: match.teamB.name,
                  color: match.settings.teamBColor,
                  roster: rosterB,
                  newVal: newPlayerB,
                  setNew: setNewPlayerB,
                },
              ].map(({ team, label, color, roster, newVal, setNew }) => (
                <View key={team} style={{ marginBottom: Space.lg }}>
                  <View
                    style={[
                      styles.rosterTeamHeader,
                      {
                        backgroundColor: color + "1a",
                        borderColor: color + "40",
                      },
                    ]}
                  >
                    <Text style={{ color, fontWeight: "800", fontSize: 13 }}>
                      {label}
                    </Text>
                    <Text style={{ color: C.textMuted, fontSize: 11 }}>
                      {roster.length} player{roster.length !== 1 ? "s" : ""}
                    </Text>
                  </View>
                  {roster.map((name, idx) => (
                    <View
                      key={idx}
                      style={[
                        shared.between,
                        styles.rosterRow,
                        { borderColor: C.border },
                      ]}
                    >
                      <View style={[shared.row, { gap: Space.sm }]}>
                        <View
                          style={[
                            styles.rosterNumBadge,
                            { backgroundColor: color + "22" },
                          ]}
                        >
                          <Text
                            style={{ color, fontWeight: "700", fontSize: 10 }}
                          >
                            {idx + 1}
                          </Text>
                        </View>
                        <Text style={{ color: C.textPrimary, fontSize: 15 }}>
                          {name}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => removePlayer(team, idx)}>
                        <Text
                          style={{
                            color: C.scoreWicket,
                            fontSize: 18,
                            paddingHorizontal: Space.sm,
                          }}
                        >
                          ✕
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View
                    style={[shared.row, { gap: Space.sm, marginTop: Space.xs }]}
                  >
                    <TextInput
                      style={[
                        styles.mInput,
                        {
                          flex: 1,
                          backgroundColor: C.surface,
                          borderColor: color + "80",
                          color: C.textPrimary,
                        },
                      ]}
                      placeholder={`Add player to ${label}`}
                      placeholderTextColor={C.textMuted}
                      value={newVal}
                      onChangeText={setNew}
                      autoCapitalize="words"
                      returnKeyType="done"
                      onSubmitEditing={() => addPlayer(team)}
                    />
                    <TouchableOpacity
                      style={[
                        styles.mBtn,
                        {
                          backgroundColor: color,
                          flex: 0,
                          paddingHorizontal: Space.md,
                        },
                      ]}
                      onPress={() => addPlayer(team)}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontWeight: "700",
                          fontSize: 18,
                        }}
                      >
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <TouchableOpacity
                style={[
                  styles.mBtn,
                  { backgroundColor: C.primary, marginTop: Space.sm },
                ]}
                onPress={handleSaveRoster}
              >
                <Text style={{ color: C.bg, fontWeight: "700", fontSize: 16 }}>
                  Save Roster
                </Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

// ─── DLS Calculator Modal ────────────────────────────────────────────────────
// Uses the DLS Standard Edition exponential resource model:
//   Z(u, w) = Z0(w) × (1 − exp(−b(w) × u))
// where u = overs remaining, w = wickets fallen
// Parameters from the published Standard Edition table

const DLS_Z0 = [100, 83.8, 49.5, 26.5, 12.4, 7.6];
const DLS_B = [0.0467, 0.05, 0.0718, 0.095, 0.1185, 0.1563];
// Max wickets index: 0..5 maps to 0,1,2,3,4,5 wickets fallen.
// For 6-9 fallen we extrapolate by shrinking Z0 linearly.

const dlsResource = (oversRemaining: number, wicketsFallen: number): number => {
  const wf = Math.min(wicketsFallen, 10);
  if (wf >= 10 || oversRemaining <= 0) return 0;
  // clip to table index
  const idx = Math.min(wf, DLS_Z0.length - 1);
  // For wickets beyond the table (6-9), scale Z0 down
  let z0 = DLS_Z0[idx];
  if (wf > idx) z0 = DLS_Z0[DLS_Z0.length - 1] * (1 - (wf - idx) * 0.15);
  const b = DLS_B[idx];
  return z0 * (1 - Math.exp(-b * oversRemaining));
};

const DLSModal: React.FC<{ visible: boolean; onClose: () => void }> = ({
  visible,
  onClose,
}) => {
  const { match } = useMatch();
  const { C } = useTheme();

  const [totalBatsmen, setTotalBatsmen] = useState("");
  const [oversLostStr, setOversLostStr] = useState("");
  const [dlsResult, setDlsResult] = useState<{
    r1: number;
    r2: number;
    revisedTarget: number;
    parScore: number;
    runsToWin: number;
    runsAhead: number;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) {
      setTotalBatsmen("");
      setOversLostStr("");
      setDlsResult(null);
      setError("");
    }
  }, [visible]);

  if (!match?.firstInnings || !match.secondInnings) return null;

  const firstScore = match.firstInnings.totalRuns;
  const totalOvers = match.settings.totalOvers;
  const inn2 = match.secondInnings;
  const oversPlayedStr = `${inn2.overs}.${inn2.balls}`;
  const oversPlayed = inn2.overs + inn2.balls / 6;
  const wicketsDown = inn2.wickets;
  const currentRuns = inn2.totalRuns;

  const handleCalculate = () => {
    setError("");
    setDlsResult(null);

    const tb = parseInt(totalBatsmen, 10);
    const ol = parseFloat(oversLostStr);

    if (isNaN(tb) || tb < 1 || tb > 11) {
      setError("Please enter a valid number of batsmen (1–11).");
      return;
    }
    if (isNaN(ol) || ol < 0) {
      setError("Please enter a valid number of overs lost (≥ 0).");
      return;
    }

    // Total wickets = batsmen - 1 (need 2 to bat, so N batsmen = N-1 wickets)
    const totalWickets = tb - 1;

    // Team 1 resources: started with all overs, no wickets lost
    const r1 = dlsResource(totalOvers, 0);

    // Team 2 resources: reduced overs available
    const oversAvailableT2 = totalOvers - ol;
    if (oversAvailableT2 <= 0) {
      setError("Overs lost cannot be greater than or equal to total overs.");
      return;
    }
    const r2Full = dlsResource(oversAvailableT2, 0);

    // Resources already used by Team 2 up to point of interruption:
    // Resources at start of interruption = dlsResource(remaining at interruption, wickets at interruption)
    // Remaining at interruption = totalOvers_T2 - oversPlayed
    const remainingAtInterruption = oversAvailableT2 - oversPlayed;
    if (remainingAtInterruption < 0) {
      setError("Overs played already exceed available overs. Check inputs.");
      return;
    }
    // Resources still available to Team 2 now:
    const r2Remaining = dlsResource(
      Math.max(remainingAtInterruption - ol, 0),
      wicketsDown,
    );
    // But wait – for a mid-innings interruption, resources used so far:
    //   R2 = r2Full - resourcesLostInInterruption
    //   resourcesLost = dlsResource(remainingAtInterruption, wicketsDown) - r2Remaining_after
    //   Since we handle "overs lost" as complete overs removed, r2 = r2Full - lost
    const resourcesAtInterruption = dlsResource(
      remainingAtInterruption,
      wicketsDown,
    );
    const resourcesAfterInterruption = dlsResource(
      Math.max(remainingAtInterruption - ol, 0),
      wicketsDown,
    );
    const resourcesLost = resourcesAtInterruption - resourcesAfterInterruption;
    const r2 = r2Full - resourcesLost;

    // G50: average score for the batting team's capacity (use 245 default)
    const G50 = 245;
    let parScoreRaw: number;
    if (r2 <= r1) {
      parScoreRaw = firstScore * (r2 / r1);
    } else {
      parScoreRaw = firstScore + (G50 * (r2 - r1)) / 100;
    }

    const revisedTarget = Math.ceil(parScoreRaw) + 1;
    const parScore = Math.ceil(parScoreRaw);
    const runsToWin = revisedTarget - currentRuns;
    const runsAhead = currentRuns - parScore;

    setDlsResult({
      r1: parseFloat(r1.toFixed(1)),
      r2: parseFloat(r2.toFixed(1)),
      revisedTarget,
      parScore,
      runsToWin,
      runsAhead,
    });
  };

  const battingTeam =
    inn2.battingTeamId === match.teamA.id ? match.teamA : match.teamB;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <ScrollView
          contentContainerStyle={[
            styles.modalBox,
            { backgroundColor: C.surfaceElevated },
          ]}
        >
          <View style={[shared.between, { marginBottom: Space.md }]}>
            <View>
              <Text style={[shared.textH3, { color: C.textPrimary }]}>
                🌧 DLS Calculator
              </Text>
              <Text style={[shared.textMuted, { color: C.textMuted }]}>
                Standard Edition
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: C.textMuted, fontSize: 22 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Match context */}
          <View
            style={[
              styles.dlsInfoBox,
              { backgroundColor: C.surface, borderColor: C.border },
            ]}
          >
            <View style={[shared.between]}>
              <Text
                style={[
                  styles.modalLabel,
                  { color: C.textMuted, marginTop: 0 },
                ]}
              >
                TEAM 1 SCORE
              </Text>
              <Text
                style={[
                  styles.modalLabel,
                  { color: C.textMuted, marginTop: 0 },
                ]}
              >
                OVERS (TOTAL)
              </Text>
            </View>
            <View style={shared.between}>
              <Text style={[shared.textH2, { color: C.primary }]}>
                {firstScore}
              </Text>
              <Text style={[shared.textH2, { color: C.textSecondary }]}>
                {totalOvers}
              </Text>
            </View>
            <View
              style={[
                {
                  height: 1,
                  backgroundColor: C.border,
                  marginVertical: Space.sm,
                },
              ]}
            />
            <View style={[shared.between]}>
              <Text
                style={[
                  styles.modalLabel,
                  { color: C.textMuted, marginTop: 0 },
                ]}
              >
                TEAM 2 ({battingTeam.name})
              </Text>
              <Text
                style={[
                  styles.modalLabel,
                  { color: C.textMuted, marginTop: 0 },
                ]}
              >
                WICKETS DOWN
              </Text>
            </View>
            <View style={shared.between}>
              <Text style={{ color: C.textPrimary, fontWeight: "700" }}>
                {currentRuns} runs · {oversPlayedStr} ov
              </Text>
              <Text style={{ color: C.scoreWicket, fontWeight: "700" }}>
                {wicketsDown}
              </Text>
            </View>
          </View>

          {/* Inputs */}
          <Text
            style={[
              styles.modalLabel,
              { color: C.textMuted, marginTop: Space.lg },
            ]}
          >
            TOTAL BATSMEN IN TEAM 2
          </Text>
          <TextInput
            style={[
              styles.mInput,
              {
                backgroundColor: C.surface,
                borderColor: C.border,
                color: C.textPrimary,
              },
            ]}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="e.g. 8 (means 7 wickets max)"
            placeholderTextColor={C.textMuted}
            value={totalBatsmen}
            onChangeText={setTotalBatsmen}
          />
          <Text style={[styles.dlsHint, { color: C.textMuted }]}>
            Team with N batsmen can lose N−1 wickets.
          </Text>

          <Text
            style={[
              styles.modalLabel,
              { color: C.textMuted, marginTop: Space.md },
            ]}
          >
            OVERS LOST DUE TO INTERRUPTION
          </Text>
          <TextInput
            style={[
              styles.mInput,
              {
                backgroundColor: C.surface,
                borderColor: C.border,
                color: C.textPrimary,
              },
            ]}
            keyboardType="decimal-pad"
            maxLength={4}
            placeholder="e.g. 5 or 2.3"
            placeholderTextColor={C.textMuted}
            value={oversLostStr}
            onChangeText={setOversLostStr}
          />
          <Text style={[styles.dlsHint, { color: C.textMuted }]}>
            Overs removed from Team 2&apos;s innings.
          </Text>

          {error ? (
            <Text
              style={{
                color: C.scoreWicket,
                fontSize: 13,
                marginTop: Space.sm,
              }}
            >
              {error}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[
              styles.mBtn,
              { backgroundColor: C.primary, marginTop: Space.md },
            ]}
            onPress={handleCalculate}
          >
            <Text style={{ color: C.bg, fontWeight: "800", fontSize: 15 }}>
              CALCULATE DLS TARGET
            </Text>
          </TouchableOpacity>

          {/* Results */}
          {dlsResult && (
            <View
              style={[
                styles.dlsResultBox,
                { backgroundColor: C.primaryMuted, borderColor: C.primary },
              ]}
            >
              <View style={[shared.between, { marginBottom: Space.sm }]}>
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={[
                      styles.modalLabel,
                      { color: C.textMuted, marginTop: 0 },
                    ]}
                  >
                    TEAM 1 RESOURCES
                  </Text>
                  <Text
                    style={{
                      color: C.textPrimary,
                      fontWeight: "700",
                      fontSize: 18,
                    }}
                  >
                    {dlsResult.r1}%
                  </Text>
                </View>
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={[
                      styles.modalLabel,
                      { color: C.textMuted, marginTop: 0 },
                    ]}
                  >
                    TEAM 2 RESOURCES
                  </Text>
                  <Text
                    style={{
                      color: C.textPrimary,
                      fontWeight: "700",
                      fontSize: 18,
                    }}
                  >
                    {dlsResult.r2}%
                  </Text>
                </View>
              </View>

              <View
                style={[
                  {
                    height: 1,
                    backgroundColor: C.primary + "40",
                    marginBottom: Space.md,
                  },
                ]}
              />

              <Text
                style={{
                  color: C.primary,
                  fontWeight: "900",
                  fontSize: 32,
                  textAlign: "center",
                }}
              >
                Target: {dlsResult.revisedTarget}
              </Text>
              <Text
                style={{
                  color: C.textSecondary,
                  fontSize: 14,
                  textAlign: "center",
                  marginBottom: Space.md,
                }}
              >
                Par score to draw: {dlsResult.parScore}
              </Text>

              <View
                style={[
                  {
                    height: 1,
                    backgroundColor: C.primary + "40",
                    marginBottom: Space.md,
                  },
                ]}
              />

              {dlsResult.runsAhead >= 0 ? (
                <Text
                  style={{
                    color: C.primary,
                    fontWeight: "700",
                    fontSize: 16,
                    textAlign: "center",
                  }}
                >
                  ✅ {battingTeam.name} AHEAD by {dlsResult.runsAhead} run
                  {dlsResult.runsAhead !== 1 ? "s" : ""}
                </Text>
              ) : (
                <Text
                  style={{
                    color: C.scoreWicket,
                    fontWeight: "700",
                    fontSize: 16,
                    textAlign: "center",
                  }}
                >
                  ⬇ Need {dlsResult.runsToWin} more run
                  {dlsResult.runsToWin !== 1 ? "s" : ""} to win
                </Text>
              )}
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: 11,
                  textAlign: "center",
                  marginTop: Space.sm,
                }}
              >
                DLS Standard Edition · For reference only
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

// ─── SuperOverModal ───────────────────────────────────────────────────────────

const SuperOverModal: React.FC<{
  visible: boolean;
  battingRoster?: string[];
  bowlingRoster?: string[];
  onStart: (
    striker: BatsmanStats,
    nonStriker: BatsmanStats,
    bowler: BowlerStats,
  ) => void;
  onDecline: () => void;
}> = ({
  visible,
  battingRoster = [],
  bowlingRoster = [],
  onStart,
  onDecline,
}) => {
  const { C } = useTheme();
  const [striker, setStriker] = useState("");
  const [nonStriker, setNonStriker] = useState("");
  const [bowler, setBowler] = useState("");
  const [step, setStep] = useState<"ask" | "players">("ask");

  const handleStart = () => {
    if (!striker.trim() || !nonStriker.trim() || !bowler.trim()) {
      Alert.alert("Fill all names");
      return;
    }
    onStart(
      createBatsmanStats(titleCase(striker.trim())),
      createBatsmanStats(titleCase(nonStriker.trim())),
      createBowlerStats(titleCase(bowler.trim())),
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={[styles.modalBox, { backgroundColor: C.surfaceElevated }]}>
          {step === "ask" ? (
            <>
              <Text
                style={{
                  fontSize: 48,
                  textAlign: "center",
                  marginBottom: Space.md,
                }}
              >
                🏏
              </Text>
              <Text
                style={[
                  shared.textH2,
                  {
                    color: C.textPrimary,
                    textAlign: "center",
                    marginBottom: Space.sm,
                  },
                ]}
              >
                Match Tied!
              </Text>
              <Text
                style={[
                  shared.textBody,
                  {
                    color: C.textSecondary,
                    textAlign: "center",
                    marginBottom: Space.xl,
                  },
                ]}
              >
                Would you like to play a Super Over to decide the winner?
              </Text>
              <View style={[shared.row, { gap: Space.sm }]}>
                <TouchableOpacity
                  style={[
                    styles.mBtn,
                    {
                      backgroundColor: C.surfaceElevated,
                      borderWidth: 1,
                      borderColor: C.border,
                    },
                  ]}
                  onPress={onDecline}
                >
                  <Text style={{ color: C.textSecondary }}>No, it&apos;s a Tie</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.mBtn, { backgroundColor: C.primary }]}
                  onPress={() => setStep("players")}
                >
                  <Text style={{ color: C.bg, fontWeight: "700" }}>
                    ⚡ Super Over!
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <Text
                style={[
                  shared.textH3,
                  { color: C.textPrimary, marginBottom: Space.md },
                ]}
              >
                Super Over — Select Players
              </Text>
              {[
                { label: "STRIKER", value: striker, set: setStriker },
                { label: "NON-STRIKER", value: nonStriker, set: setNonStriker },
                { label: "BOWLER", value: bowler, set: setBowler },
              ].map(({ label, value, set }) => (
                <View key={label} style={{ marginBottom: Space.sm }}>
                  <Text style={[styles.modalLabel, { color: C.textMuted }]}>
                    {label}
                  </Text>
                  <RosterSuggestInput
                    C={C}
                    value={value}
                    onChange={set}
                    placeholder={`Name of ${label.toLowerCase()}`}
                    roster={label === "BOWLER" ? bowlingRoster : battingRoster}
                    exclude={
                      label === "NON-STRIKER"
                        ? [striker.trim()].filter(Boolean)
                        : label === "STRIKER"
                          ? [nonStriker.trim()].filter(Boolean)
                          : []
                    }
                  />
                </View>
              ))}
              <TouchableOpacity
                style={[
                  styles.mBtn,
                  { backgroundColor: C.primary, marginTop: Space.md },
                ]}
                onPress={handleStart}
              >
                <Text style={{ color: C.bg, fontWeight: "700" }}>
                  Start Super Over →
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

// ─── Main ScoringScreen ───────────────────────────────────────────────────────

const ScoringScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const {
    match,
    dispatch,
    canUndo,
    checkInningsComplete,
    checkMatchComplete,
    saveCurrentMatchToHistory,
  } = useMatch();
  const { C, hapticsEnabled } = useTheme();

  const [extrasType, setExtrasType] = useState<BallType>("wide");
  const [showExtras, setShowExtras] = useState(false);
  const [showWicket, setShowWicket] = useState(false);
  const [showBowler, setShowBowler] = useState(false);
  const [showScorecard, setShowScorecard] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showSuperOver, setShowSuperOver] = useState(false);
  const [showDLS, setShowDLS] = useState(false);

  // "Wait to save" — when innings/match ends, show a save confirmation overlay
  const [pendingResult, setPendingResult] = useState<{
    type: "innings" | "match";
  } | null>(null);

  const [bowlerMandatory, setBowlerMandatory] = useState(false);
  const [awaitingBowler, setAwaitingBowler] = useState(false);
  const processingRef = useRef(false);
  const handledPhaseRef = useRef<string | null>(null);

  // ── Redirect away if match is already completed or in break ──
  useFocusEffect(
    useCallback(() => {
      if (!match) return;
      if (match.phase === "completed") {
        navigation.reset({ index: 0, routes: [{ name: "MatchSummary" }] });
        return;
      }
      if (match.phase === "innings-break") {
        navigation.reset({ index: 0, routes: [{ name: "InningsBreak" }] });
        return;
      }
    }, [match?.phase, navigation]),
  );

  // ── Intercept Android back button when match is in progress ──
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (!match) return false;
        if (match.phase === "completed") return true;
        Alert.alert(
          "Leave Match?",
          "The match is in progress. Your score is auto-saved. You can resume from History.",
          [
            { text: "Stay", style: "cancel" },
            { text: "Leave", onPress: () => navigation.navigate("Tabs") },
          ],
        );
        return true;
      };
      const sub = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress,
      );
      return () => sub.remove();
    }, [match, navigation]),
  );

  // check completion after every state update
  useEffect(() => {
    if (!match) return;
    if (handledPhaseRef.current === match.phase) return;

    const check = checkInningsComplete();
    if (!check.isComplete) return;

    if (match.currentInnings === 1) {
      handledPhaseRef.current = match.phase;
      dispatch({ type: "END_INNINGS" });
      // Wait-to-save: show save button instead of immediately navigating
      setPendingResult({ type: "innings" });
    } else {
      const result = checkMatchComplete();
      if (result) {
        handledPhaseRef.current = match.phase;
        if (result.type === "tie") {
          // For ties, show super over modal first
          setShowSuperOver(true);
        } else {
          dispatch({ type: "END_MATCH", payload: result });
          // Wait-to-save: show save button overlay
          setPendingResult({ type: "match" });
        }
      }
    }
  }, [match]);

  useEffect(() => {
    if (match && match.phase !== handledPhaseRef.current) {
      if (match.phase === "innings1" || match.phase === "innings2") {
        handledPhaseRef.current = null;
      }
    }
  }, [match?.phase]);

  const inn = match
    ? match.currentInnings === 1
      ? match.firstInnings
      : match.secondInnings
    : null;
  const striker = inn?.currentBatsmen.striker;
  const nonStriker = inn?.currentBatsmen.nonStriker;

  // Derive rosters for the currently batting/bowling teams
  const battingRoster =
    (match && inn
      ? inn.battingTeamId === match.teamA.id
        ? match.teamARoster
        : match.teamBRoster
      : []) ?? [];
  const bowlingRoster =
    (match && inn
      ? inn.bowlingTeamId === match.teamA.id
        ? match.teamARoster
        : match.teamBRoster
      : []) ?? [];

  const willCompleteOver = (isLegal: boolean) => isLegal && inn?.balls === 5;

  const willInningsEnd = (
    runsAdded: number,
    isWicket: boolean,
    isLegal: boolean,
  ) => {
    if (!match || !inn) return false;
    if (isWicket && inn.wickets >= 9) return true;
    const futureBalls = inn.overs * 6 + inn.balls + (isLegal ? 1 : 0);
    if (futureBalls >= match.settings.totalOvers * 6) return true;
    if (
      match.currentInnings === 2 &&
      match.firstInnings &&
      inn.totalRuns + runsAdded > match.firstInnings.totalRuns
    )
      return true;
    return false;
  };

  const requestBowlerChange = (mandatory: boolean) => {
    setBowlerMandatory(mandatory);
    setAwaitingBowler(mandatory);
    setShowBowler(true);
  };

  const recordBall = useCallback(
    (runs: number, type: BallType = "normal", extraRuns = 0) => {
      if (processingRef.current || awaitingBowler || !inn) return;
      processingRef.current = true;
      const isLegal = type === "normal" || type === "bye" || type === "leg-bye";
      const overEnding = willCompleteOver(isLegal);
      const finishes = willInningsEnd(runs + extraRuns, false, isLegal);

      // Haptics
      if (runs === 4 || runs === 6) triggerHaptic("heavy", hapticsEnabled);
      else if (type !== "normal") triggerHaptic("medium", hapticsEnabled);
      else triggerHaptic("light", hapticsEnabled);

      const event: BallEvent = {
        id: generateId(),
        ballNumber: inn.balls + 1,
        overNumber: inn.overs,
        runs,
        ballType: type,
        isWicket: false,
        batsmanId: striker?.id || "",
        bowlerId: inn.currentBowler?.id || "",
        isLegal,
        extraRuns,
        timestamp: Date.now(),
      };
      dispatch({ type: "RECORD_BALL", payload: event });
      if (overEnding && !finishes) {
        setTimeout(() => {
          requestBowlerChange(true);
          processingRef.current = false;
        }, 250);
      } else {
        setTimeout(() => {
          processingRef.current = false;
        }, 150);
      }
    },
    [inn, match, striker, awaitingBowler, dispatch, hapticsEnabled],
  );

  if (!match || !inn) return null;

  const handleExtrasOpen = (type: BallType) => {
    if (awaitingBowler) return;
    setExtrasType(type);
    setShowExtras(true);
  };

  const handleExtrasSubmit = (battingRuns: number, extraRuns: number) => {
    const isLegal = extrasType === "bye" || extrasType === "leg-bye";
    const overEnding = willCompleteOver(isLegal);
    const finishes = willInningsEnd(battingRuns + extraRuns, false, isLegal);
    const event: BallEvent = {
      id: generateId(),
      ballNumber: inn.balls + 1,
      overNumber: inn.overs,
      runs: battingRuns,
      ballType: extrasType,
      isWicket: false,
      batsmanId: striker?.id || "",
      bowlerId: inn.currentBowler?.id || "",
      isLegal,
      extraRuns,
      timestamp: Date.now(),
    };
    dispatch({ type: "RECORD_BALL", payload: event });
    setShowExtras(false);
    if (overEnding && !finishes)
      setTimeout(() => requestBowlerChange(true), 250);
  };

  const handleWicket = (
    type: DismissalType,
    outId: string,
    newName: string,
    runsCompleted: number,
    fielderName?: string,
  ) => {
    if (awaitingBowler) return;
    triggerHaptic("heavy", hapticsEnabled);
    const overEnding = willCompleteOver(true);
    const finishes = willInningsEnd(
      type === "run-out" ? runsCompleted : 0,
      true,
      true,
    );
    const newBatsman = createBatsmanStats(newName);
    const event: BallEvent = {
      id: generateId(),
      ballNumber: inn.balls + 1,
      overNumber: inn.overs,
      runs: type === "run-out" ? runsCompleted : 0,
      ballType: "normal",
      isWicket: true,
      dismissalType: type,
      fielderName,
      batsmanId: striker?.id || "", // person facing the ball
      outBatsmanId: outId, // person who actually got out
      newBatsman,
      bowlerId: inn.currentBowler?.id || "",
      isLegal: true,
      extraRuns: 0,
      timestamp: Date.now(),
    };
    dispatch({ type: "RECORD_BALL", payload: event });
    setShowWicket(false);
    if (overEnding && !finishes)
      setTimeout(() => requestBowlerChange(true), 250);
  };

  const handleBowlerConfirm = (b: BowlerStats) => {
    dispatch({ type: "CHANGE_BOWLER", payload: b });
    setShowBowler(false);
    setBowlerMandatory(false);
    setAwaitingBowler(false);
  };

  const handleBowlerCancel = () => {
    setShowBowler(false);
    setBowlerMandatory(false);
    setAwaitingBowler(false);
  };

  const handleSuperOver = (
    striker: BatsmanStats,
    nonStriker: BatsmanStats,
    bowler: BowlerStats,
  ) => {
    dispatch({
      type: "START_SUPER_OVER",
      payload: { striker, nonStriker, bowler },
    });
    setShowSuperOver(false);
    handledPhaseRef.current = null;
    navigation.navigate("PlayerSelection");
  };

  const handleSuperOverDecline = () => {
    const result = checkMatchComplete();
    if (result) {
      dispatch({ type: "END_MATCH", payload: result });
      setPendingResult({ type: "match" });
    }
    setShowSuperOver(false);
  };

  const handlePendingContinue = async () => {
    if (pendingResult?.type === "innings") {
      setPendingResult(null);
      navigation.navigate("InningsBreak");
    } else {
      await saveCurrentMatchToHistory();
      setPendingResult(null);
      navigation.navigate("MatchSummary");
    }
  };

  const scoringDisabled = awaitingBowler || !!pendingResult;

  return (
    <View style={[shared.screen, { backgroundColor: C.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScoreHeader />

        {/* top action bar */}
        <View
          style={[
            shared.row,
            { justifyContent: "flex-end", marginTop: Space.xs, gap: Space.sm },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: C.scoreWicket, borderColor: C.scoreWicket },
            ]}
            onPress={() =>
              Alert.alert("All Out", "End this innings early?", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Yes, All Out",
                  onPress: () => dispatch({ type: "DECLARE_ALL_OUT" }),
                },
              ])
            }
          >
            <Text
              style={[styles.iconBtnText, { color: "#fff", fontWeight: "700" }]}
            >
              ALL OUT
            </Text>
          </TouchableOpacity>
          {match.currentInnings === 2 && match.firstInnings && (
            <TouchableOpacity
              style={[
                styles.iconBtn,
                { backgroundColor: "#0369a1", borderColor: "#0284c7" },
              ]}
              onPress={() => setShowDLS(true)}
            >
              <Text
                style={[
                  styles.iconBtnText,
                  { color: "#fff", fontWeight: "700" },
                ]}
              >
                🌧 DLS
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: C.surface, borderColor: C.border },
            ]}
            onPress={() => setShowEdit(true)}
          >
            <Text style={[styles.iconBtnText, { color: C.textSecondary }]}>
              👥 Team
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              { backgroundColor: C.surface, borderColor: C.border },
            ]}
            onPress={() => setShowScorecard(true)}
          >
            <Text style={[styles.iconBtnText, { color: C.textSecondary }]}>
              Scorecard
            </Text>
          </TouchableOpacity>
        </View>

        {/* Batsmen */}
        <View
          style={[
            shared.card,
            {
              marginTop: Space.sm,
              backgroundColor: C.surface,
              borderColor: C.border,
            },
          ]}
        >
          <Text style={[styles.sectionLabel, { color: C.textMuted }]}>
            BATSMEN
          </Text>
          {[
            { b: striker, isStriker: true },
            { b: nonStriker, isStriker: false },
          ].map(({ b, isStriker }) => {
            if (!b) return null;
            const sr = calculateStrikeRate(b.runs, b.balls);
            return (
              <View
                key={b.id}
                style={[
                  styles.playerRow,
                  isStriker && { backgroundColor: C.primaryMuted },
                ]}
              >
                <View style={shared.row}>
                  {isStriker && (
                    <View
                      style={[
                        styles.strikerDot,
                        { backgroundColor: C.primary },
                      ]}
                    />
                  )}
                  <Text
                    style={[
                      styles.playerName,
                      { color: isStriker ? C.textPrimary : C.textMuted },
                    ]}
                  >
                    {b.name}
                  </Text>
                </View>
                <View style={shared.row}>
                  <Text style={[styles.bigNum, { color: C.textPrimary }]}>
                    {b.runs}
                  </Text>
                  <Text style={[styles.dimNum, { color: C.textMuted }]}>
                    {" "}
                    ({b.balls})
                  </Text>
                  <Text
                    style={[
                      styles.statNum,
                      { color: C.scoreFour, marginLeft: Space.sm },
                    ]}
                  >
                    {b.fours}×4
                  </Text>
                  <Text style={[styles.statNum, { color: C.scoreSix }]}>
                    {" "}
                    {b.sixes}×6
                  </Text>
                  <Text
                    style={[
                      styles.dimNum,
                      { color: C.textMuted, marginLeft: Space.xs },
                    ]}
                  >
                    {" "}
                    {sr.toFixed(0)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Bowler */}
        {inn.currentBowler && (
          <View
            style={[
              shared.card,
              {
                marginTop: Space.sm,
                backgroundColor: C.surface,
                borderColor: C.border,
              },
            ]}
          >
            <Text style={[styles.sectionLabel, { color: C.textMuted }]}>
              BOWLER
            </Text>
            <View style={[shared.between, { paddingVertical: Space.sm }]}>
              <Text style={[styles.playerName, { color: C.textPrimary }]}>
                {inn.currentBowler.name}
              </Text>
              <Text style={[styles.statNum, { color: C.textSecondary }]}>
                {formatOvers(inn.currentBowler.overs, inn.currentBowler.balls)}·
                {inn.currentBowler.maidens}M·{inn.currentBowler.runs}R·
                <Text style={{ color: C.scoreWicket }}>
                  {inn.currentBowler.wickets}W
                </Text>
              </Text>
            </View>
          </View>
        )}

        {/* This Over */}
        <View
          style={[
            shared.card,
            {
              marginTop: Space.sm,
              backgroundColor: C.surface,
              borderColor: C.border,
            },
          ]}
        >
          <View style={shared.between}>
            <Text style={[styles.sectionLabel, { color: C.textMuted }]}>
              THIS OVER
            </Text>
            <Text style={[shared.textMuted, { color: C.textMuted }]}>
              {inn.currentOverEvents.length}/6
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: Space.sm }}
          >
            <View style={shared.row}>
              {inn.currentOverEvents.length === 0 ? (
                <Text style={[shared.textMuted, { color: C.textMuted }]}>
                  No balls yet
                </Text>
              ) : (
                inn.currentOverEvents.map((e, idx) => (
                  <BallBadge key={e.id} event={e} isNew={idx === inn.currentOverEvents.length - 1} />
                ))
              )}
            </View>
          </ScrollView>
        </View>

        {/* Awaiting bowler banner */}
        {awaitingBowler && (
          <View
            style={[
              styles.awaitingBanner,
              { backgroundColor: C.primaryMuted, borderColor: C.primary },
            ]}
          >
            <Text style={[styles.awaitingText, { color: C.primary }]}>
              ⏳ Select bowler for the new over
            </Text>
            <TouchableOpacity
              style={[styles.awaitingBtn, { backgroundColor: C.primary }]}
              onPress={() => requestBowlerChange(true)}
            >
              <Text style={[styles.awaitingBtnText, { color: C.bg }]}>
                Select Bowler
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Wait-to-save overlay */}
        {pendingResult && (
          <View
            style={[
              styles.awaitingBanner,
              { backgroundColor: C.primaryMuted, borderColor: C.primary },
            ]}
          >
            <Text
              style={[styles.awaitingText, { color: C.primary, fontSize: 16 }]}
            >
              {pendingResult.type === "innings"
                ? "⏸ Innings Complete!"
                : "🏆 Match Complete!"}
            </Text>
            <Text
              style={[
                shared.textMuted,
                {
                  color: C.textSecondary,
                  textAlign: "center",
                  marginBottom: Space.sm,
                },
              ]}
            >
              {pendingResult.type === "innings"
                ? "Use UNDO if needed, then proceed to innings break."
                : "Use UNDO if needed, then save the result."}
            </Text>
            <View style={[shared.row, { gap: Space.sm }]}>
              {canUndo && (
                <TouchableOpacity
                  style={[
                    styles.awaitingBtn,
                    { backgroundColor: C.scoreWicket, flex: 1 },
                  ]}
                  onPress={() => {
                    dispatch({ type: "UNDO_BALL" });
                    setPendingResult(null);
                    handledPhaseRef.current = null;
                  }}
                >
                  <Text style={[styles.awaitingBtnText, { color: "#fff" }]}>
                    ↩ Undo Last
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.awaitingBtn,
                  { backgroundColor: C.primary, flex: 1 },
                ]}
                onPress={handlePendingContinue}
              >
                <Text style={[styles.awaitingBtnText, { color: C.bg }]}>
                  {pendingResult.type === "innings"
                    ? "Innings Break →"
                    : "💾 Save & View Result"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── KEYPAD ── */}
        <View
          style={[
            shared.card,
            {
              marginTop: Space.md,
              backgroundColor: C.surface,
              borderColor: C.border,
            },
            scoringDisabled && styles.disabledKeypad,
          ]}
        >
          {/* runs 0-3 */}
          <View style={styles.row4}>
            {[0, 1, 2, 3].map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.runBtn,
                  { backgroundColor: C.surfaceElevated, borderColor: C.border },
                ]}
                onPress={() => recordBall(r)}
                activeOpacity={0.7}
                disabled={scoringDisabled}
              >
                <Text style={[styles.runBtnTxt, { color: C.textPrimary }]}>
                  {r === 0 ? "·" : r}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {/* boundaries + 5 */}
          <View style={[styles.row3, { marginTop: Space.sm }]}>
            <TouchableOpacity
              style={[styles.bndBtn, { backgroundColor: C.scoreFour }]}
              onPress={() => recordBall(4)}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={styles.bndTxt}>FOUR</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.runBtn,
                { backgroundColor: C.surfaceElevated, borderColor: C.border },
              ]}
              onPress={() => recordBall(5)}
              activeOpacity={0.7}
              disabled={scoringDisabled}
            >
              <Text style={[styles.runBtnTxt, { color: C.textPrimary }]}>
                5
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.bndBtn, { backgroundColor: C.scoreSix }]}
              onPress={() => recordBall(6)}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={styles.bndTxt}>SIX</Text>
            </TouchableOpacity>
          </View>
          {/* WICKET / WIDE / NO BALL */}
          <View style={[styles.row3, { marginTop: Space.sm }]}>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: C.scoreWicket }]}
              onPress={() => !scoringDisabled && setShowWicket(true)}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.actTxt, { color: "#fff" }]}>WICKET</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actBtn,
                {
                  backgroundColor: C.surface,
                  borderWidth: 1,
                  borderColor: C.scoreExtra,
                },
              ]}
              onPress={() => handleExtrasOpen("wide")}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.actTxt, { color: C.scoreExtra }]}>WIDE</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actBtn,
                {
                  backgroundColor: C.surface,
                  borderWidth: 1,
                  borderColor: C.scoreExtra,
                },
              ]}
              onPress={() => handleExtrasOpen("no-ball")}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.actTxt, { color: C.scoreExtra }]}>
                NO BALL
              </Text>
            </TouchableOpacity>
          </View>
          {/* BYES / LEG BYE / SWAP / UNDO */}
          <View style={[styles.row4, { marginTop: Space.sm }]}>
            <TouchableOpacity
              style={[
                styles.smBtn,
                { backgroundColor: C.surfaceElevated, borderColor: C.border },
              ]}
              onPress={() => handleExtrasOpen("bye")}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.smTxt, { color: C.textSecondary }]}>
                BYES
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.smBtn,
                { backgroundColor: C.surfaceElevated, borderColor: C.border },
              ]}
              onPress={() => handleExtrasOpen("leg-bye")}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.smTxt, { color: C.textSecondary }]}>
                LEG B
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.smBtn,
                { backgroundColor: C.surfaceElevated, borderColor: C.border },
              ]}
              onPress={() => dispatch({ type: "SWAP_BATSMEN" })}
              activeOpacity={0.75}
              disabled={scoringDisabled}
            >
              <Text style={[styles.smTxt, { color: C.textSecondary }]}>
                ⇌ SWAP
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.smBtn,
                { backgroundColor: C.surfaceElevated, borderColor: C.border },
                !canUndo && { opacity: 0.35 },
              ]}
              onPress={() => canUndo && dispatch({ type: "UNDO_BALL" })}
              activeOpacity={0.75}
              disabled={!canUndo || scoringDisabled}
            >
              <Text
                style={[
                  styles.smTxt,
                  canUndo
                    ? { color: C.scoreWicket }
                    : { color: C.textSecondary },
                ]}
              >
                ↩ UNDO
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Modals */}
      <ExtrasModal
        visible={showExtras}
        type={extrasType}
        wideCountsAsRun={match.settings.wideCountsAsRun}
        noBallCountsAsRun={match.settings.noBallCountsAsRun}
        onSubmit={handleExtrasSubmit}
        onCancel={() => setShowExtras(false)}
      />
      <WicketModal
        visible={showWicket}
        striker={striker ?? null}
        nonStriker={nonStriker ?? null}
        currentBowler={inn.currentBowler}
        battingRoster={battingRoster}
        onConfirm={handleWicket}
        onCancel={() => setShowWicket(false)}
      />
      <BowlerSelectModal
        visible={showBowler}
        bowlers={inn.bowlers}
        currentId={inn.currentBowler?.id || ""}
        mandatory={bowlerMandatory}
        roster={bowlingRoster}
        onConfirm={handleBowlerConfirm}
        onCancel={handleBowlerCancel}
      />
      <ScorecardModal
        visible={showScorecard}
        onClose={() => setShowScorecard(false)}
      />
      <MatchEditModal visible={showEdit} onClose={() => setShowEdit(false)} />
      <SuperOverModal
        visible={showSuperOver}
        battingRoster={battingRoster}
        bowlingRoster={bowlingRoster}
        onStart={handleSuperOver}
        onDecline={handleSuperOverDecline}
      />
      <DLSModal visible={showDLS} onClose={() => setShowDLS(false)} />
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { padding: Space.md, paddingBottom: 60 },
  header: { borderRadius: Radius.xl, padding: Space.md },
  headerTeam: {
    fontSize: 13,
    color: "rgba(240,253,244,0.7)",
    fontWeight: "500",
  },
  headerScore: {
    fontSize: 54,
    fontWeight: "800",
    color: "#f0fdf4",
    letterSpacing: -1,
  },
  headerScoreDim: {
    fontSize: 32,
    fontWeight: "700",
    color: "rgba(240,253,244,0.5)",
    marginLeft: 2,
  },
  headerMuted: { fontSize: 11, color: "rgba(240,253,244,0.55)" },
  headerOvers: { fontSize: 26, fontWeight: "700", color: "#f0fdf4" },
  headerStat: { fontSize: 12, color: "rgba(240,253,244,0.65)" },
  headerStatVal: { fontWeight: "700", color: "#f0fdf4" },
  targetBar: {
    marginTop: Space.sm,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: Radius.md,
    paddingVertical: 8,
    alignItems: "center",
  },
  targetText: { fontSize: 13, color: "#f0fdf4" },
  iconBtn: {
    paddingHorizontal: Space.sm,
    paddingVertical: Space.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  iconBtnText: { fontSize: 12 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: Space.xs,
  },
  playerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: Space.sm,
    borderRadius: Radius.md,
    marginBottom: 2,
  },
  strikerDot: { width: 7, height: 7, borderRadius: 4, marginRight: Space.sm },
  playerName: { fontSize: 15, fontWeight: "600" },
  bigNum: { fontSize: 18, fontWeight: "700", fontFamily: "Courier New" },
  dimNum: { fontSize: 13, fontFamily: "Courier New" },
  statNum: { fontSize: 13, fontWeight: "600", fontFamily: "Courier New" },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 5,
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
  row4: { flexDirection: "row", gap: Space.sm },
  row3: { flexDirection: "row", gap: Space.sm },
  runBtn: {
    flex: 1,
    height: 56,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  runBtnTxt: { fontSize: 20, fontWeight: "700", fontFamily: "Courier New" },
  bndBtn: {
    flex: 1,
    height: 56,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  bndTxt: { fontSize: 15, fontWeight: "800", color: "#fff" },
  actBtn: {
    flex: 1,
    height: 56,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  actTxt: { fontSize: 12, fontWeight: "700" },
  smBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  smTxt: { fontSize: 11, fontWeight: "600" },
  disabledKeypad: { opacity: 0.45 },
  awaitingBanner: {
    marginTop: Space.md,
    borderRadius: Radius.lg,
    padding: Space.md,
    alignItems: "center",
    borderWidth: 1,
  },
  awaitingText: { fontSize: 14, fontWeight: "600", marginBottom: Space.sm },
  awaitingBtn: {
    borderRadius: Radius.md,
    paddingVertical: 10,
    paddingHorizontal: Space.lg,
  },
  awaitingBtnText: { fontSize: 14, fontWeight: "700" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalBox: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Space.lg,
    paddingBottom: Space.xxl,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  modalLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: Space.sm,
  },
  runChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: "center",
    borderWidth: 1,
  },
  runChipText: { fontSize: 16, fontWeight: "700" },
  totalBox: { marginTop: Space.md, padding: Space.md, borderRadius: Radius.md },
  mBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  mInput: {
    borderRadius: Radius.md,
    padding: Space.md,
    fontSize: 16,
    borderWidth: 1,
    marginBottom: Space.xs,
  },
  optBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Space.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Space.sm,
  },
  optText: { fontSize: 15, fontWeight: "600" },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: Space.sm },
  typeChip: {
    paddingHorizontal: Space.md,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  typeChipText: { fontSize: 13, fontWeight: "600" },
  scTeamLabel: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: Space.sm,
    marginTop: Space.sm,
  },
  scRow: { paddingVertical: 7, borderBottomWidth: 1 },
  scCell: { fontSize: 13 },
  scNum: { width: 36, textAlign: "center", fontFamily: "Courier New" },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: "center",
    borderWidth: 1,
  },
  tabText: { fontSize: 13, fontWeight: "600" },
  dlsInfoBox: { borderRadius: Radius.lg, padding: Space.md, borderWidth: 1 },
  dlsResultBox: {
    marginTop: Space.lg,
    borderRadius: Radius.lg,
    padding: Space.md,
    borderWidth: 1,
  },
  dlsHint: { fontSize: 11, marginTop: 2, marginBottom: Space.xs },
  rosterTeamHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: Radius.md,
    padding: Space.sm,
    marginBottom: Space.sm,
    borderWidth: 1,
  },
  rosterRow: { paddingVertical: 10, borderBottomWidth: 1 },
  rosterNumBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default ScoringScreen;
