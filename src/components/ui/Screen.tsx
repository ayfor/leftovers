import type { ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type RefreshControlProps, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { maxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView. Default true. Turn off for screens that host a FlatList. */
  scroll?: boolean;
  /** Horizontal and vertical padding from the spacing scale. Default true. */
  padded?: boolean;
  /** Safe-area edges to inset. Default top, left, right (tab bar or stack handles bottom). */
  edges?: Edge[];
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: ViewStyle;
  testID?: string;
}

/** Paper background, safe area, centred content column, optional scroll. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top', 'left', 'right'],
  refreshControl,
  contentStyle,
  testID,
}: ScreenProps) {
  const t = useTheme();
  const inner: ViewStyle = {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    padding: padded ? t.spacing.lg : 0,
    paddingBottom: padded ? t.spacing.xxl : 0,
    gap: t.spacing.lg,
  };
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: t.colors.paper }]} testID={testID}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[inner, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, inner, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
