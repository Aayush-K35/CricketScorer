import React, { useRef, useEffect } from 'react';
import { View, Text, Switch, StyleSheet, ScrollView, TouchableOpacity, Alert, Animated } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { Space, Radius } from '../utils/theme';
import { Ease } from '../utils/animations';

const SettingsScreen: React.FC = () => {
  const { C, isDark, toggleDark, hapticsEnabled, toggleHaptics } = useTheme();
  const { dispatch } = useMatch();

  // Staggered entrance animations for each section card
  const anims = useRef(Array.from({ length: 5 }, () => ({
    fade: new Animated.Value(0),
    slide: new Animated.Value(20),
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

  const handleClearHistory = () => {
    Alert.alert(
      'Clear All History?',
      'This will permanently delete all saved matches.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear', style: 'destructive',
          onPress: async () => {
            const AsyncStorage = require('@react-native-async-storage/async-storage').default;
            await AsyncStorage.removeItem('@cricket_history');
            Alert.alert('Done', 'Match history cleared.');
          },
        },
      ]
    );
  };

  const Row = ({
    label, sublabel, children,
  }: {
    label: string; sublabel?: string; children: React.ReactNode;
  }) => (
    <View style={[styles.row, { borderBottomColor: C.border }]}>
      <View style={{ flex: 1, marginRight: Space.md }}>
        <Text style={[styles.rowLabel, { color: C.textPrimary }]}>{label}</Text>
        {sublabel && <Text style={[styles.rowSub, { color: C.textMuted }]}>{sublabel}</Text>}
      </View>
      {children}
    </View>
  );

  const SectionHeader = ({ title }: { title: string }) => (
    <Text style={[styles.sectionHeader, { color: C.primary }]}>{title.toUpperCase()}</Text>
  );

  return (
    <ScrollView style={[styles.screen, { backgroundColor: C.bg }]} contentContainerStyle={styles.container}>
      <Animated.Text style={[styles.pageTitle, { color: C.textPrimary }, a(0)]}>Settings</Animated.Text>

      {/* Appearance */}
      <Animated.View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }, a(1)]}>
        <SectionHeader title="Appearance" />
        <Row label="Dark Mode" sublabel="Switch between light and dark theme">
          <Switch
            value={isDark}
            onValueChange={toggleDark}
            trackColor={{ false: C.border, true: C.primary }}
            thumbColor={isDark ? '#fff' : '#f4f3f4'}
          />
        </Row>
      </Animated.View>

      {/* Feedback */}
      <Animated.View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border, marginTop: Space.md }, a(2)]}>
        <SectionHeader title="Feedback" />
        <Row label="Haptic Feedback" sublabel="Vibrate on boundaries, wickets, and over completion">
          <Switch
            value={hapticsEnabled}
            onValueChange={toggleHaptics}
            trackColor={{ false: C.border, true: C.primary }}
            thumbColor={hapticsEnabled ? '#fff' : '#f4f3f4'}
          />
        </Row>
      </Animated.View>

      {/* Data */}
      <Animated.View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border, marginTop: Space.md }, a(3)]}>
        <SectionHeader title="Data" />
        <TouchableOpacity
          style={[styles.dangerBtn, { borderColor: C.scoreWicket }]}
          onPress={handleClearHistory}
          activeOpacity={0.7}
        >
          <Text style={[styles.dangerBtnText, { color: C.scoreWicket }]}>🗑 Clear Match History</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* About */}
      <Animated.View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border, marginTop: Space.md }, a(4)]}>
        <SectionHeader title="About" />
        <View style={styles.aboutRow}>
          <Text style={[styles.rowLabel, { color: C.textPrimary }]}>CricketScorer</Text>
          <Text style={[styles.rowSub, { color: C.textMuted }]}>Version 1.0.0 · Built with Expo</Text>
          <Text style={[styles.rowSub, { color: C.textMuted, marginTop: 4 }]}>
            Fully offline · No ads · No cloud required
          </Text>
        </View>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { padding: Space.md, paddingBottom: 60 },
  pageTitle: { fontSize: 22, fontWeight: '700', marginBottom: Space.lg },
  card: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  sectionHeader: {
    fontSize: 10, fontWeight: '800', letterSpacing: 1.2,
    paddingHorizontal: Space.md, paddingTop: Space.md, paddingBottom: Space.sm,
  },
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Space.md, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 15, fontWeight: '500' },
  rowSub: { fontSize: 12, marginTop: 2 },
  dangerBtn: {
    margin: Space.md, paddingVertical: 12, borderRadius: Radius.md,
    borderWidth: 1, alignItems: 'center',
  },
  dangerBtnText: { fontSize: 14, fontWeight: '600' },
  aboutRow: { padding: Space.md },
});

export default SettingsScreen;