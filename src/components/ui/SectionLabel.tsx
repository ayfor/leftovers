import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface SectionLabelProps {
  children: string;
  /** Optional trailing element, such as a count. */
  right?: ReactNode;
}

/** 11pt uppercase muted label with a hairline rule beneath. */
export function SectionLabel({ children, right }: SectionLabelProps) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingBottom: t.spacing.xs,
        borderBottomWidth: t.hairline,
        borderBottomColor: t.colors.rule,
      }}>
      <AppText variant="label" tone="muted" accessibilityRole="header">
        {children}
      </AppText>
      {typeof right === 'string' || typeof right === 'number' ? (
        <AppText variant="label" tone="muted">
          {right}
        </AppText>
      ) : (
        right
      )}
    </View>
  );
}
