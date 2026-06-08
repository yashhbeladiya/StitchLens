import { Platform } from 'react-native';

export const Colors = {
  // Primary — Deep Ink
  primary: '#1B2E4A',
  primaryDark: '#0F1C2B',
  primaryLight: '#E5EBF3',
  primaryMid: '#2D4A6B',

  // Accent — Thread Copper
  accent: '#C4763B',
  accentLight: '#F5E4CC',
  accentDark: '#8C4E1A',

  // Backgrounds
  background: '#F2EEE8',  // warm linen
  surface: '#FFFFFF',

  // Text
  textPrimary: '#1A2535',
  textSecondary: '#4B5E72',
  textTertiary: '#8498AE',
  textInverse: '#FFFFFF',

  // Semantic
  success: '#2A7A4E',
  successLight: '#D8EFE3',
  error: '#B53636',
  errorLight: '#F5DADA',

  // Borders & Dividers
  border: '#D8D2C8',
  borderLight: '#EAE6DF',
  divider: '#EAE6DF',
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
