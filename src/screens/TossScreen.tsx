import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, Dimensions, PanResponder } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Space, Radius, shared } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';
import { useMatch } from '../context/MatchContext';
import { Ease as AnimEase } from '../utils/animations';

const { width } = Dimensions.get('window');

const CricketHeads = () => (
  <View style={StyleSheet.absoluteFill}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <MaterialCommunityIcons name="trophy" size={80} color="#92400e" />
    </View>
  </View>
);

const CricketTails = () => (
  <View style={StyleSheet.absoluteFill}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <MaterialCommunityIcons name="cricket" size={80} color="#92400e" />
    </View>
  </View>
);

const TossScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { match, dispatch } = useMatch();
  const { C } = useTheme();
  
  const [call, setCall] = useState<'Heads' | 'Tails' | null>(null);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [decision, setDecision] = useState<'bat' | 'bowl' | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);
  const [result, setResult] = useState<'Heads' | 'Tails' | null>(null);
  
  const [previewFace, setPreviewFace] = useState<'Heads' | 'Tails'>('Heads');

  // Core coin animation
  const spinValue = useRef(new Animated.Value(0)).current;
  const coinScale = useRef(new Animated.Value(1)).current;

  // Screen entrance
  const screenFade = useRef(new Animated.Value(0)).current;
  const screenSlide = useRef(new Animated.Value(24)).current;

  // Result reveal
  const resultFade = useRef(new Animated.Value(0)).current;
  const resultSlide = useRef(new Animated.Value(20)).current;
  const badgeScale = useRef(new Animated.Value(0)).current;

  // Winner / decision section
  const winnerFade = useRef(new Animated.Value(0)).current;
  const winnerSlide = useRef(new Animated.Value(16)).current;
  const decisionFade = useRef(new Animated.Value(0)).current;
  const decisionSlide = useRef(new Animated.Value(16)).current;

  // Choice buttons entrance
  const choiceFade = useRef(new Animated.Value(0)).current;
  const choiceSlide = useRef(new Animated.Value(12)).current;
  const flipBtnFade = useRef(new Animated.Value(0)).current;
  const flipBtnScale = useRef(new Animated.Value(0.9)).current;

  // Preview flip
  const previewFlipAnim = useRef(new Animated.Value(1)).current;

  const isFlippingRef = useRef(isFlipping);
  isFlippingRef.current = isFlipping;
  const resultRef = useRef(result);
  resultRef.current = result;

  // Screen entrance animation
  useEffect(() => {
    Animated.parallel([
      Animated.timing(screenFade, { toValue: 1, duration: 400, easing: AnimEase.decelerate, useNativeDriver: true }),
      Animated.timing(screenSlide, { toValue: 0, duration: 400, easing: AnimEase.decelerate, useNativeDriver: true }),
    ]).start(() => {
      // After screen fades in, animate choice buttons
      Animated.parallel([
        Animated.timing(choiceFade, { toValue: 1, duration: 320, easing: AnimEase.decelerate, useNativeDriver: true }),
        Animated.timing(choiceSlide, { toValue: 0, duration: 320, easing: AnimEase.decelerate, useNativeDriver: true }),
      ]).start();
    });
  }, []);

  // Show flip button after call is made
  useEffect(() => {
    if (call) {
      Animated.parallel([
        Animated.timing(flipBtnFade, { toValue: 1, duration: 260, easing: AnimEase.decelerate, useNativeDriver: true }),
        Animated.spring(flipBtnScale, { toValue: 1, friction: 7, tension: 180, useNativeDriver: true }),
      ]).start();
    } else {
      flipBtnFade.setValue(0);
      flipBtnScale.setValue(0.9);
    }
  }, [call]);

  // Show winner section after result lands
  useEffect(() => {
    if (result && !isFlipping) {
      // Badge pops in
      Animated.spring(badgeScale, { toValue: 1, friction: 5, tension: 200, useNativeDriver: true }).start();
      // Then result text slides up
      Animated.parallel([
        Animated.timing(resultFade, { toValue: 1, duration: 350, delay: 100, easing: AnimEase.decelerate, useNativeDriver: true }),
        Animated.timing(resultSlide, { toValue: 0, duration: 350, delay: 100, easing: AnimEase.decelerate, useNativeDriver: true }),
      ]).start(() => {
        // Then winner cards
        Animated.parallel([
          Animated.timing(winnerFade, { toValue: 1, duration: 320, easing: AnimEase.decelerate, useNativeDriver: true }),
          Animated.timing(winnerSlide, { toValue: 0, duration: 320, easing: AnimEase.decelerate, useNativeDriver: true }),
        ]).start();
      });
    }
  }, [result, isFlipping]);

  // Show decision section once winner is picked
  useEffect(() => {
    if (winnerId) {
      Animated.parallel([
        Animated.timing(decisionFade, { toValue: 1, duration: 280, easing: AnimEase.decelerate, useNativeDriver: true }),
        Animated.timing(decisionSlide, { toValue: 0, duration: 280, easing: AnimEase.decelerate, useNativeDriver: true }),
      ]).start();
    } else {
      decisionFade.setValue(0);
      decisionSlide.setValue(16);
    }
  }, [winnerId]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !isFlippingRef.current && !resultRef.current,
      onPanResponderRelease: () => {
        if (isFlippingRef.current || resultRef.current) return;
        Animated.timing(previewFlipAnim, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true
        }).start(() => {
          setPreviewFace(prev => prev === 'Heads' ? 'Tails' : 'Heads');
          Animated.timing(previewFlipAnim, {
            toValue: 1,
            duration: 120,
            useNativeDriver: true
          }).start();
        });
      },
    })
  ).current;

  if (!match) return null;

  const getTeamColor = (teamId: string) => teamId === match.teamA.id ? match.settings.teamAColor : match.settings.teamBColor;

  const handleFlip = () => {
    if (!call) return;
    setIsFlipping(true);
    setResult(null);
    setWinnerId(null);
    setDecision(null);

    // Reset result animations for re-flip
    resultFade.setValue(0);
    resultSlide.setValue(20);
    badgeScale.setValue(0);
    winnerFade.setValue(0);
    winnerSlide.setValue(16);
    decisionFade.setValue(0);
    decisionSlide.setValue(16);

    previewFlipAnim.setValue(1);
    spinValue.setValue(0);

    // Coin scales up as it spins
    Animated.parallel([
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1600,
        easing: Easing.bezier(0.15, 0, 0, 1),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(coinScale, { toValue: 1.3, duration: 400, easing: AnimEase.springOut, useNativeDriver: true }),
        Animated.timing(coinScale, { toValue: 1, duration: 1200, easing: AnimEase.decelerate, useNativeDriver: true }),
      ]),
    ]).start(() => {
      setIsFlipping(false);
      const isHeads = Math.random() > 0.5;
      setResult(isHeads ? 'Heads' : 'Tails');
    });
  };

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '2160deg'],
  });

  const handleConfirm = () => {
    if (winnerId && decision) {
      dispatch({ type: 'SET_TOSS', payload: { winnerId, decision } });
      navigation.navigate('PlayerSelection');
    }
  };

  const renderCoinFace = () => {
    if (result) return result === 'Tails' ? <CricketTails /> : <CricketHeads />;
    return previewFace === 'Tails' ? <CricketTails /> : <CricketHeads />;
  };

  return (
    <View style={[shared.screen, { backgroundColor: C.bg }]}>
      <Animated.View style={[styles.container, { padding: Space.lg, opacity: screenFade, transform: [{ translateY: screenSlide }] }]}>
        <Text style={[shared.textH2, { color: C.textPrimary, textAlign: 'center', marginBottom: Space.xl }]}>Match Toss</Text>

        <View style={shared.center}>
          <View style={styles.coinHero}>
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.coin,
                { transform: [{ rotateY: spin }, { scale: coinScale }, { scaleX: previewFlipAnim }] },
              ]}
            >
              <View style={styles.coinInnerEdge}>
                {renderCoinFace()}
              </View>
            </Animated.View>

            {/* Result badge with spring pop */}
            {result && !isFlipping && (
              <Animated.View style={[styles.resultBadge, { backgroundColor: C.primary, transform: [{ scale: badgeScale }] }]}>
                <Text style={styles.resultBadgeText}>{result.toUpperCase()}</Text>
              </Animated.View>
            )}

            {/* Preview hint */}
            {!result && !isFlipping && (
              <Text style={[styles.inspectText, { color: C.textMuted }]}>
                {previewFace === 'Heads' ? 'HEADS (Trophy)' : 'TAILS (Batsman)'} · Swipe coin to preview
              </Text>
            )}
          </View>

          {/* Call selection — enters on screen mount */}
          {!result && !isFlipping && (
            <Animated.View style={[styles.selectionCard, { width: '100%', opacity: choiceFade, transform: [{ translateY: choiceSlide }] }]}>
              <Text style={[styles.subLabel, { color: C.textMuted }]}>THE CALL</Text>
              <View style={[shared.row, { gap: Space.md }]}>
                {['Heads', 'Tails'].map((side) => (
                  <TouchableOpacity key={side}
                    activeOpacity={0.8}
                    style={[
                      styles.choiceBtn,
                      { backgroundColor: C.surface, borderColor: C.border },
                      call === side && { backgroundColor: C.primaryDim, borderColor: C.primary },
                    ]}
                    onPress={() => setCall(side as any)}>
                    <Text style={[styles.choiceText, { color: C.textSecondary }, call === side && { color: C.primary }]}>{side}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {call && (
                <Animated.View style={{ opacity: flipBtnFade, transform: [{ scale: flipBtnScale }] }}>
                  <TouchableOpacity
                    style={[styles.flipAction, { backgroundColor: C.primary }]}
                    onPress={handleFlip}
                    disabled={isFlipping}>
                    <Text style={[styles.flipActionText, { color: C.bg }]}>FLIP COIN</Text>
                  </TouchableOpacity>
                </Animated.View>
              )}
            </Animated.View>
          )}
        </View>

        {/* Post-result section */}
        {result && !isFlipping && (
          <Animated.View style={{ marginTop: Space.lg, opacity: resultFade, transform: [{ translateY: resultSlide }] }}>
            {/* Winner Selection */}
            <Animated.View style={[shared.card, { backgroundColor: C.surface, borderColor: C.border, marginBottom: Space.md }, { opacity: winnerFade, transform: [{ translateY: winnerSlide }] }]}>
              <Text style={[styles.subLabel, { color: C.textMuted }]}>WHO WON THE TOSS?</Text>
              <View style={shared.row}>
                {[match.teamA, match.teamB].map((team) => (
                  <TouchableOpacity key={team.id}
                    style={[
                      styles.teamOption,
                      { backgroundColor: C.bg, borderColor: C.border },
                      winnerId === team.id && { backgroundColor: getTeamColor(team.id) + '20', borderColor: getTeamColor(team.id) },
                    ]}
                    onPress={() => setWinnerId(team.id)}>
                    <Text style={[styles.teamName, { color: C.textSecondary }, winnerId === team.id && { color: getTeamColor(team.id) }]}>{team.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Animated.View>

            {/* Decision Selection */}
            {winnerId && (
              <Animated.View style={[shared.card, { backgroundColor: C.surface, borderColor: C.border }, { opacity: decisionFade, transform: [{ translateY: decisionSlide }] }]}>
                <Text style={[styles.subLabel, { color: C.textMuted }]}>CHOSE TO...</Text>
                <View style={shared.row}>
                  {(['bat', 'bowl'] as const).map((opt) => (
                    <TouchableOpacity key={opt}
                      style={[
                        styles.teamOption,
                        { backgroundColor: C.bg, borderColor: C.border },
                        decision === opt && { backgroundColor: getTeamColor(winnerId) + '20', borderColor: getTeamColor(winnerId) },
                      ]}
                      onPress={() => setDecision(opt)}>
                      <Text style={[styles.teamName, { color: C.textSecondary }, decision === opt && { color: getTeamColor(winnerId) }]}>
                        {opt.toUpperCase()} FIRST
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Animated.View>
            )}

            <TouchableOpacity
              style={{ alignSelf: 'center', marginTop: Space.md }}
              onPress={() => {
                setResult(null);
                setCall(null);
                setWinnerId(null);
                badgeScale.setValue(0);
                resultFade.setValue(0);
                resultSlide.setValue(20);
                winnerFade.setValue(0);
                winnerSlide.setValue(16);
              }}>
              <Text style={{ color: C.textMuted, fontSize: 13, textDecorationLine: 'underline' }}>Incorrect? Flip again</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        <View style={styles.footer}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={[
              styles.confirmBtn,
              { backgroundColor: C.primary },
              (!winnerId || !decision) && { backgroundColor: C.surfaceElevated, borderColor: C.border, borderWidth: 1 },
            ]}
            disabled={!winnerId || !decision}
            onPress={handleConfirm}>
            <Text style={[
              styles.confirmBtnText,
              { color: C.bg },
              (!winnerId || !decision) && { color: C.textMuted },
            ]}>
              Continue to Selection →
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  coinHero: { height: 180, width: '100%', alignItems: 'center', justifyContent: 'center', marginBottom: Space.lg },
  coin: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 6,
    borderColor: '#f59e0b',
    backgroundColor: '#fbbf24',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  coinInnerEdge: {
    width: 122,
    height: 122,
    borderRadius: 61,
    borderWidth: 2,
    borderColor: '#b45309',
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
  },
  resultBadge: {
    position: 'absolute',
    bottom: -5,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: Radius.full,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 8,
  },
  resultBadgeText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  inspectText: { fontSize: 11, fontWeight: '600', marginTop: Space.lg, letterSpacing: 0.5, opacity: 0.8 },
  selectionCard: { marginTop: Space.sm },
  subLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: Space.md, textAlign: 'center' },
  choiceBtn: { flex: 1, height: 60, borderRadius: Radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontWeight: '700', fontSize: 18 },
  flipAction: {
    marginTop: Space.xl, height: 56, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#22c55e', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  flipActionText: { fontWeight: '800', letterSpacing: 2, fontSize: 16 },
  teamOption: { flex: 1, paddingVertical: 14, marginHorizontal: 4, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center' },
  teamName: { fontWeight: '700', fontSize: 14 },
  footer: { marginTop: 'auto', paddingBottom: Space.md },
  confirmBtn: { borderRadius: Radius.xl, height: 60, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 16, fontWeight: '700' },
});

export default TossScreen;