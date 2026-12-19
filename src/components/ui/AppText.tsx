import type { ComponentRef, Ref } from 'react';
import { Text, type TextProps } from 'react-native';

import type { Palette, TypeVariant } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextTone = keyof Pick<Palette, 'ink' | 'muted' | 'accent' | 'expired' | 'urgent' | 'soon' | 'fine'>;

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: TextTone;
  ref?: Ref<ComponentRef<typeof Text>>;
}

/** Themed text: a type variant from the theme and an ink-family tone. */
export function AppText({ variant = 'body', tone = 'ink', style, ...rest }: AppTextProps) {
  const t = useTheme();
  return <Text {...rest} style={[t.type[variant], { color: t.colors[tone] }, style]} />;
}
