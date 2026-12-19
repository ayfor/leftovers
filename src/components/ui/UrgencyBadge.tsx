import { View } from 'react-native';

import { urgencyColor } from '@/constants/theme';
import type { Urgency } from '@/domain';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface UrgencyBadgeProps {
  urgency: Urgency;
  /** The word that goes with the colour, for example from urgencyLabel(): "today", "2 days", "expired". */
  label: string | null;
}

/** Colour dot plus word. Renders nothing for `none` without a label. */
export function UrgencyBadge({ urgency, label }: UrgencyBadgeProps) {
  const t = useTheme();
  const text = label ?? (urgency === 'none' ? null : urgency);
  if (!text) return null;
  const color = urgencyColor(t.colors, urgency);
  return (
    <View
      accessible
      accessibilityLabel={`Expiry: ${text}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <AppText variant="small" style={{ color, fontWeight: '600' }}>
        {text}
      </AppText>
    </View>
  );
}
