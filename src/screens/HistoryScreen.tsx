import React, { useState, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, Alert, Animated } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Space, Radius, shared } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { Match, formatOvers } from '../types/match';
import { Ease } from '../utils/animations';

// ─── Animated card that fades + slides in when rendered ──────────────────────

const HistoryCard: React.FC<{
  item: Match;
  index: number;
  C: any;
  onResume: (m: Match) => void;
  onDelete: (id: string) => void;
}> = ({ item, index, C, onResume, onDelete }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        delay: index * 55,
        easing: Ease.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 350,
        delay: index * 55,
        easing: Ease.decelerate,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const isLive = item.status === 'LIVE';

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const getScoreDisplay = (m: Match): string => {
    const f = m.firstInnings; const s = m.secondInnings;
    if (!f) return 'Not started';
    let str = `${f.totalRuns}/${f.wickets} (${formatOvers(f.overs, f.balls)})`;
    if (s) str += `  vs  ${s.totalRuns}/${s.wickets} (${formatOvers(s.overs, s.balls)})`;
    return str;
  };

  return (
    <Animated.View
      style={[
        styles.card,
        { backgroundColor: C.surface, borderColor: C.border },
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <View style={[shared.between, { marginBottom: Space.xs }]}>
        <Text style={[shared.textH3, { flex: 1, marginRight: Space.sm, color: C.textPrimary }]} numberOfLines={1}>
          {item.teamA.name} vs {item.teamB.name}
        </Text>
        <View style={[styles.badge, { backgroundColor: isLive ? C.scoreWicket : C.primaryMuted }]}>
          <Text style={[styles.badgeText, { color: isLive ? '#fff' : C.primary }]}>{isLive ? 'LIVE' : 'DONE'}</Text>
        </View>
      </View>
      <Text style={[shared.textMuted, { color: C.textMuted, marginBottom: 2 }]}>{formatDate(item.createdAt)}</Text>
      <Text style={[shared.textBody, { color: C.textSecondary, marginBottom: Space.xs }]}>{getScoreDisplay(item)}</Text>
      {item.result && (
        <Text style={[shared.textBody, { color: C.primary, fontWeight: '600', marginBottom: Space.xs }]}>{item.result.description}</Text>
      )}
      <View style={[shared.row, { gap: Space.sm, marginTop: Space.sm }]}>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: C.primary, borderColor: C.primary }]} onPress={() => onResume(item)}>
          <Text style={[styles.actionBtnPrimary, { color: C.bg }]}>{isLive ? '▶ Resume' : '🏆 View'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: C.surfaceElevated, borderColor: C.border }]} onPress={() => onDelete(item.id)}>
          <Text style={[styles.actionBtnSecondary, { color: C.scoreWicket }]}>🗑 Delete</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

// ─── HistoryScreen ────────────────────────────────────────────────────────────

const HistoryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { getHistory, deleteFromHistory, dispatch } = useMatch();
  const { C } = useTheme();
  const [history, setHistory] = useState<Match[]>([]);

  // Header animation
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerSlide = useRef(new Animated.Value(-16)).current;

  useFocusEffect(useCallback(() => {
    setHistory(getHistory());
    // Re-run header animation each time screen is focused
    headerFade.setValue(0);
    headerSlide.setValue(-16);
    Animated.parallel([
      Animated.timing(headerFade, { toValue: 1, duration: 300, easing: Ease.decelerate, useNativeDriver: true }),
      Animated.timing(headerSlide, { toValue: 0, duration: 300, easing: Ease.decelerate, useNativeDriver: true }),
    ]).start();
  }, [getHistory]));

  const handleResume = (m: Match) => {
    dispatch({ type: 'RESUME_MATCH', payload: m });
    if (m.phase === 'completed') navigation.navigate('MatchSummary');
    else if (m.phase === 'innings-break') navigation.navigate('InningsBreak');
    else if (m.phase === 'player-selection') navigation.navigate('PlayerSelection');
    else navigation.navigate('Scoring');
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete match?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteFromHistory(id); setHistory(getHistory()); } },
    ]);
  };

  return (
    <View style={[shared.screen, { backgroundColor: C.bg }]}>
      <FlatList
        data={history}
        keyExtractor={(m) => m.id}
        renderItem={({ item, index }) => (
          <HistoryCard
            item={item}
            index={index}
            C={C}
            onResume={handleResume}
            onDelete={handleDelete}
          />
        )}
        contentContainerStyle={{ padding: Space.md, paddingBottom: 40 }}
        ListHeaderComponent={
          <Animated.View style={{ marginBottom: Space.md, opacity: headerFade, transform: [{ translateY: headerSlide }] }}>
            <Text style={[shared.textH2, { color: C.textPrimary }]}>Match History</Text>
            <Text style={[shared.textMuted, { color: C.textMuted }]}>{history.length} match{history.length !== 1 ? 'es' : ''}</Text>
          </Animated.View>
        }
        ListEmptyComponent={
          <View style={[shared.center, { paddingVertical: 60 }]}>
            <Text style={{ fontSize: 48, marginBottom: Space.md }}>🏏</Text>
            <Text style={[shared.textBody, { color: C.textSecondary }]}>No matches yet</Text>
            <Text style={[shared.textMuted, { color: C.textMuted }]}>Start a new match to see history here</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: Space.sm }} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 1, padding: Space.md },
  badge: { paddingHorizontal: Space.sm, paddingVertical: 3, borderRadius: Radius.full },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: Radius.md, alignItems: 'center', borderWidth: 1 },
  actionBtnPrimary: { fontSize: 13, fontWeight: '700' },
  actionBtnSecondary: { fontSize: 13, fontWeight: '600' },
});

export default HistoryScreen;