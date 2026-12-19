/**
 * Design tokens: "the menu card". Paper and ink, one loud accent, hairline rules, generous type.
 * The only file allowed to hold colour literals (docs/v1-spec.md). Read tokens via useTheme().
 */
import { Platform, StyleSheet, type TextStyle } from 'react-native';

import type { Urgency } from '@/domain';

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  card: string;
  accent: string;
  /** Text on top of the accent colour. */
  onAccent: string;
  expired: string;
  urgent: string;
  soon: string;
  fine: string;
}

export const colors: Readonly<Record<ColorScheme, Palette>> = {
  light: {
    paper: '#F4EFE6',
    ink: '#16130F',
    muted: '#6B6459',
    rule: '#16130F33',
    card: '#FBF8F2',
    accent: '#FF4365',
    onAccent: '#16130F',
    expired: '#B3261E',
    urgent: '#FF4365',
    soon: '#D98E04',
    fine: '#4F7A4A',
  },
  dark: {
    paper: '#16130F',
    ink: '#F4EFE6',
    muted: '#A39B8E',
    rule: '#F4EFE633',
    card: '#1F1B16',
    accent: '#FF4365',
    onAccent: '#16130F',
    expired: '#F2675E',
    urgent: '#FF4365',
    soon: '#F0B43C',
    fine: '#8DB887',
  },
};

/** Colour for an urgency level. `none` reads as muted. */
export function urgencyColor(palette: Palette, level: Urgency): string {
  return level === 'none' ? palette.muted : palette[level];
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = 4;
export const hairline = StyleSheet.hairlineWidth;
/** Minimum touch target (pt). */
export const minTouch = 44;
/** Content column cap for wide (web) screens. */
export const maxContentWidth = 640;

/** Font family names; must match the keys loaded in src/app/_layout.tsx. */
export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayMedium: 'Fraunces_500Medium',
  displayItalic: 'Fraunces_400Regular_Italic',
  body: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, -apple-system, sans-serif' }),
} as const;

export const type = {
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  itemName: { fontFamily: fonts.displayMedium, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export interface Theme {
  scheme: ColorScheme;
  colors: Palette;
  spacing: typeof spacing;
  radius: number;
  hairline: number;
  minTouch: number;
  type: typeof type;
  fonts: typeof fonts;
}

export function makeTheme(scheme: ColorScheme): Theme {
  return { scheme, colors: colors[scheme], spacing, radius, hairline, minTouch, type, fonts };
}
