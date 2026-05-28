import React, { useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, Text, Animated } from 'react-native';

import { MatchProvider } from './src/context/MatchContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';

import SetupScreen from './src/screens/SetupScreen';
import TossScreen from './src/screens/TossScreen';
import PlayerSelectionScreen from './src/screens/PlayerSelectionScreen';
import ScoringScreen from './src/screens/ScoringScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { InningsBreakScreen, MatchSummaryScreen } from './src/screens/SummaryScreens';

export type RootStackParamList = {
  Tabs: undefined;
  Toss: undefined;
  PlayerSelection: undefined;
  Scoring: undefined;
  InningsBreak: undefined;
  MatchSummary: undefined;
};

export type TabParamList = {
  Setup: undefined;
  History: undefined;
  Settings: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

// Custom animated tab icon with scale pulse on focus
const AnimatedTabIcon = ({ emoji, focused }: { emoji: string; focused: boolean }) => {
  const scale = useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1.25 : 1,
      friction: 6,
      tension: 200,
      useNativeDriver: true,
    }).start();
  }, [focused]);
  return (
    <Animated.Text style={{ fontSize: 20, transform: [{ scale }] }}>
      {emoji}
    </Animated.Text>
  );
};

const TabNavigator = () => {
  const { C } = useTheme();

  const headerStyle = {
    backgroundColor: C.surface,
    shadowColor: C.border,
    elevation: 0,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  };

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.border, height: 60, paddingBottom: 8 },
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.textMuted,
        headerStyle,
        headerTintColor: C.textPrimary,
        headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
      }}
    >
      <Tab.Screen
        name="Setup"
        component={SetupScreen}
        options={{
          title: '🏏 New Match',
          tabBarLabel: 'New Match',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon emoji="🏏" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: 'Match History',
          tabBarLabel: 'History',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon emoji="📋" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Settings',
          tabBarLabel: 'Settings',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon emoji="⚙️" focused={focused} />,
        }}
      />
    </Tab.Navigator>
  );
};

// Custom slide + fade card interpolation for stack screens
const forSlide = ({ current, next, layouts }: any) => {
  const translateX = current.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [layouts.screen.width * 0.35, 0],
  });
  const opacity = current.progress.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0.6, 1],
  });
  const nextOpacity = next
    ? next.progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] })
    : 1;
  return {
    cardStyle: { opacity, transform: [{ translateX }] },
    overlayStyle: { opacity: nextOpacity },
  };
};

const AppNavigator = () => {
  const { C } = useTheme();

  const headerStyle = {
    backgroundColor: C.surface,
    shadowColor: C.border,
    elevation: 0,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  };

  const screenOptions = {
    headerStyle,
    headerTintColor: C.textPrimary,
    headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
    headerBackTitleVisible: false,
    cardStyle: { backgroundColor: C.bg },
    cardStyleInterpolator: forSlide,
    transitionSpec: {
      open: { animation: 'timing' as const, config: { duration: 320, easing: require('react-native').Easing?.bezier?.(0, 0, 0.2, 1) ?? undefined } },
      close: { animation: 'timing' as const, config: { duration: 260, easing: require('react-native').Easing?.bezier?.(0.4, 0, 1, 1) ?? undefined } },
    },
  };

  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Tabs" screenOptions={screenOptions}>
        <Stack.Screen name="Tabs" component={TabNavigator} options={{ headerShown: false }} />
        <Stack.Screen name="Toss" component={TossScreen} options={{ title: 'Coin Toss' }} />
        <Stack.Screen name="PlayerSelection" component={PlayerSelectionScreen} options={{ title: 'Player Selection' }} />
        <Stack.Screen name="Scoring" component={ScoringScreen} options={{ title: 'Live Scoring', headerLeft: () => null }} />
        <Stack.Screen name="InningsBreak" component={InningsBreakScreen} options={{ title: 'Innings Break', headerLeft: () => null }} />
        <Stack.Screen name="MatchSummary" component={MatchSummaryScreen} options={{ title: 'Match Summary', headerLeft: () => null }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider>
        <MatchProvider>
          <AppInner />
        </MatchProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const AppInner = () => {
  const { isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppNavigator />
    </>
  );
};

const styles = StyleSheet.create({ root: { flex: 1 } });