import { Platform } from 'react-native';

export const Colors = {
  // Primary - Indigo
  primary: '#4F46E5',
  primaryDark: '#3730A3',
  primaryLight: '#EEF2FF',
  primaryMid: '#6366F1',

  // Accent - Amber (thread gold)
  accent: '#F59E0B',
  accentLight: '#FEF3C7',
  accentDark: '#D97706',

  // Backgrounds
  background: '#F8FAFC',
  surface: '#FFFFFF',

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',

  // Semantic
  success: '#10B981',
  successLight: '#D1FAE5',
  error: '#EF4444',
  errorLight: '#FEE2E2',

  // Borders & Dividers
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  divider: '#F1F5F9',
} as const;

export const Typography = {
  display: { fontSize: 32, fontWeight: '800' as const, color: Colors.textPrimary, letterSpacing: -0.5 },
  h1:      { fontSize: 26, fontWeight: '700' as const, color: Colors.textPrimary, letterSpacing: -0.3 },
  h2:      { fontSize: 20, fontWeight: '700' as const, color: Colors.textPrimary },
  h3:      { fontSize: 17, fontWeight: '600' as const, color: Colors.textPrimary },
  h4:      { fontSize: 15, fontWeight: '600' as const, color: Colors.textPrimary },
  body:    { fontSize: 15, fontWeight: '400' as const, color: Colors.textPrimary },
  bodySmall: { fontSize: 13, fontWeight: '400' as const, color: Colors.textSecondary },
  caption:   { fontSize: 12, fontWeight: '400' as const, color: Colors.textTertiary },
  label:     { fontSize: 11, fontWeight: '600' as const, color: Colors.textTertiary, textTransform: 'uppercase' as const, letterSpacing: 0.8 },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 9999,
} as const;

export const Shadows = {
  sm: Platform.select({
    android: { elevation: 2 },
    ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 },
    default: {},
  }) ?? {},
  md: Platform.select({
    android: { elevation: 4 },
    ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.10, shadowRadius: 8 },
    default: {},
  }) ?? {},
  lg: Platform.select({
    android: { elevation: 8 },
    ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 16 },
    default: {},
  }) ?? {},
} as const;
