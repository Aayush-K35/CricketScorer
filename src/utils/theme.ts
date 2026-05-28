import { StyleSheet } from 'react-native';

export const LightColors = {
  primary: '#22c55e',
  primaryDim: '#14532d',
  primaryMuted: '#dcfce7',
  bg: '#ffffff',
  surface: '#f9fafb',
  surfaceElevated: '#ffffff',
  border: '#e5e7eb',
  divider: '#f3f4f6',
  textPrimary: '#111827',
  textSecondary: '#4b5563',
  textMuted: '#9ca3af',
  scoreDot: '#f3f4f6',
  scoreWicket: '#ef4444',
  scoreFour: '#3b82f6',
  scoreSix: '#8b5cf6',
  scoreExtra: '#f59e0b',
};

export const DarkColors = {
  primary: '#22c55e',
  primaryDim: '#14532d',
  primaryMuted: '#052e16',
  bg: '#0f172a',
  surface: '#1e293b',
  surfaceElevated: '#263148',
  border: '#334155',
  divider: '#1e293b',
  textPrimary: '#f1f5f9',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  scoreDot: '#334155',
  scoreWicket: '#ef4444',
  scoreFour: '#60a5fa',
  scoreSix: '#a78bfa',
  scoreExtra: '#fbbf24',
};

// Static light colors used for the shared stylesheet (layout only — no bg/text colors)
export const Colors = LightColors;

export const Space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const Radius = { sm: 4, md: 8, lg: 12, xl: 16, full: 9999 };

// Preset colours for team themes
export const PRESET_COLORS = ['#22c55e', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#0ea5e9'];

/** Capitalize the first letter of each word; leaves already-uppercase letters untouched. */
export const titleCase = (s: string): string =>
  s.replace(/\b([a-z])/g, (_, c) => c.toUpperCase());

// shared only contains layout/structure styles — no color-dependent styles
// Color-dependent styles are applied inline using useTheme()
export const shared = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderRadius: Radius.lg, padding: Space.md, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
  textH1: { fontSize: 28, fontWeight: '800' },
  textH2: { fontSize: 22, fontWeight: '700' },
  textH3: { fontSize: 18, fontWeight: '600' },
  textBody: { fontSize: 15, lineHeight: 22 },
  textMuted: { fontSize: 13 },
});