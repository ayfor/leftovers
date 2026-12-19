import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface ScreenTitleProps {
  children: string;
  /** Muted line under the title. */
  subtitle?: string;
  /** Element on the right of the title row (for example a settings link). */
  right?: ReactNode;
}

/** Fraunces screen title with the accent "highlighter" bar behind its lower third. */
export function ScreenTitle({ children, subtitle, right }: ScreenTitleProps) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.xs }}>
      <View style={styles.row}>
        <View style={styles.titleWrap}>
          <View
            testID="screen-title-highlight"
            style={[styles.highlight, { backgroundColor: t.colors.accent, borderRadius: t.radius }]}
          />
          <AppText variant="title" accessibilityRole="header">
            {children}
          </AppText>
        </View>
        {right ? <View>{right}</View> : null}
      </View>
      {subtitle ? (
        <AppText variant="small" tone="muted">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleWrap: { alignSelf: 'flex-start', flexShrink: 1 },
  highlight: { position: 'absolute', left: -4, right: -4, bottom: 4, height: '33%', opacity: 0.85 },
});
